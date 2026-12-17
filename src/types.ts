export type PageTab = 'overview' | 'planner' | 'study' | 'fitness';

export interface Settings {
  userName: string;
  calorieTarget: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  waterTargetMl: number;
  studyDailyGoalMin: number;
  dayCount: number;
  morningTime: string;
  eveningTime: string;
  aiProvider: 'gemini' | 'openai';
  geminiModel: string;
  openaiBaseUrl: string;
  openaiModel: string;
  googleClientId: string;
  googleIcalUrl: string;
  lastCalendarSync: string;
  hasGeminiKey: boolean;
  hasOpenaiKey: boolean;
  hasUsdaKey: boolean;
}

export interface TodoItem {
  id: string;
  title: string;
  priority: 'high' | 'med' | 'low';
  category: string;
  completed: number;
  due_date: string;
  created_at: string;
}

export interface ScheduleBlock {
  id: string;
  date: string;
  start_time: string;
  end_time: string;
  title: string;
  category: string;
  source: 'local' | 'google_calendar';
  external_id: string | null;
  completed: number;
  notes: string;
}

export interface HabitItem {
  id: string;
  name: string;
  tag: string;
  color: string;
  target_per_week: number;
  completedToday: boolean;
  streak: number;
  weekHistory: { date: string; done: boolean }[];
}

export interface JournalNote {
  id: string;
  date: string;
  title: string;
  content: string;
  gratitude: string;
  early_done: number;
  deepwork_done: number;
  meditate_done: number;
  focus_done: number;
  reading_done: number;
  fuel_done: number;
  plan_done: number;
  workout_done: number;
  reading_pages: number;
  pinned: number;
  updated_at: string;
}

export interface StudySubtopic {
  id: string;
  milestone_id: string;
  title: string;
  completed: number;
  notes: string;
  sort_order: number;
}

export interface StudyMilestone {
  id: string;
  subject_id: string;
  title: string;
  completed: number;
  est_minutes: number;
  sort_order: number;
  subtopics: StudySubtopic[];
}

export interface StudySession {
  id: string;
  subject_id: string;
  date: string;
  duration_minutes: number;
  notes: string;
  created_at: string;
}

export interface StudySubject {
  id: string;
  name: string;
  kind: 'subject' | 'skill';
  target_hours: number;
  logged_minutes: number;
  color: string;
  status: string;
  notes: string;
  milestones: StudyMilestone[];
  recentSessions: StudySession[];
}

export interface ExerciseItem {
  id: string;
  date: string;
  name: string;
  muscle_group: string;
  sets: number;
  reps: number;
  weight_kg: number;
  completed: number;
  notes: string;
}

export interface CardioItem {
  id: string;
  date: string;
  activity: string;
  duration_minutes: number;
  distance_km: number;
  calories_burned: number;
  intensity: string;
  notes: string;
}

export interface MealItem {
  id: string;
  date: string;
  meal_type: string;
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  notes: string;
}

export interface DailyMetrics {
  date: string;
  water_ml: number;
  weight_kg: number | null;
  energy: number;
}

export interface TrendDay {
  date: string;
  label: string;
  studyMinutes: number;
  caloriesIn: number;
  caloriesBurned: number;
  habitsDone: number;
  habitsTotal: number;
  readingPages: number;
}

export interface RecentMealPreset {
  meal_type: string;
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface BootstrapPayload {
  date: string;
  settings: Settings;
  todos: TodoItem[];
  schedule: ScheduleBlock[];
  habits: HabitItem[];
  journalNote: JournalNote;
  journalHistory: Pick<JournalNote, 'date' | 'title' | 'content' | 'reading_pages' | 'pinned' | 'updated_at'>[];
  subjects: StudySubject[];
  studySessionsToday: StudySession[];
  fitness: {
    exercises: ExerciseItem[];
    cardio: CardioItem[];
    meals: MealItem[];
    metrics: DailyMetrics;
    recentMeals: RecentMealPreset[];
  };
  trends: TrendDay[];
}
