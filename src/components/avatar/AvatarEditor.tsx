import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  Modal, Pressable, StyleSheet, Alert,
} from 'react-native';
import Animated, {
  SlideInDown, SlideOutDown,
  FadeIn, useSharedValue, useAnimatedStyle, withSpring,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useUserStore } from '../../store/useUserStore';
import { useAvatarStore } from '../../store/useAvatarStore';
import { PixelAvatar } from './PixelAvatar';
import { AppIcon, GlassPanel, GoldDivider, CoinBadge, DiamondIcon } from '../ui';
import {
  AVATAR_PARTS, SKIN_TONES, partsForCategory,
  OPTIONAL_CATEGORIES,
  type AvatarCategory, type AvatarPart,
} from '../../constants/avatarParts';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
  LETTER_SPACING, DURATION,
} from '../../constants/theme';

// ─── Category tab config ──────────────────────────────────────────────────────
const CATEGORY_TABS: { id: AvatarCategory | 'skin'; label: string; icon: string }[] = [
  { id: 'skin',      label: 'Skin',     icon: 'cool:palette' },
  { id: 'hair',      label: 'Hair',     icon: 'cool:scissors' },
  { id: 'top',       label: 'Top',      icon: 'cool:shirt' },
  { id: 'bottom',    label: 'Bottom',   icon: 'cool:shirt' },
  { id: 'shoes',     label: 'Shoes',    icon: 'cool:footprints' },
  { id: 'glasses',   label: 'Glasses',  icon: 'cool:eye' },
  { id: 'accessory', label: 'Extra',    icon: 'cool:backpack' },
];

