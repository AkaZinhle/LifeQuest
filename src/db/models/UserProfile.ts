import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export type SubscriptionTier = 'free' | 'premium';
export type LandingPage = 'dashboard' | 'todos' | 'habits' | 'dayplan' | 'calendar' | 'diary';

export default class UserProfile extends Model {
  static table = 'user_profile';

  @field('display_name')       displayName!: string;
  @field('xp_total')           xpTotal!: number;
  @field('xp_current_level')   xpCurrentLevel!: number;
  @field('level')              level!: number;
  @field('coins')              coins!: number;
  @field('subscription_tier')  subscriptionTier!: SubscriptionTier;
  @field('default_landing')    defaultLanding!: LandingPage;
  @field('theme_id')           themeId!: string;

  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at')           updatedAt!: Date;

  /** Returns true if this user has an active premium subscription. */
  get isPremium(): boolean {
    return this.subscriptionTier === 'premium';
  }
}
