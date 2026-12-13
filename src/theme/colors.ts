import { useColorScheme } from 'react-native';
import { useHydrationStore } from '../store/hydrationStore';
import { matte } from './tokens';

export interface SippPalette {
  mode: 'light' | 'dark';
  background: string;
  surface: string;
  surfaceRaised: string;
  glass: string;
  glassBorder: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  accent: string;
  accentSoft: string;
  line: string;
  danger: string;
  shadow: string;
}

export const palettes: Record<'light' | 'dark', SippPalette> = {
  light: {
    ...matte,
    danger: '#AD583D',
    mode: 'light',
    surfaceRaised: '#F0F3F2',
    glass: matte.surface,
    glassBorder: matte.line,
    inkFaint: '#849096',
    accent: '#4A8BAE',
    accentSoft: '#DCEBF3',
    shadow: 'transparent',
  },
  dark: {
    mode: 'dark',
    background: '#131B20',
    surface: '#1C272E',
    surfaceRaised: '#273A46',
    glass: '#1C272E',
    glassBorder: '#33434B',
    ink: '#F3F6F6',
    inkMuted: '#B5C2CA',
    inkFaint: '#93A6B0',
    accent: '#86B8D4',
    accentSoft: '#294657',
    line: '#33434B',
    danger: '#ECA88C',
    shadow: 'transparent',
  },
};
export function useSippTheme(): SippPalette {
  const preference = useHydrationStore((state) => state.theme);
  const systemScheme = useColorScheme();
  const mode =
    preference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : preference;
  return palettes[mode];
}
