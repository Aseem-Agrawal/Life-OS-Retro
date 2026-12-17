import type { BootstrapPayload, JournalNote } from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getAuthStatus: () => request<{ authRequired: boolean; authenticated: boolean }>('/api/auth/status'),
  login: (password: string) =>
    request<{ ok: boolean }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ password }) }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getBootstrap: (date: string) => request<BootstrapPayload>(`/api/bootstrap?date=${encodeURIComponent(date)}`),

  // Todos
  addTodo: (payload: { title: string; priority: string; category: string; due_date: string }) =>
    request('/api/todos', { method: 'POST', body: JSON.stringify(payload) }),
  updateTodo: (id: string, payload: Record<string, unknown>) =>
    request(`/api/todos/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteTodo: (id: string) => request(`/api/todos/${id}`, { method: 'DELETE' }),

  // Schedule
  addSchedule: (payload: Record<string, unknown>) =>
    request('/api/schedule', { method: 'POST', body: JSON.stringify(payload) }),
  addScheduleBatch: (date: string, blocks: Array<Record<string, unknown>>) =>
    request<{ added: number }>('/api/schedule/batch', { method: 'POST', body: JSON.stringify({ date, blocks }) }),
  updateSchedule: (id: string, payload: Record<string, unknown>) =>
    request(`/api/schedule/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteSchedule: (id: string) => request(`/api/schedule/${id}`, { method: 'DELETE' }),

  // Calendar Sync
  syncIcal: (payload: { date: string; icalUrl?: string; icsText?: string }) =>
    request<{ ok: boolean; matchedForDate: number; added: number; lastCalendarSync: string }>(
      '/api/calendar/sync-ical',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  syncGoogleOAuth: (payload: { date: string; accessToken: string }) =>
    request<{ ok: boolean; found: number; added: number; lastCalendarSync: string }>(
      '/api/calendar/sync-oauth',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Habits
  addHabit: (payload: { name: string; tag: string; color: string; target_per_week: number }) =>
    request('/api/habits', { method: 'POST', body: JSON.stringify(payload) }),
  toggleHabit: (id: string, date: string) =>
    request(`/api/habits/${id}/toggle`, { method: 'POST', body: JSON.stringify({ date }) }),
  deleteHabit: (id: string) => request(`/api/habits/${id}`, { method: 'DELETE' }),

  // Random Thoughts Notepad
  saveJournalNote: (date: string, payload: Partial<JournalNote> | Record<string, unknown>) =>
    request<{ ok: boolean; updated_at: string }>(`/api/journal-notes/${date}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Study
  addSubject: (payload: Record<string, unknown>) =>
    request('/api/study/subjects', { method: 'POST', body: JSON.stringify(payload) }),
  updateSubject: (id: string, payload: Record<string, unknown>) =>
    request(`/api/study/subjects/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteSubject: (id: string) => request(`/api/study/subjects/${id}`, { method: 'DELETE' }),
  addMilestone: (payload: { subject_id: string; title: string; est_minutes?: number }) =>
    request('/api/study/milestones', { method: 'POST', body: JSON.stringify(payload) }),
  updateMilestone: (id: string, payload: Record<string, unknown>) =>
    request(`/api/study/milestones/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteMilestone: (id: string) => request(`/api/study/milestones/${id}`, { method: 'DELETE' }),
  addSubtopic: (payload: { milestone_id: string; title: string; notes?: string }) =>
    request('/api/study/subtopics', { method: 'POST', body: JSON.stringify(payload) }),
  updateSubtopic: (id: string, payload: Record<string, unknown>) =>
    request(`/api/study/subtopics/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteSubtopic: (id: string) => request(`/api/study/subtopics/${id}`, { method: 'DELETE' }),
  logStudySession: (payload: { subject_id: string; date: string; duration_minutes: number; notes?: string }) =>
    request('/api/study/sessions', { method: 'POST', body: JSON.stringify(payload) }),
  deleteStudySession: (id: string) => request(`/api/study/sessions/${id}`, { method: 'DELETE' }),

  // Fitness
  copyPreviousWorkout: (date: string) =>
    request<{ copied: number; fromDate?: string }>('/api/fitness/copy-previous', {
      method: 'POST',
      body: JSON.stringify({ date }),
    }),
  addWorkoutBatch: (date: string, exercises: Array<Record<string, unknown>>, cardio?: Record<string, unknown>) =>
    request<{ added: number }>('/api/fitness/exercises/batch', {
      method: 'POST',
      body: JSON.stringify({ date, exercises, cardio }),
    }),
  addExercise: (payload: Record<string, unknown>) =>
    request('/api/fitness/exercises', { method: 'POST', body: JSON.stringify(payload) }),
  updateExercise: (id: string, payload: Record<string, unknown>) =>
    request(`/api/fitness/exercises/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteExercise: (id: string) => request(`/api/fitness/exercises/${id}`, { method: 'DELETE' }),

  addCardio: (payload: Record<string, unknown>) =>
    request('/api/fitness/cardio', { method: 'POST', body: JSON.stringify(payload) }),
  deleteCardio: (id: string) => request(`/api/fitness/cardio/${id}`, { method: 'DELETE' }),

  addMeal: (payload: Record<string, unknown>) =>
    request('/api/fitness/meals', { method: 'POST', body: JSON.stringify(payload) }),
  deleteMeal: (id: string) => request(`/api/fitness/meals/${id}`, { method: 'DELETE' }),

  saveMetrics: (date: string, payload: Record<string, unknown>) =>
    request(`/api/metrics/${date}`, { method: 'PUT', body: JSON.stringify(payload) }),

  // Settings, AI, Nutrition, Reset
  saveSettings: (payload: Record<string, unknown>) =>
    request('/api/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  resetAll: (resetSettings = false) =>
    request<{ ok: boolean; reset: boolean }>('/api/reset', {
      method: 'POST',
      body: JSON.stringify({ resetSettings }),
    }),

  aiAssist: (payload: { mode: string; prompt: string; context?: unknown }) =>
    request<{ engine: string; text: string }>('/api/ai/assist', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  lookupNutrition: (query: string) =>
    request<{
      items: Array<{
        name: string;
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        source: string;
      }>;
    }>('/api/nutrition/lookup', { method: 'POST', body: JSON.stringify({ query }) }),
};
