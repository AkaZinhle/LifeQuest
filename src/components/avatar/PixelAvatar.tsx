import React, { useMemo } from 'react';
import {
  View, Image, StyleSheet, ViewStyle,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withSequence, withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useAvatarStore } from '../../store/useAvatarStore';
import { RADIUS, SHADOW } from '../../constants/theme';

// ─── Types ────────────────────────────────────────────────────────────────────
export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface PixelAvatarProps {
  /** Override size (px). If omitted, use `size` preset. */
  sizePx?:    number;
  size?:      AvatarSize;
  /** Bounce animation — play once on mount or when triggered. */
  animated?:  boolean;
  /** Show a glowing border ring (used on dashboard). */
  showRing?:  boolean;
  ringColor?: string;
  style?:     ViewStyle;
  testID?:    string;
}

// ─── Size presets ─────────────────────────────────────────────────────────────
const SIZE_MAP: Record<AvatarSize, number> = {
  xs:  32,
  sm:  56,
  md:  96,
  lg:  140,
  xl:  200,
};

// ─── Layer draw order ─────────────────────────────────────────────────────────
/**
 * Pixel art layering — drawn bottom-to-top.
 * Each layer is an Image absolutely positioned over the base.
 * The sprite sheets are square canvases with transparent backgrounds.
 *
 * Draw order:
 *  1. Base body (skin tone applied as tint)
 *  2. Bottom (pants, skirt, etc.)
 *  3. Top (shirt, jacket)
 *  4. Shoes
 *  5. Hair
 *  6. Glasses (optional)
 *  7. Accessory (optional — some go behind body, but default is front)
 */
const LAYER_ORDER: Array<keyof typeof LAYER_ASSET_MAP> = [
  'base', 'bottom', 'top', 'shoes', 'hair', 'glasses', 'accessory',
];

const LAYER_ASSET_MAP = {
  base:      (skinTone: string) => `../../assets/avatar/base/${skinTone}.png`,
  bottom:    (id: string)       => `../../assets/avatar/bottom/${id}.png`,
  top:       (id: string)       => `../../assets/avatar/top/${id}.png`,
  shoes:     (id: string)       => `../../assets/avatar/shoes/${id}.png`,
  hair:      (id: string)       => `../../assets/avatar/hair/${id}.png`,
  glasses:   (id: string)       => `../../assets/avatar/glasses/${id}.png`,
  accessory: (id: string)       => `../../assets/avatar/accessory/${id}.png`,
};

/**
 * In production, replace `require()` paths with the actual sprite sheets.
 * During development, we render colored placeholder squares for each layer
 * so the compositor can be verified without final art assets.
 */
const DEV_LAYER_COLORS: Record<string, string> = {
  base:      '#D4A574',
  bottom:    '#2A4A8A',
  top:       '#8A2A4A',
  shoes:     '#2A2A2A',
  hair:      '#3A2A1A',
  glasses:   'rgba(100,200,255,0.6)',
  accessory: '#C8A030',
};

// ─── PixelAvatar ──────────────────────────────────────────────────────────────
export function PixelAvatar({
  sizePx,
  size    = 'md',
  animated = false,
  showRing = false,
  ringColor,
  style,
  testID,
}: PixelAvatarProps) {
  const t        = useTheme();
  const equipped = useAvatarStore((s) => s.equipped);
  const skinTone = useAvatarStore((s) => s.skinTone);

  const px       = sizePx ?? SIZE_MAP[size];
  const accent   = ringColor ?? t.accentGold;

  // ── Mount bounce ───────────────────────────────────────────────────────────
  const scale = useSharedValue(animated ? 0.7 : 1);

  React.useEffect(() => {
    if (!animated) return;
    scale.value = withSequence(
      withSpring(1.08, { damping: 6, stiffness: 300 }),
      withSpring(1.0,  { damping: 10, stiffness: 200 }),
    );
  }, [animated]);

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  // ── Layer resolution ───────────────────────────────────────────────────────
  const layers = useMemo(() => {
    return [
      { key: 'base',      id: skinTone,           visible: true  },
      { key: 'bottom',    id: equipped.bottomId,  visible: !!equipped.bottomId    },
      { key: 'top',       id: equipped.topId,     visible: !!equipped.topId       },
      { key: 'shoes',     id: equipped.shoesId,   visible: !!equipped.shoesId     },
      { key: 'hair',      id: equipped.hairId,    visible: !!equipped.hairId      },
      { key: 'glasses',   id: equipped.glassesId,   visible: !!equipped.glassesId   },
      { key: 'accessory', id: equipped.accessoryId, visible: !!equipped.accessoryId },
    ];
  }, [equipped, skinTone]);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Animated.View
      testID={testID}
      style={[
        styles.container,
        { width: px, height: px },
        showRing && {
          borderRadius: RADIUS.full,
          borderWidth:  2,
          borderColor:  accent,
          ...SHADOW.glow,
          shadowColor:  accent,
        },
        scaleStyle,
        style,
      ]}
    >
      {layers.map((layer) => {
        if (!layer.visible || !layer.id) return null;

        /**
         * PRODUCTION: Replace the colored View below with:
         *
         *   <Image
         *     key={layer.key}
         *     source={require(LAYER_ASSET_MAP[layer.key](layer.id))}
         *     style={[styles.layer, { width: px, height: px }]}
         *     resizeMode="contain"
         *   />
         *
         * Using pixel-art-friendly resizeMode="contain" + no interpolation:
         *   style={{ imageRendering: 'pixelated' }} (web only)
         */
        return (
          <View
            key={layer.key}
            style={[
              styles.layer,
              {
                width:           px,
                height:          px,
                backgroundColor: DEV_LAYER_COLORS[layer.key] ?? 'transparent',
                opacity:         layer.key === 'base' ? 1 : 0.9,
              },
            ]}
          />
        );
      })}
    </Animated.View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
  },
  layer: {
    position: 'absolute',
    top:      0,
    left:     0,
  },
});

export default PixelAvatar;
