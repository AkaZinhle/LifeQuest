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
import { AppIcon, GlassPanel, GoldDivider, CoinBadge, DiamondIcon } from '../ui';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
  LETTER_SPACING,
} from '../../constants/theme';
import type ShopItem from '../../db/models/ShopItem';
import type { CreateItemParams } from '../../hooks/useShop';

// ─── Starter rewards ──────────────────────────────────────────────────────────
/**
 * Seeded on first shop open if the user has no items yet (2 starters, leaves 3rd slot free).
 */
const STARTER_REWARDS: CreateItemParams[] = [
  { name: '1 Hour Gaming',     icon: 'cool:gamepad', description: 'Guilt-free session',    coinCost: 150 },
  { name: 'Coffee Shop Visit', icon: 'cool:coffee', description: 'Treat yourself',         coinCost: 100 },
];

interface RewardShopScreenProps {
  /** When set, a back arrow is shown in the header. */
  onBack?: () => void;
}

// ─── Screen ───────────────────────────────────────────────────────────────────
export function RewardShopScreen({ onBack }: RewardShopScreenProps) {
  const t          = useTheme();
  const coins      = useUserStore((s) => s.coins);
  const userLevel  = useUserStore((s) => s.level);

  const {
    items, purchases, loading,
    maxSlots, availableSlots, nextSlotAtLevel, canAddReward,
    createItem, updateItem, archiveItem, deleteItem, reorderItems,
    purchaseItem, totalSpent, recentPurchases,
  } = useShop();

  const [formOpen,    setFormOpen]    = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ShopItem | null>(null);
  const [manageMode,  setManageMode]  = useState(false);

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
  const handleEdit = useCallback((item: ShopItem) => {
    setEditingItem(item);
    setFormOpen(true);
  }, []);

  const handleDelete = useCallback(async (id: string) => {
    await deleteItem(id);
  }, [deleteItem]);

  const handleOpenAdd = useCallback(() => {
    if (!canAddReward) {
      Alert.alert(
        'Reward Slots Full',
        `You have used all ${maxSlots} reward slots.\n\nLevel up to Level ${nextSlotAtLevel} to unlock slot #${maxSlots + 1} (starts with 3, +1 slot every 10 levels), or swipe left on an existing reward to delete it.`,
        [{ text: 'OK' }]
      );
      return;
    }
    setEditingItem(null);
    setFormOpen(true);
  }, [canAddReward, maxSlots, nextSlotAtLevel]);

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

  // ── Items in the user's manual order ─────────────────────────────────────
  const orderedItems = useMemo(() =>
    [...items].sort((a, b) =>
      ((a.sortOrder ?? 0) - (b.sortOrder ?? 0)) || (a.createdAt.getTime() - b.createdAt.getTime())
    ),
    [items]
  );

  // Move one reward up or down and save the new order.
  const handleMove = useCallback(async (id: string, dir: -1 | 1) => {
    const ids = orderedItems.map((i) => i.id);
    const index = ids.indexOf(id);
    const target = index + dir;
    if (index < 0 || target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    await reorderItems(ids);
  }, [orderedItems, reorderItems]);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <GlassPanel noBlur style={styles.header} padding={SPACING[4]}>
        <View style={styles.headerTop}>
          {onBack && (
            <TouchableOpacity
              onPress={onBack}
              style={[styles.historyBtn, { borderColor: t.bgPanelBorder }]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <AppIcon name="cool:arrow-left" size={16} color={t.textPrimary} />
            </TouchableOpacity>
          )}
          {/* Title + diamond */}
          <DiamondIcon size="md" color={t.accentGold}>
            <AppIcon name="cool:shopping-cart" size={14} color="#1A1628" />
          </DiamondIcon>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: t.accentGold }]}>
              REWARD SHOP
            </Text>
            <Text style={[styles.headerSub, { color: t.textMuted }]}>
              Create & redeem your own custom real-life rewards
            </Text>
          </View>
          {/* Edit store toggle */}
          <TouchableOpacity
            onPress={() => setManageMode((v) => !v)}
            style={[
              styles.manageToggle,
              {
                borderColor:     t.accentGold,
                backgroundColor: manageMode ? t.accentGold : 'transparent',
              },
            ]}
            activeOpacity={0.8}
          >
            <AppIcon
              name={manageMode ? 'cool:check' : 'cool:pencil'}
              size={12}
