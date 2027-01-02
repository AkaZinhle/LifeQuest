import React from 'react';
import {
  View,
  StyleSheet,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, {
  useAnimatedStyle,
  withSpring,
  withTiming,
  useSharedValue,
  runOnJS,
} from 'react-native-reanimated';
<<<<<<< Updated upstream
import { useTheme } from '../../store/useThemeStore';
import { PANEL, RADIUS, SHADOW, DURATION } from '../../constants/theme';
=======
import { useTheme, useUiStyle } from '../../store/useThemeStore';
import { PANEL, RADIUS, DURATION } from '../../constants/theme';
>>>>>>> Stashed changes

// ─── Props ────────────────────────────────────────────────────────────────────
interface GlassPanelProps {
  children:       React.ReactNode;
  style?:         StyleProp<ViewStyle>;
  /** Controls inner padding. Defaults to PANEL.padding (16). */
  padding?:       number | false;
  /** Corner radius. Defaults to RADIUS.xl (16). */
  radius?:        number;
  /** Gold accent border instead of the standard subtle border. */
  accentBorder?:  boolean;
  /** Disable the blur background (perf optimization for deeply nested panels). */
  noBlur?:        boolean;
  /** Animate in on mount with a fade + slight upward slide. */
  animated?:      boolean;
  /** Elevation shadow preset. */
  shadow?:        'none' | 'sm' | 'md' | 'lg' | 'glow';
  testID?:        string;
}

const AnimatedBlurView = Animated.createAnimatedComponent(BlurView);

export function GlassPanel({
  children,
  style,
  padding,
  radius     = RADIUS.xl,
  accentBorder = false,
  noBlur     = false,
  animated   = false,
  shadow     = 'md',
  testID,
}: GlassPanelProps) {
  const t = useTheme();
  const chronicle = useUiStyle() === 'chronicle';
  // Chronicle uses tight, angular corners like the game quest panels.
  const resolvedRadius = chronicle ? Math.min(radius, 8) : radius;

  // ── Mount animation ────────────────────────────────────────────────────────
  const opacity      = useSharedValue(animated ? 0 : 1);
  const translateY   = useSharedValue(animated ? 12 : 0);

  React.useEffect(() => {
    if (!animated) return;
    opacity.value    = withTiming(1,  { duration: DURATION.normal });
    translateY.value = withSpring(0,  { damping: 18, stiffness: 180 });
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    opacity:   opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  // ── Computed styles ────────────────────────────────────────────────────────
  const borderColor = accentBorder ? t.accentGold : t.bgPanelBorder;
  const resolvedPadding = padding === false ? 0 : (padding ?? PANEL.padding);

<<<<<<< Updated upstream
  const containerStyle: ViewStyle = {
    borderRadius:  radius,
    borderWidth:   PANEL.borderWidth,
    borderColor,
    overflow:      'hidden',
    ...SHADOW[shadow] as ViewStyle,
  };

  const contentStyle: ViewStyle = {
    padding: resolvedPadding,
=======
  const shadowStyle: ViewStyle = shadow === 'none'
    ? {}
    : {
        shadowColor:   t.shadow,
        shadowOffset:  { width: 5, height: 7 },
        shadowOpacity: 0.5,
        shadowRadius:  14,
        elevation:     7,
      };

  const outerStyle: ViewStyle = {
    borderRadius:  resolvedRadius,
    backgroundColor: t.bgCard,
    ...shadowStyle,
  };

  const faceStyle: ViewStyle = {
    borderRadius:    resolvedRadius,
    borderWidth:     PANEL.borderWidth,
    borderColor,
    backgroundColor: t.bgCard,
    overflow:        'hidden',
    padding:         resolvedPadding,
>>>>>>> Stashed changes
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  if (noBlur) {
    return (
      <Animated.View
        testID={testID}
        style={[containerStyle, { backgroundColor: t.bgPanel }, animStyle, style]}
      >
        <View style={contentStyle}>{children}</View>
      </Animated.View>
    );
  }

  return (
    <Animated.View testID={testID} style={[containerStyle, animStyle, style]}>
      <BlurView
        intensity={PANEL.blurIntensity}
        tint={PANEL.blurTint}
        style={[StyleSheet.absoluteFillObject, { borderRadius: radius }]}
      />
      {/* Colour overlay on top of the blur */}
      <View
        style={[
          StyleSheet.absoluteFillObject,
          { backgroundColor: t.bgPanel, borderRadius: radius },
        ]}
      />
      {/* Content */}
      <View style={contentStyle}>{children}</View>
    </Animated.View>
  );
}

export default GlassPanel;
