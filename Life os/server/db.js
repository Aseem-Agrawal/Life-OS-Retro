import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(path.join(dataDir, 'lifeos.db'));

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS kv_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS todos (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'med',
    category TEXT NOT NULL DEFAULT 'GENERAL',
    completed INTEGER NOT NULL DEFAULT 0,
    due_date TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS schedule_blocks (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'FOCUS',
    source TEXT NOT NULL DEFAULT 'local',
    external_id TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    notes TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS habits (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tag TEXT NOT NULL DEFAULT 'DAILY',
    color TEXT NOT NULL DEFAULT '#59AC99',
    target_per_week INTEGER NOT NULL DEFAULT 7,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS habit_logs (
    habit_id TEXT NOT NULL,
    date TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (habit_id, date)
  );

  CREATE TABLE IF NOT EXISTS journal_notes (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    gratitude TEXT NOT NULL DEFAULT '',
    early_done INTEGER NOT NULL DEFAULT 0,
    deepwork_done INTEGER NOT NULL DEFAULT 0,
    meditate_done INTEGER NOT NULL DEFAULT 0,
    focus_done INTEGER NOT NULL DEFAULT 0,
    reading_done INTEGER NOT NULL DEFAULT 0,
    fuel_done INTEGER NOT NULL DEFAULT 0,
    plan_done INTEGER NOT NULL DEFAULT 0,
    workout_done INTEGER NOT NULL DEFAULT 0,
    reading_pages INTEGER NOT NULL DEFAULT 0,
    pinned INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS study_subjects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'subject',
    target_hours REAL NOT NULL DEFAULT 20,
    logged_minutes INTEGER NOT NULL DEFAULT 0,
    color TEXT NOT NULL DEFAULT '#F56438',
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS study_milestones (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    title TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    est_minutes INTEGER NOT NULL DEFAULT 60,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS study_subtopics (
    id TEXT PRIMARY KEY,
    milestone_id TEXT NOT NULL,
    title TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS study_sessions (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    date TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS fitness_exercises (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    name TEXT NOT NULL,
    muscle_group TEXT NOT NULL DEFAULT 'FULL BODY',
    sets INTEGER NOT NULL DEFAULT 3,
    reps INTEGER NOT NULL DEFAULT 10,
    weight_kg REAL NOT NULL DEFAULT 0,
    completed INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS fitness_cardio (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    activity TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 30,
    distance_km REAL NOT NULL DEFAULT 0,
    calories_burned INTEGER NOT NULL DEFAULT 250,
    intensity TEXT NOT NULL DEFAULT 'MODERATE',
    notes TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS fitness_meals (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    meal_type TEXT NOT NULL DEFAULT 'DINNER',
    name TEXT NOT NULL,
    calories INTEGER NOT NULL DEFAULT 0,
    protein_g REAL NOT NULL DEFAULT 0,
    carbs_g REAL NOT NULL DEFAULT 0,
    fat_g REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS daily_metrics (
    date TEXT PRIMARY KEY,
    water_ml INTEGER NOT NULL DEFAULT 0,
    weight_kg REAL,
    energy INTEGER NOT NULL DEFAULT 4
  );
`);

export function uid() {
  return crypto.randomUUID();
}

export function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shiftDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM kv_settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

export function setSetting(key, value) {
  db.prepare(`
    INSERT INTO kv_settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, String(value ?? ''));
}

export function seedIfEmpty() {
  const legacyTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sadhana_notes'")
    .get();
  if (legacyTable) {
    db.exec(`
      INSERT OR IGNORE INTO journal_notes (
        id, date, title, content, gratitude,
        early_done, fuel_done, deepwork_done, meditate_done, focus_done, reading_done, plan_done, workout_done,
        reading_pages, pinned, updated_at
      )
      SELECT
        id, date, title, content, gratitude,
        brahma_done, sattvic_done, puja_done, dhyana_done, pranayama_done, gita_done, sandhya_done, japa_done,
        reading_pages, pinned, updated_at
      FROM sadhana_notes;
      DROP TABLE IF EXISTS sadhana_notes;
    `);
  }

  // Ensure starter subtopics exist even if DB was initialized before subtopics table was added
  const subtopicCount = db.prepare('SELECT COUNT(*) AS c FROM study_subtopics').get().c;
  const milestoneCount = db.prepare('SELECT COUNT(*) AS c FROM study_milestones').get().c;
  if (subtopicCount === 0 && milestoneCount > 0) {
    const existingMiles = db.prepare('SELECT id, title FROM study_milestones LIMIT 3').all();
    const insSub = db.prepare(
      'INSERT INTO study_subtopics (id, milestone_id, title, completed, notes, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    existingMiles.forEach((m, idx) => {
      insSub.run(uid(), m.id, `Read core concepts & take summary notes`, idx === 0 ? 1 : 0, '', 1);
      insSub.run(uid(), m.id, `Hands-on drill & implementation exercise`, 0, '', 2);
    });
  }

  const count = db.prepare('SELECT COUNT(*) AS c FROM todos').get().c;
  const initialized = getSetting('initialized', '');
  if (count > 0 || initialized === '1') return;

  const today = todayStr();
  const yesterday = shiftDate(-1);
  const twoDaysAgo = shiftDate(-2);
  const now = new Date().toISOString();

  // Default Settings
  const defaults = {
    initialized: '1',
    userName: 'COMMANDER',
    calorieTarget: '2200',
    proteinTarget: '150',
    carbsTarget: '220',
    fatTarget: '70',
    waterTargetMl: '2500',
    studyDailyGoalMin: '120',
    dayCount: '14',
    morningTime: '07:00',
    eveningTime: '21:30',
    aiProvider: 'gemini',
    geminiModel: 'gemini-2.5-flash',
    openaiBaseUrl: 'https://api.openai.com/v1',
    openaiModel: 'gpt-4o-mini',
    googleClientId: '',
    googleIcalUrl: '',
    lastCalendarSync: '',
  };
  for (const [k, v] of Object.entries(defaults)) {
    setSetting(k, v);
  }

  // Todos
  const insertTodo = db.prepare(
    'INSERT INTO todos (id, title, priority, category, completed, due_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  insertTodo.run(uid(), 'Deep work sprint: Systems Architecture notes', 'high', 'STUDY', 1, today, now);
  insertTodo.run(uid(), 'Sync Google Calendar blocks & lock evening routine', 'high', 'PLAN', 0, today, now);
  insertTodo.run(uid(), '45m Zone-2 incline walk + mobility cooldown', 'med', 'FITNESS', 0, today, now);
  insertTodo.run(uid(), 'Read 10 pages & capture random thoughts in Notepad', 'med', 'NOTES', 0, today, now);

  // Schedule blocks
  const insertSched = db.prepare(
    'INSERT INTO schedule_blocks (id, date, start_time, end_time, title, category, source, external_id, completed, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  insertSched.run(uid(), today, '07:00', '07:45', 'Morning Reset + Hydration & Daily Planning', 'FOCUS', 'local', null, 1, 'Hydrate 750ml');
  insertSched.run(uid(), today, '09:00', '11:00', 'Deep Study Block: TypeScript & Algorithms', 'STUDY', 'local', null, 1, '2x 50m Pomodoro');
  insertSched.run(uid(), today, '13:30', '14:15', 'Weekly Sync & Sprint Review (Calendar)', 'CALENDAR', 'google_calendar', 'demo-gcal-1', 0, 'Sample Google Calendar block — link yours in Sync panel');
  insertSched.run(uid(), today, '17:00', '18:00', 'Strength Session: Push Day + Zone-2 Cardio', 'FITNESS', 'local', null, 0, 'Evening training tempo');
  insertSched.run(uid(), today, '19:00', '19:45', 'Dinner & Unwind Walk', 'PERSONAL', 'local', null, 0, 'High-protein meal');
  insertSched.run(uid(), today, '21:15', '22:00', 'Brain Dump & Random Thoughts Notepad', 'NOTES', 'local', null, 0, 'Capture ideas & prep tomorrow');

  // Habits
  const insertHabit = db.prepare(
    'INSERT INTO habits (id, name, tag, color, target_per_week, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const h1 = uid();
  const h2 = uid();
  const h3 = uid();
  const h4 = uid();
  insertHabit.run(h1, 'No Refined Sugar All Day', 'DISCIPLINE', '#59AC99', 7, now);
  insertHabit.run(h2, '90m Focused Study Block', 'GROWTH', '#F56438', 6, now);
  insertHabit.run(h3, '10,000 Steps / Cardio', 'BODY', '#FCAB20', 5, now);
  insertHabit.run(h4, 'Read 10 Pages & Brain Dump', 'MIND', '#3E446E', 7, now);

  const insertHLog = db.prepare('INSERT OR IGNORE INTO habit_logs (habit_id, date, completed) VALUES (?, ?, 1)');
  for (const h of [h1, h2, h4]) {
    insertHLog.run(h, twoDaysAgo);
    insertHLog.run(h, yesterday);
  }
  insertHLog.run(h1, today);
  insertHLog.run(h3, yesterday);

  // Random Thoughts Notepad
  db.prepare(`
    INSERT INTO journal_notes (
      id, date, title, content, gratitude,
      early_done, fuel_done, deepwork_done, meditate_done, focus_done, reading_done, plan_done, workout_done,
      reading_pages, pinned, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    uid(),
    today,
    'Random Thoughts & Ideas — Clarity in Small Wins',
    'Notice how much sharper the day feels when the desk is clear in the morning and the first 90 minutes go straight into deep work before checking feeds.\n\nRandom idea: track study sub-topics inside each skill card so big subjects never feel overwhelming.',
    '1. Focused quiet morning\n2. Steady energy at the gym\n3. Progress on personal Life OS',
    1, 0, 1, 1, 0, 0, 0, 0,
    10, 1, now
  );

  // Study Subjects & Skills
  const s1 = uid();
  const s2 = uid();
  const s3 = uid();
  const insertSub = db.prepare(
    'INSERT INTO study_subjects (id, name, kind, target_hours, logged_minutes, color, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  insertSub.run(s1, 'Full-Stack Systems & AI APIs', 'skill', 40, 740, '#F56438', 'ACTIVE', 'Focus on clean REST design, SQLite persistence, and LLM tool calling.', now);
  insertSub.run(s2, 'Data Structures & Problem Solving', 'subject', 30, 510, '#FCAB20', 'ACTIVE', 'Trees, graphs, dynamic programming patterns.', now);
  insertSub.run(s3, 'System Design & Architecture', 'skill', 25, 360, '#59AC99', 'ACTIVE', 'Caching, queues, sharding, and real-world case studies.', now);

  const insertMile = db.prepare(
    'INSERT INTO study_milestones (id, subject_id, title, completed, est_minutes, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insertMile.run(uid(), s1, 'Master SQLite schemas & transactions', 1, 90, 1);
  insertMile.run(uid(), s1, 'Build streaming Gemini / OpenAI adapter', 1, 120, 2);
  insertMile.run(uid(), s1, 'Implement Google Calendar iCal + OAuth sync', 0, 150, 3);
  insertMile.run(uid(), s2, 'Sliding window & two-pointer drills (15 problems)', 1, 180, 1);
  insertMile.run(uid(), s2, 'BFS/DFS & topological sort mastery', 0, 180, 2);
  insertMile.run(uid(), s3, 'Load balancing, CDNs & rate limiting notes', 1, 120, 1);

  const insertSession = db.prepare(
    'INSERT INTO study_sessions (id, subject_id, date, duration_minutes, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insertSession.run(uid(), s1, today, 50, 'Built REST schema & persistence layer', now);
  insertSession.run(uid(), s2, yesterday, 65, 'Graph traversal drill set', now);

  // Fitness
  const insertEx = db.prepare(
    'INSERT INTO fitness_exercises (id, date, name, muscle_group, sets, reps, weight_kg, completed, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  insertEx.run(uid(), today, 'Incline Dumbbell Press', 'CHEST', 4, 10, 24, 1, 'Controlled 2s eccentric');
  insertEx.run(uid(), today, 'Weighted Pull-Ups', 'BACK', 4, 8, 10, 0, 'Full dead hang');
  insertEx.run(uid(), today, 'Overhead Cable Tricep Ext', 'ARMS', 3, 12, 22.5, 0, 'Superset with lateral raises');

  const insertCardio = db.prepare(
    'INSERT INTO fitness_cardio (id, date, activity, duration_minutes, distance_km, calories_burned, intensity, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  insertCardio.run(uid(), today, 'Incline Treadmill Walk (10%)', 35, 3.1, 285, 'MODERATE', 'HR 132 bpm average');

  const insertMeal = db.prepare(
    'INSERT INTO fitness_meals (id, date, meal_type, name, calories, protein_g, carbs_g, fat_g, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  insertMeal.run(uid(), today, 'BREAKFAST', 'Greek Yogurt Bowl + Oats + Chia + Berries', 540, 38, 62, 14, 'Slow-release carbs + protein');
  insertMeal.run(uid(), today, 'DINNER', 'Paneer Tikka + Dal Tadka + Jeera Rice + Curd', 790, 48, 82, 24, 'High-protein balanced dinner');

  db.prepare('INSERT OR IGNORE INTO daily_metrics (date, water_ml, weight_kg, energy) VALUES (?, ?, ?, ?)').run(
    today, 1500, 74.2, 4
  );
}
