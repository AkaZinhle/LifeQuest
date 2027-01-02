import React, { useState, useCallback } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, Text } from 'react-native';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_900Black,
} from '@expo-google-fonts/inter';
import {
  Cinzel_600SemiBold,
  Cinzel_700Bold,
} from '@expo-google-fonts/cinzel';

// Stores
import { StoreProvider } from '../src/store/StoreProvider';
import { useUserStore } from '../src/store/useUserStore';

// Gamification
import { GamificationProvider } from '../src/components/gamification/GamificationProvider';

// UI shell
import { AppIcon } from '../src/components/ui/AppIcon';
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
import { SettingsScreen }  from '../src/components/settings/SettingsScreen';

// ─── Nav item definitions ─────────────────────────────────────────────────────
const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Home',     iconName: 'cool:house',    icon: <AppIcon name="cool:house" size={18} color="#F4C542" /> },
  { id: 'todos',     label: 'Quests',   iconName: 'cool:sword',    icon: <AppIcon name="cool:sword" size={18} color="#9B79F0" /> },
  { id: 'habits',    label: 'Habits',   iconName: 'cool:flame',    icon: <AppIcon name="cool:flame" size={18} color="#72D97A" /> },
  { id: 'dayplan',   label: 'Day Plan', iconName: 'cool:calendar', icon: <AppIcon name="cool:calendar" size={18} color="#F4C542" /> },
  { id: 'diary',     label: 'Diary',    iconName: 'cool:notebook', icon: <AppIcon name="cool:notebook" size={18} color="#9B79F0" /> },
];

// ─── Screen router ────────────────────────────────────────────────────────────
type ScreenId =
  | 'dashboard' | 'todos'   | 'habits' | 'dayplan'
  | 'calendar'  | 'diary'   | 'avatar' | 'shop'
  | 'xphistory' | 'paywall' | 'settings';

function AppContent() {
  const defaultLanding    = useUserStore((s) => s.defaultLanding);
  const [screen, setScreen] = useState<ScreenId>((defaultLanding as ScreenId) ?? 'dashboard');
  const [paywallFeature, setPaywallFeature] = useState<string | undefined>();

  const navigate = useCallback((to: string, opts?: { feature?: string }) => {
    setScreen(to as ScreenId);
    if (to === 'paywall' && opts?.feature) setPaywallFeature(opts.feature);
  }, []);

  // Screens not in bottom nav (push-style)
  const isOverlay = ['avatar', 'shop', 'xphistory', 'paywall', 'calendar', 'settings'].includes(screen);

  const renderScreen = () => {
    switch (screen) {
      case 'dashboard': return <DashboardScreen onNavigate={navigate} />;
      case 'todos':     return <TodosScreen />;
      case 'habits':    return <HabitsScreen />;
      case 'dayplan':   return <DayPlanScreen />;
      case 'diary':     return <DiaryScreen />;
      case 'calendar':  return <CalendarScreen />;
      case 'avatar':    return <AvatarScreen onOpenShop={() => setScreen('shop')} />;
      case 'shop':      return <RewardShopScreen onBack={() => setScreen('avatar')} />;
      case 'xphistory': return <XPHistoryScreen />;
      case 'settings':  return <SettingsScreen onNavigate={navigate} />;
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
    avatar:    'Profile',
    shop:      'Reward Shop',
    xphistory: 'XP History',
    settings:  'Settings',
  };

  return (
    <AppShell
      navItems={NAV_ITEMS}
      activeNav={isOverlay ? 'dashboard' : screen}
      onNavPress={(id) => setScreen(id as ScreenId)}
      headerTitle={SCREEN_TITLES[screen]}
      headerRight={<SyncStatusBar />}
      onSettingsPress={() => setScreen((s) => (s === 'settings' ? 'dashboard' : 'settings'))}
      settingsActive={screen === 'settings'}
    >
      {renderScreen()}
    </AppShell>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
function RootErrorFallback({ error }: { error: Error }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1E1F3A' }}>
      <Text style={{ color: '#fff', fontSize: 16, textAlign: 'center', margin: 20 }}>
        ❌ Something went wrong during launch
      </Text>
      <Text style={{ color: '#aaa', fontSize: 12, textAlign: 'center', margin: 10, width: '90%' }}>
        {error.message}
      </Text>
      <Text style={{ color: '#666', fontSize: 10, textAlign: 'center', width: '90%' }} numberOfLines={5}>
        {error.stack}
      </Text>
    </View>
  );
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode; Fallback: React.ComponentType<{ error: Error }> }, { hasError: boolean; error: Error | null }> {
  state = { hasError: false, error: null };
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: any) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }
  render() {
    if (this.state.hasError && this.state.error) {
      const Fallback = this.props.Fallback;
      return <Fallback error={this.state.error} />;
    }
    return this.props.children;
  }
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_900Black,
    Cinzel_600SemiBold,
    Cinzel_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, backgroundColor: '#ECEDF1' }} />;
  }
  return (
    <ErrorBoundary Fallback={RootErrorFallback}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <StoreProvider>
            <GamificationProvider>
              <AppContent />
            </GamificationProvider>
          </StoreProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
