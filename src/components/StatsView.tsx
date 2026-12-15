import type { OrbTheme, PonderingItem } from '../types/pondering';
import { MILESTONES } from '../utils/ponderEngine';

interface StatsViewProps {
  items: readonly PonderingItem[];
  orbTheme: OrbTheme;
  totalClicks: number;
  discoveredIds: readonly number[];
  savedIds: readonly number[];
  currentStreak: number;
  bestStreak: number;
  liquidGlassEnabled: boolean;
  onGoToPonder: () => void;
}

export function StatsView({
  items,
  orbTheme,
  totalClicks,
  discoveredIds,
  savedIds,
  currentStreak,
  bestStreak,
  liquidGlassEnabled,
  onGoToPonder,
}: StatsViewProps) {
  const totalItems = items.length;
  const discoveredCount = discoveredIds.length;
  const discoveryRatio = totalItems > 0 ? discoveredCount / totalItems : 0;
  const discoveryPercent = Math.round(discoveryRatio * 100);

  const ringRadius = 64;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference * (1 - discoveryRatio);

  const cardSurface = liquidGlassEnabled ? 'glass-panel' : 'matte-panel';

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-4 sm:pt-8 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-normal text-slate-900 dark:text-[#f4f2ee]">
            Discovery Progress
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Tap the orb to unlock all {totalItems} hidden facts and thoughts.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToPonder}
          className="self-start sm:self-auto min-h-[42px] px-5 rounded-2xl bg-slate-900 text-white dark:bg-[#f4f2ee] dark:text-[#080b14] text-sm font-medium cursor-pointer"
        >
          Back to Orb
        </button>
      </div>

      {/* Main progress card */}
      <div
        className={`rounded-3xl p-7 sm:p-10 mb-8 flex flex-col md:flex-row items-center gap-8 md:gap-12 ${cardSurface}`}
      >
        <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
          <svg className="w-44 h-44 -rotate-90" viewBox="0 0 156 156" aria-hidden="true">
            <circle
              cx="78"
              cy="78"
              r={ringRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="9"
              className="text-slate-900/[0.08] dark:text-white/[0.09]"
            />
            <circle
              cx="78"
              cy="78"
              r={ringRadius}
              fill="none"
              stroke={orbTheme.accentHex}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono tabular-nums text-3xl font-medium text-slate-900 dark:text-white">
              {discoveryPercent}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {discoveredCount} of {totalItems}
            </span>
          </div>
        </div>

        <div className="flex-1 w-full grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 gap-4 text-center md:text-left">
          <div className="rounded-2xl p-4 bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.06]">
            <p className="font-mono tabular-nums text-2xl font-medium text-slate-900 dark:text-white">
              {totalClicks}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Total Orb Taps
            </p>
          </div>
          <div className="rounded-2xl p-4 bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.06]">
            <p className="font-mono tabular-nums text-2xl font-medium text-slate-900 dark:text-white">
              {savedIds.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Saved Bookmarks
            </p>
          </div>
          <div className="rounded-2xl p-4 bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.06]">
            <p className="font-mono tabular-nums text-2xl font-medium text-slate-900 dark:text-white">
              {currentStreak}d
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Current Streak
            </p>
          </div>
          <div className="rounded-2xl p-4 bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.06]">
            <p className="font-mono tabular-nums text-2xl font-medium text-slate-900 dark:text-white">
              {bestStreak}d
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Best Streak
            </p>
          </div>
        </div>
      </div>

      {/* Milestones */}
      <section>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
          Milestones
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {MILESTONES.map((milestone) => {
            const reached = discoveredCount >= milestone;
            return (
              <div
                key={milestone}
                className={`rounded-2xl px-5 py-4 border transition-colors ${
                  reached
                    ? 'bg-[#e6c47b]/14 border-[#e6c47b]/45 text-slate-900 dark:text-[#f4f2ee]'
                    : `${cardSurface} text-slate-500 dark:text-slate-400`
                }`}
              >
                <div className="font-mono tabular-nums text-xl font-medium">
                  {milestone}
                </div>
                <div className="text-xs mt-1">
                  {reached ? 'Unlocked' : 'Undiscovered'}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
