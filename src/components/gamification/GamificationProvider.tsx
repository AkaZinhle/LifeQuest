import React, { createContext, useContext } from 'react';
import { useUserStore } from '../../store/useUserStore';
import { LevelUpModal } from './LevelUpModal';

// ─── Context ──────────────────────────────────────────────────────────────────
/**
 * GamificationContext
 *
 * Exposes nothing at the moment — the level-up state is read directly
 * from Zustand. The context exists as an extension point for future
 * gamification features (combo multipliers, daily challenges, etc.).
 */
const GamificationContext = createContext({});

export function useGamification() {
  return useContext(GamificationContext);
}

// ─── Provider ─────────────────────────────────────────────────────────────────
interface GamificationProviderProps {
  children: React.ReactNode;
}

/**
 * GamificationProvider
 *
 * Mount once at the app root (inside StoreProvider, outside the navigator).
 * Listens for `isLevelUpPending` in the user store and renders the
 * LevelUpModal at the top of the view hierarchy so it overlays everything.
 *
 * Usage:
 *   <StoreProvider>
 *     <GamificationProvider>
 *       <RootNavigator />
 *     </GamificationProvider>
 *   </StoreProvider>
 */
export function GamificationProvider({ children }: GamificationProviderProps) {
  const isLevelUpPending = useUserStore((s) => s.isLevelUpPending);
  const level            = useUserStore((s) => s.level);
  const dismissLevelUp   = useUserStore((s) => s.dismissLevelUp);

  return (
    <GamificationContext.Provider value={{}}>
      {children}

      {/* Level-up modal — rendered at root so it overlays all screens */}
      <LevelUpModal
        visible={isLevelUpPending}
        newLevel={level}
        prevLevel={level - 1}
        onDismiss={dismissLevelUp}
      />
    </GamificationContext.Provider>
  );
}

export default GamificationProvider;
