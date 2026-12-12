import { useColorScheme } from 'react-native';
import { useHydrationStore } from '../store/hydrationStore';
import type { DrinkType } from '../store/hydrationMath';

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
    mode: 'light', background: '#F4F8F7', surface: '#FFFFFF', surfaceRaised: '#FFFFFF',
    glass: 'rgba(255,255,255,0.76)', glassBorder: 'rgba(255,255,255,0.90)',
    ink: '#112B2A', inkMuted: '#718482', inkFaint: '#A4B2B0', accent: '#168C79',
    accentSoft: '#DDF3EC', line: '#E6EEEB', danger: '#E06464', shadow: '#133A3218',
  },
  dark: {
    mode: 'dark', background: '#000000', surface: '#080A0A', surfaceRaised: '#101313',
    glass: 'rgba(20,25,25,0.72)', glassBorder: 'rgba(255,255,255,0.11)',
    ink: '#F3FAF8', inkMuted: '#9AA9A6', inkFaint: '#64716F', accent: '#54D6B5',
    accentSoft: '#103B31', line: '#202625', danger: '#FF7777', shadow: '#00000080',
  },
};

export const DRINK_GRADIENTS: Record<DrinkType, [string, string, string]> = {
  Water: ['#58D8F4', '#249BD3', '#1967B7'],
  Milk: ['#FFF6DD', '#E8C99D', '#C9976B'],
  Electrolytes: ['#FFE77A', '#F5A843', '#F06B53'],
  Tea: ['#BCE97A', '#68B887', '#378C79'],
  Coffee: ['#D59B68', '#9B6448', '#654231'],
};

export function useSippTheme(): SippPalette {
  const preference = useHydrationStore((state) => state.theme);
  const systemScheme = useColorScheme();
  const mode = preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
  return palettes[mode];
}
