/**
 * LifeQuest XP & Levelling System
 *
 * Formula: XP required to complete level N = floor(100 * N^1.5)
 *
 * Levels group into named "Ranks" — displayed on the avatar and
 * in the level-up modal as a prestige milestone.
 *
 * Coin ratios are applied per source type when grantXP() is called:
 *   - Todos    → 0.5 coins per XP
 *   - Habits   → 0.4 coins per XP
 *   - Day Plan → 0.3 coins per XP
 *   - Manual   → 1.0 coins per XP (admin/debug)
 */

// ─── XP per level ─────────────────────────────────────────────────────────────
export function xpForLevel(level: number): number {
  return Math.floor(100 * Math.pow(level, 1.5));
}

/** Cumulative XP required to reach a given level (from level 1). */
export function totalXpToReach(level: number): number {
  let total = 0;
  for (let l = 1; l < level; l++) total += xpForLevel(l);
  return total;
}

// ─── Rank system ──────────────────────────────────────────────────────────────
export interface Rank {
  title:      string;
  minLevel:   number;
  maxLevel:   number;
  color:      string;    // Accent color for rank badge
  icon:       string;
  /**
   * Whether reaching this rank triggers a special full-screen
   * rank-up celebration (distinct from the standard level-up modal).
   */
  isPrestige: boolean;
}

export const RANKS: Rank[] = [
  { title: 'Novice',      minLevel:  1,  maxLevel:  4,  color: '#B8B0D8', icon: 'cool:leaf', isPrestige: false },
  { title: 'Apprentice',  minLevel:  5,  maxLevel:  9,  color: '#72D97A', icon: 'cool:sword', isPrestige: false },
  { title: 'Adventurer',  minLevel: 10,  maxLevel: 14,  color: '#7C83FD', icon: 'cool:sword', isPrestige: true  },
  { title: 'Veteran',     minLevel: 15,  maxLevel: 19,  color: '#F4C542', icon: 'cool:shield', isPrestige: false },
  { title: 'Champion',    minLevel: 20,  maxLevel: 24,  color: '#FFB74D', icon: 'cool:trophy', isPrestige: true  },
  { title: 'Legend',      minLevel: 25,  maxLevel: 29,  color: '#E05C6A', icon: 'cool:flame', isPrestige: false },
  { title: 'Mythic',      minLevel: 30,  maxLevel: 39,  color: '#9B79F0', icon: 'cool:sparkles', isPrestige: true  },
  { title: 'Transcendent',minLevel: 40,  maxLevel: 999, color: '#F4C542', icon: 'cool:crown', isPrestige: true  },
];

export function rankForLevel(level: number): Rank {
  return RANKS.find((r) => level >= r.minLevel && level <= r.maxLevel) ?? RANKS[0];
}

/** Returns true if transitioning from `prevLevel` to `newLevel` crosses a rank boundary. */
export function didRankUp(prevLevel: number, newLevel: number): boolean {
  return rankForLevel(prevLevel).title !== rankForLevel(newLevel).title;
}

// ─── XP rewards by task attributes ───────────────────────────────────────────
export const XP_REWARDS = {
  todo: {
    none:   10,
    low:    15,
    medium: 25,
    high:   40,
  },
  habit:   15,
  dayplan: 20,
} as const;

// ─── Coin ratios ──────────────────────────────────────────────────────────────
export const COIN_RATIOS = {
  todo:          0.5,
  habit:         0.4,
  dayplan:       0.3,
  shop_purchase: 0,
  manual:        1.0,
} as const;

// ─── XP multipliers (future: streak bonus, premium bonus, etc.) ───────────────
export interface XPMultiplier {
  id:          string;
  label:       string;
  multiplier:  number;
  /** Expiry time (epoch ms). Null = permanent. */
  expiresAt:   number | null;
}

/** Default multiplier stack — start with 1× base, extend later. */
export const BASE_MULTIPLIERS: XPMultiplier[] = [
  {
    id:         'base',
    label:      'Base XP',
    multiplier: 1.0,
    expiresAt:  null,
  },
];

/**
 * Applies all active multipliers to a raw XP value.
 * Rounds to the nearest integer.
 */
export function applyMultipliers(baseXP: number, multipliers: XPMultiplier[]): number {
  const now    = Date.now();
  const active = multipliers.filter((m) => m.expiresAt === null || m.expiresAt > now);
  const total  = active.reduce((acc, m) => acc * m.multiplier, 1);
  return Math.round(baseXP * total);
}
