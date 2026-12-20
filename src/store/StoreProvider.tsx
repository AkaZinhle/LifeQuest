import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useUserStore } from './useUserStore';
import { useThemeStore } from './useThemeStore';
import { useAvatarStore } from './useAvatarStore';
import { requestPermissions } from '../services/notifications';

interface StoreProviderProps {
  children: React.ReactNode;
}

/**
 * StoreProvider
 *
 * Wraps the app root and sequentially boots all stores that require async
 * DB reads before the UI can render. Displays a minimal loading screen
 * while initialization is in progress.
 *
 * Boot order:
 *  1. Theme (synchronous — already rehydrated from AsyncStorage by Zustand persist)
 *  2. UserProfile (creates singleton row on first launch)
 *  3. AvatarConfig (creates singleton row on first launch)
 *  4. Notification Permissions
 *
 * Usage:
 *   <StoreProvider>
 *     <RootNavigator />
 *   </StoreProvider>
 */
export function StoreProvider({ children }: StoreProviderProps) {
  const [ready, setReady] = useState(false);

  const loadProfile = useUserStore((s) => s.loadProfile);
  const loadAvatar  = useAvatarStore((s) => s.loadAvatar);
  // Theme is hydrated synchronously from AsyncStorage by Zustand persist middleware
  const themeReady  = useThemeStore((s) => s.tokens);

  useEffect(() => {
    async function boot() {
      try {
        // These can run in parallel since they touch different tables
        await Promise.all([
          loadProfile(),
          loadAvatar(),
          requestPermissions(),
        ]);
      } catch (err) {
        console.error('[StoreProvider] Boot error:', err);
        // Still proceed — individual features will handle missing data gracefully
      } finally {
        setReady(true);
      }
    }

    boot();
  }, []);

  if (!ready) {
    return (
      <View style={[styles.loader, { backgroundColor: themeReady.bgPrimary }]}>
        <ActivityIndicator color={themeReady.accentGold} size="large" />
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
