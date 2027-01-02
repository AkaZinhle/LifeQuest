import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setActiveStyle } from '../constants/theme';

// ─── Theme Token Shape ────────────────────────────────────────────────────────
export interface ThemeTokens {
  // Backgrounds
  bgPrimary:       string;   // Main app background
  bgPanel:         string;   // Glass panel surface (semi-transparent)
  bgPanelBorder:   string;   // Panel border
  bgCard:          string;   // Card / list item surface
  bgOverlay:       string;   // Modal scrim

  // Accent colours
  accentGold:      string;   // Active states, XP bar fill, dividers
  accentGoldDim:   string;   // Inactive gold elements
  accentGreen:     string;   // Completion / XP particle base colour
  accentGreenDim:  string;   // Habit progress bar tint
  accentRed:       string;   // Overdue / error states
  accentPurple:    string;   // Highlights, avatar border

  // Text
  textPrimary:     string;
  textSecondary:   string;
  textMuted:       string;
  textOnAccent:    string;   // Text on gold/coloured backgrounds

  // Interactive
  interactive:     string;   // Tappable element default
  interactiveHover: string;

  // Particles
  particleColors:  string[]; // Array of green shades for XP burst
}

<<<<<<< Updated upstream
// ─── Built-in Themes ─────────────────────────────────────────────────────────
export const THEMES: Record<string, ThemeTokens> = {

  default: {
    bgPrimary:        '#1E1F3A',
    bgPanel:          'rgba(42,43,74,0.85)',
    bgPanelBorder:    'rgba(180,160,255,0.15)',
    bgCard:           'rgba(52,53,90,0.9)',
    bgOverlay:        'rgba(10,10,25,0.7)',
    accentGold:       '#F4C542',
    accentGoldDim:    '#8A7028',
    accentGreen:      '#72D97A',
    accentGreenDim:   '#2A5E30',
    accentRed:        '#E05C6A',
    accentPurple:     '#9B79F0',
    textPrimary:      '#F0EEFF',
    textSecondary:    '#B8B0D8',
    textMuted:        '#6B6490',
    textOnAccent:     '#1A1628',
    interactive:      '#7C83FD',
    interactiveHover: '#9EA3FF',
    particleColors:   ['#72D97A', '#A8F0AE', '#4FC057', '#C8F7CB', '#2E9E38'],
  },

  midnight: {
    bgPrimary:        '#0D0D1A',
    bgPanel:          'rgba(18,18,40,0.9)',
    bgPanelBorder:    'rgba(100,80,200,0.2)',
    bgCard:           'rgba(22,22,48,0.95)',
    bgOverlay:        'rgba(0,0,10,0.75)',
    accentGold:       '#FFD700',
    accentGoldDim:    '#7A6500',
    accentGreen:      '#50FA7B',
    accentGreenDim:   '#1A5E30',
    accentRed:        '#FF5555',
    accentPurple:     '#BD93F9',
    textPrimary:      '#F8F8F2',
    textSecondary:    '#BFBFBF',
    textMuted:        '#6272A4',
    textOnAccent:     '#0D0D1A',
    interactive:      '#8BE9FD',
    interactiveHover: '#B0F0FF',
    particleColors:   ['#50FA7B', '#69FF95', '#36C25A', '#B0FFD0', '#27943F'],
  },

  rosegold: {
    bgPrimary:        '#2A1F2E',
    bgPanel:          'rgba(60,40,55,0.85)',
    bgPanelBorder:    'rgba(220,150,170,0.2)',
    bgCard:           'rgba(70,48,65,0.9)',
    bgOverlay:        'rgba(15,8,12,0.7)',
    accentGold:       '#E8A598',
    accentGoldDim:    '#7A4A42',
    accentGreen:      '#72D97A',
    accentGreenDim:   '#2A5E30',
    accentRed:        '#FF7B8A',
    accentPurple:     '#D4A0C8',
    textPrimary:      '#FFF0F3',
    textSecondary:    '#D4B8C8',
    textMuted:        '#856878',
    textOnAccent:     '#2A1F2E',
    interactive:      '#F0A8C0',
    interactiveHover: '#FFD0E0',
    particleColors:   ['#72D97A', '#A8F0AE', '#4FC057', '#C8F7CB', '#2E9E38'],
  },

  forest: {
    bgPrimary:        '#1A2418',
    bgPanel:          'rgba(30,42,28,0.88)',
    bgPanelBorder:    'rgba(100,180,80,0.18)',
    bgCard:           'rgba(38,54,35,0.9)',
    bgOverlay:        'rgba(5,12,5,0.72)',
    accentGold:       '#D4A843',
    accentGoldDim:    '#6E5520',
    accentGreen:      '#8FE888',
    accentGreenDim:   '#356630',
    accentRed:        '#D96A58',
    accentPurple:     '#7EC8A0',
    textPrimary:      '#EAF5E8',
    textSecondary:    '#A8C8A0',
    textMuted:        '#5A7A55',
    textOnAccent:     '#141A12',
    interactive:      '#88C868',
    interactiveHover: '#AADE88',
    particleColors:   ['#8FE888', '#B8F5B0', '#62CC5A', '#D0F8C8', '#3EAA36'],
  },
=======
// ─── Shared Light Base ────────────────────────────────────────────────────────
// Every light theme keeps the same near-white surfaces and only changes the
// accent colour.
const LIGHT_BASE = {
  bgPrimary:        '#ECEDF1',
  bgPanel:          '#F0F1F5',
  bgPanelBorder:    'rgba(23,24,28,0.07)',
  bgCard:           '#F5F6F8',
  bgOverlay:        'rgba(23,24,28,0.35)',
  accentGreen:      '#2FA36B',
  accentGreenDim:   '#BFE6D1',
  accentRed:        '#E0503F',
  textPrimary:      '#17181C',
  textSecondary:    '#3B3E46',
  textMuted:        '#8B8F99',
  textOnAccent:     '#FFFFFF',
  // Neumorphic surfaces (light)
  shadow:           '#A4ADC0',
  highlight:        '#FFFFFF',
  recess:           '#E5E7ED',
  recessTop:        'rgba(120,128,145,0.30)',
  recessBot:        'rgba(255,255,255,0.95)',
  raised:           '#F5F6F9',
  raisedTop:        'rgba(255,255,255,1)',
  raisedBot:        'rgba(255,255,255,0.70)',
  track:            '#DCDEE5',
};

// ─── Shared Dark Base ─────────────────────────────────────────────────────────
// Dark profile: deep charcoal surfaces, subtle light edges and the same accent.
const DARK_BASE = {
  bgPrimary:        '#17181C',
  bgPanel:          '#1E2025',
  bgPanelBorder:    'rgba(255,255,255,0.08)',
  bgCard:           '#23252B',
  bgOverlay:        'rgba(0,0,0,0.60)',
  accentGreen:      '#3DBB7F',
  accentGreenDim:   '#24553F',
  accentRed:        '#F0685A',
  textPrimary:      '#F1F2F5',
  textSecondary:    '#C3C6CE',
  textMuted:        '#7E838F',
  textOnAccent:     '#FFFFFF',
  // Neumorphic surfaces (dark)
  shadow:           '#08090B',
  highlight:        'rgba(255,255,255,0.06)',
  recess:           '#181A1E',
  recessTop:        'rgba(0,0,0,0.60)',
  recessBot:        'rgba(255,255,255,0.07)',
  raised:           '#292B32',
  raisedTop:        'rgba(255,255,255,0.12)',
  raisedBot:        'rgba(0,0,0,0.45)',
  track:            '#2C2F36',
};

export type ThemeMode = 'light' | 'dark';
export type UiStyle = 'neu' | 'chronicle';

// Accent colours per theme, for both modes.
const ACCENTS: Record<string, {
  light: Pick<ThemeTokens, 'accentGold' | 'accentGoldDim' | 'accentPurple' | 'interactive' | 'interactiveHover' | 'particleColors' | 'accentSoft'>;
  dark:  Pick<ThemeTokens, 'accentGold' | 'accentGoldDim' | 'accentPurple' | 'interactive' | 'interactiveHover' | 'particleColors' | 'accentSoft'>;
}> = {
  default: {
    light: {
      accentGold:       '#7C3AED',
      accentGoldDim:    '#C4B5FD',
      accentPurple:     '#8B5CF6',
      interactive:      '#7C3AED',
      interactiveHover: '#6D28D9',
      accentSoft:       'rgba(124,58,237,0.12)',
      particleColors:   ['#7C3AED', '#8B5CF6', '#A78BFA', '#C4B5FD', '#6D28D9'],
    },
    dark: {
      accentGold:       '#9B82FF',
      accentGoldDim:    '#4C3D86',
      accentPurple:     '#A78BFA',
      interactive:      '#9B82FF',
      interactiveHover: '#8B6FF5',
      accentSoft:       'rgba(155,130,255,0.18)',
      particleColors:   ['#9B82FF', '#A78BFA', '#C4B5FD', '#8B5CF6', '#7C3AED'],
    },
  },
  midnight: {
    light: {
      accentGold:       '#3B5BDB',
      accentGoldDim:    '#BAC8FF',
      accentPurple:     '#7048E8',
      interactive:      '#3B5BDB',
      interactiveHover: '#2F4BC0',
      accentSoft:       'rgba(59,91,219,0.12)',
      particleColors:   ['#3B5BDB', '#5C7CFA', '#91A7FF', '#BAC8FF', '#364FC7'],
    },
    dark: {
      accentGold:       '#6C8CFF',
      accentGoldDim:    '#3B4A8C',
      accentPurple:     '#8B9EFF',
      interactive:      '#6C8CFF',
      interactiveHover: '#5A7BF0',
      accentSoft:       'rgba(108,140,255,0.18)',
      particleColors:   ['#6C8CFF', '#8B9EFF', '#A9BCFF', '#5C7CFA', '#3B5BDB'],
    },
  },
  rosegold: {
    light: {
      accentGold:       '#C2557E',
      accentGoldDim:    '#F2C4D4',
      accentPurple:     '#D0819E',
      interactive:      '#C2557E',
      interactiveHover: '#A8436A',
      accentSoft:       'rgba(194,85,126,0.12)',
      particleColors:   ['#C2557E', '#D0819E', '#E8A7BE', '#F2C4D4', '#A8436A'],
    },
    dark: {
      accentGold:       '#E58BAE',
      accentGoldDim:    '#7A4257',
      accentPurple:     '#EEA5C0',
      interactive:      '#E58BAE',
      interactiveHover: '#D67499',
      accentSoft:       'rgba(229,139,174,0.18)',
      particleColors:   ['#E58BAE', '#EEA5C0', '#F5C6D8', '#D67499', '#C2557E'],
    },
  },
  forest: {
    light: {
      accentGold:       '#2E8B57',
      accentGoldDim:    '#B7E4CC',
      accentPurple:     '#4CAF7D',
      interactive:      '#2E8B57',
      interactiveHover: '#256F45',
      accentSoft:       'rgba(46,139,87,0.12)',
      particleColors:   ['#2E8B57', '#4CAF7D', '#80CFA6', '#B7E4CC', '#256F45'],
    },
    dark: {
      accentGold:       '#4BC08A',
      accentGoldDim:    '#2E5E48',
      accentPurple:     '#6FD3A4',
      interactive:      '#4BC08A',
      interactiveHover: '#3FAF7B',
      accentSoft:       'rgba(75,192,138,0.18)',
      particleColors:   ['#4BC08A', '#6FD3A4', '#9BE2C2', '#3FAF7B', '#2E8B57'],
    },
  },
  orange: {
    light: {
      accentGold:       '#E87722',
      accentGoldDim:    '#FAD3AE',
      accentPurple:     '#F2994A',
      interactive:      '#E87722',
      interactiveHover: '#CF6616',
      accentSoft:       'rgba(232,119,34,0.12)',
      particleColors:   ['#E87722', '#F2994A', '#F7BC85', '#FAD3AE', '#CF6616'],
    },
    dark: {
      accentGold:       '#FF9A4D',
      accentGoldDim:    '#7A4A22',
      accentPurple:     '#FFB37A',
      interactive:      '#FF9A4D',
      interactiveHover: '#FF8A33',
      accentSoft:       'rgba(255,154,77,0.18)',
      particleColors:   ['#FF9A4D', '#FFB37A', '#FFD0AC', '#FF8A33', '#E87722'],
    },
  },
};

export const THEMES: Record<string, ThemeTokens> = {
  default:  { ...LIGHT_BASE, ...ACCENTS.default.light },
  midnight: { ...LIGHT_BASE, ...ACCENTS.midnight.light },
  rosegold: { ...LIGHT_BASE, ...ACCENTS.rosegold.light },
  forest:   { ...LIGHT_BASE, ...ACCENTS.forest.light },
  orange:   { ...LIGHT_BASE, ...ACCENTS.orange.light },
};

export const DARK_THEMES: Record<string, ThemeTokens> = {
  default:  { ...DARK_BASE, ...ACCENTS.default.dark },
  midnight: { ...DARK_BASE, ...ACCENTS.midnight.dark },
  rosegold: { ...DARK_BASE, ...ACCENTS.rosegold.dark },
  forest:   { ...DARK_BASE, ...ACCENTS.forest.dark },
  orange:   { ...DARK_BASE, ...ACCENTS.orange.dark },
};

// ─── Chronicle style (game quest-menu look) ───────────────────────────────────
// Deep navy atmosphere, translucent slate panels with warm gold hairlines,
// cream text and a pale gold accent. `bgPrimary` is translucent so the
// atmospheric backdrop in AppShell shows through the screen roots.
const CHRONICLE_BASE = {
  bgPrimary:        'rgba(13,23,34,0.42)',
  bgPanel:          'rgba(24,38,54,0.74)',
  bgPanelBorder:    'rgba(236,224,198,0.22)',
  bgCard:           'rgba(27,42,60,0.68)',
  bgOverlay:        'rgba(5,9,15,0.74)',
  accentGreen:      '#7FD1A6',
  accentGreenDim:   '#2E5B4A',
  accentRed:        '#E8826E',
  textPrimary:      '#ECE5D8',
  textSecondary:    '#C7CDD5',
  textMuted:        '#8C9BAA',
  textOnAccent:     '#161E28',
  shadow:           'rgba(0,0,0,0)',
  highlight:        'rgba(236,224,198,0.28)',
  recess:           'rgba(7,13,21,0.55)',
  recessTop:        'rgba(236,224,198,0.20)',
  recessBot:        'rgba(0,0,0,0.30)',
  raised:           'rgba(36,52,70,0.80)',
  raisedTop:        'rgba(236,224,198,0.28)',
  raisedBot:        'rgba(0,0,0,0.28)',
  track:            'rgba(236,224,198,0.16)',
};

const CHRONICLE_ACCENTS: Record<string, Pick<ThemeTokens, 'accentGold' | 'accentGoldDim' | 'accentPurple' | 'interactive' | 'interactiveHover' | 'particleColors' | 'accentSoft'>> = {
  default: {
    accentGold:       '#D9BE86',
    accentGoldDim:    '#8A7446',
    accentPurple:     '#C3A7F0',
    interactive:      '#D9BE86',
    interactiveHover: '#E8CF9C',
    accentSoft:       'rgba(217,190,134,0.16)',
    particleColors:   ['#D9BE86', '#E8CF9C', '#F2E2BC', '#B79B63', '#8A7446'],
  },
  midnight: {
    accentGold:       '#86CFE6',
    accentGoldDim:    '#3F6B80',
    accentPurple:     '#9FBFE8',
    interactive:      '#86CFE6',
    interactiveHover: '#A3DDF0',
    accentSoft:       'rgba(134,207,230,0.16)',
    particleColors:   ['#86CFE6', '#A3DDF0', '#C6ECF7', '#5AA6C2', '#3F6B80'],
  },
  rosegold: {
    accentGold:       '#E8969F',
    accentGoldDim:    '#7A4650',
    accentPurple:     '#F0B4BA',
    interactive:      '#E8969F',
    interactiveHover: '#F2ADB5',
    accentSoft:       'rgba(232,150,159,0.16)',
    particleColors:   ['#E8969F', '#F2ADB5', '#F9CDD2', '#C9737D', '#7A4650'],
  },
  forest: {
    accentGold:       '#86D3AE',
    accentGoldDim:    '#3D6B58',
    accentPurple:     '#A9E3C8',
    interactive:      '#86D3AE',
    interactiveHover: '#9FE0C1',
    accentSoft:       'rgba(134,211,174,0.16)',
    particleColors:   ['#86D3AE', '#9FE0C1', '#C4EEDA', '#5AAF8A', '#3D6B58'],
  },
  orange: {
    accentGold:       '#F0A868',
    accentGoldDim:    '#855A34',
    accentPurple:     '#F5C08F',
    interactive:      '#F0A868',
    interactiveHover: '#F7BC85',
    accentSoft:       'rgba(240,168,104,0.16)',
    particleColors:   ['#F0A868', '#F5C08F', '#FAD7B4', '#D08B4A', '#855A34'],
  },
};

export const CHRONICLE_THEMES: Record<string, ThemeTokens> = {
  default:  { ...CHRONICLE_BASE, ...CHRONICLE_ACCENTS.default },
  midnight: { ...CHRONICLE_BASE, ...CHRONICLE_ACCENTS.midnight },
  rosegold: { ...CHRONICLE_BASE, ...CHRONICLE_ACCENTS.rosegold },
  forest:   { ...CHRONICLE_BASE, ...CHRONICLE_ACCENTS.forest },
  orange:   { ...CHRONICLE_BASE, ...CHRONICLE_ACCENTS.orange },
>>>>>>> Stashed changes
};

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];
export type ThemeId = keyof typeof THEMES;

