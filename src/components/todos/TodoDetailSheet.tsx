import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  ScrollView, Modal, Pressable, StyleSheet, Switch,
  Platform, KeyboardAvoidingView,
} from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Q } from '@nozbe/watermelondb';
import { collections } from '../../db';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon, GlassPanel, GoldDivider, IconPicker, SheetTopBar, useSheetDrag } from '../ui';
import { formatMinutes } from '../../utils/timelineLayout';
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

type ChecklistDraft = {
  key:       string;
  id?:       string;
  title:     string;
  completed: boolean;
};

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

import { scheduleNotification } from '../../services/notifications';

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
  const { panHandlers, animatedStyle } = useSheetDrag(visible, onClose);

  // ── Form state ─────────────────────────────────────────────────────────────
  const [title,           setTitle]           = useState('');
  const [icon,            setIcon]            = useState('cool:target');
  const [notes,           setNotes]           = useState('');
  const [priority,        setPriority]        = useState<TodoPriority>('none');
  const [dueDate,         setDueDate]         = useState<Date | null>(null);
  const [reminderAt,      setReminderAt]      = useState<Date | null>(null);
  const [recurrenceRule,  setRecurrenceRule]  = useState('');
  const [addToDayPlan,    setAddToDayPlan]    = useState(false);
  const [dayPlanTime,     setDayPlanTime]     = useState<number>(-1); // -1 = Inbox
  const [dayPlanDuration, setDayPlanDuration] = useState<number>(30);
  const [checklist,       setChecklist]       = useState<ChecklistDraft[]>([]);
  const draftCounter = useRef(0);
  
  type PickerMode = 'dueDate_date' | 'dueDate_time' | 'reminder_date' | 'reminder_time' | 'dayPlan_time' | null;
  const [activePicker,    setActivePicker]    = useState<PickerMode>(null);

  // Populate from existing todo when editing
  useEffect(() => {
    if (todo) {
      setTitle(todo.title);
      setIcon(todo.icon || 'cool:target');
      setNotes(todo.notes ?? '');
      setPriority(todo.priority);
      setDueDate(todo.dueDate ?? null);
      setReminderAt(todo.reminderAt ?? null);
      setRecurrenceRule(todo.recurrenceRule ?? '');

      // Load existing checklist items (subtasks)
      setChecklist([]);
      collections.todos
        .query(Q.where('parent_todo_id', todo.id))
        .fetch()
        .then((items) => {
          const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
          setChecklist(sorted.map((item) => ({
            key:       item.id,
            id:        item.id,
            title:     item.title,
            completed: item.isCompleted,
          })));
        })
        .catch(() => setChecklist([]));

      collections.dayPlanEvents
        .query(Q.where('todo_id', todo.id))
        .fetch()
        .then((events) => {
          if (events.length > 0) {
            setAddToDayPlan(true);
            setDayPlanTime(events[0].startTime);
            setDayPlanDuration(events[0].durationMinutes);
          } else {
            setAddToDayPlan(false);
            setDayPlanTime(-1);
            setDayPlanDuration(30);
          }
        })
        .catch(() => {
          setAddToDayPlan(false);
        });
    } else {
      setTitle('');
      setIcon('cool:target');
      setNotes('');
      setPriority('none');
      setDueDate(null);
      setReminderAt(null);
      setRecurrenceRule('');
      setAddToDayPlan(false);
      setDayPlanTime(-1);
      setDayPlanDuration(30);
      setChecklist([]);
    }
  }, [todo, visible]);

  const addChecklistRow = () => {
    draftCounter.current += 1;
    setChecklist((prev) => [
      ...prev,
      { key: `draft-${draftCounter.current}`, title: '', completed: false },
    ]);
  };

  const updateChecklistTitle = (key: string, title: string) => {
    setChecklist((prev) => prev.map((c) => (c.key === key ? { ...c, title } : c)));
  };

  const removeChecklistRow = (key: string) => {
    setChecklist((prev) => prev.filter((c) => c.key !== key));
  };

  const handleSave = async () => {
    if (!title.trim()) return;

    const dayPlanConfig = {
      addToDay:        addToDayPlan,
      startTime:       dayPlanTime,
      durationMinutes: dayPlanDuration,
    };

    const checklistPayload = checklist
      .filter((c) => c.title.trim().length > 0)
      .map((c) => ({ id: c.id, title: c.title.trim() }));

    if (isEditing) {
      onSave({
        title:         title.trim(),
        icon,
        notes:         notes.trim(),
        priority,
        dueDate,
        reminderAt,
        recurrenceRule,
        dayPlan:       dayPlanConfig,
        checklist:     checklistPayload,
      } as UpdateTodoParams);
    } else {
      onSave({
        listId:        defaultListId,
        title:         title.trim(),
        icon,
        notes:         notes.trim(),
        priority,
        dueDate,
        reminderAt,
        recurrenceRule,
        dayPlan:       dayPlanConfig,
        checklist:     checklistPayload,
      } as CreateTodoParams);
    }

    if (reminderAt && reminderAt > new Date()) {
      await scheduleNotification(title.trim(), notes.trim() || 'Time for your quest!', reminderAt, todo?.id ?? 'new-todo');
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
          style={[styles.sheetWrap, animatedStyle]}
        >
          <Pressable style={{ maxHeight: '100%', flexShrink: 1 }} onPress={(e) => e.stopPropagation()}>
            <GlassPanel padding={false} radius={24} accentBorder style={{ maxHeight: '100%', flexShrink: 1 }}>
              <SheetTopBar
                panHandlers={panHandlers}
                onClose={onClose}
                borderColor={t.bgPanelBorder}
                iconColor={t.textMuted}
              />

              <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
                style={{ flexShrink: 1 }}
              >
                <ScrollView
                  style={{ flexShrink: 1 }}
                  contentContainerStyle={styles.content}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  nestedScrollEnabled={true}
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

                <Text style={[styles.label, { color: t.textMuted }]}>Icon</Text>
                <IconPicker value={icon} onChange={setIcon} color={accentColor} />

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

                {/* Checklist */}
                <Text style={[styles.label, { color: t.textMuted }]}>Checklist</Text>
                <View style={[styles.checklistBox, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}>
                  {checklist.map((item) => (
                    <View key={item.key} style={[styles.checklistRow, { borderBottomColor: t.bgPanelBorder }]}>
                      <AppIcon
                        name={item.completed ? 'cool:checkbox-checked' : 'cool:checkbox'}
                        size={16}
                        color={item.completed ? accentColor : t.textMuted}
                      />
                      <TextInput
                        value={item.title}
                        onChangeText={(text) => updateChecklistTitle(item.key, text)}
                        placeholder="Checklist item…"
                        placeholderTextColor={t.textMuted}
                        style={[styles.checklistInput, { color: item.completed ? t.textMuted : t.textPrimary }]}
                        maxLength={120}
                      />
                      <TouchableOpacity
                        onPress={() => removeChecklistRow(item.key)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <AppIcon name="cool:x" size={14} color={t.textMuted} />
                      </TouchableOpacity>
                    </View>
                  ))}

                  <TouchableOpacity onPress={addChecklistRow} style={styles.addChecklistBtn} activeOpacity={0.7}>
                    <AppIcon name="cool:plus" size={14} color={accentColor} />
                    <Text style={[styles.addChecklistText, { color: accentColor }]}>Add checklist item</Text>
                  </TouchableOpacity>

                  <Text style={[styles.checklistHint, { color: t.textMuted }]}>
                    Tap a quest to open its checklist. Checklist items do not give XP.
                  </Text>
                </View>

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
                    <AppIcon name="cool:calendar" size={15} color={accentColor} />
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
                    <AppIcon name="cool:clock" size={15} color={accentColor} />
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
                      <AppIcon name="cool:x" size={14} color={t.textMuted} />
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
                    <AppIcon name="cool:bell" size={15} color={accentColor} />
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
                    <AppIcon name="cool:clock" size={15} color={accentColor} />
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
                      <AppIcon name="cool:x" size={14} color={t.textMuted} />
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

                {/* Add to Day Plan */}
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.label, { color: t.textMuted }]}>Add to Day Plan</Text>
                  <Switch
                    value={addToDayPlan}
                    onValueChange={setAddToDayPlan}
                    trackColor={{ false: t.bgCard, true: accentColor }}
                    thumbColor={addToDayPlan ? '#1A1628' : t.textMuted}
                  />
                </View>

                {addToDayPlan && (
                  <View style={[styles.dayPlanBox, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}>
                    {/* Time selection */}
                    <Text style={[styles.subFieldLabel, { color: t.textMuted }]}>Scheduled Time</Text>
                    <View style={styles.timeStatusBox}>
                      <AppIcon name="cool:clock" size={15} color={accentColor} />
                      <Text style={[styles.dateText, { color: dayPlanTime >= 0 ? t.textPrimary : t.textMuted }]}>
                        {dayPlanTime >= 0 ? formatMinutes(dayPlanTime) : 'Unscheduled (Inbox Tray)'}
                      </Text>
                      <TouchableOpacity
                        style={[styles.smallActionBtn, { borderColor: accentColor, backgroundColor: `${accentColor}22` }]}
                        onPress={() => setActivePicker('dayPlan_time')}
                      >
                        <Text style={[styles.smallActionBtnText, { color: accentColor }]}>Pick Time</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Quick time presets */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: SPACING[1] }}>
                      {[
                        { label: 'Inbox', value: -1 },
                        { label: '9:00 AM', value: 9 * 60 },
                        { label: '12:00 PM', value: 12 * 60 },
                        { label: '2:00 PM', value: 14 * 60 },
                        { label: '5:00 PM', value: 17 * 60 },
                        { label: '8:00 PM', value: 20 * 60 },
                      ].map((p) => {
                        const isSelected = dayPlanTime === p.value;
                        return (
                          <TouchableOpacity
                            key={p.label}
                            onPress={() => setDayPlanTime(p.value)}
                            style={[
                              styles.smallPresetChip,
                              {
                                backgroundColor: isSelected ? `${accentColor}22` : t.bgPrimary,
                                borderColor:     isSelected ? accentColor : t.bgPanelBorder,
                              },
                            ]}
                          >
                            <Text style={[styles.smallPresetText, { color: isSelected ? accentColor : t.textMuted }]}>
                              {p.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    {/* Duration selection */}
                    <Text style={[styles.subFieldLabel, { color: t.textMuted, marginTop: SPACING[2] }]}>Duration</Text>
                    <View style={styles.durationPresetRow}>
                      {[15, 30, 45, 60, 90, 120].map((dur) => {
                        const isSelected = dayPlanDuration === dur;
                        return (
                          <TouchableOpacity
                            key={dur}
                            onPress={() => setDayPlanDuration(dur)}
                            style={[
                              styles.durationChip,
                              {
                                backgroundColor: isSelected ? `${accentColor}22` : t.bgPrimary,
                                borderColor:     isSelected ? accentColor : t.bgPanelBorder,
                              },
                            ]}
                          >
                            <Text style={[styles.durationChipText, { color: isSelected ? accentColor : t.textMuted }]}>
                              {dur >= 60 ? `${dur / 60}h` : `${dur}m`}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}

                {activePicker === 'dayPlan_time' && (
                  <DateTimePicker
                    value={minutesToDate(dayPlanTime >= 0 ? dayPlanTime : 9 * 60)}
                    mode="time"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(event, selectedDate) => {
                      setActivePicker(null);
                      if (event.type === 'dismissed' || !selectedDate) return;
                      setDayPlanTime(selectedDate.getHours() * 60 + selectedDate.getMinutes());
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
            </KeyboardAvoidingView>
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
function minutesToDate(minutes: number): Date {
  const d = new Date();
  if (minutes < 0) {
    d.setHours(9, 0, 0, 0);
  } else {
    d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  }
  return d;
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
  subFieldLabel: {
    fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs,
    letterSpacing: 0.5,
  },
  sectionHeaderRow: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    marginTop:      SPACING[1],
  },
  dayPlanBox: {
    borderWidth:       1,
    borderRadius:      RADIUS.lg,
    padding:           SPACING[3],
    gap:               SPACING[2],
  },
  timeStatusBox: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[2],
  },
  smallActionBtn: {
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1],
  },
  smallActionBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
  smallPresetChip: {
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[2.5],
    paddingVertical:   SPACING[1],
    marginRight:       SPACING[2],
  },
  smallPresetText: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
  },
  durationPresetRow: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           SPACING[2],
  },
  durationChip: {
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1.5],
  },
  durationChipText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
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
  checklistBox: {
    borderWidth:    1,
    borderRadius:   RADIUS.lg,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1],
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
    paddingVertical: SPACING[2],
    borderBottomWidth: 1,
  },
  checklistInput: {
    flex:       1,
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.sm,
    paddingVertical: 0,
  },
  addChecklistBtn: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[1.5],
    paddingVertical: SPACING[2.5],
  },
  addChecklistText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
  checklistHint: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    paddingBottom: SPACING[2],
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
