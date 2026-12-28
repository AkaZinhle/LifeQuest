import React, { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, TextInput,
  StyleSheet, Pressable,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, withSequence,
  interpolateColor,
  FadeIn, FadeOut, Layout,
  runOnJS,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { XPParticles, XPLabel } from '../particles';
import { AppIcon, SwipeToDelete } from '../ui';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS,
  SHADOW, DURATION,
} from '../../constants/theme';
import type Todo from '../../db/models/Todo';
import type { TodoPriority } from '../../db/models/Todo';

// ─── Priority colours ─────────────────────────────────────────────────────────
const PRIORITY_COLOR: Record<TodoPriority, string> = {
  none:   'transparent',
  low:    '#72D97A',
  medium: '#F4C542',
  high:   '#E05C6A',
};

const PRIORITY_LABEL: Record<TodoPriority, string> = {
  none: '', low: 'Low', medium: 'Med', high: '!',
};

// ─── Props ────────────────────────────────────────────────────────────────────
interface TodoItemProps {
  todo:             Todo;
  subtasks?:        Todo[];
  listColor?:       string;
  onComplete:       (id: string) => Promise<{ xpGained: number; coinsGained: number }>;
  onUncomplete:     (id: string) => void;
  onDelete:         (id: string) => void;
  onPress:          (todo: Todo) => void;
  onAddSubtask:     (parentId: string, title: string) => void;
  isExpanded:       boolean;
  onToggleExpand:   (id: string) => void;
  /** When true, swipe-to-delete is off and a drag handle is shown. */
  reorderMode?:     boolean;
}

