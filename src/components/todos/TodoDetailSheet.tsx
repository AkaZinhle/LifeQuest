import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  ScrollView, Modal, Pressable, StyleSheet, Switch,
  Platform,
} from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useTheme } from '../../store/useThemeStore';
import { GlassPanel, GoldDivider } from '../ui';
import type Todo from '../../db/models/Todo';
import type { TodoPriority } from '../../db/models/Todo';
import type { UpdateTodoParams, CreateTodoParams } from '../../hooks/useTodos';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
} from '../../constants/theme';

// ─── Props ────────────────────────────────────────────────────────────────────
interface TodoDetailSheetProps {
  visible:       boolean;
  todo?:         Todo | null;   // null = create mode
  defaultListId: string;
  listColor?:    string;
  onSave:        (params: CreateTodoParams | UpdateTodoParams) => void;
  onDelete?:     (id: string) => void;
  onClose:       () => void;
}

const PRIORITIES: TodoPriority[] = ['none', 'low', 'medium', 'high'];

const PRIORITY_LABELS: Record<TodoPriority, string> = {
  none: 'None', low: 'Low', medium: 'Medium', high: 'High',
};

const PRIORITY_COLORS: Record<TodoPriority, string> = {
  none: '#6B6490', low: '#72D97A', medium: '#F4C542', high: '#E05C6A',
};