<<<<<<< Updated upstream
              color={manageMode ? '#1A1628' : t.accentGold}
            />
            <Text style={[styles.manageToggleText, { color: manageMode ? '#1A1628' : t.accentGold }]}>
=======
              color={manageMode ? t.textOnAccent : t.accentGold}
            />
            <Text style={[styles.manageToggleText, { color: manageMode ? t.textOnAccent : t.accentGold }]}>
>>>>>>> Stashed changes
              {manageMode ? 'Done' : 'Edit Store'}
            </Text>
          </TouchableOpacity>
          {/* History button */}
          <TouchableOpacity
            onPress={() => setHistoryOpen(true)}
            style={[styles.historyBtn, { borderColor: t.bgPanelBorder }]}
          >
            <AppIcon name="cool:receipt" size={14} color={t.textSecondary} />
          </TouchableOpacity>
        </View>

        <GoldDivider margin={SPACING[3]} />

        {/* Balance & Slots row */}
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

          {/* Slots badge */}
          <View style={[styles.slotsChip, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}>
            <Text style={[styles.slotsNum, { color: canAddReward ? t.accentGold : t.textMuted }]}>
              {items.length} / {maxSlots}
            </Text>
            <Text style={[styles.slotsLabel, { color: t.textMuted }]}>
              slots used
            </Text>
          </View>
        </View>

        {/* Next slot progress hint */}
        <View style={[styles.slotInfoBar, { borderTopColor: t.bgPanelBorder }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING[2] }}>
            <AppIcon name="cool:sparkles" size={13} color={t.accentGold} />
            <Text style={[styles.slotInfoText, { color: t.textMuted }]}>
              Starts with 3 slots · Next slot unlocks at <Text style={{ color: t.accentGold, fontFamily: FONTS.bodySemiBold }}>Level {nextSlotAtLevel}</Text>
            </Text>
          </View>
        </View>
      </GlassPanel>

      {/* Manage mode hint */}
      {manageMode && (
        <View style={[styles.manageBanner, { backgroundColor: `${t.accentGold}18`, borderColor: t.accentGold }]}>
          <AppIcon name="cool:pencil" size={14} color={t.accentGold} />
          <Text style={[styles.manageBannerText, { color: t.accentGold }]}>
            Edit, delete or move rewards up and down
          </Text>
        </View>
      )}

      {/* ── Reward list ─────────────────────────────────────────────────── */}
      <FlatList
        data={orderedItems}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <ShopItemCard
            item={item}
            onPurchase={handlePurchase}
            onEdit={handleEdit}
            onDelete={handleDelete}
            purchaseCount={purchaseCountMap[item.id] ?? 0}
            manageMode={manageMode}
            canMoveUp={index > 0}
            canMoveDown={index < orderedItems.length - 1}
            onMoveUp={() => handleMove(item.id, -1)}
            onMoveDown={() => handleMove(item.id, 1)}
          />
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={
          <View style={styles.footerSection}>
            {/* Open slot card if available */}
            {canAddReward && (
              <TouchableOpacity
                onPress={handleOpenAdd}
                style={[styles.emptySlotCard, { borderColor: t.accentGold, backgroundColor: `${t.accentGold}08` }]}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 22 }}>＋</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.emptySlotTitle, { color: t.accentGold }]}>
                    Add Custom Reward
                  </Text>
                  <Text style={[styles.emptySlotSub, { color: t.textMuted }]}>
                    {availableSlots} open slot{availableSlots > 1 ? 's' : ''} available
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Next locked slot teaser */}
            <View style={[styles.lockedSlotCard, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}>
              <AppIcon name="cool:lock" size={18} color={t.textMuted} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.lockedSlotTitle, { color: t.textMuted }]}>
                  Slot #{maxSlots + 1} Unlocks at Level {nextSlotAtLevel}
                </Text>
                <Text style={[styles.lockedSlotSub, { color: t.textMuted }]}>
                  Keep completing quests & habits to level up! (Currently Lv.{userLevel})
                </Text>
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={
          !loading ? (
            <Animated.View entering={FadeIn} style={styles.emptyState}>
              <DiamondIcon size="xl" color={t.bgCard}>
                <AppIcon name="cool:gift" size={26} color={t.accentGold} />
              </DiamondIcon>
              <Text style={[styles.emptyTitle, { color: t.textSecondary }]}>
                No rewards yet
              </Text>
              <Text style={[styles.emptySubtitle, { color: t.textMuted }]}>
                Add your own real-life rewards{'\n'}and set your own coin prices.
              </Text>
            </Animated.View>
          ) : null
        }
      />

      {/* ── FAB ─────────────────────────────────────────────────────────── */}
      <TouchableOpacity
        onPress={handleOpenAdd}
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
<<<<<<< Updated upstream
  header:  { borderRadius: 0, borderWidth: 0, borderBottomWidth: 1 },
