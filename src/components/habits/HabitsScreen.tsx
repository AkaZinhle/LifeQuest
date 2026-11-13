import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Alert,
} from 'react-native';
import Animated, { FadeIn, Layout } from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useHabits } from '../../hooks/useHabits';
import { HabitRow }       from './HabitRow';
import { HabitFormSheet } from './HabitFormSheet';
import { GlassPanel, DiamondIcon, GoldDivider } from '../ui';
import type Habit from '../../db/models/Habit';
import type { CreateHabitParams } from '../../hooks/useHabits';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS,
  LETTER_SPACING,
} from '../../constants/theme';

export function HabitsScreen() {
  const t = useTheme();

  const {
    habits, loading, todayLogs, historyDots,
    createHabit, updateHabit, archiveHabit, deleteHabit,
    logHabit, toggleHabit,
  } = useHabits();

  const [formOpen,    setFormOpen]    = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  // ── Derived stats ──────────────────────────────────────────────────────────
  const completedToday = habits.filter((h) => todayLogs[h.id]?.isComplete).length;
  const totalActive    = habits.length;
  const allDoneToday   = totalActive > 0 && completedToday === totalActive;

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleLongPress = useCallback((habit: Habit) => {
    Alert.alert(habit.name, 'What would you like to do?', [
      { text: 'Edit',    onPress: () => { setEditingHabit(habit); setFormOpen(true); } },
      { text: 'Archive', onPress: () => archiveHabit(habit.id) },
      { text: 'Delete',  style: 'destructive', onPress: () => deleteHabit(habit.id) },
      { text: 'Cancel',  style: 'cancel' },
    ]);
  }, [archiveHabit, deleteHabit]);

  const handleSave = useCallback(async (params: CreateHabitParams) => {
    if (editingHabit) {
      await updateHabit(editingHabit.id, params);
    } else {
      await createHabit(params);
    }
    setEditingHabit(null);
  }, [editingHabit, updateHabit, createHabit]);

  const handleNewHabit = () => {
    setEditingHabit(null);
    setFormOpen(true);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>

      {/* Header summary */}
      <GlassPanel
        noBlur
        style={styles.summary}
        padding={SPACING[4]}
      >
        <View style={styles.summaryRow}>
          <DiamondIcon size="md" color={allDoneToday ? t.accentGold : t.bgCard}>
            <Text style={{ fontSize: 14 }}>{allDoneToday ? '🏆' : '🔥'}</Text>
          </DiamondIcon>

          <View style={styles.summaryText}>
            <Text style={[styles.summaryTitle, { color: t.textPrimary }]}>
              {allDoneToday
                ? 'All habits complete!'
                : `${completedToday} of ${totalActive} done today`}
            </Text>
            <Text style={[styles.summarySubtitle, { color: t.textMuted }]}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </Text>
          </View>

          {/* Daily completion ring */}
          <View style={styles.ring}>
            <View style={[styles.ringTrack, { borderColor: t.bgCard }]}>
              <View
                style={[
                  styles.ringFill,
                  {
                    borderColor:    t.accentGold,
                    borderTopColor: 'transparent',
                    transform: [{
                      rotate: `${Math.max(0, (completedToday / Math.max(totalActive, 1)) * 360 - 180)}deg`,
                    }],
                  },
                ]}
              />
            </View>
            <Text style={[styles.ringLabel, { color: t.accentGold }]}>
              {totalActive > 0 ? Math.round((completedToday / totalActive) * 100) : 0}%
            </Text>
          </View>
        </View>
      </GlassPanel>

      <GoldDivider margin={0} />

      {/* Habit list */}
      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {habits.length === 0 && !loading && (
          <Animated.View entering={FadeIn} style={styles.emptyState}>
            <DiamondIcon size="xl" color={t.bgCard}>
              <Text style={{ fontSize: 26 }}>🔥</Text>
            </DiamondIcon>
            <Text style={[styles.emptyTitle, { color: t.textSecondary }]}>
              No habits yet
            </Text>
            <Text style={[styles.emptySubtitle, { color: t.textMuted }]}>
              Build your daily ritual.{'\n'}Tap + to add your first habit.
            </Text>
          </Animated.View>
        )}

        {habits.map((habit) => (
          <HabitRow
            key={habit.id}
            habit={habit}
            todayLog={todayLogs[habit.id]}
            dots={historyDots[habit.id] ?? Array(30).fill(false)}
            onLog={logHabit}
            onToggle={toggleHabit}
            onLongPress={handleLongPress}
          />
        ))}

        {/* Bottom padding for FAB */}
        <View style={{ height: SPACING[20] }} />
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity
        onPress={handleNewHabit}
        style={[styles.fab, { backgroundColor: t.accentGold }]}
        activeOpacity={0.85}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      {/* Form sheet */}
      <HabitFormSheet
        visible={formOpen}
        habit={editingHabit}
        onSave={handleSave}
        onDelete={deleteHabit}
        onClose={() => {
          setFormOpen(false);
          setEditingHabit(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summary: {
    borderRadius: 0,
    borderWidth:  0,
    borderBottomWidth: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[3],
  },
  summaryText:     { flex: 1, gap: 2 },
  summaryTitle:    { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
  summarySubtitle: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },

  // Completion ring (CSS border trick)
  ring: {
    width: 48, height: 48,
    alignItems: 'center', justifyContent: 'center',
  },
  ringTrack: {
    position:     'absolute',
    width:        44, height: 44,
    borderRadius: 22,
    borderWidth:  3,
  },
  ringFill: {
    position:     'absolute',
    width:        44, height: 44,
    borderRadius: 22,
    borderWidth:  3,
  },
  ringLabel: {
    fontFamily: FONTS.monoBold,
    fontSize:   FONT_SIZE.xs,
  },

  listContent: {
    padding:      SPACING[4],
    paddingTop:   SPACING[3],
  },
  emptyState: {
    alignItems:  'center',
    paddingTop:  SPACING[16],
    gap:         SPACING[4],
  },
  emptyTitle: {
    fontFamily: FONTS.displayBold,
    fontSize:   FONT_SIZE.xl,
    letterSpacing: 1,
  },
  emptySubtitle: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.base,
    textAlign:  'center',
    lineHeight: 24,
  },
  fab: {
    position:     'absolute',
    right:        SPACING[5],
    bottom:       SPACING[6],
    width:        56, height: 56,
    borderRadius: 28,
    alignItems:   'center',
    justifyContent: 'center',
    elevation:    8,
    shadowColor:  '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius:  8,
  },
  fabText: {
    fontSize:   28,
    color:      '#1A1628',
    fontFamily: FONTS.bodyBold,
    lineHeight: 32,
  },
});

export default HabitsScreen;
