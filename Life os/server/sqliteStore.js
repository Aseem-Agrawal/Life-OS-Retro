import { db, uid, todayStr, getSetting, setSetting, seedIfEmpty } from './db.js';

seedIfEmpty();

function computeHabitStreak(habitId, referenceDate) {
  const logs = db
    .prepare('SELECT date FROM habit_logs WHERE habit_id = ? AND completed = 1 ORDER BY date DESC')
    .all(habitId)
    .map((r) => r.date);
  const logSet = new Set(logs);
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

export function createSqliteStore() {
  return {
    async getSettingsMap() {
      const rows = db.prepare('SELECT key, value FROM kv_settings').all();
      const map = {};
      for (const r of rows) map[r.key] = r.value;
      return map;
    },

    async setSettings(updates) {
      for (const [k, v] of Object.entries(updates)) {
        setSetting(k, v);
      }
    },

    async getBootstrap(date) {
      const todos = db.prepare('SELECT * FROM todos ORDER BY completed ASC, created_at DESC').all();
      const schedule = db.prepare('SELECT * FROM schedule_blocks WHERE date = ? ORDER BY start_time ASC').all(date);
      const habitsRaw = db.prepare('SELECT * FROM habits ORDER BY created_at ASC').all();

      const last7 = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(date + 'T12:00:00');
        d.setDate(d.getDate() - (6 - i));
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      });

      const habits = habitsRaw.map((h) => {
        const logs = db
          .prepare('SELECT date FROM habit_logs WHERE habit_id = ? AND completed = 1')
          .all(h.id)
          .map((r) => r.date);
        const logSet = new Set(logs);
        return {
          ...h,
          completedToday: logSet.has(date),
          streak: computeHabitStreak(h.id, date),
          weekHistory: last7.map((d) => ({ date: d, done: logSet.has(d) })),
        };
      });

      const journalNote = db.prepare('SELECT * FROM journal_notes WHERE date = ?').get(date) || {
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
      const journalHistory = db
        .prepare('SELECT date, title, content, reading_pages, pinned, updated_at FROM journal_notes ORDER BY date DESC LIMIT 30')
        .all();

      const subjectsRaw = db.prepare('SELECT * FROM study_subjects ORDER BY created_at ASC').all();
      const subjects = subjectsRaw.map((s) => {
        const milestonesRaw = db
          .prepare('SELECT * FROM study_milestones WHERE subject_id = ? ORDER BY sort_order ASC, id ASC')
          .all(s.id);
        const milestones = milestonesRaw.map((m) => {
          const subtopics = db
            .prepare('SELECT * FROM study_subtopics WHERE milestone_id = ? ORDER BY sort_order ASC, id ASC')
            .all(m.id);
          return { ...m, subtopics };
        });
        const recentSessions = db
          .prepare('SELECT * FROM study_sessions WHERE subject_id = ? ORDER BY date DESC, created_at DESC LIMIT 10')
          .all(s.id);
        return { ...s, milestones, recentSessions };
      });

      const studySessionsToday = db
        .prepare('SELECT * FROM study_sessions WHERE date = ? ORDER BY created_at DESC')
        .all(date);

      const exercises = db.prepare('SELECT * FROM fitness_exercises WHERE date = ? ORDER BY id ASC').all(date);
      const cardio = db.prepare('SELECT * FROM fitness_cardio WHERE date = ? ORDER BY id ASC').all(date);
      const meals = db.prepare('SELECT * FROM fitness_meals WHERE date = ? ORDER BY id ASC').all(date);

      const metrics = db.prepare('SELECT * FROM daily_metrics WHERE date = ?').get(date) || {
        date,
        water_ml: 0,
        weight_kg: null,
        energy: 4,
      };

      const trends = last7.map((d) => {
        const dt = new Date(d + 'T12:00:00');
        const label = dt.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
        const sRow = db.prepare('SELECT COALESCE(SUM(duration_minutes), 0) AS m FROM study_sessions WHERE date = ?').get(d);
        const mRow = db.prepare('SELECT COALESCE(SUM(calories), 0) AS c FROM fitness_meals WHERE date = ?').get(d);
        const cRow = db.prepare('SELECT COALESCE(SUM(calories_burned), 0) AS b FROM fitness_cardio WHERE date = ?').get(d);
        const hRow = db.prepare('SELECT COUNT(*) AS done FROM habit_logs WHERE date = ? AND completed = 1').get(d);
        const rRow = db.prepare('SELECT reading_pages FROM journal_notes WHERE date = ?').get(d);
        return {
          date: d,
          label,
          studyMinutes: Number(sRow?.m || 0),
          caloriesIn: Number(mRow?.c || 0),
          caloriesBurned: Number(cRow?.b || 0),
          habitsDone: Number(hRow?.done || 0),
          habitsTotal: habitsRaw.length,
          readingPages: Number(rRow?.reading_pages || 0),
        };
      });

      const recentMeals = db
        .prepare('SELECT meal_type, name, calories, protein_g, carbs_g, fat_g FROM fitness_meals GROUP BY name ORDER BY MAX(id) DESC LIMIT 6')
        .all();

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

    async addTodo(body) {
      const id = uid();
      db.prepare('INSERT INTO todos (id, title, priority, category, completed, due_date, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)').run(
        id,
        body.title || 'Untitled Task',
        body.priority || 'med',
        (body.category || 'GENERAL').toUpperCase(),
        body.due_date || todayStr(),
        new Date().toISOString()
      );
      return { id };
    },
    async updateTodo(id, body) {
      const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
      if (!existing) return null;
      db.prepare('UPDATE todos SET title = ?, priority = ?, category = ?, completed = ? WHERE id = ?').run(
        body.title ?? existing.title,
        body.priority ?? existing.priority,
        body.category ?? existing.category,
        body.completed !== undefined ? (body.completed ? 1 : 0) : existing.completed,
        id
      );
      return { ok: true };
    },
    async deleteTodo(id) {
      db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    },

    async addSchedule(body) {
      const id = uid();
      db.prepare(
        'INSERT INTO schedule_blocks (id, date, start_time, end_time, title, category, source, external_id, completed, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)'
      ).run(
        id,
        body.date || todayStr(),
        body.start_time || '09:00',
        body.end_time || '10:00',
        body.title || 'Scheduled Block',
        (body.category || 'FOCUS').toUpperCase(),
        body.source || 'local',
        body.external_id || null,
        body.notes || ''
      );
      return { id };
    },
    async addScheduleBatch(date, blocks) {
      const ins = db.prepare(
        'INSERT INTO schedule_blocks (id, date, start_time, end_time, title, category, source, external_id, completed, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)'
      );
      for (const b of blocks) {
        ins.run(uid(), date, b.start_time || '09:00', b.end_time || '10:00', b.title || 'AI Block', (b.category || 'FOCUS').toUpperCase(), 'local', null, b.notes || 'Added via RETRO-77 AI');
      }
      return { added: blocks.length };
    },
    async updateSchedule(id, body) {
      const existing = db.prepare('SELECT * FROM schedule_blocks WHERE id = ?').get(id);
      if (!existing) return null;
      db.prepare('UPDATE schedule_blocks SET start_time = ?, end_time = ?, title = ?, category = ?, completed = ?, notes = ? WHERE id = ?').run(
        body.start_time ?? existing.start_time,
        body.end_time ?? existing.end_time,
        body.title ?? existing.title,
        body.category ?? existing.category,
        body.completed !== undefined ? (body.completed ? 1 : 0) : existing.completed,
        body.notes ?? existing.notes,
        id
      );
      return { ok: true };
    },
    async deleteSchedule(id) {
      db.prepare('DELETE FROM schedule_blocks WHERE id = ?').run(id);
    },
    async getScheduleForDate(date) {
      return db.prepare('SELECT * FROM schedule_blocks WHERE date = ? ORDER BY start_time ASC').all(date);
    },
    async mergeExternalEvents(events) {
      const ins = db.prepare(`
        INSERT INTO schedule_blocks (id, date, start_time, end_time, title, category, source, external_id, completed, notes)
        VALUES (?, ?, ?, ?, ?, 'CALENDAR', 'google_calendar', ?, 0, ?)
      `);
      let added = 0;
      for (const ev of events) {
        const dup = db.prepare('SELECT id FROM schedule_blocks WHERE date = ? AND external_id = ?').get(ev.date, ev.external_id);
        if (!dup) {
          ins.run(uid(), ev.date, ev.start_time, ev.end_time, ev.title, ev.external_id, ev.notes || '');
          added++;
        }
      }
      const syncTime = new Date().toISOString();
      setSetting('lastCalendarSync', syncTime);
      return { added, lastCalendarSync: syncTime };
    },

    async addHabit(body) {
      const id = uid();
      db.prepare('INSERT INTO habits (id, name, tag, color, target_per_week, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        id,
        body.name || 'New Habit',
        (body.tag || 'DAILY').toUpperCase(),
        body.color || '#59AC99',
        Number(body.target_per_week || 7),
        new Date().toISOString()
      );
      return { id };
    },
    async toggleHabit(id, date) {
      const existing = db.prepare('SELECT * FROM habit_logs WHERE habit_id = ? AND date = ?').get(id, date);
      if (existing && existing.completed) {
        db.prepare('DELETE FROM habit_logs WHERE habit_id = ? AND date = ?').run(id, date);
        return { completed: false };
      }
      db.prepare('INSERT OR REPLACE INTO habit_logs (habit_id, date, completed) VALUES (?, ?, 1)').run(id, date);
      return { completed: true };
    },
    async deleteHabit(id) {
      db.prepare('DELETE FROM habit_logs WHERE habit_id = ?').run(id);
      db.prepare('DELETE FROM habits WHERE id = ?').run(id);
    },

    async saveJournalNote(date, body) {
      const now = new Date().toISOString();
      const existing = db.prepare('SELECT * FROM journal_notes WHERE date = ?').get(date);
      if (existing) {
        db.prepare(`
          UPDATE journal_notes SET
            title = ?, content = ?, gratitude = ?,
            early_done = ?, fuel_done = ?, deepwork_done = ?, meditate_done = ?, focus_done = ?,
            reading_done = ?, plan_done = ?, workout_done = ?, reading_pages = ?, pinned = ?, updated_at = ?
          WHERE date = ?
        `).run(
          body.title ?? existing.title,
          body.content ?? existing.content,
          body.gratitude ?? existing.gratitude,
          body.early_done !== undefined ? (body.early_done ? 1 : 0) : existing.early_done,
          body.fuel_done !== undefined ? (body.fuel_done ? 1 : 0) : existing.fuel_done,
          body.deepwork_done !== undefined ? (body.deepwork_done ? 1 : 0) : existing.deepwork_done,
          body.meditate_done !== undefined ? (body.meditate_done ? 1 : 0) : existing.meditate_done,
          body.focus_done !== undefined ? (body.focus_done ? 1 : 0) : existing.focus_done,
          body.reading_done !== undefined ? (body.reading_done ? 1 : 0) : existing.reading_done,
          body.plan_done !== undefined ? (body.plan_done ? 1 : 0) : existing.plan_done,
          body.workout_done !== undefined ? (body.workout_done ? 1 : 0) : existing.workout_done,
          body.reading_pages !== undefined ? Number(body.reading_pages) : existing.reading_pages,
          body.pinned !== undefined ? (body.pinned ? 1 : 0) : existing.pinned,
          now,
          date
        );
      } else {
        db.prepare(`
          INSERT INTO journal_notes (
            id, date, title, content, gratitude,
            early_done, fuel_done, deepwork_done, meditate_done, focus_done, reading_done, plan_done, workout_done,
            reading_pages, pinned, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          uid(),
          date,
          body.title || '',
          body.content || '',
          body.gratitude || '',
          body.early_done ? 1 : 0,
          body.fuel_done ? 1 : 0,
          body.deepwork_done ? 1 : 0,
          body.meditate_done ? 1 : 0,
          body.focus_done ? 1 : 0,
          body.reading_done ? 1 : 0,
          body.plan_done ? 1 : 0,
          body.workout_done ? 1 : 0,
          Number(body.reading_pages || 0),
          body.pinned ? 1 : 0,
          now
        );
      }
      return { ok: true, updated_at: now };
    },

    async addSubject(body) {
      const id = uid();
      db.prepare(
        'INSERT INTO study_subjects (id, name, kind, target_hours, logged_minutes, color, status, notes, created_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)'
      ).run(id, body.name || 'New Subject', body.kind === 'skill' ? 'skill' : 'subject', Number(body.target_hours || 20), body.color || '#F56438', body.status || 'ACTIVE', body.notes || '', new Date().toISOString());
      if (Array.isArray(body.milestones)) {
        const ins = db.prepare('INSERT INTO study_milestones (id, subject_id, title, completed, est_minutes, sort_order) VALUES (?, ?, ?, 0, ?, ?)');
        body.milestones.forEach((m, idx) => ins.run(uid(), id, m.title || m, Number(m.est_minutes || 60), idx + 1));
      }
      return { id };
    },
    async updateSubject(id, body) {
      const existing = db.prepare('SELECT * FROM study_subjects WHERE id = ?').get(id);
      if (!existing) return null;
      db.prepare('UPDATE study_subjects SET name = ?, kind = ?, target_hours = ?, color = ?, status = ?, notes = ? WHERE id = ?').run(
        body.name ?? existing.name,
        body.kind ?? existing.kind,
        body.target_hours !== undefined ? Number(body.target_hours) : existing.target_hours,
        body.color ?? existing.color,
        body.status ?? existing.status,
        body.notes ?? existing.notes,
        id
      );
      return { ok: true };
    },
    async deleteSubject(id) {
      const miles = db.prepare('SELECT id FROM study_milestones WHERE subject_id = ?').all(id);
      for (const m of miles) db.prepare('DELETE FROM study_subtopics WHERE milestone_id = ?').run(m.id);
      db.prepare('DELETE FROM study_milestones WHERE subject_id = ?').run(id);
      db.prepare('DELETE FROM study_sessions WHERE subject_id = ?').run(id);
      db.prepare('DELETE FROM study_subjects WHERE id = ?').run(id);
    },
    async addMilestone(body) {
      const id = uid();
      db.prepare('INSERT INTO study_milestones (id, subject_id, title, completed, est_minutes, sort_order) VALUES (?, ?, ?, 0, ?, ?)').run(
        id,
        body.subject_id,
        body.title || 'Topic',
        Number(body.est_minutes || 60),
        Number(body.sort_order || 99)
      );
      return { id };
    },
    async updateMilestone(id, body) {
      const existing = db.prepare('SELECT * FROM study_milestones WHERE id = ?').get(id);
      if (!existing) return null;
      db.prepare('UPDATE study_milestones SET title = ?, completed = ?, est_minutes = ? WHERE id = ?').run(
        body.title ?? existing.title,
        body.completed !== undefined ? (body.completed ? 1 : 0) : existing.completed,
        body.est_minutes !== undefined ? Number(body.est_minutes) : existing.est_minutes,
        id
      );
      return { ok: true };
    },
    async deleteMilestone(id) {
      db.prepare('DELETE FROM study_subtopics WHERE milestone_id = ?').run(id);
      db.prepare('DELETE FROM study_milestones WHERE id = ?').run(id);
    },
    async addSubtopic(body) {
      const id = uid();
      db.prepare('INSERT INTO study_subtopics (id, milestone_id, title, completed, notes, sort_order) VALUES (?, ?, ?, 0, ?, ?)').run(
        id,
        body.milestone_id,
        body.title || 'Sub-topic',
        body.notes || '',
        Number(body.sort_order || 99)
      );
      return { id };
    },
    async updateSubtopic(id, body) {
      const existing = db.prepare('SELECT * FROM study_subtopics WHERE id = ?').get(id);
      if (!existing) return null;
      db.prepare('UPDATE study_subtopics SET title = ?, completed = ?, notes = ? WHERE id = ?').run(
        body.title ?? existing.title,
        body.completed !== undefined ? (body.completed ? 1 : 0) : existing.completed,
        body.notes ?? existing.notes,
        id
      );
      return { ok: true };
    },
    async deleteSubtopic(id) {
      db.prepare('DELETE FROM study_subtopics WHERE id = ?').run(id);
    },
    async logStudySession(body) {
      const mins = Number(body.duration_minutes || 25);
      const id = uid();
      db.prepare('INSERT INTO study_sessions (id, subject_id, date, duration_minutes, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        id,
        body.subject_id,
        body.date || todayStr(),
        mins,
        body.notes || '',
        new Date().toISOString()
      );
      db.prepare('UPDATE study_subjects SET logged_minutes = logged_minutes + ? WHERE id = ?').run(mins, body.subject_id);
      return { id };
    },
    async deleteStudySession(id) {
      const existing = db.prepare('SELECT * FROM study_sessions WHERE id = ?').get(id);
      if (existing) {
        db.prepare('UPDATE study_subjects SET logged_minutes = MAX(0, logged_minutes - ?) WHERE id = ?').run(existing.duration_minutes, existing.subject_id);
        db.prepare('DELETE FROM study_sessions WHERE id = ?').run(id);
      }
    },

    async copyPreviousWorkout(targetDate) {
      const prev = db.prepare('SELECT DISTINCT date FROM fitness_exercises WHERE date < ? ORDER BY date DESC LIMIT 1').get(targetDate);
      if (!prev) return { copied: 0 };
      const prevEx = db.prepare('SELECT * FROM fitness_exercises WHERE date = ?').all(prev.date);
      const ins = db.prepare('INSERT INTO fitness_exercises (id, date, name, muscle_group, sets, reps, weight_kg, completed, notes) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)');
      for (const e of prevEx) ins.run(uid(), targetDate, e.name, e.muscle_group, e.sets, e.reps, e.weight_kg, e.notes || '');
      return { copied: prevEx.length, fromDate: prev.date };
    },
    async addWorkoutBatch(date, exercises, cardio) {
      const ins = db.prepare('INSERT INTO fitness_exercises (id, date, name, muscle_group, sets, reps, weight_kg, completed, notes) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)');
      for (const e of exercises) {
        ins.run(uid(), date, e.name || 'Exercise', (e.muscle_group || 'FULL BODY').toUpperCase(), Number(e.sets || 3), Number(e.reps || 10), Number(e.weight_kg || 0), 'Added via RETRO-77 AI');
      }
      if (cardio) {
        db.prepare('INSERT INTO fitness_cardio (id, date, activity, duration_minutes, distance_km, calories_burned, intensity, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
          uid(),
          date,
          cardio.activity || 'Zone-2 Walk',
          Number(cardio.duration_minutes || 25),
          Number(cardio.distance_km || 2),
          Number(cardio.calories_burned || 200),
          (cardio.intensity || 'MODERATE').toUpperCase(),
          'Added via RETRO-77 AI'
        );
      }
      return { added: exercises.length };
    },
    async addExercise(body) {
      const id = uid();
      db.prepare('INSERT INTO fitness_exercises (id, date, name, muscle_group, sets, reps, weight_kg, completed, notes) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)').run(
        id,
        body.date || todayStr(),
        body.name || 'Exercise',
        (body.muscle_group || 'FULL BODY').toUpperCase(),
        Number(body.sets || 3),
        Number(body.reps || 10),
        Number(body.weight_kg || 0),
        body.notes || ''
      );
      return { id };
    },
    async updateExercise(id, body) {
      const existing = db.prepare('SELECT * FROM fitness_exercises WHERE id = ?').get(id);
      if (!existing) return null;
      db.prepare('UPDATE fitness_exercises SET completed = ?, sets = ?, reps = ?, weight_kg = ? WHERE id = ?').run(
        body.completed !== undefined ? (body.completed ? 1 : 0) : existing.completed,
        body.sets !== undefined ? Number(body.sets) : existing.sets,
        body.reps !== undefined ? Number(body.reps) : existing.reps,
        body.weight_kg !== undefined ? Number(body.weight_kg) : existing.weight_kg,
        id
      );
      return { ok: true };
    },
    async deleteExercise(id) {
      db.prepare('DELETE FROM fitness_exercises WHERE id = ?').run(id);
    },
    async addCardio(body) {
      const id = uid();
      db.prepare('INSERT INTO fitness_cardio (id, date, activity, duration_minutes, distance_km, calories_burned, intensity, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        id,
        body.date || todayStr(),
        body.activity || 'Run / Walk',
        Number(body.duration_minutes || 30),
        Number(body.distance_km || 0),
        Number(body.calories_burned || 250),
        (body.intensity || 'MODERATE').toUpperCase(),
        body.notes || ''
      );
      return { id };
    },
    async deleteCardio(id) {
      db.prepare('DELETE FROM fitness_cardio WHERE id = ?').run(id);
    },
    async addMeal(body) {
      const id = uid();
      db.prepare('INSERT INTO fitness_meals (id, date, meal_type, name, calories, protein_g, carbs_g, fat_g, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        id,
        body.date || todayStr(),
        (body.meal_type || 'MEAL').toUpperCase(),
        body.name || 'Meal',
        Number(body.calories || 0),
        Number(body.protein_g || 0),
        Number(body.carbs_g || 0),
        Number(body.fat_g || 0),
        body.notes || ''
      );
      return { id };
    },
    async deleteMeal(id) {
      db.prepare('DELETE FROM fitness_meals WHERE id = ?').run(id);
    },
    async saveMetrics(date, body) {
      const existing = db.prepare('SELECT * FROM daily_metrics WHERE date = ?').get(date);
      db.prepare(`
        INSERT INTO daily_metrics (date, water_ml, weight_kg, energy) VALUES (?, ?, ?, ?)
        ON CONFLICT(date) DO UPDATE SET water_ml = excluded.water_ml, weight_kg = excluded.weight_kg, energy = excluded.energy
      `).run(
        date,
        body.water_ml !== undefined ? Number(body.water_ml) : (existing?.water_ml ?? 0),
        body.weight_kg !== undefined ? (body.weight_kg === null ? null : Number(body.weight_kg)) : (existing?.weight_kg ?? null),
        body.energy !== undefined ? Number(body.energy) : (existing?.energy ?? 4)
      );
    },

    async resetAll(resetSettings) {
      db.exec(`
        DELETE FROM todos;
        DELETE FROM schedule_blocks;
        DELETE FROM habit_logs;
        DELETE FROM habits;
        DELETE FROM journal_notes;
        DELETE FROM study_subtopics;
        DELETE FROM study_milestones;
        DELETE FROM study_sessions;
        DELETE FROM study_subjects;
        DELETE FROM fitness_exercises;
        DELETE FROM fitness_cardio;
        DELETE FROM fitness_meals;
        DELETE FROM daily_metrics;
      `);
      if (resetSettings) db.exec('DELETE FROM kv_settings;');
      setSetting('initialized', '1');
    },

    async exportAll() {
      return {
        todos: db.prepare('SELECT * FROM todos').all(),
        schedule: db.prepare('SELECT * FROM schedule_blocks').all(),
        habits: db.prepare('SELECT * FROM habits').all(),
        habitLogs: db.prepare('SELECT * FROM habit_logs').all(),
        journalNotes: db.prepare('SELECT * FROM journal_notes').all(),
        studySubjects: db.prepare('SELECT * FROM study_subjects').all(),
        studyMilestones: db.prepare('SELECT * FROM study_milestones').all(),
        studySubtopics: db.prepare('SELECT * FROM study_subtopics').all(),
        studySessions: db.prepare('SELECT * FROM study_sessions').all(),
        exercises: db.prepare('SELECT * FROM fitness_exercises').all(),
        cardio: db.prepare('SELECT * FROM fitness_cardio').all(),
        meals: db.prepare('SELECT * FROM fitness_meals').all(),
        metrics: db.prepare('SELECT * FROM daily_metrics').all(),
      };
    },
  };
}
