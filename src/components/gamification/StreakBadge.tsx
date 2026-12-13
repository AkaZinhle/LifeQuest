import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withRepeat, withSequence, withTiming, withSpring,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon } from '../ui';
import { FONTS, FONT_SIZE, SPACING, RADIUS, DURATION } from '../../constants/theme';

// ─── Props ────────────────────────────────────────────────────────────────────
interface StreakBadgeProps {
  streak:     number;
  /** Show the longest-streak watermark alongside current streak. */
  showBest?:  boolean;
  longest?:   number;
  color?:     string;
  /** 'sm' renders inline; 'lg' shows a standalone stat card. */
  size?:      'sm' | 'lg';
  style?:     ViewStyle;
}

export function StreakBadge({
  streak,
  showBest = false,
  longest  = 0,
  color,
  size     = 'sm',
  style,
}: StreakBadgeProps) {
  const t           = useTheme();
  const accentColor = color ?? t.accentGold;
  const isActive    = streak > 0;

  // Flame pulse animation when streak > 0
  const flameScale = useSharedValue(1);
  useEffect(() => {
    if (!isActive) return;
    flameScale.value = withRepeat(
      withSequence(
        withTiming(1.25, { duration: 500 }),
        withTiming(1.0,  { duration: 500 }),
      ),
      -1, true
    );
  }, [isActive]);

  const flameStyle = useAnimatedStyle(() => ({
    transform: [{ scale: flameScale.value }],
  }));

  if (size === 'lg') {
    return (
      <View style={[styles.lgCard, { borderColor: isActive ? accentColor : t.bgPanelBorder, backgroundColor: t.bgCard }, style]}>
        <Animated.View style={[styles.lgFlame, flameStyle]}>
          <AppIcon name="cool:flame" size={28} color={accentColor} />
        </Animated.View>
        <Text style={[styles.lgNum, { color: isActive ? accentColor : t.textMuted }]}>
          {streak}
        </Text>
        <Text style={[styles.lgLabel, { color: t.textMuted }]}>day streak</Text>
        {showBest && longest > 0 && (
          <Text style={[styles.lgBest, { color: t.textMuted }]}>
            Best: {longest}d
          </Text>
        )}
      </View>
    );
  }

  // Small inline badge
  return (
    <View
      style={[
        styles.smBadge,
        { backgroundColor: isActive ? `${accentColor}22` : t.bgCard },
        style,
      ]}
    >
      <Animated.View style={flameStyle}>
        <AppIcon name="cool:flame" size={11} color={accentColor} />
      </Animated.View>
      <Text style={[styles.smText, { color: isActive ? accentColor : t.textMuted }]}>
        {streak}d
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  smBadge: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              2,
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  1,
  },
  smText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },

  lgCard: {
    alignItems:    'center',
    borderWidth:   1,
    borderRadius:  RADIUS.xl,
    padding:       SPACING[4],
    gap:           SPACING[1],
  },
  lgFlame: { alignItems: 'center', justifyContent: 'center', height: 40 },
  lgNum:   { fontFamily: FONTS.displayBold, fontSize: 40, lineHeight: 48 },
  lgLabel: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm, letterSpacing: 1 },
  lgBest:  { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },
});

export default StreakBadge;
