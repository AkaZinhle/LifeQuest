import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation } from '@nozbe/watermelondb/decorators';
import type Todo from './Todo';

/** Sentinel value for start_time indicating the event is in the unscheduled Inbox tray. */
export const INBOX_START_TIME = -1;

export default class DayPlanEvent extends Model {
  static table = 'day_plan_events';

  static associations = {
    todos: { type: 'belongs_to' as const, key: 'todo_id' },
  };

  /** Empty string means this is a standalone block (not sourced from a Todo). */
  @field('todo_id')           todoId!: string;
  @field('title')             title!: string;
  @field('icon')              icon!: string;
  @field('color_hex')         colorHex!: string;
  /** Stored as YYYY-MM-DD. */
  @field('event_date')        eventDate!: string;
  /**
   * Minutes from midnight (0–1439).
   * INBOX_START_TIME (-1) means unscheduled — appears in the Inbox tray.
   */
  @field('start_time')        startTime!: number;
  @field('duration_minutes')  durationMinutes!: number;
  @field('is_completed')      isCompleted!: boolean;

  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at')           updatedAt!: Date;

  @relation('todos', 'todo_id') sourceTodo!: Todo;

  get isInInbox(): boolean {
    return this.startTime === INBOX_START_TIME;
  }

  get isLinkedToTodo(): boolean {
    return this.todoId.length > 0;
  }

  /** Wall-clock label for display, e.g. "09:30" */
  get startTimeLabel(): string {
    if (this.isInInbox) return '';
    const h = Math.floor(this.startTime / 60);
    const m = this.startTime % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  get endTime(): number {
    return this.startTime + this.durationMinutes;
  }

  /**
   * Returns the real-time completion ratio (0–1) of this block.
   * Used to animate the background progress fill within the block.
   *
   * @param nowMinutes - Current time as minutes from midnight.
   */
  progressRatio(nowMinutes: number): number {
    if (this.isInInbox || this.isCompleted) return this.isCompleted ? 1 : 0;
    if (nowMinutes < this.startTime) return 0;
    if (nowMinutes >= this.endTime) return 1;
    return (nowMinutes - this.startTime) / this.durationMinutes;
  }
}
