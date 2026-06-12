import React, { useState, useEffect } from 'react';
import { auth } from '../lib/firebase';
import { 
  UserProfile, 
  Question, 
  Chapter, 
  Doubt, 
  LectureBooking, 
  ChapterVideo, 
  BrandingConfig, 
  Subject, 
  Exam, 
  AcademicLevel 
} from '../types';
import { 
  getStoredQuestions, 
  saveQuestion, 
  deleteStoredQuestion, 
  getStoredChapters, 
  getStoredDoubts, 
  replyToDoubt, 
  getStoredBookings, 
  updateBookingStatus, 
  getStoredVideos, 
  saveVideo, 
  getBrandingConfig, 
  saveBrandingConfig,
  getStoredStreakDays
} from '../utils/storage';
import { 
  ShieldAlert, 
  Upload, 
  FileSpreadsheet, 
  Plus, 
  Settings, 
  HelpCircle, 
  Video, 
  Users, 
  ShieldCheck, 
  BarChart, 
  Trash, 
  Copy, 
  Edit, 
  Send, 
  DollarSign, 
  CheckCircle, 
  BookOpen,
  Image,
  RefreshCw,
  Search,
  Sparkles
} from 'lucide-react';

interface AdminPanelProps {
  user: UserProfile;
  branding: BrandingConfig;
  onRefreshBranding: () => void;
  onRefreshUser: () => void;
}