<<<<<<< Updated upstream
// ─── Store ────────────────────────────────────────────────────────────────────
interface ThemeState {
  themeId:       ThemeId;
=======
/** Resolve the token set for a theme id, a mode and an interface style. */
export function resolveTokens(
  id: ThemeId,
  mode: ThemeMode,
  overrides: Partial<ThemeTokens> = {},
  style: UiStyle = 'neu',
): ThemeTokens {
  if (style === 'chronicle') {
    const base = CHRONICLE_THEMES[id] ?? CHRONICLE_THEMES['default'];
    return { ...base, ...overrides };
  }
  const table = mode === 'dark' ? DARK_THEMES : THEMES;
  const base  = table[id] ?? table['default'];
  return { ...base, ...overrides };
}

// ─── Store ────────────────────────────────────────────────────────────────────
interface ThemeState {
  themeId:       ThemeId;
  mode:          ThemeMode;
  uiStyle:       UiStyle;
>>>>>>> Stashed changes
  tokens:        ThemeTokens;
  /** Chronicle backdrop: 'atmosphere' (gradient), a preset id, or 'custom'. */
  wallpaper:          string;
  /** Local image URI for the custom uploaded wallpaper. */
  customWallpaperUri: string | null;
  setTheme:      (id: ThemeId) => void;
<<<<<<< Updated upstream
=======
  setMode:       (mode: ThemeMode) => void;
  toggleMode:    () => void;
  setUiStyle:    (style: UiStyle) => void;
  setWallpaper:  (id: string) => void;
  setCustomWallpaper: (uri: string) => void;
>>>>>>> Stashed changes
  // Per-user overrides (advanced customization, future)
  overrides:     Partial<ThemeTokens>;
  applyOverride: (patch: Partial<ThemeTokens>) => void;
  resetOverrides: () => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      themeId:   'default',
<<<<<<< Updated upstream
      tokens:    THEMES['default'],
=======
      mode:      'light',
      uiStyle:   'neu',
      tokens:    resolveTokens('default', 'light'),
>>>>>>> Stashed changes
      overrides: {},
      wallpaper:          'atmosphere',
      customWallpaperUri: null,

