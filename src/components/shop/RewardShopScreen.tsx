import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Alert,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useUserStore } from '../../store/useUserStore';
import { useShop } from '../../hooks/useShop';
import { ShopItemCard }        from './ShopItemCard';
import { ShopItemFormSheet }   from './ShopItemFormSheet';
import { PurchaseHistorySheet } from './PurchaseHistorySheet';
import { GlassPanel, GoldDivider, CoinBadge, DiamondIcon } from '../ui';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
  LETTER_SPACING,
} from '../../constants/theme';
import type ShopItem from '../../db/models/ShopItem';
import type { CreateItemParams } from '../../hooks/useShop';

// ─── Starter rewards ──────────────────────────────────────────────────────────
/**
 * Seeded on first shop open if the user has no items yet.
 * These are opinionated but universally relatable defaults.
 */
const STARTER_REWARDS: CreateItemParams[] = [
  { name: '1 Hour Gaming',     icon: '🎮', description: 'Guilt-free session',    coinCost: 150 },
  { name: 'Coffee Shop Visit', icon: '☕', description: 'Treat yourself',         coinCost: 100 },
  { name: 'Takeout Night',     icon: '🍕', description: 'Skip cooking tonight',   coinCost: 200 },
  { name: 'Long Bath / Spa',   icon: '🛁', description: 'Full relaxation mode',   coinCost: 120 },
  { name: 'Guilt-free Nap',    icon: '😴', description: 'Recharge completely',    coinCost: 80  },
  { name: 'Movie Night',       icon: '🎬', description: 'Pick whatever you want', coinCost: 130 },
];

