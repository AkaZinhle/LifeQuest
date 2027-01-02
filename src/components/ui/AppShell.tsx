import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Platform,
  useWindowDimensions,
<<<<<<< Updated upstream
  ViewStyle,
  TouchableOpacity,
=======
  Pressable,
  Image,
>>>>>>> Stashed changes
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
<<<<<<< Updated upstream
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { XPBar } from './XPBar';
import { CoinBadge } from './CoinBadge';
=======
import { useUserStore } from '../../store/useUserStore';
import { useThemeStore, useUiStyle } from '../../store/useThemeStore';
import { AppIcon } from './AppIcon';
import { feedback } from '../../utils/feedback';
>>>>>>> Stashed changes
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, LETTER_SPACING,
  BREAKPOINTS, DURATION, ZINDEX, SHADOW,
} from '../../constants/theme';
<<<<<<< Updated upstream
=======
import { useQuestTheme, type QuestPalette } from '../../store/useThemeStore';
import { wallpaperById } from '../../constants/wallpapers';

// ─── Chronicle (game quest menu) constants ────────────────────────────────────
const CH = {
  ink:        '#0B141E',
  cream:      '#ECE5D8',
  gold:       '#D9BE86',
  goldDeep:   '#9A7A33',
  muted:      '#8C9BAA',
  hairline:   'rgba(236,224,198,0.18)',
  hairlineHi: 'rgba(236,224,198,0.34)',
  panel:      'rgba(11,19,29,0.86)',
  glyph:      'Cinzel_700Bold',
  glyphSemi:  'Cinzel_600SemiBold',
};
>>>>>>> Stashed changes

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

// ─── Chronicle backdrop (atmospheric scene behind the glass panels) ───────────
function ChronicleBackdrop() {
  const styles = useStyles();
  const wallpaperId = useThemeStore((s) => s.wallpaper);
  const customUri   = useThemeStore((s) => s.customWallpaperUri);
  const preset      = wallpaperById(wallpaperId);

  const imageSource = wallpaperId === 'custom'
    ? (customUri ? { uri: customUri } : undefined)
    : (preset?.source !== undefined ? preset.source : undefined);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {imageSource ? (
        <>
          <Image source={imageSource} resizeMode="cover" style={StyleSheet.absoluteFill} />
          {/* Dark scrim keeps the gold panels and cream text readable */}
          <LinearGradient
            colors={['rgba(9,16,25,0.48)', 'rgba(9,16,25,0.64)', 'rgba(6,11,18,0.90)']}
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
        </>
      ) : (
        <>
          <LinearGradient
            colors={['#1E3348', '#142436', '#0B141E']}
            locations={[0, 0.5, 1]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.backdropGlow, styles.backdropGlowTop]} />
          <View style={[styles.backdropGlow, styles.backdropGlowBottom]} />
          <LinearGradient
            colors={['rgba(6,11,18,0)', 'rgba(6,11,18,0.60)']}
            style={StyleSheet.absoluteFill}
          />
        </>
      )}
      <View style={[styles.backdropDiamond, styles.backdropDiamondBig]} />
      <View style={[styles.backdropDiamond, styles.backdropDiamondSmall]} />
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
<<<<<<< Updated upstream
  const t = useTheme();
=======
  const q = useQuestTheme();
  const styles = useStyles();
  const chronicle = useUiStyle() === 'chronicle';
  const coins    = useUserStore((s) => s.coins);
  const eyebrow  = useDateEyebrow();
>>>>>>> Stashed changes

  return (
    <View
      style={[
        styles.header,
<<<<<<< Updated upstream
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
=======
        chronicle && styles.headerCh,
        { paddingTop: topInset + SPACING[2] },
      ]}
    >
      {/* Left: emblem + stacked title */}
      <View style={styles.headerLeft}>
        {chronicle ? (
          <View style={styles.crestChWrap} accessibilityLabel="LifeQuest">
            <View style={styles.crestChDiamond}>
              <View style={styles.crestChIcon}>
                <AppIcon name="cool:compass" size={16} color={CH.gold} />
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.crest} accessibilityLabel="LifeQuest">
            <AppIcon name="cool:compass" size={20} color={q.gold} />
          </View>
        )}
        <View style={styles.headerTitleWrap}>
          <Text style={[styles.eyebrow, chronicle && styles.eyebrowCh]} numberOfLines={1}>
            {eyebrow}
          </Text>
          <Text style={[styles.headerTitle, chronicle && styles.headerTitleCh]} numberOfLines={1}>
            {title ?? 'Home'}
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
        <CoinBadge compact showDelta />
        {right}
