/**
 * =========================================================================
 * UNIFIED THEME & DISPLAY STORE — TBS UNIFIED v5.0
 * =========================================================================
 * Combines index.html's 5 Brand Presets + Custom Color (--tbs-* CSS vars)
 * WITH v4-unified's Dark Mode + 4 Font Families + Font Scale + Audio Mute
 * Synced live across index.html & ALL 6 sub-apps via BroadcastChannel!
 * =========================================================================
 */

import { create } from 'zustand';
import { publishBusEvent, subscribeBusEvents } from '@core/sync-bus';

export type DisplayMode = 'light' | 'dark';
export type FontFamily = 'vietnam' | 'times' | 'montserrat' | 'baloo';
export type PortalThemeKey = 'sky-light' | 'navy-classic' | 'emerald-mint' | 'indigo-violet' | 'teal-ocean' | 'custom';
export type PaletteName = 'indigo' | 'ocean' | 'emerald' | 'gold' | 'rose' | 'violet';

export interface PortalThemePreset {
  name: string;
  swatch: string;
  palette: PaletteName;
  vars: Record<string, string>;
}

export const PORTAL_THEME_PRESETS: Record<Exclude<PortalThemeKey, 'custom'>, PortalThemePreset> = {
  'sky-light': {
    name: 'Xanh dương nhạt',
    swatch: '#38bdf8',
    palette: 'ocean',
    vars: {
      '--page-bg': '#eef7ff',
      '--grid-color': 'rgba(14, 165, 233, 0.085)',
      '--tbs-50': '#f0f9ff',
      '--tbs-100': '#e0f2fe',
      '--tbs-200': '#bae6fd',
      '--tbs-500': '#0ea5e9',
      '--tbs-600': '#0284c7',
      '--tbs-700': '#0369a1',
      '--tbs-800': '#075985',
      '--tbs-900': '#0c4a6e',
      '--tbs-950': '#082f49',
      '--hero-s1': 'rgba(8, 56, 94, 0.86)',
      '--hero-s2': 'rgba(3, 105, 161, 0.70)',
      '--hero-s3': 'rgba(14, 165, 233, 0.28)',
      '--hero-s4': 'rgba(12, 74, 110, 0.10)',
      '--header-border': 'rgba(186, 230, 253, 0.9)',
    },
  },
  'navy-classic': {
    name: 'Xanh Navy đậm',
    swatch: '#1d4ed8',
    palette: 'indigo',
    vars: {
      '--page-bg': '#f4f7fb',
      '--grid-color': 'rgba(30, 64, 175, 0.048)',
      '--tbs-50': '#eff6ff',
      '--tbs-100': '#dbeafe',
      '--tbs-200': '#bfdbfe',
      '--tbs-500': '#2563eb',
      '--tbs-600': '#1d4ed8',
      '--tbs-700': '#1e40af',
      '--tbs-800': '#172e66',
      '--tbs-900': '#0b1e44',
      '--tbs-950': '#07142e',
      '--hero-s1': 'rgba(7, 20, 46, 0.92)',
      '--hero-s2': 'rgba(11, 30, 68, 0.78)',
      '--hero-s3': 'rgba(15, 38, 84, 0.42)',
      '--hero-s4': 'rgba(11, 30, 68, 0.14)',
      '--header-border': 'rgba(203, 213, 225, 0.85)',
    },
  },
  'emerald-mint': {
    name: 'Xanh Ngọc bích',
    swatch: '#10b981',
    palette: 'emerald',
    vars: {
      '--page-bg': '#eefcf6',
      '--grid-color': 'rgba(16, 185, 129, 0.075)',
      '--tbs-50': '#ecfdf5',
      '--tbs-100': '#d1fae5',
      '--tbs-200': '#a7f3d0',
      '--tbs-500': '#10b981',
      '--tbs-600': '#059669',
      '--tbs-700': '#047857',
      '--tbs-800': '#065f46',
      '--tbs-900': '#064e3b',
      '--tbs-950': '#022c22',
      '--hero-s1': 'rgba(6, 78, 59, 0.88)',
      '--hero-s2': 'rgba(4, 120, 87, 0.70)',
      '--hero-s3': 'rgba(16, 185, 129, 0.28)',
      '--hero-s4': 'rgba(6, 78, 59, 0.10)',
      '--header-border': 'rgba(167, 243, 208, 0.9)',
    },
  },
  'indigo-violet': {
    name: 'Tím Chàm hiện đại',
    swatch: '#6366f1',
    palette: 'violet',
    vars: {
      '--page-bg': '#f2f3ff',
      '--grid-color': 'rgba(99, 102, 241, 0.07)',
      '--tbs-50': '#eef2ff',
      '--tbs-100': '#e0e7ff',
      '--tbs-200': '#c7d2fe',
      '--tbs-500': '#6366f1',
      '--tbs-600': '#4f46e5',
      '--tbs-700': '#4338ca',
      '--tbs-800': '#3730a3',
      '--tbs-900': '#312e81',
      '--tbs-950': '#1e1b4b',
      '--hero-s1': 'rgba(30, 27, 75, 0.90)',
      '--hero-s2': 'rgba(55, 48, 163, 0.72)',
      '--hero-s3': 'rgba(99, 102, 241, 0.30)',
      '--hero-s4': 'rgba(30, 27, 75, 0.12)',
      '--header-border': 'rgba(199, 210, 254, 0.9)',
    },
  },
  'teal-ocean': {
    name: 'Xanh Lam biển',
    swatch: '#14b8a6',
    palette: 'ocean',
    vars: {
      '--page-bg': '#eefcfb',
      '--grid-color': 'rgba(20, 184, 166, 0.08)',
      '--tbs-50': '#f0fdfa',
      '--tbs-100': '#ccfbf1',
      '--tbs-200': '#99f6e4',
      '--tbs-500': '#14b8a6',
      '--tbs-600': '#0d9488',
      '--tbs-700': '#0f766e',
      '--tbs-800': '#115e59',
      '--tbs-900': '#134e4a',
      '--tbs-950': '#042f2e',
      '--hero-s1': 'rgba(19, 78, 74, 0.88)',
      '--hero-s2': 'rgba(15, 118, 110, 0.70)',
      '--hero-s3': 'rgba(20, 184, 166, 0.28)',
      '--hero-s4': 'rgba(19, 78, 74, 0.10)',
      '--header-border': 'rgba(153, 246, 228, 0.9)',
    },
  },
};