      setTheme: (id) => {
<<<<<<< Updated upstream
        const base    = THEMES[id] ?? THEMES['default'];
        const merged  = { ...base, ...get().overrides };
        set({ themeId: id, tokens: merged });
=======
        const { mode, overrides, uiStyle } = get();
        set({ themeId: id, tokens: resolveTokens(id, mode, overrides, uiStyle) });
      },

      setMode: (mode) => {
        const { themeId, overrides, uiStyle } = get();
        set({ mode, tokens: resolveTokens(themeId, mode, overrides, uiStyle) });
      },

      toggleMode: () => {
        const { themeId, mode, overrides, uiStyle } = get();
        const next: ThemeMode = mode === 'dark' ? 'light' : 'dark';
        set({ mode: next, tokens: resolveTokens(themeId, next, overrides, uiStyle) });
>>>>>>> Stashed changes
      },

      setUiStyle: (uiStyle) => {
        const { themeId, mode, overrides } = get();
        setActiveStyle(uiStyle);
        set({ uiStyle, tokens: resolveTokens(themeId, mode, overrides, uiStyle) });
      },

      setWallpaper: (wallpaper) => set({ wallpaper }),

      setCustomWallpaper: (uri) => set({ customWallpaperUri: uri, wallpaper: 'custom' }),

