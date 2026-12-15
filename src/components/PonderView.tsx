import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  Share2,
  Shuffle,
} from 'lucide-react';
import type { OrbTheme, PonderingItem } from '../types/pondering';
import { formatDailyNumber } from '../utils/ponderEngine';
import { CelestialOrb } from './CelestialOrb';

interface PonderViewProps {
  currentItem: PonderingItem | null;
  orbTheme: OrbTheme;
  totalItems: number;
  tapCount: number;
  totalClicks: number;
  discoveredCount: number;
  currentStreak: number;
  isSaved: boolean;
  canGoBack: boolean;
  typewriterEnabled: boolean;
  liquidGlassEnabled: boolean;
  animationsEnabled: boolean;
  isDark: boolean;
  onPonder: () => void;
  onGoBack: () => void;
  onToggleSave: (id: number) => void;
  onOpenShare: (item: PonderingItem) => void;
  onOpenStats: () => void;
}

export function PonderView({
  currentItem,
  orbTheme,
  totalItems,
  tapCount,
  totalClicks,
  discoveredCount,
  currentStreak,
  isSaved,
  canGoBack,
  typewriterEnabled,
  liquidGlassEnabled,
  animationsEnabled,
  isDark,
  onPonder,
  onGoBack,
  onToggleSave,
  onOpenShare,
  onOpenStats,
}: PonderViewProps) {
  const targetText =
    currentItem?.text ??
    'Tap the orb to uncover a random fact, thought, or cosmic absurdity.';

  const [displayedText, setDisplayedText] = useState(
    typewriterEnabled ? '' : targetText
  );
  const [isTyping, setIsTyping] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!typewriterEnabled) {
      setDisplayedText(targetText);
      setIsTyping(false);
      return;
    }

    setDisplayedText('');
    setIsTyping(true);
    let idx = 0;
    const stepMs = Math.max(
      11,
      Math.min(25, Math.round(1200 / Math.max(targetText.length, 20)))
    );

    const timer = window.setInterval(() => {
      idx += 1;
      if (idx >= targetText.length) {
        setDisplayedText(targetText);
        setIsTyping(false);
        window.clearInterval(timer);
      } else {
        setDisplayedText(targetText.slice(0, idx));
      }
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [targetText, typewriterEnabled]);

  const finishTyping = () => {
    if (isTyping) {
      setDisplayedText(targetText);
      setIsTyping(false);
    }
  };

  const handleCopy = async () => {
    if (!currentItem) return;
    try {
      await navigator.clipboard.writeText(
        `“${currentItem.text}” — Orb of Perpetual Pondering`
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  const discoveryPct =
    totalItems > 0 ? Math.round((discoveredCount / totalItems) * 100) : 0;

  const secondaryBtnClass = liquidGlassEnabled
    ? 'glass-pill-btn text-slate-700 dark:text-slate-100 hover:brightness-105'
    : 'matte-btn text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1c243d]';

  return (
    <div className="flex flex-col items-center w-full max-w-4xl mx-auto px-4 sm:px-6 pt-2 sm:pt-5 pb-6">
      {/* Focal 3D Glass Orb Anchor */}
      <div className="mt-1 sm:mt-2 mb-3 sm:mb-5 flex flex-col items-center">
        <CelestialOrb
          orbTheme={orbTheme}
          tapCount={tapCount}
          lastEmoji={currentItem?.emoji ?? ''}
          liquidGlassEnabled={liquidGlassEnabled}
          animationsEnabled={animationsEnabled}
          isDark={isDark}
          onPonder={onPonder}
        />
      </div>

      {/* Pondering display stage */}
      <div
        className={`w-full max-w-2xl rounded-3xl px-6 py-7 sm:px-10 sm:py-9 text-center min-h-[168px] sm:min-h-[186px] flex flex-col items-center justify-center transition-all duration-300 ${
          liquidGlassEnabled ? 'glass-panel' : 'matte-panel'
        }`}
      >
        {/* Quiet unboxed metadata line */}
        <div className="flex items-center justify-center gap-2 text-xs sm:text-[13px] tracking-wide text-slate-500 dark:text-slate-400 mb-3">
          {currentItem ? (
            <>
              <span
                className="font-medium transition-colors duration-500"
                style={{
                  color: isDark ? orbTheme.accentHex : orbTheme.lightAccentHex,
                }}
              >
                {currentItem.kind}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatDailyNumber(currentItem.id, totalItems)}
              </span>
            </>
          ) : (
            <span className="font-mono tabular-nums">
              {totalItems} curated facts &amp; thoughts inside
            </span>
          )}
        </div>

        {/* Display quote */}
        <p
          onClick={finishTyping}
          className="font-display text-[1.42rem] sm:text-[1.92rem] md:text-[2.1rem] leading-[1.34] font-normal text-slate-900 dark:text-[#f4f2ee] max-w-[34ch] mx-auto cursor-pointer"
          style={{ textWrap: 'balance' }}
          aria-live="polite"
        >
          {displayedText}
          {isTyping && (
            <span
              className="inline-block w-[2px] h-[0.95em] ml-1 align-[-0.1em] opacity-75 animate-pulse"
              style={{ backgroundColor: orbTheme.accentHex }}
              aria-hidden="true"
            />
          )}
        </p>
      </div>

      {/* Primary & utility action controls */}
      <div className="mt-6 sm:mt-8 flex items-center justify-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onGoBack}
          disabled={!canGoBack}
          aria-label="Previous pondering"
          className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-2xl disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer ${secondaryBtnClass}`}
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onPonder}
          className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-6 sm:px-7 py-3 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 dark:bg-[#f4f2ee] dark:text-[#080b14] dark:hover:bg-white font-medium text-sm sm:text-[15px] transition-all active:scale-[0.97] shadow-lg whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            boxShadow: liquidGlassEnabled
              ? `0 10px 28px ${orbTheme.glowRgba}`
              : undefined,
          }}
        >
          <Shuffle className="w-4 h-4" />
          <span>{currentItem ? 'Ponder Again' : 'Ponder Now'}</span>
        </button>

        <button
          type="button"
          onClick={() => currentItem && onToggleSave(currentItem.id)}
          disabled={!currentItem}
          aria-label={isSaved ? 'Remove from saved' : 'Save this pondering'}
          aria-pressed={isSaved}
          className={`inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-3 sm:px-3.5 rounded-2xl transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
            isSaved
              ? 'border border-[#e6c47b]/60 bg-[#e6c47b]/18 text-[#7a5a1d] dark:text-[#e6c47b]'
              : secondaryBtnClass
          }`}
        >
          <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
          <span className="hidden sm:inline text-sm font-medium">
            {isSaved ? 'Saved' : 'Save'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          disabled={!currentItem}
          aria-label={copied ? 'Copied to clipboard' : 'Copy pondering text'}
          className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-2xl disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer ${secondaryBtnClass}`}
        >
          {copied ? (
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Copy className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => currentItem && onOpenShare(currentItem)}
          disabled={!currentItem}
          aria-label="Share pondering card"
          className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-2xl disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer ${secondaryBtnClass}`}
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>

      {/* Quiet interaction & keyboard hint on desktop */}
      <p className="hidden md:block mt-4 text-xs text-slate-400 dark:text-slate-500">
        Tap or drag the 3D orb · Space to ponder · S to save · C to copy · ← for previous
      </p>

      {/* Progress summary strip */}
      <button
        type="button"
        onClick={onOpenStats}
        className="mt-7 sm:mt-10 w-full max-w-xl grid grid-cols-3 border-t border-slate-900/[0.08] dark:border-white/[0.08] pt-5 pb-2 text-center hover:opacity-85 transition-opacity cursor-pointer"
        aria-label="Open discovery progress and statistics"
      >
        <div className="px-2">
          <div className="font-mono tabular-nums text-lg sm:text-xl font-medium text-slate-900 dark:text-white">
            {totalClicks}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Pondered
          </div>
        </div>
        <div className="px-2 border-x border-slate-900/[0.08] dark:border-white/[0.08]">
          <div className="font-mono tabular-nums text-lg sm:text-xl font-medium text-slate-900 dark:text-white">
            {discoveredCount}
            <span className="text-xs sm:text-sm text-slate-400 dark:text-slate-500">
              /{totalItems}
            </span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Discovered · {discoveryPct}%
          </div>
        </div>
        <div className="px-2">
          <div className="font-mono tabular-nums text-lg sm:text-xl font-medium text-slate-900 dark:text-white">
            {currentStreak}
            <span className="text-xs sm:text-sm text-slate-400 dark:text-slate-500">
              d
            </span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Daily Streak
          </div>
        </div>
      </button>
    </div>
  );
}
