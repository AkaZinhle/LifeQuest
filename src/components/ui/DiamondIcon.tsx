import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { DIAMOND, SHADOW, DURATION } from '../../constants/theme';
import type { DiamondSize } from '../../constants/theme';

// ─── Props ────────────────────────────────────────────────────────────────────
interface DiamondIconProps {
  /** Icon element to render inside the diamond. */
  children:      React.ReactNode;
  size?:         DiamondSize;
  /** Background fill color. Defaults to theme accentGold. */
  color?:        string;
  /** Border color. Defaults to a darker tint of `color`. */
  borderColor?:  string;
  /** Play a pulse-bounce animation (e.g. on task completion). */
  pulse?:        boolean;
  style?:        ViewStyle;
  testID?:       string;
}

export function DiamondIcon({
  children,
  size       = 'md',
  color,
  borderColor,
  pulse      = false,
  style,
  testID,
}: DiamondIconProps) {
  const t   = useTheme();
  const dim = DIAMOND[size];

  const resolvedColor       = color       ?? t.accentGold;
  const resolvedBorderColor = borderColor ?? t.accentGoldDim;

  // ── Pulse animation ────────────────────────────────────────────────────────
  const scale = useSharedValue(1);

  React.useEffect(() => {
    if (!pulse) return;
    scale.value = withSequence(
      withSpring(1.35, { damping: 6, stiffness: 300 }),
      withSpring(1.0,  { damping: 10, stiffness: 200 }),
    );
  }, [pulse]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  // ── Styles ─────────────────────────────────────────────────────────────────
  /**
   * The "diamond" illusion:
   *  - Outer: square rotated 45°  →  appears as a diamond
   *  - Inner: square rotated -45° →  counter-rotates so content is upright
   */
  const outer: ViewStyle = {
    width:           dim.size,
    height:          dim.size,
    backgroundColor: resolvedColor,
    borderWidth:     1.5,
    borderColor:     resolvedBorderColor,
    transform:       [{ rotate: '45deg' }],
    alignItems:      'center',
    justifyContent:  'center',
    ...SHADOW.gold,
  };

  const inner: ViewStyle = {
    transform: [{ rotate: '-45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
    width:  dim.iconSize,
    height: dim.iconSize,
  };

  return (
    <Animated.View testID={testID} style={[animStyle, style]}>
      <View style={outer}>
        <View style={inner}>{children}</View>
      </View>
    </Animated.View>
  );
}

export default DiamondIcon;
