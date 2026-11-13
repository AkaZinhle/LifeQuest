import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation } from '@nozbe/watermelondb/decorators';
import type CalendarLayer from './CalendarLayer';

export default class CalendarEvent extends Model {
  static table = 'calendar_events';

  static associations = {
    calendar_layers: { type: 'belongs_to' as const, key: 'layer_id' },
  };

  @field('layer_id')           layerId!: string;
  /** System event ID from expo-calendar. Empty string for LifeQuest-only events. */
  @field('external_event_id')  externalEventId!: string;
  @field('title')              title!: string;
  @field('notes')              notes!: string;
  @date('start_at')            startAt!: Date;
  @date('end_at')              endAt!: Date;
  @field('is_all_day')         isAllDay!: boolean;
  @field('recurrence_rule')    recurrenceRule!: string;

  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at')           updatedAt!: Date;

  @relation('calendar_layers', 'layer_id') layer!: CalendarLayer;

  get isExternal(): boolean {
    return this.externalEventId.length > 0;
  }

  get isRecurring(): boolean {
    return this.recurrenceRule.length > 0;
  }

  get durationMinutes(): number {
    return (this.endAt.getTime() - this.startAt.getTime()) / 60_000;
  }
}