// ─── Screen ───────────────────────────────────────────────────────────────────
export function RewardShopScreen() {
  const t      = useTheme();
  const coins  = useUserStore((s) => s.coins);

  const {
    items, purchases, loading,
    createItem, updateItem, archiveItem, deleteItem,
    purchaseItem, totalSpent, recentPurchases,
  } = useShop();

  const [formOpen,    setFormOpen]    = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ShopItem | null>(null);

  // ── Seed starter rewards on first visit ───────────────────────────────────
  const seedStarters = useCallback(async () => {
    if (items.length > 0 || loading) return;
    for (const reward of STARTER_REWARDS) {
      await createItem(reward);
    }
  }, [items.length, loading, createItem]);

  React.useEffect(() => {
    seedStarters();
  }, [loading]);

  // ── Purchase count per item ────────────────────────────────────────────────
  const purchaseCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of purchases) {
      map[p.shopItemId] = (map[p.shopItemId] ?? 0) + 1;
    }
    return map;
  }, [purchases]);

  // ── Items by ID map for history sheet ────────────────────────────────────
  const itemsById = useMemo(() => {
    const map: Record<string, ShopItem> = {};
    for (const item of items) map[item.id] = item;
    return map;
  }, [items]);

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleLongPress = useCallback((item: ShopItem) => {
    Alert.alert(item.name, '', [
      { text: 'Edit',    onPress: () => { setEditingItem(item); setFormOpen(true); } },
      { text: 'Archive', onPress: () => archiveItem(item.id) },
      { text: 'Delete',  style: 'destructive', onPress: () => deleteItem(item.id) },
      { text: 'Cancel',  style: 'cancel' },
    ]);
  }, [archiveItem, deleteItem]);

  const handleSave = useCallback(async (params: CreateItemParams) => {
    if (editingItem) {
      await updateItem(editingItem.id, params);
    } else {
      await createItem(params);
    }
    setEditingItem(null);
  }, [editingItem, updateItem, createItem]);

  const handlePurchase = useCallback(async (item: ShopItem) => {
    return purchaseItem(item);
  }, [purchaseItem]);

  // ── Sorted items: affordable first, then by coin cost ────────────────────
  const sortedItems = useMemo(() =>
    [...items].sort((a, b) => {
      const aAfford = coins >= a.coinCost ? 0 : 1;
      const bAfford = coins >= b.coinCost ? 0 : 1;
      if (aAfford !== bAfford) return aAfford - bAfford;
      return a.coinCost - b.coinCost;
    }),
    [items, coins]
  );

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <GlassPanel noBlur style={styles.header} padding={SPACING[4]}>
        <View style={styles.headerTop}>
          {/* Title + diamond */}
          <DiamondIcon size="md" color={t.accentGold}>
            <Text style={{ fontSize: 14 }}>🛒</Text>
          </DiamondIcon>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: t.accentGold }]}>
              REWARD SHOP
            </Text>
            <Text style={[styles.headerSub, { color: t.textMuted }]}>
              Spend your hard-earned coins on real-life rewards
            </Text>
          </View>
          {/* History button */}
          <TouchableOpacity
            onPress={() => setHistoryOpen(true)}
            style={[styles.historyBtn, { borderColor: t.bgPanelBorder }]}
          >
            <Text style={{ fontSize: 14 }}>📜</Text>
          </TouchableOpacity>
        </View>

        <GoldDivider margin={SPACING[3]} />

        {/* Balance row */}
        <View style={styles.balanceRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.balanceLabel, { color: t.textMuted }]}>YOUR BALANCE</Text>
            <View style={styles.balanceValueRow}>
              <Text style={{ color: t.accentGold, fontSize: 20 }}>◆</Text>
              <Text style={[styles.balanceValue, { color: t.accentGold }]}>
                {coins.toLocaleString()}
              </Text>
              <Text style={[styles.balanceSuffix, { color: t.textMuted }]}>coins</Text>
            </View>
          </View>

          {/* Affordable count */}
          <View style={[styles.affordableChip, { backgroundColor: `${t.accentGreen}18`, borderColor: t.accentGreen }]}>
            <Text style={[styles.affordableNum, { color: t.accentGreen }]}>
              {items.filter((i) => coins >= i.coinCost).length}
            </Text>
            <Text style={[styles.affordableLabel, { color: t.accentGreen }]}>
              available
            </Text>
          </View>
        </View>
      </GlassPanel>

      {/* ── Reward list ─────────────────────────────────────────────────── */}
      <FlatList
        data={sortedItems}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ShopItemCard
            item={item}
            onPurchase={handlePurchase}
            onLongPress={handleLongPress}
            purchaseCount={purchaseCountMap[item.id] ?? 0}
          />
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          !loading ? (
            <Animated.View entering={FadeIn} style={styles.emptyState}>
              <DiamondIcon size="xl" color={t.bgCard}>
                <Text style={{ fontSize: 26 }}>🎁</Text>
              </DiamondIcon>
              <Text style={[styles.emptyTitle, { color: t.textSecondary }]}>
                No rewards yet
              </Text>
              <Text style={[styles.emptySubtitle, { color: t.textMuted }]}>
                Add your own real-life rewards{'\n'}and spend your Quest Coins on them.
              </Text>
            </Animated.View>
          ) : null
        }
      />

      {/* ── FAB ─────────────────────────────────────────────────────────── */}
      <TouchableOpacity
        onPress={() => { setEditingItem(null); setFormOpen(true); }}
        style={[styles.fab, { backgroundColor: t.accentGold }]}
        activeOpacity={0.85}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      {/* ── Modals ──────────────────────────────────────────────────────── */}
      <ShopItemFormSheet
        visible={formOpen}
        item={editingItem}
        onSave={handleSave}
        onDelete={deleteItem}
        onClose={() => { setFormOpen(false); setEditingItem(null); }}
      />

      <PurchaseHistorySheet
        visible={historyOpen}
        purchases={purchases}
        itemsById={itemsById}
        totalSpent={totalSpent}
        onClose={() => setHistoryOpen(false)}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:    { flex: 1 },
  header:  { borderRadius: 0, borderWidth: 0, borderBottomWidth: 1 },
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: SPACING[3] },
  headerTitle: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.base, letterSpacing: LETTER_SPACING.widest },
  headerSub:   { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs, marginTop: 2 },
  historyBtn:  { width: 36, height: 36, borderRadius: RADIUS.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },

  balanceRow: { flexDirection: 'row', alignItems: 'center' },
  balanceLabel: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs, letterSpacing: 1.5, textTransform: 'uppercase' },
  balanceValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: SPACING[1], marginTop: 2 },
  balanceValue: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE['3xl'] },
  balanceSuffix: { fontFamily: FONTS.body, fontSize: FONT_SIZE.base },
  affordableChip: {
    borderWidth: 1, borderRadius: RADIUS.xl,
    paddingHorizontal: SPACING[4], paddingVertical: SPACING[2],
    alignItems: 'center',
  },
  affordableNum:   { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE['2xl'] },
  affordableLabel: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs, marginTop: 1 },

  listContent: { padding: SPACING[4], paddingBottom: SPACING[20] },

  emptyState: { alignItems: 'center', paddingTop: SPACING[12], gap: SPACING[4] },
  emptyTitle: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.xl, letterSpacing: 1 },
  emptySubtitle: { fontFamily: FONTS.body, fontSize: FONT_SIZE.base, textAlign: 'center', lineHeight: 24 },

  fab: {
    position: 'absolute', right: SPACING[5], bottom: SPACING[6],
    width: 56, height: 56, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center',
    ...SHADOW.gold,
  },
  fabText: { fontSize: 28, color: '#1A1628', fontFamily: FONTS.bodyBold, lineHeight: 32 },
});

export default RewardShopScreen;
