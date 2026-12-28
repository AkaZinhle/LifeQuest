import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Vibration,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, withSequence,
  runOnJS, FadeIn,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useHabitStore } from '../../store/useHabitStore';
import { XPParticles, XPLabel } from '../particles';
import { AppIcon } from '../ui';
import { SwipeToDelete } from '../ui';
import { DotMatrix } from './DotMatrix';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW, DURATION,
} from '../../constants/theme';
import type Habit from '../../db/models/Habit';
import type HabitLog from '../../db/models/HabitLog';
import type { LogResult } from '../../hooks/useHabits';
import { describeSchedule } from '../../utils/habitSchedule';

// ─── Props ────────────────────────────────────────────────────────────────────
interface HabitRowProps {
  habit:        Habit;
  todayLog?:    HabitLog;
  dots:         boolean[];   // 30-day history
  /** 30-day flags for scheduled days with no log that sit between completed days. */
  missed?:      boolean[];
  onLog:        (habitId: string, value: number) => Promise<LogResult>;
  onToggle:     (habitId: string) => Promise<LogResult | null>;
  onPress:      (habit: Habit) => void;
  onDelete:     (habitId: string) => void;
  /** When true, swipe-to-delete is off and a drag handle is shown. */
  reorderMode?: boolean;
}

// ─── Timer display helper ─────────────────────────────────────────────────────
function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ─── Shared progress bar fill animation ──────────────────────────────────────
function ProgressFill({ ratio, color }: { ratio: number; color: string }) {
  const width = useSharedValue(ratio);

  useEffect(() => {
    width.value = withSpring(ratio, { damping: 18, stiffness: 120 });
  }, [ratio]);

  const style = useAnimatedStyle(() => ({
    width: `${Math.min(width.value * 100, 100)}%` as any,
  }));

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: color, opacity: 0.18, borderRadius: RADIUS.xl },
        style,
      ]}
    />
  );
}

