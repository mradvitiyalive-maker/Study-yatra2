import { pgTable, serial, text, timestamp, boolean, integer } from 'drizzle-orm/pg-core';

// Users table (UID is the Firebase UID)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  name: text('name'),
  email: text('email'),
  targetExam: text('target_exam'),
  classLevel: text('class_level'),
  plan: text('plan').default('Free'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Questions table
export const questions = pgTable('questions', {
  id: serial('id').primaryKey(),
  examType: text('exam_type').notNull(),
  classLevel: text('class_level').notNull(),
  subject: text('subject').notNull(),
  chapter: text('chapter').notNull(),
  year: text('year').notNull(),
  questionText: text('question_text').notNull(),
  optionA: text('option_a').notNull(),
  optionB: text('option_b').notNull(),
  optionC: text('option_c').notNull(),
  optionD: text('option_d').notNull(),
  correctAnswer: text('correct_answer').notNull(),
  explanation: text('explanation'),
  difficulty: text('difficulty').default('Medium').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Attempt tracking table
export const attempts = pgTable('attempts', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull(), // points to users.uid
  questionId: integer('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  selectedAnswer: text('selected_answer').notNull(),
  isCorrect: boolean('is_correct').notNull(),
  attemptedAt: timestamp('attempted_at').defaultNow(),
});

// Streaks table
export const streaks = pgTable('streaks', {
  userId: text('user_id').primaryKey(), // points to users.uid
  currentStreak: integer('current_streak').default(0).notNull(),
  longestStreak: integer('longest_streak').default(0).notNull(),
  lastActiveDate: text('last_active_date'),
});

// Doubts table
export const doubts = pgTable('doubts', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull(), // points to users.uid
  subject: text('subject').notNull(),
  question: text('question').notNull(),
  imageUrl: text('image_url'),
  status: text('status').default('unresolved').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