=======
        <View
          style={[styles.coinPill, chronicle && styles.coinPillCh]}
          accessibilityLabel={`${coins} coins`}
        >
          <AppIcon name="cool:coins" size={14} color={q.gold} />
          <Text style={[styles.coinText, chronicle && { color: CH.cream }]}>
            {coins.toLocaleString()}
          </Text>
        </View>
        {right}
        {onSettingsPress && (
          <Pressable
            onPress={() => { feedback.tap(); onSettingsPress(); }}
            style={[
              styles.settingsBtn,
              chronicle && styles.settingsBtnCh,
              settingsActive && (chronicle ? styles.settingsBtnActiveCh : styles.settingsBtnActive),
            ]}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            accessibilityState={{ selected: settingsActive }}
            hitSlop={6}
          >
            <AppIcon name="cool:settings" size={19} color={q.gold} />
          </Pressable>
        )}
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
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
=======
  const q = useQuestTheme();
  const styles = useStyles();
  const chronicle = useUiStyle() === 'chronicle';

  return (
    <View style={[styles.navWrap, { paddingBottom: bottomInset + SPACING[2] }]}>
      <View style={[styles.navPanel, chronicle && styles.navPanelCh]}>
        {items.map((item) => {
          const isActive = item.id === active;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                if (!isActive) feedback.select();
                onPress(item.id);
              }}
              style={[
                styles.navItem,
                chronicle && isActive && styles.navItemChActive,
              ]}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: isActive }}
            >
              {chronicle && isActive && <View style={styles.navChDiamond} />}
              {chronicle ? (
                <AppIcon
                  name={item.iconName}
                  size={19}
                  color={isActive ? CH.goldDeep : CH.muted}
                />
              ) : (
                <View
                  key={isActive ? 'active' : 'inactive'}
                  style={isActive ? styles.navIconWellActive : styles.navIconWell}
                >
                  <AppIcon
                    name={item.iconName}
                    size={21}
                    color={isActive ? q.gold : q.mute}
                  />
                </View>
              )}
              <Text
                style={[
                  styles.navLabel,
                  isActive && styles.navLabelActive,
                  chronicle && (isActive ? styles.navLabelChActive : styles.navLabelCh),
                ]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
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
=======
  const q = useQuestTheme();
  const styles = useStyles();
  const chronicle = useUiStyle() === 'chronicle';

  return (
    <View style={[styles.sidebar, chronicle && styles.sidebarCh, { paddingTop: topInset + SPACING[4] }]}>
      <View style={styles.wordmarkRow}>
        <Text style={[styles.wordmark, chronicle && { color: CH.cream }]}>LifeQuest</Text>
        <View style={[styles.wordmarkDot, chronicle && { backgroundColor: CH.gold }]} />
>>>>>>> Stashed changes
      </View>

      {/* Nav items */}
      {items.map((item) => {
        const isActive = item.id === active;
        return (
          <TouchableOpacity
            key={item.id}
<<<<<<< Updated upstream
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
=======
            onPress={() => {
              if (!isActive) feedback.select();
              onPress(item.id);
            }}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: isActive }}
            style={[
              styles.sidebarItem,
              isActive && styles.sidebarItemActive,
              chronicle && isActive && styles.sidebarItemChActive,
            ]}
          >
            <View style={styles.sidebarIcon}>
              <AppIcon
                name={item.iconName}
                size={18}
                color={isActive ? q.gold : q.mute}
              />
            </View>
            <Text
              style={[
                styles.sidebarLabel,
                isActive && styles.sidebarLabelActive,
                chronicle && isActive && { color: CH.cream },
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
  const t           = useTheme();
  const insets      = useSafeAreaInsets();
  const { width }   = useWindowDimensions();
  const isTablet    = width >= BREAKPOINTS.tablet;

  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={t.bgPrimary}
=======
  const styles = useStyles();
  const insets    = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isTablet  = width >= BREAKPOINTS.tablet;
  const mode      = useThemeStore((s) => s.mode);
  const chronicle = useUiStyle() === 'chronicle';

  const syncChip = headerRight;

  return (
    <View style={[styles.root, chronicle && styles.rootCh]}>
      {chronicle && <ChronicleBackdrop />}
      <StatusBar
        barStyle={chronicle || mode === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  auraOrb: {
    position:     'absolute',
    borderRadius: 9999,
    // Blur is faked via large border-radius + low opacity — native BlurView
    // is reserved for panels to avoid overdraw budget issues
=======
const useStyles = () => {
  const q = useQuestTheme();
  return useMemo(() => makeStyles(q), [q]);
};

const makeStyles = (q: QuestPalette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: q.bg },
  rootCh: { backgroundColor: CH.ink },

  // Chronicle backdrop
  backdropGlow: {
    position:     'absolute',
    width:        420,
    height:       420,
    borderRadius: 210,
  },
  backdropGlowTop: {
    top:             -150,
    left:            -160,
    backgroundColor: 'rgba(96,170,200,0.20)',
  },
  backdropGlowBottom: {
    bottom:          -140,
    right:           -140,
    backgroundColor: 'rgba(217,190,134,0.12)',
  },
  backdropDiamond: {
    position:    'absolute',
    borderWidth: 1,
    borderColor: 'rgba(236,224,198,0.09)',
    transform:   [{ rotate: '45deg' }],
  },
  backdropDiamondBig: {
    width:  380,
    height: 380,
    right:  -190,
    top:    90,
  },
  backdropDiamondSmall: {
    width:  180,
    height: 180,
    left:   -90,
    bottom: 220,
>>>>>>> Stashed changes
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
  headerCh: {
    borderBottomWidth:  1,
    borderBottomColor:  CH.hairline,
    backgroundColor:    'rgba(9,16,25,0.55)',
    paddingBottom:      SPACING[3],
  },
  headerLeft: {
    flex: 1,
  },
<<<<<<< Updated upstream
  headerCenter: {
    flex:        2,
    alignItems:  'center',
=======
  crest: {
    width:           42,
    height:          42,
    borderRadius:    21,
    backgroundColor: q.raisedFill,
    alignItems:      'center',
    justifyContent:  'center',
    shadowColor:     q.shadow,
    shadowOffset:    { width: 4, height: 5 },
    shadowOpacity:   0.5,
    shadowRadius:    9,
    elevation:       5,
  },
  crestChWrap: {
    width:          42,
    height:         42,
    alignItems:     'center',
    justifyContent: 'center',
  },
  crestChDiamond: {
    width:           30,
    height:          30,
    borderRadius:    4,
    borderWidth:     1,
    borderColor:     CH.gold,
    backgroundColor: 'rgba(217,190,134,0.12)',
    transform:       [{ rotate: '45deg' }],
    alignItems:      'center',
    justifyContent:  'center',
  },
  crestChIcon: {
    transform: [{ rotate: '-45deg' }],
  },
  headerTitleWrap: { flexShrink: 1 },
  eyebrow: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      10,
    letterSpacing: 0.4,
    color:         q.mute,
    marginBottom:  1,
  },
  eyebrowCh: {
    color:         CH.gold,
    letterSpacing: 1.6,
    fontSize:      9,
  },
  headerTitle: {
    fontFamily:    FONTS.displayBold,
    fontSize:      26,
    color:         q.ink,
    letterSpacing: -0.8,
>>>>>>> Stashed changes
  },
  headerTitleCh: {
    fontFamily:    CH.glyph,
    fontSize:      22,
    letterSpacing: 0.6,
    color:         CH.cream,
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
<<<<<<< Updated upstream
  wordmark: {
    fontFamily: FONTS.displayBold,
    fontSize:   FONT_SIZE.md,
    letterSpacing: LETTER_SPACING.widest,
=======
  coinPillCh: {
    borderRadius:      4,
    backgroundColor:   'rgba(15,25,37,0.75)',
    borderWidth:       1,
    borderColor:       CH.hairline,
    shadowOpacity:     0,
    elevation:         0,
  },
  coinText: {
    fontFamily:    FONTS.bodyBold,
    fontSize:      FONT_SIZE.sm + 1,
    color:         q.ink,
    letterSpacing: -0.2,
  },
  settingsBtn: {
    width:           36,
    height:          36,
    borderRadius:    18,
    alignItems:      'center',
    justifyContent:  'center',
    backgroundColor: q.raisedFill,
    shadowColor:     q.shadow,
    shadowOffset:    { width: 4, height: 5 },
    shadowOpacity:   0.5,
    shadowRadius:    9,
    elevation:       5,
  },
  settingsBtnActive: {
    backgroundColor: q.recessFill,
>>>>>>> Stashed changes
  },
  settingsBtnCh: {
    borderRadius:    4,
    backgroundColor: 'rgba(15,25,37,0.75)',
    borderWidth:     1,
    borderColor:     CH.hairline,
    shadowOpacity:   0,
    elevation:       0,
  },
  settingsBtnActiveCh: {
    backgroundColor: 'rgba(217,190,134,0.20)',
    borderColor:     CH.gold,
  },

  // Bottom nav
  bottomNav: {
    flexDirection:  'row',
    borderTopWidth: 1,
    paddingTop:     SPACING[2],
    zIndex:         ZINDEX.sticky,
  },
  navPanelCh: {
    borderRadius:      4,
    backgroundColor:   CH.panel,
    borderWidth:       1,
    borderColor:       CH.hairlineHi,
    paddingVertical:   6,
    paddingHorizontal: 4,
    shadowOpacity:     0,
    elevation:         0,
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
<<<<<<< Updated upstream
=======
    gap:            3,
  },
  navItemChActive: {
    backgroundColor: CH.cream,
    borderRadius:    3,
    marginHorizontal: 3,
    paddingVertical: 4,
  },
  navChDiamond: {
    position:        'absolute',
    top:             5,
    right:           8,
    width:           5,
    height:          5,
    backgroundColor: CH.goldDeep,
    transform:       [{ rotate: '45deg' }],
  },
  navIconWell: {
    width:           38,
    height:          38,
    borderRadius:    19,
    alignItems:      'center',
    justifyContent:  'center',
  },
  navIconWellActive: {
    width:           38,
    height:          38,
    borderRadius:    19,
    alignItems:      'center',
    justifyContent:  'center',
    backgroundColor: q.recessFill,
    borderWidth:     1,
    borderTopColor:  q.recessTop,
    borderLeftColor: q.recessTop,
    borderBottomColor: q.recessBot,
    borderRightColor: q.recessBot,
>>>>>>> Stashed changes
  },
  navLabel: {
    fontSize: FONT_SIZE.xs,
    letterSpacing: LETTER_SPACING.wide,
  },
<<<<<<< Updated upstream

  // Screen content area
=======
  navLabelActive: {
    color: q.ink,
  },
  navLabelCh: {
    color: CH.muted,
  },
  navLabelChActive: {
    color: '#1B2430',
    fontFamily: FONTS.bodyBold,
  },
  // Screen content
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
    borderRightWidth: 1,
=======
    backgroundColor:  q.surface,
    paddingHorizontal: SPACING[3],
    shadowColor:      q.shadow,
    shadowOffset:     { width: 4, height: 0 },
    shadowOpacity:    0.4,
    shadowRadius:     12,
    elevation:        6,
  },
  sidebarCh: {
    backgroundColor: 'rgba(10,18,28,0.72)',
    borderRightWidth: 1,
    borderRightColor: CH.hairline,
    shadowOpacity: 0,
    elevation: 0,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           6,
    marginBottom:  SPACING[8],
    paddingHorizontal: SPACING[2],
  },
  wordmark: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.lg,
    letterSpacing: -0.5,
    color:         q.ink,
  },
  wordmarkDot: {
    width:           6,
    height:          6,
    borderRadius:    3,
    backgroundColor: q.gold,
>>>>>>> Stashed changes
  },
  sidebarItem: {
    flexDirection:    'row',
    alignItems:       'center',
    paddingHorizontal: SPACING[4],
    paddingVertical:  SPACING[3],
    gap:              SPACING[3],
  },
  sidebarItemChActive: {
    backgroundColor: 'rgba(236,229,216,0.10)',
    borderRadius:    3,
    borderLeftWidth: 3,
    borderLeftColor: CH.gold,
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
