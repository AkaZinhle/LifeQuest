import { useState, useEffect, useCallback } from 'react';
import { Q } from '@nozbe/watermelondb';
import { database, collections } from '../db';
import { useUserStore } from '../store/useUserStore';
import { useHabitStore } from '../store/useHabitStore';
import type Habit from '../db/models/Habit';
import type HabitLog from '../db/models/HabitLog';
import type { HabitType } from '../db/models/Habit';
import { bridgeMissedDays } from '../utils/habitSchedule';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface CreateHabitParams {
  name:            string;
  icon?:           string;
  colorHex?:       string;
  type:            HabitType;
  targetValue?:    number;
  unitLabel?:      string;
  recurrenceRule?: string;
  xpReward?:       number;
  /** true = "Quit a Habit": boolean habit, no schedule, starts completed today. */
  isQuit?:         boolean;
  dayPlan?: {
    addToDay:        boolean;
    startTime?:      number;
    durationMinutes?: number;
  };
}

export interface LogResult {
  xpGained:    number;
  coinsGained: number;
  didComplete: boolean;  // true if this log push crossed the completion threshold
  newStreak:   number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function todayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Returns YYYY-MM-DD strings for the last `n` days (today = index 0). */
function lastNDays(n: number): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }).reverse();
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
interface UseHabitsReturn {
  habits:           Habit[];
  loading:          boolean;
  todayLogs:        Record<string, HabitLog>;  // habitId → today's log
  yesterdayLogs:    Record<string, HabitLog>;  // habitId → yesterday's log
  historyDots:      Record<string, boolean[]>; // habitId → last-30-days boolean array
  /** habitId → last-30-days flags for scheduled days bridged between two completed days */
  missedDots:       Record<string, boolean[]>;

  createHabit:      (params: CreateHabitParams) => Promise<Habit>;
  updateHabit:      (id: string, params: Partial<CreateHabitParams>) => Promise<void>;
  archiveHabit:     (id: string) => Promise<void>;
  deleteHabit:      (id: string) => Promise<void>;
  reorderHabits:    (orderedIds: string[]) => Promise<void>;
  /** Marks yesterday as complete for a habit and recalculates streaks. */
  completeYesterday: (habitId: string) => Promise<LogResult | null>;

  /** Core log action — call for boolean, numeric, and timer completions. */
  logHabit:         (habitId: string, value: number) => Promise<LogResult>;
  /** Convenience: boolean tap — toggles between 0 and targetValue. */
  toggleHabit:      (habitId: string) => Promise<LogResult | null>;
}

