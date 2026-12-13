import React, { useEffect, useCallback, useState } from 'react';
import {
  View, ScrollView, RefreshControl,
  StyleSheet, Text, TouchableOpacity,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Q } from '@nozbe/watermelondb';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon } from '../ui';
import { useUserStore } from '../../store/useUserStore';
import { useDayPlanStore } from '../../store/useDayPlanStore';
import { collections } from '../../db';
import { useHabits } from '../../hooks/useHabits';
import { GoldDivider, DiamondIcon, CoinBadge } from '../ui';
import { LevelUpModal } from '../gamification/LevelUpModal';
import { HeroCard }            from './HeroCard';
import { TodayHabitsWidget }   from './TodayHabitsWidget';
import { PinnedTodosWidget }   from './PinnedTodosWidget';
import { DayPlanMiniWidget }   from './DayPlanMiniWidget';
import {
  FONTS, FONT_SIZE, SPACING,
} from '../../constants/theme';
import type Todo from '../../db/models/Todo';
import type DayPlanEvent from '../../db/models/DayPlanEvent';
import type TodoList from '../../db/models/TodoList';

// ─── Props ────────────────────────────────────────────────────────────────────
interface DashboardScreenProps {
  onNavigate: (screen: string) => void;
}

// ─── Screen ───────────────────────────────────────────────────────────────────
export function DashboardScreen({ onNavigate }: DashboardScreenProps) {
  const t          = useTheme();
  const nowMinutes = useDayPlanStore((s) => s.nowMinutes);
  const tickNow    = useDayPlanStore((s) => s.tickNow);

  // Level-up modal
  const isLevelUpPending = useUserStore((s) => s.isLevelUpPending);
  const level            = useUserStore((s) => s.level);
  const dismissLevelUp   = useUserStore((s) => s.dismissLevelUp);

  // Habits
  const { habits, todayLogs, toggleHabit } = useHabits();

  // Pinned todos (top 5 incomplete, ordered by priority then creation)
  const [pinnedTodos, setPinnedTodos]  = useState<Todo[]>([]);
  const [listColors,  setListColors]   = useState<Record<string, string>>({});

  // Today's day plan events
  const [dayPlanEvents, setDayPlanEvents] = useState<DayPlanEvent[]>([]);

  const [refreshing, setRefreshing] = useState(false);

  // ── Data loading ────────────────────────────────────────────────────────────
  const loadDashboardData = useCallback(async () => {
    const today = todayStr();

    // Top 5 incomplete todos (high priority first)
    const todos = await collections.todos
      .query(
        Q.where('is_completed', false),
        Q.where('parent_todo_id', ''),
        Q.sortBy('priority', Q.desc),
      )
      .fetch();
    setPinnedTodos(todos.slice(0, 5));

    // List colors for priority accent
    const lists: TodoList[] = await collections.todoLists.query().fetch();
    const colorMap: Record<string, string> = {};
    for (const list of lists) colorMap[list.id] = list.colorHex;
    setListColors(colorMap);

    // Today's day plan events
    const events = await collections.dayPlanEvents
      .query(
        Q.where('event_date', today),
        Q.sortBy('start_time', Q.asc),
      )
      .fetch();
    setDayPlanEvents(events);
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Tick the clock every 60s
  useEffect(() => {
    const id = setInterval(tickNow, 60_000);
    return () => clearInterval(id);
  }, [tickNow]);

  // ── Pull-to-refresh ────────────────────────────────────────────────────────
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  }, [loadDashboardData]);

  // ── Complete todo from dashboard ───────────────────────────────────────────
  const handleCompleteTodo = useCallback(async (id: string) => {
    const todo    = pinnedTodos.find((t) => t.id === id);
    const xpAmount = todo?.xpReward ?? 10;
    await collections.todos.find(id).then((t) =>
      t.update((row) => { row.isCompleted = true; })
    );
    await useUserStore.getState().grantXP({
      xpAmount,
      sourceType:  'todo',
      sourceId:    id,
      description: `Completed: ${todo?.title ?? 'Task'}`,
    });
    setPinnedTodos((prev) => prev.filter((t) => t.id !== id));
    return { xpGained: xpAmount };
  }, [pinnedTodos]);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={t.accentGold}
            colors={[t.accentGold]}
          />
        }
      >
        {/* ── Hero card ───────────────────────────────────────────────── */}
        <HeroCard onAvatarPress={() => onNavigate('avatar')} />

        {/* ── Day Plan mini ────────────────────────────────────────────── */}
        {dayPlanEvents.length > 0 && (
          <DayPlanMiniWidget
            events={dayPlanEvents}
            onViewAll={() => onNavigate('dayplan')}
          />
        )}

        {/* ── Habits strip ─────────────────────────────────────────────── */}
        <TodayHabitsWidget
          habits={habits}
          todayLogs={todayLogs}
          onToggle={toggleHabit}
          onViewAll={() => onNavigate('habits')}
        />

        {/* ── Pinned todos ──────────────────────────────────────────────── */}
        <PinnedTodosWidget
          todos={pinnedTodos}
          listColors={listColors}
          onComplete={handleCompleteTodo}
          onViewAll={() => onNavigate('todos')}
        />

        {/* ── Quick-add row ─────────────────────────────────────────────── */}
        <Animated.View entering={FadeIn.delay(300)} style={styles.quickAdd}>
          <Text style={[styles.quickAddLabel, { color: t.textMuted }]}>Quick add</Text>
          <View style={styles.quickBtns}>
            {[
              { icon: 'cool:sword', label: 'Quest',    screen: 'todos'   },
              { icon: 'cool:flame', label: 'Habit',    screen: 'habits'  },
              { icon: 'cool:calendar', label: 'Day Plan', screen: 'dayplan' },
              { icon: 'cool:notebook', label: 'Diary',    screen: 'diary'   },
            ].map(({ icon, label, screen }) => (
              <TouchableOpacity
                key={screen}
                onPress={() => onNavigate(screen)}
                style={[styles.quickBtn, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}
              >
                <AppIcon name={icon} size={16} color={t.accentGold} />
                <Text style={[styles.quickBtnLabel, { color: t.textSecondary }]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>

        <View style={{ height: SPACING[12] }} />
      </ScrollView>

      {/* Level-up modal (root-level overlay) */}
      <LevelUpModal
        visible={isLevelUpPending}
        newLevel={level}
        prevLevel={level - 1}
        onDismiss={dismissLevelUp}
      />
    </View>
  );
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  root:    { flex: 1 },
  content: { padding: SPACING[4] },
  quickAdd: { marginBottom: SPACING[3] },
  quickAddLabel: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom:  SPACING[2],
  },
  quickBtns: {
    flexDirection: 'row',
    gap:           SPACING[2],
  },
  quickBtn: {
    flex:           1,
    alignItems:     'center',
    justifyContent: 'center',
    gap:            SPACING[1],
    borderRadius:   12,
    borderWidth:    1,
    paddingVertical: SPACING[3],
  },
  quickBtnLabel: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },
});

export default DashboardScreen;
