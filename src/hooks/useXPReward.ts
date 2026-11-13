import { useCallback, useState } from 'react';
import { useUserStore } from '../store/useUserStore';
import { rankForLevel, didRankUp, applyMultipliers, BASE_MULTIPLIERS } from '../constants/xpTable';
import type { XpSourceType } from '../db/models/XpTransaction';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface XPRewardParams {
  baseXP:      number;
  sourceType:  XpSourceType;
  sourceId:    string;
  description: string;
}

export interface XPRewardResult {
  xpAwarded:    number;
  coinsAwarded: number;
  didLevelUp:   boolean;
  didRankUp:    boolean;
  newLevel:     number;
  prevLevel:    number;
}

export interface LevelUpState {
  showing:   boolean;
  newLevel:  number;
  prevLevel: number;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
/**
 * useXPReward
 *
 * Wraps useUserStore.grantXP with:
 *   1. Multiplier application
 *   2. Level-up modal state management
 *   3. Rank-up detection
 *
 * Attach <LevelUpModal> in the consuming screen and pass it
 * the `levelUpState` + `dismissLevelUp` returned here.
 *
 * Usage:
 *   const { award, levelUpState, dismissLevelUp } = useXPReward();
 *
 *   // In a completion handler:
 *   const result = await award({ baseXP: 25, sourceType: 'todo', sourceId: id, description: '...' });
 *   if (result.didLevelUp) { ... } // modal auto-shows
 */
export function useXPReward() {
  const grantXP      = useUserStore((s) => s.grantXP);
  const currentLevel = useUserStore((s) => s.level);
  const storeDissmiss = useUserStore((s) => s.dismissLevelUp);

  const [levelUpState, setLevelUpState] = useState<LevelUpState>({
    showing:   false,
    newLevel:  1,
    prevLevel: 1,
  });

  const award = useCallback(async (params: XPRewardParams): Promise<XPRewardResult> => {
    const prevLevel = currentLevel;

    // Apply multipliers (streak bonus, premium bonus, etc.)
    const finalXP = applyMultipliers(params.baseXP, BASE_MULTIPLIERS);

    const result = await grantXP({
      xpAmount:    finalXP,
      sourceType:  params.sourceType,
      sourceId:    params.sourceId,
      description: params.description,
    });

    const rankedUp = didRankUp(prevLevel, result.newLevel);

    if (result.didLevelUp) {
      setLevelUpState({
        showing:   true,
        newLevel:  result.newLevel,
        prevLevel,
      });
    }

    return {
      xpAwarded:    finalXP,
      coinsAwarded: result.coinsAwarded,
      didLevelUp:   result.didLevelUp,
      didRankUp:    rankedUp,
      newLevel:     result.newLevel,
      prevLevel,
    };
  }, [grantXP, currentLevel]);

  const dismissLevelUp = useCallback(() => {
    setLevelUpState((s) => ({ ...s, showing: false }));
    storeDissmiss();
  }, [storeDissmiss]);

  return { award, levelUpState, dismissLevelUp };
}
