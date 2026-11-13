// LifeQuest Store — barrel export
// Import from this file rather than individual store files for cleaner imports.

export { useUserStore, selectIsPremium, selectLevel, selectCoins, selectXPRatio } from './useUserStore';
export type { UserState, GrantXPParams, LevelUpResult, ProfileUpdateFields } from './useUserStore';
export { xpRequiredForLevel } from './useUserStore';

export { useThemeStore, useTheme, THEMES, THEME_IDS } from './useThemeStore';
export type { ThemeTokens, ThemeId } from './useThemeStore';

export {
  useDayPlanStore,
  selectDrag,
  selectActiveDate,
  selectNowMinutes,
  selectInboxOpen,
} from './useDayPlanStore';
export type { DragState, ActiveTimer } from './useDayPlanStore';

export {
  useHabitStore,
  selectTodayValue,
  selectTimerRunning,
  selectSliderDrag,
} from './useHabitStore';
export type { HabitTimer, SliderDragState } from './useHabitStore';

export {
  useAvatarStore,
  selectEquipped,
  selectSkinTone,
  selectIsEditorOpen,
  selectEditorTab,
  AVATAR_CATEGORIES,
} from './useAvatarStore';
export type { AvatarCategory } from './useAvatarStore';

export { StoreProvider } from './StoreProvider';
