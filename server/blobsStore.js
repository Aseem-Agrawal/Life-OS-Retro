import fs from 'node:fs';
import { getStore } from '@netlify/blobs';
import { uid, todayStr, buildDefaultSettings, buildInitialSeedState } from './seedData.js';

const BLOB_KEY = 'state.json';
const TMP_FALLBACK = '/tmp/lifeos-netlify-fallback.json';

async function loadState() {
  try {
    const store = getStore({ name: 'lifeos', consistency: 'strong' });
    const raw = await store.get(BLOB_KEY, { type: 'json' });
    if (raw && typeof raw === 'object') return raw;
    const seeded = buildInitialSeedState();
    await store.setJSON(BLOB_KEY, seeded);
    return seeded;
  } catch {
    // Local testing outside Netlify Blobs runtime
    if (fs.existsSync(TMP_FALLBACK)) {
      return JSON.parse(fs.readFileSync(TMP_FALLBACK, 'utf8'));
    }
    const seeded = buildInitialSeedState();
    fs.writeFileSync(TMP_FALLBACK, JSON.stringify(seeded));
    return seeded;
  }
}

async function saveState(state) {
  try {
    const store = getStore({ name: 'lifeos', consistency: 'strong' });
    await store.setJSON(BLOB_KEY, state);
  } catch {
    fs.writeFileSync(TMP_FALLBACK, JSON.stringify(state));
  }
}