export default function AdminPanel({ user, branding, onRefreshBranding, onRefreshUser }: AdminPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<string>('analytics');

  // Core Data Logs
  const [questions, setQuestions] = useState<Question[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [bookings, setBookings] = useState<LectureBooking[]>([]);
  const [videos, setVideos] = useState<ChapterVideo[]>([]);

  // CSV text draft
  const [csvText, setCsvText] = useState<string>('');
  
  // Manual Question Draft Formula
  const [qExam, setQExam] = useState<Exam>('JEE');
  const [qSubject, setQSubject] = useState<Subject>('Physics');
  const [qChapterId, setQChapterId] = useState<string>('');
  const [qYear, setQYear] = useState<number>(2024);
  const [qText, setQText] = useState<string>('');
  const [qOptA, setQOptA] = useState<string>('');
  const [qOptB, setQOptB] = useState<string>('');
  const [qOptC, setQOptC] = useState<string>('');
  const [qOptD, setQOptD] = useState<string>('');
  const [qCorrect, setQCorrect] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [qExp, setQExp] = useState<string>('');
  const [qConcept, setQConcept] = useState<string>('');
  const [qDiff, setQDiff] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [qImgUrl, setQImgUrl] = useState<string>('');

  // Branding config variables
  const [bLogoText, setBLogoText] = useState<string>('');
  const [bLogoColor, setBLogoColor] = useState<string>('');
  const [bHeadline, setBHeadline] = useState<string>('');
  const [bSubhead, setBSubhead] = useState<string>('');
  const [bBannerUrl, setBBannerUrl] = useState<string>('');
  const [bLogoUrl, setBLogoUrl] = useState<string>('');
  const [bPlaylistUrl, setBPlaylistUrl] = useState<string>('');

  // Video assign variables
  const [vidChapterId, setVidChapterId] = useState<string>('');
  const [vidTitle, setVidTitle] = useState<string>('');
  const [vidUrl, setVidUrl] = useState<string>('');

  // Doubt draft responses
  const [adminReplyText, setAdminReplyText] = useState<Record<string, string>>({});

  // Status notifications
  const [notification, setNotification] = useState<string | null>(null);

  // User search
  const [userSearchText, setUserSearchText] = useState<string>('');

  // Import System States
  const [importMode, setImportMode] = useState<'csv' | 'pdf'>('csv');
  const [csvPreview, setCsvPreview] = useState<{ total: number; valid: number; invalid: number; questions: any[] } | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [importProgress, setImportProgress] = useState<number | null>(null);

  // PDF Import States
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfBase64, setPdfBase64] = useState<string>('');
  const [pdfQuestions, setPdfQuestions] = useState<any[]>([]);
  const [isProcessingPdf, setIsProcessingPdf] = useState(false);

  const downloadSampleCSV = () => {
    const csvContent = "data:text/csv;charset=utf-8," 
      + "exam_type,class_level,subject,chapter,year,question_text,option_a,option_b,option_c,option_d,correct_answer,explanation,difficulty\n"
      + "JEE,Class 12,Physics,Electrostatics,2024,\"What is the electric field inside a perfectly conducting sphere?\",Zero,Infinite,Variable,Depends on charge,A,\"Electric field inside a conductor is zero under electrostatic conditions.\",Easy\n"
      + "NEET,Class 11,Chemistry,Some Basic Concepts of Chemistry,2023,\"Who proposed the law of conservation of mass?\",Antoine Lavoisier,John Dalton,Joseph Proust,Robert Boyle,A,\"Antoine Lavoisier established mass conservation in chemical reactions.\",Medium";
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "study_yatra_sample_pyqs.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCSVFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const text = evt.target?.result as string;
      setCsvText(text);
      analyzeCSVData(text);
    };
    reader.readAsText(file);
  };

  const analyzeCSVData = async (rawText: string) => {
    setIsParsing(true);
    setCsvPreview(null);
    try {
      const res = await fetch('/api/questions/parse-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvText: rawText })
      });
      const data = await res.json();
      if (res.ok) {
        setCsvPreview(data);
      } else {
        triggerNotification(data.error || 'Failed to parse CSV data.');
      }
    } catch (err: any) {
      triggerNotification('Failed to communicate with CSV analysis service.');
    } finally {
      setIsParsing(false);
    }
  };

  const commitCSVImport = async () => {
    if (!csvPreview || csvPreview.questions.length === 0) return;
    const validQuestions = csvPreview.questions.filter(q => q.isValid);
    if (validQuestions.length === 0) {
      triggerNotification('No valid questions found to import.');
      return;
    }

    setImportProgress(10);
    try {
      const interval = setInterval(() => {
        setImportProgress(p => p !== null && p < 90 ? p + 20 : p);
      }, 300);

      const res = await fetch('/api/questions/import-commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionsList: validQuestions })
      });

      clearInterval(interval);
      setImportProgress(100);

      const data = await res.json();
      if (res.ok) {
        triggerNotification(`Mubarak ho! ${data.count} questions successfully committed to Cloud SQL PostgreSQL database!`);
        setCsvPreview(null);
        setCsvText('');
        loadAllAdminData();
      } else {
        triggerNotification(data.error || 'Failed to write CSV questions.');
      }
    } catch (err: any) {
      triggerNotification('Connection error while committing questions.');
    } finally {
      setTimeout(() => setImportProgress(null), 1000);
    }
  };

  const handlePDFChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfFile(file);
    
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      setPdfBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const handlePDFProcess = async () => {
    if (!pdfBase64) {
      triggerNotification('Please select or upload a valid PDF document.');
      return;
    }
    setIsProcessingPdf(true);
    setPdfQuestions([]);
    try {
      const res = await fetch('/api/pdf/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pdfBase64,
          chaptersList: chapters.map(c => c.name)
        })
      });
      const data = await res.json();
      if (res.ok) {
        setPdfQuestions(data.questions);
        triggerNotification(`Gemini parsed ${data.count} MCQ questions successfully with chapter detection!`);
      } else {
        triggerNotification(data.error || 'AI PDF Extraction failed.');
      }
    } catch (err: any) {
      triggerNotification('AI Service communication failed.');
    } finally {
      setIsProcessingPdf(false);
    }
  };

  const commitPDFQuestions = async () => {
    if (pdfQuestions.length === 0) return;
    setImportProgress(20);
    try {
      const interval = setInterval(() => {
        setImportProgress(p => p !== null && p < 95 ? p + 15 : p);
      }, 250);

      const res = await fetch('/api/questions/import-commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionsList: pdfQuestions })
      });

      clearInterval(interval);
      setImportProgress(100);

      const data = await res.json();
      if (res.ok) {
        triggerNotification(`Successfully imported ${data.count} AI extracted questions into Cloud SQL!`);
        setPdfQuestions([]);
        setPdfFile(null);
        setPdfBase64('');
        loadAllAdminData();
      } else {
        triggerNotification(data.error || 'Failed saving PDF questions.');
      }
    } catch (err: any) {
      triggerNotification('Failed connection during saving.');
    } finally {
      setTimeout(() => setImportProgress(null), 1000);
    }
  };
  
  // Simulated dynamic users (since auth is persistent on local simulation)
  const [simulatedUsers, setSimulatedUsers] = useState<UserProfile[]>([
    { name: 'Aman Kumar', targetExam: 'JEE', academicLevel: 'Class 12', role: 'Student', isPremium: true },
    { name: 'Sneha Patel', targetExam: 'NEET', academicLevel: 'Dropper', role: 'Student', isPremium: false },
    { name: 'Rahul Verma', targetExam: 'CBSE', academicLevel: 'Class 11', role: 'Student', isPremium: false },
    { name: 'Arjun Singh', targetExam: 'JEE', academicLevel: 'Dropper', role: 'Student', isPremium: true },
    { name: 'Advitiya Kumar', targetExam: 'JEE', academicLevel: 'Class 12', role: 'Student', isPremium: false }
  ]);

  useEffect(() => {
    loadAllAdminData();
    
    // Prep branding inputs
    setBLogoText(branding.logoText);
    setBLogoColor(branding.logoColor);
    setBHeadline(branding.heroHeadline);
    setBSubhead(branding.heroSubheadline);
    setBBannerUrl(branding.heroBannerUrl);
    setBLogoUrl(branding.logoUrl || 'https://raw.githubusercontent.com/mradvitiyalive-maker/logo/main/6147921504847466773.jpg');
    setBPlaylistUrl(branding.youtubePlaylistUrl || 'https://youtube.com/playlist?list=PLgr_pCxL9SgBtG3epg2NMy-9X-2aB0xH0');
  }, [branding]);

  const loadAllAdminData = async () => {
    setQuestions(getStoredQuestions());
    setChapters(getStoredChapters());
    setBookings(getStoredBookings());
    setVideos(getStoredVideos());

    // Load Doubts from database API
    try {
      const token = await auth.currentUser?.getIdToken();
      if (token) {
        const res = await fetch('/api/doubts', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (res.ok) {
          const doubtsData = await res.json();
          setDoubts(doubtsData);
        } else {
          setDoubts(getStoredDoubts());
        }
      } else {
        setDoubts(getStoredDoubts());
      }
    } catch (err) {
      console.error('Failed to load doubts from db:', err);
      setDoubts(getStoredDoubts());
    }

    // Autofill first chapter choice
    const initialChs = getStoredChapters();
    if (initialChs.length > 0) {
      setQChapterId(initialChs[0].id);
      setVidChapterId(initialChs[0].id);
    }
  };

  // 1. QUESTION MANAGEMENT ACTIONS
  const handleManualQuestionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qText.trim() || !qOptA.trim()) return;

    const newQ: Question = {
      id: `question-${Date.now()}`,
      chapterId: qChapterId,
      examType: qExam,
      subject: qSubject,
      year: Number(qYear),
      questionText: qText.trim(),
      options: {
        A: qOptA.trim(),
        B: qOptB.trim(),
        C: qOptC.trim(),
        D: qOptD.trim()
      },
      correctAnswer: qCorrect,
      explanation: qExp.trim() || 'No explanation provided yet.',
      concept: qConcept.trim() || 'General Practice Chapter',
      difficulty: qDiff,
      imageUrl: qImgUrl.trim() || undefined
    };

    saveQuestion(newQ);
    setQuestions(getStoredQuestions());
    
    // Reset inputs
    setQText('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQExp('');
    setQConcept('');
    setQImgUrl('');

    triggerNotification('Sahi hai! Manual PYQ question saved to database successfully.');
  };

  const handleDuplicateQuestion = (q: Question) => {
    const dup: Question = {
      ...q,
      id: `question-dup-${Date.now()}`,
      questionText: `[DUPLICATE] ${q.questionText}`
    };
    saveQuestion(dup);
    setQuestions(getStoredQuestions());
    triggerNotification('Question duplicated successfully.');
  };

  const handleDeleteQuestion = (id: string) => {
    deleteStoredQuestion(id);
    setQuestions(getStoredQuestions());
    triggerNotification('Question permanently deleted from database.');
  };

  // CSV Bulk Upload Reader simulation
  const handleCSVUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) return;

    try {
      const rows = csvText.split('\n');
      let successCount = 0;

      rows.forEach((row, index) => {
        if (index === 0 && row.toLowerCase().includes('question_text')) return; // skip header row if present
        
        const cols = row.split(',');
        if (cols.length >= 10) {
          // Columns structure: exam, subject, chapterId, year, txt, a, b, c, d, correct, explanation, difficulty
          const [examVal, subVal, chIdVal, yearVal, txtVal, aVal, bVal, cVal, dVal, correctVal, expVal, diffVal, imgVal] = cols.map(c => c.trim().replace(/^"|"$/g, ''));
          
          if (txtVal && aVal && correctVal) {
            const parsedQ: Question = {
              id: `csv-q-${Date.now()}-${index}`,
              chapterId: chIdVal || qChapterId,
              examType: (examVal as Exam) || 'JEE',
              subject: (subVal as Subject) || 'Physics',
              year: Number(yearVal) || 2024,
              questionText: txtVal,
              options: {
                A: aVal,
                B: bVal || 'Option B',
                C: cVal || 'Option C',
                D: dVal || 'Option D'
              },
              correctAnswer: (correctVal as 'A' | 'B' | 'C' | 'D') || 'A',
              explanation: expVal || 'Direct formula and analytical evaluation.',
              concept: 'Bulk CSV preloaded topic',
              difficulty: (diffVal as 'Easy' | 'Medium' | 'Hard') || 'Medium',
              imageUrl: imgVal || undefined
            };
            saveQuestion(parsedQ);
            successCount++;
          }
        }
      });

      setQuestions(getStoredQuestions());
      setCsvText('');
      triggerNotification(`CSV bulk parse finished! Imported ${successCount} questions into database successfully.`);
    } catch (err) {
      triggerNotification('CSV format parse error. Please check commas separation.');
    }
  };

  // 2. USER ACTIONS
  const handleUpgradeUser = (idx: number) => {
    const list = [...simulatedUsers];
    list[idx].isPremium = true;
    setSimulatedUsers(list);
    triggerNotification(`Upgraded student ${list[idx].name} to Premium plane status.`);
  };

  const handleDowngradeUser = (idx: number) => {
    const list = [...simulatedUsers];
    list[idx].isPremium = false;
    setSimulatedUsers(list);
    triggerNotification(`Reverted ${list[idx].name} to Free plan rules.`);
  };

  const handleSuspendUser = (idx: number) => {
    const list = [...simulatedUsers];
    const name = list[idx].name;
    list.splice(idx, 1); // remove / suspend
    setSimulatedUsers(list);
    triggerNotification(`Suspended student access profile for ${name}.`);
  };

  // 3. VIDEOS
  const handleVideoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidTitle.trim() || !vidUrl.trim()) return;

    const newV: ChapterVideo = {
      id: `video-${Date.now()}`,
      chapterId: vidChapterId,
      title: vidTitle.trim(),
      url: vidUrl.trim()
    };

    saveVideo(newV);
    setVideos(getStoredVideos());
    
    setVidTitle('');
    setVidUrl('');
    triggerNotification('Chapter conceptual video assigned successfully!');
  };

  // 4. BRANDING MANAGEMENT
  const handleBrandingSave = (e: React.FormEvent) => {
    e.preventDefault();
    
    const config: BrandingConfig = {
      logoText: bLogoText.trim(),
      logoColor: bLogoColor.trim(),
      heroHeadline: bHeadline.trim(),
      heroSubheadline: bSubhead.trim(),
      heroBannerUrl: bBannerUrl.trim(),
      logoUrl: bLogoUrl.trim(),
      youtubePlaylistUrl: bPlaylistUrl.trim()
    };

    saveBrandingConfig(config);
    onRefreshBranding(); // reload top parent branding
    triggerNotification('Study Yatra application branding assets updated successfully!');
  };

  // 5. DOUBT RESOLVE
  const handleDoubtReplySubmit = async (id: string) => {
    const text = adminReplyText[id];
    if (!text || !text.trim()) return;

    replyToDoubt(id, text.trim());
    
    try {
      const token = await auth.currentUser?.getIdToken();
      if (token) {
        await fetch(`/api/doubts/${id}/reply`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            replyText: text.trim()
          })
        });
      }
    } catch (err) {
      console.error('Failed to reply to doubt in db:', err);
    }

    loadAllAdminData();
    
    // reset draft
    setAdminReplyText(prev => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });

    triggerNotification('Solution reply submitted to student workspace.');
  };

  // 6. BOOKING RESOLVE
  const handleApproveBooking = (id: string) => {
    updateBookingStatus(id, 'Approved');
    setBookings(getStoredBookings());
    triggerNotification('Mentorship demo booking pre-authorized and approved! OTP is dispatched.');
  };

  const handleCompleteBooking = (id: string) => {
    updateBookingStatus(id, 'Completed');
    setBookings(getStoredBookings());
    triggerNotification('Live mentorship tutorial class marked completed across files.');
  };

  const triggerNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 5000);
  };

  // Helper calculation for total premium revenue
  const calculateTotalRevenue = (): number => {
    // ₹1000 per premium user + ₹500 per approved/paid booking
    const premiumSimCount = simulatedUsers.filter(u => u.isPremium).length;
    const paidBookingsCount = bookings.filter(b => b.paid && b.amount > 0).length;
    return (premiumSimCount * 1000) + (paidBookingsCount * 500);
  };

  // Render RBAC Guard if not labeled Admin
  if (user.role !== 'Admin') {
    return (
      <div className="max-w-xl mx-auto py-16 px-6 font-sans text-center space-y-6">
        <div className="w-20 h-20 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-3xl mx-auto shadow-md">
          <ShieldAlert className="h-10 w-10 text-purple-600" />
        </div>
        
        <div className="space-y-2">
          <h2 className="text-2xl font-black font-poppins text-slate-800 dark:text-white">Admin Privileges Required</h2>
          <p className="text-sm text-slate-500 leading-relaxed">
            Aap abhi <strong>Student Perspective</strong> se website view kar rahe ho. Admin control panel ko explore karne ke liye:
          </p>
        </div>

        {/* Quick helper switch action */}
        <div className="p-4 bg-purple-50/50 dark:bg-slate-900 border border-purple-200/50 dark:border-purple-800 rounded-2xl text-xs space-y-3 leading-normal">
          <p className="text-purple-800 dark:text-purple-300 font-semibold">
            🚀 Screen ke sabse upar, Navbar me right corner me <strong className="bg-purple-100 dark:bg-purple-950 px-2 py-0.5 rounded ml-1">Role: Student</strong> button coordinate toggle click karein!
          </p>
          <p className="text-slate-400">
            Switching roles dynamically swaps database visibility between Students testing practice class rooms and Teachers managing exam curriculum CSVs.
          </p>
        </div>
      </div>
    );
  }

  // Searched simulated users
  const searchedSimUsers = simulatedUsers.filter(u => 
    u.name.toLowerCase().includes(userSearchText.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 font-sans">
      
      {/* Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-205 dark:border-slate-800 pb-4 gap-4">
        <div className="text-left">
          <span className="bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-400 text-[10px] font-black px-2.5 py-1 rounded uppercase tracking-wider font-poppins">
            🛡️ ROLE: SYSTEM ADMINISTRATOR CONTROL SUITE
          </span>
          <h2 className="text-3xl font-extrabold font-poppins text-slate-900 dark:text-white mt-1">Study Yatra System Management</h2>
        </div>

        {/* Sub Navigation Bar of Admin */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'analytics', label: 'Platform Stats', icon: BarChart },
            { id: 'questions', label: 'PYQ Upload', icon: Upload },
            { id: 'users', label: 'User Ledger', icon: Users },
            { id: 'videos', label: 'Videos Curator', icon: Video },
            { id: 'doubts', label: 'Doubt Inbox', icon: HelpCircle },
            { id: 'mentorship', label: 'Guidance slots', icon: ShieldCheck },
            { id: 'branding', label: 'Home Branding', icon: Settings }
          ].map((sub) => {
            const Icon = sub.icon;
            return (
              <button
                key={sub.id}
                id={`admin-tab-${sub.id}`}
                onClick={() => setActiveSubTab(sub.id)}
                className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeSubTab === sub.id
                    ? 'bg-purple-600 text-white shadow-sm font-semibold'
                    : 'bg-white hover:bg-slate-50 text-slate-600 dark:bg-slate-900 dark:text-slate-350 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{sub.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {notification && (
        <div className="bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-400 border border-purple-250 p-4 rounded-2xl text-xs font-semibold flex items-center space-x-2 shadow-sm animate-fade-in text-left">
          <CheckCircle className="h-5 w-5 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* SUB-TABS VIEWER PANELS */}

      {/* A. ANALYTICS PRESETS PANEL */}
      {activeSubTab === 'analytics' && (
        <div id="sub-panel-analytics" className="space-y-6 animate-slide-up">
          
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            
            <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm text-left">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-poppins">Daily Active Users</span>
              <p className="text-3xl font-mono font-black text-slate-800 dark:text-white mt-1">1,412</p>
              <div className="flex items-center text-[10px] text-emerald-500 font-semibold mt-2">
                <span>+12.8% from yesterday</span>
              </div>
            </div>

            <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm text-left">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-poppins">Monthly Active Users</span>
              <p className="text-3xl font-mono font-black text-slate-800 dark:text-white mt-1">15,820</p>
              <div className="flex items-center text-[10px] text-emerald-500 font-semibold mt-2">
                <span>Target exam season peak</span>
              </div>
            </div>

            <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm text-left">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-poppins">Questions Solved Today</span>
              <p className="text-3xl font-mono font-black text-slate-800 dark:text-white mt-1">42,912</p>
              <div className="flex items-center text-[10px] text-blue-500 font-semibold mt-2">
                <span>Core classroom practicing metrics</span>
              </div>
            </div>

            <div className="p-5 bg-gradient-to-br from-purple-600 to-indigo-700 text-white rounded-3xl shadow-md text-left">
              <span className="text-[10px] font-bold text-slate-200 uppercase tracking-widest block font-poppins">Premium Revenue</span>
              <p className="text-3xl font-mono font-black mt-1">₹{calculateTotalRevenue().toLocaleString()}</p>
              <div className="flex items-center text-[10px] text-amber-300 font-semibold mt-2">
                <span>UPGRADE LEDGER LOGS FIXED</span>
              </div>
            </div>

          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Top chapters */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm text-left space-y-4">
              <h3 className="text-sm font-bold font-poppins uppercase tracking-wider text-slate-500">Top Chapter Practices:</h3>
              <div className="space-y-3">
                {[
                  { name: 'Units and Measurements', count: '4,102 sessions', share: 'Physics 11' },
                  { name: 'Some Basic Concepts of Chemistry', count: '3,820 sessions', share: 'Chemistry 11' },
                  { name: 'Motion in a Straight Line', count: '2,410 sessions', share: 'Physics 11' },
                  { name: 'Complex Numbers', count: '1,980 sessions', share: 'Mathematics 11' }
                ].map((tc, i) => (
                  <div key={i} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">{tc.name}</span>
                      <span className="text-[10px] text-slate-450 block font-mono">{tc.share}</span>
                    </div>
                    <span className="text-xs font-mono font-semibold text-blue-600 dark:text-blue-400">{tc.count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Top subjects */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm text-left space-y-4">
              <h3 className="text-sm font-bold font-poppins uppercase tracking-wider text-slate-500">Top Subjects:</h3>
              <div className="space-y-3">
                {[
                  { name: 'Physics (Bhautiki)', count: '45% volume', isHigh: true },
                  { name: 'Chemistry (Rasayan)', count: '30% volume', isHigh: false },
                  { name: 'Mathematics (Ganit)', count: '15% volume', isHigh: false },
                  { name: 'Botany & Zoology', count: '10% volume', isHigh: false }
                ].map((tc, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>{tc.name}</span>
                      <span>{tc.count}</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-950 h-2 rounded-full overflow-hidden">
                      <div 
                        className={`h-2 rounded-full ${tc.isHigh ? 'bg-purple-600' : 'bg-blue-500'}`}
                        style={{ width: tc.count }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>
      )}

      {/* B. PYQ SINGLE AND CSV BULK UPLOAD */}
      {activeSubTab === 'questions' && (
        <div id="sub-panel-questions" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-slide-up text-left">
          
          {/* PREMIUM CSV & AI PDF IMPORT PORTAL (Widescreen 12-col layout) */}
          <div className="lg:col-span-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-200 dark:border-slate-800 pb-4 gap-4">
              <div className="space-y-1">
                <span className="text-[10px] bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-400 font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider font-poppins">
                  ⚡ INSTANT ACADEMIC LOAD ENGINE
                </span>
                <h3 className="text-xl font-black font-poppins">PYQ Bulk Import & Extraction Portal</h3>
              </div>

              {/* Toggle Modes Control tab header */}
              <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-950 rounded-2xl border border-slate-200/40 dark:border-slate-850">
                <button
                  type="button"
                  onClick={() => setImportMode('csv')}
                  className={`px-4 py-2 text-xs font-bold font-poppins rounded-xl transition-all cursor-pointer ${
                    importMode === 'csv'
                      ? 'bg-white dark:bg-slate-900 text-purple-650 dark:text-purple-400 shadow-sm'
                      : 'text-slate-450 hover:text-slate-700 dark:hover:text-slate-350'
                  }`}
                >
                  CSV Import System
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('pdf')}
                  className={`px-4 py-2 text-xs font-bold font-poppins rounded-xl transition-all cursor-pointer ${
                    importMode === 'pdf'
                      ? 'bg-white dark:bg-slate-900 text-purple-650 dark:text-purple-400 shadow-sm'
                      : 'text-slate-450 hover:text-slate-700 dark:hover:text-slate-350'
                  }`}
                >
                  AI PDF Extraction
                </button>
              </div>
            </div>

            {/* PROGRESS BAR INDICATOR FOR DB COMMITS */}
            {importProgress !== null && (
              <div className="space-y-2 p-4 bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/30 rounded-2xl">
                <div className="flex justify-between items-center text-xs font-bold text-purple-600 dark:text-purple-400 font-poppins">
                  <span>Saving questions to Cloud SQL PostgreSQL...</span>
                  <span>{importProgress}%</span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div className="h-full bg-purple-600 rounded-full transition-all duration-300" style={{ width: `${importProgress}%` }} />
                </div>
              </div>
            )}

            {/* MODE 1: CSV IMPORT SYSTEM */}
            {importMode === 'csv' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                  <div className="space-y-4">
                    <p className="text-xs text-slate-450 leading-relaxed">
                      Upload your Excel or CSV syllabus spreadsheets directly. Ensure columns are structured according to Study Yatra PYQ boundaries:<br/>
                      <span className="font-mono bg-slate-50 dark:bg-slate-950 p-1.5 rounded block text-[10px] text-purple-600 dark:text-purple-400 mt-2 line-clamp-2">
                        exam_type, class_level, subject, chapter, year, question_text, option_a, option_b, option_c, option_d, correct_answer, explanation, difficulty
                      </span>
                    </p>

                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={downloadSampleCSV}
                        className="flex items-center space-x-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-850 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
                        <span>Download Sample CSV</span>
                      </button>

                      <label className="flex items-center space-x-1.5 px-4 py-2.5 bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/50 text-purple-700 dark:text-purple-400 rounded-xl text-xs font-bold cursor-pointer border border-purple-200/50">
                        <Upload className="h-4 w-4" />
                        <span>Browse / Upload CSV</span>
                        <input
                          type="file"
                          accept=".csv"
                          onChange={handleCSVFileChange}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="space-y-2 text-left">
                      <span className="text-xs font-bold text-slate-400 uppercase">Or Paste raw CSV Rows:</span>
                      <textarea
                        rows={5}
                        value={csvText}
                        onChange={(e) => setCsvText(e.target.value)}
                        placeholder='JEE,Class 12,Physics,Electrostatics,2024,"What is electric charge?",Positive,Negative,Neutral,All,D,"Explanation notes",Easy'
                        className="w-full p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-220 dark:border-slate-800 rounded-2xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                      <button
                        type="button"
                        onClick={() => analyzeCSVData(csvText)}
                        disabled={isParsing || !csvText.trim()}
                        className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white rounded-xl text-xs font-extrabold cursor-pointer"
                      >
                        {isParsing ? 'Analyzing spreadsheet rows...' : 'Verify & Parse Text'}
                      </button>
                    </div>
                  </div>

                  {/* CSV ANALYSIS SUMMARY VIEW */}
                  {csvPreview && (
                    <div className="bg-slate-50/50 dark:bg-slate-950/40 p-5 rounded-3xl border border-slate-200 dark:border-slate-850 space-y-4 animate-fade-in text-left">
                      <h4 className="text-sm font-bold font-poppins text-slate-800 dark:text-slate-200">CSV Validation Preview</h4>
                      
                      <div className="grid grid-cols-3 gap-3">
                        <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/50 text-center">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Total Found</span>
                          <span className="text-lg font-black font-mono text-slate-800 dark:text-white">{csvPreview.total}</span>
                        </div>
                        <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl border border-emerald-100 text-center">
                          <span className="text-[9px] uppercase font-bold text-emerald-500 block">Valid</span>
                          <span className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">{csvPreview.valid}</span>
                        </div>
                        <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl border border-red-100 text-center">
                          <span className="text-[9px] uppercase font-bold text-red-500 block">Invalid</span>
                          <span className="text-lg font-black font-mono text-red-650 dark:text-red-400">{csvPreview.invalid}</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Previewing First 10 questions:</span>
                        <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-850 space-y-2 text-xs">
                          {csvPreview.questions.slice(0, 10).map((q, idx) => (
                            <div key={idx} className="pt-2 text-[11px] font-sans">
                              <div className="flex justify-between items-start">
                                <span className="font-bold text-slate-700 dark:text-slate-300">Q{idx + 1}: {q.questionText}</span>
                                <span className={`px-2 py-0.5 rounded text-[8px] font-bold ${q.isValid ? 'bg-emerald-100 text-emerald-700' : 'bg-red-105 text-red-700'}`}>
                                  {q.isValid ? 'Valid' : 'Invalid'}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-450 mt-1 uppercase font-mono">
                                {q.examType} • {q.classLevel} • {q.subject} • {q.chapter}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex gap-3 justify-end pt-2 border-t border-slate-200/50 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => setCsvPreview(null)}
                          className="px-4 py-2 text-xs bg-slate-200/60 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-xl"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={commitCSVImport}
                          disabled={csvPreview.valid === 0}
                          className="px-5 py-2 text-xs bg-purple-650 hover:bg-purple-750 text-white font-black rounded-xl shadow-md"
                        >
                          Import All ({csvPreview.valid} Questions)
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* MODE 2: AI PDF MCQ EXTRACTION */}
            {importMode === 'pdf' && (
              <div className="space-y-6">
                <div className="space-y-4">
                  <div className="p-6 border-2 border-dashed border-purple-200 dark:border-purple-800 rounded-3xl text-center bg-purple-50/5 dark:bg-purple-950/5 relative">
                    <Upload className="h-8 w-8 text-purple-500 mx-auto mb-3" />
                    <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 font-poppins">Upload Class Study Materials & Exam PDFs</h4>
                    <p className="text-[10px] text-slate-400 mt-1 max-w-md mx-auto">
                      AI System auto extracts all MCQ questions, recommended subjects, difficulty level multipliers, and guesses correct chapters!
                    </p>

                    <div className="mt-4 flex justify-center">
                      <label className="px-4 py-2.5 bg-purple-650 dark:bg-purple-800 hover:bg-purple-750 text-white text-xs font-bold rounded-xl cursor-pointer shadow-sm">
                        <span>{pdfFile ? `Selected: ${pdfFile.name}` : 'Select PDF Document'}</span>
                        <input
                          type="file"
                          accept="application/pdf"
                          onChange={handlePDFChange}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {pdfFile && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handlePDFProcess}
                        disabled={isProcessingPdf}
                        className="px-6 py-3 bg-purple-600 hover:bg-purple-750 active:bg-purple-800 text-white text-xs font-black rounded-xl shadow-md flex items-center justify-center space-x-2"
                      >
                        {isProcessingPdf ? (
                          <>
                            <RefreshCw className="h-4 w-4 animate-spin text-white" />
                            <span>Gemini Reading PDF Pages & Structuring...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-4 w-4" />
                            <span>Process with Gemini (Extract MCQs)</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* PDF REVIEW SCREEN */}
                  {pdfQuestions.length > 0 && (
                    <div className="space-y-4 text-left border-t border-slate-100 dark:border-slate-800 pt-6">
                      <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl">
                        <div>
                          <h4 className="text-sm font-black text-slate-800 dark:text-slate-200">Review AI Extracted Questions</h4>
                          <span className="text-[10px] text-purple-650 font-bold uppercase font-poppins">Found {pdfQuestions.length} Pyqs matching categories</span>
                        </div>
                        <button
                          type="button"
                          onClick={commitPDFQuestions}
                          className="px-5 py-2.5 bg-purple-650 hover:bg-purple-750 font-black text-xs text-white rounded-xl shadow-md transition-all cursor-pointer"
                        >
                          Commit Extracts to Postgres SQL ({pdfQuestions.length} Items)
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {pdfQuestions.map((pq, idx) => (
                          <div key={idx} className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3 shadow-sm relative">
                            <span className="absolute top-2 right-4 text-[10px] font-mono text-slate-400 uppercase">MCQ Question {idx + 1}</span>

                            <div className="space-y-1 mt-2">
                              <span className="text-[10px] font-bold text-slate-450 uppercase">Question Body:</span>
                              <textarea
                                value={pq.questionText}
                                onChange={(e) => {
                                  const updated = [...pdfQuestions];
                                  updated[idx].questionText = e.target.value;
                                  setPdfQuestions(updated);
                                }}
                                className="w-full text-xs p-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                                rows={2}
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              {['A', 'B', 'C', 'D'].map((opt) => (
                                <div key={opt} className="space-y-0.5">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase">Option {opt}:</span>
                                  <input
                                    type="text"
                                    value={pq[`option${opt}`] || pq[`option_${opt.toLowerCase()}`] || ''}
                                    onChange={(e) => {
                                      const updated = [...pdfQuestions];
                                      updated[idx][`option${opt}`] = e.target.value;
                                      setPdfQuestions(updated);
                                    }}
                                    className="w-full text-xs p-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                                  />
                                </div>
                              ))}
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-2">
                              <div className="space-y-1">
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Correct Answer Key:</span>
                                <select
                                  value={pq.correctAnswer}
                                  onChange={(e) => {
                                    const updated = [...pdfQuestions];
                                    updated[idx].correctAnswer = e.target.value;
                                    setPdfQuestions(updated);
                                  }}
                                  className="w-full p-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-purple-650"
                                >
                                  <option value="A">Option A</option>
                                  <option value="B">Option B</option>
                                  <option value="C">Option C</option>
                                  <option value="D">Option D</option>
                                </select>
                              </div>

                              <div className="space-y-1 text-left">
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Chapter Topic Mapping:</span>
                                <select
                                  value={pq.chapter}
                                  onChange={(e) => {
                                    const updated = [...pdfQuestions];
                                    updated[idx].chapter = e.target.value;
                                    setPdfQuestions(updated);
                                  }}
                                  className="w-full p-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                                >
                                  {chapters.map(ch => (
                                    <option key={ch.id} value={ch.name}>{ch.name} ({ch.subject})</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Manual question insertion card (Grid 8) */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-6">
            <div className="flex items-center space-x-2">
              <Plus className="h-5 w-5 text-blue-500" />
              <h3 className="text-base font-bold font-poppins">Insert Question manually</h3>
            </div>
            
            <form onSubmit={handleManualQuestionSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Exam */}
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase">Exam Type:</span>
                <select 
                  value={qExam} 
                  onChange={(e) => setQExam(e.target.value as Exam)} 
                  className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-850 dark:text-slate-200 border border-slate-220 rounded-xl font-semibold focus:outline-none"
                >
                  <option value="JEE">JEE Main</option>
                  <option value="NEET">NEET Entrance</option>
                  <option value="CBSE">CBSE Boards</option>
                </select>
              </div>

              {/* Subject */}
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase">Subject:</span>
                <select 
                  value={qSubject} 
                  onChange={(e) => setQSubject(e.target.value as Subject)}
                  className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-850 dark:text-slate-200 border border-slate-220 rounded-xl font-semibold focus:outline-none"
                >
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Biology">Biology</option>
                  <option value="Botany">Botany (NEET)</option>
                  <option value="Zoology">Zoology (NEET)</option>
                </select>
              </div>

              {/* Assigned Chapter ID */}
              <div className="space-y-1 col-span-1 sm:col-span-2">
                <span className="text-xs font-bold text-slate-400 uppercase">Assign to Chapter Topic:</span>
                <select
                  value={qChapterId}
                  onChange={(e) => setQChapterId(e.target.value)}
                  className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-850 dark:text-slate-200 border border-slate-220 rounded-xl font-semibold focus:outline-none"
                >
                  {chapters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      [{ch.exam}] ({ch.level}) - {ch.subject} : {ch.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Year & Difficulty */}
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase">PYQ Exam Year:</span>
                <input
                  type="number"
                  value={qYear}
                  onChange={(e) => setQYear(Number(e.target.value))}
                  className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-220 rounded-xl font-mono"
                />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase">Difficulty:</span>
                <select
                  value={qDiff}
                  onChange={(e) => setQDiff(e.target.value as 'Easy' | 'Medium' | 'Hard')}
                  className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-850 dark:text-slate-200 border border-slate-220 rounded-xl font-semibold"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>

              {/* Question Text */}
              <div className="space-y-1 col-span-1 sm:col-span-2">
                <span className="text-xs font-bold text-slate-400 uppercase">Question Text formula:</span>
                <textarea
                  rows={3}
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  placeholder="e.g. Find the acceleration value of a pulley block constant..."
                  className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-950 text-slate-850 dark:text-slate-200 border border-slate-220 rounded-xl"
                />
              </div>

              {/* Options */}
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-405 uppercase">Option A:</span>
                <input 
                  type="text" 
                  value={qOptA} 
                  onChange={(e) => setQOptA(e.target.value)} 
                  className="w-full p-2 bg-slate-50 dark:bg-slate-950 border text-xs text-slate-800 dark:text-slate-200 border-slate-220 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-405 uppercase">Option B:</span>
                <input 
                  type="text" 
                  value={qOptB} 
                  onChange={(e) => setQOptB(e.target.value)} 
                  className="w-full p-2 bg-slate-50 dark:bg-slate-950 border text-xs text-slate-800 dark:text-slate-200 border-slate-220 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-405 uppercase">Option C:</span>
                <input 
                  type="text" 
                  value={qOptC} 
                  onChange={(e) => setQOptC(e.target.value)} 
                  className="w-full p-2 bg-slate-50 dark:bg-slate-950 border text-xs text-slate-800 dark:text-slate-200 border-slate-220 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-405 uppercase">Option D:</span>
                <input 
                  type="text" 
                  value={qOptD} 
                  onChange={(e) => setQOptD(e.target.value)} 
                  className="w-full p-2 bg-slate-50 dark:bg-slate-950 border text-xs text-slate-800 dark:text-slate-200 border-slate-220 rounded-xl"
                />
              </div>

              {/* Correct key */}
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase">Correct key:</span>
                <select 
                  value={qCorrect} 
                  onChange={(e) => setQCorrect(e.target.value as 'A' | 'B' | 'C' | 'D')}
                  className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-220 rounded-xl font-bold"
                >
                  <option value="A">Option A</option>
                  <option value="B">Option B</option>
                  <option value="C">Option C</option>
                  <option value="D">Option D</option>
                </select>
              </div>

              {/* Concept tags */}
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase">Concept Heading:</span>
                <input 
                  type="text" 
                  value={qConcept} 
                  onChange={(e) => setQConcept(e.target.value)} 
                  placeholder="e.g. Laws of motion / Friction equations"
                  className="w-full p-2 bg-slate-50 dark:bg-slate-950 border text-xs text-slate-800 dark:text-slate-200 border-slate-220 rounded-xl"
                />
              </div>

              {/* Exp */}
              <div className="space-y-1 col-span-1 sm:col-span-2">
                <span className="text-xs font-bold text-slate-400 uppercase">Detailed Solution Explanation:</span>
                <textarea
                  rows={2}
                  value={qExp}
                  onChange={(e) => setQExp(e.target.value)}
                  placeholder="Step-by-step formula derivation..."
                  className="w-full p-2 bg-slate-50 dark:bg-slate-950 border text-xs text-slate-800 dark:text-slate-200 border-slate-220 rounded-xl"
                />
              </div>

              {/* Image url */}
              <div className="space-y-1 col-span-1 sm:col-span-2">
                <span className="text-xs font-bold text-slate-400 uppercase">Conceptual diagram URL (Optional):</span>
                <input 
                  type="text" 
                  value={qImgUrl} 
                  onChange={(e) => setQImgUrl(e.target.value)} 
                  placeholder="Http diagram url"
                  className="w-full p-2 bg-slate-50 dark:bg-slate-950 border text-xs text-slate-800 dark:text-slate-200 border-slate-220 rounded-xl"
                />
              </div>

              <div className="col-span-1 sm:col-span-2 pt-2">
                <button
                  type="submit"
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold rounded-xl"
                >
                  Submit Question manual
                </button>
              </div>

            </form>

            <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-sm font-extrabold pb-3 text-slate-800 dark:text-white">Active Question entries in database ({questions.length})</h4>
              
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {questions.map((q) => (
                  <div key={q.id} className="py-2.5 flex justify-between items-center flex-wrap gap-2">
                    <div className="max-w-md truncate pr-4">
                      <span className="bg-slate-100 dark:bg-slate-850 px-2 py-0.5 rounded text-[9px] font-mono mr-2">[{q.id}]</span>
                      <strong className="text-slate-400">[{q.examType} {q.year}]</strong> {q.questionText}
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <button 
                        onClick={() => handleDuplicateQuestion(q)}
                        className="p-1 hover:text-blue-500 hover:bg-slate-100 rounded" 
                        title="Duplicate query"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      
                      <button 
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="p-1 hover:text-red-500 hover:bg-slate-100 rounded" 
                        title="Delete query"
                      >
                        <Trash className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>
      )}

      {/* C. USER MANAGEMENT WORKBENCH */}
      {activeSubTab === 'users' && (
        <div id="sub-panel-users" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-left space-y-4 animate-slide-up">
          <div className="flex justify-between items-center flex-wrap gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold font-poppins">Student Ledger Profiles</h3>
              <p className="text-xs text-slate-400">Suspend profiles or toggle Premium privileges instantly.</p>
            </div>

            <div className="relative max-w-xs">
              <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={userSearchText}
                onChange={(e) => setUserSearchText(e.target.value)}
                placeholder="Search user..."
                className="pl-8 pr-3 py-1.5 w-full text-xs bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-white border border-slate-220 rounded-xl"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-805 text-xs">
            {searchedSimUsers.map((su, idx) => (
              <div key={idx} className="py-3 flex flex-wrap justify-between items-center gap-4">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold">
                    {su.name[0]}
                  </div>
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white block">{su.name}</span>
                    <span className="text-[10px] text-slate-455">
                      Exam: {su.targetExam} • Class: {su.academicLevel}
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  {su.isPremium ? (
                    <span className="bg-amber-100 text-amber-800 font-extrabold text-[9px] px-2.5 py-0.5 rounded-full inline-flex items-center">
                      ⭐ PREMIUM
                    </span>
                  ) : (
                    <span className="bg-slate-100 text-slate-500 dark:bg-slate-800 text-[9px] px-2.5 py-0.5 rounded-full">
                      Free User
                    </span>
                  )}

                  <div className="flex items-center space-x-1.5">
                    {su.isPremium ? (
                      <button
                        onClick={() => handleDowngradeUser(idx)}
                        className="px-2.5 py-1 bg-slate-150 hover:bg-slate-205 text-slate-800 dark:bg-slate-800 dark:text-slate-300 rounded text-[10px]"
                      >
                        Downgrade
                      </button>
                    ) : (
                      <button
                        onClick={() => handleUpgradeUser(idx)}
                        className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded text-[10px]"
                      >
                        Upgrade Premium
                      </button>
                    )}

                    <button
                      onClick={() => handleSuspendUser(idx)}
                      className="px-2.5 py-1 bg-red-650 hover:bg-red-700 text-white rounded text-[10px]"
                    >
                      Suspend
                    </button>
                  </div>
                </div>

              </div>
            ))}
          </div>

        </div>
      )}

      {/* D. VIDEO ASSIGNMENTS WORKROOM */}
      {activeSubTab === 'videos' && (
        <div id="sub-panel-videos" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-slide-up text-left">
          
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
            <div className="flex items-center space-x-2">
              <Video className="h-5 w-5 text-red-500" />
              <h3 className="text-base font-bold font-poppins">Assign Conceptual Video</h3>
            </div>
            
            <form onSubmit={handleVideoSubmit} className="space-y-4">
              
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-450 uppercase">Select Destination Chapter:</span>
                <select
                  value={vidChapterId}
                  onChange={(e) => setVidChapterId(e.target.value)}
                  className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-220 rounded-xl"
                >
                  {chapters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      [{ch.exam}] {ch.subject} : {ch.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-450 uppercase">Video Title (Hindi-English):</span>
                <input
                  type="text"
                  required
                  value={vidTitle}
                  onChange={(e) => setVidTitle(e.target.value)}
                  placeholder="e.g. Electrostatics One-Shot Pyq series"
                  className="w-full p-2 bg-slate-50 dark:bg-slate-950 border text-xs border-slate-220 rounded-xl"
                />
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-450 uppercase">YouTube Link Embed URL:</span>
                <input
                  type="text"
                  required
                  value={vidUrl}
                  onChange={(e) => setVidUrl(e.target.value)}
                  placeholder="e.g. https://www.youtube.com/embed/dQw4w9WgXcQ"
                  className="w-full p-2 bg-slate-50 dark:bg-slate-950 border text-xs border-slate-220 rounded-xl font-mono"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold"
              >
                Upload & Assign Video
              </button>

            </form>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-805 rounded-3xl p-6 space-y-4">
            <h3 className="text-base font-bold font-poppins">Assigned videos catalog ({videos.length})</h3>
            
            <div className="divide-y divide-slate-105 dark:divide-slate-805 text-xs">
              {videos.map((v) => {
                const relativeCh = chapters.find(c => c.id === v.chapterId);
                return (
                  <div key={v.id} className="py-3 space-y-1">
                    <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                      <span>{v.title}</span>
                      <span className="text-[10px] text-red-600">Active</span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Destination Chapter: <strong className="text-blue-500">{relativeCh ? relativeCh.name : v.chapterId}</strong>
                    </p>
                    <span className="text-[9px] text-slate-450 font-mono italic block">{v.url}</span>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}

      {/* E. DOUBT INBOX MANAGER */}
      {activeSubTab === 'doubts' && (
        <div id="sub-panel-doubts" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-808 rounded-3xl p-6 text-left space-y-4 animate-slide-up">
          <h3 className="text-base font-bold font-poppins">Doubt Inbox (Teacher Desk)</h3>
          <p className="text-xs text-slate-400">Review student questions, examine equations photographs, and submit solutions replies.</p>

          <div className="space-y-6">
            {doubts.filter(d => d.status === 'Pending').length === 0 ? (
              <div className="p-8 text-center bg-slate-50 dark:bg-slate-950 rounded-2xl text-xs text-slate-500 font-medium">
                Sare doubts answers ho gaye! No pending questions in inbox right now.
              </div>
            ) : (
              doubts.filter(d => d.status === 'Pending').map((d) => (
                <div key={d.id} className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 text-xs space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-blue-600 uppercase">{d.subject} Doubt</span>
                    <span className="text-slate-400 font-mono">{new Date(d.timestamp).toLocaleString()}</span>
                  </div>

                  <p className="text-slate-800 dark:text-slate-300 font-medium whitespace-pre-line leading-relaxed">
                    Student <strong>{d.studentName}</strong> asked:<br />
                    "{d.doubtText}"
                  </p>

                  {d.imageUrl && (
                    <div className="max-w-2xl border bg-black border-slate-200 rounded-xl overflow-hidden">
                      <img src={d.imageUrl} alt="Equation document" referrerPolicy="no-referrer" className="h-40 object-contain mx-auto" />
                    </div>
                  )}

                  {/* Submission text reply */}
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      value={adminReplyText[d.id] || ''}
                      onChange={(e) => setAdminReplyText(prev => ({ ...prev, [d.id]: e.target.value }))}
                      placeholder="Write your beautiful step-by-step master solution explanation..."
                      className="w-full p-2.5 bg-white dark:bg-slate-900 border text-slate-800 border-slate-220 rounded-xl placeholder:text-slate-400 text-xs"
                    />
                    
                    <button
                      onClick={() => handleDoubtReplySubmit(d.id)}
                      disabled={!adminReplyText[d.id]?.trim()}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold"
                    >
                      Submit Response Solution
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* F. MENTORSHIP GUIDANCE BOOKINGS */}
      {activeSubTab === 'mentorship' && (
        <div id="sub-panel-mentorship" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-808 rounded-3xl p-6 text-left space-y-4 animate-slide-up">
          <h3 className="text-base font-bold font-poppins">Mentorship Slottings and Payments</h3>
          
          <div className="divide-y divide-slate-100 dark:divide-slate-805 text-xs">
            {bookings.map((b) => (
              <div key={b.id} className="py-4 flex flex-wrap justify-between items-start sm:items-center gap-4">
                <div className="space-y-1">
                  <span className="font-bold text-slate-900 dark:text-white capitalize block">
                    {b.studentName} • Subject: <strong className="text-blue-500">{b.subject}</strong>
                  </span>
                  <p className="text-slate-455">
                    Target: {b.exam} {b.level} • Contact: {b.contactNumber}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Slot Time: {b.preferredTime} • Price: {b.type} ({b.amount === 0 ? 'FREE' : `₹${b.amount}`})
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold ${
                    b.paid ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {b.paid ? 'PAID CONFIRMED' : 'UNPAID'}
                  </span>

                  {b.status === 'Pending' && (
                    <button
                      onClick={() => handleApproveBooking(b.id)}
                      className="px-3 py-1 bg-purple-600 hover:bg-purple-750 text-white rounded text-[10px]"
                    >
                      Approve & send Slot Link
                    </button>
                  )}

                  {b.status === 'Approved' && (
                    <button
                      onClick={() => handleCompleteBooking(b.id)}
                      className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px]"
                    >
                      Mark Complete
                    </button>
                  )}

                  {b.status === 'Completed' && (
                    <span className="bg-slate-100 text-slate-500 px-3 py-1 rounded text-[10px] font-bold block">
                      ARCHIVED DONE
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

        </div>
      )}

      {/* G. HOME BRANDING CONFIGS */}
      {activeSubTab === 'branding' && (
        <div id="sub-panel-branding" className="bg-white dark:bg-slate-900 border border-slate-205 dark:border-slate-800 rounded-3xl p-6 text-left max-w-2xl mx-auto space-y-6 animate-slide-up">
          <h3 className="text-base font-bold font-poppins">Branding customizer panel</h3>
          <p className="text-xs text-slate-400">Modify dynamic text headlines or accent colors live across Navbar, Footer, and Landing Hero cards.</p>

          <form onSubmit={handleBrandingSave} className="space-y-4 text-xs font-semibold">
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5 col-span-1">
                <span className="text-slate-400 uppercase">Logo Brand Text:</span>
                <input
                  type="text"
                  value={bLogoText}
                  onChange={(e) => setBLogoText(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-220 rounded-xl"
                />
              </div>
              <div className="space-y-1.5 col-span-1">
                <span className="text-slate-400 uppercase">Logo Accent Hex:</span>
                <input
                  type="text"
                  value={bLogoColor}
                  onChange={(e) => setBLogoColor(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-220 rounded-xl font-mono"
                />
              </div>
              <div className="space-y-1.5 col-span-1">
                <span className="text-slate-400 uppercase">Logo Image Preview:</span>
                <div className="flex gap-2 items-center p-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                  <div className="w-8 h-8 rounded-lg overflow-hidden bg-white shrink-0 flex items-center justify-center border border-slate-100">
                    <img 
                      src={bLogoUrl || 'https://raw.githubusercontent.com/mradvitiyalive-maker/logo/main/6147921504847466773.jpg'} 
                      alt="Logo preview" 
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <span className="text-[9px] text-slate-500 leading-tight font-poppins">Live customized active logo icon</span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-slate-400 uppercase block">Official Branding Logo URL:</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={bLogoUrl}
                  onChange={(e) => setBLogoUrl(e.target.value)}
                  className="flex-1 p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-220 rounded-xl font-mono"
                />
                <button
                  type="button"
                  onClick={() => setBLogoUrl('https://raw.githubusercontent.com/mradvitiyalive-maker/logo/main/6147921504847466773.jpg')}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-755 dark:text-slate-300 rounded-xl text-xs font-bold shrink-0 transition-all border border-slate-200 dark:border-slate-750"
                >
                  Apply Official Logo
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-slate-400 uppercase block">Global YouTube Playlist URL (Direct link):</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={bPlaylistUrl}
                  onChange={(e) => setBPlaylistUrl(e.target.value)}
                  className="flex-1 p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-220 rounded-xl font-mono"
                  placeholder="e.g. https://youtube.com/playlist?list=..."
                />
                <button
                  type="button"
                  onClick={() => setBPlaylistUrl('https://youtube.com/playlist?list=PLgr_pCxL9SgBtG3epg2NMy-9X-2aB0xH0')}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-755 dark:text-slate-300 rounded-xl text-xs font-bold shrink-0 transition-all border border-slate-200 dark:border-slate-750"
                >
                  Reset Default
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-slate-400 uppercase">Hero Headline Text (Lliteral language):</span>
              <textarea
                rows={2}
                value={bHeadline}
                onChange={(e) => setBHeadline(e.target.value)}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-220 rounded-xl leading-relaxed"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-slate-400 uppercase">Hero Subheadline Text:</span>
              <textarea
                rows={2}
                value={bSubhead}
                onChange={(e) => setBSubhead(e.target.value)}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-220 rounded-xl leading-relaxed"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-slate-400 uppercase block">Hero Banner Photograph URL:</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={bBannerUrl}
                  onChange={(e) => setBBannerUrl(e.target.value)}
                  className="flex-1 p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-220 rounded-xl font-mono"
                />
                <button
                  type="button"
                  onClick={() => setBBannerUrl('https://raw.githubusercontent.com/mradvitiyalive-maker/logo/df96650902274b41a0359109af8e96c4bcd5ca55/barrier%202.png')}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-750 dark:text-slate-300 rounded-xl text-xs font-bold shrink-0 transition-all border border-slate-200 dark:border-slate-750"
                >
                  Apply Official Banner
                </button>
              </div>
              {bBannerUrl && (
                <div className="mt-2 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 h-28 w-full relative bg-slate-50">
                  <img src={bBannerUrl} alt="Banner Preview" className="w-full h-full object-cover animate-fade-in" />
                  <span className="absolute bottom-1 right-2 bg-slate-900/70 text-[9px] text-white px-1.5 py-0.5 rounded font-mono">Current Banner Preview</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-purple-600 hover:bg-purple-750 text-white rounded-xl font-bold text-xs uppercase"
            >
              Commit assets branding changes
            </button>

          </form>
        </div>
      )}

    </div>
  );
}
