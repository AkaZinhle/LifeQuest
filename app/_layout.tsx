import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

// Stores
import { StoreProvider } from '../src/store/StoreProvider';
import { useTheme } from '../src/store/useThemeStore';
import { useUserStore } from '../src/store/useUserStore';

// Gamification
import { GamificationProvider } from '../src/components/gamification/GamificationProvider';

// UI shell
import { AppShell, type NavItem } from '../src/components/ui/AppShell';
import { SyncStatusBar } from '../src/components/ui/SyncStatusBar';

// Screen imports
import { DashboardScreen } from '../src/components/dashboard/DashboardScreen';
import { TodosScreen }     from '../src/components/todos/TodosScreen';
import { HabitsScreen }    from '../src/components/habits/HabitsScreen';
import { DayPlanScreen }   from '../src/components/dayplan/DayPlanScreen';
import { CalendarScreen }  from '../src/components/calendar/CalendarScreen';
import { DiaryScreen }     from '../src/components/diary/DiaryScreen';
import { AvatarScreen }    from '../src/components/avatar/AvatarScreen';
import { RewardShopScreen } from '../src/components/shop/RewardShopScreen';
import { XPHistoryScreen } from '../src/components/gamification/XPHistoryScreen';
import { PaywallScreen }   from '../src/components/paywall/PaywallScreen';

// ─── Nav item definitions ─────────────────────────────────────────────────────
const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Home',     icon: <Text style={{ fontSize: 18 }}>🏠</Text> },
  { id: 'todos',     label: 'Quests',   icon: <Text style={{ fontSize: 18 }}>⚔</Text>  },
  { id: 'habits',    label: 'Habits',   icon: <Text style={{ fontSize: 18 }}>🔥</Text>  },
  { id: 'dayplan',   label: 'Day Plan', icon: <Text style={{ fontSize: 18 }}>📅</Text>  },
  { id: 'diary',     label: 'Diary',    icon: <Text style={{ fontSize: 18 }}>📔</Text>  },
];

// ─── Screen router ────────────────────────────────────────────────────────────
type ScreenId =
  | 'dashboard' | 'todos'   | 'habits' | 'dayplan'
  | 'calendar'  | 'diary'   | 'avatar' | 'shop'
  | 'xphistory' | 'paywall';

function AppContent() {
  const t                 = useTheme();
  const defaultLanding    = useUserStore((s) => s.defaultLanding);
  const [screen, setScreen] = useState<ScreenId>((defaultLanding as ScreenId) ?? 'dashboard');
  const [paywallFeature, setPaywallFeature] = useState<string | undefined>();

  const navigate = useCallback((to: string, opts?: { feature?: string }) => {
    setScreen(to as ScreenId);
    if (to === 'paywall' && opts?.feature) setPaywallFeature(opts.feature);
  }, []);

  // Screens not in bottom nav (push-style)
  const isOverlay = ['avatar', 'shop', 'xphistory', 'paywall', 'calendar'].includes(screen);

  const renderScreen = () => {
    switch (screen) {
      case 'dashboard': return <DashboardScreen onNavigate={navigate} />;
      case 'todos':     return <TodosScreen />;
      case 'habits':    return <HabitsScreen />;
      case 'dayplan':   return <DayPlanScreen />;
      case 'diary':     return <DiaryScreen />;
      case 'calendar':  return <CalendarScreen />;
      case 'avatar':    return <AvatarScreen />;
      case 'shop':      return <RewardShopScreen />;
      case 'xphistory': return <XPHistoryScreen />;
      case 'paywall':
        return (
          <PaywallScreen
            onClose={() => setScreen('dashboard')}
            sourceFeature={paywallFeature as any}
          />
        );
      default:
        return <DashboardScreen onNavigate={navigate} />;
    }
  };

  const SCREEN_TITLES: Partial<Record<ScreenId, string>> = {
    dashboard: undefined,          // Shows wordmark
    todos:     'Quests',
    habits:    'Habits',
    dayplan:   'Day Plan',
    calendar:  'Calendar',
    diary:     'Diary & Notes',
    avatar:    'Avatar',
    shop:      'Reward Shop',
    xphistory: 'XP History',
  };

  return (
    <AppShell
      navItems={NAV_ITEMS}
      activeNav={isOverlay ? 'dashboard' : screen}
      onNavPress={(id) => setScreen(id as ScreenId)}
      headerTitle={SCREEN_TITLES[screen]}
      headerRight={<SyncStatusBar />}
    >
      {renderScreen()}
    </AppShell>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StoreProvider>
          <GamificationProvider>
            <AppContent />
          </GamificationProvider>
        </StoreProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
