import React, { useState } from 'react';
import { Lock, KeyRound } from 'lucide-react';
import { api } from '../api';
import { RetroButton, RetroStripe, MicroLabel, RetroTvSvg } from './RetroPrimitives';
import { playSuccessChime } from '../utils/sound';

interface LockScreenProps {
  onUnlocked: () => Promise<void>;
}

export function LockScreen({ onUnlocked }: LockScreenProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError('');
    try {
      await api.login(password);
      playSuccessChime();
      await onUnlocked();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid passcode');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#14151B] text-[#F4EFE6] analog-grid-bg flex items-center justify-center p-4">
      <div className="retro-box w-full max-w-md overflow-hidden">
        <RetroStripe />
        <div className="border-b-2 border-[#090A0F] bg-[#161924] px-5 py-4 flex items-center gap-3">
          <div className="border-2 border-[#090A0F] bg-[#14151B] p-1.5">
            <RetroTvSvg className="w-9 h-9" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-lg tracking-tight">LIFE OS // LOCKED</span>
              <Lock className="w-4 h-4 text-[#FCAB20]" />
            </div>
            <MicroLabel>CLOUD TERMINAL ACCESS GATE</MicroLabel>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <MicroLabel className="block mb-1.5">ENTER APP PASSCODE</MicroLabel>
            <input
              autoFocus
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="retro-input w-full px-3.5 py-2.5 text-base font-mono-retro"
            />
          </div>

          {error && (
            <div className="border-2 border-[#090A0F] bg-[#E7363C] text-[#F4EFE6] px-3 py-2 font-mono-retro text-xs font-bold">
              {error}
            </div>
          )}

          <RetroButton type="submit" variant="orange" className="w-full" disabled={busy}>
            <KeyRound className="w-4 h-4" />
            {busy ? 'VERIFYING...' : 'UNLOCK TERMINAL'}
          </RetroButton>
        </form>
      </div>
    </div>
  );
}
