import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  CheckSquare,
  Square,
  Sparkles,
  Calendar,
  Flame,
  BookOpen,
  Dumbbell,
  Droplets,
  Moon,
  Clock,
  BarChart3,
} from 'lucide-react';
import type { BootstrapPayload, PageTab } from '../types';
import { api } from '../api';
import {
  RetroCard,
  RetroButton,
  MicroLabel,
  RubberStamp,
  SegmentedRetroMeter,
  RetroTvSvg,
  MemoPadSvg,
  StudyCassetteSvg,
  BarbellGaugeSvg,
  AnalogVuGauge,
  RetroBarChart,
} from '../components/RetroPrimitives';
import { playSuccessChime } from '../utils/sound';

interface OverviewPageProps {
  data: BootstrapPayload;
  onNavigate: (tab: PageTab) => void;
  onRefresh: () => Promise<void>;
}

export function OverviewPage({ data, onNavigate, onRefresh }: OverviewPageProps) {
  const [clock, setClock] = useState(() => new Date());
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResult, setAiResult] = useState<{ engine: string; text: string } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const openTodos = data.todos.filter((t) => !t.completed);
  const doneTodos = data.todos.filter((t) => t.completed);
  const habitsDone = data.habits.filter((h) => h.completedToday).length;

  const studyMinutesToday = data.studySessionsToday.reduce((s, x) => s + x.duration_minutes, 0);
  const totalStudyHours =
    Math.round((data.subjects.reduce((s, x) => s + x.logged_minutes, 0) / 60) * 10) / 10;

  const caloriesIn = data.fitness.meals.reduce((s, m) => s + m.calories, 0);
  const proteinIn = Math.round(data.fitness.meals.reduce((s, m) => s + m.protein_g, 0));
  const cardioBurned = data.fitness.cardio.reduce((s, c) => s + c.calories_burned, 0);
  const cardioMins = data.fitness.cardio.reduce((s, c) => s + c.duration_minutes, 0);
  const exercisesDone = data.fitness.exercises.filter((e) => e.completed).length;

  const routineDone = [
    data.journalNote.deepwork_done,
    data.journalNote.meditate_done,
    data.journalNote.focus_done,
    data.journalNote.reading_done,
    data.journalNote.plan_done,
  ].filter(Boolean).length;

  const hasAnyActivity =
    data.todos.length > 0 ||
    data.habits.length > 0 ||
    studyMinutesToday > 0 ||
    caloriesIn > 0 ||
    data.fitness.metrics.water_ml > 0 ||
    routineDone > 0;

  const todoRatio = data.todos.length > 0 ? doneTodos.length / data.todos.length : 0;
  const habitRatio = data.habits.length > 0 ? habitsDone / data.habits.length : 0;
  const studyRatio = Math.min(1, studyMinutesToday / Math.max(1, data.settings.studyDailyGoalMin));
  const fitnessRatio =
    (data.fitness.exercises.length > 0 ? exercisesDone / data.fitness.exercises.length : 0) * 0.5 +
    Math.min(1, data.fitness.metrics.water_ml / Math.max(1, data.settings.waterTargetMl)) * 0.5;
  const routineRatio = routineDone / 5;
  const lifeScore = hasAnyActivity
    ? Math.round(
        (todoRatio * 0.25 + habitRatio * 0.2 + studyRatio * 0.2 + fitnessRatio * 0.2 + routineRatio * 0.15) * 100
      )
    : 0;

  const handleToggleTodo = async (id: string, current: number) => {
    await api.updateTodo(id, { completed: !current });
    if (!current) playSuccessChime();
    await onRefresh();
  };

  const handleQuickWater = async (delta: number) => {
    const next = Math.max(0, data.fitness.metrics.water_ml + delta);
    await api.saveMetrics(data.date, { water_ml: next });
    playSuccessChime();
    await onRefresh();
  };

  const handleQuickStudy25 = async () => {
    const firstSubject = data.subjects[0];
    if (!firstSubject) {
      onNavigate('study');
      return;
    }
    await api.logStudySession({
      subject_id: firstSubject.id,
      date: data.date,
      duration_minutes: 25,
      notes: 'Quick 25m sprint from Dashboard',
    });
    playSuccessChime();
    await onRefresh();
  };

  const runAiBrief = async (customPrompt?: string) => {
    setAiLoading(true);
    try {
      const prompt =
        customPrompt ||
        aiPrompt.trim() ||
        'Give me a sharp tactical summary of my day across planner, study, notes, and fitness.';
      const res = await api.aiAssist({
        mode: customPrompt?.toLowerCase().includes('plan') ? 'daily_plan' : 'chat',
        prompt,
        context: {
          todos: data.todos.slice(0, 8),
          schedule: data.schedule,
          habits: data.habits.map((h) => ({ name: h.name, done: h.completedToday, streak: h.streak })),
          studyMinutesToday,
          caloriesIn,
          calorieTarget: data.settings.calorieTarget,
        },
      });
      setAiResult(res);
      playSuccessChime();
    } catch (err) {
      setAiResult({
        engine: 'ERROR',
        text: err instanceof Error ? err.message : 'AI request failed',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const timeString = clock.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const studyChartData = data.trends.map((t) => ({
    label: t.label,
    value: t.studyMinutes,
    highlight: t.date === data.date,
  }));

  const habitChartData = data.trends.map((t) => ({
    label: t.label,
    value: t.habitsTotal > 0 ? Math.round((t.habitsDone / t.habitsTotal) * 100) : 0,
    highlight: t.date === data.date,
  }));

  return (
    <div className="space-y-6">
      <RetroCard featured>
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div className="retro-box-sm bg-[#14151B] p-2.5 shrink-0">
              <RetroTvSvg className="w-14 h-14" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5 mb-1">
                <MicroLabel>LIFE OS // ANALOG DECK V2.0</MicroLabel>
                <RubberStamp label={`DAY #${data.settings.dayCount}`} color="#FCAB20" />
                <RubberStamp
                  label={data.settings.hasGeminiKey || data.settings.hasOpenaiKey ? 'AI LIVE' : 'AI LOCAL'}
                  color="#59AC99"
                  tilt="2deg"
                />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4EFE6]">
                WELCOME BACK, {data.settings.userName}
              </h1>
              <p className="text-sm text-[#A3A09A] mt-0.5">
                Press <span className="font-mono-retro text-[#FCAB20] px-1 border border-[#2D324D]">CTRL+K</span> for instant commands. All tasks, notes, study &amp; calories persist in SQLite.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <AnalogVuGauge score={lifeScore} label="DAILY SCORE" />
            <div className="retro-box-sm bg-[#14151B] px-4 py-2.5 text-right">
              <MicroLabel className="block">LOCAL CHRONOMETER</MicroLabel>
              <div className="font-mono-retro text-xl font-bold text-[#FCAB20] tracking-wider">
                {timeString}
              </div>
              <div className="font-mono-retro text-[10px] text-[#59AC99] mt-0.5">
                WIND-DOWN @ {data.settings.eveningTime}
              </div>
            </div>
            <RetroButton variant="orange" onClick={() => runAiBrief('Plan my optimal remaining day')}>
              <Sparkles className="w-4 h-4" />
              AI BRIEF
            </RetroButton>
          </div>
        </div>
      </RetroCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* WIDGET 1: DAILY PLANNER */}
        <RetroCard
          accentColor="#F56438"
          headerLeft={
            <>
              <Calendar className="w-4 h-4 text-[#F56438]" />
              <h2 className="font-bold text-base tracking-tight">DAILY PLANNER WIDGET</h2>
            </>
          }
          headerRight={
            <RetroButton size="sm" variant="surface" onClick={() => onNavigate('planner')}>
              OPEN PLANNER <ArrowRight className="w-3.5 h-3.5" />
            </RetroButton>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="border-2 border-[#090A0F] bg-[#14151B] p-2.5">
                <MicroLabel>TASKS DONE</MicroLabel>
                <div className="font-mono-retro text-lg font-bold text-[#59AC99]">
                  {doneTodos.length}/{data.todos.length}
                </div>
              </div>
              <div className="border-2 border-[#090A0F] bg-[#14151B] p-2.5">
                <MicroLabel>HABITS</MicroLabel>
                <div className="font-mono-retro text-lg font-bold text-[#FCAB20]">
                  {habitsDone}/{data.habits.length}
                </div>
              </div>
              <div className="border-2 border-[#090A0F] bg-[#14151B] p-2.5">
                <MicroLabel>BLOCKS</MicroLabel>
                <div className="font-mono-retro text-lg font-bold text-[#F56438]">
                  {data.schedule.length}
                </div>
              </div>
            </div>

            <div>
              <MicroLabel className="block mb-2">PRIORITY TO-DO LEDGER</MicroLabel>
              <div className="space-y-2">
                {data.todos.slice(0, 4).map((todo) => (
                  <button
                    key={todo.id}
                    type="button"
                    onClick={() => handleToggleTodo(todo.id, todo.completed)}
                    className="w-full flex items-center text-left text-sm group cursor-pointer hover:text-[#FCAB20]"
                  >
                    {todo.completed ? (
                      <CheckSquare className="w-4 h-4 text-[#59AC99] shrink-0 mr-2" />
                    ) : (
                      <Square className="w-4 h-4 text-[#F56438] shrink-0 mr-2" />
                    )}
                    <span className={todo.completed ? 'line-through text-[#A3A09A] truncate' : 'truncate'}>
                      {todo.title}
                    </span>
                    <span className="dotted-leader" />
                    <span
                      className="font-mono-retro text-[10px] font-bold px-1.5 py-0.5 border border-[#090A0F] shrink-0"
                      style={{
                        backgroundColor:
                          todo.priority === 'high'
                            ? '#E7363C'
                            : todo.priority === 'med'
                            ? '#FCAB20'
                            : '#3E446E',
                        color: todo.priority === 'med' ? '#090A0F' : '#F4EFE6',
                      }}
                    >
                      {todo.priority.toUpperCase()}
                    </span>
                  </button>
                ))}
                {data.todos.length === 0 ? (
                  <div className="text-xs font-mono-retro text-[#A3A09A]">NO TASKS LOGGED YET.</div>
                ) : (
                  openTodos.length === 0 && (
                    <div className="text-xs font-mono-retro text-[#59AC99]">
                      ALL TASKS CLEARED — RUBBER STAMP VERIFIED!
                    </div>
                  )
                )}
              </div>
            </div>

            <div className="border-t-2 border-[#2D324D] pt-3">
              <MicroLabel className="block mb-2">UPCOMING SCHEDULE / GOOGLE CALENDAR</MicroLabel>
              <div className="space-y-1.5">
                {data.schedule.slice(0, 3).map((b) => (
                  <div key={b.id} className="flex items-center text-xs font-mono-retro">
                    <span className="text-[#FCAB20] font-bold w-14 shrink-0">{b.start_time}</span>
                    <span className="text-[#F4EFE6] truncate font-sans text-sm">{b.title}</span>
                    <span className="dotted-leader" />
                    <span
                      className="px-1.5 py-0.5 text-[10px] border border-[#090A0F]"
                      style={{
                        backgroundColor: b.source === 'google_calendar' ? '#59AC99' : '#3E446E',
                        color: b.source === 'google_calendar' ? '#090A0F' : '#F4EFE6',
                      }}
                    >
                      {b.source === 'google_calendar' ? 'GCAL' : b.category}
                    </span>
                  </div>
                ))}
                {data.schedule.length === 0 && (
                  <div className="text-xs font-mono-retro text-[#A3A09A]">NO SCHEDULE BLOCKS FOR {data.date}.</div>
                )}
              </div>
            </div>
          </div>
        </RetroCard>

        {/* WIDGET 2: RANDOM THOUGHTS NOTEPAD */}
        <RetroCard
          accentColor="#FCAB20"
          headerLeft={
            <>
              <Moon className="w-4 h-4 text-[#FCAB20]" />
              <h2 className="font-bold text-base tracking-tight">RANDOM THOUGHTS WIDGET</h2>
            </>
          }
          headerRight={
            <RetroButton size="sm" variant="surface" onClick={() => onNavigate('planner')}>
              OPEN NOTEPAD <ArrowRight className="w-3.5 h-3.5" />
            </RetroButton>
          }
        >
          <div className="flex gap-4 items-start">
            <div className="hidden sm:block shrink-0 border-2 border-[#090A0F] bg-[#14151B] p-2">
              <MemoPadSvg className="w-12 h-12" />
            </div>
            <div className="flex-1 min-w-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-sm text-[#FCAB20] truncate">
                  {data.journalNote.title || `Random Thoughts — ${data.date}`}
                </span>
                <RubberStamp
                  label={data.journalNote.updated_at ? 'SAVED' : 'READY'}
                  color="#59AC99"
                />
              </div>

              <p className="text-sm text-[#F4EFE6]/90 line-clamp-3 border-l-4 border-[#FCAB20] pl-3 bg-[#14151B] py-2 pr-2">
                {data.journalNote.content || 'No thoughts captured yet today. Tap Open Notepad to dump ideas, notes, and wins.'}
              </p>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="border-2 border-[#090A0F] bg-[#14151B] px-2.5 py-2">
                  <MicroLabel>DAILY CHECKS</MicroLabel>
                  <div className="font-mono-retro font-bold text-sm text-[#59AC99]">{routineDone}/5</div>
                </div>
                <div className="border-2 border-[#090A0F] bg-[#14151B] px-2.5 py-2">
                  <MicroLabel>WORKOUT</MicroLabel>
                  <div className="font-mono-retro font-bold text-sm text-[#FCAB20]">
                    {data.journalNote.workout_done ? 'DONE' : 'PENDING'}
                  </div>
                </div>
                <div className="border-2 border-[#090A0F] bg-[#14151B] px-2.5 py-2">
                  <MicroLabel>PAGES READ</MicroLabel>
                  <div className="font-mono-retro font-bold text-sm text-[#F56438]">
                    {data.journalNote.reading_pages} PGS
                  </div>
                </div>
              </div>
            </div>
          </div>
        </RetroCard>

        {/* WIDGET 3: STUDY & SKILL */}
        <RetroCard
          accentColor="#3E446E"
          headerLeft={
            <>
              <BookOpen className="w-4 h-4 text-[#59AC99]" />
              <h2 className="font-bold text-base tracking-tight">STUDY &amp; SKILL WIDGET</h2>
            </>
          }
          headerRight={
            <div className="flex items-center gap-2">
              <RetroButton size="sm" variant="teal" onClick={handleQuickStudy25}>
                <Clock className="w-3.5 h-3.5" /> +25M LOG
              </RetroButton>
              <RetroButton size="sm" variant="surface" onClick={() => onNavigate('study')}>
                STUDY LAB <ArrowRight className="w-3.5 h-3.5" />
              </RetroButton>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="hidden sm:block border-2 border-[#090A0F] bg-[#14151B] p-2 shrink-0">
                <StudyCassetteSvg className="w-12 h-12" />
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex justify-between items-baseline">
                  <MicroLabel>TODAY&apos;S FOCUS TARGET</MicroLabel>
                  <span className="font-mono-retro text-xs font-bold text-[#FCAB20]">
                    {studyMinutesToday} / {data.settings.studyDailyGoalMin} MIN
                  </span>
                </div>
                <SegmentedRetroMeter
                  value={studyMinutesToday}
                  max={data.settings.studyDailyGoalMin}
                  color="#59AC99"
                />
                <div className="text-xs text-[#A3A09A] font-mono-retro">
                  TOTAL ARCHIVED: {totalStudyHours} HRS ACROSS {data.subjects.length} TRACKS
                </div>
              </div>
            </div>

            <div className="space-y-2.5 border-t-2 border-[#2D324D] pt-3">
              {data.subjects.slice(0, 3).map((sub) => {
                const hrs = Math.round((sub.logged_minutes / 60) * 10) / 10;
                const doneM = sub.milestones.filter((m) => m.completed).length;
                return (
                  <div key={sub.id} className="space-y-1">
                    <div className="flex items-center text-sm">
                      <span
                        className="inline-block w-2.5 h-2.5 border border-[#090A0F] mr-2 shrink-0"
                        style={{ backgroundColor: sub.color }}
                      />
                      <span className="font-semibold truncate">{sub.name}</span>
                      <span className="dotted-leader" />
                      <span className="font-mono-retro text-xs text-[#A3A09A] shrink-0">
                        {hrs}/{sub.target_hours}h • {doneM}/{sub.milestones.length} TOPICS
                      </span>
                    </div>
                  </div>
                );
              })}
              {data.subjects.length === 0 && (
                <div className="text-xs font-mono-retro text-[#A3A09A]">NO STUDY TRACKS YET.</div>
              )}
            </div>
          </div>
        </RetroCard>

        {/* WIDGET 4: FITNESS & CALORIE */}
        <RetroCard
          accentColor="#59AC99"
          headerLeft={
            <>
              <Dumbbell className="w-4 h-4 text-[#E7363C]" />
              <h2 className="font-bold text-base tracking-tight">FITNESS &amp; CAL WIDGET</h2>
            </>
          }
          headerRight={
            <div className="flex items-center gap-2">
              <RetroButton size="sm" variant="yellow" onClick={() => handleQuickWater(250)}>
                <Droplets className="w-3.5 h-3.5" /> +250ML
              </RetroButton>
              <RetroButton size="sm" variant="surface" onClick={() => onNavigate('fitness')}>
                GYM &amp; KCAL <ArrowRight className="w-3.5 h-3.5" />
              </RetroButton>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="hidden sm:block border-2 border-[#090A0F] bg-[#14151B] p-2 shrink-0">
                <BarbellGaugeSvg className="w-12 h-12" />
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex justify-between items-baseline">
                  <MicroLabel>CALORIE INTAKE</MicroLabel>
                  <span className="font-mono-retro text-xs font-bold text-[#F56438]">
                    {caloriesIn} / {data.settings.calorieTarget} KCAL
                  </span>
                </div>
                <SegmentedRetroMeter
                  value={caloriesIn}
                  max={data.settings.calorieTarget}
                  color={caloriesIn > data.settings.calorieTarget ? '#E7363C' : '#F56438'}
                />
                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono-retro text-[11px] text-[#A3A09A]">
                  <span>PRO: <strong className="text-[#59AC99]">{proteinIn}g</strong>/{data.settings.proteinTarget}g</span>
                  <span>BURNED: <strong className="text-[#FCAB20]">{cardioBurned}</strong> kcal</span>
                  <span>H2O: <strong className="text-[#59AC99]">{data.fitness.metrics.water_ml}</strong> ml</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t-2 border-[#2D324D] pt-3">
              <div className="border-2 border-[#090A0F] bg-[#14151B] p-2.5">
                <MicroLabel>STRENGTH SETS</MicroLabel>
                <div className="font-mono-retro text-base font-bold text-[#F4EFE6]">
                  {exercisesDone}/{data.fitness.exercises.length} MOVES
                </div>
              </div>
              <div className="border-2 border-[#090A0F] bg-[#14151B] p-2.5">
                <MicroLabel>CARDIO ENGINE</MicroLabel>
                <div className="font-mono-retro text-base font-bold text-[#59AC99]">
                  {cardioMins} MIN
                </div>
              </div>
            </div>
          </div>
        </RetroCard>
      </div>

      {/* 7-DAY TELEMETRY CHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RetroCard
          accentColor="#F56438"
          headerLeft={
            <>
              <BarChart3 className="w-4 h-4 text-[#F56438]" />
              <h2 className="font-bold text-base">7-DAY STUDY TELEMETRY (MINUTES)</h2>
            </>
          }
          headerRight={<RubberStamp label="WEEKLY LOG" color="#F56438" />}
        >
          <RetroBarChart data={studyChartData} unit="m" barColor="#F56438" maxOverride={data.settings.studyDailyGoalMin} />
        </RetroCard>

        <RetroCard
          accentColor="#59AC99"
          headerLeft={
            <>
              <BarChart3 className="w-4 h-4 text-[#59AC99]" />
              <h2 className="font-bold text-base">7-DAY HABIT CONSISTENCY (%)</h2>
            </>
          }
          headerRight={<RubberStamp label="PUNCH CARD" color="#59AC99" />}
        >
          <RetroBarChart data={habitChartData} unit="%" barColor="#59AC99" maxOverride={100} />
        </RetroCard>
      </div>

      {/* AI TACTICAL TERMINAL */}
      <RetroCard
        headerLeft={
          <>
            <Flame className="w-4 h-4 text-[#FCAB20]" />
            <h2 className="font-bold text-base tracking-tight">RETRO-77 AI COMMAND TERMINAL</h2>
          </>
        }
        headerRight={
          aiResult ? <RubberStamp label={aiResult.engine.split(' ')[0]} color="#FCAB20" /> : null
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {[
              'Plan my remaining day',
              'Suggest a 30m evening workout',
              'Recommend a focused 50m study sprint',
              'Summarize my habit & calorie pacing',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setAiPrompt(chip);
                  void runAiBrief(chip);
                }}
                className="retro-btn bg-[#14151B] hover:border-[#FCAB20] px-2.5 py-1 font-mono-retro text-[11px] text-[#A3A09A] hover:text-[#FCAB20] cursor-pointer"
              >
                &gt; {chip}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runAiBrief()}
              placeholder="Ask RETRO-77 anything: e.g. 'Optimize my evening workout & study split'..."
              className="retro-input flex-1 px-3.5 py-2.5 text-sm"
            />
            <RetroButton variant="yellow" onClick={() => runAiBrief()} disabled={aiLoading}>
              <Sparkles className="w-4 h-4" />
              {aiLoading ? 'COMPUTING...' : 'TRANSMIT'}
            </RetroButton>
          </div>
          {aiResult && (
            <div className="border-2 border-[#090A0F] bg-[#14151B] p-4 space-y-2">
              <MicroLabel className="text-[#59AC99]">RESPONSE SOURCE: {aiResult.engine}</MicroLabel>
              <pre className="whitespace-pre-wrap font-mono-retro text-xs sm:text-sm text-[#F4EFE6] leading-relaxed">
                {aiResult.text}
              </pre>
            </div>
          )}
        </div>
      </RetroCard>
    </div>
  );
}
