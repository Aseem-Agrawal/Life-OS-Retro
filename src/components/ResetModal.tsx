import React, { useState } from 'react';
import { RotateCcw, AlertTriangle, X } from 'lucide-react';
import { RetroButton, RetroStripe, MicroLabel } from './RetroPrimitives';
import { api } from '../api';
import { playSuccessChime } from '../utils/sound';

interface ResetModalProps {
  open: boolean;
  onClose: () => void;
  onResetComplete: () => Promise<void>;
}

export function ResetModal({ open, onClose, onResetComplete }: ResetModalProps) {
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleReset = async (resetSettings: boolean) => {
    setBusy(true);
    try {
      await api.resetAll(resetSettings);
      sessionStorage.removeItem('lifeos_open_subject');
      playSuccessChime();
      await onResetComplete();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090A0F]/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Reset Everything to 0"
      onClick={onClose}
    >
      <div
        className="retro-box w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <RetroStripe />
        <div className="flex items-center justify-between border-b-2 border-[#090A0F] bg-[#161924] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#E7363C]" />
            <div>
              <h2 className="text-base font-bold tracking-tight">RESET EVERYTHING TO 0</h2>
              <MicroLabel>CLEAN SLATE // ZERO STATE</MicroLabel>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="retro-btn bg-[#1B1F2B] p-1.5 text-[#F4EFE6] cursor-pointer"
            aria-label="Close reset dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-[#F4EFE6] leading-relaxed">
            This clears all To-Dos, Schedule Blocks, Habits, Random Thoughts Notes, Study Subjects/Topics/Sub-Topics/Sessions, Exercises, Cardio, Meals, and Hydration back to <strong className="text-[#FCAB20] font-mono-retro">0</strong>.
          </p>

          <div className="space-y-2.5">
            <RetroButton
              variant="red"
              className="w-full"
              disabled={busy}
              onClick={() => void handleReset(false)}
            >
              <RotateCcw className="w-4 h-4" />
              {busy ? 'RESETTING...' : 'RESET DATA TO 0 (KEEP API KEYS & GOALS)'}
            </RetroButton>

            <RetroButton
              variant="surface"
              className="w-full text-[#E7363C]"
              disabled={busy}
              onClick={() => void handleReset(true)}
            >
              <AlertTriangle className="w-4 h-4" />
              FACTORY RESET ALL (INCLUDING API KEYS)
            </RetroButton>

            <RetroButton
              variant="surface"
              className="w-full"
              disabled={busy}
              onClick={onClose}
            >
              CANCEL
            </RetroButton>
          </div>
        </div>
      </div>
    </div>
  );
}