// ─── HabitRow ─────────────────────────────────────────────────────────────────
export function HabitRow({
  habit, todayLog, dots, missed, onLog, onToggle, onPress, onDelete, reorderMode = false,
}: HabitRowProps) {
  const t = useTheme();

  // Store state
  const todayValue  = useHabitStore((s) => s.todayValues[habit.id] ?? 0);
  const isCompleted = useHabitStore((s) => s.completedToday.has(habit.id));
  const isRunning   = useHabitStore((s) => s.timers[habit.id]?.isRunning ?? false);
  const isQuit      = !!habit.isQuit;
  const isSlipped   = isQuit && !isCompleted;

  // Particle state
  const rowRef            = useRef<View>(null);
  const [particleActive,  setParticleActive]  = useState(false);
  const [particleOrigin,  setParticleOrigin]  = useState({ x: 0, y: 0 });
  const [xpGained,        setXpGained]        = useState(0);
  const [showXpLabel,     setShowXpLabel]     = useState(false);

  // Timer tick (re-render every second when running)
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => forceUpdate((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [isRunning]);

  // Row scale on press
  const rowScale = useSharedValue(1);
  const onPressIn  = () => { rowScale.value = withSpring(0.98, { damping: 15 }); };
  const onPressOut = () => { rowScale.value = withSpring(1.0,  { damping: 12 }); };
  const rowStyle   = useAnimatedStyle(() => ({ transform: [{ scale: rowScale.value }] }));

  // ── Completion burst helper ────────────────────────────────────────────────
  const fireBurst = useCallback((xp: number) => {
    rowRef.current?.measureInWindow((x, y, w, h) => {
      if (typeof x === 'number' && typeof y === 'number' && !isNaN(x) && !isNaN(y)) {
        setParticleOrigin({ x: x + (w || 0) * 0.15, y: y + (h || 0) / 2 });
      }
    });
    setXpGained(xp);
    setParticleActive(true);
    setShowXpLabel(true);
    Vibration.vibrate(30);
    setTimeout(() => {
      setParticleActive(false);
      setShowXpLabel(false);
    }, DURATION.particle + 100);
  }, []);

  // ── Boolean tap ────────────────────────────────────────────────────────────
  const handleBooleanTap = async () => {
    const result = await onToggle(habit.id);
    if (result?.didComplete) fireBurst(result.xpGained);
  };

  // ── Numeric increment / decrement ──────────────────────────────────────────
  const handleNumericIncrement = async (step: number = 1) => {
    Vibration.vibrate(20);
    const nextVal = todayValue + step;
    useHabitStore.getState().setTodayValue(habit.id, nextVal);
    const result = await onLog(habit.id, nextVal);
    if (result?.didComplete) fireBurst(result.xpGained);
  };

  const handleNumericDecrement = async (step: number = 1) => {
    if (todayValue <= 0) return;
    Vibration.vibrate(15);
    const nextVal = Math.max(0, todayValue - step);
    useHabitStore.getState().setTodayValue(habit.id, nextVal);
    const result = await onLog(habit.id, nextVal);
    if (result?.didComplete) fireBurst(result.xpGained);
  };

  // ── Timer controls ─────────────────────────────────────────────────────────
  const handleTimerToggle = async () => {
    const store = useHabitStore.getState();
    if (isRunning) {
      store.pauseTimer(habit.id);
      // Log elapsed seconds so far (non-completing intermediate save)
      const elapsedMs  = store.getElapsedMs(habit.id);
      await onLog(habit.id, Math.floor(elapsedMs / 1000));
    } else {
      store.startTimer(habit.id);
    }
  };

  const handleTimerComplete = async () => {
    const store     = useHabitStore.getState();
    const elapsedMs = store.stopTimer(habit.id);
    const result    = await onLog(habit.id, Math.floor(elapsedMs / 1000));
    if (result.didComplete) fireBurst(result.xpGained);
  };

  // ── Derived display values ─────────────────────────────────────────────────
  const progressRatio = habit.targetValue > 0
    ? Math.min(todayValue / habit.targetValue, 1)
    : 0;

  const elapsedMs  = useHabitStore.getState().getElapsedMs(habit.id);
  const elapsedSec = Math.floor(elapsedMs / 1000);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Animated.View
      style={[styles.wrapper, rowStyle]}
      entering={FadeIn.duration(250)}
    >
      {/* Particle layer */}
      <XPParticles
        active={particleActive}
        count={10}
        originX={particleOrigin.x}
        originY={particleOrigin.y}
      />
      {showXpLabel && (
        <XPLabel
          xp={xpGained}
          active={showXpLabel}
          originX={particleOrigin.x - 20}
          originY={particleOrigin.y}
        />
      )}

      <SwipeToDelete
        enabled={!reorderMode}
        confirmTitle={`Delete "${habit.name}"?`}
        confirmMessage="Are you sure you want to delete this habit and all its history? This action cannot be undone."
        onDelete={() => onDelete(habit.id)}
        radius={RADIUS.xl}
      >
        <View
          ref={rowRef}
          style={[
            styles.row,
            {
              backgroundColor: t.bgCard,
              borderColor:     isCompleted ? habit.colorHex : isSlipped ? t.accentRed : t.bgPanelBorder,
              borderLeftColor: habit.colorHex,
            },
            SHADOW.sm,
          ]}
        >
          {/* ── Progress fill (background) ─────────────────────────────────── */}
          <ProgressFill ratio={progressRatio} color={habit.colorHex} />

          <TouchableOpacity
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            onPress={() => onPress(habit)}
            activeOpacity={0.95}
            style={styles.rowInner}
          >
            {reorderMode && (
              <View style={styles.dragHandle}>
                <AppIcon name="cool:drag-vertical" size={16} color={t.textMuted} />
              </View>
            )}

            {/* Icon + name */}
            <View style={styles.labelGroup}>
              <AppIcon name={habit.icon} size={20} color={habit.colorHex} />
              <View style={styles.nameGroup}>
                <Text
                  style={[styles.name, { color: isCompleted ? t.textMuted : t.textPrimary }]}
                  numberOfLines={1}
                >
                  {habit.name}
                </Text>

                {/* Streak badge + schedule summary */}
                <View style={styles.metaRow}>
                  {habit.currentStreak > 0 && (
                    <View style={[styles.streakBadge, { backgroundColor: `${habit.colorHex}22` }]}>
                      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 3 }}>
                        <AppIcon name="cool:flame" size={10} color={habit.colorHex} />
                        <Text style={{ color: habit.colorHex, fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs }}>
                          {habit.currentStreak}d
                        </Text>
                      </View>
                    </View>
                  )}
                  {!isQuit && (
                    <View style={styles.schedTag}>
                      <AppIcon name="cool:calendar" size={10} color={t.textMuted} />
                      <Text style={[styles.schedTagText, { color: t.textMuted }]} numberOfLines={1}>
                        {describeSchedule(habit.recurrenceRule)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>

            {/* Right-side control */}
            <View style={styles.control}>
              {habit.type === 'boolean' && (
                <TouchableOpacity
                  onPress={handleBooleanTap}
                  style={[
                    styles.boolCheck,
                    {
                      backgroundColor: isCompleted ? habit.colorHex : 'transparent',
                      borderColor:     isCompleted ? habit.colorHex : isSlipped ? t.accentRed : habit.colorHex,
                    },
                  ]}
                >
                  {isCompleted && (
                    <Text style={{ color: '#1A1628', fontSize: 14, fontFamily: FONTS.bodyBold }}>
                      ✓
                    </Text>
                  )}
                  {isSlipped && (
                    <Text style={{ color: t.accentRed, fontSize: 16, fontFamily: FONTS.bodyBold }}>
                      ✕
                    </Text>
                  )}
                </TouchableOpacity>
              )}

              {habit.type === 'numeric' && (
                <View style={styles.numericStepperRow}>
                  {todayValue > 0 && (
                    <TouchableOpacity
                      onPress={() => handleNumericDecrement(1)}
                      style={[styles.stepBtn, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={[styles.stepBtnText, { color: t.textMuted }]}>−</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    onPress={() => handleNumericIncrement(1)}
                    activeOpacity={0.7}
                    style={[
                      styles.numericValueBadge,
                      {
                        borderColor:     isCompleted ? habit.colorHex : t.bgPanelBorder,
                        backgroundColor: isCompleted ? `${habit.colorHex}22` : t.bgCard,
                      },
                    ]}
                  >
                    <Text style={[styles.numericValue, { color: isCompleted ? habit.colorHex : t.textPrimary }]}>
                      {todayValue}
                      <Text style={[styles.numericTarget, { color: t.textMuted }]}>
                        /{habit.targetValue}
                      </Text>
                    </Text>
                    {habit.unitLabel ? (
                      <Text style={[styles.unitLabel, { color: isCompleted ? habit.colorHex : t.textMuted }]} numberOfLines={1}>
                        {habit.unitLabel}
                      </Text>
                    ) : null}
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleNumericIncrement(1)}
                    style={[
                      styles.stepBtn,
                      styles.stepBtnAdd,
                      {
                        borderColor:     habit.colorHex,
                        backgroundColor: isCompleted ? habit.colorHex : `${habit.colorHex}22`,
                      },
                    ]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={[styles.stepBtnText, { color: isCompleted ? '#1A1628' : habit.colorHex }]}>
                      {isCompleted ? '✓' : '+'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {habit.type === 'timer' && (
                <View style={styles.timerControl}>
                  <Text style={[styles.timerDisplay, { color: isRunning ? habit.colorHex : t.textSecondary }]}>
                    {formatTime(elapsedMs)}
                  </Text>
                  <View style={styles.timerBtns}>
                    <TouchableOpacity
                      onPress={handleTimerToggle}
                      style={[styles.timerBtn, { borderColor: habit.colorHex }]}
                    >
                      <Text style={{ color: habit.colorHex, fontSize: 12 }}>
                        {isRunning ? '⏸' : '▶'}
                      </Text>
                    </TouchableOpacity>
                    {elapsedSec > 0 && (
                      <TouchableOpacity
                        onPress={handleTimerComplete}
                        style={[styles.timerBtn, { borderColor: t.accentGreen, marginLeft: 4 }]}
                      >
                        <Text style={{ color: t.accentGreen, fontSize: 12 }}>✓</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}
            </View>
          </TouchableOpacity>

          {/* Dot matrix history strip */}
          <View style={styles.dotRow}>
            <DotMatrix
              dots={dots}
              missed={missed}
              color={habit.colorHex}
              dotSize={6}
              gap={3}
            />
          </View>
        </View>
      </SwipeToDelete>
    </Animated.View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  wrapper: { marginBottom: SPACING[2] },
  row: {
    borderRadius:  RADIUS.xl,
    borderWidth:   1,
    borderLeftWidth: 3,
    overflow:      'hidden',
    position:      'relative',
  },
  rowInner: {
    flexDirection:    'row',
    alignItems:       'center',
    justifyContent:   'space-between',
    paddingHorizontal: SPACING[4],
    paddingVertical:  SPACING[3],
    gap:              SPACING[3],
  },
  labelGroup: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
    flex:          1,
  },
  dragHandle: {
    marginRight: SPACING[1],
  },
  icon: { fontSize: 20 },
  nameGroup: {
    flex: 1,
    gap:  SPACING[1],
  },
  name: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.base,
  },
  streakBadge: {
    alignSelf:        'flex-start',
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[1.5],
    flexWrap:      'wrap',
  },
  schedTag: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           3,
    flexShrink:    1,
  },
  schedTagText: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
  },
  control: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },

  // Boolean
  boolCheck: {
    width:        32,
    height:       32,
    borderRadius: 8,
    borderWidth:  2,
    alignItems:   'center',
    justifyContent: 'center',
  },

  // Numeric
  numericStepperRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[1.5],
  },
  numericValueBadge: {
    borderWidth:       1,
    borderRadius:      RADIUS.lg,
    paddingHorizontal: SPACING[2.5],
    paddingVertical:   SPACING[1],
    alignItems:        'center',
    justifyContent:    'center',
    minWidth:          52,
  },
  numericValue: {
    fontFamily: FONTS.monoBold,
    fontSize:   FONT_SIZE.sm,
  },
  numericTarget: {
    fontFamily: FONTS.mono,
    fontSize:   FONT_SIZE.xs,
  },
  unitLabel: {
    fontFamily: FONTS.body,
    fontSize:   10,
    marginTop:  1,
  },
  stepBtn: {
    width:          28,
    height:         28,
    borderRadius:   RADIUS.full,
    borderWidth:    1,
    alignItems:     'center',
    justifyContent: 'center',
  },
  stepBtnAdd: {
    borderWidth: 1.5,
  },
  stepBtnText: {
    fontFamily: FONTS.bodyBold,
    fontSize:   FONT_SIZE.sm,
  },

  // Timer
  timerControl: {
    alignItems: 'flex-end',
    gap:        SPACING[1],
  },
  timerDisplay: {
    fontFamily: FONTS.monoBold,
    fontSize:   FONT_SIZE.md,
  },
  timerBtns: { flexDirection: 'row' },
  timerBtn: {
    width:        28,
    height:       28,
    borderRadius: RADIUS.full,
    borderWidth:  1.5,
    alignItems:   'center',
    justifyContent: 'center',
  },

  // Dot row
  dotRow: {
    paddingHorizontal: SPACING[4],
    paddingBottom:     SPACING[2],
  },
});

export default HabitRow;
