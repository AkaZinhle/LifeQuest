import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, StyleSheet,
  TouchableOpacity,
} from 'react-native';
import Animated, { FadeIn, Layout } from 'react-native-reanimated';
import { Q } from '@nozbe/watermelondb';
import { collections } from '../../db';
import { useTheme } from '../../store/useThemeStore';
import { useUserStore } from '../../store/useUserStore';
import { AppIcon, GlassPanel, GoldDivider, XPBar, CoinBadge } from '../ui';
import { rankForLevel, xpForLevel } from '../../constants/xpTable';
import type XpTransaction from '../../db/models/XpTransaction';
import type { XpSourceType } from '../../db/models/XpTransaction';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, LETTER_SPACING,
} from '../../constants/theme';

// ─── Source type display config ───────────────────────────────────────────────
const SOURCE_CONFIG: Record<XpSourceType, { icon: string; color: string; label: string }> = {
  todo:          { icon: 'cool:sword', color: '#7C83FD', label: 'Quest'       },
  habit:         { icon: 'cool:flame', color: '#72D97A', label: 'Habit'       },
  dayplan:       { icon: 'cool:calendar', color: '#F4C542', label: 'Day Plan'    },
  shop_purchase: { icon: 'cool:shopping-cart', color: '#E05C6A', label: 'Shop'        },
  manual:        { icon: 'cool:star', color: '#9B79F0', label: 'Bonus'       },
};

// ─── Filter tabs ──────────────────────────────────────────────────────────────
type FilterTab = 'all' | XpSourceType;

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all',          label: 'All'      },
  { id: 'todo',         label: 'Quests'   },
  { id: 'habit',        label: 'Habits'   },
  { id: 'dayplan',      label: 'Day Plan' },
  { id: 'shop_purchase',label: 'Shop'     },
];

// ─── Transaction row ──────────────────────────────────────────────────────────
function TransactionRow({ tx }: { tx: XpTransaction }) {
  const t      = useTheme();
  const config = SOURCE_CONFIG[tx.sourceType] ?? SOURCE_CONFIG.manual;
  const isNeg  = tx.xpAmount < 0 || tx.coinAmount < 0;

  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      layout={Layout.springify()}
      style={[styles.txRow, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
    >
      {/* Source icon */}
      <View style={[styles.txIcon, { backgroundColor: `${config.color}22` }]}>
        <AppIcon name={config.icon} size={16} color={config.color} />
      </View>

      {/* Description */}
      <View style={styles.txInfo}>
        <Text style={[styles.txDesc, { color: t.textPrimary }]} numberOfLines={2}>
          {tx.description}
        </Text>
        <Text style={[styles.txTime, { color: t.textMuted }]}>
          {formatRelativeTime(tx.createdAt)}
        </Text>
      </View>

      {/* XP + Coins */}
      <View style={styles.txAmounts}>
        {tx.xpAmount !== 0 && (
          <Text style={[
            styles.txXP,
            { color: isNeg ? t.accentRed : t.accentGreen },
          ]}>
            {tx.xpAmount > 0 ? '+' : ''}{tx.xpAmount} XP
          </Text>
        )}
        {tx.coinAmount !== 0 && (
          <Text style={[
            styles.txCoin,
            { color: isNeg ? t.accentRed : t.accentGold },
          ]}>
            {tx.coinAmount > 0 ? '+' : ''}{tx.coinAmount} ◆
          </Text>
        )}
      </View>
    </Animated.View>
  );
}

// ─── XPHistoryScreen ──────────────────────────────────────────────────────────
export function XPHistoryScreen() {
  const t          = useTheme();
  const level      = useUserStore((s) => s.level);
  const xpTotal    = useUserStore((s) => s.xpTotal);
  const coins      = useUserStore((s) => s.coins);
  const rank       = rankForLevel(level);

  const [transactions, setTransactions] = useState<XpTransaction[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [page,         setPage]         = useState(0);

  const PAGE_SIZE = 30;

  const fetchTransactions = async (filter: FilterTab, pageNum: number) => {
    setLoading(true);
    const query = filter === 'all'
      ? collections.xpTransactions.query(
          Q.sortBy('created_at', Q.desc),
          Q.skip(pageNum * PAGE_SIZE),
          Q.take(PAGE_SIZE),
        )
      : collections.xpTransactions.query(
          Q.where('source_type', filter),
          Q.sortBy('created_at', Q.desc),
          Q.skip(pageNum * PAGE_SIZE),
          Q.take(PAGE_SIZE),
        );

    const results = await query.fetch();
    setTransactions((prev) => pageNum === 0 ? results : [...prev, ...results]);
    setLoading(false);
  };

  useEffect(() => {
    setPage(0);
    fetchTransactions(activeFilter, 0);
  }, [activeFilter]);

  const loadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchTransactions(activeFilter, nextPage);
  };

  // ── Aggregate stats for header ─────────────────────────────────────────────
  const todayXP = transactions
    .filter((tx) => isToday(tx.createdAt))
    .reduce((sum, tx) => sum + (tx.xpAmount > 0 ? tx.xpAmount : 0), 0);

  const todayCoins = transactions
    .filter((tx) => isToday(tx.createdAt) && tx.coinAmount > 0)
    .reduce((sum, tx) => sum + tx.coinAmount, 0);

  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>

      {/* ── Header stats panel ──────────────────────────────────────────── */}
      <GlassPanel style={styles.statsPanel} animated>
        {/* Rank + level */}
        <View style={styles.rankRow}>
          <AppIcon name={rank.icon} size={28} color={rank.color} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.rankTitle, { color: rank.color }]}>
              {rank.title.toUpperCase()}
            </Text>
            <Text style={[styles.rankSub, { color: t.textMuted }]}>
              Level {level} · {xpTotal.toLocaleString()} total XP
            </Text>
          </View>
          <CoinBadge />
        </View>

        <GoldDivider margin={SPACING[3]} />

        {/* XP Bar */}
        <XPBar />

        <GoldDivider margin={SPACING[3]} />

        {/* Today stats */}
        <View style={styles.todayRow}>
          <View style={styles.todayStat}>
            <Text style={[styles.todayVal, { color: t.accentGreen }]}>
              +{todayXP.toLocaleString()}
            </Text>
            <Text style={[styles.todayLabel, { color: t.textMuted }]}>XP today</Text>
          </View>
          <View style={[styles.todayDivider, { backgroundColor: t.bgPanelBorder }]} />
          <View style={styles.todayStat}>
            <Text style={[styles.todayVal, { color: t.accentGold }]}>
              +{todayCoins.toLocaleString()}
            </Text>
            <Text style={[styles.todayLabel, { color: t.textMuted }]}>coins today</Text>
          </View>
          <View style={[styles.todayDivider, { backgroundColor: t.bgPanelBorder }]} />
          <View style={styles.todayStat}>
            <Text style={[styles.todayVal, { color: t.textPrimary }]}>
              {transactions.filter((tx) => isToday(tx.createdAt)).length}
            </Text>
            <Text style={[styles.todayLabel, { color: t.textMuted }]}>actions</Text>
          </View>
        </View>
      </GlassPanel>

      {/* ── Filter tabs ─────────────────────────────────────────────────── */}
      <View style={[styles.filterRow, { borderBottomColor: t.bgPanelBorder }]}>
        {FILTER_TABS.map((tab) => (
          <TouchableOpacity
            key={tab.id}
            onPress={() => setActiveFilter(tab.id)}
            style={[
              styles.filterTab,
              activeFilter === tab.id && {
                borderBottomWidth: 2,
                borderBottomColor: t.accentGold,
              },
            ]}
          >
            <Text style={[
              styles.filterLabel,
              { color: activeFilter === tab.id ? t.accentGold : t.textMuted },
            ]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Transaction list ─────────────────────────────────────────────── */}
      <FlatList
        data={transactions}
        keyExtractor={(tx) => tx.id}
        renderItem={({ item }) => <TransactionRow tx={item} />}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyState}>
              <AppIcon name="cool:receipt" size={32} color={t.accentGold} />
              <Text style={[styles.emptyText, { color: t.textMuted }]}>
                No transactions yet.{'\n'}Complete tasks to earn XP!
              </Text>
            </View>
          ) : null
        }
        ItemSeparatorComponent={() => (
          <View style={{ height: SPACING[2] }} />
        )}
      />
    </View>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function isToday(date: Date): boolean {
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth()    === now.getMonth()    &&
    date.getDate()     === now.getDate()
  );
}

