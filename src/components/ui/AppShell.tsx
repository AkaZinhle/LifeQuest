import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Platform,
  useWindowDimensions,
  ViewStyle,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { XPBar } from './XPBar';
import { CoinBadge } from './CoinBadge';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, LETTER_SPACING,
  BREAKPOINTS, DURATION, ZINDEX, SHADOW,
} from '../../constants/theme';

// ─── Nav Items ────────────────────────────────────────────────────────────────
export interface NavItem {
  id:     string;
  label:  string;
  icon:   React.ReactNode;
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface AppShellProps {
  children:      React.ReactNode;
  navItems:      NavItem[];
  activeNav:     string;
  onNavPress:    (id: string) => void;
  headerTitle?:  string;
  headerRight?:  React.ReactNode;
}

// ─── Background Aura — subtle animated radial gradient orbs ──────────────────
function BackgroundAura() {
  const t = useTheme();

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Top-left orb */}
      <View
        style={[
          styles.auraOrb,
          {
            top:             -80,
            left:            -60,
            width:           260,
            height:          260,
            backgroundColor: t.accentPurple,
            opacity:         0.07,
          },
        ]}
      />
      {/* Bottom-right orb */}
      <View
        style={[
          styles.auraOrb,
          {
            bottom:          -100,
            right:           -80,
            width:           300,
            height:          300,
            backgroundColor: t.accentGold,
            opacity:         0.05,
          },
        ]}
      />
      {/* Center accent */}
      <View
        style={[
          styles.auraOrb,
          {
            top:             '40%',
            left:            '20%',
            width:           180,
            height:          180,
            backgroundColor: t.interactive,
            opacity:         0.04,
          },
        ]}
      />
    </View>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────────
function AppHeader({
  title,
  right,
  topInset,
}: {
  title?:    string;
  right?:    React.ReactNode;
  topInset:  number;
}) {
  const t = useTheme();

  return (
    <View
      style={[
        styles.header,
        {
          paddingTop:      topInset + SPACING[2],
          borderBottomColor: t.bgPanelBorder,
          backgroundColor:  'rgba(0,0,0,0.15)',
        },
      ]}
    >
      {/* Title */}
      <View style={styles.headerLeft}>
        {title ? (
          <Text style={[styles.headerTitle, { color: t.textPrimary }]}>
            {title}
          </Text>
        ) : (
          // Default: LifeQuest wordmark
          <Text style={[styles.wordmark, { color: t.accentGold }]}>
            LIFE<Text style={{ color: t.textPrimary }}>QUEST</Text>
          </Text>
        )}
      </View>

      {/* XP bar — center */}
      <View style={styles.headerCenter}>
        <XPBar compact style={{ width: 120 }} />
      </View>

      {/* Right slot: coins + custom */}
      <View style={styles.headerRight}>
        <CoinBadge compact showDelta />
        {right}
      </View>
    </View>
  );
}

// ─── Bottom Tab Bar ───────────────────────────────────────────────────────────
function BottomNav({
  items,
  active,
  onPress,
  bottomInset,
}: {
  items:       NavItem[];
  active:      string;
  onPress:     (id: string) => void;
  bottomInset: number;
}) {
  const t = useTheme();

  return (
    <View
      style={[
        styles.bottomNav,
        {
          paddingBottom:   bottomInset + SPACING[2],
          backgroundColor: t.bgPanel,
          borderTopColor:  t.bgPanelBorder,
        },
        SHADOW.md,
      ]}
    >
      {items.map((item) => {
        const isActive = item.id === active;
        return (
          <TouchableOpacity
            key={item.id}
            onPress={() => onPress(item.id)}
            style={styles.navItem}
            activeOpacity={0.7}
          >
            {/* Active indicator dot */}
            {isActive && (
              <View
                style={[styles.activeDot, { backgroundColor: t.accentGold }]}
              />
            )}
            <View
              style={[
                styles.navIcon,
                isActive && {
                  backgroundColor: `${t.accentGold}22`,
                  borderColor:     `${t.accentGold}55`,
                },
              ]}
            >
              {item.icon}
            </View>
            <Text
              style={[
                styles.navLabel,
                {
                  color: isActive ? t.accentGold : t.textMuted,
                  fontFamily: isActive ? FONTS.bodySemiBold : FONTS.body,
                },
              ]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ─── Sidebar (Tablet / Desktop) ───────────────────────────────────────────────
function Sidebar({
  items,
  active,
  onPress,
  topInset,
}: {
  items:    NavItem[];
  active:   string;
  onPress:  (id: string) => void;
  topInset: number;
}) {
  const t = useTheme();

  return (
    <View
      style={[
        styles.sidebar,
        {
          paddingTop:       topInset + SPACING[4],
          backgroundColor:  t.bgPanel,
          borderRightColor: t.bgPanelBorder,
        },
      ]}
    >
      <Text style={[styles.wordmark, { color: t.accentGold, marginBottom: SPACING[8] }]}>
        LIFE<Text style={{ color: t.textPrimary }}>QUEST</Text>
      </Text>

      {/* XP + Coins */}
      <View style={{ paddingHorizontal: SPACING[4], marginBottom: SPACING[6] }}>
        <XPBar />
        <View style={{ marginTop: SPACING[3] }}>
          <CoinBadge showDelta />
        </View>
      </View>

      {/* Nav items */}
      {items.map((item) => {
        const isActive = item.id === active;
        return (
          <TouchableOpacity
            key={item.id}
            onPress={() => onPress(item.id)}
            activeOpacity={0.7}
            style={[
              styles.sidebarItem,
              isActive && {
                backgroundColor: `${t.accentGold}18`,
                borderRightWidth: 3,
                borderRightColor: t.accentGold,
              },
            ]}
          >
            <View style={styles.sidebarIcon}>{item.icon}</View>
            <Text
              style={[
                styles.sidebarLabel,
                {
                  color: isActive ? t.accentGold : t.textSecondary,
                  fontFamily: isActive ? FONTS.bodySemiBold : FONTS.body,
                },
              ]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ─── AppShell ─────────────────────────────────────────────────────────────────
export function AppShell({
  children,
  navItems,
  activeNav,
  onNavPress,
  headerTitle,
  headerRight,
}: AppShellProps) {
  const t           = useTheme();
  const insets      = useSafeAreaInsets();
  const { width }   = useWindowDimensions();
  const isTablet    = width >= BREAKPOINTS.tablet;

  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={t.bgPrimary}
        translucent={Platform.OS === 'android'}
      />

      {/* Animated background aura orbs */}
      <BackgroundAura />

      {/* Tablet: Sidebar layout */}
      {isTablet ? (
        <View style={styles.tabletLayout}>
          <Sidebar
            items={navItems}
            active={activeNav}
            onPress={onNavPress}
            topInset={insets.top}
          />
          <View style={styles.tabletContent}>
            {headerTitle && (
              <AppHeader
                title={headerTitle}
                right={headerRight}
                topInset={insets.top}
              />
            )}
            <View style={styles.screenContent}>{children}</View>
          </View>
        </View>
      ) : (
        /* Phone: Header + Bottom Tab layout */
        <>
          <AppHeader
            title={headerTitle}
            right={headerRight}
            topInset={insets.top}
          />
          <View style={styles.screenContent}>{children}</View>
          <BottomNav
            items={navItems}
            active={activeNav}
            onPress={onNavPress}
            bottomInset={insets.bottom}
          />
        </>
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  auraOrb: {
    position:     'absolute',
    borderRadius: 9999,
    // Blur is faked via large border-radius + low opacity — native BlurView
    // is reserved for panels to avoid overdraw budget issues
  },

  // Header
  header: {
    flexDirection:   'row',
    alignItems:      'center',
    paddingHorizontal: SPACING[4],
    paddingBottom:   SPACING[3],
    borderBottomWidth: 1,
    zIndex:          ZINDEX.sticky,
    gap:             SPACING[3],
  },
  headerLeft: {
    flex: 1,
  },
  headerCenter: {
    flex:        2,
    alignItems:  'center',
  },
  headerRight: {
    flex:           1,
    flexDirection:  'row',
    justifyContent: 'flex-end',
    alignItems:     'center',
    gap:            SPACING[2],
  },
  headerTitle: {
    fontFamily: FONTS.displayBold,
    fontSize:   FONT_SIZE.lg,
    letterSpacing: LETTER_SPACING.wide,
  },
  wordmark: {
    fontFamily: FONTS.displayBold,
    fontSize:   FONT_SIZE.md,
    letterSpacing: LETTER_SPACING.widest,
  },

  // Bottom nav
  bottomNav: {
    flexDirection:  'row',
    borderTopWidth: 1,
    paddingTop:     SPACING[2],
    zIndex:         ZINDEX.sticky,
  },
  navItem: {
    flex:           1,
    alignItems:     'center',
    gap:            SPACING[0.5],
    position:       'relative',
  },
  activeDot: {
    position:     'absolute',
    top:          -SPACING[2],
    width:        20,
    height:       2,
    borderRadius: RADIUS.full,
  },
  navIcon: {
    width:        36,
    height:       36,
    borderRadius: RADIUS.lg,
    borderWidth:  1,
    borderColor:  'transparent',
    alignItems:   'center',
    justifyContent: 'center',
  },
  navLabel: {
    fontSize: FONT_SIZE.xs,
    letterSpacing: LETTER_SPACING.wide,
  },

  // Screen content area
  screenContent: {
    flex: 1,
    overflow: 'hidden',
  },

  // Tablet layout
  tabletLayout: {
    flex:         1,
    flexDirection: 'row',
  },
  sidebar: {
    width:            220,
    borderRightWidth: 1,
  },
  sidebarItem: {
    flexDirection:    'row',
    alignItems:       'center',
    paddingHorizontal: SPACING[4],
    paddingVertical:  SPACING[3],
    gap:              SPACING[3],
  },
  sidebarIcon: {
    width:  22,
    alignItems: 'center',
  },
  sidebarLabel: {
    fontSize: FONT_SIZE.base,
  },
  tabletContent: {
    flex: 1,
  },
});

export default AppShell;
