import crypto from 'node:crypto';

export function uid() {
  return crypto.randomUUID();
}

export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shiftDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function buildDefaultSettings() {
  return {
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
}

export function buildInitialSeedState() {
  const today = todayStr();
  const yesterday = shiftDate(-1);
  const twoDaysAgo = shiftDate(-2);
  const now = new Date().toISOString();

  const h1 = uid();
  const h2 = uid();
  const h3 = uid();
  const h4 = uid();

  const s1 = uid();
  const s2 = uid();
  const s3 = uid();

  const m1 = uid();
  const m2 = uid();
  const m3 = uid();

  return {
    settings: buildDefaultSettings(),
    todos: [
      { id: uid(), title: 'Deep work sprint: Systems Architecture notes', priority: 'high', category: 'STUDY', completed: 1, due_date: today, created_at: now },
      { id: uid(), title: 'Sync Google Calendar blocks & lock evening routine', priority: 'high', category: 'PLAN', completed: 0, due_date: today, created_at: now },
      { id: uid(), title: '45m Zone-2 incline walk + mobility cooldown', priority: 'med', category: 'FITNESS', completed: 0, due_date: today, created_at: now },
      { id: uid(), title: 'Read 10 pages & capture random thoughts in Notepad', priority: 'med', category: 'NOTES', completed: 0, due_date: today, created_at: now },
    ],
    schedule: [
      { id: uid(), date: today, start_time: '07:00', end_time: '07:45', title: 'Morning Reset + Hydration & Daily Planning', category: 'FOCUS', source: 'local', external_id: null, completed: 1, notes: 'Hydrate 750ml' },
      { id: uid(), date: today, start_time: '09:00', end_time: '11:00', title: 'Deep Study Block: TypeScript & Algorithms', category: 'STUDY', source: 'local', external_id: null, completed: 1, notes: '2x 50m Pomodoro' },
      { id: uid(), date: today, start_time: '13:30', end_time: '14:15', title: 'Weekly Sync & Sprint Review (Calendar)', category: 'CALENDAR', source: 'google_calendar', external_id: 'demo-gcal-1', completed: 0, notes: 'Sample Google Calendar block — link yours in Sync panel' },
      { id: uid(), date: today, start_time: '17:00', end_time: '18:00', title: 'Strength Session: Push Day + Zone-2 Cardio', category: 'FITNESS', source: 'local', external_id: null, completed: 0, notes: 'Evening training tempo' },
      { id: uid(), date: today, start_time: '19:00', end_time: '19:45', title: 'Dinner & Unwind Walk', category: 'PERSONAL', source: 'local', external_id: null, completed: 0, notes: 'High-protein meal' },
      { id: uid(), date: today, start_time: '21:15', end_time: '22:00', title: 'Brain Dump & Random Thoughts Notepad', category: 'NOTES', source: 'local', external_id: null, completed: 0, notes: 'Capture ideas & prep tomorrow' },
    ],
    habits: [
      { id: h1, name: 'No Refined Sugar All Day', tag: 'DISCIPLINE', color: '#59AC99', target_per_week: 7, created_at: now },
      { id: h2, name: '90m Focused Study Block', tag: 'GROWTH', color: '#F56438', target_per_week: 6, created_at: now },
      { id: h3, name: '10,000 Steps / Cardio', tag: 'BODY', color: '#FCAB20', target_per_week: 5, created_at: now },
      { id: h4, name: 'Read 10 Pages & Brain Dump', tag: 'MIND', color: '#3E446E', target_per_week: 7, created_at: now },
    ],
    habitLogs: [
      { habit_id: h1, date: twoDaysAgo, completed: 1 },
      { habit_id: h1, date: yesterday, completed: 1 },
      { habit_id: h1, date: today, completed: 1 },
      { habit_id: h2, date: twoDaysAgo, completed: 1 },
      { habit_id: h2, date: yesterday, completed: 1 },
      { habit_id: h3, date: yesterday, completed: 1 },
      { habit_id: h4, date: twoDaysAgo, completed: 1 },
      { habit_id: h4, date: yesterday, completed: 1 },
    ],
    journalNotes: [
      {
        id: uid(),
        date: today,
        title: 'Random Thoughts & Ideas — Clarity in Small Wins',
        content: 'Notice how much sharper the day feels when the desk is clear in the morning and the first 90 minutes go straight into deep work before checking feeds.\n\nRandom idea: track study sub-topics inside each skill card so big subjects never feel overwhelming.',
        gratitude: '1. Focused quiet morning\n2. Steady energy at the gym\n3. Progress on personal Life OS',
        early_done: 1,
        fuel_done: 0,
        deepwork_done: 1,
        meditate_done: 1,
        focus_done: 0,
        reading_done: 0,
        plan_done: 0,
        workout_done: 0,
        reading_pages: 10,
        pinned: 1,
        updated_at: now,
      },
    ],
    studySubjects: [
      { id: s1, name: 'Full-Stack Systems & AI APIs', kind: 'skill', target_hours: 40, logged_minutes: 740, color: '#F56438', status: 'ACTIVE', notes: 'Focus on clean REST design, SQLite persistence, and LLM tool calling.', created_at: now },
      { id: s2, name: 'Data Structures & Problem Solving', kind: 'subject', target_hours: 30, logged_minutes: 510, color: '#FCAB20', status: 'ACTIVE', notes: 'Trees, graphs, dynamic programming patterns.', created_at: now },
      { id: s3, name: 'System Design & Architecture', kind: 'skill', target_hours: 25, logged_minutes: 360, color: '#59AC99', status: 'ACTIVE', notes: 'Caching, queues, sharding, and real-world case studies.', created_at: now },
    ],
    studyMilestones: [
      { id: m1, subject_id: s1, title: 'Master SQLite schemas & transactions', completed: 1, est_minutes: 90, sort_order: 1 },
      { id: m2, subject_id: s1, title: 'Build streaming Gemini / OpenAI adapter', completed: 1, est_minutes: 120, sort_order: 2 },
      { id: m3, subject_id: s1, title: 'Implement Google Calendar iCal + OAuth sync', completed: 0, est_minutes: 150, sort_order: 3 },
      { id: uid(), subject_id: s2, title: 'Sliding window & two-pointer drills (15 problems)', completed: 1, est_minutes: 180, sort_order: 1 },
      { id: uid(), subject_id: s2, title: 'BFS/DFS & topological sort mastery', completed: 0, est_minutes: 180, sort_order: 2 },
      { id: uid(), subject_id: s3, title: 'Load balancing, CDNs & rate limiting notes', completed: 1, est_minutes: 120, sort_order: 1 },
    ],
    studySubtopics: [
      { id: uid(), milestone_id: m1, title: 'Read core concepts & take summary notes', completed: 1, notes: '', sort_order: 1 },
      { id: uid(), milestone_id: m1, title: 'Hands-on drill & implementation exercise', completed: 0, notes: '', sort_order: 2 },
      { id: uid(), milestone_id: m2, title: 'Handle JSON schema formatting & fallbacks', completed: 1, notes: '', sort_order: 1 },
    ],
    studySessions: [
      { id: uid(), subject_id: s1, date: today, duration_minutes: 50, notes: 'Built REST schema & persistence layer', created_at: now },
      { id: uid(), subject_id: s2, date: yesterday, duration_minutes: 65, notes: 'Graph traversal drill set', created_at: now },
    ],
    exercises: [
      { id: uid(), date: today, name: 'Incline Dumbbell Press', muscle_group: 'CHEST', sets: 4, reps: 10, weight_kg: 24, completed: 1, notes: 'Controlled 2s eccentric' },
      { id: uid(), date: today, name: 'Weighted Pull-Ups', muscle_group: 'BACK', sets: 4, reps: 8, weight_kg: 10, completed: 0, notes: 'Full dead hang' },
      { id: uid(), date: today, name: 'Overhead Cable Tricep Ext', muscle_group: 'ARMS', sets: 3, reps: 12, weight_kg: 22.5, completed: 0, notes: 'Superset with lateral raises' },
    ],
    cardio: [
      { id: uid(), date: today, activity: 'Incline Treadmill Walk (10%)', duration_minutes: 35, distance_km: 3.1, calories_burned: 285, intensity: 'MODERATE', notes: 'HR 132 bpm average' },
    ],
    meals: [
      { id: uid(), date: today, meal_type: 'BREAKFAST', name: 'Greek Yogurt Bowl + Oats + Chia + Berries', calories: 540, protein_g: 38, carbs_g: 62, fat_g: 14, notes: 'Slow-release carbs + protein' },
      { id: uid(), date: today, meal_type: 'DINNER', name: 'Paneer Tikka + Dal Tadka + Jeera Rice + Curd', calories: 790, protein_g: 48, carbs_g: 82, fat_g: 24, notes: 'High-protein balanced dinner' },
    ],
    metrics: [
      { date: today, water_ml: 1500, weight_kg: 74.2, energy: 4 },
    ],
  };
}