// ─── Checkbox ─────────────────────────────────────────────────────────────────
function AnimatedCheckbox({
  checked,
  color,
  onPress,
}: {
  checked:  boolean;
  color:    string;
  onPress:  () => void;
}) {
  const scale    = useSharedValue(1);
  const fillAnim = useSharedValue(checked ? 1 : 0);

  React.useEffect(() => {
    fillAnim.value = withSpring(checked ? 1 : 0, { damping: 14, stiffness: 200 });
    if (checked) {
      scale.value = withSequence(
        withSpring(1.4, { damping: 5, stiffness: 400 }),
        withSpring(1.0, { damping: 10 }),
      );
    }
  }, [checked]);

  const boxStyle = useAnimatedStyle(() => ({
    transform:       [{ scale: scale.value }],
    backgroundColor: interpolateColor(fillAnim.value, [0, 1], ['transparent', color]),
    borderColor:     color,
  }));

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Animated.View style={[styles.checkbox, boxStyle]}>
        {checked && (
          <Animated.Text
            entering={FadeIn.duration(100)}
            style={{ color: '#1A1628', fontSize: 11, fontFamily: FONTS.bodyBold }}
          >
            ✓
          </Animated.Text>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── TodoItem ─────────────────────────────────────────────────────────────────
export function TodoItem({
  todo,
  subtasks = [],
  listColor,
  onComplete,
  onUncomplete,
  onDelete,
  onPress,
  onAddSubtask,
  isExpanded,
  onToggleExpand,
  reorderMode = false,
}: TodoItemProps) {
  const t                = useTheme();
  const checkboxRef      = useRef<View>(null);
  const [particleActive, setParticleActive] = useState(false);
  const [particleOrigin, setParticleOrigin] = useState({ x: 0, y: 0 });
  const [xpGained, setXpGained]             = useState(0);
  const [showXpLabel, setShowXpLabel]       = useState(false);
  const [subtaskInput, setSubtaskInput]     = useState('');
  const [showSubInput, setShowSubInput]     = useState(false);

  const accentColor = listColor ?? t.interactive;
  const rowOpacity  = useSharedValue(1);

  // ── Complete handler ────────────────────────────────────────────────────────
  const handleComplete = async () => {
    if (todo.isCompleted) {
      onUncomplete(todo.id);
      return;
    }

    // Get checkbox position for particle origin
    checkboxRef.current?.measureInWindow((x, y, w, h) => {
      if (typeof x === 'number' && typeof y === 'number' && !isNaN(x) && !isNaN(y)) {
        setParticleOrigin({ x: x + (w || 0) / 2, y: y + (h || 0) / 2 });
      }
    });

    const result = await onComplete(todo.id);
    setXpGained(result.xpGained);

    // Fire particles
    setParticleActive(true);
    setShowXpLabel(true);
    setTimeout(() => {
      setParticleActive(false);
      setShowXpLabel(false);
    }, DURATION.particle + 100);

    // Fade row after a brief moment
    rowOpacity.value = withTiming(0.5, { duration: DURATION.slow });
  };

  const rowStyle = useAnimatedStyle(() => ({
    opacity: rowOpacity.value,
  }));

  // ── Subtask submission ──────────────────────────────────────────────────────
  const handleAddSubtask = () => {
    if (!subtaskInput.trim()) return;
    onAddSubtask(todo.id, subtaskInput.trim());
    setSubtaskInput('');
    setShowSubInput(false);
  };

  // ── Overdue highlight ───────────────────────────────────────────────────────
  const isOverdue = todo.isOverdue;

  return (
    <Animated.View
      style={[styles.wrapper]}
      layout={Layout.springify().damping(18)}
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(150)}
    >
      {/* Particle layer */}
      <XPParticles
        active={particleActive}
        count={10}
        originX={particleOrigin.x}
        originY={particleOrigin.y}
        style={{ position: 'absolute', zIndex: 99 }}
      />

      {/* Main row */}
      <SwipeToDelete
        enabled={!reorderMode}
        confirmTitle={`Delete "${todo.title}"?`}
        confirmMessage="Are you sure you want to delete this quest? This action cannot be undone."
        onDelete={() => onDelete(todo.id)}
        radius={RADIUS.lg}
      >
        <Pressable onPress={() => onPress(todo)}>
          <Animated.View
            style={[
              styles.row,
              {
                backgroundColor: t.bgCard,
                borderColor:     isOverdue ? t.accentRed : t.bgPanelBorder,
                borderLeftColor: accentColor,
                borderLeftWidth: 3,
              },
              SHADOW.sm,
              rowStyle,
            ]}
          >
            {reorderMode && (
              <AppIcon name="cool:drag-vertical" size={16} color={t.textMuted} />
            )}

            {/* Checkbox */}
            <View ref={checkboxRef}>
              <AnimatedCheckbox
                checked={todo.isCompleted}
                color={accentColor}
                onPress={handleComplete}
              />
            </View>

            {/* Content */}
            <View style={styles.content}>
              <View style={styles.titleRow}>
                <AppIcon name={todo.icon || 'cool:target'} size={16} color={accentColor} />
                <Text
                  style={[
                    styles.title,
                    {
                      flex:              1,
                      color:           todo.isCompleted ? t.textMuted : t.textPrimary,
                      textDecorationLine: todo.isCompleted ? 'line-through' : 'none',
                    },
                  ]}
                  numberOfLines={2}
                >
                  {todo.title}
                </Text>

                {/* Priority flag */}
                {todo.priority !== 'none' && (
                  <View
                    style={[
                      styles.priorityBadge,
                      { backgroundColor: `${PRIORITY_COLOR[todo.priority]}22`, borderColor: PRIORITY_COLOR[todo.priority] },
                    ]}
                  >
                    <Text style={[styles.priorityText, { color: PRIORITY_COLOR[todo.priority] }]}>
                      {PRIORITY_LABEL[todo.priority]}
                    </Text>
                  </View>
                )}
              </View>

              {/* Meta row: due date, subtask count */}
              <View style={styles.meta}>
                {todo.dueDate && (
                  <Text style={[styles.metaText, { color: isOverdue ? t.accentRed : t.textMuted }]}>
                    {isOverdue ? '⚠ ' : ''}
                    {formatDate(todo.dueDate)}
                  </Text>
                )}
                {subtasks.length > 0 && (
                  <TouchableOpacity onPress={() => onToggleExpand(todo.id)}>
                    <Text style={[styles.metaText, { color: t.interactive }]}>
                      Checklist {subtasks.filter((s) => s.isCompleted).length}/{subtasks.length}{' '}
                      {isExpanded ? '▲' : '▼'}
                    </Text>
                  </TouchableOpacity>
                )}
                {todo.isRecurring && (
                  <Text style={[styles.metaText, { color: t.accentGold }]}>↻</Text>
                )}
              </View>
            </View>
          </Animated.View>
        </Pressable>
      </SwipeToDelete>

      {/* Floating XP label */}
      {showXpLabel && (
        <XPLabel
          xp={xpGained}
          active={showXpLabel}
          originX={particleOrigin.x - 20}
          originY={particleOrigin.y - 10}
        />
      )}

      {/* Checklist (expanded) */}
      {isExpanded && subtasks.length > 0 && (
        <Animated.View
          entering={FadeIn.duration(200)}
          style={styles.subtasksWrap}
        >
          {subtasks.map((sub) => (
            <SwipeToDelete
              key={sub.id}
              confirmTitle={`Delete "${sub.title}"?`}
              confirmMessage="Are you sure you want to delete this checklist item?"
              onDelete={() => onDelete(sub.id)}
              radius={RADIUS.md}
              style={{ marginBottom: SPACING[1] }}
            >
              <View style={[styles.subtaskRow, { borderColor: t.bgPanelBorder }]}>
                <AnimatedCheckbox
                  checked={sub.isCompleted}
                  color={accentColor}
                  onPress={() => sub.isCompleted ? onUncomplete(sub.id) : onComplete(sub.id)}
                />
                <Text
                  style={[
                    styles.subtaskText,
                    {
                      color:              sub.isCompleted ? t.textMuted : t.textSecondary,
                      textDecorationLine: sub.isCompleted ? 'line-through' : 'none',
                    },
                  ]}
                >
                  {sub.title}
                </Text>
              </View>
            </SwipeToDelete>
          ))}

          {/* Add checklist item inline */}
          {showSubInput ? (
            <View style={[styles.subtaskInputRow, { borderColor: t.bgPanelBorder }]}>
              <TextInput
                value={subtaskInput}
                onChangeText={setSubtaskInput}
                placeholder="New checklist item…"
                placeholderTextColor={t.textMuted}
                style={[styles.subtaskInput, { color: t.textPrimary }]}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleAddSubtask}
                onBlur={() => { if (!subtaskInput.trim()) setShowSubInput(false); }}
              />
              <TouchableOpacity onPress={handleAddSubtask}>
                <Text style={{ color: t.interactive, fontFamily: FONTS.bodySemiBold }}>Add</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.addSubtaskBtn}
              onPress={() => setShowSubInput(true)}
            >
              <Text style={[styles.addSubtaskText, { color: t.textMuted }]}>+ Add checklist item</Text>
            </TouchableOpacity>
          )}
        </Animated.View>
      )}
    </Animated.View>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatDate(date: Date): string {
  const now   = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d     = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff  = Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diff === 0)  return 'Today';
  if (diff === 1)  return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  wrapper: { marginBottom: SPACING[2] },
  row: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[3],
    paddingVertical:  SPACING[3],
    paddingRight:     SPACING[3],
    paddingLeft:      SPACING[2],
    borderRadius:     RADIUS.lg,
    borderWidth:      1,
  },
  checkbox: {
    width:         22, height: 22,
    borderRadius:  6,
    borderWidth:   2,
    alignItems:    'center',
    justifyContent: 'center',
  },
  content:  { flex: 1, gap: SPACING[1] },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING[2], flexWrap: 'wrap' },
  title: {
    flex:       1,
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.base,
    lineHeight: 22,
  },
  priorityBadge: {
    borderWidth:   1,
    borderRadius:  RADIUS.sm,
    paddingHorizontal: SPACING[1],
    paddingVertical:   1,
  },
  priorityText: {
    fontFamily: FONTS.mono,
    fontSize:   FONT_SIZE.xs,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: SPACING[3], flexWrap: 'wrap' },
  metaText: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },

  // Subtasks
  subtasksWrap: {
    marginLeft: SPACING[6],
    marginTop:  SPACING[1],
    gap:        2,
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
    paddingVertical: SPACING[2],
    borderBottomWidth: 1,
  },
  subtaskText: {
    flex:       1,
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.sm,
  },
  subtaskInputRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            SPACING[3],
    paddingVertical: SPACING[2],
    borderBottomWidth: 1,
  },
  subtaskInput: {
    flex:       1,
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.sm,
  },
  addSubtaskBtn: {
    paddingVertical: SPACING[2],
  },
  addSubtaskText: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.sm,
  },
});

export default TodoItem;
