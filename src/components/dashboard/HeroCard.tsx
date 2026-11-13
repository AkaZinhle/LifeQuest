import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring,
  FadeIn,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../store/useThemeStore';
import { useUserStore } from '../../store/useUserStore';
import { PixelAvatar } from '../avatar/PixelAvatar';
import { XPBar, CoinBadge } from '../ui';
import { rankForLevel } from '../../constants/xpTable';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
  LETTER_SPACING,
} from '../../constants/theme';

// ─── Props ────────────────────────────────────────────────────────────────────
interface HeroCardProps {
  onAvatarPress: () => void;
}

export function HeroCard({ onAvatarPress }: HeroCardProps) {
  const t           = useTheme();
  const displayName = useUserStore((s) => s.displayName);
  const level       = useUserStore((s) => s.level);
  const xpTotal     = useUserStore((s) => s.xpTotal);
  const coins       = useUserStore((s) => s.coins);
  const rank        = rankForLevel(level);

  // Greeting based on time of day
  const hour     = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const avatarScale = useSharedValue(1);
  const handleAvatarPressIn  = () => { avatarScale.value = withSpring(0.95, { damping: 12 }); };
  const handleAvatarPressOut = () => { avatarScale.value = withSpring(1.0,  { damping: 10 }); };
  const avatarStyle = useAnimatedStyle(() => ({ transform: [{ scale: avatarScale.value }] }));

  return (
    <Animated.View entering={FadeIn.duration(300)} style={styles.card}>
      {/* Gradient background accent */}
      <LinearGradient
        colors={[`${rank.color}18`, 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: RADIUS['2xl'] }]}
      />

      {/* Card border */}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: RADIUS['2xl'],
            borderWidth:  1,
            borderColor:  `${rank.color}40`,
          },
        ]}
        pointerEvents="none"
      />

      <View style={styles.cardInner}>
        {/* Left: text info */}
        <View style={styles.heroInfo}>
          {/* Greeting */}
          <Text style={[styles.greeting, { color: t.textMuted }]}>
            {greeting},
          </Text>

          {/* Name */}
          <Text style={[styles.heroName, { color: t.textPrimary }]}>
            {displayName}
          </Text>

          {/* Rank badge */}
          <View style={[styles.rankBadge, { backgroundColor: `${rank.color}22`, borderColor: rank.color }]}>
            <Text style={{ fontSize: 12 }}>{rank.icon}</Text>
            <Text style={[styles.rankText, { color: rank.color }]}>
              {rank.title.toUpperCase()}
            </Text>
            <Text style={[styles.levelText, { color: rank.color }]}>
              Lv.{level}
            </Text>
          </View>

          {/* XP bar */}
          <View style={styles.xpWrap}>
            <XPBar compact style={styles.xpBar} />
          </View>

          {/* Stats row */}
          <View style={styles.statsRow}>
            <CoinBadge compact showDelta />
            <View style={[styles.statDivider, { backgroundColor: t.bgPanelBorder }]} />
            <View style={styles.stat}>
              <Text style={[styles.statVal, { color: t.accentGreen }]}>
                {xpTotal.toLocaleString()}
              </Text>
              <Text style={[styles.statLbl, { color: t.textMuted }]}>total XP</Text>
            </View>
          </View>
        </View>

        {/* Right: avatar */}
        <Animated.View style={avatarStyle}>
          <TouchableOpacity
            onPressIn={handleAvatarPressIn}
            onPressOut={handleAvatarPressOut}
            onPress={onAvatarPress}
            activeOpacity={1}
          >
            <PixelAvatar
              size="lg"
              showRing
              ringColor={rank.color}
              animated
            />
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS['2xl'],
    overflow:     'hidden',
    marginBottom: SPACING[3],
    ...SHADOW.md,
  },
  cardInner: {
    flexDirection: 'row',
    alignItems:    'center',
    padding:       SPACING[4],
    gap:           SPACING[3],
  },
  heroInfo: { flex: 1, gap: SPACING[2] },
  greeting: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },
  heroName: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE['2xl'],
    letterSpacing: LETTER_SPACING.tight,
  },
  rankBadge: {
    flexDirection:    'row',
    alignItems:       'center',
    alignSelf:        'flex-start',
    gap:              SPACING[1],
    borderWidth:      1,
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  2,
  },
  rankText:  { fontFamily: FONTS.displayBold, fontSize: 9, letterSpacing: 1.5 },
  levelText: { fontFamily: FONTS.mono, fontSize: 9 },
  xpWrap:    { width: '90%' },
  xpBar:     {},
  statsRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[3],
  },
  statDivider: { width: 1, height: 20 },
  stat:        { gap: 1 },
  statVal:     { fontFamily: FONTS.monoBold, fontSize: FONT_SIZE.sm },
  statLbl:     { fontFamily: FONTS.body, fontSize: 9 },
});