const SCALES = [0.85, 1.0, 1.15, 1.3, 1.5];

function hexToRgb(hex: string) {
  const clean = String(hex || '#0284c7').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 2, g: 132, b: 199 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function mixColor(rgb: { r: number; g: number; b: number }, target: { r: number; g: number; b: number }, weight: number) {
  const r = Math.round(rgb.r * (1 - weight) + target.r * weight);
  const g = Math.round(rgb.g * (1 - weight) + target.g * weight);
  const b = Math.round(rgb.b * (1 - weight) + target.b * weight);
  return `rgb(${r}, ${g}, ${b})`;
}

interface ThemeState {
  displayMode: DisplayMode;
  fontFamily: FontFamily;
  fontScale: number;
  palette: PaletteName;
  portalTheme: PortalThemeKey;
  customColor: string;
  muted: boolean;
  setDisplayMode: (mode: DisplayMode) => void;
  toggleDarkMode: () => void;
  setFontFamily: (font: FontFamily) => void;
  setFontScale: (scale: number) => void;
  stepFontScale: (delta: number) => void;
  setPalette: (palette: PaletteName) => void;
  setPortalTheme: (theme: PortalThemeKey) => void;
  setCustomColor: (hex: string) => void;
  toggleMuted: () => void;
  hydrateDom: () => void;
  refreshFromStorage: () => void;
}

function readLS(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function applyDom(
  state: Pick<ThemeState, 'displayMode' | 'fontFamily' | 'fontScale' | 'palette' | 'portalTheme' | 'customColor'>
) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-display-mode', state.displayMode);
  root.setAttribute('data-theme', state.displayMode);
  root.setAttribute('data-font', state.fontFamily);
  root.setAttribute('data-palette', state.palette);
  root.style.setProperty('--app-font-scale', String(state.fontScale));

  // Apply --tbs-* color variables matching index.html!
  const white = { r: 255, g: 255, b: 255 };
  const dark = { r: 10, g: 20, b: 36 };
  if (state.portalTheme === 'custom') {
    const rgb = hexToRgb(state.customColor);
    const vars: Record<string, string> = {
      '--page-bg': state.displayMode === 'dark' ? '#0b1120' : mixColor(rgb, white, 0.93),
      '--grid-color': `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.08)`,
      '--tbs-50': mixColor(rgb, white, 0.92),
      '--tbs-100': mixColor(rgb, white, 0.84),
      '--tbs-200': mixColor(rgb, white, 0.68),
      '--tbs-500': mixColor(rgb, white, 0.12),
      '--tbs-600': `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
      '--tbs-700': mixColor(rgb, dark, 0.18),
      '--tbs-800': mixColor(rgb, dark, 0.36),
      '--tbs-900': mixColor(rgb, dark, 0.54),
      '--tbs-950': mixColor(rgb, dark, 0.72),
      '--hero-s1': `rgba(${Math.round(rgb.r * 0.25)}, ${Math.round(rgb.g * 0.25)}, ${Math.round(rgb.b * 0.28)}, 0.88)`,
      '--hero-s2': `rgba(${Math.round(rgb.r * 0.45)}, ${Math.round(rgb.g * 0.45)}, ${Math.round(rgb.b * 0.5)}, 0.70)`,
      '--hero-s3': `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.26)`,
      '--hero-s4': `rgba(${Math.round(rgb.r * 0.25)}, ${Math.round(rgb.g * 0.25)}, ${Math.round(rgb.b * 0.28)}, 0.10)`,
      '--header-border': `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.25)`,
    };
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
  } else {
    const preset = PORTAL_THEME_PRESETS[state.portalTheme] || PORTAL_THEME_PRESETS['sky-light'];
    Object.entries(preset.vars).forEach(([k, v]) => {
      if (k === '--page-bg' && state.displayMode === 'dark') {
        root.style.setProperty(k, '#0b1120');
      } else {
        root.style.setProperty(k, v);
      }
    });
  }
}

function loadThemeSnapshot() {
  return {
    displayMode: (readLS('appDisplayMode', 'light') === 'dark' ? 'dark' : 'light') as DisplayMode,
    fontFamily: (readLS('appFontFamily', 'vietnam') as FontFamily) || 'vietnam',
    fontScale: parseFloat(readLS('appFontScale', '1.0')) || 1.0,
    palette: (readLS('tbsPalette', 'ocean') as PaletteName) || 'ocean',
    portalTheme: (readLS('tbsPortalTheme', 'sky-light') as PortalThemeKey) || 'sky-light',
    customColor: readLS('tbsCustomColor', '#0284c7'),
    muted: readLS('tbsMuted', 'false') === 'true',
  };
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  ...loadThemeSnapshot(),

  setDisplayMode: (displayMode) => {
    try {
      localStorage.setItem('appDisplayMode', displayMode);
      localStorage.setItem('gfe_theme', displayMode);
    } catch {}
    set({ displayMode });
    applyDom({ ...get(), displayMode });
    publishBusEvent({ type: 'THEME_CHANGED', at: Date.now() });
  },

  toggleDarkMode: () => {
    const next = get().displayMode === 'dark' ? 'light' : 'dark';
    get().setDisplayMode(next);
  },

  setFontFamily: (fontFamily) => {
    try {
      localStorage.setItem('appFontFamily', fontFamily);
    } catch {}
    set({ fontFamily });
    applyDom({ ...get(), fontFamily });
    publishBusEvent({ type: 'THEME_CHANGED', at: Date.now() });
  },

  setFontScale: (fontScale) => {
    const clamped = Math.max(0.85, Math.min(1.5, fontScale));
    try {
      localStorage.setItem('appFontScale', String(clamped));
    } catch {}
    set({ fontScale: clamped });
    applyDom({ ...get(), fontScale: clamped });
    publishBusEvent({ type: 'THEME_CHANGED', at: Date.now() });
  },

  stepFontScale: (delta) => {
    const cur = get().fontScale;
    let idx = SCALES.findIndex((s) => Math.abs(s - cur) < 0.05);
    if (idx < 0) idx = 1;
    const nextIdx = Math.max(0, Math.min(SCALES.length - 1, idx + delta));
    get().setFontScale(SCALES[nextIdx]);
  },

  setPalette: (palette) => {
    try {
      localStorage.setItem('tbsPalette', palette);
    } catch {}
    set({ palette });
    applyDom({ ...get(), palette });
    publishBusEvent({ type: 'THEME_CHANGED', at: Date.now() });
  },

  setPortalTheme: (portalTheme) => {
    const matchedPalette =
      portalTheme !== 'custom' && PORTAL_THEME_PRESETS[portalTheme]
        ? PORTAL_THEME_PRESETS[portalTheme].palette
        : get().palette;
    try {
      localStorage.setItem('tbsPortalTheme', portalTheme);
      localStorage.setItem('tbsPalette', matchedPalette);
    } catch {}
    set({ portalTheme, palette: matchedPalette });
    applyDom({ ...get(), portalTheme, palette: matchedPalette });
    publishBusEvent({ type: 'THEME_CHANGED', at: Date.now() });
  },

  setCustomColor: (customColor) => {
    try {
      localStorage.setItem('tbsPortalTheme', 'custom');
      localStorage.setItem('tbsCustomColor', customColor);
    } catch {}
    set({ portalTheme: 'custom', customColor });
    applyDom({ ...get(), portalTheme: 'custom', customColor });
    publishBusEvent({ type: 'THEME_CHANGED', at: Date.now() });
  },

  toggleMuted: () => {
    const next = !get().muted;
    try {
      localStorage.setItem('tbsMuted', String(next));
    } catch {}
    set({ muted: next });
    publishBusEvent({ type: 'THEME_CHANGED', at: Date.now() });
  },

  hydrateDom: () => applyDom(get()),

  refreshFromStorage: () => {
    const snap = loadThemeSnapshot();
    set(snap);
    applyDom(snap);
  },
}));

if (typeof window !== 'undefined') {
  subscribeBusEvents((evt) => {
    if (evt.type === 'THEME_CHANGED') {
      useThemeStore.getState().refreshFromStorage();
    }
  });
}
