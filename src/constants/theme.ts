/**
 * LifeQuest Design System — Constants
 *
 * This file defines all static design tokens that don't change with the theme.
 * Dynamic color tokens live in useThemeStore.ts.
 *
 * Import order:
 *   1. FONTS           → font family names (loaded via expo-font)
 *   2. FONT_SIZE       → typographic scale
 *   3. LINE_HEIGHT     → leading scale
 *   4. LETTER_SPACING  → tracking scale
 *   5. SPACING         → 4pt base grid
 *   6. RADIUS          → border radius scale
 *   7. SHADOW          → elevation presets
 *   8. PANEL           → glass panel opacity / blur
 *   9. ANIMATION       → duration / easing constants
 *  10. ZINDEX          → layer ordering
 *  11. BREAKPOINTS     → responsive layout thresholds
 */

// ─── Typography ───────────────────────────────────────────────────────────────

/**
 * Font families used throughout the app.
 *
 * Display: "Cinzel Decorative" — high-fantasy serif for headers, level badges,
 *          shop titles. Evokes the Genshin Impact aesthetic.
 * Body:    "Nunito" — rounded, friendly sans-serif. Extremely legible at
 *          small sizes; perfect for task lists and habit rows.
 * Mono:    "JetBrains Mono" — timer readouts, XP numbers, coin counts.
 * Label:   "Nunito SemiBold" — UI labels, button text, nav items.
 */
<<<<<<< Updated upstream
export const FONTS = {
  display:       'CinzelDecorative-Regular',
  displayBold:   'CinzelDecorative-Bold',
  body:          'Nunito-Regular',
  bodySemiBold:  'Nunito-SemiBold',
  bodyBold:      'Nunito-Bold',
  mono:          'JetBrainsMono-Regular',
  monoBold:      'JetBrainsMono-Bold',
} as const;
=======
// Active interface style. "neu" = Neumorphism, "chronicle" = game quest
// menu look. The store calls setActiveStyle() when the style changes.
// FONTS and RADIUS are getters, so styles that rebuild on a theme change
// (and inline styles) pick up the right values.
export type ActiveUiStyle = 'neu' | 'chronicle';
let activeUiStyle: ActiveUiStyle = 'neu';
export function setActiveStyle(style: ActiveUiStyle) {
  activeUiStyle = style;
}

export const FONTS: {
  display: string; displayBold: string; body: string;
  bodySemiBold: string; bodyBold: string; mono: string; monoBold: string;
} = {
  // Chronicle uses a serif display face for headings (like the game menus).
  get display()     { return activeUiStyle === 'chronicle' ? 'Cinzel_600SemiBold' : 'Inter_700Bold'; },
  get displayBold() { return activeUiStyle === 'chronicle' ? 'Cinzel_700Bold' : 'Inter_900Black'; },
  get body()        { return 'Inter_400Regular'; },
  get bodySemiBold(){ return 'Inter_600SemiBold'; },
  get bodyBold()    { return 'Inter_700Bold'; },
  get mono()        { return 'Inter_500Medium'; },
  get monoBold()    { return 'Inter_700Bold'; },
};
>>>>>>> Stashed changes

export const FONT_SIZE = {
  xs:    10,
  sm:    12,
  base:  14,
  md:    16,
  lg:    18,
  xl:    22,
  '2xl': 26,
  '3xl': 32,
  '4xl': 40,
  '5xl': 52,
} as const;

export const LINE_HEIGHT = {
  tight:   1.1,
  snug:    1.25,
  normal:  1.5,
  relaxed: 1.75,
} as const;

export const LETTER_SPACING = {
  tighter: -0.8,
  tight:   -0.4,
  normal:   0,
  wide:     0.5,
  wider:    1.2,
  widest:   2.4,   // Used for section headers in ALL CAPS
} as const;

// ─── Spacing (4pt base grid) ──────────────────────────────────────────────────
export const SPACING = {
  0:    0,
  0.5:  2,
  1:    4,
  1.5:  6,
  2:    8,
  2.5:  10,
  3:    12,
  4:    16,
  5:    20,
  6:    24,
  7:    28,
  8:    32,
  10:   40,
  12:   48,
  16:   64,
  20:   80,
  24:   96,
} as const;