      applyOverride: (patch) => {
        const overrides = { ...get().overrides, ...patch };
<<<<<<< Updated upstream
        const base      = THEMES[get().themeId] ?? THEMES['default'];
        set({ overrides, tokens: { ...base, ...overrides } });
      },

      resetOverrides: () => {
        const base = THEMES[get().themeId] ?? THEMES['default'];
        set({ overrides: {}, tokens: base });
=======
        const { themeId, mode, uiStyle } = get();
        set({ overrides, tokens: resolveTokens(themeId, mode, overrides, uiStyle) });
      },

      resetOverrides: () => {
        const { themeId, mode, uiStyle } = get();
        set({ overrides: {}, tokens: resolveTokens(themeId, mode, {}, uiStyle) });
>>>>>>> Stashed changes
      },
    }),
    {
      name:    'lifequest-theme',
      storage: createJSONStorage(() => AsyncStorage),
<<<<<<< Updated upstream
      // Only persist themeId + overrides; recompute tokens on hydration
      partialize: (s) => ({ themeId: s.themeId, overrides: s.overrides }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const base   = THEMES[state.themeId] ?? THEMES['default'];
        state.tokens = { ...base, ...state.overrides };
=======
      // Only persist themeId + mode + uiStyle + overrides; recompute tokens on hydration
      partialize: (s) => ({
        themeId: s.themeId, mode: s.mode, uiStyle: s.uiStyle, overrides: s.overrides,
        wallpaper: s.wallpaper, customWallpaperUri: s.customWallpaperUri,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const style = state.uiStyle ?? 'neu';
        setActiveStyle(style);
        state.tokens = resolveTokens(state.themeId, state.mode, state.overrides, style);
>>>>>>> Stashed changes
      },
    }
  )
);

