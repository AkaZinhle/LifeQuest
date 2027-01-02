import React, { useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring,
  withSequence, FadeIn, Layout,
} from 'react-native-reanimated';
import { useTheme, useQuestTheme, QuestPalette } from '../../store/useThemeStore';
import { AppIcon, GlassPanel, DiamondIcon, GoldDivider } from '../ui';
import { XPParticles, XPLabel } from '../particles';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
} from '../../constants/theme';
import type Todo from '../../db/models/Todo';

// ─── Props ────────────────────────────────────────────────────────────────────
interface PinnedTodosWidgetProps {
  todos:      Todo[];
  listColors: Record<string, string>;   // listId → color
  onComplete: (id: string) => Promise<{ xpGained: number }>;
  onViewAll:  () => void;
}

// ─── Pinned todo row ──────────────────────────────────────────────────────────
function PinnedRow({
  todo, color, onComplete,
}: {
  todo:      Todo;
  color:     string;
  onComplete: (id: string) => Promise<{ xpGained: number }>;
}) {
  const t = useTheme();
  const q = useQuestTheme();
  const styles = useStyles();
  const ref  = React.useRef<View>(null);
  const [particleActive, setParticleActive] = React.useState(false);
  const [particleOrigin, setParticleOrigin] = React.useState({ x: 0, y: 0 });
  const [xp, setXp] = React.useState(0);
  const [showXp, setShowXp] = React.useState(false);
  const scale = useSharedValue(1);

  const handleComplete = async () => {
    ref.current?.measureInWindow((x, y, w, h) => {
      if (typeof x === 'number' && typeof y === 'number' && !isNaN(x) && !isNaN(y)) {
        setParticleOrigin({ x: x + 14, y: y + 14 });
      }
    });
    scale.value = withSequence(
      withSpring(1.4, { damping: 5, stiffness: 400 }),
      withSpring(1.0, { damping: 10 }),
    );
    const result = await onComplete(todo.id);
    setXp(result.xpGained);
    setParticleActive(true);
    setShowXp(true);
    setTimeout(() => { setParticleActive(false); setShowXp(false); }, 900);
  };

  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View
      layout={Layout.springify()}
      entering={FadeIn.duration(200)}
      style={styles.pinnedRow}
    >
      <XPParticles active={particleActive} count={8} originX={particleOrigin.x} originY={particleOrigin.y} />
      {showXp && <XPLabel xp={xp} active={showXp} originX={particleOrigin.x - 16} originY={particleOrigin.y} />}

      {/* Checkbox */}
      <Animated.View ref={ref as any} style={checkStyle}>
        <TouchableOpacity
          onPress={handleComplete}
          style={[
            styles.checkbox,
            { borderColor: color },
          ]}
        >
          {/* empty — completes on tap */}
        </TouchableOpacity>
      </Animated.View>

      {/* Priority accent */}
      {todo.priority !== 'none' && (
        <View
          style={[
            styles.priorityBar,
            {
              backgroundColor:
                todo.priority === 'high'   ? t.accentRed   :
                todo.priority === 'medium' ? t.accentGold  : t.accentGreen,
            },
          ]}
        />
      )}

      {/* Title */}
      <Text
        style={[styles.pinnedTitle, { color: t.textPrimary }]}
        numberOfLines={1}
      >
        {todo.title}
      </Text>

      {/* Due date */}
      {todo.dueDate && todo.isOverdue && (
        <AppIcon name="cool:warning" size={14} color={t.accentRed} />
      )}
    </Animated.View>
  );
}

// ─── Widget ───────────────────────────────────────────────────────────────────
export function PinnedTodosWidget({
  todos, listColors, onComplete, onViewAll,
}: PinnedTodosWidgetProps) {
  const t = useTheme();
  const q = useQuestTheme();
  const styles = useStyles();
  if (todos.length === 0) return null;

  return (
    <GlassPanel animated style={styles.panel} padding={SPACING[4]}>
      <View style={styles.widgetHeader}>
        <DiamondIcon size="sm" color={t.bgCard}>
          <AppIcon name="cool:sword" size={10} color={t.interactive} />
        </DiamondIcon>
        <Text style={[styles.widgetTitle, { color: t.textPrimary }]}>
          Active Quests
        </Text>
        <Text style={[styles.countBadge, { color: t.textMuted }]}>
          {todos.length}
        </Text>
        <TouchableOpacity onPress={onViewAll}>
          <Text style={[styles.viewAll, { color: t.interactive }]}>All →</Text>
        </TouchableOpacity>
      </View>

      <GoldDivider margin={SPACING[2]} />

      {todos.slice(0, 5).map((todo) => (
        <PinnedRow
          key={todo.id}
          todo={todo}
          color={listColors[todo.listId] ?? t.interactive}
          onComplete={onComplete}
        />
      ))}
    </GlassPanel>
  );
}

function makeStyles(q: QuestPalette) {
  return StyleSheet.create({
  panel: { marginBottom: SPACING[3] },
  widgetHeader: {
    flexDirection: 'row', alignItems: 'center',
    gap: SPACING[2], marginBottom: SPACING[1],
  },
  widgetTitle: { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
  countBadge:  { fontFamily: FONTS.mono, fontSize: FONT_SIZE.xs },
  viewAll:     { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },
  pinnedRow: {
    flexDirection:     'row',
    alignItems:        'center',
    borderRadius:      q.chronicle ? 4 : 18,
    backgroundColor:   q.recessFill,
    borderWidth:       1,
    borderTopColor:    q.recessTop,
    borderLeftColor:   q.recessTop,
    borderBottomColor: q.recessBot,
    borderRightColor:  q.recessBot,
    paddingLeft:       SPACING[3],
    paddingRight:      SPACING[2],
    paddingVertical:   SPACING[1],
    marginBottom:      SPACING[2],
    minHeight:         48,
  },
  checkbox: {
    width:        22, height: 22,
    borderRadius: 6, borderWidth: 2,
  },
  priorityBar: {
    width: 3, height: 16,
    borderRadius: RADIUS.full,
  },
  pinnedTitle: { flex: 1, fontFamily: FONTS.body, fontSize: FONT_SIZE.sm },
  dueDate:     { fontSize: 12 },
});
}

const useStyles = () => {
  const q = useQuestTheme();
  return useMemo(() => makeStyles(q), [q]);
};

export default PinnedTodosWidget;
