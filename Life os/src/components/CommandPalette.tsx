import React, { useState, useEffect } from 'react';
import {
  Terminal,
  X,
  LayoutGrid,
  CalendarDays,
  BookOpen,
  Dumbbell,
  Droplets,
  Plus,
  Clock,
  Sliders,
} from 'lucide-react';
import type { PageTab } from '../types';
import { MicroLabel, RetroStripe } from './RetroPrimitives';
import { playClick, playSuccessChime } from '../utils/sound';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: PageTab) => void;
  onQuickWater: () => Promise<void>;
  onQuickStudy25: () => Promise<void>;
  onQuickTodo: (title: string) => Promise<void>;
  onOpenApiHub: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onQuickWater,
  onQuickStudy25,
  onQuickTodo,
  onOpenApiHub,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  if (!open) return null;

  const actions = [
    {
      id: 'nav-overview',
      label: 'Jump to 01 // Overview Dashboard',
      tag: 'PAGE',
      icon: <LayoutGrid className="w-4 h-4 text-[#F56438]" />,
      run: () => {
        onNavigate('overview');
        onClose();
      },
    },
    {
      id: 'nav-planner',
      label: 'Jump to 02 // Daily Planner & Random Thoughts Notepad',
      tag: 'PAGE',
      icon: <CalendarDays className="w-4 h-4 text-[#FCAB20]" />,
      run: () => {
        onNavigate('planner');
        onClose();
      },
    },
    {
      id: 'nav-study',
      label: 'Jump to 03 // Study & Skills Lab',
      tag: 'PAGE',
      icon: <BookOpen className="w-4 h-4 text-[#59AC99]" />,
      run: () => {
        onNavigate('study');
        onClose();
      },
    },
    {
      id: 'nav-fitness',
      label: 'Jump to 04 // Fitness & Calorie Tracker',
      tag: 'PAGE',
      icon: <Dumbbell className="w-4 h-4 text-[#E7363C]" />,
      run: () => {
        onNavigate('fitness');
        onClose();
      },
    },
    {
      id: 'act-water',
      label: 'Log +250ml Water Intake',
      tag: 'ACTION',
      icon: <Droplets className="w-4 h-4 text-[#59AC99]" />,
      run: async () => {
        await onQuickWater();
        playSuccessChime();
        onClose();
      },
    },
    {
      id: 'act-study',
      label: 'Log +25m Focus Session (Primary Track)',
      tag: 'ACTION',
      icon: <Clock className="w-4 h-4 text-[#FCAB20]" />,
      run: async () => {
        await onQuickStudy25();
        playSuccessChime();
        onClose();
      },
    },
    {
      id: 'act-apihub',
      label: 'Open API Hub & System Settings',
      tag: 'CONFIG',
      icon: <Sliders className="w-4 h-4 text-[#F56438]" />,
      run: () => {
        onClose();
        onOpenApiHub();
      },
    },
  ];

  const filtered = actions.filter((a) =>
    a.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  const handleAddAsTodo = async () => {
    const clean = query.trim();
    if (!clean) return;
    await onQuickTodo(clean);
    playSuccessChime();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#090A0F]/85 pt-20 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Retro Command Palette"
      onClick={onClose}
    >
      <div
        className="retro-box w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <RetroStripe />
        <div className="flex items-center gap-3 border-b-2 border-[#090A0F] bg-[#161924] px-4 py-3">
          <Terminal className="w-4 h-4 text-[#FCAB20]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered.length === 0 && query.trim()) {
                void handleAddAsTodo();
              } else if (e.key === 'Enter' && filtered[0]) {
                void filtered[0].run();
              }
            }}
            placeholder="Type a command, page, or new task title..."
            className="flex-1 bg-transparent text-sm text-[#F4EFE6] placeholder:text-[#6E6C68] focus:outline-none"
          />
          <button
            onClick={onClose}
            className="retro-btn bg-[#1B1F2B] p-1 text-[#F4EFE6] cursor-pointer"
            aria-label="Close command palette"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-3 space-y-1.5 bg-[#14151B]">
          {query.trim() && (
            <button
              onClick={() => void handleAddAsTodo()}
              className="w-full flex items-center gap-2.5 border-2 border-[#090A0F] bg-[#F56438] text-[#090A0F] px-3 py-2 text-sm font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span className="truncate">ADD TASK: &ldquo;{query.trim()}&rdquo;</span>
              <span className="ml-auto font-mono-retro text-[10px]">ENTER</span>
            </button>
          )}

          {filtered.map((a) => (
            <button
              key={a.id}
              onClick={() => {
                playClick();
                void a.run();
              }}
              className="w-full flex items-center gap-3 border-2 border-[#090A0F] bg-[#1B1F2B] hover:border-[#FCAB20] px-3 py-2.5 text-left text-sm cursor-pointer"
            >
              {a.icon}
              <span className="flex-1 font-medium truncate">{a.label}</span>
              <MicroLabel className="text-[10px] px-1.5 py-0.5 bg-[#14151B] border border-[#090A0F]">
                {a.tag}
              </MicroLabel>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
