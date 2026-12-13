import React, { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, Modal,
  StyleSheet, Dimensions, Vibration,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, withSequence, withDelay,
  runOnJS, FadeIn, ZoomIn,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon } from '../ui';
import { useUserStore } from '../../store/useUserStore';
import { GlassPanel, GoldDivider, XPBar } from '../ui';
import { XPParticles } from '../particles';
import { rankForLevel, didRankUp, xpForLevel } from '../../constants/xpTable';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
  DURATION, ZINDEX, LETTER_SPACING,
} from '../../constants/theme';

const { width: SW, height: SH } = Dimensions.get('window');

// ─── Props ────────────────────────────────────────────────────────────────────
interface LevelUpModalProps {
  visible:    boolean;
  newLevel:   number;
  prevLevel:  number;
  onDismiss:  () => void;
}

// ─── Starburst background ─────────────────────────────────────────────────────
function Starburst({ color }: { color: string }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: 12 }, (_, i) => (
        <View
          key={i}
          style={[
            styles.ray,
            {
              backgroundColor: color,
              transform: [
                { rotate: `${i * 30}deg` },
                { translateY: -SH * 0.6 },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

// ─── LevelUpModal ─────────────────────────────────────────────────────────────
export function LevelUpModal({
  visible, newLevel, prevLevel, onDismiss,
}: LevelUpModalProps) {
  const t          = useTheme();
  const rank       = rankForLevel(newLevel);
  const isRankUp   = didRankUp(prevLevel, newLevel);
  const xpNeeded   = xpForLevel(newLevel);

  // ── Entrance animations ────────────────────────────────────────────────────
  const bgOpacity   = useSharedValue(0);
  const cardScale   = useSharedValue(0.6);
  const cardOpacity = useSharedValue(0);
  const numScale    = useSharedValue(0.3);
  const rayRotate   = useSharedValue(0);

  const [particleActive, setParticleActive] = React.useState(false);

  useEffect(() => {
    if (!visible) return;

    Vibration.vibrate([0, 80, 60, 120]);

    bgOpacity.value   = withTiming(1, { duration: DURATION.normal });
    cardScale.value   = withDelay(100, withSpring(1, { damping: 14, stiffness: 180 }));
    cardOpacity.value = withDelay(100, withTiming(1, { duration: DURATION.normal }));
    numScale.value    = withDelay(300, withSpring(1, { damping: 8, stiffness: 200 }));

    // Slow-spin the starburst rays
    rayRotate.value   = withDelay(200,
      withTiming(360, { duration: 8000 })
    );

    // Fire particles after card appears
    const t1 = setTimeout(() => setParticleActive(true), 500);
    const t2 = setTimeout(() => setParticleActive(false), 500 + DURATION.particle + 100);

    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [visible]);

  const bgStyle   = useAnimatedStyle(() => ({ opacity: bgOpacity.value }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity:   cardOpacity.value,
    transform: [{ scale: cardScale.value }],
  }));
  const numStyle  = useAnimatedStyle(() => ({
    transform: [{ scale: numScale.value }],
  }));
  const rayStyle  = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rayRotate.value}deg` }],
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      {/* Scrim */}
      <Animated.View style={[styles.scrim, bgStyle]}>
        {/* Particle burst — centred in the screen */}
        <XPParticles
          active={particleActive}
          count={20}
          originX={SW / 2}
          originY={SH * 0.4}
          colors={[rank.color, '#F4C542', '#FFFFFF', '#72D97A', rank.color]}
        />

        {/* Starburst */}
        <Animated.View style={[StyleSheet.absoluteFill, rayStyle]} pointerEvents="none">
          <Starburst color={`${rank.color}18`} />
        </Animated.View>

        {/* Main card */}
        <Animated.View style={[styles.cardWrap, cardStyle]}>
          <GlassPanel accentBorder padding={false} style={styles.card}>

            {/* Top accent band */}
            <LinearGradient
              colors={[`${rank.color}40`, 'transparent']}
              style={styles.topBand}
            />

            <View style={styles.cardContent}>
              {/* Rank icon */}
              <Animated.View style={[{ alignItems: 'center', justifyContent: 'center' }, numStyle]}>
                <AppIcon name={rank.icon} size={32} color={rank.color} />
              </Animated.View>

              {/* Level number */}
              <Animated.View style={numStyle}>
                <Text style={[styles.levelLabel, { color: t.textMuted }]}>
                  LEVEL
                </Text>
                <Text style={[styles.levelNum, { color: rank.color }]}>
                  {newLevel}
                </Text>
              </Animated.View>

              {/* Rank name */}
              {isRankUp ? (
                <Animated.View
                  entering={ZoomIn.delay(600).springify()}
                  style={[styles.rankBadge, { backgroundColor: rank.color }]}
                >
                  <Text style={[styles.rankUpText, { color: '#1A1628' }]}>
                    RANK UP
                  </Text>
                  <Text style={[styles.rankTitle, { color: '#1A1628' }]}>
                    {rank.title.toUpperCase()}
                  </Text>
                </Animated.View>
              ) : (
                <Text style={[styles.rankName, { color: rank.color }]}>
                  {rank.title}
                </Text>
              )}

              <GoldDivider animated margin={SPACING[4]} />

              {/* XP needed for next level */}
              <Text style={[styles.nextLevelText, { color: t.textMuted }]}>
                {xpNeeded.toLocaleString()} XP to reach level {newLevel + 1}
              </Text>

              {/* XP bar showing current progress */}
              <XPBar style={{ marginTop: SPACING[2] }} />

              <GoldDivider margin={SPACING[4]} />

              {/* Dismiss button */}
              <TouchableOpacity
                onPress={onDismiss}
                style={[styles.dismissBtn, { backgroundColor: rank.color }]}
                activeOpacity={0.85}
              >
                <Text style={[styles.dismissText, { color: '#1A1628' }]}>
                  {isRankUp ? `Embrace the ${rank.title}!` : 'Continue the Quest'}
                </Text>
              </TouchableOpacity>
            </View>
          </GlassPanel>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  scrim: {
    flex:            1,
    backgroundColor: 'rgba(10,10,25,0.88)',
    alignItems:      'center',
    justifyContent:  'center',
    zIndex:          ZINDEX.levelUp,
  },
  ray: {
    position:      'absolute',
    width:         2,
    height:        SH,
    top:           SH / 2,
    left:          SW / 2,
    transformOrigin: 'top',
    opacity:       0.5,
  },
  cardWrap: {
    width:     Math.min(SW - SPACING[10] * 2, 340),
    zIndex:    2,
  },
  card: {
    overflow: 'hidden',
  },
  topBand: {
    height:      6,
    width:       '100%',
  },
  cardContent: {
    padding:    SPACING[6],
    alignItems: 'center',
    gap:        SPACING[3],
  },
  rankIcon: {
    fontSize: 52,
    lineHeight: 64,
  },
  levelLabel: {
    fontFamily:    FONTS.display,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: LETTER_SPACING.widest,
    textAlign:     'center',
    marginBottom:  -SPACING[1],
  },
  levelNum: {
    fontFamily: FONTS.displayBold,
    fontSize:   72,
    lineHeight: 80,
    textAlign:  'center',
  },
  rankName: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.xl,
    letterSpacing: LETTER_SPACING.wider,
    textAlign:     'center',
  },
  rankBadge: {
    borderRadius:     RADIUS.xl,
    paddingHorizontal: SPACING[6],
    paddingVertical:  SPACING[2],
    alignItems:       'center',
    gap:              2,
    ...SHADOW.gold,
  },
  rankUpText: {
    fontFamily:    FONTS.display,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: LETTER_SPACING.widest,
  },
  rankTitle: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.xl,
    letterSpacing: LETTER_SPACING.wide,
  },
  nextLevelText: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.sm,
    textAlign:  'center',
  },
  dismissBtn: {
    width:         '100%',
    borderRadius:  RADIUS['2xl'],
    paddingVertical: SPACING[4],
    alignItems:    'center',
    ...SHADOW.gold,
  },
  dismissText: {
    fontFamily: FONTS.displayBold,
    fontSize:   FONT_SIZE.base,
    letterSpacing: LETTER_SPACING.wide,
  },
});

export default LevelUpModal;