function computeHabitStreak(habitLogs, habitId, referenceDate) {
  const logSet = new Set(
    habitLogs.filter((l) => l.habit_id === habitId && l.completed).map((l) => l.date)
  );
  let streak = 0;
  const ref = new Date(referenceDate + 'T12:00:00');
  for (let i = 0; i < 365; i++) {
    const d = new Date(ref);
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (logSet.has(key)) {
      streak++;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export function createBlobsStore() {
  return {
    async getSettingsMap() {
      const s = await loadState();
      return { ...buildDefaultSettings(), ...(s.settings || {}) };
    },

    async setSettings(updates) {
      const s = await loadState();
      s.settings = { ...(s.settings || {}), ...updates };
      await saveState(s);
    },

    async getBootstrap(date) {
      const s = await loadState();
      const last7 = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(date + 'T12:00:00');
        d.setDate(d.getDate() - (6 - i));
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      });

      const todos = [...s.todos].sort((a, b) => a.completed - b.completed || b.created_at.localeCompare(a.created_at));
      const schedule = s.schedule
        .filter((b) => b.date === date)
        .sort((a, b) => a.start_time.localeCompare(b.start_time));

      const habits = s.habits.map((h) => {
        const logSet = new Set(s.habitLogs.filter((l) => l.habit_id === h.id && l.completed).map((l) => l.date));
        return {
          ...h,
          completedToday: logSet.has(date),
          streak: computeHabitStreak(s.habitLogs, h.id, date),
          weekHistory: last7.map((d) => ({ date: d, done: logSet.has(d) })),
        };
      });

      const journalNote = s.journalNotes.find((n) => n.date === date) || {
        id: '',
        date,
        title: '',
        content: '',
        gratitude: '',
        early_done: 0,
        fuel_done: 0,
        deepwork_done: 0,
        meditate_done: 0,
        focus_done: 0,
        reading_done: 0,
        plan_done: 0,
        workout_done: 0,
        reading_pages: 0,
        pinned: 0,
        updated_at: '',
      };

      const journalHistory = [...s.journalNotes]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 30)
        .map(({ date: d, title, content, reading_pages, pinned, updated_at }) => ({
          date: d,
          title,
          content,
          reading_pages,
          pinned,
          updated_at,
        }));

      const subjects = s.studySubjects.map((sub) => {
        const milestones = s.studyMilestones
          .filter((m) => m.subject_id === sub.id)
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((m) => ({
            ...m,
            subtopics: s.studySubtopics
              .filter((st) => st.milestone_id === m.id)
              .sort((a, b) => a.sort_order - b.sort_order),
          }));
        const recentSessions = s.studySessions
          .filter((ss) => ss.subject_id === sub.id)
          .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
          .slice(0, 10);
        return { ...sub, milestones, recentSessions };
      });

      const studySessionsToday = s.studySessions
        .filter((ss) => ss.date === date)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));

      const exercises = s.exercises.filter((e) => e.date === date);
      const cardio = s.cardio.filter((c) => c.date === date);
      const meals = s.meals.filter((m) => m.date === date);
      const metrics = s.metrics.find((m) => m.date === date) || { date, water_ml: 0, weight_kg: null, energy: 4 };

      const trends = last7.map((d) => {
        const dt = new Date(d + 'T12:00:00');
        const label = dt.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
        const studyMinutes = s.studySessions.filter((x) => x.date === d).reduce((a, b) => a + b.duration_minutes, 0);
        const caloriesIn = s.meals.filter((x) => x.date === d).reduce((a, b) => a + b.calories, 0);
        const caloriesBurned = s.cardio.filter((x) => x.date === d).reduce((a, b) => a + b.calories_burned, 0);
        const habitsDone = s.habitLogs.filter((x) => x.date === d && x.completed).length;
        const rRow = s.journalNotes.find((x) => x.date === d);
        return {
          date: d,
          label,
          studyMinutes,
          caloriesIn,
          caloriesBurned,
          habitsDone,
          habitsTotal: s.habits.length,
          readingPages: Number(rRow?.reading_pages || 0),
        };
      });

      const seenMeals = new Set();
      const recentMeals = [];
      for (let i = s.meals.length - 1; i >= 0 && recentMeals.length < 6; i--) {
        const m = s.meals[i];
        if (!seenMeals.has(m.name)) {
          seenMeals.add(m.name);
          recentMeals.push({
            meal_type: m.meal_type,
            name: m.name,
            calories: m.calories,
            protein_g: m.protein_g,
            carbs_g: m.carbs_g,
            fat_g: m.fat_g,
          });
        }
      }

      return {
        todos,
        schedule,
        habits,
        journalNote,
        journalHistory,
        subjects,
        studySessionsToday,
        fitness: { exercises, cardio, meals, metrics, recentMeals },
        trends,
      };
    },

    // Todos
    async addTodo(body) {
      const s = await loadState();
      const id = uid();
      s.todos.push({
        id,
        title: body.title || 'Untitled Task',
        priority: body.priority || 'med',
        category: (body.category || 'GENERAL').toUpperCase(),
        completed: 0,
        due_date: body.due_date || todayStr(),
        created_at: new Date().toISOString(),
      });
      await saveState(s);
      return { id };
    },
    async updateTodo(id, body) {
      const s = await loadState();
      const item = s.todos.find((t) => t.id === id);
      if (!item) return null;
      if (body.title !== undefined) item.title = body.title;
      if (body.priority !== undefined) item.priority = body.priority;
      if (body.category !== undefined) item.category = body.category;
      if (body.completed !== undefined) item.completed = body.completed ? 1 : 0;
      await saveState(s);
      return { ok: true };
    },
    async deleteTodo(id) {
      const s = await loadState();
      s.todos = s.todos.filter((t) => t.id !== id);
      await saveState(s);
    },

    // Schedule
    async addSchedule(body) {
      const s = await loadState();
      const id = uid();
      s.schedule.push({
        id,
        date: body.date || todayStr(),
        start_time: body.start_time || '09:00',
        end_time: body.end_time || '10:00',
        title: body.title || 'Scheduled Block',
        category: (body.category || 'FOCUS').toUpperCase(),
        source: body.source || 'local',
        external_id: body.external_id || null,
        completed: 0,
        notes: body.notes || '',
      });
      await saveState(s);
      return { id };
    },
    async addScheduleBatch(date, blocks) {
      const s = await loadState();
      for (const b of blocks) {
        s.schedule.push({
          id: uid(),
          date,
          start_time: b.start_time || '09:00',
          end_time: b.end_time || '10:00',
          title: b.title || 'AI Block',
          category: (b.category || 'FOCUS').toUpperCase(),
          source: 'local',
          external_id: null,
          completed: 0,
          notes: b.notes || 'Added via RETRO-77 AI',
        });
      }
      await saveState(s);
      return { added: blocks.length };
    },
    async updateSchedule(id, body) {
      const s = await loadState();
      const item = s.schedule.find((b) => b.id === id);
      if (!item) return null;
      if (body.start_time !== undefined) item.start_time = body.start_time;
      if (body.end_time !== undefined) item.end_time = body.end_time;
      if (body.title !== undefined) item.title = body.title;
      if (body.category !== undefined) item.category = body.category;
      if (body.completed !== undefined) item.completed = body.completed ? 1 : 0;
      if (body.notes !== undefined) item.notes = body.notes;
      await saveState(s);
      return { ok: true };
    },
    async deleteSchedule(id) {
      const s = await loadState();
      s.schedule = s.schedule.filter((b) => b.id !== id);
      await saveState(s);
    },
    async getScheduleForDate(date) {
      const s = await loadState();
      return s.schedule.filter((b) => b.date === date).sort((a, b) => a.start_time.localeCompare(b.start_time));
    },
    async mergeExternalEvents(events) {
      const s = await loadState();
      let added = 0;
      for (const ev of events) {
        const dup = s.schedule.some((b) => b.date === ev.date && b.external_id === ev.external_id);
        if (!dup) {
          s.schedule.push({
            id: uid(),
            date: ev.date,
            start_time: ev.start_time,
            end_time: ev.end_time,
            title: ev.title,
            category: 'CALENDAR',
            source: 'google_calendar',
            external_id: ev.external_id,
            completed: 0,
            notes: ev.notes || '',
          });
          added++;
        }
      }
      const syncTime = new Date().toISOString();
      s.settings = { ...(s.settings || {}), lastCalendarSync: syncTime };
      await saveState(s);
      return { added, lastCalendarSync: syncTime };
    },

    // Habits
    async addHabit(body) {
      const s = await loadState();
      const id = uid();
      s.habits.push({
        id,
        name: body.name || 'New Habit',
        tag: (body.tag || 'DAILY').toUpperCase(),
        color: body.color || '#59AC99',
        target_per_week: Number(body.target_per_week || 7),
        created_at: new Date().toISOString(),
      });
      await saveState(s);
      return { id };
    },
    async toggleHabit(id, date) {
      const s = await loadState();
      const idx = s.habitLogs.findIndex((l) => l.habit_id === id && l.date === date);
      let completed = false;
      if (idx !== -1 && s.habitLogs[idx].completed) {
        s.habitLogs.splice(idx, 1);
      } else {
        if (idx !== -1) s.habitLogs[idx].completed = 1;
        else s.habitLogs.push({ habit_id: id, date, completed: 1 });
        completed = true;
      }
      await saveState(s);
      return { completed };
    },
    async deleteHabit(id) {
      const s = await loadState();
      s.habitLogs = s.habitLogs.filter((l) => l.habit_id !== id);
      s.habits = s.habits.filter((h) => h.id !== id);
      await saveState(s);
    },

    // Journal Notes
    async saveJournalNote(date, body) {
      const s = await loadState();
      const now = new Date().toISOString();
      let existing = s.journalNotes.find((n) => n.date === date);
      if (!existing) {
        existing = {
          id: uid(),
          date,
          title: '',
          content: '',
          gratitude: '',
          early_done: 0,
          fuel_done: 0,
          deepwork_done: 0,
          meditate_done: 0,
          focus_done: 0,
          reading_done: 0,
          plan_done: 0,
          workout_done: 0,
          reading_pages: 0,
          pinned: 0,
          updated_at: now,
        };
        s.journalNotes.push(existing);
      }
      if (body.title !== undefined) existing.title = body.title;
      if (body.content !== undefined) existing.content = body.content;
      if (body.gratitude !== undefined) existing.gratitude = body.gratitude;
      for (const k of ['early_done', 'fuel_done', 'deepwork_done', 'meditate_done', 'focus_done', 'reading_done', 'plan_done', 'workout_done', 'pinned']) {
        if (body[k] !== undefined) existing[k] = body[k] ? 1 : 0;
      }
      if (body.reading_pages !== undefined) existing.reading_pages = Number(body.reading_pages);
      existing.updated_at = now;
      await saveState(s);
      return { ok: true, updated_at: now };
    },

    // Study
    async addSubject(body) {
      const s = await loadState();
      const id = uid();
      s.studySubjects.push({
        id,
        name: body.name || 'New Subject',
        kind: body.kind === 'skill' ? 'skill' : 'subject',
        target_hours: Number(body.target_hours || 20),
        logged_minutes: 0,
        color: body.color || '#F56438',
        status: body.status || 'ACTIVE',
        notes: body.notes || '',
        created_at: new Date().toISOString(),
      });
      if (Array.isArray(body.milestones)) {
        body.milestones.forEach((m, idx) => {
          s.studyMilestones.push({
            id: uid(),
            subject_id: id,
            title: m.title || m,
            completed: 0,
            est_minutes: Number(m.est_minutes || 60),
            sort_order: idx + 1,
          });
        });
      }
      await saveState(s);
      return { id };
    },
    async updateSubject(id, body) {
      const s = await loadState();
      const sub = s.studySubjects.find((x) => x.id === id);
      if (!sub) return null;
      if (body.name !== undefined) sub.name = body.name;
      if (body.kind !== undefined) sub.kind = body.kind;
      if (body.target_hours !== undefined) sub.target_hours = Number(body.target_hours);
      if (body.color !== undefined) sub.color = body.color;
      if (body.status !== undefined) sub.status = body.status;
      if (body.notes !== undefined) sub.notes = body.notes;
      await saveState(s);
      return { ok: true };
    },
    async deleteSubject(id) {
      const s = await loadState();
      const mileIds = new Set(s.studyMilestones.filter((m) => m.subject_id === id).map((m) => m.id));
      s.studySubtopics = s.studySubtopics.filter((st) => !mileIds.has(st.milestone_id));
      s.studyMilestones = s.studyMilestones.filter((m) => m.subject_id !== id);
      s.studySessions = s.studySessions.filter((ss) => ss.subject_id !== id);
      s.studySubjects = s.studySubjects.filter((x) => x.id !== id);
      await saveState(s);
    },
    async addMilestone(body) {
      const s = await loadState();
      const id = uid();
      s.studyMilestones.push({
        id,
        subject_id: body.subject_id,
        title: body.title || 'Topic',
        completed: 0,
        est_minutes: Number(body.est_minutes || 60),
        sort_order: Number(body.sort_order || 99),
      });
      await saveState(s);
      return { id };
    },
    async updateMilestone(id, body) {
      const s = await loadState();
      const m = s.studyMilestones.find((x) => x.id === id);
      if (!m) return null;
      if (body.title !== undefined) m.title = body.title;
      if (body.completed !== undefined) m.completed = body.completed ? 1 : 0;
      if (body.est_minutes !== undefined) m.est_minutes = Number(body.est_minutes);
      await saveState(s);
      return { ok: true };
    },
    async deleteMilestone(id) {
      const s = await loadState();
      s.studySubtopics = s.studySubtopics.filter((st) => st.milestone_id !== id);
      s.studyMilestones = s.studyMilestones.filter((m) => m.id !== id);
      await saveState(s);
    },
    async addSubtopic(body) {
      const s = await loadState();
      const id = uid();
      s.studySubtopics.push({
        id,
        milestone_id: body.milestone_id,
        title: body.title || 'Sub-topic',
        completed: 0,
        notes: body.notes || '',
        sort_order: Number(body.sort_order || 99),
      });
      await saveState(s);
      return { id };
    },
    async updateSubtopic(id, body) {
      const s = await loadState();
      const st = s.studySubtopics.find((x) => x.id === id);
      if (!st) return null;
      if (body.title !== undefined) st.title = body.title;
      if (body.completed !== undefined) st.completed = body.completed ? 1 : 0;
      if (body.notes !== undefined) st.notes = body.notes;
      await saveState(s);
      return { ok: true };
    },
    async deleteSubtopic(id) {
      const s = await loadState();
      s.studySubtopics = s.studySubtopics.filter((st) => st.id !== id);
      await saveState(s);
    },
    async logStudySession(body) {
      const s = await loadState();
      const mins = Number(body.duration_minutes || 25);
      const id = uid();
      s.studySessions.push({
        id,
        subject_id: body.subject_id,
        date: body.date || todayStr(),
        duration_minutes: mins,
        notes: body.notes || '',
        created_at: new Date().toISOString(),
      });
      const sub = s.studySubjects.find((x) => x.id === body.subject_id);
      if (sub) sub.logged_minutes += mins;
      await saveState(s);
      return { id };
    },
    async deleteStudySession(id) {
      const s = await loadState();
      const existing = s.studySessions.find((x) => x.id === id);
      if (existing) {
        const sub = s.studySubjects.find((x) => x.id === existing.subject_id);
        if (sub) sub.logged_minutes = Math.max(0, sub.logged_minutes - existing.duration_minutes);
        s.studySessions = s.studySessions.filter((x) => x.id !== id);
        await saveState(s);
      }
    },

    // Fitness
    async copyPreviousWorkout(targetDate) {
      const s = await loadState();
      const prevDates = [...new Set(s.exercises.filter((e) => e.date < targetDate).map((e) => e.date))].sort();
      const prevDate = prevDates[prevDates.length - 1];
      if (!prevDate) return { copied: 0 };
      const prevEx = s.exercises.filter((e) => e.date === prevDate);
      for (const e of prevEx) {
        s.exercises.push({ ...e, id: uid(), date: targetDate, completed: 0 });
      }
      await saveState(s);
      return { copied: prevEx.length, fromDate: prevDate };
    },
    async addWorkoutBatch(date, exercises, cardio) {
      const s = await loadState();
      for (const e of exercises) {
        s.exercises.push({
          id: uid(),
          date,
          name: e.name || 'Exercise',
          muscle_group: (e.muscle_group || 'FULL BODY').toUpperCase(),
          sets: Number(e.sets || 3),
          reps: Number(e.reps || 10),
          weight_kg: Number(e.weight_kg || 0),
          completed: 0,
          notes: 'Added via RETRO-77 AI',
        });
      }
      if (cardio) {
        s.cardio.push({
          id: uid(),
          date,
          activity: cardio.activity || 'Zone-2 Walk',
          duration_minutes: Number(cardio.duration_minutes || 25),
          distance_km: Number(cardio.distance_km || 2),
          calories_burned: Number(cardio.calories_burned || 200),
          intensity: (cardio.intensity || 'MODERATE').toUpperCase(),
          notes: 'Added via RETRO-77 AI',
        });
      }
      await saveState(s);
      return { added: exercises.length };
    },
    async addExercise(body) {
      const s = await loadState();
      const id = uid();
      s.exercises.push({
        id,
        date: body.date || todayStr(),
        name: body.name || 'Exercise',
        muscle_group: (body.muscle_group || 'FULL BODY').toUpperCase(),
        sets: Number(body.sets || 3),
        reps: Number(body.reps || 10),
        weight_kg: Number(body.weight_kg || 0),
        completed: 0,
        notes: body.notes || '',
      });
      await saveState(s);
      return { id };
    },
    async updateExercise(id, body) {
      const s = await loadState();
      const ex = s.exercises.find((x) => x.id === id);
      if (!ex) return null;
      if (body.completed !== undefined) ex.completed = body.completed ? 1 : 0;
      if (body.sets !== undefined) ex.sets = Number(body.sets);
      if (body.reps !== undefined) ex.reps = Number(body.reps);
      if (body.weight_kg !== undefined) ex.weight_kg = Number(body.weight_kg);
      await saveState(s);
      return { ok: true };
    },
    async deleteExercise(id) {
      const s = await loadState();
      s.exercises = s.exercises.filter((x) => x.id !== id);
      await saveState(s);
    },
    async addCardio(body) {
      const s = await loadState();
      const id = uid();
      s.cardio.push({
        id,
        date: body.date || todayStr(),
        activity: body.activity || 'Run / Walk',
        duration_minutes: Number(body.duration_minutes || 30),
        distance_km: Number(body.distance_km || 0),
        calories_burned: Number(body.calories_burned || 250),
        intensity: (body.intensity || 'MODERATE').toUpperCase(),
        notes: body.notes || '',
      });
      await saveState(s);
      return { id };
    },
    async deleteCardio(id) {
      const s = await loadState();
      s.cardio = s.cardio.filter((x) => x.id !== id);
      await saveState(s);
    },
    async addMeal(body) {
      const s = await loadState();
      const id = uid();
      s.meals.push({
        id,
        date: body.date || todayStr(),
        meal_type: (body.meal_type || 'MEAL').toUpperCase(),
        name: body.name || 'Meal',
        calories: Number(body.calories || 0),
        protein_g: Number(body.protein_g || 0),
        carbs_g: Number(body.carbs_g || 0),
        fat_g: Number(body.fat_g || 0),
        notes: body.notes || '',
      });
      await saveState(s);
      return { id };
    },
    async deleteMeal(id) {
      const s = await loadState();
      s.meals = s.meals.filter((x) => x.id !== id);
      await saveState(s);
    },
    async saveMetrics(date, body) {
      const s = await loadState();
      let existing = s.metrics.find((m) => m.date === date);
      if (!existing) {
        existing = { date, water_ml: 0, weight_kg: null, energy: 4 };
        s.metrics.push(existing);
      }
      if (body.water_ml !== undefined) existing.water_ml = Number(body.water_ml);
      if (body.weight_kg !== undefined) existing.weight_kg = body.weight_kg === null ? null : Number(body.weight_kg);
      if (body.energy !== undefined) existing.energy = Number(body.energy);
      await saveState(s);
    },

    async resetAll(resetSettings) {
      const s = await loadState();
      const next = {
        settings: resetSettings ? { initialized: '1' } : { ...(s.settings || {}), initialized: '1' },
        todos: [],
        schedule: [],
        habits: [],
        habitLogs: [],
        journalNotes: [],
        studySubjects: [],
        studyMilestones: [],
        studySubtopics: [],
        studySessions: [],
        exercises: [],
        cardio: [],
        meals: [],
        metrics: [],
      };
      await saveState(next);
    },

    async exportAll() {
      const s = await loadState();
      return { ...s };
    },
  };
}
