export type PonderingKind = 'Fact' | 'Thought' | 'Absurdity';

export interface PonderingItem {
  id: number;
  text: string;
  kind: PonderingKind;
  emoji: string;
}

export interface OrbTheme {
  id: string;
  name: string;
  accentHex: string;
  lightAccentHex: string;
  orbCore: string;
  orbMid: string;
  orbEdge: string;
  glowRgba: string;
  nebulaSecondary: string;
}

export const ORB_THEMES: readonly OrbTheme[] = [
  {
    id: 'astral',
    name: 'Astral Prism',
    accentHex: '#a594f9',
    lightAccentHex: '#5b4bc4',
    orbCore: '#fbfaff',
    orbMid: '#a796f8',
    orbEdge: '#39287d',
    glowRgba: 'rgba(165, 148, 249, 0.48)',
    nebulaSecondary: '#5eead4',
  },
  {
    id: 'aurora',
    name: 'Aurora Jade',
    accentHex: '#6ee7b7',
    lightAccentHex: '#1f7a58',
    orbCore: '#f4fffb',
    orbMid: '#5fd4ac',
    orbEdge: '#145343',
    glowRgba: 'rgba(110, 231, 183, 0.44)',
    nebulaSecondary: '#7dd3fc',
  },
  {
    id: 'solaris',
    name: 'Solar Amber',
    accentHex: '#f6c873',
    lightAccentHex: '#9d6b16',
    orbCore: '#fffdf4',
    orbMid: '#ebb760',
    orbEdge: '#784614',
    glowRgba: 'rgba(246, 200, 115, 0.44)',
    nebulaSecondary: '#fb7185',
  },
  {
    id: 'cerulean',
    name: 'Abyssal Tide',
    accentHex: '#7dd3fc',
    lightAccentHex: '#1e649c',
    orbCore: '#f5fbff',
    orbMid: '#64b9eb',
    orbEdge: '#184473',
    glowRgba: 'rgba(125, 211, 252, 0.46)',
    nebulaSecondary: '#c084fc',
  },
  {
    id: 'nebula',
    name: 'Rose Nebula',
    accentHex: '#f0a6ca',
    lightAccentHex: '#9b4372',
    orbCore: '#fff7fb',
    orbMid: '#df8bb8',
    orbEdge: '#6e2650',
    glowRgba: 'rgba(240, 166, 202, 0.44)',
    nebulaSecondary: '#93c5fd',
  },
  {
    id: 'ember',
    name: 'Copper Dawn',
    accentHex: '#f1a783',
    lightAccentHex: '#a3502b',
    orbCore: '#fff8f4',
    orbMid: '#e3946f',
    orbEdge: '#733018',
    glowRgba: 'rgba(241, 167, 131, 0.44)',
    nebulaSecondary: '#fde047',
  },
  {
    id: 'glacier',
    name: 'Silver Eclipse',
    accentHex: '#cbd5e1',
    lightAccentHex: '#475569',
    orbCore: '#ffffff',
    orbMid: '#94a3b8',
    orbEdge: '#273549',
    glowRgba: 'rgba(203, 213, 225, 0.42)',
    nebulaSecondary: '#818cf8',
  },
] as const;

export type AppView = 'ponder' | 'saved' | 'stats';

export type SoundStyle = 'chime' | 'harp' | 'bell' | 'random';

export interface AppPreferences {
  theme: 'dark' | 'light';
  soundEnabled: boolean;
  soundStyle: SoundStyle;
  typewriterEnabled: boolean;
  liquidGlassEnabled: boolean;
  animationsEnabled: boolean;
}

export interface PersistedState {
  totalClicks: number;
  discoveredIds: number[];
  savedIds: number[];
  historyIds: number[];
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: string | null; // YYYY-MM-DD local date
  preferences: AppPreferences;
}
