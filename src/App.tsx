import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutGrid,
  CalendarDays,
  BookOpen,
  Dumbbell,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Terminal,
  Volume2,
  VolumeX,
  RotateCcw,
  Lock,
} from 'lucide-react';
import type { BootstrapPayload, PageTab } from './types';
import { api } from './api';
import { RetroStripe, RetroButton, MicroLabel, RetroTvSvg } from './components/RetroPrimitives';
import { OverviewPage } from './pages/OverviewPage';
import { DailyPlannerPage } from './pages/DailyPlannerPage';
import { StudyPage } from './pages/StudyPage';
import { FitnessPage } from './pages/FitnessPage';
import { ApiHubModal } from './components/ApiHubModal';
import { CommandPalette } from './components/CommandPalette';
import { ResetModal } from './components/ResetModal';
import { LockScreen } from './components/LockScreen';
import { playClick, setSfxEnabled, isSfxEnabled } from './utils/sound';

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDays(dateStr: string, delta: number) {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function readInitialTab(): PageTab {
  const hash = window.location.hash.replace('#', '') as PageTab;
  if (['overview', 'planner', 'study', 'fitness'].includes(hash)) return hash;
  const saved = sessionStorage.getItem('lifeos_tab') as PageTab | null;
  if (saved && ['overview', 'planner', 'study', 'fitness'].includes(saved)) return saved;
  return 'overview';
}

export function App() {
  const [tab, setTabState] = useState<PageTab>(readInitialTab);
  const [selectedDate, setSelectedDate] = useState<string>(
    () => sessionStorage.getItem('lifeos_date') || localToday()
  );
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showApiHub, setShowApiHub] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [authState, setAuthState] = useState<{ checked: boolean; authRequired: boolean; authenticated: boolean }>({
    checked: false,
    authRequired: false,
    authenticated: false,
  });
  const [sfxOn, setSfxOn] = useState(isSfxEnabled);

  const setTab = useCallback((next: PageTab) => {
    setTabState(next);
    sessionStorage.setItem('lifeos_tab', next);
    if (window.location.hash !== `#${next}`) {
      window.history.replaceState(null, '', `#${next}`);
    }
  }, []);

  useEffect(() => {
    sessionStorage.setItem('lifeos_date', selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace('#', '') as PageTab;
      if (['overview', 'planner', 'study', 'fitness'].includes(h)) {
        setTabState(h);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const auth = await api.getAuthStatus();
      setAuthState({ checked: true, authRequired: auth.authRequired, authenticated: auth.authenticated });
      if (auth.authRequired && !auth.authenticated) {
        setLoading(false);
        return;
      }
      const payload = await api.getBootstrap(selectedDate);
      setData(payload);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to Life OS API');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPalette((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    setSfxEnabled(next);
    if (next) playClick(660);
  };

  const navItems: { id: PageTab; code: string; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', code: '01', label: 'OVERVIEW', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'planner', code: '02', label: 'DAILY PLANNER', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'study', code: '03', label: 'STUDY & SKILLS', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'fitness', code: '04', label: 'FITNESS & CAL', icon: <Dumbbell className="w-4 h-4" /> },
  ];

  if (authState.checked && authState.authRequired && !authState.authenticated) {
    return <LockScreen onUnlocked={loadData} />;
  }

  return (
    <div className="min-h-screen bg-[#14151B] text-[#F4EFE6] analog-grid-bg overflow-x-hidden flex flex-col">
      <header className="sticky top-0 z-40 bg-[#1B1F2B] border-b-2 border-[#090A0F] shadow-[0_4px_0_#090A0F]">
        <RetroStripe />
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="border-2 border-[#090A0F] bg-[#14151B] p-1">
                <RetroTvSvg className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-lg sm:text-xl tracking-tight">LIFE OS</span>
                  <span className="font-mono-retro text-[10px] font-bold px-1.5 py-0.5 bg-[#FCAB20] text-[#090A0F] border-2 border-[#090A0F]">
                    RETRO-77
                  </span>
                </div>
                <MicroLabel className="hidden sm:block">ANALOG PERSONAL OPERATING SYSTEM</MicroLabel>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center border-2 border-[#090A0F] bg-[#14151B]">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setSelectedDate((d) => addDays(d, -1));
                  }}
                  className="px-2 py-1.5 hover:bg-[#2D324D] cursor-pointer"
                  aria-label="Previous day"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                  className="bg-transparent px-2 py-1 font-mono-retro text-xs font-bold text-[#FCAB20] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setSelectedDate((d) => addDays(d, 1));
                  }}
                  className="px-2 py-1.5 hover:bg-[#2D324D] cursor-pointer"
                  aria-label="Next day"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {selectedDate !== localToday() && (
                <RetroButton size="sm" variant="surface" onClick={() => setSelectedDate(localToday())}>
                  TODAY
                </RetroButton>
              )}

              <RetroButton
                size="sm"
                variant="surface"
                onClick={toggleSfx}
                title="Toggle analog mechanical SFX"
                aria-label="Toggle analog sound effects"
              >
                {sfxOn ? <Volume2 className="w-3.5 h-3.5 text-[#59AC99]" /> : <VolumeX className="w-3.5 h-3.5 text-[#A3A09A]" />}
                <span className="hidden md:inline font-mono-retro text-[11px]">{sfxOn ? 'SFX' : 'MUTE'}</span>
              </RetroButton>

              <RetroButton size="sm" variant="surface" onClick={() => setShowPalette(true)} title="Ctrl+K">
                <Terminal className="w-3.5 h-3.5 text-[#FCAB20]" />
                <span className="hidden md:inline font-mono-retro text-[11px]">CTRL+K</span>
              </RetroButton>

              <RetroButton size="sm" variant="yellow" onClick={() => setShowApiHub(true)}>
                <Sliders className="w-3.5 h-3.5" />
                API HUB
              </RetroButton>

              <RetroButton size="sm" variant="red" onClick={() => setShowResetModal(true)} title="Reset everything to 0">
                <RotateCcw className="w-3.5 h-3.5" />
                RESET 0
              </RetroButton>

              {authState.authRequired && (
                <RetroButton
                  size="sm"
                  variant="surface"
                  onClick={async () => {
                    await api.logout();
                    setData(null);
                    await loadData();
                  }}
                  title="Lock terminal"
                >
                  <Lock className="w-3.5 h-3.5 text-[#FCAB20]" />
                </RetroButton>
              )}
            </div>
          </div>

          <nav className="grid grid-cols-2 sm:grid-cols-4 gap-2" aria-label="Primary pages">
            {navItems.map((item) => {
              const active = tab === item.id;
              if (authState.checked && authState.authRequired && !authState.authenticated) {
    return <LockScreen onUnlocked={loadData} />;
  }

  return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setTab(item.id);
                  }}
                  className={`retro-btn flex items-center justify-center sm:justify-start gap-2 px-3 py-2 text-xs sm:text-sm font-bold cursor-pointer ${
                    active
                      ? 'bg-[#F56438] text-[#090A0F]'
                      : 'bg-[#14151B] text-[#F4EFE6] hover:bg-[#232838]'
                  }`}
                >
                  <span className="font-mono-retro text-[10px] opacity-80 hidden md:inline">
                    [{item.code}]
                  </span>
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-6">
        {loading && !data ? (
          <div className="retro-box p-10 text-center space-y-3">
            <MicroLabel>BOOTING ANALOG KERNEL...</MicroLabel>
            <div className="font-mono-retro text-lg font-bold text-[#FCAB20]">
              LOADING SQLITE TELEMETRY
            </div>
          </div>
        ) : error && !data ? (
          <div className="retro-box p-6 border-[#E7363C] space-y-3">
            <MicroLabel className="text-[#E7363C]">SYSTEM FAULT</MicroLabel>
            <p className="text-sm">{error}</p>
            <RetroButton variant="orange" onClick={() => void loadData()}>
              RETRY CONNECTION
            </RetroButton>
          </div>
        ) : data ? (
          <>
            {tab === 'overview' && (
              <OverviewPage data={data} onNavigate={setTab} onRefresh={loadData} />
            )}
            {tab === 'planner' && (
              <DailyPlannerPage
                data={data}
                onRefresh={loadData}
                onOpenApiHub={() => setShowApiHub(true)}
              />
            )}
            {tab === 'study' && <StudyPage data={data} onRefresh={loadData} />}
            {tab === 'fitness' && <FitnessPage data={data} onRefresh={loadData} />}
          </>
        ) : null}
      </main>

      <footer className="border-t-2 border-[#090A0F] bg-[#1B1F2B] py-3 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <MicroLabel>LIFE OS // DARK 1970S ANALOG EDITION</MicroLabel>
          <MicroLabel>SQLITE PERSISTENCE ACTIVE • CTRL+K COMMAND PALETTE</MicroLabel>
        </div>
      </footer>

      {showApiHub && data && (
        <ApiHubModal
          settings={data.settings}
          onClose={() => setShowApiHub(false)}
          onSaved={() => void loadData()}
        />
      )}

      <ResetModal
        open={showResetModal}
        onClose={() => setShowResetModal(false)}
        onResetComplete={loadData}
      />

      {data && (
        <CommandPalette
          open={showPalette}
          onClose={() => setShowPalette(false)}
          onNavigate={setTab}
          onOpenApiHub={() => setShowApiHub(true)}
          onQuickWater={async () => {
            await api.saveMetrics(data.date, { water_ml: data.fitness.metrics.water_ml + 250 });
            await loadData();
          }}
          onQuickStudy25={async () => {
            if (data.subjects[0]) {
              await api.logStudySession({
                subject_id: data.subjects[0].id,
                date: data.date,
                duration_minutes: 25,
                notes: 'Logged via Ctrl+K Palette',
              });
              await loadData();
            }
          }}
          onQuickTodo={async (title) => {
            await api.addTodo({ title, priority: 'med', category: 'PLAN', due_date: data.date });
            await loadData();
          }}
        />
      )}
    </div>
  );
}

export default App;
