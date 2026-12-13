import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, Modal, Pressable,
  TextInput, StyleSheet, ScrollView, Alert,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring, FadeIn,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon, GlassPanel, GoldDivider } from '../ui';
import { useCalendarSync } from '../../hooks/useCalendarSync';
import { FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW } from '../../constants/theme';
import type CalendarLayer from '../../db/models/CalendarLayer';
import type { CreateLayerParams } from '../../hooks/useCalendar';

// ─── Source badge ─────────────────────────────────────────────────────────────
const SOURCE_LABELS: Record<string, string> = {
  google: 'Google',
  apple:  'Apple',
  local:  'Local',
};

const SOURCE_ICONS: Record<string, string> = {
  google: 'cool:globe',
  apple:  'cool:mobile',
  local:  'cool:clipboard-list',
};

// ─── Layer row ────────────────────────────────────────────────────────────────
function LayerRow({
  layer,
  onToggle,
  onSync,
  onDelete,
}: {
  layer:    CalendarLayer;
  onToggle: (id: string) => void;
  onSync:   (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const t    = useTheme();
  const scale = useSharedValue(1);

  const pressIn  = () => { scale.value = withSpring(0.96, { damping: 12 }); };
  const pressOut = () => { scale.value = withSpring(1.0,  { damping: 10 }); };
  const rowStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View entering={FadeIn.duration(200)} style={rowStyle}>
      <TouchableOpacity
        onPressIn={pressIn}
        onPressOut={pressOut}
        onPress={() => onToggle(layer.id)}
        onLongPress={() =>
          Alert.alert(layer.name, 'Layer options', [
            layer.source !== 'local'
              ? { text: 'Sync Now', onPress: () => onSync(layer.id) }
              : { text: 'Sync', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => onDelete(layer.id) },
            { text: 'Cancel', style: 'cancel' },
          ])
        }
        activeOpacity={0.9}
        style={[
          styles.layerRow,
          {
            backgroundColor: t.bgCard,
            borderColor:     layer.isVisible ? layer.colorHex : t.bgPanelBorder,
            opacity:         layer.isVisible ? 1 : 0.55,
          },
        ]}
      >
        {/* Color dot */}
        <View style={[styles.colorDot, { backgroundColor: layer.colorHex }]} />

        {/* Info */}
        <View style={styles.layerInfo}>
          <Text style={[styles.layerName, { color: t.textPrimary }]} numberOfLines={1}>
            {layer.name}
          </Text>
          <View style={styles.sourcePill}>
            <AppIcon name={SOURCE_ICONS[layer.source] ?? 'cool:clipboard-list'} size={12} color={layer.colorHex} />
            <Text style={[styles.sourceText, { color: t.textMuted }]}>
              {SOURCE_LABELS[layer.source] ?? 'Local'}
            </Text>
          </View>
        </View>

        {/* Visibility toggle */}
        <View
          style={[
            styles.visToggle,
            {
              backgroundColor: layer.isVisible ? layer.colorHex : t.bgCard,
              borderColor:     layer.isVisible ? layer.colorHex : t.bgPanelBorder,
            },
          ]}
        >
          {layer.isVisible && (
            <Text style={{ fontSize: 10, color: '#1A1628' }}>✓</Text>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── New layer modal ──────────────────────────────────────────────────────────
const LAYER_COLORS = [
  '#7C83FD', '#72D97A', '#F4C542', '#E05C6A',
  '#9B79F0', '#FFB74D', '#4FC3F7', '#F06292',
];

function NewLayerModal({
  visible,
  onClose,
  onCreate,
}: {
  visible:  boolean;
  onClose:  () => void;
  onCreate: (params: CreateLayerParams) => void;
}) {
  const t = useTheme();
  const [name,  setName]  = useState('');
  const [color, setColor] = useState(LAYER_COLORS[0]);

  const handleCreate = () => {
    if (!name.trim()) return;
    onCreate({ name: name.trim(), colorHex: color });
    setName('');
    setColor(LAYER_COLORS[0]);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.modalScrim, { backgroundColor: 'rgba(10,10,25,0.75)' }]} onPress={onClose}>
        <Pressable>
          <GlassPanel style={styles.newLayerPanel} accentBorder animated>
            <Text style={[styles.newLayerTitle, { color: t.accentGold }]}>New Calendar</Text>
            <GoldDivider margin={SPACING[3]} />
            <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Work, Birthdays…"
              placeholderTextColor={t.textMuted}
              style={[styles.nameInput, { color: t.textPrimary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
              autoFocus
              maxLength={40}
            />
            <Text style={[styles.fieldLabel, { color: t.textMuted, marginTop: SPACING[3] }]}>Colour</Text>
            <View style={styles.colorGrid}>
              {LAYER_COLORS.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setColor(c)}
                  style={[styles.colorSwatch, { backgroundColor: c }, color === c && styles.colorActive]}
                />
              ))}
            </View>
            <GoldDivider margin={SPACING[4]} />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={onClose} style={[styles.btnCancel, { borderColor: t.bgPanelBorder }]}>
                <Text style={[styles.btnText, { color: t.textMuted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreate}
                style={[styles.btnCreate, { backgroundColor: color, opacity: name.trim() ? 1 : 0.5 }]}
              >
                <Text style={[styles.btnText, { color: '#1A1628' }]}>Create</Text>
              </TouchableOpacity>
            </View>
          </GlassPanel>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface LayerToggleProps {
  layers:      CalendarLayer[];
  onToggle:    (id: string) => void;
  onDelete:    (id: string) => void;
  onCreate:    (params: CreateLayerParams) => void;
  onSyncLayer: (id: string) => void;
}

// ─── LayerToggle ──────────────────────────────────────────────────────────────
export function LayerToggle({
  layers, onToggle, onDelete, onCreate, onSyncLayer,
}: LayerToggleProps) {
  const t             = useTheme();
  const [newOpen,     setNewOpen]     = useState(false);
  const [syncingAll,  setSyncingAll]  = useState(false);
  const { importExternalCalendars, status } = useCalendarSync();

  const handleImport = async () => {
    setSyncingAll(true);
    await importExternalCalendars();
    setSyncingAll(false);
  };

  return (
    <View style={[styles.panel, { backgroundColor: t.bgPanel, borderRightColor: t.bgPanelBorder }]}>
      {/* Header */}
      <View style={styles.panelHeader}>
        <Text style={[styles.panelTitle, { color: t.accentGold }]}>CALENDARS</Text>
        <TouchableOpacity
          onPress={() => setNewOpen(true)}
          style={[styles.addBtn, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}
        >
          <Text style={{ color: t.accentGold, fontSize: 18, lineHeight: 20 }}>+</Text>
        </TouchableOpacity>
      </View>

      <GoldDivider margin={SPACING[1]} />

      {/* Layer list */}
      <ScrollView showsVerticalScrollIndicator={false} style={styles.layerList}>
        {layers.length === 0 && (
          <Text style={[styles.emptyText, { color: t.textMuted }]}>
            No calendars yet.{'\n'}Tap + to create one.
          </Text>
        )}
        {layers.map((layer) => (
          <LayerRow
            key={layer.id}
            layer={layer}
            onToggle={onToggle}
            onSync={onSyncLayer}
            onDelete={onDelete}
          />
        ))}
      </ScrollView>

      {/* Import from device button */}
      <TouchableOpacity
        onPress={handleImport}
        disabled={syncingAll}
        style={[styles.importBtn, { borderColor: t.bgPanelBorder, opacity: syncingAll ? 0.5 : 1 }]}
      >
        <AppIcon name="cool:mobile" size={12} color={t.interactive} />
        <Text style={[styles.importText, { color: t.interactive }]}>
          {syncingAll ? 'Importing…' : 'Import from Device'}
        </Text>
      </TouchableOpacity>

      <NewLayerModal
        visible={newOpen}
        onClose={() => setNewOpen(false)}
        onCreate={onCreate}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  panel:       { width: 190, borderRightWidth: 1, paddingTop: SPACING[4] },
  panelHeader: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: SPACING[3],
  },
  panelTitle: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.xs, letterSpacing: 2.5 },
  addBtn: {
    width: 26, height: 26, borderRadius: RADIUS.md, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  layerList:  { flex: 1, paddingHorizontal: SPACING[2] },
  layerRow: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING[2],
    borderRadius: RADIUS.md, borderWidth: 1,
    paddingHorizontal: SPACING[2], paddingVertical: SPACING[2],
    marginVertical: 2,
  },
  colorDot: { width: 10, height: 10, borderRadius: RADIUS.full, flexShrink: 0 },
  layerInfo:  { flex: 1, gap: 2 },
  layerName:  { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },
  sourcePill: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sourceText: { fontFamily: FONTS.body, fontSize: 9 },
  visToggle: {
    width: 18, height: 18, borderRadius: 4, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  emptyText: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs, textAlign: 'center', marginTop: SPACING[4], lineHeight: 18 },
  importBtn: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING[1],
    margin: SPACING[2], borderWidth: 1, borderRadius: RADIUS.lg,
    paddingVertical: SPACING[2], paddingHorizontal: SPACING[3],
    borderStyle: 'dashed',
  },
  importText: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },

  // Modal
  modalScrim:    { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING[6] },
  newLayerPanel: { width: '100%', maxWidth: 340 },
  newLayerTitle: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.lg, letterSpacing: 1 },
  fieldLabel:    { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: SPACING[1] },
  nameInput: {
    fontFamily: FONTS.body, fontSize: FONT_SIZE.base,
    borderWidth: 1, borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING[4], paddingVertical: SPACING[3],
  },
  colorGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2] },
  colorSwatch: { width: 32, height: 32, borderRadius: RADIUS.full },
  colorActive: { borderWidth: 3, borderColor: '#fff' },
  modalActions: { flexDirection: 'row', gap: SPACING[3] },
  btnCancel: { flex: 1, borderWidth: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[3], alignItems: 'center' },
  btnCreate: { flex: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[3], alignItems: 'center' },
  btnText:   { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
});

export default LayerToggle;
