import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Platform,
  useWindowDimensions,
  Pressable,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUserStore } from '../../store/useUserStore';
import { useThemeStore, useUiStyle, useQuestTheme, type QuestPalette } from '../../store/useThemeStore';
import { AppIcon } from './AppIcon';
import { XPBar } from './XPBar';
import { feedback } from '../../utils/feedback';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, LETTER_SPACING,
  BREAKPOINTS, ZINDEX,
} from '../../constants/theme';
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

function useDateEyebrow(): string {
  return useMemo(
    () =>
      new Date()
        .toLocaleDateString('en-US', {
          weekday: 'short',
          month:   'short',
          day:     'numeric',
        })
        .toUpperCase(),
    [],
  );
}

// ─── Nav Items ────────────────────────────────────────────────────────────────
export interface NavItem {
  id:        string;
  label:     string;
  icon:      React.ReactNode;
  iconName?: string;
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface AppShellProps {
  children:         React.ReactNode;
  navItems:         NavItem[];
  activeNav:        string;
  onNavPress:       (id: string) => void;
  headerTitle?:     string;
  headerRight?:     React.ReactNode;
  onSettingsPress?: () => void;
  settingsActive?:  boolean;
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
  onSettingsPress,
  settingsActive = false,
}: {
  title?:           string;
  right?:           React.ReactNode;
  topInset:         number;
  onSettingsPress?: () => void;
  settingsActive?:  boolean;
}) {
  const q = useQuestTheme();
  const styles = useStyles();
  const chronicle = useUiStyle() === 'chronicle';
  const coins    = useUserStore((s) => s.coins);
  const eyebrow  = useDateEyebrow();

  return (
    <View
      style={[
        styles.header,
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
          {title ? (
            <Text style={[styles.headerTitle, chronicle && styles.headerTitleCh]} numberOfLines={1}>
              {title}
            </Text>
          ) : (
            <Text style={[styles.wordmark, { color: chronicle ? CH.gold : q.gold }]} numberOfLines={1}>
              LIFE<Text style={{ color: chronicle ? CH.cream : q.ink }}>QUEST</Text>
            </Text>
          )}
        </View>
      </View>

      {/* XP bar — center */}
      <View style={styles.headerCenter}>
        <XPBar compact style={{ width: 96 }} />
      </View>

      {/* Right slot: coins + custom + settings */}
      <View style={styles.headerRight}>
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
                item.iconName ? (
                  <AppIcon
                    name={item.iconName}
                    size={19}
                    color={isActive ? CH.goldDeep : CH.muted}
                  />
                ) : item.icon
              ) : (
                <View
                  key={isActive ? 'active' : 'inactive'}
                  style={isActive ? styles.navIconWellActive : styles.navIconWell}
                >
                  {item.iconName ? (
                    <AppIcon
                      name={item.iconName}
                      size={21}
                      color={isActive ? q.gold : q.mute}
                    />
                  ) : item.icon}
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
  const q = useQuestTheme();
  const styles = useStyles();
  const chronicle = useUiStyle() === 'chronicle';

  return (
    <View style={[styles.sidebar, chronicle && styles.sidebarCh, { paddingTop: topInset + SPACING[4] }]}>
      <View style={styles.wordmarkRow}>
        <Text style={[styles.wordmark, chronicle && { color: CH.cream }]}>LifeQuest</Text>
        <View style={[styles.wordmarkDot, chronicle && { backgroundColor: CH.gold }]} />
      </View>

      {/* Nav items */}
      {items.map((item) => {
        const isActive = item.id === active;
        return (
          <Pressable
            key={item.id}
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
              {item.iconName ? (
                <AppIcon
                  name={item.iconName}
                  size={18}
                  color={isActive ? q.gold : q.mute}
                />
              ) : item.icon}
            </View>
            <Text
              style={[
                styles.sidebarLabel,
                isActive && styles.sidebarLabelActive,
                chronicle && isActive && { color: CH.cream },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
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
  onSettingsPress,
  settingsActive = false,
}: AppShellProps) {
  const styles = useStyles();
  const insets    = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isTablet  = width >= BREAKPOINTS.tablet;
  const mode      = useThemeStore((s) => s.mode);
  const chronicle = useUiStyle() === 'chronicle';

  return (
    <View style={[styles.root, chronicle && styles.rootCh]}>
      {chronicle && <ChronicleBackdrop />}
      <StatusBar
        barStyle={chronicle || mode === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent={Platform.OS === 'android'}
      />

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
            <AppHeader
              title={headerTitle}
              right={headerRight}
              topInset={insets.top}
              onSettingsPress={onSettingsPress}
              settingsActive={settingsActive}
            />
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
            onSettingsPress={onSettingsPress}
            settingsActive={settingsActive}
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
  },

  // Header
  header: {
    flexDirection:     'row',
    alignItems:        'center',
    paddingHorizontal: SPACING[4],
    paddingBottom:     SPACING[3],
    borderBottomWidth: 1,
    borderBottomColor: q.line,
    zIndex:            ZINDEX.sticky,
    gap:               SPACING[2],
  },
  headerCh: {
    borderBottomWidth: 1,
    borderBottomColor: CH.hairline,
    backgroundColor:   'rgba(9,16,25,0.55)',
    paddingBottom:     SPACING[3],
  },
  headerLeft: {
    flex:          1,
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
  },
  headerCenter: {
    alignItems: 'center',
  },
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
  coinPill: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[1],
    height:            36,
    borderRadius:      18,
    paddingHorizontal: SPACING[2.5],
    backgroundColor:   q.raisedFill,
    shadowColor:       q.shadow,
    shadowOffset:      { width: 4, height: 5 },
    shadowOpacity:     0.5,
    shadowRadius:      9,
    elevation:         5,
  },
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
  navWrap: {
    paddingHorizontal: SPACING[3],
    paddingTop:        SPACING[1],
    zIndex:            ZINDEX.sticky,
  },
  navPanel: {
    flexDirection:     'row',
    alignItems:        'center',
    borderRadius:      26,
    backgroundColor:   q.raisedFill,
    paddingVertical:   SPACING[2],
    paddingHorizontal: SPACING[2],
    shadowColor:       q.shadow,
    shadowOffset:      { width: 5, height: 6 },
    shadowOpacity:     0.5,
    shadowRadius:      12,
    elevation:         8,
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
  },
  navLabel: {
    fontSize: FONT_SIZE.xs,
    letterSpacing: LETTER_SPACING.wide,
  },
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
  },
  sidebarItem: {
    flexDirection:    'row',
    alignItems:       'center',
    paddingHorizontal: SPACING[4],
    paddingVertical:  SPACING[3],
    gap:              SPACING[3],
  },
  sidebarItemActive: {
    backgroundColor: q.recessFill,
    borderRadius:    RADIUS.lg,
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
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.base,
    color:      q.mute,
  },
  sidebarLabelActive: {
    color:      q.ink,
    fontFamily: FONTS.bodyBold,
  },
  tabletContent: {
    flex: 1,
  },
});

export default AppShell;
