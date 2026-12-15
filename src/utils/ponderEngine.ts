import {
  ORB_THEMES,
  type AppPreferences,
  type OrbTheme,
  type PersistedState,
  type PonderingItem,
} from '../types/pondering';

export const MILESTONES = [10, 25, 50, 100, 200, 300, 400, 500] as const;

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'dark',
  soundEnabled: true,
  soundStyle: 'random',
  typewriterEnabled: true,
  liquidGlassEnabled: true,
  animationsEnabled: true,
};

export function createInitialState(): PersistedState {
  return {
    totalClicks: 0,
    discoveredIds: [],
    savedIds: [],
    historyIds: [],
    currentStreak: 0,
    bestStreak: 0,
    lastActiveDate: null,
    preferences: { ...DEFAULT_PREFERENCES },
  };
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDaysBetweenDateKeys(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function computeNextStreak(
  lastActiveDate: string | null,
  currentStreak: number,
  bestStreak: number,
  todayKey: string = getLocalDateKey()
): { currentStreak: number; bestStreak: number; lastActiveDate: string } {
  if (!lastActiveDate) {
    return {
      currentStreak: 1,
      bestStreak: Math.max(bestStreak, 1),
      lastActiveDate: todayKey,
    };
  }

  const diffDays = getDaysBetweenDateKeys(lastActiveDate, todayKey);
  if (diffDays <= 0) {
    const safeCurrent = Math.max(currentStreak, 1);
    return {
      currentStreak: safeCurrent,
      bestStreak: Math.max(bestStreak, safeCurrent),
      lastActiveDate: diffDays < 0 ? lastActiveDate : todayKey,
    };
  }

  const nextCurrent = diffDays === 1 ? currentStreak + 1 : 1;
  return {
    currentStreak: nextCurrent,
    bestStreak: Math.max(bestStreak, nextCurrent),
    lastActiveDate: todayKey,
  };
}

export function pickNextPondering(
  items: readonly PonderingItem[],
  discoveredIds: readonly number[],
  excludeId: number | null,
  rng: () => number = Math.random
): PonderingItem | null {
  if (items.length === 0) return null;
  if (items.length === 1) return items[0];

  const discoveredSet = new Set(discoveredIds);
  const unseenPool = items.filter(
    (item) => !discoveredSet.has(item.id) && item.id !== excludeId
  );

  if (unseenPool.length > 0) {
    const index = Math.min(
      unseenPool.length - 1,
      Math.floor(rng() * unseenPool.length)
    );
    return unseenPool[index];
  }

  const nonRepeatPool = items.filter((item) => item.id !== excludeId);
  const pool = nonRepeatPool.length > 0 ? nonRepeatPool : items;
  const index = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[index];
}

export function pickNextOrbThemeIndex(
  currentIndex: number,
  rng: () => number = Math.random
): number {
  if (ORB_THEMES.length <= 1) return 0;
  const offset = 1 + Math.floor(rng() * (ORB_THEMES.length - 1));
  return (currentIndex + offset) % ORB_THEMES.length;
}

export function getOrbThemeForItem(
  itemId: number | null,
  fallbackIndex = 0
): OrbTheme {
  if (itemId === null) {
    return ORB_THEMES[fallbackIndex % ORB_THEMES.length];
  }
  return ORB_THEMES[(itemId - 1) % ORB_THEMES.length];
}

export function getMilestoneReached(
  previousDiscoveredCount: number,
  nextDiscoveredCount: number
): number | null {
  for (const milestone of MILESTONES) {
    if (
      previousDiscoveredCount < milestone &&
      nextDiscoveredCount >= milestone
    ) {
      return milestone;
    }
  }
  return null;
}

export function sanitizePersistedState(
  raw: unknown,
  validIds: ReadonlySet<number>
): PersistedState {
  const fallback = createInitialState();
  if (!raw || typeof raw !== 'object') return fallback;

  const obj = raw as Record<string, unknown>;
  const sanitizeIdList = (value: unknown): number[] => {
    if (!Array.isArray(value)) return [];
    const unique = new Set<number>();
    for (const entry of value) {
      if (typeof entry === 'number' && validIds.has(entry)) {
        unique.add(entry);
      }
    }
    return Array.from(unique);
  };

  const prefsObj =
    obj.preferences && typeof obj.preferences === 'object'
      ? (obj.preferences as Record<string, unknown>)
      : {};

  const soundStyle = prefsObj.soundStyle;
  const validSoundStyles = new Set(['chime', 'harp', 'bell', 'random']);

  return {
    totalClicks:
      typeof obj.totalClicks === 'number' && Number.isFinite(obj.totalClicks)
        ? Math.max(0, Math.floor(obj.totalClicks))
        : 0,
    discoveredIds: sanitizeIdList(obj.discoveredIds),
    savedIds: sanitizeIdList(obj.savedIds),
    historyIds: sanitizeIdList(obj.historyIds).slice(0, 60),
    currentStreak:
      typeof obj.currentStreak === 'number' && Number.isFinite(obj.currentStreak)
        ? Math.max(0, Math.floor(obj.currentStreak))
        : 0,
    bestStreak:
      typeof obj.bestStreak === 'number' && Number.isFinite(obj.bestStreak)
        ? Math.max(0, Math.floor(obj.bestStreak))
        : 0,
    lastActiveDate:
      typeof obj.lastActiveDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(obj.lastActiveDate)
        ? obj.lastActiveDate
        : null,
    preferences: {
      theme: prefsObj.theme === 'light' ? 'light' : 'dark',
      soundEnabled:
        typeof prefsObj.soundEnabled === 'boolean'
          ? prefsObj.soundEnabled
          : DEFAULT_PREFERENCES.soundEnabled,
      soundStyle:
        typeof soundStyle === 'string' && validSoundStyles.has(soundStyle)
          ? (soundStyle as AppPreferences['soundStyle'])
          : DEFAULT_PREFERENCES.soundStyle,
      typewriterEnabled:
        typeof prefsObj.typewriterEnabled === 'boolean'
          ? prefsObj.typewriterEnabled
          : DEFAULT_PREFERENCES.typewriterEnabled,
      liquidGlassEnabled:
        typeof prefsObj.liquidGlassEnabled === 'boolean'
          ? prefsObj.liquidGlassEnabled
          : DEFAULT_PREFERENCES.liquidGlassEnabled,
      animationsEnabled:
        typeof prefsObj.animationsEnabled === 'boolean'
          ? prefsObj.animationsEnabled
          : DEFAULT_PREFERENCES.animationsEnabled,
    },
  };
}

export function formatDailyNumber(id: number, total: number): string {
  const padWidth = String(total).length;
  return `#${String(id).padStart(padWidth, '0')} of ${total}`;
}
