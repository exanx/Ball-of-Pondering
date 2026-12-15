import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  PONDERINGS,
  PONDERING_MAP,
  TOTAL_PONDERINGS,
  VALID_PONDERING_IDS,
} from './data/ponderings';
import {
  ORB_THEMES,
  type AppPreferences,
  type AppView,
  type PersistedState,
  type PonderingItem,
} from './types/pondering';
import {
  computeNextStreak,
  createInitialState,
  getMilestoneReached,
  pickNextOrbThemeIndex,
  pickNextPondering,
  sanitizePersistedState,
} from './utils/ponderEngine';
import { playPonderSound, playSaveSound } from './utils/soundEngine';
import { Starfield } from './components/Starfield';
import { PonderView } from './components/PonderView';
import { SavedView } from './components/SavedView';
import { StatsView } from './components/StatsView';
import { ShareModal } from './components/ShareModal';
import { PreferencesModal } from './components/PreferencesModal';

const STORAGE_KEY = 'orb_of_perpetual_pondering_v3';

function loadInitialState(): PersistedState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    return sanitizePersistedState(JSON.parse(raw), VALID_PONDERING_IDS);
  } catch {
    return createInitialState();
  }
}

const NAV_ITEMS: readonly {
  id: AppView;
  label: string;
  icon: typeof Sparkles;
}[] = [
  { id: 'ponder', label: 'Ponder', icon: Sparkles },
  { id: 'saved', label: 'Saved', icon: Bookmark },
  { id: 'stats', label: 'Progress', icon: BarChart3 },
];

