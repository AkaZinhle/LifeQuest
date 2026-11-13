import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation } from '@nozbe/watermelondb/decorators';
import type ShopItem from './ShopItem';

export default class ShopPurchase extends Model {
  static table = 'shop_purchases';

  static associations = {
    shop_items: { type: 'belongs_to' as const, key: 'shop_item_id' },
  };

  @field('shop_item_id')  shopItemId!: string;
  /** Snapshot of coin_cost at time of purchase — item price may change later. */
  @field('coins_spent')   coinsSpent!: number;
  @date('purchased_at')   purchasedAt!: Date;

  @readonly @date('created_at') createdAt!: Date;

  @relation('shop_items', 'shop_item_id') shopItem!: ShopItem;
}
