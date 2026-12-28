import React, { useMemo } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withDelay, withSpring, FadeIn,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { RADIUS, SPACING } from '../../constants/theme';

// ─── Props ────────────────────────────────────────────────────────────────────
interface DotMatrixProps {
  /**
   * 30-element boolean array. Index 0 = oldest day (30 days ago),
   * index 29 = today. Matches the `historyDots[habitId]` shape from useHabits.
   */
  dots:       boolean[];
  /**
   * Optional 30-element array. True = a scheduled day with no log that sits
   * between two completed days. Rendered as an outlined dot.
   */
  missed?:    boolean[];
  color:      string;
  /** Dot diameter in px. Default 8. */
  dotSize?:   number;
  /** Gap between dots in px. Default 4. */
  gap?:       number;
  /** Animate dots in on mount (staggered). Default false. */
  animated?:  boolean;
  style?:     ViewStyle;
}

// ─── Single dot ───────────────────────────────────────────────────────────────
function Dot({
  filled,
  missed,
  color,
  size,
  delay,
  animated,
  isToday,
}: {
  filled:    boolean;
  missed:    boolean;
  color:     string;
  size:      number;
  delay:     number;
  animated:  boolean;
  isToday:   boolean;
}) {
  const theme = useTheme();
  const scale = useSharedValue(animated ? 0 : 1);

  React.useEffect(() => {
    if (!animated) return;
    scale.value = withDelay(delay, withSpring(1, { damping: 12, stiffness: 260 }));
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          width:        size,
          height:       size,
          borderRadius: RADIUS.full,
          backgroundColor: filled ? color : missed ? `${color}33` : theme.bgCard,
          // Today dot: slightly larger + ring; missed dot: outline ring
          borderWidth:  (isToday || missed) ? 1.5 : 0,
          borderColor:  (isToday || missed) ? color : 'transparent',
          opacity:      filled ? 1 : missed ? 0.95 : 0.35,
        },
        animStyle,
      ]}
    />
  );
}

// ─── DotMatrix ────────────────────────────────────────────────────────────────
export function DotMatrix({
  dots,
  missed,
  color,
  dotSize  = 8,
  gap      = 4,
  animated = false,
  style,
}: DotMatrixProps) {
  // Pad to exactly 30 dots if shorter
  const normalized = useMemo(() => {
    const arr = [...dots];
    while (arr.length < 30) arr.unshift(false);
    return arr.slice(-30);
  }, [dots]);

  const missedNorm = useMemo(() => {
    const arr = missed ? [...missed] : [];
    while (arr.length < 30) arr.unshift(false);
    return arr.slice(-30);
  }, [missed]);

  return (
    <View style={[styles.grid, { gap }, style]}>
      {normalized.map((filled, i) => (
        <Dot
          key={i}
          filled={filled}
          missed={!filled && !!missedNorm[i]}
          color={color}
          size={dotSize}
          delay={animated ? i * 15 : 0}
          animated={animated}
          isToday={i === normalized.length - 1}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap:      'nowrap',
    alignItems:    'center',
  },
});

export default DotMatrix;
