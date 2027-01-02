import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { useTheme, useUiStyle } from '../../store/useThemeStore';
import { SPACING, DURATION } from '../../constants/theme';

// ─── Props ────────────────────────────────────────────────────────────────────
interface GoldDividerProps {
  /** Show a rotating diamond ornament at the center. Default true. */
  ornament?:  boolean;
  /** Vertical margin above and below. Default SPACING[3] (12). */
  margin?:    number;
  /** Override the line color. Defaults to theme accentGold (dimmed). */
  color?:     string;
  /** Animate lines growing outward from center on mount. */
  animated?:  boolean;
  style?:     ViewStyle;
}

export function GoldDivider({
  ornament = true,
  margin   = SPACING[3],
  color,
  animated = false,
  style,
}: GoldDividerProps) {
  const t            = useTheme();
<<<<<<< Updated upstream
  const lineColor    = color ?? t.accentGoldDim;
  const ornamentColor = color ?? t.accentGold;
=======
  const chronicle    = useUiStyle() === 'chronicle';
  const lineColor    = color ?? (chronicle ? t.accentGoldDim : t.bgPanelBorder);
>>>>>>> Stashed changes

  // ── Line grow animation ────────────────────────────────────────────────────
  const lineScale = useSharedValue(animated ? 0 : 1);

  React.useEffect(() => {
    if (!animated) return;
    lineScale.value = withTiming(1, { duration: DURATION.slow });
  }, []);

  const lineAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: lineScale.value }],
  }));

<<<<<<< Updated upstream
  // ── Diamond ornament: a tiny rotated square ────────────────────────────────
  const Diamond = () => (
    <View
      style={{
        width:           7,
        height:          7,
        backgroundColor: ornamentColor,
        transform:       [{ rotate: '45deg' }],
        marginHorizontal: SPACING[2],
        opacity:         0.9,
      }}
    />
  );
=======
  // Chronicle: line - gold diamond - line, like the game menu dividers.
  // Neumorphism: a single soft line, no ornament.
  if (chronicle && ornament) {
    return (
      <View style={[{ marginVertical: margin }, styles.row, styles.gap, style]}>
        <View style={[styles.line, { backgroundColor: lineColor }]} />
        <View style={[styles.diamond, { backgroundColor: t.accentGold }]} />
        <View style={[styles.line, { backgroundColor: lineColor }]} />
      </View>
    );
  }
>>>>>>> Stashed changes

  return (
    <View style={[{ marginVertical: margin }, styles.row, style]}>
      <Animated.View
        style={[styles.line, { backgroundColor: lineColor }, lineAnimStyle]}
      />
      {ornament && <Diamond />}
      <Animated.View
        style={[styles.line, { backgroundColor: lineColor }, lineAnimStyle]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection:  'row',
    alignItems:     'center',
  },
  gap: {
    gap: 8,
  },
  line: {
    flex:    1,
    height:  1,
    opacity: 0.5,
  },
  diamond: {
    width: 6,
    height: 6,
    transform: [{ rotate: '45deg' }],
  },
});

export default GoldDivider;
