import React from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring, withSequence,
  FadeIn,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon } from '../ui';
import { useHabitStore } from '../../store/useHabitStore';
import { GlassPanel, GoldDivider, DiamondIcon } from '../ui';
import { StreakBadge } from '../gamification/StreakBadge';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
} from '../../constants/theme';
import type Habit from '../../db/models/Habit';
import type HabitLog from '../../db/models/HabitLog';

// ─── Props ────────────────────────────────────────────────────────────────────
interface TodayHabitsWidgetProps {
  habits:      Habit[];
  todayLogs:   Record<string, HabitLog>;
  onToggle:    (habitId: string) => Promise<any>;
  onViewAll:   () => void;
}

// ─── Compact habit pill ───────────────────────────────────────────────────────
function HabitPill({
  habit, log, onToggle,
}: {
  habit:    Habit;
  log?:     HabitLog;
  onToggle: (id: string) => void;
}) {
  const t          = useTheme();
  const isComplete = log?.isComplete ?? false;
  const scale      = useSharedValue(1);

  const handlePress = () => {
    scale.value = withSequence(
      withSpring(0.88, { damping: 6, stiffness: 400 }),
      withSpring(1.0,  { damping: 10 }),
    );
    onToggle(habit.id);
  };

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={pillStyle}>
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.85}
        style={[
          styles.habitPill,
          {
            backgroundColor: isComplete ? `${habit.colorHex}22` : t.bgCard,
            borderColor:     isComplete ? habit.colorHex : t.bgPanelBorder,
          },
          isComplete && { ...SHADOW.sm },
        ]}
      >
        {/* Completion ring */}
        <View
          style={[
            styles.habitRing,
            {
              borderColor:     habit.colorHex,
              backgroundColor: isComplete ? habit.colorHex : 'transparent',
            },
          ]}
        >
          {isComplete && (
            <Text style={{ fontSize: 9, color: '#1A1628', fontFamily: FONTS.bodyBold }}>
              ✓
            </Text>
          )}
          {!isComplete && !!habit.isQuit && (
            <Text style={{ fontSize: 10, color: t.accentRed, fontFamily: FONTS.bodyBold }}>
              ✕
            </Text>
          )}
        </View>

        {/* Icon + name */}
        <AppIcon name={habit.icon} size={14} color={habit.colorHex} />
        <Text
          style={[
            styles.habitName,
            {
              color:      isComplete ? t.textMuted : t.textSecondary,
              textDecorationLine: isComplete ? 'line-through' : 'none',
            },
          ]}
          numberOfLines={1}
        >
          {habit.name}
        </Text>

        {/* Streak flame (if > 1) */}
        {habit.currentStreak > 1 && (
          <View style={styles.streakMini}>
            <AppIcon name="cool:flame" size={9} color={habit.colorHex} />
            <Text style={[styles.streakNum, { color: habit.colorHex }]}>
              {habit.currentStreak}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Widget ───────────────────────────────────────────────────────────────────
export function TodayHabitsWidget({
  habits, todayLogs, onToggle, onViewAll,
}: TodayHabitsWidgetProps) {
  const t = useTheme();

  const completedCount = habits.filter((h) => todayLogs[h.id]?.isComplete).length;
  const totalCount     = habits.length;
  const allDone        = totalCount > 0 && completedCount === totalCount;

  if (habits.length === 0) return null;

  return (
    <GlassPanel
      animated
      style={styles.panel}
      padding={SPACING[4]}
    >
      {/* Header */}
      <View style={styles.widgetHeader}>
        <DiamondIcon size="sm" color={allDone ? t.accentGold : t.bgCard}>
          <AppIcon name={allDone ? 'cool:trophy' : 'cool:flame'} size={10} color={allDone ? t.accentGold : t.accentRed} />
        </DiamondIcon>
        <Text style={[styles.widgetTitle, { color: t.textPrimary }]}>
          Daily Habits
        </Text>
        <Text style={[styles.progress, { color: allDone ? t.accentGold : t.textMuted }]}>
          {completedCount}/{totalCount}
        </Text>
        <TouchableOpacity onPress={onViewAll}>
          <Text style={[styles.viewAll, { color: t.interactive }]}>All →</Text>
        </TouchableOpacity>
      </View>

      {/* Progress bar */}
      <View style={[styles.progressTrack, { backgroundColor: t.bgCard }]}>
        <Animated.View
          style={[
            styles.progressFill,
            {
              width:           `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%`,
              backgroundColor: allDone ? t.accentGold : t.accentGreen,
            },
          ]}
        />
      </View>

      {/* Habit pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.pillScroll}
        contentContainerStyle={{ gap: SPACING[2] }}
      >
        {habits.slice(0, 8).map((habit) => (
          <HabitPill
            key={habit.id}
            habit={habit}
            log={todayLogs[habit.id]}
            onToggle={onToggle}
          />
        ))}
      </ScrollView>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  panel: { marginBottom: SPACING[3] },
  widgetHeader: {
    flexDirection: 'row', alignItems: 'center',
    gap: SPACING[2], marginBottom: SPACING[2],
  },
  widgetTitle:  { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
  progress:     { fontFamily: FONTS.mono, fontSize: FONT_SIZE.xs },
  viewAll:      { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },
  progressTrack: { height: 4, borderRadius: RADIUS.full, overflow: 'hidden', marginBottom: SPACING[3] },
  progressFill:  { height: '100%', borderRadius: RADIUS.full },
  pillScroll: { flexGrow: 0 },
  habitPill: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[1],
    borderWidth:      1,
    borderRadius:     RADIUS.xl,
    paddingHorizontal: SPACING[3],
    paddingVertical:  SPACING[2],
    minWidth:         80,
  },
  habitRing: {
    width:  18, height: 18, borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
  },
  habitName:  { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs, maxWidth: 70 },
  streakMini: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  streakNum:  { fontFamily: FONTS.mono, fontSize: 9 },
});