export default function App() {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [activeView, setActiveView] = useState<AppView>('ponder');
  const [currentItem, setCurrentItem] = useState<PonderingItem | null>(() => {
    const initial = loadInitialState();
    if (initial.historyIds.length > 0) {
      return PONDERING_MAP.get(initial.historyIds[0]) ?? null;
    }
    return null;
  });
  const [orbThemeIndex, setOrbThemeIndex] = useState<number>(0);
  const [backStack, setBackStack] = useState<number[]>([]);
  const [tapCount, setTapCount] = useState(0);
  const [shareItem, setShareItem] = useState<PonderingItem | null>(null);
  const [showPrefs, setShowPrefs] = useState(false);
  const [milestoneBanner, setMilestoneBanner] = useState<number | null>(null);

  const activeOrbTheme = ORB_THEMES[orbThemeIndex] ?? ORB_THEMES[0];

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.preferences.theme]);

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues.
    }
  }, [state]);

  // Auto-dismiss milestone toast
  useEffect(() => {
    if (milestoneBanner === null) return;
    const timer = window.setTimeout(() => setMilestoneBanner(null), 4200);
    return () => window.clearTimeout(timer);
  }, [milestoneBanner]);

  const handlePonder = useCallback(() => {
    const next = pickNextPondering(
      PONDERINGS,
      state.discoveredIds,
      currentItem?.id ?? null
    );
    if (!next) return;

    if (currentItem) {
      setBackStack((prev) => [currentItem.id, ...prev.slice(0, 29)]);
    }

    setCurrentItem(next);
    setOrbThemeIndex((idx) => pickNextOrbThemeIndex(idx));
    setTapCount((c) => c + 1);

    if (state.preferences.soundEnabled) {
      playPonderSound(state.preferences.soundStyle);
    }

    setState((prev) => {
      const hadId = prev.discoveredIds.includes(next.id);
      const nextDiscovered = hadId
        ? prev.discoveredIds
        : [...prev.discoveredIds, next.id];
      const milestone = getMilestoneReached(
        prev.discoveredIds.length,
        nextDiscovered.length
      );
      if (milestone !== null) {
        setMilestoneBanner(milestone);
      }

      const nextHistory = [
        next.id,
        ...prev.historyIds.filter((id) => id !== next.id),
      ].slice(0, 50);

      const streak = computeNextStreak(
        prev.lastActiveDate,
        prev.currentStreak,
        prev.bestStreak
      );

      return {
        ...prev,
        totalClicks: prev.totalClicks + 1,
        discoveredIds: nextDiscovered,
        historyIds: nextHistory,
        currentStreak: streak.currentStreak,
        bestStreak: streak.bestStreak,
        lastActiveDate: streak.lastActiveDate,
      };
    });
  }, [
    currentItem,
    state.discoveredIds,
    state.preferences.soundEnabled,
    state.preferences.soundStyle,
  ]);

  const handleGoBack = useCallback(() => {
    setBackStack((prev) => {
      if (prev.length === 0) return prev;
      const [prevId, ...rest] = prev;
      const prevItem = PONDERING_MAP.get(prevId);
      if (prevItem) {
        setCurrentItem(prevItem);
        setOrbThemeIndex((idx) => pickNextOrbThemeIndex(idx));
      }
      return rest;
    });
  }, []);

  const handleToggleSave = useCallback((id: number) => {
    setState((prev) => {
      const exists = prev.savedIds.includes(id);
      const nextSaved = exists
        ? prev.savedIds.filter((savedId) => savedId !== id)
        : [id, ...prev.savedIds];
      if (!exists && prev.preferences.soundEnabled) {
        playSaveSound();
      }
      return { ...prev, savedIds: nextSaved };
    });
  }, []);

  const handleUpdatePreferences = useCallback(
    (patch: Partial<AppPreferences>) => {
      setState((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      }));
    },
    []
  );

  const handleResetProgress = useCallback(() => {
    setState((prev) => ({
      ...createInitialState(),
      preferences: prev.preferences,
    }));
    setCurrentItem(null);
    setBackStack([]);
    setMilestoneBanner(null);
  }, []);

  // Keyboard shortcuts while on Ponder view
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showPrefs || shareItem || activeView !== 'ponder') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handlePonder();
      } else if (e.key === 'ArrowLeft') {
        handleGoBack();
      } else if (e.key.toLowerCase() === 's' && currentItem) {
        handleToggleSave(currentItem.id);
      } else if (e.key.toLowerCase() === 'c' && currentItem) {
        navigator.clipboard
          ?.writeText(`“${currentItem.text}” — Orb of Perpetual Pondering`)
          .catch(() => {});
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeView,
    currentItem,
    handleGoBack,
    handlePonder,
    handleToggleSave,
    shareItem,
    showPrefs,
  ]);

  const isCurrentSaved = currentItem
    ? state.savedIds.includes(currentItem.id)
    : false;

  const isDark = state.preferences.theme === 'dark';
  const liquidGlassEnabled = state.preferences.liquidGlassEnabled;
  const animationsEnabled = state.preferences.animationsEnabled;

  return (
    <div
      className={`relative min-h-dvh flex flex-col bg-[#f7f5f0] dark:bg-[#080b14] text-slate-900 dark:text-[#f4f2ee] transition-colors duration-300 ${
        animationsEnabled ? '' : 'animations-off'
      }`}
    >
      <Starfield accentRgba={activeOrbTheme.glowRgba} />

      {/* Top Navigation Bar (strict 3-zone contract) */}
      <header
        className={`sticky top-0 z-30 h-[52px] md:h-[64px] border-b border-slate-900/[0.06] dark:border-white/[0.08] ${
          liquidGlassEnabled ? 'glass-bar' : 'matte-bar'
        }`}
      >
        <div className="h-full max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('ponder')}
            className="font-display text-lg sm:text-xl font-medium tracking-tight text-slate-900 dark:text-[#f4f2ee] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pondering Orb
          </button>

          {/* Zone 2: Desktop nav links */}
          <nav
            className="hidden md:flex items-center gap-8"
            aria-label="Primary navigation"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {item.id === 'saved' && state.savedIds.length > 0 && (
                    <span className="ml-1.5 font-mono tabular-nums text-[11px] opacity-70">
                      {state.savedIds.length}
                    </span>
                  )}
                  {active && (
                    <span
                      className="absolute left-0 right-0 -bottom-[20px] h-[2px] rounded-full transition-colors duration-500"
                      style={{ backgroundColor: activeOrbTheme.accentHex }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single contextual settings button */}
          <button
            type="button"
            onClick={() => setShowPrefs(true)}
            aria-label="Open settings"
            className={`inline-flex items-center justify-center gap-2 min-w-[40px] min-h-[40px] px-2.5 sm:px-3.5 rounded-xl text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              liquidGlassEnabled ? 'glass-pill-btn' : 'matte-btn'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 flex flex-col justify-center pb-20 md:pb-8">
        {activeView === 'ponder' && (
          <PonderView
            currentItem={currentItem}
            orbTheme={activeOrbTheme}
            totalItems={TOTAL_PONDERINGS}
            tapCount={tapCount}
            totalClicks={state.totalClicks}
            discoveredCount={state.discoveredIds.length}
            currentStreak={state.currentStreak}
            isSaved={isCurrentSaved}
            canGoBack={backStack.length > 0}
            typewriterEnabled={state.preferences.typewriterEnabled}
            liquidGlassEnabled={liquidGlassEnabled}
            animationsEnabled={animationsEnabled}
            isDark={isDark}
            onPonder={handlePonder}
            onGoBack={handleGoBack}
            onToggleSave={handleToggleSave}
            onOpenShare={(item) => setShareItem(item)}
            onOpenStats={() => setActiveView('stats')}
          />
        )}

        {activeView === 'saved' && (
          <SavedView
            items={PONDERINGS}
            savedIds={state.savedIds}
            liquidGlassEnabled={liquidGlassEnabled}
            isDark={isDark}
            onToggleSave={handleToggleSave}
            onOpenShare={(item) => setShareItem(item)}
            onGoToPonder={() => setActiveView('ponder')}
          />
        )}

        {activeView === 'stats' && (
          <StatsView
            items={PONDERINGS}
            orbTheme={activeOrbTheme}
            totalClicks={state.totalClicks}
            discoveredIds={state.discoveredIds}
            savedIds={state.savedIds}
            currentStreak={state.currentStreak}
            bestStreak={state.bestStreak}
            liquidGlassEnabled={liquidGlassEnabled}
            onGoToPonder={() => setActiveView('ponder')}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className={`md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-slate-900/[0.08] dark:border-white/[0.08] pb-safe ${
          liquidGlassEnabled ? 'glass-bar' : 'matte-bar'
        }`}
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-3 h-[60px]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center min-h-[44px] transition-colors cursor-pointer ${
                  active
                    ? 'text-[#5b4bc4] dark:text-[#b5a8f6]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-[20px] h-[20px]" />
                <span className="text-[10px] font-medium mt-1">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Milestone celebration toast */}
      {milestoneBanner !== null && (
        <div
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 px-5 py-3 rounded-2xl bg-slate-900 text-white dark:bg-[#f4f2ee] dark:text-[#080b14] shadow-xl text-sm font-medium animate-fade-up whitespace-nowrap"
          role="status"
        >
          Milestone unlocked · {milestoneBanner} unique ponderings discovered
        </div>
      )}

      {/* Share modal */}
      {shareItem && (
        <ShareModal
          item={shareItem}
          totalItems={TOTAL_PONDERINGS}
          liquidGlassEnabled={liquidGlassEnabled}
          onClose={() => setShareItem(null)}
        />
      )}

      {/* Settings modal */}
      {showPrefs && (
        <PreferencesModal
          preferences={state.preferences}
          onUpdate={handleUpdatePreferences}
          onResetProgress={handleResetProgress}
          onClose={() => setShowPrefs(false)}
        />
      )}
    </div>
  );
}
