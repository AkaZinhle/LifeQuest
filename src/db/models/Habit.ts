import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, children } from '@nozbe/watermelondb/decorators';
import type { Query } from '@nozbe/watermelondb';
import type HabitLog from './HabitLog';
import { isScheduledOn } from '../../utils/habitSchedule';

export type HabitType = 'boolean' | 'numeric' | 'timer';

export default class Habit extends Model {
  static table = 'habits';

  static associations = {
    habit_logs: { type: 'has_many' as const, foreignKey: 'habit_id' },
  };

  @field('name')             name!: string;
  @field('icon')             icon!: string;
  @field('color_hex')        colorHex!: string;
  @field('type')             type!: HabitType;
  /** target_value: 1 for boolean, N reps for numeric, N seconds for timer */
  @field('target_value')     targetValue!: number;
  /** Display unit, e.g. "reps", "glasses", "mins". Empty string = none. */
  @field('unit_label')       unitLabel!: string;
  /** iCal RRULE string, e.g. 'FREQ=DAILY' or 'FREQ=WEEKLY;BYDAY=MO,WE,FR' */
  @field('recurrence_rule')  recurrenceRule!: string;
  @field('xp_reward')        xpReward!: number;
  @field('sort_order')       sortOrder!: number;

  /**
   * Streak columns — denormalized for O(1) UI reads.
   * These are updated atomically alongside every HabitLog write
   * via the `recalculateStreaks` model action below.
   */
  @field('current_streak')   currentStreak!: number;
  @field('longest_streak')   longestStreak!: number;

  @field('is_archived')      isArchived!: boolean;
  /** true = "Quit a Habit": a boolean habit with no schedule. Streak = days off. */
  @field('is_quit')          isQuit!: boolean;

  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at')           updatedAt!: Date;

  @children('habit_logs') logs!: Query<HabitLog>;

  /** Returns formatted target string, e.g. "30 reps" or "5 mins" */
  get targetLabel(): string {
    if (this.type === 'boolean') return 'Complete';
    const unit = this.unitLabel || (this.type === 'timer' ? 'sec' : 'times');
    return `${this.targetValue} ${unit}`;
  }

  /**
   * Recalculates `current_streak` and `longest_streak` from an ordered array
   * of log_date strings (YYYY-MM-DD, ascending), then persists both values.
   *
   * Call this inside a `database.write()` block after inserting/updating a HabitLog.
   *
   * Algorithm:
   *  - Walk backwards from today through completedDates.
   *  - Increment currentStreak for each consecutive completed day.
   *  - Break on first gap; longestStreak is the max streak ever seen.
   *
   * @param completedDates - Sorted ascending array of YYYY-MM-DD strings where is_complete=true.
   */
  async recalculateStreaks(completedDates: string[]): Promise<void> {
    if (completedDates.length === 0) {
      await this.update((habit) => {
        habit.currentStreak = 0;
      });
      return;
    }

    const dateSet = new Set(completedDates);
    const todayStr = toDateString(new Date());
    const strict   = !!this.isQuit;   // Quit habit: today must be a day off

    let current = 0;
    let longest = this.longestStreak;
    let cursor = new Date();

    // Walk backwards from today
    while (true) {
      const cursorStr = toDateString(cursor);
      if (dateSet.has(cursorStr)) {
        current++;
        if (current > longest) longest = current;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        // Allow today to be incomplete without breaking a build streak
        if (!strict && cursorStr === todayStr && current === 0) {
          cursor.setDate(cursor.getDate() - 1);
          continue;
        }
        // Bridge: a scheduled day with no log that sits between two completed
        // days does not break the streak. Unbridged missed days still break it.
        if (!strict) {
          const prev = new Date(cursor); prev.setDate(prev.getDate() - 1);
          const next = new Date(cursor); next.setDate(next.getDate() + 1);
          if (
            dateSet.has(toDateString(prev)) &&
            dateSet.has(toDateString(next)) &&
            isScheduledOn(cursorStr, this.recurrenceRule)
          ) {
            current++;
            if (current > longest) longest = current;
            cursor.setDate(cursor.getDate() - 1);
            continue;
          }
        }
        break;
      }
    }

    await this.update((habit) => {
      habit.currentStreak = current;
      habit.longestStreak = longest;
    });
  }
}

/** Formats a Date as YYYY-MM-DD in local time. */
function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
