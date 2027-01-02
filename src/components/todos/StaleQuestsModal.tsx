import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  Modal, Pressable, StyleSheet,
} from 'react-native';
import Animated, {
  FadeIn, FadeOut, SlideInDown, SlideOutDown,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon, GlassPanel, GoldDivider, DiamondIcon } from '../ui';
import type Todo from '../../db/models/Todo';
import type { StaleQuestAction } from '../../hooks/useStaleQuests';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW, DURATION,
} from '../../constants/theme';

// ─── Action option per stale todo ─────────────────────────────────────────────
type ItemAction = 'delete' | 'archive' | 'dismiss' | 'keep';

interface ActionChip {
  id:     ItemAction;
  label:  string;
  icon:   string;
  color:  string;
}

function getChips(t: ReturnType<typeof useTheme>): ActionChip[] {
  return [
    { id: 'keep',    label: 'Keep',    icon: 'cool:bookmark', color: t.interactive },
    { id: 'dismiss', label: 'Ignore',  icon: 'cool:eye-off', color: t.textMuted   },
    { id: 'archive', label: 'Archive', icon: 'cool:archive', color: t.accentGold  },
    { id: 'delete',  label: 'Delete',  icon: 'cool:trash',  color: t.accentRed   },
  ];
}

// ─── Single stale todo row ─────────────────────────────────────────────────────
function StaleTodoRow({
  todo,
  action,
  onAction,
}: {
  todo:     Todo;
  action:   ItemAction;
  onAction: (id: string, act: ItemAction) => void;
}) {
  const t     = useTheme();
  const chips = getChips(t);
  const daysStale = Math.floor(
    (Date.now() - todo.lastInteractedAt.getTime()) / (1000 * 60 * 60 * 24)
  );

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      style={[styles.staleRow, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}
    >
      {/* Todo info */}
      <View style={styles.staleInfo}>
        <Text style={[styles.staleTitle, { color: t.textPrimary }]} numberOfLines={2}>
          {todo.title}
        </Text>
        <Text style={[styles.staleAge, { color: t.accentRed }]}>
          Ignored for {daysStale} days
        </Text>
      </View>

      {/* Action chips */}
      <View style={styles.chipRow}>
        {chips.map((chip) => (
          <TouchableOpacity
            key={chip.id}
            onPress={() => onAction(todo.id, chip.id)}
            style={[
              styles.chip,
              {
                backgroundColor: action === chip.id ? `${chip.color}22` : 'transparent',
                borderColor:     action === chip.id ? chip.color : t.bgPanelBorder,
              },
            ]}
          >
            <AppIcon name={chip.icon} size={12} color={chip.color} />
            <Text style={[styles.chipLabel, { color: action === chip.id ? chip.color : t.textMuted }]}>
              {chip.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </Animated.View>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface StaleQuestsModalProps {
  visible:    boolean;
  staleTodos: Todo[];
  onResolve:  (actions: StaleQuestAction[]) => Promise<void>;
  onClose:    () => void;
}

// ─── Modal ────────────────────────────────────────────────────────────────────
export function StaleQuestsModal({
  visible,
  staleTodos,
  onResolve,
  onClose,
}: StaleQuestsModalProps) {
  const t = useTheme();

  // Default all items to 'keep'
  const [decisions, setDecisions] = useState<Record<string, ItemAction>>(
    () => Object.fromEntries(staleTodos.map((td) => [td.id, 'keep']))
  );

  const setDecision = (id: string, action: ItemAction) => {
    setDecisions((prev) => ({ ...prev, [id]: action }));
  };

  const handleSelectAll = (action: ItemAction) => {
    setDecisions(Object.fromEntries(staleTodos.map((td) => [td.id, action])));
  };

  const handleConfirm = async () => {
    const actions: StaleQuestAction[] = Object.entries(decisions).map(([todoId, action]) => ({
      todoId,
      action,
    }));
    await onResolve(actions);
    onClose();
  };

  const deleteCount  = Object.values(decisions).filter((a) => a === 'delete').length;
  const archiveCount = Object.values(decisions).filter((a) => a === 'archive').length;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.scrim, { backgroundColor: 'rgba(10,10,25,0.8)' }]}
        onPress={onClose}
      >
        <Animated.View
          entering={SlideInDown.springify().damping(20)}
          exiting={SlideOutDown.duration(250)}
          style={styles.sheet}
        >
          <Pressable>
            <GlassPanel padding={false} radius={24} accentBorder>
              {/* Header */}
              <View style={[styles.header, { borderBottomColor: t.bgPanelBorder }]}>
                <DiamondIcon size="md" color={t.accentRed}>
                  <Text style={{ fontSize: 14 }}>⚠</Text>
                </DiamondIcon>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, { color: t.accentGold }]}>Stale Quests</Text>
                  <Text style={[styles.subtitle, { color: t.textMuted }]}>
                    {staleTodos.length} task{staleTodos.length !== 1 ? 's' : ''} ignored for 14+ days
                  </Text>
                </View>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                  <Text style={{ color: t.textMuted, fontSize: 18 }}>✕</Text>
                </TouchableOpacity>
              </View>

              <GoldDivider margin={0} />

              {/* Bulk actions */}
              <View style={[styles.bulkRow, { borderBottomColor: t.bgPanelBorder }]}>
                <Text style={[styles.bulkLabel, { color: t.textMuted }]}>Select all:</Text>
                {(['keep', 'dismiss', 'archive', 'delete'] as ItemAction[]).map((act) => (
                  <TouchableOpacity
                    key={act}
                    onPress={() => handleSelectAll(act)}
                    style={[styles.bulkChip, { borderColor: t.bgPanelBorder }]}
                  >
                    <Text style={[styles.bulkChipText, { color: t.textSecondary }]}>
                      {act.charAt(0).toUpperCase() + act.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Todo list */}
              <ScrollView
                style={styles.list}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
              >
                {staleTodos.map((todo) => (
                  <StaleTodoRow
                    key={todo.id}
                    todo={todo}
                    action={decisions[todo.id] ?? 'keep'}
                    onAction={setDecision}
                  />
                ))}
              </ScrollView>

              <GoldDivider margin={0} />

              {/* Footer */}
              <View style={styles.footer}>
                {/* Summary */}
                <Text style={[styles.summary, { color: t.textMuted }]}>
                  {deleteCount > 0  && `${deleteCount} delete  `}
                  {archiveCount > 0 && `${archiveCount} archive`}
                  {deleteCount === 0 && archiveCount === 0 && 'No changes'}
                </Text>

                <View style={styles.footerBtns}>
                  <TouchableOpacity
                    onPress={onClose}
                    style={[styles.btnCancel, { borderColor: t.bgPanelBorder }]}
                  >
                    <Text style={[styles.btnText, { color: t.textMuted }]}>Later</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleConfirm}
                    style={[styles.btnConfirm, { backgroundColor: t.accentGold }]}
                  >
<<<<<<< Updated upstream
                    <Text style={[styles.btnText, { color: '#1A1628' }]}>Apply</Text>
=======
                    <Text style={[styles.btnText, { color: t.textOnAccent }]}>Apply</Text>
>>>>>>> Stashed changes
                  </TouchableOpacity>
                </View>
              </View>
            </GlassPanel>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  scrim: {
    flex: 1, justifyContent: 'flex-end',
  },
  sheet: {
    margin:         SPACING[3],
    marginBottom:   SPACING[6],
    maxHeight:      '85%',
  },
  header: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[3],
    padding:          SPACING[4],
    borderBottomWidth: 1,
  },
  title: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.lg,
    letterSpacing: 1,
  },
  subtitle: { fontFamily: FONTS.body, fontSize: FONT_SIZE.sm },
  closeBtn: { padding: SPACING[2] },

  bulkRow: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[2],
    paddingHorizontal: SPACING[4],
    paddingVertical:  SPACING[2],
    borderBottomWidth: 1,
  },
  bulkLabel: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },
  bulkChip: {
    borderWidth:   1,
    borderRadius:  RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:   2,
  },
  bulkChipText: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },

  list:        { maxHeight: 400 },
  listContent: { padding: SPACING[4], gap: SPACING[2] },

  staleRow: {
    borderRadius:  RADIUS.lg,
    borderWidth:   1,
    padding:       SPACING[3],
    gap:           SPACING[2],
  },
  staleInfo: { gap: 3 },
  staleTitle: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
  staleAge:   { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },
  chipRow: {
    flexDirection: 'row',
    gap:           SPACING[2],
    flexWrap:      'wrap',
  },
  chip: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[1],
    borderWidth:      1,
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  SPACING[1],
  },
  chipLabel: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },

  footer: {
    flexDirection:    'row',
    alignItems:       'center',
    justifyContent:   'space-between',
    padding:          SPACING[4],
    gap:              SPACING[3],
  },
  summary: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs, flex: 1 },
  footerBtns: { flexDirection: 'row', gap: SPACING[2] },
  btnCancel: {
    borderWidth:   1,
    borderRadius:  RADIUS.xl,
    paddingHorizontal: SPACING[5],
    paddingVertical:   SPACING[2],
  },
  btnConfirm: {
    borderRadius:  RADIUS.xl,
    paddingHorizontal: SPACING[5],
    paddingVertical:   SPACING[2],
  },
  btnText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
});

export default StaleQuestsModal;
