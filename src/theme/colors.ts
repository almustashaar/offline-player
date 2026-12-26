import { ThemeMode } from '../types';

export interface ThemeColors {
  bg: string;
  surface: string;
  surface2: string;
  surface3: string;
  card: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  danger: string;
  dangerSoft: string;
  success: string;
  warning: string;
  tabBar: string;
  overlay: string;
  isDark: boolean;
}

export const DARK_THEME: ThemeColors = {
  bg: '#09090D',
  surface: '#121218',
  surface2: '#1A1A23',
  surface3: '#242430',
  card: '#14141B',
  border: 'rgba(255, 255, 255, 0.08)',
  text: '#F7F7FA',
  textSecondary: '#A8A8B8',
  textMuted: '#6E6E80',
  accent: '#FA2D48',
  accentSoft: 'rgba(250, 45, 72, 0.16)',
  accentText: '#FFFFFF',
  danger: '#FF453A',
  dangerSoft: 'rgba(255, 69, 58, 0.14)',
  success: '#30D158',
  warning: '#FFD60A',
  tabBar: 'rgba(16, 16, 22, 0.96)',
  overlay: 'rgba(0, 0, 0, 0.65)',
  isDark: true,
};

export const LIGHT_THEME: ThemeColors = {
  bg: '#F4F4F8',
  surface: '#FFFFFF',
  surface2: '#EFEFF4',
  surface3: '#E4E4EC',
  card: '#FFFFFF',
  border: 'rgba(0, 0, 0, 0.08)',
  text: '#111118',
  textSecondary: '#555568',
  textMuted: '#88889A',
  accent: '#FA2D48',
  accentSoft: 'rgba(250, 45, 72, 0.11)',
  accentText: '#FFFFFF',
  danger: '#E53935',
  dangerSoft: 'rgba(229, 57, 53, 0.1)',
  success: '#16A34A',
  warning: '#D97706',
  tabBar: 'rgba(255, 255, 255, 0.96)',
  overlay: 'rgba(0, 0, 0, 0.45)',
  isDark: false,
};

export function getTheme(mode: ThemeMode): ThemeColors {
  return mode === 'light' ? LIGHT_THEME : DARK_THEME;
}

export const ARTWORK_GRADIENTS: [string, string][] = [
  ['#FA2D48', '#FF6B4A'],
  ['#5E5CE6', '#BF5AF2'],
  ['#0A84FF', '#30D158'],
  ['#FF9F0A', '#FF375F'],
  ['#64D2FF', '#5E5CE6'],
  ['#30D158', '#00C7BE'],
  ['#FF375F', '#9B51E0'],
  ['#FF6B6B', '#FFD93D'],
];

export const FOLDER_COLORS = [
  '#FA2D48',
  '#0A84FF',
  '#30D158',
  '#FF9F0A',
  '#BF5AF2',
  '#64D2FF',
];

export function pickGradient(seed: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return ARTWORK_GRADIENTS[hash % ARTWORK_GRADIENTS.length];
}
