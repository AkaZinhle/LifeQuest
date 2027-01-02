import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity,
  StyleSheet, Alert,
} from 'react-native';
import Animated, { FadeIn, Layout } from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon, ItemActionSheet, ReorderableList } from '../ui';
import type { ItemAction } from '../ui';
import { useHabits } from '../../hooks/useHabits';
import { HabitRow }       from './HabitRow';
import { HabitFormSheet } from './HabitFormSheet';
import { HabitSummaryScreen } from './HabitSummaryScreen';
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
    habits, loading, todayLogs, yesterdayLogs, historyDots, missedDots,
    createHabit, updateHabit, archiveHabit, deleteHabit,
    reorderHabits, completeYesterday,
    logHabit, toggleHabit,
  } = useHabits();

  const [formOpen,    setFormOpen]    = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [menuHabit,   setMenuHabit]   = useState<Habit | null>(null);
  const [reorderMode, setReorderMode] = useState(false);
  const [summaryHabitId, setSummaryHabitId] = useState<string | null>(null);

  // ── Derived stats ──────────────────────────────────────────────────────────
  const completedToday = habits.filter((h) => todayLogs[h.id]?.isComplete).length;
  const totalActive    = habits.length;
  const allDoneToday   = totalActive > 0 && completedToday === totalActive;

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleEditHabit = useCallback((habit: Habit) => {
    setEditingHabit(habit);
    setFormOpen(true);
  }, []);

  const handleDeleteHabit = useCallback(async (habitId: string) => {
    await deleteHabit(habitId);
  }, [deleteHabit]);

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

  // ── Long-press menu ────────────────────────────────────────────────────────
  const menuActions: ItemAction[] = menuHabit ? [
    {
      key:      'yesterday',
      label:    yesterdayLogs[menuHabit.id]?.isComplete
        ? 'Completed yesterday ✓'
        : 'Complete yesterday',
      icon:     'cool:calendar-check',
      color:    t.accentGreen,
      disabled: !!yesterdayLogs[menuHabit.id]?.isComplete,
    },
    { key: 'edit',    label: 'Edit',    icon: 'cool:pencil',        color: t.interactive },
    { key: 'reorder', label: 'Reorder', icon: 'cool:drag-vertical', color: t.accentGold },
    { key: 'delete',  label: 'Delete',  icon: 'cool:trash',         color: t.accentRed, destructive: true },
  ] : [];

  const handleMenuAction = useCallback((key: string) => {
    const habit = menuHabit;
    setMenuHabit(null);
    if (!habit) return;

    if (key === 'yesterday') {
      completeYesterday(habit.id);
    } else if (key === 'edit') {
      handleEditHabit(habit);
    } else if (key === 'reorder') {
      setReorderMode(true);
    } else if (key === 'delete') {
      Alert.alert(
        `Delete "${habit.name}"?`,
        'Are you sure you want to delete this habit and all its history? This action cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => { deleteHabit(habit.id); } },
        ]
      );
    }
  }, [menuHabit, completeYesterday, handleEditHabit, deleteHabit]);

  const handleOpenSummary = useCallback((habit: Habit) => {
    setSummaryHabitId(habit.id);
  }, []);

  // ── Render ─────────────────────────────────────────────────────────────────
  const formSheet = (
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
  );

  if (summaryHabitId) {
    return (
      <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
        <HabitSummaryScreen
          habitId={summaryHabitId}
          onBack={() => setSummaryHabitId(null)}
          onEdit={handleEditHabit}
        />
        {formSheet}
      </View>
    );
  }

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
            <AppIcon name={allDoneToday ? 'cool:trophy' : 'cool:flame'} size={14} color={allDoneToday ? t.accentGold : t.accentRed} />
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

      {/* Reorder mode banner */}
      {reorderMode && (
        <View style={[styles.reorderBanner, { backgroundColor: `${t.accentGold}18`, borderColor: t.accentGold }]}>
          <AppIcon name="cool:drag-vertical" size={14} color={t.accentGold} />
          <Text style={[styles.reorderBannerText, { color: t.accentGold }]}>
            Hold and drag an item to move it
          </Text>
          <TouchableOpacity
            onPress={() => setReorderMode(false)}
            style={[styles.reorderDoneBtn, { backgroundColor: t.accentGold }]}
          >
            <Text style={styles.reorderDoneText}>Done</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Habit list */}
      <ReorderableList
        data={habits}
        keyExtractor={(habit) => habit.id}
        reorderMode={reorderMode}
        contentPadding={SPACING[4]}
        onReorder={reorderHabits}
        onDragStart={() => setReorderMode(true)}
        onLongPressItem={(habit) => setMenuHabit(habit)}
        empty={
          habits.length === 0 && !loading ? (
            <Animated.View entering={FadeIn} style={styles.emptyState}>
              <DiamondIcon size="xl" color={t.bgCard}>
                <AppIcon name="cool:flame" size={26} color={t.accentRed} />
              </DiamondIcon>
              <Text style={[styles.emptyTitle, { color: t.textSecondary }]}>
                No habits yet
              </Text>
              <Text style={[styles.emptySubtitle, { color: t.textMuted }]}>
                Build your daily ritual.{'\n'}Tap + to add your first habit.
              </Text>
            </Animated.View>
          ) : null
        }
        footer={<View style={{ height: SPACING[20] }} />}
        renderItem={(habit) => (
          <HabitRow
            habit={habit}
            todayLog={todayLogs[habit.id]}
            dots={historyDots[habit.id] ?? Array(30).fill(false)}
            missed={missedDots[habit.id] ?? Array(30).fill(false)}
            onLog={logHabit}
            onToggle={toggleHabit}
            onPress={handleOpenSummary}
            onDelete={handleDeleteHabit}
            reorderMode={reorderMode}
          />
        )}
      />

      {/* FAB */}
      <TouchableOpacity
        onPress={handleNewHabit}
        style={[styles.fab, { backgroundColor: t.accentGold }]}
        activeOpacity={0.85}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      {/* Long-press action menu */}
      <ItemActionSheet
        visible={menuHabit !== null}
        title={menuHabit?.name ?? ''}
        subtitle="Habit"
        actions={menuActions}
        onAction={handleMenuAction}
        onClose={() => setMenuHabit(null)}
      />

      {/* Form sheet */}
      {formSheet}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summary: {
<<<<<<< Updated upstream
    borderRadius: 0,
    borderWidth:  0,
    borderBottomWidth: 1,
=======
    marginHorizontal: SPACING[4],
    marginTop:        SPACING[2],
    borderRadius:     q.chronicle ? 6 : 24,
>>>>>>> Stashed changes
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

  reorderBanner: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[2],
    marginHorizontal:  SPACING[4],
    marginTop:         SPACING[3],
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2],
    borderRadius:      RADIUS.lg,
    borderWidth:       1,
  },
  reorderBannerText: {
    flex:       1,
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
  reorderDoneBtn: {
    borderRadius:      q.chronicle ? 3 : RADIUS.full,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1],
  },
  reorderDoneText: {
    fontFamily: FONTS.bodyBold,
    fontSize:   FONT_SIZE.xs,
    color:      '#1A1628',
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
    borderRadius: q.chronicle ? 8 : 28,
    alignItems:   'center',
    justifyContent: 'center',
<<<<<<< Updated upstream
    elevation:    8,
    shadowColor:  '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius:  8,
=======
    backgroundColor: q.raisedFill,
    borderWidth:     1,
    borderColor:     q.chronicle ? q.gold : q.glassRimTop,
    elevation:     9,
    shadowColor:   q.shadow,
    shadowOffset:  { width: 5, height: 7 },
    shadowOpacity: 0.6,
    shadowRadius:  12,
>>>>>>> Stashed changes
  },
  fabText: {
    fontSize:   28,
    color:      '#1A1628',
    fontFamily: FONTS.bodyBold,
    lineHeight: 32,
  },
});

export default HabitsScreen;
