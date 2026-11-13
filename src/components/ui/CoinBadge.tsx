import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useUserStore, selectCoins } from '../../store/useUserStore';
import { FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW, DURATION } from '../../constants/theme';

// ─── Props ────────────────────────────────────────────────────────────────────
interface CoinBadgeProps {
  /** Override coin value (for shop item cost display). If omitted, reads from store. */
  value?:        number;
  /** Compact: no label, just icon + number. */
  compact?:      boolean;
  /** Highlight the badge (e.g. when user has just earned coins). */
  highlight?:    boolean;
  /** Show a +N delta indicator when coin count changes. */
  showDelta?:    boolean;
  style?:        ViewStyle;
  testID?:       string;
}

// ─── Coin Icon — a simple SVG-style View composition ─────────────────────────
function CoinIcon({ size = 16, color }: { size?: number; color: string }) {
  return (
    <View
      style={{
        width:           size,
        height:          size,
        borderRadius:    size / 2,
        backgroundColor: color,
        borderWidth:     1.5,
        borderColor:     'rgba(0,0,0,0.25)',
        alignItems:      'center',
        justifyContent:  'center',
        ...SHADOW.gold,
      }}
    >
      {/* Inner ring detail */}
      <View
        style={{
          width:        size * 0.55,
          height:       size * 0.55,
          borderRadius: size,
          borderWidth:  1,
          borderColor:  'rgba(0,0,0,0.2)',
        }}
      />
    </View>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────
export function CoinBadge({
  value,
  compact    = false,
  highlight  = false,
  showDelta  = false,
  style,
  testID,
}: CoinBadgeProps) {
  const t          = useTheme();
  const storeCoins = useUserStore(selectCoins);
  const displayVal = value ?? storeCoins;

  // ── Delta tracking ─────────────────────────────────────────────────────────
  const prevCoins  = useRef(displayVal);
  const [delta, setDelta] = React.useState<number | null>(null);

  useEffect(() => {
    if (!showDelta || value !== undefined) return;
    const diff = displayVal - prevCoins.current;
    if (diff !== 0) {
      setDelta(diff);
      const t = setTimeout(() => setDelta(null), 1200);
      return () => clearTimeout(t);
    }
    prevCoins.current = displayVal;
  }, [displayVal]);

  // ── Bounce on highlight ────────────────────────────────────────────────────
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!highlight) return;
    scale.value = withSequence(
      withSpring(1.3, { damping: 5, stiffness: 400 }),
      withSpring(1.0, { damping: 12, stiffness: 200 }),
    );
  }, [highlight]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  // ── Delta pop-up animation ─────────────────────────────────────────────────
  const deltaOpacity = useSharedValue(0);
  const deltaY       = useSharedValue(0);

  useEffect(() => {
    if (delta === null) return;
    deltaY.value       = 0;
    deltaOpacity.value = withTiming(1, { duration: DURATION.fast });
    deltaY.value       = withTiming(-20, { duration: DURATION.slow });
    setTimeout(() => {
      deltaOpacity.value = withTiming(0, { duration: DURATION.fast });
    }, 800);
  }, [delta]);

  const deltaAnimStyle = useAnimatedStyle(() => ({
    opacity:   deltaOpacity.value,
    transform: [{ translateY: deltaY.value }],
  }));

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <View testID={testID} style={[styles.container, style]}>
      <Animated.View
        style={[
          styles.badge,
          {
            backgroundColor: t.bgCard,
            borderColor:     highlight ? t.accentGold : t.bgPanelBorder,
          },
          animStyle,
        ]}
      >
        <CoinIcon size={compact ? 14 : 17} color={t.accentGold} />
        <Text
          style={[
            styles.value,
            { color: t.accentGold, fontSize: compact ? FONT_SIZE.sm : FONT_SIZE.base },
          ]}
        >
          {displayVal.toLocaleString()}
        </Text>
        {!compact && (
          <Text style={[styles.label, { color: t.textMuted }]}>coins</Text>
        )}
      </Animated.View>

      {/* Floating delta indicator */}
      {delta !== null && (
        <Animated.Text
          style={[
            styles.delta,
            { color: delta > 0 ? t.accentGreen : t.accentRed },
            deltaAnimStyle,
          ]}
        >
          {delta > 0 ? `+${delta}` : delta}
        </Animated.Text>
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignSelf: 'flex-start',
  },
  badge: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[1],
    paddingHorizontal: SPACING[2],
    paddingVertical:  SPACING[1],
    borderRadius:     RADIUS.full,
    borderWidth:      1,
  },
  value: {
    fontFamily: FONTS.monoBold,
  },
  label: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
  },
  delta: {
    position:   'absolute',
    right:      0,
    top:        -SPACING[2],
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
});

export default CoinBadge;