// ─── Border Radius ────────────────────────────────────────────────────────────
// Chronicle uses tight, angular corners. Neumorphism keeps the soft radii.
export const RADIUS: {
  none: number; sm: number; md: number; lg: number;
  xl: number; '2xl': number; '3xl': number; full: number;
} = {
  get none()  { return 0; },
  get sm()    { return activeUiStyle === 'chronicle' ? 2 : 4; },
  get md()    { return activeUiStyle === 'chronicle' ? 3 : 8; },
  get lg()    { return activeUiStyle === 'chronicle' ? 4 : 12; },
  get xl()    { return activeUiStyle === 'chronicle' ? 6 : 16; },
  get '2xl'() { return activeUiStyle === 'chronicle' ? 8 : 20; },
  get '3xl'() { return activeUiStyle === 'chronicle' ? 10 : 28; },
  get full()  { return 9999; },
};

// ─── Shadows / Elevation ─────────────────────────────────────────────────────
/**
 * React Native shadow props.
 * Pair with `elevation` on Android for consistent depth cues.
 */
export const SHADOW = {
  none: {},

  sm: {
    shadowColor:   '#000',
    shadowOffset:  { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius:  2,
    elevation:     2,
  },

  md: {
    shadowColor:   '#000',
    shadowOffset:  { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius:  6,
    elevation:     5,
  },

  lg: {
    shadowColor:   '#000',
    shadowOffset:  { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius:  12,
    elevation:     10,
  },

  gold: {
    shadowColor:   '#F4C542',
    shadowOffset:  { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius:  10,
    elevation:     8,
  },

  glow: {
    shadowColor:   '#9B79F0',
    shadowOffset:  { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius:  18,
    elevation:     12,
  },
} as const;

// ─── Glass Panel ──────────────────────────────────────────────────────────────
export const PANEL = {
  /** Default backdrop blur intensity (expo-blur BlurView intensity prop, 0–100). */
  blurIntensity:    35,
  /** Tint applied to the blur layer. */
  blurTint:         'dark' as const,
  /** Border width for glass panels. */
  borderWidth:      1,
  /** Inner padding for standard glass panel content. */
  padding:          SPACING[4],
  paddingLg:        SPACING[6],
} as const;

// ─── Animation Durations (ms) ─────────────────────────────────────────────────
export const DURATION = {
  instant:    80,
  fast:       150,
  normal:     250,
  slow:       400,
  xslow:      600,
  particle:   800,   // XP particle burst lifetime
  levelUp:    1200,  // Level-up modal entrance
} as const;

/** Reanimated-compatible Bezier easing strings. */
export const EASING = {
  /** Standard UI motion — slightly eased in, strongly eased out. */
  standard:   'cubic-bezier(0.2, 0, 0, 1)',
  /** Spring-like overshoot for task completion ticks. */
  bounce:     'cubic-bezier(0.34, 1.56, 0.64, 1)',
  /** Smooth deceleration for panel slide-ins. */
  decelerate: 'cubic-bezier(0, 0, 0.2, 1)',
  /** Smooth acceleration for panel slide-outs. */
  accelerate: 'cubic-bezier(0.4, 0, 1, 1)',
} as const;

// ─── Z-Index Stack ────────────────────────────────────────────────────────────
export const ZINDEX = {
  base:       0,
  raised:     10,
  dropdown:   100,
  sticky:     200,
  overlay:    300,
  modal:      400,
  toast:      500,
  particles:  600,   // XP particles render above everything except toasts
  levelUp:    700,   // Level-up modal is the topmost UI element
} as const;

// ─── Breakpoints ──────────────────────────────────────────────────────────────
export const BREAKPOINTS = {
  /** Compact phone (SE, mini). */
  sm:     375,
  /** Standard phone. */
  md:     430,
  /** Large phone / small tablet. */
  lg:     600,
  /** Tablet — triggers sidebar navigation. */
  tablet: 768,
  /** Desktop. */
  xl:     1024,
} as const;

// ─── XP Particle Palette (greens, used by XPParticles component) ──────────────
export const XP_PARTICLE_COLORS = [
  '#72D97A',   // Primary green
  '#A8F0AE',   // Pale mint
  '#4FC057',   // Deep green
  '#C8F7CB',   // Near-white green
  '#2E9E38',   // Forest
  '#EAFCEA',   // Ghostly white-green
] as const;

// ─── Diamond Icon ─────────────────────────────────────────────────────────────
/** DiamondIcon renders a View rotated 45°. These are the raw (pre-rotation) dimensions. */
export const DIAMOND = {
  sm:  { size: 20, iconSize: 11 },
  md:  { size: 28, iconSize: 15 },
  lg:  { size: 38, iconSize: 20 },
  xl:  { size: 52, iconSize: 28 },
} as const;

export type DiamondSize = keyof typeof DIAMOND;
