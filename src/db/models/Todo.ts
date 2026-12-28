import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation, children } from '@nozbe/watermelondb/decorators';
import type { Query } from '@nozbe/watermelondb';
import type TodoList from './TodoList';

export type TodoPriority = 'none' | 'low' | 'medium' | 'high';

/** XP rewards indexed by priority level. */
export const XP_BY_PRIORITY: Record<TodoPriority, number> = {
  none:   10,
  low:    15,
  medium: 25,
  high:   40,
};

/**
 * A task becomes "stale" when it has no due date AND has not been
 * interacted with for this many milliseconds (default: 14 days).
 */
export const STALE_THRESHOLD_MS = 14 * 24 * 60 * 60 * 1000;

export default class Todo extends Model {
  static table = 'todos';

  static associations = {
    todo_lists: { type: 'belongs_to' as const, key: 'list_id' },
    // Self-referential: a todo can be a subtask of another todo
    todos: { type: 'belongs_to' as const, key: 'parent_todo_id' },
  };

  @field('list_id')             listId!: string;
  /** Empty string means this is a top-level task (not a subtask). */
  @field('parent_todo_id')      parentTodoId!: string;
  @field('title')               title!: string;
  @field('icon')                icon!: string;
  @field('notes')               notes!: string;
  @field('is_completed')        isCompleted!: boolean;
  @field('priority')            priority!: TodoPriority;
  @date('due_date')             dueDate!: Date | null;
  @date('reminder_at')          reminderAt!: Date | null;
  /** iCal RRULE string. Empty string means non-recurring. */
  @field('recurrence_rule')     recurrenceRule!: string;
  @field('xp_reward')           xpReward!: number;
  @date('last_interacted_at')   lastInteractedAt!: Date;
  @field('is_stale_dismissed')  isStaleDismissed!: boolean;
  @field('sort_order')          sortOrder!: number;

  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at')           updatedAt!: Date;

  @relation('todo_lists', 'list_id') list!: TodoList;

  get isSubtask(): boolean {
    return this.parentTodoId.length > 0;
  }

  get isRecurring(): boolean {
    return this.recurrenceRule.length > 0;
  }

  get isOverdue(): boolean {
    if (!this.dueDate || this.isCompleted) return false;
    return this.dueDate < new Date();
  }

  /**
   * Returns true if this task should be flagged as a "Stale Quest":
   *  - Not completed
   *  - No due date scheduled
   *  - Not interacted with for STALE_THRESHOLD_MS
   *  - User hasn't already dismissed the stale prompt
   */
  get isStale(): boolean {
    if (this.isCompleted || this.isStaleDismissed || this.dueDate) return false;
    const msSinceInteraction = Date.now() - this.lastInteractedAt.getTime();
    return msSinceInteraction > STALE_THRESHOLD_MS;
  }
}
