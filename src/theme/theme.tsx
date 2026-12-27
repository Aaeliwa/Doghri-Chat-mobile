// Light / dark palettes (the Kotlin app's brand colours, refreshed) and the theme switch.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { getThemeMode, setThemeMode, ThemeMode } from '../storage/prefs';

export interface Palette {
  dark: boolean;
  bg: string; bgSoft: string; surface: string; surfaceAlt: string; border: string; borderStrong: string;
  text: string; textSoft: string; textFaint: string;
  brand: string; onBrand: string; onBrandSoft: string; gold: string; nav: string;
  primary: string; primaryStrong: string; onPrimary: string;
  bubbleSelf: string; bubbleSelfText: string; bubbleSelfMeta: string;
  bubbleOther: string; bubbleOtherText: string; bubbleOtherMeta: string; sender: string;
  input: string; whatsapp: string; danger: string; dangerSoft: string; editBanner: string; editBannerText: string;
  codeBg: string; shadow: string; ok: string; okSoft: string;
}

// ZOHR LAB WEB colours (assets/css/theme.css): dark top bar with the gold line, cream or
// charcoal background, gold-brown accent, blue for names.
const light: Palette = {
  dark: false,
  bg: '#FFF6E5', bgSoft: '#FDF0D6', surface: '#FFFFFF', surfaceAlt: '#F8F4EC', border: '#E6DCCB', borderStrong: '#D4C7B0',
  text: '#222222', textSoft: '#5B5B5B', textFaint: '#7A7466',
  brand: '#222222', onBrand: '#FFFFFF', onBrandSoft: '#C9C9C9', gold: '#FBC248', nav: '#0E94E1',
  primary: '#936D1C', primaryStrong: '#7A5912', onPrimary: '#FFFFFF',
  bubbleSelf: '#936D1C', bubbleSelfText: '#FFFFFF', bubbleSelfMeta: '#F3E2BD',
  bubbleOther: '#FFFFFF', bubbleOtherText: '#222222', bubbleOtherMeta: '#7A7466', sender: '#0A70AB',
  input: '#F8F4EC', whatsapp: '#25D366', danger: '#B91C1C', dangerSoft: '#FEE2E2',
  editBanner: '#FEF3C7', editBannerText: '#B45309', codeBg: 'rgba(147,109,28,0.13)', shadow: '#3C280A', ok: '#15803D', okSoft: '#DCFCE7',
};

const dark: Palette = {
  dark: true,
  bg: '#161616', bgSoft: '#1C1C1C', surface: '#222222', surfaceAlt: '#2A2A2A', border: '#363636', borderStrong: '#4A4A4A',
  text: '#F0F0F0', textSoft: '#C9C9C9', textFaint: '#9C9C9C',
  brand: '#111111', onBrand: '#F0F0F0', onBrandSoft: '#9C9C9C', gold: '#FBC248', nav: '#0A6EA8',
  primary: '#D4A851', primaryStrong: '#E3BB68', onPrimary: '#1A1408',
  bubbleSelf: '#7A5912', bubbleSelfText: '#FFF7E6', bubbleSelfMeta: '#EBD3A0',
  bubbleOther: '#2A2A2A', bubbleOtherText: '#F0F0F0', bubbleOtherMeta: '#9C9C9C', sender: '#FBC248',
  input: '#2A2A2A', whatsapp: '#25D366', danger: '#F87171', dangerSoft: 'rgba(248,113,113,0.14)',
  editBanner: 'rgba(251,191,36,0.14)', editBannerText: '#FBBF24', codeBg: 'rgba(212,168,81,0.18)', shadow: '#000000', ok: '#4ADE80', okSoft: 'rgba(34,197,94,0.14)',
};

interface ThemeCtx { c: Palette; mode: ThemeMode; toggle: () => void; setMode: (m: ThemeMode) => void }
const Ctx = createContext<ThemeCtx>({ c: light, mode: 'system', toggle: () => undefined, setMode: () => undefined });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  useEffect(() => { getThemeMode().then(setModeState); }, []);
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const value = useMemo<ThemeCtx>(() => ({
    c: isDark ? dark : light,
    mode,
    setMode: (m) => { setModeState(m); setThemeMode(m); },
    // like the Kotlin ThemeHelper: switch to the opposite of what is showing now
    toggle: () => { const m: ThemeMode = isDark ? 'light' : 'dark'; setModeState(m); setThemeMode(m); },
  }), [isDark, mode]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
