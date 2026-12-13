import React, { useMemo, useState } from 'react';
import {
  FlatList, Modal, Pressable, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import iconCatalog from '../../../assets/coolicons/icons.json';
import { FONTS, FONT_SIZE, RADIUS, SPACING } from '../../constants/theme';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon } from './AppIcon';

interface IconEntry {
  name: string;
  category: string;
  keywords: string[];
  svg: string;
}

const ICONS = iconCatalog.icons as IconEntry[];
interface PickerItem {
  value: string;
  label: string;
}

const EMOJIS = [
  '💪', '🏃', '📚', '💧', '🧘', '🎯', '✍️', '🌱', '🍎', '😴',
  '🧹', '💊', '🎸', '🚴', '🏋️', '🎮', '☕', '🍕', '🛁', '🎬',
  '🎧', '🏖️', '🎁', '🌙', '🍜', '🎲', '🚀', '🌿', '💼', '⭐',
];

interface IconPickerProps {
  value: string;
  onChange: (value: string) => void;
  color: string;
}

export function IconPicker({ value, onChange, color }: IconPickerProps) {
  const t = useTheme();
  const [visible, setVisible] = useState(false);
  const [tab, setTab] = useState<'coolicons' | 'emoji'>('coolicons');
  const [query, setQuery] = useState('');

  const filteredIcons = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (terms.length === 0) return ICONS;
    return ICONS.filter((icon) => {
      const searchable = `${icon.name} ${icon.category} ${icon.keywords.join(' ')}`.toLowerCase();
      return terms.every((term) => searchable.includes(term));
    });
  }, [query]);

  const pickerItems = useMemo<PickerItem[]>(
    () => tab === 'coolicons'
      ? filteredIcons.map((icon) => ({
          value: `cool:${icon.name}`,
          label: icon.name.replace(/-/g, ' '),
        }))
      : EMOJIS.map((emoji) => ({ value: emoji, label: emoji })),
    [filteredIcons, tab],
  );

  const close = () => {
    setVisible(false);
    setQuery('');
  };

  return (
    <>
      <TouchableOpacity
        onPress={() => setVisible(true)}
        style={[styles.trigger, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}
        accessibilityRole="button"
        accessibilityLabel="Choose an icon"
      >
        <AppIcon name={value || 'cool:target'} size={22} color={color} />
        <Text style={[styles.triggerText, { color: t.textSecondary }]} numberOfLines={1}>
          {value.startsWith('cool:') ? value.slice(5).replace(/-/g, ' ') : 'Emoji'}
        </Text>
        <Text style={[styles.triggerAction, { color }]}>Change</Text>
      </TouchableOpacity>

      <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} />
          <View style={[styles.panel, { backgroundColor: t.bgPanel, borderColor: t.bgPanelBorder }]}>
            <Text style={[styles.title, { color: t.accentGold }]}>Choose an icon</Text>
            <View style={[styles.tabs, { backgroundColor: t.bgCard }]}>
              {(['coolicons', 'emoji'] as const).map((item) => {
                const active = tab === item;
                return (
                  <TouchableOpacity
                    key={item}
                    onPress={() => setTab(item)}
                    style={[styles.tab, active && { backgroundColor: `${color}24` }]}
                  >
                    <Text style={[styles.tabText, { color: active ? color : t.textMuted }]}>
                      {item === 'coolicons' ? 'Coolicons' : 'Emoji'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {tab === 'coolicons' && (
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search 1,900+ icons"
                placeholderTextColor={t.textMuted}
                style={[styles.search, { color: t.textPrimary, backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}
                autoCorrect={false}
                autoCapitalize="none"
              />
            )}
            <FlatList
              key={tab}
              data={pickerItems}
              numColumns={5}
              keyExtractor={(item) => item.value}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={30}
              windowSize={7}
              contentContainerStyle={styles.grid}
              ListEmptyComponent={
                <Text style={[styles.empty, { color: t.textMuted }]}>No matching icons.</Text>
              }
              renderItem={({ item }) => {
                const active = value === item.value;
                return (
                  <TouchableOpacity
                    onPress={() => { onChange(item.value); close(); }}
                    style={[
                      styles.iconCell,
                      {
                        backgroundColor: active ? `${color}24` : t.bgCard,
                        borderColor: active ? color : t.bgPanelBorder,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                  >
                    <AppIcon name={item.value} size={22} color={active ? color : t.textSecondary} />
                  </TouchableOpacity>
                );
              }}
            />
            <TouchableOpacity onPress={close} style={[styles.close, { borderColor: t.bgPanelBorder }]}>
              <Text style={[styles.closeText, { color: t.textMuted }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minHeight: 48, borderWidth: 1, borderRadius: RADIUS.lg,
    flexDirection: 'row', alignItems: 'center', gap: SPACING[3],
    paddingHorizontal: SPACING[3],
  },
  triggerText: { flex: 1, fontFamily: FONTS.body, fontSize: FONT_SIZE.sm, textTransform: 'capitalize' },
  triggerAction: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm },
  overlay: { flex: 1, backgroundColor: 'rgba(10,10,25,0.82)', justifyContent: 'center', padding: SPACING[4] },
  panel: {
    maxHeight: '82%', borderWidth: 1, borderRadius: RADIUS['2xl'],
    padding: SPACING[4], gap: SPACING[3], overflow: 'hidden',
  },
  title: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.lg },
  tabs: { flexDirection: 'row', borderRadius: RADIUS.lg, padding: 3 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: SPACING[2], borderRadius: RADIUS.md },
  tabText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm },
  search: {
    borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: SPACING[3],
    paddingVertical: SPACING[2], fontFamily: FONTS.body, fontSize: FONT_SIZE.base,
  },
  grid: { gap: SPACING[2], paddingBottom: SPACING[2] },
  iconCell: {
    flex: 1, aspectRatio: 1, maxWidth: '18%', borderWidth: 1,
    borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center',
  },
  empty: { width: '100%', textAlign: 'center', padding: SPACING[5], fontFamily: FONTS.body },
  close: { borderWidth: 1, borderRadius: RADIUS.lg, alignItems: 'center', padding: SPACING[2] },
  closeText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm },
});