// ─── Part card ────────────────────────────────────────────────────────────────
function PartCard({
  part,
  isEquipped,
  isUnlocked,
  canAfford,
  level,
  onEquip,
  onUnlock,
}: {
  part:        AvatarPart;
  isEquipped:  boolean;
  isUnlocked:  boolean;
  canAfford:   boolean;
  level:       number;
  onEquip:     (part: AvatarPart) => void;
  onUnlock:    (part: AvatarPart) => void;
}) {
  const t    = useTheme();
  const scale = useSharedValue(1);

  const meetsLevel  = level >= (part.levelRequired || 0);
  const isLocked    = !isUnlocked;
  const isAffordable = canAfford && meetsLevel;

  const onPress = () => {
    if (isUnlocked)           return onEquip(part);
    if (!meetsLevel)          return;  // Level gate — just silently ignore or show toast
    if (!canAfford)           return;  // Can't afford
    onUnlock(part);
  };

  const pressIn  = () => { scale.value = withSpring(0.94, { damping: 12 }); };
  const pressOut = () => { scale.value = withSpring(1.0,  { damping: 10 }); };
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={cardStyle}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        activeOpacity={1}
        disabled={isLocked && !meetsLevel}
      >
        <View
          style={[
            styles.partCard,
            {
              backgroundColor: isEquipped ? `${t.accentGold}18` : t.bgCard,
              borderColor:     isEquipped ? t.accentGold
                             : isLocked   ? t.bgPanelBorder
                             : t.bgPanelBorder,
              opacity:         (!meetsLevel) ? 0.45 : 1,
            },
            isEquipped && SHADOW.gold,
          ]}
        >
          {/* Sprite placeholder — replace with Image in production */}
          <View
            style={[
              styles.partSprite,
              { backgroundColor: isEquipped ? `${t.accentGold}30` : `${t.interactive}18` },
            ]}
          >
            <AppIcon
              name={
                part.category === 'hair' ? 'cool:scissors'
                  : part.category === 'top' || part.category === 'bottom' ? 'cool:shirt'
                    : part.category === 'shoes' ? 'cool:footprints'
                      : part.category === 'glasses' ? 'cool:eye'
                        : 'cool:sparkles'
              }
              size={22}
              color={t.textSecondary}
            />
          </View>

          {/* Label */}
          <Text
            style={[styles.partLabel, { color: isEquipped ? t.accentGold : t.textSecondary }]}
            numberOfLines={1}
          >
            {part.label}
          </Text>

          {/* Tag */}
          <Text style={[styles.partTag, { color: t.textMuted }]}>{part.tag}</Text>

          {/* Lock / cost overlay */}
          {isLocked && (
            <View style={[styles.lockOverlay, { backgroundColor: `${t.bgPrimary}CC` }]}>
              {!meetsLevel ? (
                <Text style={[styles.lockText, { color: t.textMuted }]}>
                  Lv.{part.levelRequired}
                </Text>
              ) : (
                <>
                  <View style={styles.coinRow}>
                    <Text style={{ fontSize: 10 }}>◆</Text>
                    <Text style={[styles.lockCost, { color: t.accentGold }]}>
                      {part.coinCost}
                    </Text>
                  </View>
                  {canAfford && (
                    <Text style={[styles.lockTap, { color: t.accentGreen }]}>tap to unlock</Text>
                  )}
                </>
              )}
            </View>
          )}

          {/* Equipped checkmark */}
          {isEquipped && (
            <View style={[styles.equippedBadge, { backgroundColor: t.accentGold }]}>
              <Text style={{ fontSize: 8, color: '#1A1628', fontFamily: FONTS.bodyBold }}>✓</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface AvatarEditorProps {
  visible:  boolean;
  onClose:  () => void;
}

// ─── AvatarEditor ─────────────────────────────────────────────────────────────
export function AvatarEditor({ visible, onClose }: AvatarEditorProps) {
  const t          = useTheme();
  const coins      = useUserStore((s) => s.coins);
  const level      = useUserStore((s) => s.level);
  const spendCoins = useUserStore((s) => s.spendCoins);

  const equipped      = useAvatarStore((s) => s.equipped);
  const skinTone      = useAvatarStore((s) => s.skinTone);
  const unlockedParts = useAvatarStore((s) => s.unlockedParts);
  const equipPart     = useAvatarStore((s) => s.equipPart);
  const equipSkinTone = useAvatarStore((s) => s.equipSkinTone);
  const unlockPart    = useAvatarStore((s) => s.unlockPart);
  const editorTab     = useAvatarStore((s) => s.editorTab);
  const setEditorTab  = useAvatarStore((s) => s.setEditorTab);

  const [activeTab, setActiveTab] = useState<AvatarCategory | 'skin'>('skin');

  // ── Parts for active category ──────────────────────────────────────────────
  const categoryParts = useMemo(() => {
    if (activeTab === 'skin') return [];
    return partsForCategory(activeTab as AvatarCategory);
  }, [activeTab]);

  // ── Equipped ID for current tab ────────────────────────────────────────────
  const equippedIdForTab = useCallback((tab: AvatarCategory | 'skin'): string => {
    if (tab === 'skin')      return skinTone;
    if (tab === 'hair')      return equipped.hairId;
    if (tab === 'top')       return equipped.topId;
    if (tab === 'bottom')    return equipped.bottomId;
    if (tab === 'shoes')     return equipped.shoesId;
    if (tab === 'glasses')   return equipped.glassesId;
    if (tab === 'accessory') return equipped.accessoryId;
    return '';
  }, [equipped, skinTone]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleEquip = useCallback((part: AvatarPart) => {
    // Optional categories: tap equipped item to un-equip
    const currentId = equippedIdForTab(part.category);
    if (OPTIONAL_CATEGORIES.includes(part.category) && currentId === part.id) {
      equipPart(part.category, '');
    } else {
      equipPart(part.category, part.id);
    }
  }, [equippedIdForTab, equipPart]);

  const handleUnlock = useCallback(async (part: AvatarPart) => {
    Alert.alert(
      `Unlock ${part.label}?`,
      `Spend ${part.coinCost} Quest Coins to unlock this item permanently.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Unlock  ◆ ${part.coinCost}`,
          onPress: async () => {
            const success = await spendCoins(part.coinCost, `Unlocked: ${part.label}`);
            if (success) {
              await unlockPart(part.id);
              equipPart(part.category, part.id);
            } else {
              Alert.alert('Not enough coins', 'Complete more quests and habits to earn Quest Coins!');
            }
          },
        },
      ]
    );
  }, [spendCoins, unlockPart, equipPart]);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.scrim, { backgroundColor: 'rgba(10,10,25,0.82)' }]}
        onPress={onClose}
      >
        <Animated.View
          entering={SlideInDown.springify().damping(22)}
          exiting={SlideOutDown.duration(220)}
          style={styles.sheetWrap}
        >
          <Pressable>
            <GlassPanel padding={false} radius={24} accentBorder>

              {/* Handle */}
              <View style={styles.handleWrap}>
                <View style={[styles.handleBar, { backgroundColor: t.bgPanelBorder }]} />
              </View>

              {/* Header row: preview + coins */}
              <View style={[styles.header, { borderBottomColor: t.bgPanelBorder }]}>
                {/* Live avatar preview */}
                <View style={[styles.previewWrap, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}>
                  <PixelAvatar size="sm" showRing animated />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.headerTitle, { color: t.accentGold }]}>
                    Customize Avatar
                  </Text>
                  <Text style={[styles.headerSub, { color: t.textMuted }]}>
                    Tap a locked item to unlock with coins
                  </Text>
                </View>

                <CoinBadge compact />
              </View>

              <GoldDivider margin={0} />

              {/* Category tabs */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.tabScroll}
                contentContainerStyle={styles.tabContent}
              >
                {CATEGORY_TABS.map((tab) => (
                  <TouchableOpacity
                    key={tab.id}
                    onPress={() => setActiveTab(tab.id)}
                    style={[
                      styles.tab,
                      activeTab === tab.id && {
                        backgroundColor: `${t.accentGold}18`,
                        borderColor:     t.accentGold,
                      },
                      activeTab !== tab.id && { borderColor: 'transparent' },
                    ]}
                  >
                    <AppIcon name={tab.icon} size={14} color={t.textSecondary} />
                    <Text style={[
                      styles.tabLabel,
                      { color: activeTab === tab.id ? t.accentGold : t.textMuted },
                    ]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <GoldDivider margin={0} />

              {/* Content: skin tones or part grid */}
              <ScrollView
                style={styles.partScroll}
                contentContainerStyle={styles.partGrid}
                showsVerticalScrollIndicator={false}
              >
                {activeTab === 'skin' ? (
                  <>
                    <Text style={[styles.gridTitle, { color: t.textMuted }]}>Skin Tone</Text>
                    <View style={styles.skinRow}>
                      {SKIN_TONES.map((tone) => (
                        <TouchableOpacity
                          key={tone.id}
                          onPress={() => equipSkinTone(tone.id)}
                          style={[
                            styles.skinSwatch,
                            { backgroundColor: tone.swatchHex },
                            skinTone === tone.id && styles.skinSwatchActive,
                          ]}
                        >
                          {skinTone === tone.id && (
                            <Text style={{ fontSize: 10, color: '#1A1628' }}>✓</Text>
                          )}
                        </TouchableOpacity>
                      ))}
                    </View>
                    <Text style={[styles.skinLabel, { color: t.textMuted }]}>
                      {SKIN_TONES.find((s) => s.id === skinTone)?.label ?? ''}
                    </Text>
                  </>
                ) : (
                  <>
                    {/* "None" option for optional categories */}
                    {OPTIONAL_CATEGORIES.includes(activeTab as AvatarCategory) && (
                      <TouchableOpacity
                        onPress={() => equipPart(activeTab as AvatarCategory, '')}
                        style={[
                          styles.partCard,
                          equippedIdForTab(activeTab) === '' && {
                            backgroundColor: `${t.accentGold}18`,
                            borderColor: t.accentGold,
                          },
                          equippedIdForTab(activeTab) !== '' && { borderColor: t.bgPanelBorder },
                        ]}
                      >
                        <View style={[styles.partSprite, { backgroundColor: t.bgCard }]}>
                          <Text style={{ fontSize: 22 }}>✕</Text>
                        </View>
                        <Text style={[styles.partLabel, { color: t.textSecondary }]}>None</Text>
                        <Text style={[styles.partTag, { color: t.textMuted }]}>remove</Text>
                      </TouchableOpacity>
                    )}

                    {categoryParts.map((part) => (
                      <PartCard
                        key={part.id}
                        part={part}
                        isEquipped={equippedIdForTab(activeTab) === part.id}
                        isUnlocked={unlockedParts.has(part.id)}
                        canAfford={coins >= part.coinCost}
                        level={level}
                        onEquip={handleEquip}
                        onUnlock={handleUnlock}
                      />
                    ))}
                  </>
                )}
              </ScrollView>

              {/* Footer close */}
              <View style={styles.footer}>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.doneBtn, { backgroundColor: t.accentGold }]}
                >
<<<<<<< Updated upstream
                  <Text style={[styles.doneBtnText, { color: '#1A1628' }]}>
=======
                  <Text style={[styles.doneBtnText, { color: t.textOnAccent }]}>
>>>>>>> Stashed changes
                    Done
                  </Text>
                </TouchableOpacity>
              </View>

            </GlassPanel>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const CARD_SIZE = 88;

const styles = StyleSheet.create({
  scrim:     { flex: 1, justifyContent: 'flex-end' },
  sheetWrap: { margin: SPACING[3], marginBottom: SPACING[5], maxHeight: '88%' },
  handleWrap: { alignItems: 'center', paddingTop: SPACING[2] },
  handleBar:  { width: 40, height: 4, borderRadius: RADIUS.full },

  header: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[3],
    padding:          SPACING[4],
    borderBottomWidth: 1,
  },
  previewWrap: {
    width:        64,
    height:       64,
    borderRadius: RADIUS.xl,
    borderWidth:  1,
    overflow:     'hidden',
    alignItems:   'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FONTS.displayBold,
    fontSize:   FONT_SIZE.lg,
    letterSpacing: 1,
  },
  headerSub: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs, marginTop: 2 },

  tabScroll:   { flexGrow: 0 },
  tabContent:  { paddingHorizontal: SPACING[3], paddingVertical: SPACING[2], gap: SPACING[2] },
  tab: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[1],
    borderWidth:   1,
    borderRadius:  RADIUS.full,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1],
  },
  tabLabel: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },

  partScroll: { maxHeight: 320 },
  partGrid: {
    flexDirection:  'row',
    flexWrap:       'wrap',
    padding:        SPACING[3],
    gap:            SPACING[2],
  },
  partCard: {
    width:        CARD_SIZE,
    borderRadius: RADIUS.lg,
    borderWidth:  1,
    overflow:     'hidden',
    alignItems:   'center',
    paddingBottom: SPACING[2],
    position:     'relative',
  },
  partSprite: {
    width:          CARD_SIZE,
    height:         CARD_SIZE,
    alignItems:     'center',
    justifyContent: 'center',
  },
  partLabel: {
    fontFamily:  FONTS.bodySemiBold,
    fontSize:    FONT_SIZE.xs,
    marginTop:   SPACING[1],
    paddingHorizontal: 2,
  },
  partTag: {
    fontFamily: FONTS.body,
    fontSize:   8,
    letterSpacing: 0.5,
  },
  lockOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems:     'center',
    justifyContent: 'center',
    gap:            2,
  },
  lockText: { fontFamily: FONTS.monoBold, fontSize: FONT_SIZE.xs },
  coinRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           2,
  },
  lockCost: { fontFamily: FONTS.monoBold, fontSize: FONT_SIZE.sm },
  lockTap:  { fontFamily: FONTS.body, fontSize: 9 },
  equippedBadge: {
    position:     'absolute',
    top:          4,
    right:        4,
    width:        16,
    height:       16,
    borderRadius: RADIUS.full,
    alignItems:   'center',
    justifyContent: 'center',
  },

  // Skin tones
  skinRow: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           SPACING[3],
    paddingTop:    SPACING[2],
  },
  skinSwatch: {
    width:        44,
    height:       44,
    borderRadius: RADIUS.full,
    alignItems:   'center',
    justifyContent: 'center',
  },
  skinSwatchActive: {
    borderWidth: 3,
    borderColor: '#fff',
  },
  skinLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
    marginTop:  SPACING[2],
    textAlign:  'center',
  },
  gridTitle: {
    width:      '100%',
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: SPACING[1],
  },

  // Footer
  footer: { padding: SPACING[4] },
  doneBtn: {
    borderRadius:  RADIUS.xl,
    paddingVertical: SPACING[3],
    alignItems:    'center',
    ...SHADOW.gold,
  },
  doneBtnText: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.base, letterSpacing: 1 },
});

export default AvatarEditor;