function formatRelativeTime(date: Date): string {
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
  root:       { flex: 1 },
  statsPanel: { margin: SPACING[4], marginBottom: 0 },

  rankRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[3],
  },
  rankTitle: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.base,
    letterSpacing: LETTER_SPACING.widest,
  },
  rankSub: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    marginTop:  2,
  },

  todayRow: {
    flexDirection:  'row',
    justifyContent: 'space-around',
    alignItems:     'center',
  },
  todayStat:    { alignItems: 'center', gap: 2 },
  todayVal:     { fontFamily: FONTS.monoBold,    fontSize: FONT_SIZE.lg },
  todayLabel:   { fontFamily: FONTS.body,        fontSize: FONT_SIZE.xs },
  todayDivider: { width: 1, height: 30 },

  filterRow: {
    flexDirection:  'row',
    borderBottomWidth: 1,
    marginTop:      SPACING[4],
    paddingHorizontal: SPACING[4],
  },
  filterTab: {
    flex:           1,
    alignItems:     'center',
    paddingVertical: SPACING[2],
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  filterLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
    letterSpacing: LETTER_SPACING.wide,
  },

  listContent: {
    padding:       SPACING[4],
    paddingBottom: SPACING[12],
  },
  txRow: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[3],
    borderWidth:      1,
    borderRadius:     RADIUS.lg,
    padding:          SPACING[3],
  },
  txIcon: {
    width:        36,
    height:       36,
    borderRadius: RADIUS.lg,
    alignItems:   'center',
    justifyContent: 'center',
  },
  txInfo:     { flex: 1, gap: 2 },
  txDesc:     { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm },
  txTime:     { fontFamily: FONTS.body,         fontSize: FONT_SIZE.xs },
  txAmounts:  { alignItems: 'flex-end', gap: 2 },
  txXP:       { fontFamily: FONTS.monoBold, fontSize: FONT_SIZE.sm },
  txCoin:     { fontFamily: FONTS.mono,     fontSize: FONT_SIZE.xs },

  emptyState: {
    alignItems:  'center',
    paddingTop:  SPACING[16],
    gap:         SPACING[3],
  },
  emptyText: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.base,
    textAlign:  'center',
    lineHeight: 24,
  },
});

export default XPHistoryScreen;
