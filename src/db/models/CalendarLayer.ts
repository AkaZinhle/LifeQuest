import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, children, relation } from '@nozbe/watermelondb/decorators';
import type { Query } from '@nozbe/watermelondb';
import type CalendarEvent from './CalendarEvent';

export type CalendarSource = 'local' | 'google' | 'apple';

export class CalendarLayer extends Model {
  static table = 'calendar_layers';

  static associations = {
    calendar_events: { type: 'has_many' as const, foreignKey: 'layer_id' },
  };

  @field('name')                   name!: string;
  @field('color_hex')              colorHex!: string;
  @field('is_visible')             isVisible!: boolean;
  /** System calendar ID from expo-calendar. Empty string for LifeQuest-only layers. */
  @field('external_calendar_id')   externalCalendarId!: string;
  @field('source')                 source!: CalendarSource;

  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at')           updatedAt!: Date;

  @children('calendar_events') events!: Query<CalendarEvent>;

  get isExternal(): boolean {
    return this.source !== 'local';
  }
}

export default CalendarLayer;
