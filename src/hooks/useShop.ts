import { useState, useEffect, useCallback } from 'react';
import { Q } from '@nozbe/watermelondb';
import { database, collections } from '../db';
import { useUserStore } from '../store/useUserStore';
import type ShopItem from '../db/models/ShopItem';
import type ShopPurchase from '../db/models/ShopPurchase';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface CreateItemParams {
  name:         string;
  description?: string;
  icon?:        string;
  coinCost:     number;
}

export interface PurchaseResult {
  success:      boolean;
  errorMessage?: string;
  coinsSpent:   number;
  coinsRemaining: number;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
interface UseShopReturn {
  items:            ShopItem[];
  purchases:        ShopPurchase[];
  loading:          boolean;
  purchasesLoading: boolean;

  maxSlots:         number;
  availableSlots:   number;
  nextSlotAtLevel:  number;
  canAddReward:     boolean;

  createItem:   (params: CreateItemParams) => Promise<ShopItem>;
  updateItem:   (id: string, params: Partial<CreateItemParams>) => Promise<void>;
  archiveItem:  (id: string) => Promise<void>;
  deleteItem:   (id: string) => Promise<void>;
  /** Writes the given id order into shop_items.sort_order. */
  reorderItems: (orderedIds: string[]) => Promise<void>;
  purchaseItem: (item: ShopItem) => Promise<PurchaseResult>;

  // Derived
  totalSpent:   number;   // Lifetime coins spent in the shop
  recentPurchases: ShopPurchase[];  // Last 10
}

export function useShop(): UseShopReturn {
  const [items,     setItems]     = useState<ShopItem[]>([]);
  const [purchases, setPurchases] = useState<ShopPurchase[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [purchasesLoading, setPurchasesLoading] = useState(true);

  const coins      = useUserStore((s) => s.coins);
  const userLevel  = useUserStore((s) => s.level);
  const spendCoins = useUserStore((s) => s.spendCoins);

  // ── Slot limits: starts with 3 slots, unlocks +1 slot every 10 levels ──────
  const maxSlots        = 3 + Math.floor(userLevel / 10);
  const availableSlots  = Math.max(0, maxSlots - items.length);
  const nextSlotAtLevel = (Math.floor(userLevel / 10) + 1) * 10;
  const canAddReward    = items.length < maxSlots;

  // ── Reactive queries ───────────────────────────────────────────────────────
  useEffect(() => {
    const sub = collections.shopItems
      .query(Q.where('is_archived', false), Q.sortBy('created_at', Q.asc))
      .observe()
      .subscribe((results) => {
        // Manual order (sort_order asc), oldest first on ties.
        const sorted = [...results].sort((a, b) =>
          ((a.sortOrder ?? 0) - (b.sortOrder ?? 0)) || (a.createdAt.getTime() - b.createdAt.getTime())
        );
        setItems(sorted);
        setLoading(false);
      });
    return () => sub.unsubscribe();
  }, []);

  useEffect(() => {
    const sub = collections.shopPurchases
      .query(Q.sortBy('purchased_at', Q.desc))
      .observe()
      .subscribe((results) => {
        setPurchases(results);
        setPurchasesLoading(false);
      });
    return () => sub.unsubscribe();
  }, []);

  // ── Item CRUD ──────────────────────────────────────────────────────────────
  const createItem = useCallback(async (params: CreateItemParams): Promise<ShopItem> => {
    return database.write(async () => {
      // New rewards go to the bottom of the manual order.
      const siblings = await collections.shopItems
        .query(Q.where('is_archived', false))
        .fetch();
      const maxOrder = siblings.reduce((m, s) => Math.max(m, s.sortOrder ?? 0), 0);
      return collections.shopItems.create((item) => {
        item.name        = params.name;
        item.description = params.description ?? '';
        item.icon        = params.icon ?? 'cool:gift';
        item.coinCost    = params.coinCost;
        item.isArchived  = false;
        item.sortOrder   = maxOrder + 1;
      });
    });
  }, []);

  const updateItem = useCallback(async (id: string, params: Partial<CreateItemParams>) => {
    await database.write(async () => {
      const item = await collections.shopItems.find(id);
      await item.update((i) => {
        if (params.name        !== undefined) i.name        = params.name;
        if (params.description !== undefined) i.description = params.description;
        if (params.icon        !== undefined) i.icon        = params.icon;
        if (params.coinCost    !== undefined) i.coinCost    = params.coinCost;
      });
    });
  }, []);

  const archiveItem = useCallback(async (id: string) => {
    await database.write(async () => {
      const item = await collections.shopItems.find(id);
      await item.update((i) => { i.isArchived = true; });
    });
  }, []);

  const deleteItem = useCallback(async (id: string) => {
    await database.write(async () => {
      const item = await collections.shopItems.find(id);
      await item.destroyPermanently();
    });
  }, []);

  const reorderItems = useCallback(async (orderedIds: string[]) => {
    await database.write(async () => {
      const rows = await collections.shopItems.query(Q.where('id', Q.oneOf(orderedIds))).fetch();
      const byId = new Map(rows.map((r) => [r.id, r]));
      for (let i = 0; i < orderedIds.length; i++) {
        const item = byId.get(orderedIds[i]);
        if (item && item.sortOrder !== i) {
          await item.update((it) => { it.sortOrder = i; });
        }
      }
    });
  }, []);

  // ── Purchase ───────────────────────────────────────────────────────────────
  /**
   * purchaseItem
   *
   * 1. Validates the user has enough coins.
   * 2. Calls spendCoins() which writes to DB + updates store atomically.
   * 3. Records a ShopPurchase row (snapshot of cost at time of purchase).
   */
  const purchaseItem = useCallback(async (item: ShopItem): Promise<PurchaseResult> => {
    if (coins < item.coinCost) {
      return {
        success:      false,
        errorMessage: `You need ${item.coinCost - coins} more coins`,
        coinsSpent:   0,
        coinsRemaining: coins,
      };
    }

    const success = await spendCoins(item.coinCost, `Redeemed: ${item.name}`);

    if (!success) {
      return {
        success:      false,
        errorMessage: 'Transaction failed — please try again',
        coinsSpent:   0,
        coinsRemaining: coins,
      };
    }

    // Record the purchase in the ledger
    await database.write(async () => {
      await collections.shopPurchases.create((p) => {
        p.shopItemId  = item.id;
        p.coinsSpent  = item.coinCost;
        p.purchasedAt = new Date();
      });
    });

    return {
      success:        true,
      coinsSpent:     item.coinCost,
      coinsRemaining: coins - item.coinCost,
    };
  }, [coins, spendCoins]);

  // ── Derived ────────────────────────────────────────────────────────────────
  const totalSpent = purchases.reduce((sum, p) => sum + p.coinsSpent, 0);
  const recentPurchases = purchases.slice(0, 10);

  return {
    items, purchases, loading, purchasesLoading,
    maxSlots, availableSlots, nextSlotAtLevel, canAddReward,
    createItem, updateItem, archiveItem, deleteItem, reorderItems,
    purchaseItem,
    totalSpent, recentPurchases,
  };
}