// ─── Convenience hooks ───────────────────────────────────────────────────────
export const useTheme = () => useThemeStore((s) => s.tokens);
<<<<<<< Updated upstream
=======
export const useUiStyle = () => useThemeStore((s) => s.uiStyle);

// ─── QUEST-compatible palette ────────────────────────────────────────────────
// Older components use the static QUEST palette from constants/theme.ts.
// This hook returns the same keys, but resolved for the active theme mode.
export interface QuestPalette {
  bg: string; surface: string; surfaceHi: string; well: string;
  ink: string; silver: string; mute: string; lavender: string;
  gold: string; goldMuted: string; link: string; green: string; red: string;
  night: string; violet: string; glass: string; raised: string;
  line: string; lineSoft: string; panel: string; pill: string; task: string;
  check: string; track: string; avatar: string; edge: string; accentSoft: string;
  shadow: string; highlight: string;
  bgOverlay: string;
  glassFill: string; glassRimTop: string; glassRimBot: string;
  raisedFill: string; raisedTop: string; raisedBot: string;
  recessFill: string; recessTop: string; recessBot: string;
  neuSurface: string; neuSurfaceHi: string; neuLight: string; neuShade: string; neuEdge: string;
  /** True while the Chronicle style is active. */
  chronicle: boolean;
  /** Corner radii for the active style (small and angular in Chronicle). */
  shape: { xs: number; sm: number; md: number; lg: number; xl: number; pill: number };
}

