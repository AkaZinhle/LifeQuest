import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
};

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];
export type ThemeId = keyof typeof THEMES;

// ─── Store ────────────────────────────────────────────────────────────────────
interface ThemeState {
  themeId:       ThemeId;
  tokens:        ThemeTokens;
  setTheme:      (id: ThemeId) => void;
  // Per-user overrides (advanced customization, future)
  overrides:     Partial<ThemeTokens>;
  applyOverride: (patch: Partial<ThemeTokens>) => void;
  resetOverrides: () => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      themeId:   'default',
      tokens:    THEMES['default'],
      overrides: {},

      setTheme: (id) => {
        const base    = THEMES[id] ?? THEMES['default'];
        const merged  = { ...base, ...get().overrides };
        set({ themeId: id, tokens: merged });
      },

      applyOverride: (patch) => {
        const overrides = { ...get().overrides, ...patch };
        const base      = THEMES[get().themeId] ?? THEMES['default'];
        set({ overrides, tokens: { ...base, ...overrides } });
      },

      resetOverrides: () => {
        const base = THEMES[get().themeId] ?? THEMES['default'];
        set({ overrides: {}, tokens: base });
      },
    }),
    {
      name:    'lifequest-theme',
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist themeId + overrides; recompute tokens on hydration
      partialize: (s) => ({ themeId: s.themeId, overrides: s.overrides }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const base   = THEMES[state.themeId] ?? THEMES['default'];
        state.tokens = { ...base, ...state.overrides };
      },
    }
  )
);

// ─── Convenience hook: just the tokens ───────────────────────────────────────
export const useTheme = () => useThemeStore((s) => s.tokens);
