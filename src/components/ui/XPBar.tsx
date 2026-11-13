import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
  withDelay,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../store/useThemeStore';
import { useUserStore, selectXPRatio, selectLevel } from '../../store/useUserStore';
import { FONTS, FONT_SIZE, SPACING, RADIUS, DURATION, LETTER_SPACING } from '../../constants/theme';

// ─── Props ────────────────────────────────────────────────────────────────────
interface XPBarProps {
  /** Compact mode: only the bar, no labels. Used in nav header. */
  compact?:  boolean;
  style?:    ViewStyle;
  testID?:   string;
}

export function XPBar({ compact = false, style, testID }: XPBarProps) {
  const t            = useTheme();
  const xpRatio      = useUserStore(selectXPRatio);
  const level        = useUserStore(selectLevel);
  const xpTotal      = useUserStore((s) => s.xpTotal);
  const xpCurrent    = useUserStore((s) => s.xpCurrentLevel);
  const xpToNext     = useUserStore((s) => s.xpToNextLevel);

  // ── Bar fill animation ─────────────────────────────────────────────────────
  const fillWidth = useSharedValue(xpRatio);

  useEffect(() => {
    fillWidth.value = withSpring(xpRatio, {
      damping:   20,
      stiffness: 120,
      mass:      0.8,
    });
  }, [xpRatio]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${fillWidth.value * 100}%` as any,
  }));

  // ── Shimmer animation on the bar fill ─────────────────────────────────────
  const shimmerX = useSharedValue(-200);

  useEffect(() => {
    const loop = () => {
      shimmerX.value = withSequence(
        withTiming(-200, { duration: 0 }),
        withDelay(2000, withTiming(400, { duration: DURATION.xslow * 2 })),
      );
      setTimeout(loop, 4000);
    };
    loop();
  }, []);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmerX.value }],
  }));

  const capDotStyle = useAnimatedStyle(() => ({
    left: `${Math.max(fillWidth.value * 100 - 1, 0)}%` as any,
  }));

  // ── Render ─────────────────────────────────────────────────────────────────
  if (compact) {
    return (
      <View testID={testID} style={[styles.compactWrap, style]}>
        <View style={[styles.track, { backgroundColor: t.bgCard }]}>
          <Animated.View style={[styles.fill, fillStyle]}>
            <LinearGradient
              colors={[t.accentGreen, t.accentGold]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
            {/* Shimmer sweep */}
            <Animated.View style={[styles.shimmer, shimmerStyle]} />
          </Animated.View>
        </View>
      </View>
    );
  }

  return (
    <View testID={testID} style={[styles.wrap, style]}>
      {/* Level badge + labels row */}
      <View style={styles.labelRow}>
        <View style={[styles.levelBadge, { backgroundColor: t.accentGold }]}>
          <Text style={[styles.levelText, { color: t.textOnAccent }]}>
            LV
          </Text>
          <Text style={[styles.levelNum, { color: t.textOnAccent }]}>
            {level}
          </Text>
        </View>

        <View style={styles.labelRight}>
          <Text style={[styles.xpLabel, { color: t.textSecondary }]}>
            {xpCurrent.toLocaleString()}
            <Text style={{ color: t.textMuted }}>
              {' '}/ {xpToNext.toLocaleString()} XP
            </Text>
          </Text>
          <Text style={[styles.totalLabel, { color: t.textMuted }]}>
            {xpTotal.toLocaleString()} total
          </Text>
        </View>
      </View>

      {/* Progress track */}
      <View style={[styles.track, styles.trackFull, { backgroundColor: t.bgCard }]}>
        <Animated.View style={[styles.fill, fillStyle]}>
          <LinearGradient
            colors={[t.accentGreen, t.accentGold]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
          {/* Shimmer sweep */}
          <Animated.View style={[styles.shimmer, shimmerStyle]} />
        </Animated.View>

        {/* End-cap glow dot */}
        <Animated.View
          style={[
            styles.capDot,
            { backgroundColor: t.accentGold },
            capDotStyle,
          ]}
        />
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const TRACK_HEIGHT    = 8;
const COMPACT_HEIGHT  = 5;

const styles = StyleSheet.create({
  wrap: {
    gap: SPACING[2],
  },
  compactWrap: {},
  labelRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            SPACING[3],
  },
  levelBadge: {
    flexDirection:  'row',
    alignItems:     'baseline',
    paddingHorizontal: SPACING[2],
    paddingVertical:   SPACING[0.5],
    borderRadius:   SPACING[1],
    gap:            2,
  },
  levelText: {
    fontFamily: FONTS.display,
    fontSize:   FONT_SIZE.xs,
    letterSpacing: LETTER_SPACING.widest,
  },
  levelNum: {
    fontFamily: FONTS.displayBold,
    fontSize:   FONT_SIZE.md,
  },
  labelRight: {
    flex: 1,
    gap: 1,
  },
  xpLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
  totalLabel: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
  },
  track: {
    height:       TRACK_HEIGHT,
    borderRadius: RADIUS.full,
    overflow:     'hidden',
  },
  trackFull: {
    height: TRACK_HEIGHT,
  },
  fill: {
    height:       '100%',
    borderRadius: RADIUS.full,
    overflow:     'hidden',
    minWidth:     TRACK_HEIGHT, // So the fill is always at least a dot
  },
  shimmer: {
    position:    'absolute',
    top:         0,
    bottom:      0,
    width:       60,
    backgroundColor: 'rgba(255,255,255,0.2)',
    transform:   [{ skewX: '-20deg' }],
  },
  capDot: {
    position:     'absolute',
    top:          -2,
    width:        TRACK_HEIGHT + 4,
    height:       TRACK_HEIGHT + 4,
    borderRadius: RADIUS.full,
    opacity:      0.9,
  },
});

export default XPBar;