const RECURRENCE_OPTIONS = [
  { label: 'None',    value: '' },
  { label: 'Daily',   value: 'FREQ=DAILY' },
  { label: 'Weekdays',value: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' },
  { label: 'Weekly',  value: 'FREQ=WEEKLY' },
  { label: 'Monthly', value: 'FREQ=MONTHLY' },
];

// ─── Component ────────────────────────────────────────────────────────────────
export function TodoDetailSheet({
  visible,
  todo,
  defaultListId,
  listColor,
  onSave,
  onDelete,
  onClose,
}: TodoDetailSheetProps) {
  const t           = useTheme();
  const accentColor = listColor ?? t.interactive;
  const isEditing   = !!todo;

  // ── Form state ─────────────────────────────────────────────────────────────
  const [title,           setTitle]           = useState('');
  const [notes,           setNotes]           = useState('');
  const [priority,        setPriority]        = useState<TodoPriority>('none');
  const [dueDate,         setDueDate]         = useState<Date | null>(null);
  const [reminderAt,      setReminderAt]      = useState<Date | null>(null);
  const [recurrenceRule,  setRecurrenceRule]  = useState('');
  
  type PickerMode = 'dueDate_date' | 'dueDate_time' | 'reminder_date' | 'reminder_time' | null;
  const [activePicker,    setActivePicker]    = useState<PickerMode>(null);

  // Populate from existing todo when editing
  useEffect(() => {
    if (todo) {
      setTitle(todo.title);
      setNotes(todo.notes ?? '');
      setPriority(todo.priority);
      setDueDate(todo.dueDate ?? null);
      setReminderAt(todo.reminderAt ?? null);
      setRecurrenceRule(todo.recurrenceRule ?? '');
    } else {
      setTitle('');
      setNotes('');
      setPriority('none');
      setDueDate(null);
      setReminderAt(null);
      setRecurrenceRule('');
    }
  }, [todo, visible]);

  const handleSave = () => {
    if (!title.trim()) return;

    if (isEditing) {
      onSave({
        title:         title.trim(),
        notes:         notes.trim(),
        priority,
        dueDate,
        reminderAt,
        recurrenceRule,
      } as UpdateTodoParams);
    } else {
      onSave({
        listId:        defaultListId,
        title:         title.trim(),
        notes:         notes.trim(),
        priority,
        dueDate,
        reminderAt,
        recurrenceRule,
      } as CreateTodoParams);
    }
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
          exiting={SlideOutDown.duration(220)}
          style={styles.sheetWrap}
        >
          <Pressable style={{ maxHeight: '100%' }}>
            <GlassPanel padding={false} radius={24} accentBorder style={{ maxHeight: '100%' }}>
              {/* Handle */}
              <View style={styles.handle}>
                <View style={[styles.handleBar, { backgroundColor: t.bgPanelBorder }]} />
              </View>

              <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={true}
              >
                {/* Title */}
                <Text style={[styles.sheetTitle, { color: t.accentGold }]}>
                  {isEditing ? 'Edit Quest' : 'New Quest'}
                </Text>
                <GoldDivider margin={SPACING[3]} />

                {/* Task title input */}
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="What needs to be done?"
                  placeholderTextColor={t.textMuted}
                  style={[styles.titleInput, { color: t.textPrimary, borderColor: accentColor }]}
                  multiline
                  autoFocus={!isEditing}
                  maxLength={200}
                />

                {/* Notes */}
                <Text style={[styles.label, { color: t.textMuted }]}>Notes</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Add details…"
                  placeholderTextColor={t.textMuted}
                  style={[styles.notesInput, { color: t.textSecondary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                  multiline
                  numberOfLines={3}
                  maxLength={1000}
                />

                {/* Priority */}
                <Text style={[styles.label, { color: t.textMuted }]}>Priority</Text>
                <View style={styles.priorityRow}>
                  {PRIORITIES.map((p) => (
                    <TouchableOpacity
                      key={p}
                      onPress={() => setPriority(p)}
                      style={[
                        styles.priorityChip,
                        {
                          backgroundColor: priority === p ? `${PRIORITY_COLORS[p]}22` : t.bgCard,
                          borderColor:     priority === p ? PRIORITY_COLORS[p] : t.bgPanelBorder,
                        },
                      ]}
                    >
                      <Text style={[styles.priorityChipText, { color: priority === p ? PRIORITY_COLORS[p] : t.textMuted }]}>
                        {PRIORITY_LABELS[p]}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Due Date & Time */}
                <Text style={[styles.label, { color: t.textMuted }]}>Due Date & Time</Text>
                <View style={styles.dateTimeGroup}>
                  <TouchableOpacity
                    style={[styles.dateTimeChip, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard, flex: 1.4 }]}
                    onPress={() => setActivePicker('dueDate_date')}
                  >
                    <Text style={{ fontSize: 15 }}>📅</Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.dateText, { color: dueDate ? t.textPrimary : t.textMuted }]}
                    >
                      {dueDate ? formatDate(dueDate) : 'Set date'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.dateTimeChip, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard, flex: 1 }]}
                    onPress={() => setActivePicker('dueDate_time')}
                  >
                    <Text style={{ fontSize: 15 }}>⏰</Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.dateText, { color: dueDate ? t.textPrimary : t.textMuted }]}
                    >
                      {dueDate ? formatTime(dueDate) : 'Set time'}
                    </Text>
                  </TouchableOpacity>

                  {dueDate && (
                    <TouchableOpacity
                      style={[styles.clearBtn, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                      onPress={() => setDueDate(null)}
                    >
                      <Text style={{ color: t.textMuted, fontSize: 14 }}>✕</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {activePicker === 'dueDate_date' && (
                  <DateTimePicker
                    value={dueDate ?? new Date()}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    minimumDate={new Date()}
                    onChange={(event, selectedDate) => {
                      setActivePicker(null);
                      if (event.type === 'dismissed' || !selectedDate) return;
                      const base = dueDate ? new Date(dueDate) : new Date();
                      base.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
                      setDueDate(base);
                    }}
                  />
                )}

                {activePicker === 'dueDate_time' && (
                  <DateTimePicker
                    value={dueDate ?? new Date()}
                    mode="time"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(event, selectedDate) => {
                      setActivePicker(null);
                      if (event.type === 'dismissed' || !selectedDate) return;
                      const base = dueDate ? new Date(dueDate) : new Date();
                      base.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
                      setDueDate(base);
                    }}
                  />
                )}

                {/* Reminder Date & Time */}
                <Text style={[styles.label, { color: t.textMuted }]}>Reminder</Text>
                <View style={styles.dateTimeGroup}>
                  <TouchableOpacity
                    style={[styles.dateTimeChip, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard, flex: 1.4 }]}
                    onPress={() => setActivePicker('reminder_date')}
                  >
                    <Text style={{ fontSize: 15 }}>🔔</Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.dateText, { color: reminderAt ? t.textPrimary : t.textMuted }]}
                    >
                      {reminderAt ? formatDate(reminderAt) : 'Set date'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.dateTimeChip, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard, flex: 1 }]}
                    onPress={() => setActivePicker('reminder_time')}
                  >
                    <Text style={{ fontSize: 15 }}>⏰</Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.dateText, { color: reminderAt ? t.textPrimary : t.textMuted }]}
                    >
                      {reminderAt ? formatTime(reminderAt) : 'Set time'}
                    </Text>
                  </TouchableOpacity>

                  {reminderAt && (
                    <TouchableOpacity
                      style={[styles.clearBtn, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                      onPress={() => setReminderAt(null)}
                    >
                      <Text style={{ color: t.textMuted, fontSize: 14 }}>✕</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {activePicker === 'reminder_date' && (
                  <DateTimePicker
                    value={reminderAt ?? new Date()}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    minimumDate={new Date()}
                    onChange={(event, selectedDate) => {
                      setActivePicker(null);
                      if (event.type === 'dismissed' || !selectedDate) return;
                      const base = reminderAt ? new Date(reminderAt) : new Date();
                      base.setFullYear(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
                      setReminderAt(base);
                    }}
                  />
                )}

                {activePicker === 'reminder_time' && (
                  <DateTimePicker
                    value={reminderAt ?? new Date()}
                    mode="time"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(event, selectedDate) => {
                      setActivePicker(null);
                      if (event.type === 'dismissed' || !selectedDate) return;
                      const base = reminderAt ? new Date(reminderAt) : new Date();
                      base.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
                      setReminderAt(base);
                    }}
                  />
                )}

                {/* Recurrence */}
                <Text style={[styles.label, { color: t.textMuted }]}>Repeat</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.recurrenceScroll}>
                  {RECURRENCE_OPTIONS.map((opt) => (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => setRecurrenceRule(opt.value)}
                      style={[
                        styles.recurrenceChip,
                        {
                          backgroundColor: recurrenceRule === opt.value ? `${accentColor}22` : t.bgCard,
                          borderColor:     recurrenceRule === opt.value ? accentColor : t.bgPanelBorder,
                        },
                      ]}
                    >
                      <Text style={[styles.recurrenceText, { color: recurrenceRule === opt.value ? accentColor : t.textMuted }]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Actions */}
                <GoldDivider margin={SPACING[4]} />
                <View style={styles.actions}>
                  {isEditing && onDelete && (
                    <TouchableOpacity
                      onPress={() => { onDelete(todo!.id); onClose(); }}
                      style={[styles.btnDelete, { borderColor: t.accentRed }]}
                    >
                      <Text style={[styles.btnText, { color: t.accentRed }]}>Delete</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={onClose}
                    style={[styles.btnCancel, { borderColor: t.bgPanelBorder }]}
                  >
                    <Text style={[styles.btnText, { color: t.textMuted }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSave}
                    style={[styles.btnSave, { backgroundColor: accentColor, opacity: title.trim() ? 1 : 0.5 }]}
                  >
                    <Text style={[styles.btnText, { color: '#1A1628' }]}>
                      {isEditing ? 'Confirm' : 'Add Quest'}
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

function formatDate(d: Date) {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
function formatTime(d: Date) {
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

const styles = StyleSheet.create({
  scrim:     { flex: 1, justifyContent: 'flex-end' },
  sheetWrap: {
    margin:       SPACING[3],
    marginBottom: Platform.OS === 'ios' ? SPACING[6] : SPACING[4],
    maxHeight:    '88%',
  },
  handle: { alignItems: 'center', paddingTop: SPACING[2] },
  handleBar: { width: 40, height: 4, borderRadius: RADIUS.full },
  content: { padding: SPACING[5], gap: SPACING[3] },
  sheetTitle: {
    fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.xl, letterSpacing: 1,
  },
  label: {
    fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs,
    letterSpacing: 1.5, textTransform: 'uppercase',
  },
  titleInput: {
    fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.lg,
    borderBottomWidth: 2, paddingVertical: SPACING[2],
    lineHeight: 28, minHeight: 44,
  },
  notesInput: {
    fontFamily: FONTS.body, fontSize: FONT_SIZE.base,
    borderWidth: 1, borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING[3], paddingVertical: SPACING[3],
    minHeight: 80, textAlignVertical: 'top',
  },
  priorityRow: { flexDirection: 'row', gap: SPACING[2] },
  priorityChip: {
    flex: 1, borderWidth: 1, borderRadius: RADIUS.xl,
    paddingVertical: SPACING[2], alignItems: 'center',
  },
  priorityChipText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm },
  dateTimeGroup: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
  },
  dateTimeChip: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[2],
    borderWidth:       1,
    borderRadius:      RADIUS.lg,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2.5],
  },
  clearBtn: {
    width:          40,
    height:         40,
    borderRadius:   RADIUS.lg,
    borderWidth:    1,
    alignItems:     'center',
    justifyContent: 'center',
  },
  dateText: { flex: 1, fontFamily: FONTS.body, fontSize: FONT_SIZE.sm },
  recurrenceScroll: { flexGrow: 0 },
  recurrenceChip: {
    borderWidth: 1, borderRadius: RADIUS.full,
    paddingHorizontal: SPACING[4], paddingVertical: SPACING[2],
    marginRight: SPACING[2],
  },
  recurrenceText: { fontFamily: FONTS.body, fontSize: FONT_SIZE.sm },
  actions: { flexDirection: 'row', gap: SPACING[2] },
  btnDelete: {
    borderWidth:       1,
    borderRadius:      RADIUS.xl,
    paddingVertical:   SPACING[3],
    paddingHorizontal: SPACING[4],
    alignItems:        'center',
    justifyContent:    'center',
  },
  btnCancel: {
    flex: 1, borderWidth: 1, borderRadius: RADIUS.xl,
    paddingVertical: SPACING[3], alignItems: 'center', justifyContent: 'center',
  },
  btnSave: {
    flex: 2, borderRadius: RADIUS.xl,
    paddingVertical: SPACING[3], alignItems: 'center', justifyContent: 'center',
  },
  btnText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
});

export default TodoDetailSheet;
