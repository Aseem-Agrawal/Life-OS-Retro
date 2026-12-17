import React, { useState, useEffect, useRef } from 'react';
import {
  CheckSquare,
  Square,
  Trash2,
  Plus,
  Calendar,
  RefreshCw,
  Download,
  Sparkles,
  Flame,
  Moon,
  Save,
  BookOpen,
  History,
  Link2,
  ArrowRight,
  Clock,
} from 'lucide-react';
import type { BootstrapPayload } from '../types';
import { api } from '../api';
import {
  RetroCard,
  RetroButton,
  MicroLabel,
  RubberStamp,
  MemoPadSvg,
  EmptyLedgerSvg,
} from '../components/RetroPrimitives';
import { playSuccessChime } from '../utils/sound';

interface DailyPlannerPageProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onOpenApiHub: () => void;
}

interface AiScheduleBlock {
  start_time: string;
  end_time: string;
  title: string;
  category: string;
}

function getCountdownLabel(morningTime: string, eveningTime: string) {
  const now = new Date();
  const toMinutes = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const cur = now.getHours() * 60 + now.getMinutes();
  const morn = toMinutes(morningTime || '07:00');
  const eve = toMinutes(eveningTime || '21:30');

  const fmtDiff = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}H ${String(m).padStart(2, '0')}M`;
  };

  if (cur < morn) return { phase: 'UNTIL MORNING START', remaining: fmtDiff(morn - cur), target: morningTime };
  if (cur < eve) return { phase: 'UNTIL WIND-DOWN', remaining: fmtDiff(eve - cur), target: eveningTime };
  return { phase: 'UNTIL TOMORROW', remaining: fmtDiff(24 * 60 - cur + morn), target: morningTime };
}

export function DailyPlannerPage({ data, onRefresh, onOpenApiHub }: DailyPlannerPageProps) {
  const [todoTitle, setTodoTitle] = useState('');
  const [todoPriority, setTodoPriority] = useState<'high' | 'med' | 'low'>('med');
  const [todoCat, setTodoCat] = useState('PLAN');
  const [todoFilter, setTodoFilter] = useState<'ALL' | 'OPEN' | 'DONE'>('ALL');

  const [schedTitle, setSchedTitle] = useState('');
  const [schedStart, setSchedStart] = useState('15:00');
  const [schedEnd, setSchedEnd] = useState('16:00');
  const [schedCat, setSchedCat] = useState('FOCUS');

  const [showGcalPanel, setShowGcalPanel] = useState(false);
  const [icalUrl, setIcalUrl] = useState(data.settings.googleIcalUrl || '');
  const [icsPaste, setIcsPaste] = useState('');
  const [syncStatus, setSyncStatus] = useState('');
  const [syncing, setSyncing] = useState(false);

  const [aiPlan, setAiPlan] = useState<{ engine: string; summary: string; blocks: AiScheduleBlock[] } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  const [habitName, setHabitName] = useState('');
  const [habitTag, setHabitTag] = useState('DAILY');
  const [habitColor, setHabitColor] = useState('#59AC99');

  const [note, setNote] = useState(data.journalNote);
  const [saveState, setSaveState] = useState<'SAVED' | 'SAVING' | 'UNSAVED'>('SAVED');
  const [showHistory, setShowHistory] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [thoughtAiPrompt, setThoughtAiPrompt] = useState('');
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setNote(data.journalNote);
    setSaveState('SAVED');
  }, [data.date, data.journalNote.id, data.journalNote.updated_at]);

  useEffect(() => {
    setIcalUrl(data.settings.googleIcalUrl || '');
  }, [data.settings.googleIcalUrl]);

  const persistJournalNote = async (nextNote: typeof note) => {
    setSaveState('SAVING');
    try {
      const res = await api.saveJournalNote(data.date, nextNote);
      setNote((prev) => ({ ...prev, updated_at: res.updated_at }));
      setSaveState('SAVED');
    } catch {
      setSaveState('UNSAVED');
    }
  };

  const updateNoteField = <K extends keyof typeof note>(key: K, value: (typeof note)[K], immediate = false) => {
    const next = { ...note, [key]: value };
    setNote(next);
    setSaveState('UNSAVED');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    if (immediate) {
      void persistJournalNote(next);
    } else {
      saveTimerRef.current = window.setTimeout(() => {
        void persistJournalNote(next);
      }, 500);
    }
  };

  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoTitle.trim()) return;
    await api.addTodo({
      title: todoTitle.trim(),
      priority: todoPriority,
      category: todoCat,
      due_date: data.date,
    });
    setTodoTitle('');
    await onRefresh();
  };

  const handleSendTodoToSchedule = async (title: string, category: string) => {
    const nextHour = String((new Date().getHours() + 1) % 24).padStart(2, '0');
    const endHour = String((new Date().getHours() + 2) % 24).padStart(2, '0');
    await api.addSchedule({
      date: data.date,
      start_time: `${nextHour}:00`,
      end_time: `${endHour}:00`,
      title,
      category,
      source: 'local',
      notes: 'Time-blocked from To-Do Ledger',
    });
    playSuccessChime();
    await onRefresh();
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedTitle.trim()) return;
    await api.addSchedule({
      date: data.date,
      start_time: schedStart,
      end_time: schedEnd,
      title: schedTitle.trim(),
      category: schedCat,
      source: 'local',
    });
    setSchedTitle('');
    await onRefresh();
  };

  const handleSyncIcal = async () => {
    setSyncing(true);
    setSyncStatus('');
    try {
      const res = await api.syncIcal({
        date: data.date,
        icalUrl: icalUrl.trim() || undefined,
        icsText: icsPaste.trim() || undefined,
      });
      setSyncStatus(`SYNCED: ${res.matchedForDate} EVENT(S) FOR ${data.date} (${res.added} NEW ADDED)`);
      setIcsPaste('');
      playSuccessChime();
      await onRefresh();
    } catch (err) {
      setSyncStatus(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleGoogleOAuthSync = () => {
    if (!data.settings.googleClientId) {
      setSyncStatus('Add your Google OAuth Client ID in API Hub first, or use Secret iCal URL above.');
      return;
    }
    const g = (window as unknown as { google?: { accounts?: { oauth2?: { initTokenClient: (cfg: unknown) => { requestAccessToken: () => void } } } } }).google;
    const runWithGis = () => {
      const client = (window as unknown as { google: { accounts: { oauth2: { initTokenClient: (cfg: unknown) => { requestAccessToken: () => void } } } } }).google.accounts.oauth2.initTokenClient({
        client_id: data.settings.googleClientId,
        scope: 'https://www.googleapis.com/auth/calendar.readonly',
        callback: async (resp: { access_token?: string; error?: string }) => {
          if (resp.error || !resp.access_token) {
            setSyncStatus(`Google OAuth cancelled or failed: ${resp.error || 'no token'}`);
            return;
          }
          setSyncing(true);
          try {
            const out = await api.syncGoogleOAuth({ date: data.date, accessToken: resp.access_token });
            setSyncStatus(`OAUTH SYNCED: ${out.found} EVENTS FOUND (${out.added} ADDED)`);
            playSuccessChime();
            await onRefresh();
          } catch (err) {
            setSyncStatus(err instanceof Error ? err.message : 'OAuth sync failed');
          } finally {
            setSyncing(false);
          }
        },
      });
      client.requestAccessToken();
    };

    if (g?.accounts?.oauth2) {
      runWithGis();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = runWithGis;
    script.onerror = () => setSyncStatus('Could not load Google Identity script (offline or blocked). Use iCal URL.');
    document.head.appendChild(script);
  };

  const handleAiPlanDay = async () => {
    setAiBusy(true);
    try {
      const res = await api.aiAssist({
        mode: 'daily_plan',
        prompt: `Return JSON { "summary": string, "blocks": [{ "start_time": "HH:MM", "end_time": "HH:MM", "title": string, "category": string }] } for date ${data.date} around my open todos and daily routine.`,
        context: { todos: data.todos, schedule: data.schedule, habits: data.habits },
      });
      const cleaned = res.text.replace(/```json|```/g, '').trim();
      try {
        const parsed = JSON.parse(cleaned);
        setAiPlan({
          engine: res.engine,
          summary: parsed.summary || res.text,
          blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
        });
      } catch {
        setAiPlan({ engine: res.engine, summary: res.text, blocks: [] });
      }
      playSuccessChime();
    } finally {
      setAiBusy(false);
    }
  };

  const handleApplyAiBlocks = async () => {
    if (!aiPlan?.blocks.length) return;
    await api.addScheduleBatch(data.date, aiPlan.blocks as unknown as Array<Record<string, unknown>>);
    playSuccessChime();
    setAiPlan(null);
    await onRefresh();
  };

  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitName.trim()) return;
    await api.addHabit({
      name: habitName.trim(),
      tag: habitTag,
      color: habitColor,
      target_per_week: 7,
    });
    setHabitName('');
    await onRefresh();
  };

  const handleAiThoughtPrompt = async () => {
    const res = await api.aiAssist({
      mode: 'journal_reflect',
      prompt: note.content || 'Give me tonight reflection prompts',
    });
    setThoughtAiPrompt(res.text);
    playSuccessChime();
  };

  const handleDownloadJournalMd = () => {
    const md = [
      `# ${note.title || `Random Thoughts — Day ${data.settings.dayCount} (${data.date})`}`,
      `Date: ${data.date} | Pages Read: ${note.reading_pages}`,
      '',
      '## Random Thoughts & Brain Dump',
      note.content,
      '',
      '## Quick Wins & Gratitude',
      note.gratitude,
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `random-thoughts-${data.date}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredTodos = data.todos.filter((t) => {
    if (todoFilter === 'OPEN') return !t.completed;
    if (todoFilter === 'DONE') return Boolean(t.completed);
    return true;
  });

  const filteredHistory = data.journalHistory.filter((item) => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.date.includes(q) ||
      (item.title || '').toLowerCase().includes(q) ||
      (item.content || '').toLowerCase().includes(q)
    );
  });

  const routineItems: { key: keyof typeof note; label: string }[] = [
    { key: 'early_done', label: 'EARLY RISE' },
    { key: 'deepwork_done', label: 'DEEP WORK' },
    { key: 'meditate_done', label: 'MEDITATE' },
    { key: 'focus_done', label: 'NO DOOMSCROLL' },
    { key: 'reading_done', label: 'READ / LEARN' },
    { key: 'fuel_done', label: 'CLEAN FUEL' },
    { key: 'plan_done', label: 'PLAN TOMORROW' },
    { key: 'workout_done', label: 'WORKOUT' },
  ];

  const dayTimer = getCountdownLabel(data.settings.morningTime, data.settings.eveningTime);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5">
          <RetroCard
            accentColor="#F56438"
            headerLeft={
              <>
                <CheckSquare className="w-4 h-4 text-[#F56438]" />
                <h2 className="font-bold text-base">TO-DO LEDGER</h2>
              </>
            }
            headerRight={
              <div className="flex gap-1">
                {(['ALL', 'OPEN', 'DONE'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTodoFilter(f)}
                    className={`font-mono-retro text-[10px] font-bold px-2 py-1 border-2 border-[#090A0F] cursor-pointer ${
                      todoFilter === f ? 'bg-[#FCAB20] text-[#090A0F]' : 'bg-[#14151B] text-[#A3A09A]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            }
          >
            <form onSubmit={handleAddTodo} className="space-y-2.5 mb-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={todoTitle}
                  onChange={(e) => setTodoTitle(e.target.value)}
                  placeholder="Add task to ledger..."
                  className="retro-input flex-1 px-3 py-2 text-sm"
                />
                <RetroButton type="submit" variant="orange" size="sm">
                  <Plus className="w-4 h-4" /> ADD
                </RetroButton>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={todoPriority}
                  onChange={(e) => setTodoPriority(e.target.value as 'high' | 'med' | 'low')}
                  className="retro-input px-2.5 py-1 text-xs font-mono-retro"
                >
                  <option value="high">PRIORITY: HIGH</option>
                  <option value="med">PRIORITY: MED</option>
                  <option value="low">PRIORITY: LOW</option>
                </select>
                <select
                  value={todoCat}
                  onChange={(e) => setTodoCat(e.target.value)}
                  className="retro-input px-2.5 py-1 text-xs font-mono-retro"
                >
                  <option value="PLAN">TAG: PLAN</option>
                  <option value="STUDY">TAG: STUDY</option>
                  <option value="FITNESS">TAG: FITNESS</option>
                  <option value="SPIRIT">TAG: SPIRIT</option>
                  <option value="WORK">TAG: WORK</option>
                </select>
              </div>
            </form>

            {filteredTodos.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <EmptyLedgerSvg className="w-16 h-16 mb-2" />
                <MicroLabel>NO TASKS IN THIS VIEW</MicroLabel>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {filteredTodos.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center gap-2 border-2 border-[#090A0F] bg-[#14151B] px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={async () => {
                        await api.updateTodo(t.id, { completed: !t.completed });
                        if (!t.completed) playSuccessChime();
                        await onRefresh();
                      }}
                      className="shrink-0 cursor-pointer"
                      aria-label={`Toggle ${t.title}`}
                    >
                      {t.completed ? (
                        <CheckSquare className="w-4 h-4 text-[#59AC99]" />
                      ) : (
                        <Square className="w-4 h-4 text-[#F56438]" />
                      )}
                    </button>
                    <span
                      className={`text-sm truncate ${
                        t.completed ? 'line-through text-[#A3A09A]' : 'text-[#F4EFE6]'
                      }`}
                    >
                      {t.title}
                    </span>
                    <span className="dotted-leader" />
                    <button
                      type="button"
                      onClick={() => handleSendTodoToSchedule(t.title, t.category)}
                      title="Time-block onto today's schedule"
                      className="font-mono-retro text-[10px] font-bold px-1.5 py-0.5 bg-[#1B1F2B] hover:bg-[#FCAB20] hover:text-[#090A0F] border border-[#090A0F] cursor-pointer shrink-0 flex items-center gap-0.5"
                    >
                      SCHED <ArrowRight className="w-2.5 h-2.5" />
                    </button>
                    <span
                      className="font-mono-retro text-[10px] font-bold px-1.5 py-0.5 border border-[#090A0F] shrink-0"
                      style={{
                        backgroundColor:
                          t.priority === 'high' ? '#E7363C' : t.priority === 'med' ? '#FCAB20' : '#59AC99',
                        color: t.priority === 'high' ? '#F4EFE6' : '#090A0F',
                      }}
                    >
                      {t.priority.toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        await api.deleteTodo(t.id);
                        await onRefresh();
                      }}
                      className="text-[#A3A09A] hover:text-[#E7363C] cursor-pointer shrink-0"
                      aria-label="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </RetroCard>
        </div>

        <div className="xl:col-span-7">
          <RetroCard
            featured
            headerLeft={
              <>
                <Calendar className="w-4 h-4 text-[#59AC99]" />
                <h2 className="font-bold text-base">DAILY SCHEDULE &amp; GOOGLE CALENDAR</h2>
              </>
            }
            headerRight={
              <div className="flex flex-wrap gap-2">
                <RetroButton size="sm" variant="teal" onClick={() => setShowGcalPanel((v) => !v)}>
                  <Link2 className="w-3.5 h-3.5" /> GOOGLE CAL SYNC
                </RetroButton>
                <RetroButton size="sm" variant="yellow" onClick={handleAiPlanDay} disabled={aiBusy}>
                  <Sparkles className="w-3.5 h-3.5" /> {aiBusy ? 'PLANNING...' : 'AI PLAN DAY'}
                </RetroButton>
                <a
                  href={`/api/calendar/export-ics?date=${data.date}`}
                  className="retro-btn inline-flex items-center gap-1.5 bg-[#1B1F2B] px-2.5 py-1.5 text-xs font-bold text-[#F4EFE6]"
                >
                  <Download className="w-3.5 h-3.5 text-[#FCAB20]" /> .ICS
                </a>
              </div>
            }
          >
            {showGcalPanel && (
              <div className="mb-4 border-2 border-[#090A0F] bg-[#14151B] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-sm text-[#59AC99]">GOOGLE CALENDAR BRIDGE</span>
                    <MicroLabel className="block">
                      {data.settings.lastCalendarSync
                        ? `LAST SYNC: ${new Date(data.settings.lastCalendarSync).toLocaleTimeString()}`
                        : 'SYNC VIA SECRET ICAL URL, .ICS FILE, OR GOOGLE OAUTH'}
                    </MicroLabel>
                  </div>
                  <RetroButton size="sm" variant="blue" onClick={handleGoogleOAuthSync} disabled={syncing}>
                    <RefreshCw className="w-3.5 h-3.5" /> OAUTH CONNECT
                  </RetroButton>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={icalUrl}
                    onChange={(e) => setIcalUrl(e.target.value)}
                    placeholder="Paste Google Calendar Secret iCal URL (https://calendar.google.com/.../basic.ics)"
                    className="retro-input flex-1 px-3 py-2 text-xs font-mono-retro"
                  />
                  <RetroButton size="sm" variant="teal" onClick={handleSyncIcal} disabled={syncing}>
                    <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                    SYNC ICAL
                  </RetroButton>
                </div>

                <details className="text-xs text-[#A3A09A]">
                  <summary className="cursor-pointer font-mono-retro text-[#FCAB20]">
                    OR PASTE RAW .ICS TEXT / CONFIGURE OAUTH CLIENT ID
                  </summary>
                  <div className="mt-2 space-y-2">
                    <textarea
                      rows={3}
                      value={icsPaste}
                      onChange={(e) => setIcsPaste(e.target.value)}
                      placeholder="BEGIN:VCALENDAR..."
                      className="retro-input w-full p-2 text-xs font-mono-retro"
                    />
                    <div className="flex gap-2">
                      <RetroButton size="sm" variant="surface" onClick={handleSyncIcal}>
                        IMPORT PASTED .ICS
                      </RetroButton>
                      <RetroButton size="sm" variant="surface" onClick={onOpenApiHub}>
                        OPEN API HUB FOR OAUTH ID
                      </RetroButton>
                    </div>
                  </div>
                </details>

                {syncStatus && (
                  <div className="border-2 border-[#090A0F] bg-[#1B1F2B] px-3 py-2 font-mono-retro text-xs text-[#FCAB20]">
                    {syncStatus}
                  </div>
                )}
              </div>
            )}

            {aiPlan && (
              <div className="mb-4 border-2 border-[#090A0F] bg-[#14151B] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <MicroLabel className="text-[#FCAB20]">AI TACTICAL PLAN ({aiPlan.engine})</MicroLabel>
                  <div className="flex gap-2">
                    {aiPlan.blocks.length > 0 && (
                      <RetroButton size="sm" variant="teal" onClick={handleApplyAiBlocks}>
                        <Plus className="w-3.5 h-3.5" /> APPLY {aiPlan.blocks.length} BLOCKS
                      </RetroButton>
                    )}
                    <button
                      type="button"
                      onClick={() => setAiPlan(null)}
                      className="font-mono-retro text-[10px] text-[#A3A09A] hover:text-[#F4EFE6] cursor-pointer"
                    >
                      [DISMISS]
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#F4EFE6]">{aiPlan.summary}</p>
                {aiPlan.blocks.length > 0 && (
                  <div className="space-y-1">
                    {aiPlan.blocks.map((b, i) => (
                      <div key={i} className="flex items-center gap-2 font-mono-retro text-xs text-[#A3A09A]">
                        <span className="text-[#FCAB20]">{b.start_time}–{b.end_time}</span>
                        <span className="text-[#F4EFE6] truncate">{b.title}</span>
                        <span className="dotted-leader" />
                        <span>{b.category}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleAddSchedule} className="grid grid-cols-2 sm:grid-cols-12 gap-2 mb-4">
              <input
                type="time"
                value={schedStart}
                onChange={(e) => setSchedStart(e.target.value)}
                className="retro-input sm:col-span-2 px-2 py-2 text-xs font-mono-retro"
              />
              <input
                type="time"
                value={schedEnd}
                onChange={(e) => setSchedEnd(e.target.value)}
                className="retro-input sm:col-span-2 px-2 py-2 text-xs font-mono-retro"
              />
              <input
                type="text"
                value={schedTitle}
                onChange={(e) => setSchedTitle(e.target.value)}
                placeholder="Time block title..."
                className="retro-input col-span-2 sm:col-span-4 px-3 py-2 text-sm"
              />
              <select
                value={schedCat}
                onChange={(e) => setSchedCat(e.target.value)}
                className="retro-input sm:col-span-2 px-2 py-2 text-xs font-mono-retro"
              >
                <option value="FOCUS">FOCUS</option>
                <option value="STUDY">STUDY</option>
                <option value="FITNESS">FITNESS</option>
                <option value="NOTES">NOTES</option>
                <option value="MEETING">MEETING</option>
              </select>
              <RetroButton type="submit" variant="orange" size="sm" className="sm:col-span-2">
                <Plus className="w-4 h-4" /> BLOCK
              </RetroButton>
            </form>

            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {data.schedule.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 border-2 border-[#090A0F] bg-[#14151B] px-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={async () => {
                      await api.updateSchedule(b.id, { completed: !b.completed });
                      if (!b.completed) playSuccessChime();
                      await onRefresh();
                    }}
                    className="cursor-pointer shrink-0"
                  >
                    {b.completed ? (
                      <CheckSquare className="w-4 h-4 text-[#59AC99]" />
                    ) : (
                      <Square className="w-4 h-4 text-[#FCAB20]" />
                    )}
                  </button>
                  <span className="font-mono-retro text-xs font-bold text-[#FCAB20] shrink-0">
                    {b.start_time}–{b.end_time}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm font-medium truncate ${b.completed ? 'line-through text-[#A3A09A]' : ''}`}>
                      {b.title}
                    </div>
                    {b.notes && <div className="text-xs text-[#A3A09A] truncate">{b.notes}</div>}
                  </div>
                  {b.source === 'google_calendar' ? (
                    <RubberStamp label="GCAL SYNCED" color="#59AC99" tilt="-2deg" />
                  ) : (
                    <span className="font-mono-retro text-[10px] px-2 py-0.5 bg-[#3E446E] border border-[#090A0F] shrink-0">
                      {b.category}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={async (e) => {
                      e.stopPropagation();
                      await api.deleteSchedule(b.id);
                      await onRefresh();
                    }}
                    className="text-[#A3A09A] hover:text-[#E7363C] cursor-pointer shrink-0"
                    aria-label="Delete block"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {data.schedule.length === 0 && (
                <div className="py-8 text-center font-mono-retro text-xs text-[#A3A09A]">
                  NO BLOCKS SCHEDULED FOR {data.date}. ADD ONE OR CLICK AI PLAN DAY.
                </div>
              )}
            </div>
          </RetroCard>
        </div>
      </div>

      {/* HABIT TRACKER */}
      <RetroCard
        accentColor="#59AC99"
        headerLeft={
          <>
            <Flame className="w-4 h-4 text-[#FCAB20]" />
            <h2 className="font-bold text-base">ANALOG HABIT PUNCH-CARD TRACKER</h2>
          </>
        }
        headerRight={
          <div className="flex items-center gap-2">
            <MicroLabel>DAILY ENERGY:</MicroLabel>
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={async () => {
                  await api.saveMetrics(data.date, { energy: lvl });
                  await onRefresh();
                }}
                className={`w-6 h-6 font-mono-retro text-xs font-bold border-2 border-[#090A0F] cursor-pointer ${
                  data.fitness.metrics.energy >= lvl
                    ? 'bg-[#FCAB20] text-[#090A0F]'
                    : 'bg-[#14151B] text-[#A3A09A]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        }
      >
        <form onSubmit={handleAddHabit} className="flex flex-wrap gap-2 mb-4">
          <input
            type="text"
            value={habitName}
            onChange={(e) => setHabitName(e.target.value)}
            placeholder="New daily habit (e.g., Cold shower, 20m reading)..."
            className="retro-input flex-1 min-w-[200px] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={habitTag}
            onChange={(e) => setHabitTag(e.target.value)}
            placeholder="TAG"
            className="retro-input w-28 px-2.5 py-2 text-xs font-mono-retro uppercase"
          />
          <select
            value={habitColor}
            onChange={(e) => setHabitColor(e.target.value)}
            className="retro-input px-2.5 py-2 text-xs font-mono-retro"
          >
            <option value="#59AC99">TEAL</option>
            <option value="#F56438">ORANGE</option>
            <option value="#FCAB20">YELLOW</option>
            <option value="#E7363C">RED</option>
            <option value="#3E446E">BLUE</option>
          </select>
          <RetroButton type="submit" variant="teal" size="sm">
            <Plus className="w-4 h-4" /> ADD HABIT
          </RetroButton>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.habits.map((h) => (
            <div
              key={h.id}
              className="flex flex-wrap items-center justify-between gap-3 border-2 border-[#090A0F] bg-[#14151B] p-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={async () => {
                    await api.toggleHabit(h.id, data.date);
                    if (!h.completedToday) playSuccessChime();
                    await onRefresh();
                  }}
                  className="retro-btn w-8 h-8 flex items-center justify-center shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: h.completedToday ? h.color : '#1B1F2B',
                    color: h.completedToday ? '#090A0F' : '#F4EFE6',
                  }}
                  aria-label={`Toggle habit ${h.name}`}
                >
                  {h.completedToday ? '✓' : ''}
                </button>
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate">{h.name}</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-mono-retro text-[10px] text-[#A3A09A]">{h.tag}</span>
                    <RubberStamp label={`STREAK x${h.streak}`} color={h.color} tilt="-2deg" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex gap-1" title="Last 7 days">
                  {h.weekHistory.map((d) => (
                    <div
                      key={d.date}
                      title={d.date}
                      className="w-4 h-5 border-2 border-[#090A0F]"
                      style={{ backgroundColor: d.done ? h.color : '#1B1F2B' }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    await api.deleteHabit(h.id);
                    await onRefresh();
                  }}
                  className="text-[#A3A09A] hover:text-[#E7363C] cursor-pointer ml-1"
                  aria-label="Delete habit"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
          {data.habits.length === 0 && (
            <div className="col-span-full py-6 text-center font-mono-retro text-xs text-[#A3A09A]">
              NO HABITS TRACKED YET. ADD YOUR FIRST DAILY HABIT ABOVE.
            </div>
          )}
        </div>
      </RetroCard>

      {/* RANDOM THOUGHTS NOTEPAD */}
      <RetroCard
        featured
        headerLeft={
          <>
            <Moon className="w-4 h-4 text-[#FCAB20]" />
            <h2 className="font-bold text-base">RANDOM THOUGHTS NOTEPAD // AUTO-SAVE EVERYTHING</h2>
          </>
        }
        headerRight={
          <div className="flex flex-wrap items-center gap-2">
            <RubberStamp
              label={
                saveState === 'SAVED'
                  ? 'ALL SAVED'
                  : saveState === 'SAVING'
                  ? 'SAVING...'
                  : 'SYNCING...'
              }
              color={saveState === 'SAVED' ? '#59AC99' : '#FCAB20'}
            />
            <RetroButton size="sm" variant="surface" onClick={() => setShowHistory((v) => !v)}>
              <History className="w-3.5 h-3.5" /> ARCHIVE ({data.journalHistory.length})
            </RetroButton>
            <RetroButton size="sm" variant="surface" onClick={handleDownloadJournalMd}>
              <Download className="w-3.5 h-3.5" /> .MD
            </RetroButton>
            <RetroButton size="sm" variant="yellow" onClick={handleAiThoughtPrompt}>
              <Sparkles className="w-3.5 h-3.5" /> IDEA PROMPT
            </RetroButton>
            <RetroButton size="sm" variant="teal" onClick={() => persistJournalNote(note)}>
              <Save className="w-3.5 h-3.5" /> SAVE NOW
            </RetroButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between gap-3 border-2 border-[#090A0F] bg-[#14151B] p-3">
              <div className="flex items-center gap-3">
                <MemoPadSvg className="w-12 h-12 shrink-0" />
                <div>
                  <MicroLabel>MEMO ARCHIVE</MicroLabel>
                  <div className="font-bold text-lg text-[#FCAB20]">DAY #{data.settings.dayCount}</div>
                  <div className="font-mono-retro text-xs text-[#A3A09A]">{data.date}</div>
                </div>
              </div>
              <div className="text-right">
                <MicroLabel className="flex items-center justify-end gap-1">
                  <Clock className="w-3 h-3 text-[#59AC99]" /> {dayTimer.phase}
                </MicroLabel>
                <div className="font-mono-retro text-sm font-bold text-[#59AC99]">
                  {dayTimer.remaining}
                </div>
                <div className="font-mono-retro text-[10px] text-[#A3A09A]">@ {dayTimer.target}</div>
              </div>
            </div>

            <div className="border-2 border-[#090A0F] bg-[#14151B] p-3 space-y-2.5">
              <MicroLabel className="block">DAILY ROUTINE CHECKLIST</MicroLabel>
              <div className="grid grid-cols-2 gap-2">
                {routineItems.map((p) => {
                  const active = Boolean(note[p.key]);
                  return (
                    <button
                      key={String(p.key)}
                      type="button"
                      onClick={() => updateNoteField(p.key, active ? 0 : 1, true)}
                      className={`retro-btn px-2 py-1.5 font-mono-retro text-[11px] font-bold cursor-pointer ${
                        active ? 'bg-[#59AC99] text-[#090A0F]' : 'bg-[#1B1F2B] text-[#A3A09A]'
                      }`}
                    >
                      {active ? '✓ ' : '○ '}
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-2 border-[#090A0F] bg-[#14151B] p-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#FCAB20]" />
                <div>
                  <MicroLabel className="block">PAGES READ</MicroLabel>
                  <span className="font-mono-retro text-lg font-bold text-[#F4EFE6]">
                    {note.reading_pages} PAGES
                  </span>
                </div>
              </div>
              <div className="flex gap-1.5">
                <RetroButton
                  size="sm"
                  variant="surface"
                  onClick={() => updateNoteField('reading_pages', Math.max(0, note.reading_pages - 1), true)}
                >
                  -1
                </RetroButton>
                <RetroButton
                  size="sm"
                  variant="yellow"
                  onClick={() => updateNoteField('reading_pages', note.reading_pages + 2, true)}
                >
                  +2
                </RetroButton>
                <RetroButton
                  size="sm"
                  variant="orange"
                  onClick={() => updateNoteField('reading_pages', note.reading_pages + 5, true)}
                >
                  +5
                </RetroButton>
              </div>
            </div>

            {thoughtAiPrompt && (
              <div className="border-2 border-[#090A0F] bg-[#14151B] p-3">
                <MicroLabel className="text-[#FCAB20] block mb-1">THINKING PROMPT</MicroLabel>
                <pre className="whitespace-pre-wrap font-mono-retro text-xs text-[#F4EFE6]">
                  {thoughtAiPrompt}
                </pre>
              </div>
            )}
          </div>

          <div className="lg:col-span-8 space-y-3">
            <div>
              <MicroLabel className="block mb-1">THOUGHT HEADLINE</MicroLabel>
              <input
                type="text"
                value={note.title}
                onChange={(e) => updateNoteField('title', e.target.value)}
                placeholder={`Day #${data.settings.dayCount} — Random Thought, Idea, or Focus...`}
                className="retro-input w-full px-3.5 py-2.5 text-base font-bold"
              />
            </div>

            <div>
              <MicroLabel className="block mb-1">
                RANDOM THOUGHTS, BRAIN DUMP &amp; IDEAS (AUTO-SAVED TO SQLITE)
              </MicroLabel>
              <textarea
                rows={7}
                value={note.content}
                onChange={(e) => updateNoteField('content', e.target.value)}
                placeholder="Write anything — random thoughts, shower ideas, project notes, links, reminders for tomorrow..."
                className="retro-input w-full p-3.5 text-sm leading-relaxed"
              />
            </div>

            <div>
              <MicroLabel className="block mb-1">QUICK WINS &amp; GRATITUDE</MicroLabel>
              <textarea
                rows={3}
                value={note.gratitude}
                onChange={(e) => updateNoteField('gratitude', e.target.value)}
                placeholder="1. Win / thought today...&#10;2. ...&#10;3. ..."
                className="retro-input w-full p-3 text-sm font-mono-retro"
              />
            </div>
          </div>
        </div>

        {showHistory && (
          <div className="mt-5 border-t-2 border-[#2D324D] pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <MicroLabel>SAVED RANDOM THOUGHTS ARCHIVE</MicroLabel>
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search past notes..."
                className="retro-input px-3 py-1 text-xs font-mono-retro w-60"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredHistory.map((item) => (
                <div
                  key={item.date}
                  className="border-2 border-[#090A0F] bg-[#14151B] p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-retro text-xs font-bold text-[#FCAB20]">{item.date}</span>
                    <span className="font-mono-retro text-[10px] text-[#59AC99]">
                      {item.reading_pages} PAGES READ
                    </span>
                  </div>
                  <div className="font-bold text-sm">{item.title || 'Untitled Note'}</div>
                  <p className="text-xs text-[#A3A09A] line-clamp-2">{item.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </RetroCard>
    </div>
  );
}
