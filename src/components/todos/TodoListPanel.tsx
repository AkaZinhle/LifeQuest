import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, FlatList,
  TextInput, Modal, StyleSheet, Pressable,
  ScrollView, Alert,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, FadeIn, FadeOut,
  Layout,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { GlassPanel, DiamondIcon, GoldDivider } from '../ui';
import type TodoList from '../../db/models/TodoList';
import type { CreateListParams } from '../../hooks/useTodos';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS,
  LETTER_SPACING, SHADOW, DURATION,
} from '../../constants/theme';

// ─── Colour presets for new lists ─────────────────────────────────────────────
const LIST_COLORS = [
  '#7C83FD', '#9B79F0', '#F4C542', '#72D97A',
  '#E05C6A', '#4FC3F7', '#FFB74D', '#F06292',
];

// ─── Icon presets ─────────────────────────────────────────────────────────────
const LIST_ICONS = ['⚔', '🏠', '💼', '🎯', '📚', '🛒', '✈', '💡', '🎮', '💪', '🌱', '⭐'];

// ─── Props ────────────────────────────────────────────────────────────────────
interface TodoListPanelProps {
  lists:           TodoList[];
  activeListId:    string | null;
  onSelectList:    (id: string) => void;
  onCreateList:    (params: CreateListParams) => Promise<TodoList>;
  onDeleteList:    (id: string) => void;
  onUpdateList:    (id: string, params: Partial<CreateListParams>) => void;
  /** Completion counts by list id for the progress indicators. */
  completionMap?:  Record<string, { done: number; total: number }>;
}

