import React, { useMemo } from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { QUEST } from '../../constants/theme';
import { useQuestTheme, type QuestPalette } from '../../store/useThemeStore';

type Material = 'glass' | 'raised' | 'recessed';

interface NeuSurfaceProps {
  children:      React.ReactNode;
  /** Outer layout style (margins, flex, absolute position). */
  style?:        StyleProp<ViewStyle>;
  /** Inner face style (padding, alignment). */
  contentStyle?: StyleProp<ViewStyle>;
  radius?:       number;
  /** Material treatment. Default: glass. */
  material?:     Material;
  /** Legacy alias: recessed material. */
  inset?:        boolean;
}

/**
 * Shared neumorphic surface materials.
 *
 * - glass / raised: near-white card with a soft dark shadow (bottom-right)
 *   and a white highlight shadow (top-left).
 * - recessed: pressed-in well with a dark top-left edge and a light bottom-right edge.
 */
export function NeuSurface({
  children,
  style,
  contentStyle,
  radius = 24,
  material,
  inset = false,
}: NeuSurfaceProps) {
  const q = useQuestTheme();
  const styles = useStyles();
  const kind: Material = material ?? (inset ? 'recessed' : 'glass');
  // Chronicle: tight angular corners and a gold hairline instead of a soft lift.
  const r = q.chronicle ? Math.min(radius, q.shape.lg) : radius;

  if (kind === 'recessed') {
    return (
      <View
        style={[
          styles.recessed,
          { borderRadius: r, backgroundColor: q.recessFill },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <View
      style={[
        kind === 'raised' ? styles.shadowRaised : styles.shadowSoft,
        { borderRadius: r, backgroundColor: q.glassFill },
        style,
      ]}
    >
      <View
        style={[
          styles.face,
          { borderRadius: r },
          q.chronicle && { borderWidth: 1, borderColor: q.line },
          contentStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const useStyles = () => {
  const q = useQuestTheme();
  return useMemo(() => makeStyles(q), [q]);
};

const makeStyles = (q: QuestPalette) => StyleSheet.create({
  // Soft dark shadow, bottom-right.
  shadowSoft: {
    shadowColor:   q.shadow,
    shadowOffset:  { width: 6, height: 7 },
    shadowOpacity: 0.55,
    shadowRadius:  14,
    elevation:     7,
  },
  // Stronger lift for primary controls.
  shadowRaised: {
    shadowColor:   q.shadow,
    shadowOffset:  { width: 6, height: 8 },
    shadowOpacity: 0.62,
    shadowRadius:  16,
    elevation:     9,
  },
  // White highlight shadow, top-left (iOS only; Android uses the light face).
  face: {
    backgroundColor: q.glassFill,
    shadowColor:     q.highlight,
    shadowOffset:    { width: -5, height: -5 },
    shadowOpacity:   0.95,
    shadowRadius:    10,
  },
  recessed: {
    borderWidth:       1,
    borderTopColor:    q.recessTop,
    borderLeftColor:   q.recessTop,
    borderBottomColor: q.recessBot,
    borderRightColor:  q.recessBot,
  },
});

export default NeuSurface;
