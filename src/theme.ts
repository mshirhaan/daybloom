import { useColorScheme } from 'react-native';
import { useStore } from './store';

export const TASK_COLORS = {
  coral: '#FF6B5B',
  amber: '#FFAA1F',
  mint: '#22C08A',
  sky: '#3A9EF5',
  violet: '#8B6CF6',
  pink: '#F0599E',
  teal: '#15B3AC',
  slate: '#7C8698',
} as const;
export type ColorKey = keyof typeof TASK_COLORS;
export const COLOR_KEYS = Object.keys(TASK_COLORS) as ColorKey[];

const light = {
  dark: false,
  bg: '#F6F5F0',
  surface: '#FFFFFF',
  surfaceAlt: '#F0EDE8',
  text: '#1D1B26',
  textSoft: '#4A4757',
  muted: '#9591A1',
  line: '#E9E5DF',
  primary: '#0E9F7E',
  primaryText: '#FFFFFF',
  gold: '#C99A2E',
  gradient: ['#1DB58E', '#0E9077', '#0B6E6E'] as readonly [string, string, string],
  overlay: 'rgba(20,18,30,0.38)',
  danger: '#E5484D',
};

const dark: typeof light = {
  dark: true,
  bg: '#111017',
  surface: '#1B1A23',
  surfaceAlt: '#25232F',
  text: '#F4F2F8',
  textSoft: '#C9C5D3',
  muted: '#878396',
  line: '#2A2834',
  primary: '#2CC59A',
  primaryText: '#FFFFFF',
  gold: '#F2C760',
  gradient: ['#1DB58E', '#0E9077', '#0B6E6E'] as const,
  overlay: 'rgba(0,0,0,0.55)',
  danger: '#FF6369',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  const system = useColorScheme();
  const { settings } = useStore();
  const mode = settings.theme === 'system' ? system ?? 'light' : settings.theme;
  return mode === 'dark' ? dark : light;
}

/** Soft tinted background for a task color. */
export function tint(hex: string, t: Theme, strength = 1) {
  const a = Math.round((t.dark ? 0.22 : 0.14) * strength * 255)
    .toString(16)
    .padStart(2, '0');
  return hex + a;
}

export const F = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};