// ─── New List Modal ────────────────────────────────────────────────────────────
function NewListModal({
  visible,
  onClose,
  onCreate,
}: {
  visible:  boolean;
  onClose:  () => void;
  onCreate: (params: CreateListParams) => void;
}) {
  const t = useTheme();
  const [name, setName]   = useState('');
  const [color, setColor] = useState(LIST_COLORS[0]);
  const [icon, setIcon]   = useState(LIST_ICONS[0]);

  const handleCreate = () => {
    if (!name.trim()) return;
    onCreate({ name: name.trim(), colorHex: color, icon });
    setName('');
    setColor(LIST_COLORS[0]);
    setIcon(LIST_ICONS[0]);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.modalScrim, { backgroundColor: 'rgba(10,10,25,0.75)' }]}
        onPress={onClose}
      >
        <Pressable>
          <GlassPanel style={styles.modalPanel} accentBorder animated>
            <Text style={[styles.modalTitle, { color: t.accentGold }]}>New List</Text>
            <GoldDivider margin={SPACING[3]} />

            {/* Name input */}
            <Text style={[styles.fieldLabel, { color: t.textMuted }]}>List Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Work, Errands, Side Quest…"
              placeholderTextColor={t.textMuted}
              style={[styles.textInput, { color: t.textPrimary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
              autoFocus
              maxLength={40}
              returnKeyType="done"
              onSubmitEditing={handleCreate}
            />

            {/* Icon picker */}
            <Text style={[styles.fieldLabel, { color: t.textMuted, marginTop: SPACING[4] }]}>Icon</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.iconRow}>
              {LIST_ICONS.map((ic) => (
                <TouchableOpacity
                  key={ic}
                  onPress={() => setIcon(ic)}
                  style={[
                    styles.iconOption,
                    {
                      backgroundColor: icon === ic ? `${color}33` : t.bgCard,
                      borderColor:     icon === ic ? color : t.bgPanelBorder,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 18 }}>{ic}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Color picker */}
            <Text style={[styles.fieldLabel, { color: t.textMuted, marginTop: SPACING[4] }]}>Colour</Text>
            <View style={styles.colorRow}>
              {LIST_COLORS.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setColor(c)}
                  style={[
                    styles.colorSwatch,
                    { backgroundColor: c },
                    color === c && styles.colorSwatchActive,
                  ]}
                />
              ))}
            </View>

            {/* Actions */}
            <GoldDivider margin={SPACING[4]} />
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.btnSecondary, { borderColor: t.bgPanelBorder }]}
              >
                <Text style={[styles.btnText, { color: t.textMuted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreate}
                style={[styles.btnPrimary, { backgroundColor: color }]}
              >
                <Text style={[styles.btnText, { color: '#1A1628' }]}>Create List</Text>
              </TouchableOpacity>
            </View>
          </GlassPanel>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── List Row ─────────────────────────────────────────────────────────────────
function ListRow({
  list,
  isActive,
  onPress,
  onLongPress,
  completion,
}: {
  list:        TodoList;
  isActive:    boolean;
  onPress:     () => void;
  onLongPress: () => void;
  completion?: { done: number; total: number };
}) {
  const t          = useTheme();
  const pressScale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const handlePressIn  = () => { pressScale.value = withSpring(0.97, { damping: 15 }); };
  const handlePressOut = () => { pressScale.value = withSpring(1.0, { damping: 12 }); };

  const progress = completion && completion.total > 0
    ? completion.done / completion.total
    : 0;

  return (
    <Animated.View style={animStyle} layout={Layout.springify()}>
      <TouchableOpacity
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={1}
      >
        <View
          style={[
            styles.listRow,
            {
              backgroundColor: isActive ? `${list.colorHex}18` : 'transparent',
              borderLeftWidth:  isActive ? 3 : 0,
              borderLeftColor:  list.colorHex,
            },
          ]}
        >
          {/* Icon diamond */}
          <DiamondIcon size="sm" color={isActive ? list.colorHex : t.bgCard}>
            <Text style={{ fontSize: 9 }}>{list.icon}</Text>
          </DiamondIcon>

          {/* Name + progress */}
          <View style={styles.listRowContent}>
            <Text
              style={[
                styles.listName,
                {
                  color:      isActive ? list.colorHex : t.textSecondary,
                  fontFamily: isActive ? FONTS.bodySemiBold : FONTS.body,
                },
              ]}
              numberOfLines={1}
            >
              {list.name}
            </Text>
            {completion && completion.total > 0 && (
              <View style={styles.miniProgressWrap}>
                <View style={[styles.miniTrack, { backgroundColor: t.bgCard }]}>
                  <View
                    style={[
                      styles.miniFill,
                      {
                        width:           `${progress * 100}%`,
                        backgroundColor: list.colorHex,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.miniCount, { color: t.textMuted }]}>
                  {completion.done}/{completion.total}
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export function TodoListPanel({
  lists,
  activeListId,
  onSelectList,
  onCreateList,
  onDeleteList,
  onUpdateList,
  completionMap = {},
}: TodoListPanelProps) {
  const t                   = useTheme();
  const [newListOpen, setNewListOpen] = useState(false);

  const handleLongPress = useCallback((list: TodoList) => {
    Alert.alert(
      list.name,
      'What would you like to do?',
      [
        { text: 'Rename',  onPress: () => { /* future: inline rename */ } },
        { text: 'Delete',  style: 'destructive', onPress: () => onDeleteList(list.id) },
        { text: 'Cancel',  style: 'cancel' },
      ]
    );
  }, [onDeleteList]);

  return (
    <View style={[styles.panel, { backgroundColor: t.bgPanel, borderRightColor: t.bgPanelBorder }]}>
      {/* Header */}
      <View style={styles.panelHeader}>
        <Text style={[styles.panelTitle, { color: t.accentGold }]}>QUESTS</Text>
        <TouchableOpacity
          onPress={() => setNewListOpen(true)}
          style={[styles.addBtn, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}
        >
          <Text style={{ color: t.accentGold, fontSize: 18, lineHeight: 20 }}>+</Text>
        </TouchableOpacity>
      </View>

      <GoldDivider margin={SPACING[2]} />

      {/* List items */}
      <FlatList
        data={lists}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => (
          <ListRow
            list={item}
            isActive={item.id === activeListId}
            onPress={() => onSelectList(item.id)}
            onLongPress={() => handleLongPress(item)}
            completion={completionMap[item.id]}
          />
        )}
        ListEmptyComponent={
          <Text style={[styles.emptyText, { color: t.textMuted }]}>
            No lists yet.{'\n'}Tap + to create one.
          </Text>
        }
        contentContainerStyle={{ paddingBottom: SPACING[4] }}
        showsVerticalScrollIndicator={false}
      />

      <NewListModal
        visible={newListOpen}
        onClose={() => setNewListOpen(false)}
        onCreate={onCreateList}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  panel: {
    width:          200,
    borderRightWidth: 1,
    paddingTop:     SPACING[4],
  },
  panelHeader: {
    flexDirection:    'row',
    alignItems:       'center',
    justifyContent:   'space-between',
    paddingHorizontal: SPACING[4],
  },
  panelTitle: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: LETTER_SPACING.widest,
  },
  addBtn: {
    width:        28, height: 28,
    borderRadius: RADIUS.md,
    borderWidth:  1,
    alignItems:   'center',
    justifyContent: 'center',
  },
  listRow: {
    flexDirection:    'row',
    alignItems:       'center',
    paddingHorizontal: SPACING[3],
    paddingVertical:  SPACING[2],
    gap:              SPACING[2],
    borderRadius:     RADIUS.md,
    marginHorizontal: SPACING[1],
    marginVertical:   1,
  },
  listRowContent: { flex: 1, gap: 3 },
  listName: { fontSize: FONT_SIZE.sm },
  miniProgressWrap: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[1],
  },
  miniTrack: {
    flex: 1, height: 3,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  miniFill: { height: '100%', borderRadius: RADIUS.full },
  miniCount: { fontSize: FONT_SIZE.xs, fontFamily: FONTS.mono, minWidth: 26 },
  emptyText: {
    textAlign:  'center',
    marginTop:  SPACING[8],
    fontSize:   FONT_SIZE.sm,
    lineHeight: 22,
    fontFamily: FONTS.body,
  },

  // Modal
  modalScrim: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING[6],
  },
  modalPanel: { width: '100%', maxWidth: 400 },
  modalTitle: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.lg,
    letterSpacing: LETTER_SPACING.wide,
  },
  fieldLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
    letterSpacing: LETTER_SPACING.wider,
    textTransform: 'uppercase',
    marginBottom: SPACING[1],
  },
  textInput: {
    fontFamily:       FONTS.body,
    fontSize:         FONT_SIZE.base,
    borderWidth:      1,
    borderRadius:     RADIUS.lg,
    paddingHorizontal: SPACING[4],
    paddingVertical:  SPACING[3],
  },
  iconRow:  { flexDirection: 'row' },
  iconOption: {
    width: 42, height: 42,
    borderRadius: RADIUS.lg,
    borderWidth:  1,
    alignItems: 'center', justifyContent: 'center',
    marginRight: SPACING[2],
  },
  colorRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2],
  },
  colorSwatch: {
    width: 32, height: 32, borderRadius: RADIUS.full,
  },
  colorSwatchActive: {
    borderWidth: 3, borderColor: '#fff',
  },
  modalActions: {
    flexDirection: 'row', gap: SPACING[3],
  },
  btnPrimary: {
    flex: 1, borderRadius: RADIUS.xl,
    paddingVertical: SPACING[3],
    alignItems: 'center',
  },
  btnSecondary: {
    flex: 1, borderRadius: RADIUS.xl,
    paddingVertical: SPACING[3],
    borderWidth: 1,
    alignItems: 'center',
  },
  btnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.base,
  },
});

export default TodoListPanel;
