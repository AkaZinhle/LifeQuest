import React, { useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Image,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, useQuestTheme, QuestPalette } from '../../store/useThemeStore';
import { useUserStore } from '../../store/useUserStore';
import { AppIcon, XPBar, CoinBadge } from '../ui';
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
  const t   = useTheme();
  const q   = useQuestTheme();
  const styles = useStyles();
  const displayName     = useUserStore((s) => s.displayName);
  const profilePhotoUri = useUserStore((s) => s.profilePhotoUri);
  const level           = useUserStore((s) => s.level);
  const xpTotal         = useUserStore((s) => s.xpTotal);
  const coins           = useUserStore((s) => s.coins);
  const rank            = rankForLevel(level);

  // Greeting based on time of day
  const hour     = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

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

      {/* The whole top section opens the profile. */}
      <TouchableOpacity onPress={onAvatarPress} activeOpacity={0.85}>
        {/* Left: text info */}
        <View style={styles.topRow}>
          <View style={styles.left}>
            {/* Greeting */}
            <Text style={[styles.greeting, { color: q.mute }]}>
              {greeting},
            </Text>

            {/* Name */}
            <Text style={[styles.name, { color: q.ink }]} numberOfLines={1}>
              {displayName || 'Hero'}
            </Text>

            {/* Rank badge */}
            <View style={[styles.rankBadge, { backgroundColor: `${rank.color}22`, borderColor: rank.color }]}>
              <AppIcon name={rank.icon} size={12} color={rank.color} />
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
                <Text style={[styles.statLbl, { color: q.mute }]}>total XP</Text>
              </View>
            </View>
          </View>

          {/* Right: Profile Picture Frame */}
          <View
            style={[
              styles.profileFrame,
              {
                borderColor: rank.color,
                shadowColor: rank.color,
              },
            ]}
          >
            {profilePhotoUri ? (
              <Image
                source={{ uri: profilePhotoUri }}
                style={styles.profilePhoto}
                resizeMode="cover"
              />
            ) : (
              <LinearGradient
                colors={[`${rank.color}35`, `${rank.color}15`]}
                style={styles.profilePlaceholder}
              >
                <Text style={[styles.profileInitials, { color: rank.color }]}>
                  {displayName ? displayName.charAt(0).toUpperCase() : 'H'}
                </Text>
              </LinearGradient>
            )}

            {/* Profile chevron badge */}
            <View style={[styles.photoBadge, { backgroundColor: rank.color }]}>
              <AppIcon name="cool:chevron-right" size={12} color="#1A1628" />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

function makeHeroCardStyles(q: QuestPalette) {
  return StyleSheet.create({
  card: {
    borderRadius: RADIUS['2xl'],
    overflow:     'hidden',
    marginBottom: SPACING[3],
    ...SHADOW.md,
  },

  topRow: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    gap:            SPACING[3],
  },
  left: {
    flex: 1,
    gap:  2,
  },
  greeting: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
    color:      '#6B6490',
  },
  name: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE['3xl'],
    color:         q.ink,
    letterSpacing: -1.2,
  },

  // Recessed info strip
  recess: {
    flexDirection:     'row',
    alignItems:        'center',
    borderRadius:      18,
    backgroundColor:   'rgba(40,44,74,0.5)',
    borderWidth:       1,
    borderColor:       'rgba(180,160,255,0.15)',
    borderLeftColor:   '#9B79F0',
    paddingHorizontal: SPACING[4],
    paddingVertical:   SPACING[2] + 2,
    marginTop:         SPACING[4],
  },
  recessCol: { flex: 1 },
  recessColRight: { alignItems: 'flex-end' },
  recessDivider: {
    width:           1,
    height:          26,
    backgroundColor: 'rgba(180,160,255,0.15)',
    marginHorizontal: SPACING[3],
  },
  recessLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
    color:      '#6B6490',
    marginBottom: 1,
  },
  recessValue: {
    fontFamily:    FONTS.bodyBold,
    fontSize:      FONT_SIZE.base + 1,
    color:         '#F0EEFF',
    letterSpacing: -0.2,
  },
  recessRow: { flex: 1, gap: SPACING[2] },
  recessRight: { alignItems: 'flex-end' },

  // XP bar
  xpRow: {
    flexDirection: 'row',
    alignItems:    'center',
    padding:       SPACING[4],
    gap:           SPACING[3],
  },
  heroInfo: { flex: 1, gap: SPACING[2] },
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
  statLbl:     { fontFamily: FONTS.body, fontSize: 9, color: q.mute },

  // Profile Picture Frame
  profileFrame: {
    width:          88,
    height:         88,
    borderRadius:   44,
    borderWidth:    2.5,
    position:       'relative',
    justifyContent: 'center',
    alignItems:     'center',
    overflow:       'visible',
    shadowOffset:   { width: 0, height: 0 },
    shadowOpacity:  0.8,
    shadowRadius:   10,
    elevation:      6,
  },
  profilePhoto: {
    width:        80,
    height:       80,
    borderRadius: 40,
  },
  profilePlaceholder: {
    width:          80,
    height:         80,
    borderRadius:   40,
    alignItems:     'center',
    justifyContent: 'center',
  },
  profileInitials: {
    fontFamily: FONTS.displayBold,
    fontSize:   32,
  },
  photoBadge: {
    position:        'absolute',
    bottom:          -2,
    right:           -2,
    width:           24,
    height:          24,
    borderRadius:    12,
    alignItems:      'center',
    justifyContent:  'center',
    borderWidth:     1.5,
    borderColor:     '#1A1628',
  },
});
}

const useStyles = () => {
  const q = useQuestTheme();
  return useMemo(() => makeHeroCardStyles(q), [q]);
};

export default HeroCard;
