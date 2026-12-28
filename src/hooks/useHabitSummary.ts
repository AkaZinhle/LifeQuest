import { useState, useEffect, useCallback } from 'react';
import { Q } from '@nozbe/watermelondb';
import { database, collections } from '../db';
import { useHabitStore } from '../store/useHabitStore';
import type Habit from '../db/models/Habit';

export interface HabitDayLog {
  value:      number;
  isComplete: boolean;
  note:       string;
}

interface UseHabitSummaryReturn {
  habit:       Habit | null;
  loading:     boolean;
  /** date (YYYY-MM-DD) → log data for every logged day of this habit. */
  logs:        Record<string, HabitDayLog>;
  /** Toggle complete / not complete for one day. Gives no XP. */
  toggleDay:   (dateStr: string) => Promise<void>;
  /** Save the single note for one day. An empty string clears the note. */
  setDayNote:  (dateStr: string, note: string) => Promise<void>;
}

function todayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Live data for the habit summary screen: the habit row, every habit log
 * (for the year view), and actions to edit day completion and day notes.
 */
export function useHabitSummary(habitId: string): UseHabitSummaryReturn {
  const [habit,   setHabit]   = useState<Habit | null>(null);
  const [logs,    setLogs]    = useState<Record<string, HabitDayLog>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setLogs({});

    const habitSub = collections.habits
      .query(Q.where('id', habitId))
      .observeWithColumns([
        'name', 'icon', 'color_hex', 'type', 'target_value', 'unit_label',
        'recurrence_rule', 'xp_reward',
        'current_streak', 'longest_streak', 'is_archived', 'is_quit',
      ])
      .subscribe((rows) => {
        setHabit(rows[0] ?? null);
        setLoading(false);
      });

    const logSub = collections.habitLogs
      .query(Q.where('habit_id', habitId))
      .observeWithColumns(['value', 'is_complete', 'note'])
      .subscribe((rows) => {
        const map: Record<string, HabitDayLog> = {};
        for (const row of rows) {
          map[row.logDate] = {
            value:      row.value,
            isComplete: row.isComplete,
            note:       row.note ?? '',
          };
        }
        setLogs(map);
      });

    return () => {
      habitSub.unsubscribe();
      logSub.unsubscribe();
    };
  }, [habitId]);

  // ── Toggle complete / not complete for a day ────────────────────────────────
  const toggleDay = useCallback(async (dateStr: string) => {
    const habitRow = await collections.habits.find(habitId);
    const target   = habitRow.targetValue > 0 ? habitRow.targetValue : 1;

    let nextComplete = false;
    let isToday      = false;

    await database.write(async () => {
      const existing = await collections.habitLogs
        .query(Q.where('habit_id', habitId), Q.where('log_date', dateStr))
        .fetch();

      nextComplete = !(existing[0]?.isComplete ?? false);

      if (existing[0]) {
        await existing[0].update((l) => {
          l.isComplete = nextComplete;
          l.value      = nextComplete ? target : 0;
        });
      } else {
        await collections.habitLogs.create((l) => {
          l.habitId    = habitId;
          l.logDate    = dateStr;
          l.value      = nextComplete ? target : 0;
          l.isComplete = nextComplete;
          l.note       = '';
        });
      }

      // Recalculate streaks from completed days
      const completed = await collections.habitLogs
        .query(
          Q.where('habit_id', habitId),
          Q.where('is_complete', true),
          Q.sortBy('log_date', Q.asc),
        )
        .fetch();
      await habitRow.recalculateStreaks(completed.map((l) => l.logDate));

      // Sync linked day plan events for today
      isToday = dateStr === todayString();
      if (isToday) {
        const events = await collections.dayPlanEvents
          .query(
            Q.where('todo_id', `habit:${habitId}`),
            Q.where('event_date', dateStr),
          )
          .fetch();
        for (const ev of events) {
          await ev.update((e) => { e.isCompleted = nextComplete; });
        }
      }
    });

    // Keep the in-memory store in sync when today changes
    if (isToday) {
      const store = useHabitStore.getState();
      if (nextComplete) {
        store.markCompleted(habitId);
        store.setTodayValue(habitId, target);
      } else {
        store.unmarkCompleted(habitId);
        store.setTodayValue(habitId, 0);
      }
    }
  }, [habitId]);

  // ── Save the note for one day ───────────────────────────────────────────────
  const setDayNote = useCallback(async (dateStr: string, note: string) => {
    const trimmed = note.trim();
    await database.write(async () => {
      const existing = await collections.habitLogs
        .query(Q.where('habit_id', habitId), Q.where('log_date', dateStr))
        .fetch();

      if (existing[0]) {
        // Drop empty logs that have no completion and no value.
        if (trimmed.length === 0 && !existing[0].isComplete && existing[0].value === 0) {
          await existing[0].destroyPermanently();
        } else {
          await existing[0].update((l) => { l.note = trimmed; });
        }
      } else if (trimmed.length > 0) {
        await collections.habitLogs.create((l) => {
          l.habitId    = habitId;
          l.logDate    = dateStr;
          l.value      = 0;
          l.isComplete = false;
          l.note       = trimmed;
        });
      }
    });
  }, [habitId]);

  return { habit, loading, logs, toggleDay, setDayNote };
}
