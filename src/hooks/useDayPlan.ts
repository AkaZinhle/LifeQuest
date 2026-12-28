import { useState, useEffect, useCallback, useMemo } from 'react';
import { Q } from '@nozbe/watermelondb';
import { database, collections } from '../db';
import { useUserStore } from '../store/useUserStore';
import { useHabitStore } from '../store/useHabitStore';
import { useDayPlanStore } from '../store/useDayPlanStore';
import { snapMinutes } from '../utils/timelineLayout';
import { INBOX_START_TIME } from '../db/models/DayPlanEvent';
import type DayPlanEvent from '../db/models/DayPlanEvent';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface CreateEventParams {
  title:           string;
  icon?:           string;
  colorHex?:       string;
  eventDate:       string;
  startTime?:      number;   // -1 for inbox
  durationMinutes: number;
  todoId?:         string;
}

export interface UpdateEventParams {
  title?:          string;
  icon?:           string;
  colorHex?:       string;
  startTime?:      number;
  durationMinutes?: number;
  todoId?:         string;
  eventDate?:      string;
}

// Flat XP reward for completing a day plan block.
const DAY_PLAN_XP = 20;

// ─── Hook ─────────────────────────────────────────────────────────────────────
interface UseDayPlanReturn {
  scheduledEvents: DayPlanEvent[];
  inboxEvents:     DayPlanEvent[];
  loading:         boolean;

  createEvent:     (params: CreateEventParams) => Promise<DayPlanEvent>;
  updateEvent:     (id: string, params: UpdateEventParams) => Promise<void>;
  deleteEvent:     (id: string) => Promise<void>;
  completeEvent:   (id: string) => Promise<{ xpGained: number }>;
  uncompleteEvent: (id: string) => Promise<void>;

  /** Move event from inbox to a specific time slot. */
  scheduleEvent:   (id: string, startTime: number) => Promise<void>;
  /** Return event to inbox. */
  unscheduleEvent: (id: string) => Promise<void>;

  /** Commit the current drag ghost position to the DB. */
  commitDrop:      (eventId: string, startTime: number) => Promise<void>;

  completedCount:  number;
  totalScheduled:  number;
}

