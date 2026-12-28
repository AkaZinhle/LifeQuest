import { useState, useEffect, useCallback } from 'react';
import { Q } from '@nozbe/watermelondb';
import { collections } from '../db';

export interface UserStats {
  /** Completed top-level quests (checklist items are not counted). */
  questsCompleted: number;
  /** All top-level quests, completed or not. */
  totalQuests: number;
  incompleteQuests: number;
  /** Number of habit logs marked complete. */
  habitCompletions: number;
  /** Best single-habit streak ever reached. */
  longestStreak: number;
  /** Best streak that is still running right now. */
  longestOngoingStreak: number;
  /** Average time from creating a quest to completing it, in milliseconds. */
  avgQuestCompletionMs: number | null;
  /** Title of the quest that has stayed incomplete the longest. */
  longestIncompleteTitle: string | null;
  /** How many days that quest has been open. */
  longestIncompleteDays: number | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Loads the user summary numbers for the profile screen.
 * Everything is computed from local WatermelonDB rows.
 */
export function useUserStats(): UserStats {
  const [questsCompleted, setQuestsCompleted] = useState(0);
  const [totalQuests, setTotalQuests] = useState(0);
  const [incompleteQuests, setIncompleteQuests] = useState(0);
  const [habitCompletions, setHabitCompletions] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [longestOngoingStreak, setLongestOngoingStreak] = useState(0);
  const [avgQuestCompletionMs, setAvgQuestCompletionMs] = useState<number | null>(null);
  const [longestIncompleteTitle, setLongestIncompleteTitle] = useState<string | null>(null);
  const [longestIncompleteDays, setLongestIncompleteDays] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [todos, habits, completedLogs] = await Promise.all([
        collections.todos.query(Q.where('parent_todo_id', '')).fetch(),
        collections.habits.query().fetch(),
        collections.habitLogs.query(Q.where('is_complete', true)).fetch(),
      ]);

      const completed = todos.filter((t) => t.isCompleted);
      const incomplete = todos.filter((t) => !t.isCompleted);

      setQuestsCompleted(completed.length);
      setTotalQuests(todos.length);
      setIncompleteQuests(incomplete.length);
      setHabitCompletions(completedLogs.length);
      setLongestStreak(habits.reduce((m, h) => Math.max(m, h.longestStreak), 0));
      setLongestOngoingStreak(habits.reduce((m, h) => Math.max(m, h.currentStreak), 0));

      // Average quest completion time: creation → last update (when completed).
      if (completed.length > 0) {
        const totalMs = completed.reduce(
          (sum, t) => sum + Math.max(0, t.updatedAt.getTime() - t.createdAt.getTime()),
          0,
        );
        setAvgQuestCompletionMs(totalMs / completed.length);
      } else {
        setAvgQuestCompletionMs(null);
      }

      // Longest incomplete quest: the open quest created the earliest.
      if (incomplete.length > 0) {
        const oldest = [...incomplete].sort(
          (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
        )[0];
        setLongestIncompleteTitle(oldest.title);
        setLongestIncompleteDays(Math.floor((Date.now() - oldest.createdAt.getTime()) / DAY_MS));
      } else {
        setLongestIncompleteTitle(null);
        setLongestIncompleteDays(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    questsCompleted, totalQuests, incompleteQuests,
    habitCompletions, longestStreak, longestOngoingStreak,
    avgQuestCompletionMs, longestIncompleteTitle, longestIncompleteDays,
    loading, refresh,
  };
}

/** Formats a duration in ms as "12 min", "3.4 h" or "2.1 d". */
export function formatStatDuration(ms: number | null): string {
  if (ms === null) return '—';
  const mins = ms / 60000;
  if (mins < 60) return `${Math.max(1, Math.round(mins))} min`;
  const hours = mins / 60;
  if (hours < 24) return `${hours.toFixed(1)} h`;
  return `${(hours / 24).toFixed(1)} d`;
}
