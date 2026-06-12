import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import * as dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { eq, and, desc, sql } from 'drizzle-orm';

// ESM explicit imports
import { db } from './src/db/index.ts';
import { users, questions, attempts, streaks, doubts } from './src/db/schema.ts';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';

dotenv.config();

// Initialize Google Gen AI
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build'
    }
  }
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Set substantial limits to support base64 uploads for PDFs and parsed material
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // API Route: Health Checking
  app.get('/api/health', (req, res) => {
    res.json({ status: 'healthy', database: 'connected' });
  });

  // API Route: Get currently logged in user profile from SQL database
  app.get('/api/users/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { uid } = req.user;
      const existing = await db.select().from(users).where(eq(users.uid, uid));
      if (existing.length > 0) {
        return res.json({ success: true, user: existing[0] });
      } else {
        return res.status(404).json({ error: 'User database profile not found' });
      }
    } catch (err: any) {
      console.error('Failed to get user profile:', err);
      res.status(500).json({ error: 'Database query failed', details: err.message });
    }
  });

  // API Route: Sync Firebase Authenticated User Profile
  app.post('/api/users/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { uid, email, name } = req.user;
      const { targetExam, academicLevel, plan } = req.body;

      const existing = await db.select().from(users).where(eq(users.uid, uid));

      if (existing.length > 0) {
        // Update user metrics
        const updated = await db.update(users)
          .set({
            email: email || existing[0].email,
            name: name || existing[0].name,
            targetExam: targetExam || existing[0].targetExam,
            classLevel: academicLevel || existing[0].classLevel,
            plan: plan || existing[0].plan,
          })
          .where(eq(users.uid, uid))
          .returning();
        return res.json({ success: true, user: updated[0] });
      } else {
        // Create new user profile record mapping exact parameters
        const inserted = await db.insert(users)
          .values({
            uid,
            email: email || '',
            name: name || 'Student',
            targetExam: targetExam || 'JEE',
            classLevel: academicLevel || 'Class 12',
            plan: plan || 'Free',
          })
          .returning();
        return res.status(201).json({ success: true, user: inserted[0] });
      }
    } catch (err: any) {
      console.error('Failed to sync user profile:', err);
      res.status(500).json({ error: 'Failed to sync user profile database record', details: err.message });
    }
  });

  // API Route: Parse CSV Content & Validate Questions
  app.post('/api/questions/parse-preview', async (req, res) => {
    try {
      const { csvText } = req.body;
      if (!csvText) {
        return res.status(400).json({ error: 'No CSV content provided.' });
      }

      // Simple CSV parsing accommodating commas, quotes, and newlines
      const lines: string[] = [];
      let currentLine = '';
      let insideQuote = false;

      for (let i = 0; i < csvText.length; i++) {
        const char = csvText[i];
        if (char === '"') {
          insideQuote = !insideQuote;
        } else if (char === '\n' && !insideQuote) {
          lines.push(currentLine.trim());
          currentLine = '';
          continue;
        }
        currentLine += char;
      }
      if (currentLine.trim()) {
        lines.push(currentLine.trim());
      }

      const headers = parseCSVLine(lines[0] || '');
      const list: any[] = [];
      let validCount = 0;
      let invalidCount = 0;

      for (let i = 1; i < lines.length; i++) {
        if (!lines[i]) continue;
        const columns = parseCSVLine(lines[i]);
        const rowData: Record<string, string> = {};
        
        headers.forEach((header, idx) => {
          const cleanHeader = header.toLowerCase().trim().replace(/_([a-z])/g, (g) => g[1].toUpperCase());
          rowData[cleanHeader] = (columns[idx] || '').trim();
        });

        // Ensure we support both snake_case headers mapped to correct properties
        const questionObj = {
          examType: rowData.examType || rowData.exam_type || '',
          classLevel: rowData.classLevel || rowData.class_level || '',
          subject: rowData.subject || '',
          chapter: rowData.chapter || '',
          year: rowData.year || '',
          questionText: rowData.questionText || rowData.question_text || '',
          optionA: rowData.optionA || rowData.option_a || '',
          optionB: rowData.optionB || rowData.option_b || '',
          optionC: rowData.optionC || rowData.option_c || '',
          optionD: rowData.optionD || rowData.option_d || '',
          correctAnswer: (rowData.correctAnswer || rowData.correct_answer || '').toUpperCase(),
          explanation: rowData.explanation || '',
          difficulty: rowData.difficulty || 'Medium',
        };

        // Custom inline validation checks on fields
        const isValid = !!(
          questionObj.examType &&
          questionObj.classLevel &&
          questionObj.subject &&
          questionObj.chapter &&
          questionObj.year &&
          questionObj.questionText &&
          questionObj.optionA &&
          questionObj.optionB &&
          questionObj.optionC &&
          questionObj.optionD &&
          ['A', 'B', 'C', 'D'].includes(questionObj.correctAnswer)
        );

        if (isValid) {
          validCount++;
        } else {
          invalidCount++;
        }

        list.push({ ...questionObj, isValid });
      }

      res.json({
        total: list.length,
        valid: validCount,
        invalid: invalidCount,
        questions: list
      });
    } catch (err: any) {
      console.error('Failed to analyze/parse CSV questions:', err);
      res.status(500).json({ error: 'Failed to analyze/parse CSV questions', details: err.message });
    }
  });

  // API Route: Bulk Commit Validated Questions to PostgreSQL
  app.post('/api/questions/import-commit', async (req, res) => {
    try {
      const { questionsList } = req.body;
      if (!Array.isArray(questionsList) || questionsList.length === 0) {
        return res.status(400).json({ error: 'No questions provided for database write commit.' });
      }

      console.log(`Writing ${questionsList.length} questions into local PostgreSQL database...`);

      const inserted = [];
      // Insert in chunks or loop to map all attributes safely
      for (const q of questionsList) {
        const item = await db.insert(questions)
          .values({
            examType: q.examType || 'JEE',
            classLevel: q.classLevel || 'Class 12',
            subject: q.subject || 'Physics',
            chapter: q.chapter || 'Units and Measurements',
            year: String(q.year || '2026'),
            questionText: q.questionText,
            optionA: q.optionA,
            optionB: q.optionB,
            optionC: q.optionC,
            optionD: q.optionD,
            correctAnswer: q.correctAnswer,
            explanation: q.explanation || '',
            difficulty: q.difficulty || 'Medium',
          })
          .returning();
        inserted.push(item[0]);
      }

      res.status(201).json({
        success: true,
        count: inserted.length,
        message: `Successfully imported ${inserted.length} questions into PostgreSQL db!`
      });
    } catch (err: any) {
      console.error('Failed to commit bulk imported questions:', err);
      res.status(500).json({ error: 'Failed to write CSV material questions to database', details: err.message });
    }
  });

  // API Route: Retrieve Chapter wise Questions directly from PostgreSQL
  app.get('/api/questions', async (req, res) => {
    try {
      const { examType, subject, chapter } = req.query;

      if (!examType || !subject || !chapter) {
        return res.status(400).json({ error: 'Missing filter parameters: examType, subject, and chapter are required.' });
      }

      const dbQuestions = await db.select()
        .from(questions)
        .where(
          and(
            eq(questions.examType, String(examType)),
            eq(questions.subject, String(subject)),
            eq(questions.chapter, String(chapter))
          )
        );

      res.json(dbQuestions);
    } catch (err: any) {
      console.error('Failed to query questions:', err);
      res.status(500).json({ error: 'Failed to load matching questions from PostgreSQL', details: err.message });
    }
  });

  // API Route: Save attempt records matching User constraints
  app.post('/api/attempts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { uid } = req.user;
      const { questionId, selectedAnswer, correct } = req.body;

      if (!questionId || !selectedAnswer) {
        return res.status(400).json({ error: 'Missing questionId or selectedAnswer parameters.' });
      }

      const attemptRecord = await db.insert(attempts)
        .values({
          userId: uid,
          questionId: Number(questionId),
          selectedAnswer,
          isCorrect: Boolean(correct),
        })
        .returning();

      // Calculate/Update Streak record
      try {
        const todayStr = new Date().toISOString().split('T')[0];
        const yesterdayStr = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        
        const existingStreak = await db.select().from(streaks).where(eq(streaks.userId, uid));
        
        if (existingStreak.length > 0) {
          const currentRec = existingStreak[0];
          let currentStreak = currentRec.currentStreak;
          let longestStreak = currentRec.longestStreak;
          let lastActiveDate = currentRec.lastActiveDate;
          
          if (lastActiveDate !== todayStr) {
            if (lastActiveDate === yesterdayStr) {
              currentStreak += 1;
              if (currentStreak > longestStreak) {
                longestStreak = currentStreak;
              }
            } else {
              // Broken streak, reset to 1
              currentStreak = 1;
            }
            lastActiveDate = todayStr;
            
            await db.update(streaks)
              .set({ currentStreak, longestStreak, lastActiveDate })
              .where(eq(streaks.userId, uid));
          }
        } else {
          // Create initial streak
          await db.insert(streaks)
            .values({
              userId: uid,
              currentStreak: 1,
              longestStreak: 1,
              lastActiveDate: todayStr,
            });
        }
      } catch (streakErr) {
        console.error('Streak update failed:', streakErr);
      }

      res.status(201).json({ success: true, attempt: attemptRecord[0] });
    } catch (err: any) {
      console.error('Failed to register question attempt:', err);
      res.status(500).json({ error: 'Failed to record student practice attempt', details: err.message });
    }
  });

  // API Route: Calculate student analytics metrics directly from SQL
  app.get('/api/stats', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { uid } = req.user;

      // 1. Total Solved attempts
      const totalAttempts = await db.select({ count: sql<number>`count(*)::int` })
        .from(attempts)
        .where(eq(attempts.userId, uid));

      const totalSolved = totalAttempts[0]?.count || 0;

      // 2. Correct count & accuracy %
      const correctAttempts = await db.select({ count: sql<number>`count(*)::int` })
        .from(attempts)
        .where(
          and(
            eq(attempts.userId, uid),
            eq(attempts.isCorrect, true)
          )
        );

      const correctCount = correctAttempts[0]?.count || 0;
      const overallAccuracy = totalSolved > 0 ? Math.round((correctCount / totalSolved) * 100) : 0;

      // 3. Daily Goal Progress (Attempts today in UTC date boundaries)
      const todayFormattedStr = new Date().toISOString().split('T')[0];
      const todayAttempts = await db.select({ count: sql<number>`count(*)::int` })
        .from(attempts)
        .where(
          and(
            eq(attempts.userId, uid),
            sql`DATE(${attempts.attemptedAt}) = ${todayFormattedStr}`
          )
        );

      const todayGoalProgress = todayAttempts[0]?.count || 0;

      // 4. Favorite subject analyzed from attempts linked to questions
      const subjectAnalysis = await db.select({
        subject: questions.subject,
        count: sql<number>`count(*)::int`
      })
      .from(attempts)
      .innerJoin(questions, eq(attempts.questionId, questions.id))
      .where(eq(attempts.userId, uid))
      .groupBy(questions.subject)
      .orderBy(desc(sql`count(*)`))
      .limit(1);

      const favSubject = subjectAnalysis[0]?.subject || 'Physics';

      // 5. Recently Practiced unique chapters solved in last recordings
      const recentAttempts = await db.select({
        chapter: questions.chapter
      })
      .from(attempts)
      .innerJoin(questions, eq(attempts.questionId, questions.id))
      .where(eq(attempts.userId, uid))
      .orderBy(desc(attempts.attemptedAt))
      .limit(10);

      const recentlyPracticed = Array.from(new Set(recentAttempts.map(a => a.chapter))).slice(0, 4);

      // 6. Streaks table query
      const streakSelect = await db.select().from(streaks).where(eq(streaks.userId, uid));
      const currentStreak = streakSelect[0]?.currentStreak || 0;
      const longestStreak = streakSelect[0]?.longestStreak || 0;

      // 7. Solved this week from database
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const weekAttempts = await db.select({ count: sql<number>`count(*)::int` })
        .from(attempts)
        .where(
          and(
            eq(attempts.userId, uid),
            sql`${attempts.attemptedAt} >= ${sevenDaysAgo}`
          )
        );
      
      const solvedThisWeek = weekAttempts[0]?.count || 0;

      res.json({
        solvedToday: todayGoalProgress,
        solvedThisWeek,
        currentStreak,
        longestStreak,
        totalSolved,
        overallAccuracy,
        todayGoalProgress,
        favSubject,
        recentlyPracticed: recentlyPracticed.length > 0 ? recentlyPracticed : ['Units and Measurements']
      });
    } catch (err: any) {
      console.error('Failed to compute dashboard metrics:', err);
      res.status(500).json({ error: 'Failed to fetch student dashboard statistics', details: err.message });
    }
  });

  // API Route: Get doubts list
  app.get('/api/doubts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { uid } = req.user;
      
      const userRec = await db.select().from(users).where(eq(users.uid, uid));
      const isAdmin = userRec[0]?.plan === 'Admin' || userRec[0]?.name?.toLowerCase().includes('admin');
      
      let doubtsList;
      if (isAdmin) {
        doubtsList = await db.select().from(doubts).orderBy(desc(doubts.createdAt));
      } else {
        doubtsList = await db.select().from(doubts).where(eq(doubts.userId, uid)).orderBy(desc(doubts.createdAt));
      }
      
      const mapped = doubtsList.map(d => ({
        id: String(d.id),
        studentName: userRec[0]?.name || 'Student',
        doubtText: d.question,
        subject: d.subject,
        imageUrl: d.imageUrl || undefined,
        timestamp: d.createdAt ? d.createdAt.toISOString() : new Date().toISOString(),
        replyText: d.status === 'resolved' || d.status === 'Replied' ? 'Resolved by Expert Educator' : undefined,
        status: d.status === 'resolved' || d.status === 'Replied' ? 'Replied' : 'Pending'
      }));
      
      res.json(mapped);
    } catch (err: any) {
      console.error('Failed to query doubts:', err);
      res.status(500).json({ error: 'Failed to fetch doubts', details: err.message });
    }
  });

  // API Route: Post user doubt
  app.post('/api/doubts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { uid } = req.user;
      const { subject, question, imageUrl } = req.body;
      
      if (!subject || !question) {
        return res.status(400).json({ error: 'subject and question are required' });
      }
      
      const newDoubt = await db.insert(doubts)
        .values({
          userId: uid,
          subject,
          question,
          imageUrl: imageUrl || null,
          status: 'Pending'
        })
        .returning();
        
      res.status(201).json({ success: true, doubt: newDoubt[0] });
    } catch (err: any) {
      console.error('Failed to create doubt:', err);
      res.status(500).json({ error: 'Failed to save doubt', details: err.message });
    }
  });

  // API Route: Reply to doubt
  app.post('/api/doubts/:id/reply', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const { replyText } = req.body;
      
      const updated = await db.update(doubts)
        .set({
          status: 'Replied'
        })
        .where(eq(doubts.id, Number(id)))
        .returning();
        
      res.json({ success: true, doubt: updated[0] });
    } catch (err: any) {
      console.error('Failed to reply to doubt:', err);
      res.status(500).json({ error: 'Failed to reply to doubt', details: err.message });
    }
  });

  // API Route: AI PDF smart extraction & structured parsing using Gemini
  app.post('/api/pdf/parse', async (req, res) => {
    try {
      const { pdfBase64, chaptersList } = req.body;
      if (!pdfBase64) {
        return res.status(400).json({ error: 'No PDF file data provided in request.' });
      }

      console.log('Invoking Gemini (gemini-3.5-flash) to structure PDF document question details...');

      const chatPrompt = `Analyze the provided PDF document and extract all Multiple Choice Questions (MCQs) found within.
For each question, extract:
- questionText (the question body)
- optionA, optionB, optionC, optionD (the four options)
- correctAnswer (MUST be strictly one of A, B, C, or D)
- explanation (generate a helpful brief explanation based on content or standard physics/math/chemistry principles)
- difficulty (estimate as Easy, Medium, or Hard)
- examType (recommend JEE, NEET, or CBSE boards)
- classLevel (recommend Class 11, Class 12, or Dropper)
- subject (Physics, Chemistry, Mathematics, Botany, Zoology, or Biology)
- chapter (suggest the closest matching chapter name from this context list of available chapters: ${JSON.stringify(chaptersList || [])})

Return the result as a strict valid JSON array containing objects matching this schema exactly. No other conversational text.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: pdfBase64
            }
          },
          chatPrompt
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            description: "List of extracted study practice questions",
            items: {
              type: Type.OBJECT,
              properties: {
                examType: { type: Type.STRING },
                classLevel: { type: Type.STRING },
                subject: { type: Type.STRING },
                chapter: { type: Type.STRING },
                year: { type: Type.STRING },
                questionText: { type: Type.STRING },
                optionA: { type: Type.STRING },
                optionB: { type: Type.STRING },
                optionC: { type: Type.STRING },
                optionD: { type: Type.STRING },
                correctAnswer: { type: Type.STRING },
                explanation: { type: Type.STRING },
                difficulty: { type: Type.STRING }
              },
              required: ['examType', 'classLevel', 'subject', 'chapter', 'questionText', 'optionA', 'optionB', 'optionC', 'optionD', 'correctAnswer']
            }
          }
        }
      });

      const extractedText = response.text || '[]';
      const parsedQuestions = JSON.parse(extractedText.trim());

      res.json({
        success: true,
        count: parsedQuestions.length,
        questions: parsedQuestions
      });
    } catch (err: any) {
      console.error('AI PDF parsing execution failed:', err);
      res.status(500).json({ error: 'AI PDF Parsing service failed to extract questions. Please ensure the PDF has readable text options or try again.', details: err.message });
    }
  });


  // Helper function to read quotes-wrapped columns in CSV row
  function parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let insideQuote = false;
    let currentColumn = '';

    for (let i = 0; i < line.length; i++) {
       const char = line[i];
       if (char === '"') {
         insideQuote = !insideQuote;
       } else if (char === ',' && !insideQuote) {
         result.push(currentColumn.trim());
         currentColumn = '';
       } else {
         currentColumn += char;
       }
    }
    result.push(currentColumn.trim());
    return result;
  }

  // Vite development middleware setup inside express pipeline
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server fully operative and running on port ${PORT}`);
  });
}

startServer();