=======
  header:  {
    marginHorizontal: SPACING[4],
    marginTop:        SPACING[2],
    borderRadius:     q.chronicle ? 6 : 24,
  },
>>>>>>> Stashed changes
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: SPACING[3] },
  headerTitle: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.base, letterSpacing: LETTER_SPACING.widest },
  headerSub:   { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs, marginTop: 2 },
  historyBtn:  { width: 36, height: 36, borderRadius: RADIUS.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  manageToggle: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               4,
    height:            36,
    borderRadius:      RADIUS.lg,
    borderWidth:       1,
    paddingHorizontal: SPACING[2.5],
  },
  manageToggleText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
  manageBanner: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[2],
    marginHorizontal:  SPACING[4],
    marginTop:         SPACING[3],
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2],
    borderRadius:      RADIUS.lg,
    borderWidth:       1,
  },
  manageBannerText: {
    flex:       1,
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },

  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING[3] },
  balanceLabel: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs, letterSpacing: 1.5, textTransform: 'uppercase' },
  balanceValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: SPACING[1], marginTop: 2 },
  balanceValue: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE['2xl'] },
  balanceSuffix: { fontFamily: FONTS.body, fontSize: FONT_SIZE.sm },
  slotsChip: {
    borderWidth:       1,
    borderRadius:      RADIUS.xl,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1.5],
    alignItems:        'center',
    minWidth:          80,
  },
  slotsNum:   { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.lg },
  slotsLabel: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },

  slotInfoBar: {
    borderTopWidth: 1,
    paddingTop:     SPACING[2],
    marginTop:      SPACING[2],
  },
  slotInfoText: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    textAlign:  'center',
  },

  listContent: { padding: SPACING[4], paddingBottom: SPACING[20] },

  footerSection: {
    gap:       SPACING[2],
    marginTop: SPACING[1],
  },
  emptySlotCard: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[3],
    borderWidth:       1.5,
    borderStyle:       'dashed',
    borderRadius:      RADIUS.xl,
    paddingHorizontal: SPACING[4],
    paddingVertical:   SPACING[3],
  },
  emptySlotTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.base,
  },
  emptySlotSub: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    marginTop:  1,
  },
  lockedSlotCard: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[3],
    borderWidth:       1,
    borderRadius:      RADIUS.xl,
    paddingHorizontal: SPACING[4],
    paddingVertical:   SPACING[3],
    opacity:           0.6,
  },
  lockedSlotTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
  lockedSlotSub: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    marginTop:  1,
  },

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
