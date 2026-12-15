import { useState } from 'react';
import { Moon, RotateCcw, Sun, Volume2, X } from 'lucide-react';
import type { AppPreferences, SoundStyle } from '../types/pondering';
import { playPonderSound } from '../utils/soundEngine';

interface PreferencesModalProps {
  preferences: AppPreferences;
  onUpdate: (next: Partial<AppPreferences>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

const SOUND_STYLES: readonly { id: SoundStyle; label: string }[] = [
  { id: 'random', label: 'Varied' },
  { id: 'chime', label: 'Chime' },
  { id: 'harp', label: 'Harp' },
  { id: 'bell', label: 'Bell' },
];

export function PreferencesModal({
  preferences,
  onUpdate,
  onResetProgress,
  onClose,
}: PreferencesModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl animate-sheet-up max-h-[88dvh] overflow-y-auto ${
          preferences.liquidGlassEnabled ? 'glass-panel' : 'matte-panel'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Appearance */}
        <div className="pb-5 border-b border-slate-900/[0.08] dark:border-white/[0.08]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
            Appearance
          </p>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.05]">
            <button
              type="button"
              onClick={() => onUpdate({ theme: 'dark' })}
              aria-pressed={preferences.theme === 'dark'}
              className={`inline-flex items-center justify-center gap-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                preferences.theme === 'dark'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Night Sky</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ theme: 'light' })}
              aria-pressed={preferences.theme === 'light'}
              className={`inline-flex items-center justify-center gap-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                preferences.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Daylight</span>
            </button>
          </div>
        </div>

        {/* Visual Effects: Liquid Glass & Animations */}
        <div className="py-5 border-b border-slate-900/[0.08] dark:border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Liquid Glass Effects
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Frosted translucent surfaces, caustic glow, and glass refraction
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.liquidGlassEnabled}
              aria-label="Toggle liquid glass effects"
              onClick={() =>
                onUpdate({ liquidGlassEnabled: !preferences.liquidGlassEnabled })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                preferences.liquidGlassEnabled
                  ? 'bg-[#9d8df1]'
                  : 'bg-slate-300 dark:bg-white/20'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  preferences.liquidGlassEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Orb Animations
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Swirling aura, ripple shockwaves, particle bursts, and floating icons
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.animationsEnabled}
              aria-label="Toggle orb animations"
              onClick={() =>
                onUpdate({ animationsEnabled: !preferences.animationsEnabled })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                preferences.animationsEnabled
                  ? 'bg-[#9d8df1]'
                  : 'bg-slate-300 dark:bg-white/20'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  preferences.animationsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Typewriter Reveal
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Animate new ponderings letter by letter
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.typewriterEnabled}
              aria-label="Toggle typewriter reveal"
              onClick={() =>
                onUpdate({ typewriterEnabled: !preferences.typewriterEnabled })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                preferences.typewriterEnabled
                  ? 'bg-[#9d8df1]'
                  : 'bg-slate-300 dark:bg-white/20'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  preferences.typewriterEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Audio */}
        <div className="py-5 border-b border-slate-900/[0.08] dark:border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Sound Effects
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Gentle synthesized tones when tapping the orb
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.soundEnabled}
              aria-label="Toggle sound effects"
              onClick={() =>
                onUpdate({ soundEnabled: !preferences.soundEnabled })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                preferences.soundEnabled
                  ? 'bg-[#9d8df1]'
                  : 'bg-slate-300 dark:bg-white/20'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  preferences.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {preferences.soundEnabled && (
            <div className="flex items-center gap-2">
              <div className="flex-1 grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.05]">
                {SOUND_STYLES.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => {
                      onUpdate({ soundStyle: style.id });
                      playPonderSound(style.id);
                    }}
                    aria-pressed={preferences.soundStyle === style.id}
                    className={`min-h-[34px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      preferences.soundStyle === style.id
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => playPonderSound(preferences.soundStyle)}
                aria-label="Preview sound"
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl border border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Reset Progress */}
        <div className="pt-5">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl border border-rose-500/25 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-sm font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Discovery Progress</span>
            </button>
          ) : (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3.5 text-center">
              <p className="text-xs text-rose-700 dark:text-rose-300 mb-3">
                Clear all discovered items, saved bookmarks, and streak history?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[38px] rounded-lg border border-slate-900/10 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="min-h-[38px] rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-medium text-white cursor-pointer"
                >
                  Reset All
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
