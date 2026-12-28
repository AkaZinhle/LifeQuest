import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation } from '@nozbe/watermelondb/decorators';
import type Habit from './Habit';

export default class HabitLog extends Model {
  static table = 'habit_logs';

  static associations = {
    habits: { type: 'belongs_to' as const, key: 'habit_id' },
  };

  @field('habit_id')    habitId!: string;
  /** Stored as YYYY-MM-DD for easy date-range querying and streak calculation. */
  @field('log_date')    logDate!: string;
  /**
   * value:
   *  - boolean habit → 1 (complete) or 0 (not yet reached target)
   *  - numeric habit → number of reps/units logged today
   *  - timer habit   → total elapsed seconds logged today
   */
  @field('value')       value!: number;
  /** true when value >= habit.target_value */
  @field('is_complete') isComplete!: boolean;
  /** Optional short note for this day. One note per day; '' = none. */
  @field('note')        note!: string;

  @readonly @date('created_at') createdAt!: Date;

  @relation('habits', 'habit_id') habit!: Habit;

  /** Completion percentage as 0–1, clamped to 1. Use for progress bar rendering. */
  completionRatio(targetValue: number): number {
    if (targetValue <= 0) return this.isComplete ? 1 : 0;
    return Math.min(this.value / targetValue, 1);
  }
}
