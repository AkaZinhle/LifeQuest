import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, children } from '@nozbe/watermelondb/decorators';
import type { Query } from '@nozbe/watermelondb';
import type DiaryEntry from './DiaryEntry';

export default class DiaryFolder extends Model {
  static table = 'diary_folders';

  static associations = {
    diary_entries: { type: 'has_many' as const, foreignKey: 'folder_id' },
  };

  @field('name')              name!: string;
  @field('icon')              icon!: string;
  @field('color_hex')         colorHex!: string;
  /**
   * Exactly ONE folder per user should have this set to true.
   * This folder is pinned at the top of the diary screen and
   * uses the calendar-grid navigation UI.
   * Enforced in application logic (not DB constraint).
   */
  @field('is_daily_journal')  isDailyJournal!: boolean;
  @field('sort_order')        sortOrder!: number;

  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at')           updatedAt!: Date;

  @children('diary_entries') entries!: Query<DiaryEntry>;
}
