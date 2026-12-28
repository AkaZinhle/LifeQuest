import { useState, useEffect, useCallback } from 'react';
import { Q } from '@nozbe/watermelondb';
import { database, collections } from '../db';
import { STALE_THRESHOLD_MS } from '../db/models/Todo';
import type Todo from '../db/models/Todo';

export interface StaleQuestAction {
  todoId:  string;
  action:  'delete' | 'archive' | 'dismiss' | 'keep';
}

interface UseStaleQuestsReturn {
  staleTodos:       Todo[];
  isLoading:        boolean;
  hasStaleTodos:    boolean;
  resolveStale:     (actions: StaleQuestAction[]) => Promise<void>;
  dismissSingle:    (todoId: string) => Promise<void>;
  refreshStale:     () => Promise<void>;
}

/**
 * useStaleQuests
 *
 * Queries for tasks that have been ignored past STALE_THRESHOLD_MS,
 * have no due date, are not completed, and haven't been dismissed.
 *
 * Exposes bulk-action resolution so the StaleQuestsModal can send
 * the user's per-item decisions in a single atomic DB write.
 */
export function useStaleQuests(): UseStaleQuestsReturn {
  const [staleTodos, setStaleTodos] = useState<Todo[]>([]);
  const [isLoading, setIsLoading]   = useState(true);

  const thresholdTimestamp = Date.now() - STALE_THRESHOLD_MS;

  const fetchStale = useCallback(async () => {
    setIsLoading(true);
    try {
      // WatermelonDB query: incomplete, not dismissed, no due date, old last_interacted_at
      const results = await collections.todos
        .query(
          Q.where('parent_todo_id',     ''),   // checklist items are not quests
          Q.where('is_completed',       false),
          Q.where('is_stale_dismissed', false),
          Q.where('due_date',           null),
          Q.where('last_interacted_at', Q.lt(thresholdTimestamp)),
        )
        .fetch();

      // Sort by last_interacted_at ascending (oldest stale first)
      const sorted = [...results].sort(
        (a, b) => a.lastInteractedAt.getTime() - b.lastInteractedAt.getTime()
      );
      setStaleTodos(sorted);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStale();
  }, [fetchStale]);

  /**
   * Process a batch of user decisions from the StaleQuestsModal.
   * All DB writes happen in a single transaction.
   */
  const resolveStale = useCallback(async (actions: StaleQuestAction[]) => {
    await database.write(async () => {
      for (const { todoId, action } of actions) {
        if (action === 'keep') continue;  // No-op; don't touch the row

        const todo = await collections.todos.find(todoId);

        if (action === 'delete') {
          // Also delete subtasks
          const subtasks = await collections.todos
            .query(Q.where('parent_todo_id', todoId))
            .fetch();
          for (const sub of subtasks) await sub.destroyPermanently();
          await todo.destroyPermanently();

        } else if (action === 'archive') {
          // Mark completed = true acts as soft archive
          // (A dedicated `is_archived` field on todos is a v2 addition)
          await todo.update((t) => {
            t.isCompleted      = true;
            t.lastInteractedAt = new Date();
          });

        } else if (action === 'dismiss') {
          await todo.update((t) => {
            t.isStaleDismissed  = true;
            t.lastInteractedAt  = new Date();
          });
        }
      }
    });

    // Refresh the stale list after resolution
    await fetchStale();
  }, [fetchStale]);

  const dismissSingle = useCallback(async (todoId: string) => {
    await database.write(async () => {
      const todo = await collections.todos.find(todoId);
      await todo.update((t) => {
        t.isStaleDismissed  = true;
        t.lastInteractedAt  = new Date();
      });
    });
    setStaleTodos((prev) => prev.filter((t) => t.id !== todoId));
  }, []);

  return {
    staleTodos,
    isLoading,
    hasStaleTodos:  staleTodos.length > 0,
    resolveStale,
    dismissSingle,
    refreshStale: fetchStale,
  };
}
