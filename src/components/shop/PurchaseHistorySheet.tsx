import React from 'react';
import {
  View, Text, FlatList, Modal, Pressable,
  TouchableOpacity, StyleSheet, Platform,
} from 'react-native';
import Animated, { SlideInDown, SlideOutDown, FadeIn } from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon, GlassPanel, GoldDivider } from '../ui';
import { FONTS, FONT_SIZE, SPACING, RADIUS } from '../../constants/theme';
import type ShopPurchase from '../../db/models/ShopPurchase';
import type ShopItem from '../../db/models/ShopItem';

// ─── Props ────────────────────────────────────────────────────────────────────
interface PurchaseHistorySheetProps {
  visible:    boolean;
  purchases:  ShopPurchase[];
  itemsById:  Record<string, ShopItem>;
  totalSpent: number;
  onClose:    () => void;
}

// ─── Purchase row ─────────────────────────────────────────────────────────────
function PurchaseRow({
  purchase,
  item,
}: {
  purchase: ShopPurchase;
  item?:    ShopItem;
}) {
  const t = useTheme();

  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      style={[styles.row, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: `${t.interactive}18` }]}>
        <AppIcon name={item?.icon ?? 'cool:gift'} size={20} color={t.interactive} />
      </View>
      <View style={styles.rowInfo}>
        <Text style={[styles.rowName, { color: t.textPrimary }]} numberOfLines={1}>
          {item?.name ?? 'Deleted reward'}
        </Text>
        <Text style={[styles.rowTime, { color: t.textMuted }]}>
          {formatTime(purchase.purchasedAt)}
        </Text>
      </View>
      <View style={[styles.rowCost, { backgroundColor: `${t.accentRed}15`, borderColor: t.accentRed }]}>
        <Text style={{ fontSize: 10, color: t.accentRed }}>◆</Text>
        <Text style={[styles.rowCostText, { color: t.accentRed }]}>
          -{purchase.coinsSpent.toLocaleString()}
        </Text>
      </View>
    </Animated.View>
  );
}

// ─── PurchaseHistorySheet ─────────────────────────────────────────────────────
export function PurchaseHistorySheet({
  visible, purchases, itemsById, totalSpent, onClose,
}: PurchaseHistorySheetProps) {
  const t = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.scrim, { backgroundColor: 'rgba(10,10,25,0.75)' }]}
        onPress={onClose}
      >
        <Animated.View
          entering={SlideInDown.springify().damping(22)}
          exiting={SlideOutDown.duration(200)}
          style={styles.sheetWrap}
        >
          <Pressable>
            <GlassPanel padding={false} radius={24}>
              <View style={styles.handle}>
                <View style={[styles.handleBar, { backgroundColor: t.bgPanelBorder }]} />
              </View>

              {/* Header */}
              <View style={[styles.header, { borderBottomColor: t.bgPanelBorder }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, { color: t.textPrimary }]}>Purchase History</Text>
                  <Text style={[styles.sub, { color: t.textMuted }]}>
                    {purchases.length} redemption{purchases.length !== 1 ? 's' : ''}
                  </Text>
                </View>
                {/* Total spent stat */}
                <View style={[styles.totalChip, { backgroundColor: `${t.accentRed}15`, borderColor: t.accentRed }]}>
                  <Text style={{ fontSize: 11, color: t.accentRed }}>◆</Text>
                  <Text style={[styles.totalText, { color: t.accentRed }]}>
                    {totalSpent.toLocaleString()} spent
                  </Text>
                </View>
              </View>

              <GoldDivider margin={0} />

              {/* List */}
              <FlatList
                data={purchases}
                keyExtractor={(p) => p.id}
                renderItem={({ item: purchase }) => (
                  <PurchaseRow
                    purchase={purchase}
                    item={itemsById[purchase.shopItemId]}
                  />
                )}
                contentContainerStyle={styles.listContent}
                style={{ maxHeight: 400 }}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                  <View style={styles.empty}>
                    <AppIcon name="cool:shopping-cart" size={28} color={t.accentGold} />
                    <Text style={[styles.emptyText, { color: t.textMuted }]}>
                      No purchases yet.{'\n'}Earn coins and treat yourself!
                    </Text>
                  </View>
                }
                ItemSeparatorComponent={() => <View style={{ height: SPACING[2] }} />}
              />

              <View style={styles.footer}>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeBtn, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}
                >
                  <Text style={[styles.closeBtnText, { color: t.textSecondary }]}>Close</Text>
                </TouchableOpacity>
              </View>
            </GlassPanel>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatTime(date: Date): string {
  const diff = Date.now() - date.getTime();
  const min  = Math.floor(diff / 60_000);
  const hr   = Math.floor(diff / 3_600_000);
  const day  = Math.floor(diff / 86_400_000);

  if (min < 1)   return 'Just now';
  if (min < 60)  return `${min}m ago`;
  if (hr  < 24)  return `${hr}h ago`;
  if (day < 7)   return `${day}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  scrim:     { flex: 1, justifyContent: 'flex-end' },
  sheetWrap: {
    margin:       SPACING[3],
    marginBottom: Platform.OS === 'ios' ? SPACING[6] : SPACING[4],
    maxHeight:    '88%',
  },
  handle:    { alignItems: 'center', paddingTop: SPACING[2] },
  handleBar: { width: 40, height: 4, borderRadius: RADIUS.full },
  header: {
    flexDirection: 'row', alignItems: 'center',
    padding: SPACING[4], borderBottomWidth: 1, gap: SPACING[3],
  },
  title:  { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.lg },
  sub:    { fontFamily: FONTS.body,         fontSize: FONT_SIZE.xs, marginTop: 2 },
  totalChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    borderWidth: 1, borderRadius: RADIUS.full,
    paddingHorizontal: SPACING[3], paddingVertical: SPACING[1],
  },
  totalText: { fontFamily: FONTS.monoBold, fontSize: FONT_SIZE.sm },
  listContent: { padding: SPACING[4] },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING[3],
    borderWidth: 1, borderRadius: RADIUS.lg, padding: SPACING[3],
  },
  rowIcon: { width: 40, height: 40, borderRadius: RADIUS.lg, alignItems: 'center', justifyContent: 'center' },
  rowInfo: { flex: 1, gap: 2 },
  rowName: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm },
  rowTime: { fontFamily: FONTS.body,         fontSize: FONT_SIZE.xs },
  rowCost: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    borderWidth: 1, borderRadius: RADIUS.full,
    paddingHorizontal: SPACING[2], paddingVertical: 2,
  },
  rowCostText: { fontFamily: FONTS.monoBold, fontSize: FONT_SIZE.xs },
  empty: { alignItems: 'center', paddingVertical: SPACING[8], gap: SPACING[3] },
  emptyText: { fontFamily: FONTS.body, fontSize: FONT_SIZE.base, textAlign: 'center', lineHeight: 24 },
  footer: { padding: SPACING[4] },
  closeBtn: {
    borderWidth: 1, borderRadius: RADIUS.xl,
    paddingVertical: SPACING[3], alignItems: 'center',
  },
  closeBtnText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
});

export default PurchaseHistorySheet;