export function useHabits(): UseHabitsReturn {
  const [habits,        setHabits]        = useState<Habit[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [todayLogs,     setTodayLogs]     = useState<Record<string, HabitLog>>({});
  const [yesterdayLogs, setYesterdayLogs] = useState<Record<string, HabitLog>>({});
  const [historyDots,   setHistoryDots]   = useState<Record<string, boolean[]>>({});
  const [missedDots,    setMissedDots]    = useState<Record<string, boolean[]>>({});

  const grantXP       = useUserStore((s) => s.grantXP);
  const hydrateTodayValues = useHabitStore((s) => s.hydrateTodayValues);
  const markCompleted      = useHabitStore((s) => s.markCompleted);
  const unmarkCompleted    = useHabitStore((s) => s.unmarkCompleted);

  const today     = todayString();
  const yesterday = lastNDays(2)[0];

  // ── Reactive habits query ──────────────────────────────────────────────────
  useEffect(() => {
    const sub = collections.habits
      .query(Q.where('is_archived', false), Q.sortBy('sort_order', Q.asc))
      .observeWithColumns([
        'name', 'icon', 'color_hex', 'type', 'target_value', 'unit_label',
        'recurrence_rule', 'xp_reward', 'sort_order',
        'current_streak', 'longest_streak', 'is_archived', 'is_quit',
      ])
      .subscribe(async (results) => {
        setHabits(results);
        setLoading(false);
        await refreshLogsAndHistory(results);
      });
    return () => sub.unsubscribe();
  }, []);

  // ── Load today's logs + 30-day history ────────────────────────────────────
  const refreshLogsAndHistory = useCallback(async (habitList: Habit[]) => {
    if (habitList.length === 0) return;

    const days   = lastNDays(30);
    const minDay = days[0];
    const ids    = habitList.map((h) => h.id);

    // Fetch all logs for the last 30 days across all habits in one query
    const allLogs = await collections.habitLogs
      .query(
        Q.where('habit_id', Q.oneOf(ids)),
        Q.where('log_date', Q.gte(minDay)),
      )
      .fetch();

    // Build lookup maps
    const todayMap:     Record<string, HabitLog>    = {};
    const yesterdayMap: Record<string, HabitLog>    = {};
    const historyMap: Record<string, Map<string, boolean>> = {};

    for (const log of allLogs) {
      if (!historyMap[log.habitId]) historyMap[log.habitId] = new Map();
      historyMap[log.habitId].set(log.logDate, log.isComplete);
      if (log.logDate === today) todayMap[log.habitId] = log;
      if (log.logDate === yesterday) yesterdayMap[log.habitId] = log;
    }

    // Convert history maps to boolean arrays in chronological order
    const dotsMap: Record<string, boolean[]>   = {};
    const missedMap: Record<string, boolean[]> = {};
    const valuesMap: Record<string, number>    = {};

    for (const habit of habitList) {
      const completed = days.map((d) => historyMap[habit.id]?.get(d) ?? false);
      dotsMap[habit.id]   = completed;
      missedMap[habit.id] = bridgeMissedDays(days, completed, habit.recurrenceRule);
      valuesMap[habit.id] = todayMap[habit.id]?.value ?? 0;
    }

    setTodayLogs(todayMap);
    setYesterdayLogs(yesterdayMap);
    setHistoryDots(dotsMap);
    setMissedDots(missedMap);
    hydrateTodayValues(valuesMap);

    // Sync completed flags into habit store
    for (const habit of habitList) {
      if (todayMap[habit.id]?.isComplete) {
        markCompleted(habit.id);
      } else {
        unmarkCompleted(habit.id);
      }
    }
  }, [today, yesterday, hydrateTodayValues, markCompleted, unmarkCompleted]);

  // ── CRUD ───────────────────────────────────────────────────────────────────
  const createHabit = useCallback(async (params: CreateHabitParams): Promise<Habit> => {
    const maxOrder = habits.reduce((m, h) => Math.max(m, h.sortOrder), -1);
    const isQuit   = !!params.isQuit;
    const habit = await database.write(async () => {
      const created = await collections.habits.create((h) => {
        h.name            = params.name;
        h.icon            = params.icon ?? 'cool:star';
        h.colorHex        = params.colorHex ?? '#7C83FD';
        h.type            = isQuit ? 'boolean' : params.type;
        h.targetValue     = isQuit ? 1 : (params.targetValue ?? 1);
        h.unitLabel       = isQuit ? '' : (params.unitLabel ?? '');
        h.recurrenceRule  = isQuit ? 'FREQ=DAILY' : (params.recurrenceRule ?? 'FREQ=DAILY');
        h.xpReward        = params.xpReward ?? 15;
        h.sortOrder       = maxOrder + 1;
        h.currentStreak   = 0;
        h.longestStreak   = 0;
        h.isArchived      = false;
        h.isQuit          = isQuit;
      });

      // Quit habits start as completed today (day 1 off the habit).
      if (isQuit) {
        await collections.habitLogs.create((l) => {
          l.habitId    = created.id;
          l.logDate    = today;
          l.value      = 1;
          l.isComplete = true;
          l.note       = '';
        });
        await created.recalculateStreaks([today]);
      }

      return created;
    });

    if (!isQuit && params.dayPlan?.addToDay) {
      const planDate = todayString();
      const startTime = params.dayPlan.startTime ?? -1;
      const duration = params.dayPlan.durationMinutes ?? (params.type === 'timer' ? Math.max(5, Math.round((params.targetValue ?? 900) / 60)) : 30);

      await database.write(async () => {
        await collections.dayPlanEvents.create((e) => {
          e.todoId          = `habit:${habit.id}`;
          e.title           = habit.name;
          e.icon            = habit.icon;
          e.colorHex        = habit.colorHex;
          e.eventDate       = planDate;
          e.startTime       = startTime;
          e.durationMinutes = duration;
          e.isCompleted     = false;
        });
      });
    }

    return habit;
  }, [habits, today]);

  const updateHabit = useCallback(async (id: string, params: Partial<CreateHabitParams>) => {
    await database.write(async () => {
      const habit = await collections.habits.find(id);
      const wasQuit = !!habit.isQuit;
      const isQuit  = params.isQuit !== undefined ? !!params.isQuit : wasQuit;

      await habit.update((h) => {
        if (params.name            !== undefined) h.name           = params.name;
        if (params.icon            !== undefined) h.icon           = params.icon;
        if (params.colorHex        !== undefined) h.colorHex       = params.colorHex;
        if (params.targetValue     !== undefined) h.targetValue    = params.targetValue;
        if (params.unitLabel       !== undefined) h.unitLabel      = params.unitLabel;
        if (params.recurrenceRule  !== undefined) h.recurrenceRule = params.recurrenceRule;
        if (params.xpReward        !== undefined) h.xpReward       = params.xpReward;
        if (params.isQuit          !== undefined) h.isQuit         = isQuit;

        // Quit habits are always a simple daily check with no schedule.
        if (isQuit && params.isQuit !== undefined) {
          h.type           = 'boolean';
          h.targetValue    = 1;
          h.unitLabel      = '';
          h.recurrenceRule = 'FREQ=DAILY';
        }
      });

      // Switching an existing habit to "Quit": start today as completed.
      if (isQuit && !wasQuit) {
        const existingLogs = await collections.habitLogs
          .query(
            Q.where('habit_id', id),
            Q.where('log_date', today),
          )
          .fetch();

        if (existingLogs.length > 0) {
          await existingLogs[0].update((l) => {
            l.value      = 1;
            l.isComplete = true;
          });
        } else {
          await collections.habitLogs.create((l) => {
            l.habitId    = id;
            l.logDate    = today;
            l.value      = 1;
            l.isComplete = true;
            l.note       = '';
          });
        }

        const completedLogs = await collections.habitLogs
          .query(
            Q.where('habit_id', id),
            Q.where('is_complete', true),
            Q.sortBy('log_date', Q.asc),
          )
          .fetch();
        await habit.recalculateStreaks(completedLogs.map((l) => l.logDate));
      }

      if (params.dayPlan && !isQuit) {
        const planDate = todayString();
        const linked = await collections.dayPlanEvents
          .query(
            Q.where('todo_id', `habit:${id}`),
            Q.where('event_date', planDate),
          )
          .fetch();

        if (params.dayPlan.addToDay) {
          const startTime = params.dayPlan.startTime ?? -1;
          const duration = params.dayPlan.durationMinutes ?? (habit.type === 'timer' ? Math.max(5, Math.round(habit.targetValue / 60)) : 30);

          if (linked.length > 0) {
            await linked[0].update((e) => {
              e.title           = params.name ?? habit.name;
              e.icon            = params.icon ?? habit.icon;
              e.colorHex        = params.colorHex ?? habit.colorHex;
              e.startTime       = startTime;
              e.durationMinutes = duration;
            });
          } else {
            await collections.dayPlanEvents.create((e) => {
              e.todoId          = `habit:${id}`;
              e.title           = params.name ?? habit.name;
              e.icon            = params.icon ?? habit.icon;
              e.colorHex        = params.colorHex ?? habit.colorHex;
              e.eventDate       = planDate;
              e.startTime       = startTime;
              e.durationMinutes = duration;
              e.isCompleted     = false;
            });
          }
        } else {
          for (const ev of linked) {
            await ev.destroyPermanently();
          }
        }
      }
    });
  }, [today]);

  const archiveHabit = useCallback(async (id: string) => {
    await database.write(async () => {
      const habit = await collections.habits.find(id);
      await habit.update((h) => { h.isArchived = true; });
    });
  }, []);

  const deleteHabit = useCallback(async (id: string) => {
    await database.write(async () => {
      const logs = await collections.habitLogs
        .query(Q.where('habit_id', id))
        .fetch();
      for (const log of logs) await log.destroyPermanently();

      // Also clean up any linked DayPlanEvents
      const dayEvents = await collections.dayPlanEvents
        .query(Q.where('todo_id', `habit:${id}`))
        .fetch();
      for (const ev of dayEvents) await ev.destroyPermanently();

      const habit = await collections.habits.find(id);
      await habit.destroyPermanently();
    });
  }, []);

  /** Writes the given id order into habits.sort_order. */
  const reorderHabits = useCallback(async (orderedIds: string[]) => {
    await database.write(async () => {
      const rows = await collections.habits.query(Q.where('id', Q.oneOf(orderedIds))).fetch();
      const byId = new Map(rows.map((h) => [h.id, h]));
      for (let i = 0; i < orderedIds.length; i++) {
        const habit = byId.get(orderedIds[i]);
        if (habit && habit.sortOrder !== i) {
          await habit.update((h) => { h.sortOrder = i; });
        }
      }
    });
  }, []);

  /** Marks yesterday complete for a habit and updates streaks (+ XP on the first time). */
  const completeYesterday = useCallback(async (habitId: string): Promise<LogResult | null> => {
    const habit = await collections.habits.find(habitId);
    const existing = await collections.habitLogs
      .query(Q.where('habit_id', habitId), Q.where('log_date', yesterday))
      .fetch();
    const wasComplete = existing[0]?.isComplete ?? false;
    const value = habit.targetValue > 0 ? habit.targetValue : 1;

    await database.write(async () => {
      if (existing[0]) {
        await existing[0].update((l) => {
          l.value      = value;
          l.isComplete = true;
        });
      } else {
        await collections.habitLogs.create((l) => {
          l.habitId    = habitId;
          l.logDate    = yesterday;
          l.value      = value;
          l.isComplete = true;
          l.note       = '';
        });
      }

      const completedLogs = await collections.habitLogs
        .query(
          Q.where('habit_id', habitId),
          Q.where('is_complete', true),
          Q.sortBy('log_date', Q.asc),
        )
        .fetch();
      await habit.recalculateStreaks(completedLogs.map((l) => l.logDate));

      const linkedDayEvents = await collections.dayPlanEvents
        .query(
          Q.where('todo_id', `habit:${habitId}`),
          Q.where('event_date', yesterday),
        )
        .fetch();
      for (const ev of linkedDayEvents) {
        await ev.update((e) => { e.isCompleted = true; });
      }
    });

    const didComplete = !wasComplete;
    let xpGained = 0;
    let coinsGained = 0;
    if (didComplete) {
      const result = await grantXP({
        xpAmount:    habit.xpReward,
        sourceType:  'habit',
        sourceId:    habitId,
        description: `Completed yesterday: ${habit.name}`,
      });
      xpGained    = habit.xpReward;
      coinsGained = result.coinsAwarded;
    }

    await refreshLogsAndHistory(habits);

    const updated = await collections.habits.find(habitId);
    return { xpGained, coinsGained, didComplete, newStreak: updated.currentStreak };
  }, [yesterday, habits, grantXP, refreshLogsAndHistory]);

  // ── Core log action ────────────────────────────────────────────────────────
  /**
   * logHabit(habitId, value)
   *
   * Upserts a HabitLog for today, then:
   *   1. If value >= targetValue and not previously complete → award XP
   *   2. Recalculate streaks on the parent Habit model
   *   3. Refresh the store value cache
   *
   * All DB writes are in a single transaction.
   */
  const logHabit = useCallback(async (habitId: string, value: number): Promise<LogResult> => {
    const habit        = await collections.habits.find(habitId);
    const prevLog      = todayLogs[habitId];
    const wasComplete  = prevLog?.isComplete ?? false;
    const isNowComplete = value >= habit.targetValue;
    const didComplete   = isNowComplete && !wasComplete;

    await database.write(async () => {
      if (prevLog) {
        // Update existing log
        await prevLog.update((l) => {
          l.value      = value;
          l.isComplete = isNowComplete;
        });
      } else {
        // Create new log
        await collections.habitLogs.create((l) => {
          l.habitId    = habitId;
          l.logDate    = today;
          l.value      = value;
          l.isComplete = isNowComplete;
          l.note       = '';
        });
      }

      // Recalculate streaks from completed log dates
      const completedLogs = await collections.habitLogs
        .query(
          Q.where('habit_id', habitId),
          Q.where('is_complete', true),
          Q.sortBy('log_date', Q.asc),
        )
        .fetch();
      const completedDates = completedLogs.map((l) => l.logDate);
      await habit.recalculateStreaks(completedDates);

      // Sync linked DayPlanEvents for today
      const linkedDayEvents = await collections.dayPlanEvents
        .query(
          Q.where('todo_id', `habit:${habitId}`),
          Q.where('event_date', today),
        )
        .fetch();
      for (const ev of linkedDayEvents) {
        await ev.update((e) => { e.isCompleted = isNowComplete; });
      }
    });

    // Award XP only on the crossing moment (not on every numeric increment)
    let xpGained = 0;
    let coinsGained = 0;

    if (didComplete) {
      const result = await grantXP({
        xpAmount:    habit.xpReward,
        sourceType:  'habit',
        sourceId:    habitId,
        description: `Completed: ${habit.name}`,
      });
      xpGained    = habit.xpReward;
      coinsGained = result.coinsAwarded;
      markCompleted(habitId);
    } else if (wasComplete && !isNowComplete) {
      // User decreased a numeric habit below threshold — un-complete
      unmarkCompleted(habitId);
    }

    // Refresh local state
    await refreshLogsAndHistory(habits);

    // Update store value cache immediately for responsive UI
    useHabitStore.getState().setTodayValue(habitId, value);

    return {
      xpGained,
      coinsGained,
      didComplete,
      newStreak: (await collections.habits.find(habitId)).currentStreak,
    };
  }, [habits, todayLogs, today, grantXP, markCompleted, unmarkCompleted, refreshLogsAndHistory]);

  // ── Boolean toggle ─────────────────────────────────────────────────────────
  const toggleHabit = useCallback(async (habitId: string): Promise<LogResult | null> => {
    const habit    = await collections.habits.find(habitId);
    if (habit.type !== 'boolean') return null;

    const prevLog   = todayLogs[habitId];
    const newValue  = prevLog?.isComplete ? 0 : habit.targetValue;
    return logHabit(habitId, newValue);
  }, [todayLogs, logHabit]);

  return {
    habits, loading, todayLogs, yesterdayLogs, historyDots, missedDots,
    createHabit, updateHabit, archiveHabit, deleteHabit,
    reorderHabits, completeYesterday,
    logHabit, toggleHabit,
  };
}
