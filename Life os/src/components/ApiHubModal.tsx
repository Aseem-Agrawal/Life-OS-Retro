import React, { useState } from 'react';
import { X, Key, Calendar, Cpu, Download, Check, Database } from 'lucide-react';
import type { Settings } from '../types';
import { api } from '../api';
import { RetroButton, RetroStripe, MicroLabel, RubberStamp } from './RetroPrimitives';

interface ApiHubModalProps {
  settings: Settings;
  onClose: () => void;
  onSaved: () => void;
}

export function ApiHubModal({ settings, onClose, onSaved }: ApiHubModalProps) {
  const [form, setForm] = useState({
    userName: settings.userName,
    dayCount: String(settings.dayCount),
    calorieTarget: String(settings.calorieTarget),
    proteinTarget: String(settings.proteinTarget),
    carbsTarget: String(settings.carbsTarget),
    fatTarget: String(settings.fatTarget),
    waterTargetMl: String(settings.waterTargetMl),
    studyDailyGoalMin: String(settings.studyDailyGoalMin),
    morningTime: settings.morningTime || '07:00',
    eveningTime: settings.eveningTime || '21:30',
    aiProvider: settings.aiProvider,
    geminiModel: settings.geminiModel,
    geminiApiKey: '',
    openaiBaseUrl: settings.openaiBaseUrl,
    openaiModel: settings.openaiModel,
    openaiApiKey: '',
    googleClientId: settings.googleClientId,
    googleIcalUrl: settings.googleIcalUrl,
    usdaApiKey: '',
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await api.saveSettings(form);
      setMsg('CONFIGURATION SAVED TO SQLITE');
      onSaved();
      setTimeout(() => onClose(), 500);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090A0F]/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="API Hub and Settings"
    >
      <div className="retro-box w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <RetroStripe />
        <div className="flex items-center justify-between border-b-2 border-[#090A0F] bg-[#161924] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Cpu className="w-5 h-5 text-[#FCAB20]" />
            <div>
              <h2 className="text-lg font-bold tracking-tight">API HUB & SYSTEM CONFIG</h2>
              <MicroLabel>AI ENGINE • GOOGLE CALENDAR • NUTRITION • GOALS</MicroLabel>
            </div>
          </div>
          <button
            onClick={onClose}
            className="retro-btn bg-[#1B1F2B] p-1.5 text-[#F4EFE6] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="overflow-y-auto p-5 space-y-6">
          {/* AI Engine Section */}
          <div className="space-y-3 border-2 border-[#090A0F] bg-[#14151B] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Key className="w-4 h-4 text-[#F56438]" />
                <span className="font-bold text-sm">AI ENGINE (RETRO-77 CO-PILOT)</span>
              </div>
              <div className="flex gap-2">
                {settings.hasGeminiKey && <RubberStamp label="GEMINI KEY SET" color="#59AC99" />}
                {settings.hasOpenaiKey && <RubberStamp label="OPENAI KEY SET" color="#FCAB20" />}
                {!settings.hasGeminiKey && !settings.hasOpenaiKey && (
                  <RubberStamp label="LOCAL FALLBACK" color="#A3A09A" />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <MicroLabel className="block mb-1">Active Provider</MicroLabel>
                <select
                  value={form.aiProvider}
                  onChange={(e) => setForm({ ...form, aiProvider: e.target.value as 'gemini' | 'openai' })}
                  className="retro-input w-full px-3 py-2 text-sm"
                >
                  <option value="gemini">Google Gemini API</option>
                  <option value="openai">OpenAI-Compatible API</option>
                </select>
              </div>
              <div>
                <MicroLabel className="block mb-1">
                  {form.aiProvider === 'gemini' ? 'Gemini Model' : 'OpenAI Model'}
                </MicroLabel>
                <input
                  type="text"
                  value={form.aiProvider === 'gemini' ? form.geminiModel : form.openaiModel}
                  onChange={(e) =>
                    form.aiProvider === 'gemini'
                      ? setForm({ ...form, geminiModel: e.target.value })
                      : setForm({ ...form, openaiModel: e.target.value })
                  }
                  className="retro-input w-full px-3 py-2 text-sm font-mono-retro"
                />
              </div>
            </div>

            {form.aiProvider === 'gemini' ? (
              <div>
                <MicroLabel className="block mb-1">
                  Gemini API Key {settings.hasGeminiKey ? '(Saved — leave blank to keep)' : ''}
                </MicroLabel>
                <input
                  type="password"
                  placeholder={settings.hasGeminiKey ? '••••••••••••••••••••' : 'AIza...'}
                  value={form.geminiApiKey}
                  onChange={(e) => setForm({ ...form, geminiApiKey: e.target.value })}
                  className="retro-input w-full px-3 py-2 text-sm font-mono-retro"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <MicroLabel className="block mb-1">Base URL</MicroLabel>
                  <input
                    type="text"
                    value={form.openaiBaseUrl}
                    onChange={(e) => setForm({ ...form, openaiBaseUrl: e.target.value })}
                    className="retro-input w-full px-3 py-2 text-sm font-mono-retro"
                  />
                </div>
                <div>
                  <MicroLabel className="block mb-1">
                    API Key {settings.hasOpenaiKey ? '(Saved)' : ''}
                  </MicroLabel>
                  <input
                    type="password"
                    placeholder={settings.hasOpenaiKey ? '••••••••••••••••' : 'sk-...'}
                    value={form.openaiApiKey}
                    onChange={(e) => setForm({ ...form, openaiApiKey: e.target.value })}
                    className="retro-input w-full px-3 py-2 text-sm font-mono-retro"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Google Calendar Section */}
          <div className="space-y-3 border-2 border-[#090A0F] bg-[#14151B] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#59AC99]" />
                <span className="font-bold text-sm">GOOGLE CALENDAR BRIDGE</span>
              </div>
              {settings.googleIcalUrl && <RubberStamp label="ICAL LINKED" color="#59AC99" />}
            </div>
            <div>
              <MicroLabel className="block mb-1">
                Google Calendar Secret iCal URL (Recommended — Zero OAuth Setup)
              </MicroLabel>
              <input
                type="url"
                placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                value={form.googleIcalUrl}
                onChange={(e) => setForm({ ...form, googleIcalUrl: e.target.value })}
                className="retro-input w-full px-3 py-2 text-xs font-mono-retro"
              />
              <p className="mt-1 text-xs text-[#A3A09A]">
                In Google Calendar → Settings → Integrate calendar → copy &ldquo;Secret address in iCal format&rdquo;.
              </p>
            </div>
            <div>
              <MicroLabel className="block mb-1">Google OAuth Client ID (Optional for live OAuth popup)</MicroLabel>
              <input
                type="text"
                placeholder="1234567890-xxxx.apps.googleusercontent.com"
                value={form.googleClientId}
                onChange={(e) => setForm({ ...form, googleClientId: e.target.value })}
                className="retro-input w-full px-3 py-2 text-xs font-mono-retro"
              />
            </div>
          </div>

          {/* Nutrition & Daily Targets */}
          <div className="space-y-3 border-2 border-[#090A0F] bg-[#14151B] p-4">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#FCAB20]" />
              <span className="font-bold text-sm">DAILY TARGETS & NUTRITION API</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <MicroLabel className="block mb-1">Callsign</MicroLabel>
                <input
                  type="text"
                  value={form.userName}
                  onChange={(e) => setForm({ ...form, userName: e.target.value })}
                  className="retro-input w-full px-2.5 py-1.5 text-sm font-mono-retro"
                />
              </div>
              <div>
                <MicroLabel className="block mb-1">Active Day #</MicroLabel>
                <input
                  type="number"
                  min={1}
                  max={9999}
                  value={form.dayCount}
                  onChange={(e) => setForm({ ...form, dayCount: e.target.value })}
                  className="retro-input w-full px-2.5 py-1.5 text-sm font-mono-retro"
                />
              </div>
              <div>
                <MicroLabel className="block mb-1">Study Goal (m)</MicroLabel>
                <input
                  type="number"
                  value={form.studyDailyGoalMin}
                  onChange={(e) => setForm({ ...form, studyDailyGoalMin: e.target.value })}
                  className="retro-input w-full px-2.5 py-1.5 text-sm font-mono-retro"
                />
              </div>
              <div>
                <MicroLabel className="block mb-1">Water Goal (ml)</MicroLabel>
                <input
                  type="number"
                  value={form.waterTargetMl}
                  onChange={(e) => setForm({ ...form, waterTargetMl: e.target.value })}
                  className="retro-input w-full px-2.5 py-1.5 text-sm font-mono-retro"
                />
              </div>
              <div>
                <MicroLabel className="block mb-1">Morning Start</MicroLabel>
                <input
                  type="time"
                  value={form.morningTime}
                  onChange={(e) => setForm({ ...form, morningTime: e.target.value })}
                  className="retro-input w-full px-2.5 py-1.5 text-sm font-mono-retro"
                />
              </div>
              <div>
                <MicroLabel className="block mb-1">Evening Reset</MicroLabel>
                <input
                  type="time"
                  value={form.eveningTime}
                  onChange={(e) => setForm({ ...form, eveningTime: e.target.value })}
                  className="retro-input w-full px-2.5 py-1.5 text-sm font-mono-retro"
                />
              </div>
              <div>
                <MicroLabel className="block mb-1">Calories</MicroLabel>
                <input
                  type="number"
                  value={form.calorieTarget}
                  onChange={(e) => setForm({ ...form, calorieTarget: e.target.value })}
                  className="retro-input w-full px-2.5 py-1.5 text-sm font-mono-retro"
                />
              </div>
              <div>
                <MicroLabel className="block mb-1">Protein (g)</MicroLabel>
                <input
                  type="number"
                  value={form.proteinTarget}
                  onChange={(e) => setForm({ ...form, proteinTarget: e.target.value })}
                  className="retro-input w-full px-2.5 py-1.5 text-sm font-mono-retro"
                />
              </div>
              <div>
                <MicroLabel className="block mb-1">Carbs (g)</MicroLabel>
                <input
                  type="number"
                  value={form.carbsTarget}
                  onChange={(e) => setForm({ ...form, carbsTarget: e.target.value })}
                  className="retro-input w-full px-2.5 py-1.5 text-sm font-mono-retro"
                />
              </div>
              <div>
                <MicroLabel className="block mb-1">Fat (g)</MicroLabel>
                <input
                  type="number"
                  value={form.fatTarget}
                  onChange={(e) => setForm({ ...form, fatTarget: e.target.value })}
                  className="retro-input w-full px-2.5 py-1.5 text-sm font-mono-retro"
                />
              </div>
            </div>
            <div>
              <MicroLabel className="block mb-1">
                USDA FoodData Central API Key (Optional — OpenFoodFacts works keyless)
              </MicroLabel>
              <input
                type="password"
                placeholder={settings.hasUsdaKey ? '••••••••••••••••' : 'Optional USDA key'}
                value={form.usdaApiKey}
                onChange={(e) => setForm({ ...form, usdaApiKey: e.target.value })}
                className="retro-input w-full px-3 py-2 text-xs font-mono-retro"
              />
            </div>
          </div>

          {msg && (
            <div className="border-2 border-[#090A0F] bg-[#59AC99] text-[#090A0F] px-3 py-2 text-xs font-mono-retro font-bold">
              {msg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <a
              href="/api/export"
              className="retro-btn inline-flex items-center gap-2 bg-[#1B1F2B] px-3 py-2 text-xs font-bold text-[#F4EFE6]"
            >
              <Download className="w-4 h-4 text-[#FCAB20]" />
              EXPORT FULL JSON BACKUP
            </a>
            <div className="flex gap-2">
              <RetroButton type="button" variant="surface" onClick={onClose}>
                CANCEL
              </RetroButton>
              <RetroButton type="submit" variant="orange" disabled={saving}>
                <Check className="w-4 h-4" />
                {saving ? 'SAVING...' : 'SAVE CONFIG'}
              </RetroButton>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
