import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  runOnJS,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { XP_PARTICLE_COLORS, DURATION, ZINDEX, FONTS, FONT_SIZE } from '../../constants/theme';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Particle {
  id:       number;
  color:    string;
  angle:    number;    // Radians — direction of travel
  distance: number;    // px from origin
  size:     number;    // Diameter in px
  delay:    number;    // ms before this particle launches
}

interface XPParticlesProps {
  /**
   * When `active` flips from false → true, a burst fires.
   * The parent sets this to true on completion, then back to false
   * after the burst duration to allow re-triggering.
   */
  active:      boolean;
  /** Number of particles in the burst. Default 12. */
  count?:      number;
  /** Origin point relative to the parent container. Default center. */
  originX?:    number;
  originY?:    number;
  /** Override particle colors. Defaults to XP_PARTICLE_COLORS. */
  colors?:     readonly string[];
  /** Called when the burst animation fully completes. */
  onComplete?: () => void;
  style?:      ViewStyle;
}

// ─── Particle seeding ─────────────────────────────────────────────────────────
function seedParticles(count: number, colors: readonly string[]): Particle[] {
  return Array.from({ length: count }, (_, i) => ({
    id:       i,
    color:    colors[i % colors.length],
    angle:    (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5,
    distance: 28 + Math.random() * 36,
    size:     3 + Math.random() * 4,
    delay:    Math.floor(Math.random() * 60),
  }));
}

// ─── Single Particle ──────────────────────────────────────────────────────────
function ParticleDot({
  particle,
  active,
  originX,
  originY,
}: {
  particle:  Particle;
  active:    boolean;
  originX:   number;
  originY:   number;
}) {
  const safeOriginX = Number.isFinite(originX) ? originX : 0;
  const safeOriginY = Number.isFinite(originY) ? originY : 0;
  const x       = useSharedValue(safeOriginX);
  const y       = useSharedValue(safeOriginY);
  const opacity = useSharedValue(0);
  const scale   = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      // Reset
      x.value       = safeOriginX;
      y.value       = safeOriginY;
      opacity.value = 0;
      scale.value   = 0;
      return;
    }

    const targetX = safeOriginX + Math.cos(particle.angle) * particle.distance;
    const targetY = safeOriginY + Math.sin(particle.angle) * particle.distance;

    // Launch
    opacity.value = withDelay(particle.delay, withTiming(1, { duration: 60 }));
    scale.value   = withDelay(particle.delay, withSpring(1, { damping: 6, stiffness: 300 }));
    x.value       = withDelay(particle.delay, withTiming(targetX, { duration: DURATION.particle - particle.delay }));
    y.value       = withDelay(particle.delay, withTiming(targetY, { duration: DURATION.particle - particle.delay }));

    // Fade out in the last 200ms
    opacity.value = withDelay(
      particle.delay + (DURATION.particle - particle.delay - 200),
      withTiming(0, { duration: 200 }),
    );
  }, [active, safeOriginX, safeOriginY]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - particle.size / 2 },
      { translateY: y.value - particle.size / 2 },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          position:        'absolute',
          width:           particle.size,
          height:          particle.size,
          borderRadius:    particle.size / 2,
          backgroundColor: particle.color,
        },
        style,
      ]}
    />
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export function XPParticles({
  active,
  count      = 12,
  originX    = 0,
  originY    = 0,
  colors     = XP_PARTICLE_COLORS,
  onComplete,
  style,
}: XPParticlesProps) {
  const particles = useRef<Particle[]>(seedParticles(count, colors));

  // Re-seed on count/color changes and on each new burst
  useEffect(() => {
    if (active) {
      particles.current = seedParticles(count, colors);
      if (onComplete) {
        setTimeout(onComplete, DURATION.particle + 60);
      }
    }
  }, [active, count]);

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { zIndex: ZINDEX.particles }, style]}
    >
      {particles.current.map((p) => (
        <ParticleDot
          key={p.id}
          particle={p}
          active={active}
          originX={originX}
          originY={originY}
        />
      ))}
    </View>
  );
}

// ─── XP Label Float ───────────────────────────────────────────────────────────
/**
 * Companion component: renders a "+{xp} XP" text that floats upward
 * and fades out. Compose alongside XPParticles for the full effect.
 */
interface XPLabelProps {
  xp:       number;
  active:   boolean;
  originX?: number;
  originY?: number;
  color?:   string;
}

export function XPLabel({
  xp,
  active,
  originX = 0,
  originY = 0,
  color,
}: XPLabelProps) {
  const t           = useTheme();
  const safeOriginX = Number.isFinite(originX) ? originX : 0;
  const safeOriginY = Number.isFinite(originY) ? originY : 0;
  const y           = useSharedValue(safeOriginY);
  const opacity     = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      y.value       = safeOriginY;
      opacity.value = 0;
      return;
    }
    y.value       = safeOriginY;
    opacity.value = withTiming(1, { duration: DURATION.fast });
    y.value       = withTiming(safeOriginY - 40, { duration: DURATION.xslow });
    const timer = setTimeout(() => {
      opacity.value = withTiming(0, { duration: DURATION.normal });
    }, DURATION.xslow - DURATION.normal);
    return () => clearTimeout(timer);
  }, [active, safeOriginY]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { translateX: safeOriginX }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position:   'absolute',
          left:       0,
          top:        0,
          zIndex:     ZINDEX.particles,
        },
        style,
      ]}
    >
      <Text
        style={{
          fontFamily: FONTS.bodySemiBold,
          fontSize:   FONT_SIZE.sm,
          color:      color ?? t.accentGreen,
        }}
      >
        +{xp} XP
      </Text>
    </Animated.View>
  );
}

export default XPParticles;
