import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  Modal, Pressable, ScrollView, StyleSheet, Platform,
} from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { GlassPanel, GoldDivider } from '../ui';
import type ShopItem from '../../db/models/ShopItem';
import type { CreateItemParams } from '../../hooks/useShop';
import { FONTS, FONT_SIZE, SPACING, RADIUS } from '../../constants/theme';

// ─── Icon preset picker ────────────────────────────────────────────────────────
const REWARD_ICONS = [
  '🎮', '☕', '🍕', '🛁', '😴', '🎬', '📺', '🎧', '📚', '🏖',
  '🛍', '🍦', '🍫', '🎉', '🎁', '🌙', '🍜', '🎲', '🚀', '🌿',
];

// ─── Coin cost presets ────────────────────────────────────────────────────────
const COST_PRESETS = [
  { label: '50',  value: 50  },
  { label: '100', value: 100 },
  { label: '200', value: 200 },
  { label: '300', value: 300 },
  { label: '500', value: 500 },
  { label: 'Custom', value: -1 },
];

// ─── Props ────────────────────────────────────────────────────────────────────
interface ShopItemFormSheetProps {
  visible:    boolean;
  item?:      ShopItem | null;
  onSave:     (params: CreateItemParams) => void;
  onDelete?:  (id: string) => void;
  onClose:    () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────
export function ShopItemFormSheet({
  visible, item, onSave, onDelete, onClose,
}: ShopItemFormSheetProps) {
  const t         = useTheme();
  const isEditing = !!item;

  const [name,        setName]        = useState('');
  const [description, setDescription] = useState('');
  const [icon,        setIcon]        = useState(REWARD_ICONS[0]);
  const [coinCost,    setCoinCost]    = useState(100);
  const [customCost,  setCustomCost]  = useState('');
  const [useCustom,   setUseCustom]   = useState(false);

  useEffect(() => {
    if (item) {
      setName(item.name);
      setDescription(item.description ?? '');
      setIcon(item.icon || REWARD_ICONS[0]);
      setCoinCost(item.coinCost);
      const isPreset = COST_PRESETS.some((p) => p.value === item.coinCost);
      setUseCustom(!isPreset);
      setCustomCost(String(item.coinCost));
    } else {
      setName(''); setDescription('');
      setIcon(REWARD_ICONS[0]); setCoinCost(100);
      setCustomCost(''); setUseCustom(false);
    }
  }, [item, visible]);

  const finalCost = useCustom ? (parseInt(customCost) || 0) : coinCost;

  const handleSave = () => {
    if (!name.trim() || finalCost <= 0) return;
    onSave({
      name:        name.trim(),
      description: description.trim(),
      icon,
      coinCost:    finalCost,
    });
    onClose();
  };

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
          <Pressable style={{ maxHeight: '100%' }}>
            <GlassPanel padding={false} radius={24} accentBorder style={{ maxHeight: '100%' }}>
              <View style={styles.handle}>
                <View style={[styles.handleBar, { backgroundColor: t.bgPanelBorder }]} />
              </View>

              <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={true}
              >
                <Text style={[styles.title, { color: t.accentGold }]}>
                  {isEditing ? 'Edit Reward' : 'New Reward'}
                </Text>
                <GoldDivider margin={SPACING[3]} />

                {/* Name */}
                <Text style={[styles.label, { color: t.textMuted }]}>Reward Name</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. 1 Hour Gaming, Takeout Night…"
                  placeholderTextColor={t.textMuted}
                  style={[styles.input, { color: t.textPrimary, borderColor: t.accentGold, backgroundColor: t.bgCard }]}
                  autoFocus={!isEditing}
                  maxLength={60}
                />

                {/* Description */}
                <Text style={[styles.label, { color: t.textMuted }]}>Description (optional)</Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Add a note…"
                  placeholderTextColor={t.textMuted}
                  style={[styles.inputMulti, { color: t.textSecondary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                  multiline
                  numberOfLines={2}
                  maxLength={200}
                />

                {/* Icon picker */}
                <Text style={[styles.label, { color: t.textMuted }]}>Icon</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.iconScroll}
                >
                  {REWARD_ICONS.map((ic) => (
                    <TouchableOpacity
                      key={ic}
                      onPress={() => setIcon(ic)}
                      style={[
                        styles.iconOpt,
                        {
                          backgroundColor: icon === ic ? `${t.accentGold}25` : t.bgCard,
                          borderColor:     icon === ic ? t.accentGold : t.bgPanelBorder,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 20 }}>{ic}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Coin cost */}
                <Text style={[styles.label, { color: t.textMuted }]}>Coin Cost</Text>
                <View style={styles.costRow}>
                  {COST_PRESETS.map((preset) => {
                    const isActive = preset.value === -1
                      ? useCustom
                      : !useCustom && coinCost === preset.value;
                    return (
                      <TouchableOpacity
                        key={preset.label}
                        onPress={() => {
                          if (preset.value === -1) {
                            setUseCustom(true);
                          } else {
                            setUseCustom(false);
                            setCoinCost(preset.value);
                          }
                        }}
                        style={[
                          styles.costChip,
                          {
                            backgroundColor: isActive ? `${t.accentGold}22` : t.bgCard,
                            borderColor:     isActive ? t.accentGold : t.bgPanelBorder,
                          },
                        ]}
                      >
                        {preset.value !== -1 ? (
                          <>
                            <Text style={{ fontSize: 10 }}>◆</Text>
                            <Text style={[styles.costChipText, { color: isActive ? t.accentGold : t.textMuted }]}>
                              {preset.label}
                            </Text>
                          </>
                        ) : (
                          <Text style={[styles.costChipText, { color: isActive ? t.accentGold : t.textMuted }]}>
                            Custom
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Custom cost input */}
                {useCustom && (
                  <View style={styles.customRow}>
                    <Text style={{ color: t.accentGold, fontSize: 16 }}>◆</Text>
                    <TextInput
                      value={customCost}
                      onChangeText={setCustomCost}
                      keyboardType="numeric"
                      placeholder="Enter amount"
                      placeholderTextColor={t.textMuted}
                      style={[styles.customInput, { color: t.accentGold, borderColor: t.accentGold, backgroundColor: t.bgCard }]}
                      autoFocus
                    />
                  </View>
                )}

                {/* Cost preview */}
                <View style={[styles.costPreview, { backgroundColor: `${t.accentGold}10`, borderColor: t.accentGoldDim }]}>
                  <Text style={[styles.costPreviewLabel, { color: t.textMuted }]}>Costs</Text>
                  <View style={styles.costPreviewVal}>
                    <Text style={{ color: t.accentGold, fontSize: 16 }}>◆</Text>
                    <Text style={[styles.costPreviewNum, { color: t.accentGold }]}>
                      {finalCost > 0 ? finalCost.toLocaleString() : '—'}
                    </Text>
                    <Text style={[styles.costPreviewCoins, { color: t.textMuted }]}>coins</Text>
                  </View>
                </View>

                <GoldDivider margin={SPACING[3]} />

                {/* Actions */}
                <View style={styles.actions}>
                  {isEditing && onDelete && (
                    <TouchableOpacity
                      onPress={() => { onDelete(item!.id); onClose(); }}
                      style={[styles.btnDelete, { borderColor: t.accentRed }]}
                    >
                      <Text style={[styles.btnText, { color: t.accentRed }]}>Delete</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={onClose}
                    style={[styles.btnCancel, { borderColor: t.bgPanelBorder, flex: isEditing ? 1 : 1 }]}
                  >
                    <Text style={[styles.btnText, { color: t.textMuted }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSave}
                    style={[
                      styles.btnSave,
                      { backgroundColor: t.accentGold, opacity: (name.trim() && finalCost > 0) ? 1 : 0.4 },
                    ]}
                  >
                    <Text style={[styles.btnText, { color: '#1A1628' }]}>
                      {isEditing ? 'Confirm' : 'Add Reward'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </GlassPanel>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim:     { flex: 1, justifyContent: 'flex-end' },
  sheetWrap: {
    margin:       SPACING[3],
    marginBottom: Platform.OS === 'ios' ? SPACING[6] : SPACING[4],
    maxHeight:    '88%',
  },
  handle:    { alignItems: 'center', paddingTop: SPACING[2] },
  handleBar: { width: 40, height: 4, borderRadius: RADIUS.full },
  content:   { padding: SPACING[5], gap: SPACING[3] },
  title:     { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.xl, letterSpacing: 1 },
  label:     { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs, letterSpacing: 1.5, textTransform: 'uppercase' },
  input: {
    fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base,
    borderWidth: 1, borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING[4], paddingVertical: SPACING[3],
  },
  inputMulti: {
    fontFamily: FONTS.body, fontSize: FONT_SIZE.base,
    borderWidth: 1, borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING[3], paddingVertical: SPACING[3],
    minHeight: 70, textAlignVertical: 'top',
  },
  iconScroll: { flexGrow: 0 },
  iconOpt: {
    width: 44, height: 44, borderRadius: RADIUS.lg, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', marginRight: SPACING[2],
  },
  costRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2] },
  costChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    borderWidth: 1, borderRadius: RADIUS.full,
    paddingHorizontal: SPACING[3], paddingVertical: SPACING[1],
  },
  costChipText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING[2] },
  customInput: {
    flex: 1, fontFamily: FONTS.monoBold, fontSize: FONT_SIZE.xl,
    borderWidth: 1, borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING[4], paddingVertical: SPACING[2],
  },
  costPreview: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: SPACING[4], paddingVertical: SPACING[3],
  },
  costPreviewLabel: { fontFamily: FONTS.body, fontSize: FONT_SIZE.sm },
  costPreviewVal:   { flexDirection: 'row', alignItems: 'baseline', gap: SPACING[1] },
  costPreviewNum:   { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE['2xl'] },
  costPreviewCoins: { fontFamily: FONTS.body, fontSize: FONT_SIZE.sm },
  actions: { flexDirection: 'row', gap: SPACING[2] },
  btnDelete: { borderWidth: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[2], paddingHorizontal: SPACING[4], alignItems: 'center' },
  btnCancel: { borderWidth: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[3], alignItems: 'center' },
  btnSave:   { flex: 2, borderRadius: RADIUS.xl, paddingVertical: SPACING[3], alignItems: 'center' },
  btnText:   { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
});

export default ShopItemFormSheet;
