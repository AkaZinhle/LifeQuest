import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Vibration, Alert,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withSequence, withTiming,
  FadeIn,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../store/useThemeStore';
import { useUserStore } from '../../store/useUserStore';
import { AppIcon, SwipeToDelete } from '../ui';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW, DURATION,
} from '../../constants/theme';
import type ShopItem from '../../db/models/ShopItem';

// ─── Props ────────────────────────────────────────────────────────────────────
interface ShopItemCardProps {
  item:         ShopItem;
  onPurchase:   (item: ShopItem) => Promise<{ success: boolean; errorMessage?: string }>;
  onEdit:       (item: ShopItem) => void;
  onDelete:     (id: string) => void;
  purchaseCount: number;   // How many times bought — shown as a subtle badge
  /** When true, show edit, delete and move controls instead of buying. */
  manageMode?:  boolean;
  canMoveUp?:   boolean;
  canMoveDown?: boolean;
  onMoveUp?:    () => void;
  onMoveDown?:  () => void;
}

// ─── ShopItemCard ─────────────────────────────────────────────────────────────
export function ShopItemCard({
  item,
  onPurchase,
  onEdit,
  onDelete,
  purchaseCount,
  manageMode = false,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
}: ShopItemCardProps) {
  const t          = useTheme();
  const coins      = useUserStore((s) => s.coins);
  const canAfford  = coins >= item.coinCost;

  const [isPurchasing, setIsPurchasing] = useState(false);
  const [justBought,   setJustBought]   = useState(false);
  const [errorMsg,     setErrorMsg]     = useState('');

  // ── Animations ─────────────────────────────────────────────────────────────
  const scale    = useSharedValue(1);
  const shimmerX = useSharedValue(-200);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmerX.value }],
  }));

  const triggerBounce = () => {
    scale.value = withSequence(
      withSpring(0.93, { damping: 6, stiffness: 400 }),
      withSpring(1.06, { damping: 8, stiffness: 300 }),
      withSpring(1.0,  { damping: 12 }),
    );
  };

  const triggerShimmer = () => {
    shimmerX.value = withSequence(
      withTiming(-200, { duration: 0 }),
      withTiming(300,  { duration: DURATION.slow }),
    );
  };

  // ── Purchase handler ───────────────────────────────────────────────────────
  const handlePurchase = async () => {
    if (isPurchasing || !canAfford) return;

    setIsPurchasing(true);
    setErrorMsg('');
    triggerBounce();
    Vibration.vibrate(30);

    const result = await onPurchase(item);

    if (result.success) {
      triggerShimmer();
      setJustBought(true);
      setTimeout(() => setJustBought(false), 2000);
    } else {
      setErrorMsg(result.errorMessage ?? 'Failed');
      setTimeout(() => setErrorMsg(''), 3000);
    }

    setIsPurchasing(false);
  };

  const pressIn  = () => { scale.value = withSpring(0.97, { damping: 14 }); };
  const pressOut = () => { if (!isPurchasing) scale.value = withSpring(1.0, { damping: 12 }); };

  const handleDeletePress = () => {
    Alert.alert(
      `Delete "${item.name}"?`,
      'Are you sure you want to delete this custom reward? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => onDelete(item.id) },
      ]
    );
  };

  // ── Manage mode: edit, delete and move controls ────────────────────────────
  if (manageMode) {
    return (
      <Animated.View entering={FadeIn.duration(200)} style={styles.wrapper}>
        <View style={[styles.card, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}>
          <View style={[styles.iconWrap, { backgroundColor: `${t.interactive}15` }]}>
            <AppIcon name={item.icon || 'cool:gift'} size={26} color={t.accentGold} />
          </View>

          <View style={styles.content}>
            <Text style={[styles.name, { color: t.textPrimary }]} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={[styles.desc, { color: t.accentGold }]} numberOfLines={1}>
              ◆ {item.coinCost.toLocaleString()} coins
            </Text>
          </View>

          <View style={styles.manageControls}>
            <TouchableOpacity
              onPress={onMoveUp}
              disabled={!canMoveUp}
              style={[styles.manageBtn, { borderColor: t.bgPanelBorder, opacity: canMoveUp ? 1 : 0.3 }]}
            >
              <AppIcon name="cool:chevron-up" size={14} color={t.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onMoveDown}
              disabled={!canMoveDown}
              style={[styles.manageBtn, { borderColor: t.bgPanelBorder, opacity: canMoveDown ? 1 : 0.3 }]}
            >
              <AppIcon name="cool:chevron-down" size={14} color={t.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onEdit(item)}
              style={[styles.manageBtn, { borderColor: t.accentGold }]}
            >
              <AppIcon name="cool:pencil" size={14} color={t.accentGold} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleDeletePress}
              style={[styles.manageBtn, { borderColor: t.accentRed }]}
            >
              <AppIcon name="cool:trash" size={14} color={t.accentRed} />
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      style={[styles.wrapper, cardStyle]}
    >
      <SwipeToDelete
        confirmTitle={`Delete "${item.name}"?`}
        confirmMessage="Are you sure you want to delete this custom reward? This action cannot be undone."
        onDelete={() => onDelete(item.id)}
        radius={RADIUS.xl}
      >
        <TouchableOpacity
          onPressIn={pressIn}
          onPressOut={pressOut}
          onPress={handlePurchase}
          activeOpacity={1}
          disabled={isPurchasing}
        >
          <View
            style={[
              styles.card,
              {
                backgroundColor: t.bgCard,
                borderColor:     justBought ? t.accentGreen
                               : canAfford  ? t.bgPanelBorder
                               : `${t.bgPanelBorder}60`,
                opacity:         canAfford ? 1 : 0.65,
              },
              justBought && SHADOW.gold,
            ]}
          >
          {/* Shimmer sweep on purchase */}
          <Animated.View style={[styles.shimmer, shimmerStyle]}>
            <LinearGradient
              colors={['transparent', 'rgba(255,255,255,0.15)', 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>

          {/* Icon */}
          <View style={[
            styles.iconWrap,
            { backgroundColor: justBought ? `${t.accentGreen}22` : `${t.interactive}15` },
          ]}>
            <AppIcon name={item.icon || 'cool:gift'} size={26} color={t.accentGold} />
          </View>

          {/* Content */}
          <View style={styles.content}>
            <Text style={[styles.name, { color: t.textPrimary }]} numberOfLines={1}>
              {item.name}
            </Text>
            {item.description ? (
              <Text style={[styles.desc, { color: t.textMuted }]} numberOfLines={2}>
                {item.description}
              </Text>
            ) : null}
          </View>

          {/* Right: cost + purchase count */}
          <View style={styles.right}>
            {/* Cost chip */}
            <View style={[
              styles.costChip,
              {
                backgroundColor: justBought
                  ? `${t.accentGreen}22`
                  : canAfford
                  ? `${t.accentGold}18`
                  : `${t.textMuted}18`,
                borderColor: justBought ? t.accentGreen : canAfford ? t.accentGold : t.textMuted,
              },
            ]}>
              <Text style={{ fontSize: 11 }}>◆</Text>
              <Text style={[
                styles.cost,
                { color: justBought ? t.accentGreen : canAfford ? t.accentGold : t.textMuted },
              ]}>
                {justBought ? 'Got it!' : item.coinCost.toLocaleString()}
              </Text>
            </View>

            {/* Purchase count badge */}
            {purchaseCount > 0 && (
              <View style={[styles.countBadge, { backgroundColor: `${t.interactive}22` }]}>
                <Text style={[styles.countText, { color: t.interactive }]}>
                  ×{purchaseCount}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Error message */}
        {errorMsg ? (
          <Text style={[styles.errorText, { color: t.accentRed }]}>{errorMsg}</Text>
        ) : null}
      </TouchableOpacity>
      </SwipeToDelete>
    </Animated.View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  wrapper: { marginBottom: SPACING[2] },
  card: {
    flexDirection:    'row',
    alignItems:       'center',
    borderRadius:     RADIUS.xl,
    borderWidth:      1,
    padding:          SPACING[3],
    gap:              SPACING[3],
    overflow:         'hidden',
    position:         'relative',
  },
  shimmer: {
    position: 'absolute',
    top:      0,
    bottom:   0,
    width:    120,
    zIndex:   1,
  },
  iconWrap: {
    width:        52,
    height:       52,
    borderRadius: RADIUS.lg,
    alignItems:   'center',
    justifyContent: 'center',
    flexShrink:   0,
  },
  icon:    { fontSize: 26 },
  content: { flex: 1, gap: 2 },
  name:    { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
  desc:    { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs, lineHeight: 16 },
  right:   { alignItems: 'flex-end', gap: SPACING[1], flexShrink: 0 },
  manageControls: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           6,
    flexShrink:    0,
  },
  manageBtn: {
    width:          32,
    height:         32,
    borderRadius:   RADIUS.full,
    borderWidth:    1,
    alignItems:     'center',
    justifyContent: 'center',
  },
  costChip: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              3,
    borderWidth:      1,
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  3,
  },
  cost:  { fontFamily: FONTS.monoBold, fontSize: FONT_SIZE.sm },
  countBadge: {
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  1,
  },
  countText: { fontFamily: FONTS.mono, fontSize: FONT_SIZE.xs },
  errorText: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    textAlign:  'right',
    marginTop:  2,
    marginRight: SPACING[2],
  },
});

export default ShopItemCard;