const NEU_SHAPE = { xs: 6, sm: 8, md: 12, lg: 16, xl: 20, pill: 9999 };
const CHRONICLE_SHAPE = { xs: 2, sm: 3, md: 4, lg: 6, xl: 8, pill: 4 };

export function paletteFromTokens(t: ThemeTokens, style: UiStyle = 'neu'): QuestPalette {
  const chronicle = style === 'chronicle';
  return {
    chronicle,
    shape: chronicle ? CHRONICLE_SHAPE : NEU_SHAPE,
    bg:           t.bgPrimary,
    surface:      t.bgPanel,
    surfaceHi:    t.raised,
    well:         t.recess,
    ink:          t.textPrimary,
    silver:       t.textSecondary,
    mute:         t.textMuted,
    lavender:     t.textSecondary,
    gold:         t.accentGold,
    goldMuted:    t.accentGoldDim,
    link:         t.accentGold,
    green:        t.accentGreen,
    red:          t.accentRed,
    night:        t.textOnAccent,
    violet:       t.recess,
    glass:        t.bgPanel,
    raised:       t.bgCard,
    line:         t.bgPanelBorder,
    lineSoft:     t.bgPanelBorder,
    panel:        t.bgPanel,
    pill:         t.bgPanel,
    task:         t.recess,
    check:        t.accentGold,
    track:        t.track,
    avatar:       t.recess,
    edge:         t.highlight,
    accentSoft:   t.accentSoft,
    shadow:       t.shadow,
    highlight:    t.highlight,
    bgOverlay:    t.bgOverlay,
    glassFill:    t.bgPanel,
    glassRimTop:  t.raisedTop,
    glassRimBot:  t.raisedBot,
    raisedFill:   t.raised,
    raisedTop:    t.raisedTop,
    raisedBot:    t.raisedBot,
    recessFill:   t.recess,
    recessTop:    t.recessTop,
    recessBot:    t.recessBot,
    neuSurface:   t.bgPanel,
    neuSurfaceHi: t.raised,
    neuLight:     t.raisedTop,
    neuShade:     t.recessTop,
    neuEdge:      t.raisedBot,
  };
}

const LIGHT_PALETTE = paletteFromTokens(THEMES['default']);
const DARK_PALETTE  = paletteFromTokens(DARK_THEMES['default']);

export const useQuestTheme = (): QuestPalette => {
  const tokens = useTheme();
  const style  = useThemeStore((s) => s.uiStyle);
  // Tokens are stable per theme+mode+style, so memoize the palette on identity.
  return React.useMemo(() => paletteFromTokens(tokens, style), [tokens, style]);
};

export { LIGHT_PALETTE, DARK_PALETTE };
>>>>>>> Stashed changes
