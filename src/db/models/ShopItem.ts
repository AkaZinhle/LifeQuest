import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, children, relation } from '@nozbe/watermelondb/decorators';
import type { Query } from '@nozbe/watermelondb';
import type ShopPurchase from './ShopPurchase';

export class ShopItem extends Model {
  static table = 'shop_items';

  static associations = {
    shop_purchases: { type: 'has_many' as const, foreignKey: 'shop_item_id' },
  };

  @field('name')         name!: string;
  @field('description')  description!: string;
  @field('icon')         icon!: string;
  @field('coin_cost')    coinCost!: number;
  @field('is_archived')  isArchived!: boolean;
  /** Manual display order in the store (ascending). */
  @field('sort_order')   sortOrder!: number;

  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at')           updatedAt!: Date;

  @children('shop_purchases') purchases!: Query<ShopPurchase>;
}

export default ShopItem;