export function useDayPlan(): UseDayPlanReturn {
  const [events,  setEvents]  = useState<DayPlanEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const grantXP    = useUserStore((s) => s.grantXP);
  const revokeXP   = useUserStore((s) => s.revokeXP);
  const activeDate = useDayPlanStore((s) => s.activeDate);

  // ── Reactive query for the active date ────────────────────────────────────
  useEffect(() => {
    setLoading(true);
    const sub = collections.dayPlanEvents
      .query(
        Q.where('event_date', activeDate),
        Q.sortBy('start_time', Q.asc),
      )
      // Re-emit when any displayed column changes (e.g. is_completed toggled).
      // Plain observe() only fires when records enter or leave the query result.
      .observeWithColumns([
        'title', 'icon', 'color_hex', 'event_date',
        'start_time', 'duration_minutes', 'is_completed', 'todo_id',
      ])
      .subscribe((results) => {
        setEvents(results);
        setLoading(false);
      });
    return () => sub.unsubscribe();
  }, [activeDate]);

  // ── Derived splits ─────────────────────────────────────────────────────────
  const scheduledEvents = useMemo(
    () => events.filter((e) => e.startTime !== INBOX_START_TIME),
    [events]
  );
  const inboxEvents = useMemo(
    () => events.filter((e) => e.startTime === INBOX_START_TIME),
    [events]
  );

  // ── CRUD ───────────────────────────────────────────────────────────────────
  const createEvent = useCallback(async (params: CreateEventParams): Promise<DayPlanEvent> => {
    return database.write(async () => {
      return collections.dayPlanEvents.create((e) => {
        e.title           = params.title;
        e.icon            = params.icon ?? '';
        e.colorHex        = params.colorHex ?? '#7C83FD';
        e.todoId          = params.todoId ?? '';
        e.eventDate       = params.eventDate;
        e.startTime       = params.startTime ?? INBOX_START_TIME;
        e.durationMinutes = params.durationMinutes;
        e.isCompleted     = false;
      });
    });
  }, []);

  const updateEvent = useCallback(async (id: string, params: UpdateEventParams) => {
    await database.write(async () => {
      const ev = await collections.dayPlanEvents.find(id);
      await ev.update((e) => {
        if (params.title           !== undefined) e.title           = params.title;
        if (params.icon            !== undefined) e.icon            = params.icon;
        if (params.colorHex        !== undefined) e.colorHex        = params.colorHex;
        if (params.startTime       !== undefined) {
          e.startTime = params.startTime === INBOX_START_TIME ? INBOX_START_TIME : snapMinutes(params.startTime);
        }
        if (params.durationMinutes !== undefined) e.durationMinutes = params.durationMinutes;
        if (params.todoId          !== undefined) e.todoId          = params.todoId;
        if (params.eventDate       !== undefined) e.eventDate       = params.eventDate;
      });
    });
  }, []);

  const deleteEvent = useCallback(async (id: string) => {
    await database.write(async () => {
      const ev = await collections.dayPlanEvents.find(id);
      await ev.destroyPermanently();
    });
  }, []);

  const completeEvent = useCallback(async (id: string) => {
    const ev = await collections.dayPlanEvents.find(id);

    await database.write(async () => {
      await ev.update((e) => { e.isCompleted = true; });

      // If linked to a Quest / Todo:
      if (ev.todoId && !ev.todoId.startsWith('habit:')) {
        try {
          const todo = await collections.todos.find(ev.todoId);
          await todo.update((t) => {
            t.isCompleted      = true;
            t.lastInteractedAt = new Date();
          });
          const subtasks = await collections.todos
            .query(Q.where('parent_todo_id', todo.id))
            .fetch();
          for (const sub of subtasks) {
            await sub.update((s) => { s.isCompleted = true; });
          }
        } catch {
          // Todo might have been deleted
        }
      }

      // If linked to a Habit:
      if (ev.todoId && ev.todoId.startsWith('habit:')) {
        const habitId = ev.todoId.replace('habit:', '');
        try {
          const habit = await collections.habits.find(habitId);
          const existingLogs = await collections.habitLogs
            .query(
              Q.where('habit_id', habitId),
              Q.where('log_date', ev.eventDate),
            )
            .fetch();

          if (existingLogs.length > 0) {
            await existingLogs[0].update((l) => {
              l.value      = Math.max(l.value, habit.targetValue);
              l.isComplete = true;
            });
          } else {
            await collections.habitLogs.create((l) => {
              l.habitId    = habitId;
              l.logDate    = ev.eventDate;
              l.value      = habit.targetValue;
              l.isComplete = true;
            });
          }

          const completedLogs = await collections.habitLogs
            .query(
              Q.where('habit_id', habitId),
              Q.where('is_complete', true),
              Q.sortBy('log_date', Q.asc),
            )
            .fetch();
          const completedDates = completedLogs.map((l) => l.logDate);
          await habit.recalculateStreaks(completedDates);

          // Force state update for the habit store
          useHabitStore.getState().markCompleted(habitId);
          useHabitStore.getState().setTodayValue(habitId, habit.targetValue);
        } catch (e) {
          console.error('[DayPlan] Habit completion failed:', e);
        }
      }
    });

    const xpAmount = DAY_PLAN_XP;
    await grantXP({
      xpAmount,
      sourceType:  'dayplan',
      sourceId:    id,
      description: `Completed plan block: ${ev.title}`,
    });

    return { xpGained: xpAmount };
  }, [grantXP]);

  const uncompleteEvent = useCallback(async (id: string) => {
    const ev = await collections.dayPlanEvents.find(id);
    const wasCompleted = ev.isCompleted;

    await database.write(async () => {
      await ev.update((e) => { e.isCompleted = false; });

      // If linked to a Quest / Todo:
      if (ev.todoId && !ev.todoId.startsWith('habit:')) {
        try {
          const todo = await collections.todos.find(ev.todoId);
          await todo.update((t) => {
            t.isCompleted      = false;
            t.lastInteractedAt = new Date();
          });
        } catch {
          // Todo might have been deleted
        }
      }

      // If linked to a Habit:
      if (ev.todoId && ev.todoId.startsWith('habit:')) {
        const habitId = ev.todoId.replace('habit:', '');
        try {
          const habit = await collections.habits.find(habitId);
          const existingLogs = await collections.habitLogs
            .query(
              Q.where('habit_id', habitId),
              Q.where('log_date', ev.eventDate),
            )
            .fetch();

          if (existingLogs.length > 0) {
            await existingLogs[0].update((l) => {
              l.value      = 0;
              l.isComplete = false;
            });
          }

          const completedLogs = await collections.habitLogs
            .query(
              Q.where('habit_id', habitId),
              Q.where('is_complete', true),
              Q.sortBy('log_date', Q.asc),
            )
            .fetch();
          const completedDates = completedLogs.map((l) => l.logDate);
          await habit.recalculateStreaks(completedDates);
        } catch {
          // Habit might have been deleted
        }
      }
    });

    if (ev.todoId?.startsWith('habit:')) {
      const habitId = ev.todoId.replace('habit:', '');
      useHabitStore.getState().unmarkCompleted(habitId);
    }

    // Remove the XP and coins that completing this block awarded.
    if (wasCompleted) {
      await revokeXP({
        xpAmount:    DAY_PLAN_XP,
        sourceType:  'dayplan',
        sourceId:    id,
        description: `Uncompleted plan block: ${ev.title}`,
      });
    }
  }, [revokeXP]);

  const scheduleEvent = useCallback(async (id: string, startTime: number) => {
    await database.write(async () => {
      const ev = await collections.dayPlanEvents.find(id);
      await ev.update((e) => { e.startTime = snapMinutes(startTime); });
    });
  }, []);

  const unscheduleEvent = useCallback(async (id: string) => {
    await database.write(async () => {
      const ev = await collections.dayPlanEvents.find(id);
      await ev.update((e) => { e.startTime = INBOX_START_TIME; });
    });
  }, []);

  const commitDrop = useCallback(async (eventId: string, startTime: number) => {
    await scheduleEvent(eventId, startTime);
    useDayPlanStore.getState().endDrag();
  }, [scheduleEvent]);

  // ── Derived counts ─────────────────────────────────────────────────────────
  const completedCount  = scheduledEvents.filter((e) => e.isCompleted).length;
  const totalScheduled  = scheduledEvents.length;

  return {
    scheduledEvents, inboxEvents, loading,
    createEvent, updateEvent, deleteEvent,
    completeEvent, uncompleteEvent,
    scheduleEvent, unscheduleEvent, commitDrop,
    completedCount, totalScheduled,
  };
}
