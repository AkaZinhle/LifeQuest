import { Model } from '@nozbe/watermelondb';
import { field, readonly, date } from '@nozbe/watermelondb/decorators';

export type XpSourceType = 'todo' | 'habit' | 'dayplan' | 'shop_purchase' | 'manual';

/**
 * XpTransaction — append-only ledger.
 *
 * Never mutate or delete rows after creation.
 * The UserProfile.xp_total and .coins are the live balance;
 * this table is for history, analytics, and sync conflict resolution.
 */
export default class XpTransaction extends Model {
  static table = 'xp_transactions';

  @field('source_type')  sourceType!: XpSourceType;
  /** ID of the originating record (todo, habit, etc.). Empty string for manual entries. */
  @field('source_id')    sourceId!: string;
  /** Positive = earned, negative = penalty (future use). */
  @field('xp_amount')    xpAmount!: number;
  /** Quest Coins awarded alongside this XP event. */
  @field('coin_amount')  coinAmount!: number;
  /** Human-readable label, e.g. "Completed: Morning Run" */
  @field('description')  description!: string;

  @readonly @date('created_at') createdAt!: Date;
}
