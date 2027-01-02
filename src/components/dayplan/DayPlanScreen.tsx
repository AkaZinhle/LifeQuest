import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, Modal,
  TextInput, Pressable, ScrollView, StyleSheet, Platform,
} from 'react-native';
import Animated, { SlideInDown, SlideOutDown, FadeIn } from 'react-native-reanimated';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Q } from '@nozbe/watermelondb';
import { database, collections } from '../../db';
import { useTheme } from '../../store/useThemeStore';
import { useDayPlanStore } from '../../store/useDayPlanStore';
import { useDayPlan } from '../../hooks/useDayPlan';
import { Timeline }  from './Timeline';
// Inbox tray is hidden from the Day Plan screen for now. The feature code is
// kept in InboxTray.tsx and the day plan store (inboxExpanded / toggleInbox).
// import { InboxTray } from './InboxTray';
import { AppIcon, GlassPanel, GoldDivider, DiamondIcon, IconPicker, SheetTopBar, useSheetDrag } from '../ui';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
} from '../../constants/theme';
import { INBOX_START_TIME } from '../../db/models/DayPlanEvent';
import { formatMinutes, formatDuration, currentMinutes, snapMinutes } from '../../utils/timelineLayout';
import type DayPlanEvent from '../../db/models/DayPlanEvent';
import type Todo from '../../db/models/Todo';
import type TodoList from '../../db/models/TodoList';
import type Habit from '../../db/models/Habit';
import type { CreateEventParams } from '../../hooks/useDayPlan';

// ─── Presets ──────────────────────────────────────────────────────────────────
const DURATION_PRESETS = [
  { label: '15m', value: 15 },
  { label: '30m', value: 30 },
  { label: '45m', value: 45 },
  { label: '1h',  value: 60 },
  { label: '90m', value: 90 },
  { label: '2h',  value: 120 },
];

const HOUR_VALUES   = Array.from({ length: 13 }, (_, i) => i); // 0–12
const MINUTE_VALUES = Array.from({ length: 60 }, (_, i) => i); // 0–59
const WHEEL_ITEM_H  = 40;
const WHEEL_ROWS    = 3;

const START_TIME_PRESETS = [
  // Inbox preset is hidden while the Inbox tray is not shown in the screen.
  // { label: 'Inbox',    value: INBOX_START_TIME },
  { label: '9:00 AM',  value: 9 * 60 },
  { label: '12:00 PM', value: 12 * 60 },
  { label: '2:00 PM',  value: 14 * 60 },
  { label: '5:00 PM',  value: 17 * 60 },
  { label: '8:00 PM',  value: 20 * 60 },
];

const EVENT_COLORS = ['#7C83FD', '#72D97A', '#F4C542', '#E05C6A', '#9B79F0', '#FFB74D', '#4FC3F7', '#F06292'];

function minutesToDate(minutes: number): Date {
  const d = new Date();
  if (minutes < 0) {
    d.setHours(9, 0, 0, 0);
  } else {
    d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  }
  return d;
}

function dateToMinutes(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

interface QuestOption {
  todo: Todo;
  list?: TodoList;
}

// ─── Duration wheel column ────────────────────────────────────────────────────
function WheelColumn({
  label,
  values,
  selected,
  onChange,
  color,
  textMuted,
  borderColor,
  bgCard,
}: {
  label:      string;
  values:     number[];
  selected:   number;
  onChange:   (v: number) => void;
  color:      string;
  textMuted:  string;
  borderColor: string;
  bgCard:     string;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const selectedIndex = Math.max(0, values.indexOf(selected));

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: selectedIndex * WHEEL_ITEM_H, animated: false });
  }, [selectedIndex]);

  const commitOffset = (y: number) => {
    const idx = Math.min(values.length - 1, Math.max(0, Math.round(y / WHEEL_ITEM_H)));
    if (values[idx] !== selected) onChange(values[idx]);
  };

  return (
    <View style={styles.wheelCol}>
      <Text style={[styles.wheelLabel, { color: textMuted }]}>{label}</Text>
      <View style={[styles.wheelBox, { borderColor, backgroundColor: bgCard }]}>
        <View
          pointerEvents="none"
          style={[
            styles.wheelHighlight,
            { top: WHEEL_ITEM_H, borderColor: color, backgroundColor: `${color}14` },
          ]}
        />
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          snapToInterval={WHEEL_ITEM_H}
          decelerationRate="fast"
          nestedScrollEnabled
          contentContainerStyle={{ paddingVertical: WHEEL_ITEM_H }}
          onScrollEndDrag={(e) => commitOffset(e.nativeEvent.contentOffset.y)}
          onMomentumScrollEnd={(e) => commitOffset(e.nativeEvent.contentOffset.y)}
        >
          {values.map((v) => {
            const isSel = v === selected;
            return (
              <View key={v} style={styles.wheelItem}>
                <Text
                  style={[
                    styles.wheelItemText,
                    { color: isSel ? color : textMuted, fontFamily: isSel ? FONTS.bodyBold : FONTS.mono },
                  ]}
                >
                  {String(v).padStart(2, '0')}
                </Text>
              </View>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

// ─── Event form sheet ─────────────────────────────────────────────────────────
function EventFormSheet({
  visible,
  event,
  defaultDate,
  onSave,
  onDelete,
  onClose,
}: {
  visible:     boolean;
  event?:      DayPlanEvent | null;
  defaultDate: string;
  onSave:      (params: CreateEventParams) => void;
  onDelete?:   (id: string) => void;
  onClose:     () => void;
}) {
  const t         = useTheme();
  const isEditing = !!event;
  const { panHandlers, animatedStyle } = useSheetDrag(visible, onClose);

  const [tab,            setTab]            = useState<'custom' | 'quest' | 'habit'>('custom');
  const [title,          setTitle]          = useState('');
  const [icon,           setIcon]           = useState('cool:calendar');
  const [color,          setColor]          = useState(EVENT_COLORS[0]);
  const [startTime,      setStartTime]      = useState<number>(INBOX_START_TIME);
  const [duration,       setDuration]       = useState(30);
  const [customDurOpen,  setCustomDurOpen]  = useState(false);
  const [todoId,         setTodoId]         = useState('');
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [quests,         setQuests]         = useState<QuestOption[]>([]);
  const [habitsList,     setHabitsList]     = useState<Habit[]>([]);
  const [loadingItems,   setLoadingItems]   = useState(false);

  // Fetch active uncompleted todos and habits for the Picker tabs
  useEffect(() => {
    if (!visible) return;
    async function loadData() {
      setLoadingItems(true);
      try {
        const [allTodos, allLists, allHabits] = await Promise.all([
          collections.todos.query(Q.where('is_completed', false)).fetch(),
          collections.todoLists.query(Q.where('is_archived', false)).fetch(),
          collections.habits.query(Q.where('is_archived', false)).fetch(),
        ]);
        const listMap = new Map(allLists.map((l) => [l.id, l]));
        setQuests(allTodos.map((td) => ({ todo: td, list: listMap.get(td.listId) })));
        setHabitsList(allHabits);
      } catch (err) {
        console.warn('Failed to load items for day plan:', err);
      } finally {
        setLoadingItems(false);
      }
    }
    loadData();
  }, [visible]);

  useEffect(() => {
    if (event) {
      setTitle(event.title);
      setIcon(event.icon || 'cool:calendar');
      setColor(event.colorHex);
      setDuration(event.durationMinutes);
      setStartTime(event.startTime);
      setTodoId(event.todoId || '');
      setTab(event.todoId?.startsWith('habit:') ? 'habit' : event.todoId ? 'quest' : 'custom');
      setCustomDurOpen(false);
    } else {
      const nowMin = currentMinutes();
      const roundedStart = Math.min(1380, Math.ceil(nowMin / 30) * 30);
      setTitle('');
      setIcon('cool:calendar');
      setColor(EVENT_COLORS[0]);
      setDuration(30);
      setStartTime(roundedStart);
      setTodoId('');
      setTab('custom');
      setCustomDurOpen(false);
    }
  }, [event, visible]);

  const handleSelectQuest = (q: QuestOption) => {
    setTitle(q.todo.title);
    setTodoId(q.todo.id);
    if (q.list?.colorHex) setColor(q.list.colorHex);
    setIcon(q.todo.icon);
  };

  const handleSelectHabit = (h: Habit) => {
    setTitle(h.name);
    setTodoId(`habit:${h.id}`);
    setColor(h.colorHex);
    setIcon(h.icon || 'cool:flame');
    if (h.type === 'timer' && h.targetValue > 0) {
      const mins = Math.max(5, Math.round(h.targetValue / 60));
      setDuration(mins);
    }
  };

  const handleSave = () => {
    if (!title.trim()) return;
    onSave({
      title:           title.trim(),
      icon,
      colorHex:        color,
      eventDate:       defaultDate,
      startTime:       startTime,
      durationMinutes: Math.max(5, duration),
      todoId:          todoId || undefined,
    });
    onClose();
  };

  const isScheduled = startTime !== INBOX_START_TIME && startTime >= 0;
  const endTimeMinutes = isScheduled ? (startTime + duration) % 1440 : 0;
  const isPresetDuration = DURATION_PRESETS.some((p) => p.value === duration);
  const wheelHours   = Math.min(12, Math.floor(duration / 60));
  const wheelMinutes = duration % 60;

  const durationChipStyle = (active: boolean) => ({
    backgroundColor: active ? `${color}22` : t.bgCard,
    borderColor:     active ? color : t.bgPanelBorder,
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.scrim, { backgroundColor: 'rgba(10,10,25,0.75)' }]} onPress={onClose}>
        <Animated.View
          entering={SlideInDown.springify().damping(22)}
          exiting={SlideOutDown.duration(200)}
          style={[styles.sheetWrap, animatedStyle]}
        >
          <Pressable>
            <GlassPanel padding={false} radius={24} accentBorder>
              <SheetTopBar
                panHandlers={panHandlers}
                onClose={onClose}
                borderColor={t.bgPanelBorder}
                iconColor={t.textMuted}
              />
              <ScrollView
                contentContainerStyle={styles.formContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={[styles.formTitle, { color: t.accentGold }]}>
                  {isEditing ? 'Edit Daily Block' : 'Add to Daily'}
                </Text>
                <GoldDivider margin={SPACING[2]} />

                {/* Mode Selector (New Block vs Choose Quest vs Choose Habit) */}
                {!isEditing && (
                  <View style={styles.tabRow}>
                    <TouchableOpacity
                      onPress={() => setTab('custom')}
                      style={[
                        styles.tabBtn,
                        tab === 'custom' && { backgroundColor: `${color}22`, borderColor: color },
                        tab !== 'custom' && { borderColor: t.bgPanelBorder },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <AppIcon name="cool:pencil" size={13} color={tab === 'custom' ? color : t.textMuted} />
                        <Text style={[styles.tabBtnText, { color: tab === 'custom' ? color : t.textMuted }]}>Custom</Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => setTab('quest')}
                      style={[
                        styles.tabBtn,
                        tab === 'quest' && { backgroundColor: `${t.accentGold}22`, borderColor: t.accentGold },
                        tab !== 'quest' && { borderColor: t.bgPanelBorder },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <AppIcon name="cool:sword" size={13} color={tab === 'quest' ? t.accentGold : t.textMuted} />
                        <Text style={[styles.tabBtnText, { color: tab === 'quest' ? t.accentGold : t.textMuted }]}>Quest ({quests.length})</Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => setTab('habit')}
                      style={[
                        styles.tabBtn,
                        tab === 'habit' && { backgroundColor: `${t.accentGreen}22`, borderColor: t.accentGreen },
                        tab !== 'habit' && { borderColor: t.bgPanelBorder },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <AppIcon name="cool:flame" size={13} color={tab === 'habit' ? t.accentGreen : t.textMuted} />
                        <Text style={[styles.tabBtnText, { color: tab === 'habit' ? t.accentGreen : t.textMuted }]}>Habit ({habitsList.length})</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Quest Picker List */}
                {!isEditing && tab === 'quest' && (
                  <View style={styles.questPickerSection}>
                    <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Select Quest</Text>
                    {loadingItems ? (
                      <Text style={[styles.mutedNote, { color: t.textMuted }]}>Loading active quests…</Text>
                    ) : quests.length === 0 ? (
                      <View style={[styles.emptyQuestBox, { borderColor: t.bgPanelBorder }]}>
                        <Text style={[styles.mutedNote, { color: t.textMuted }]}>
                          No active quests found. Create one under Quests or use Custom Task.
                        </Text>
                      </View>
                    ) : (
                      <ScrollView
                        style={styles.questListScroll}
                        nestedScrollEnabled
                        showsVerticalScrollIndicator={true}
                      >
                        {quests.map((q) => {
                          const isSelected = todoId === q.todo.id;
                          const qColor = q.list?.colorHex ?? t.interactive;
                          return (
                            <TouchableOpacity
                              key={q.todo.id}
                              onPress={() => handleSelectQuest(q)}
                              style={[
                                styles.questItemRow,
                                {
                                  borderColor: isSelected ? qColor : t.bgPanelBorder,
                                  backgroundColor: isSelected ? `${qColor}18` : t.bgCard,
                                },
                              ]}
                            >
                              <View style={[styles.questColorBar, { backgroundColor: qColor }]} />
                              <View style={{ flex: 1, gap: 2 }}>
                                <Text
                                  style={[
                                    styles.questItemTitle,
                                    { color: isSelected ? qColor : t.textPrimary },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {q.todo.title}
                                </Text>
                                {q.list && (
                                  <Text style={[styles.questListTag, { color: t.textMuted }]}>
                                    {q.list.name}
                                  </Text>
                                )}
                              </View>
                              {isSelected && (
                                <Text style={{ color: qColor, fontFamily: FONTS.bodyBold, fontSize: 16 }}>✓</Text>
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    )}
                  </View>
                )}

                {/* Habit Picker List */}
                {!isEditing && tab === 'habit' && (
                  <View style={styles.questPickerSection}>
                    <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Select Habit</Text>
                    {loadingItems ? (
                      <Text style={[styles.mutedNote, { color: t.textMuted }]}>Loading habits…</Text>
                    ) : habitsList.length === 0 ? (
                      <View style={[styles.emptyQuestBox, { borderColor: t.bgPanelBorder }]}>
                        <Text style={[styles.mutedNote, { color: t.textMuted }]}>
                          No habits found. Create one under Habits.
                        </Text>
                      </View>
                    ) : (
                      <ScrollView
                        style={styles.questListScroll}
                        nestedScrollEnabled
                        showsVerticalScrollIndicator={true}
                      >
                        {habitsList.map((h) => {
                          const isSelected = todoId === `habit:${h.id}`;
                          return (
                            <TouchableOpacity
                              key={h.id}
                              onPress={() => handleSelectHabit(h)}
                              style={[
                                styles.questItemRow,
                                {
                                  borderColor: isSelected ? h.colorHex : t.bgPanelBorder,
                                  backgroundColor: isSelected ? `${h.colorHex}18` : t.bgCard,
                                },
                              ]}
                            >
                              <AppIcon name={h.icon || 'cool:flame'} size={16} color={h.colorHex} />
                              <View style={{ flex: 1, gap: 2 }}>
                                <Text
                                  style={[
                                    styles.questItemTitle,
                                    { color: isSelected ? h.colorHex : t.textPrimary },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {h.name}
                                </Text>
                                <Text style={[styles.questListTag, { color: t.textMuted }]}>
                                  {h.targetLabel}
                                </Text>
                              </View>
                              {isSelected && (
                                <Text style={{ color: h.colorHex, fontFamily: FONTS.bodyBold, fontSize: 16 }}>✓</Text>
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    )}
                  </View>
                )}

                {/* Title */}
                <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Task / Block Name</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="What are you doing today?"
                  placeholderTextColor={t.textMuted}
                  style={[styles.titleInput, { color: t.textPrimary, borderColor: color }]}
                  autoFocus={!isEditing && tab === 'custom'}
                  maxLength={100}
                />

                {/* Icons & Colors (for custom or editing) */}
                {tab === 'custom' && (
                  <>
                    <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Icon</Text>
                    <IconPicker value={icon} onChange={setIcon} color={color} />

                    <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Colour</Text>
                    <View style={styles.colorRow}>
                      {EVENT_COLORS.map((c) => (
                        <TouchableOpacity
                          key={c}
                          onPress={() => setColor(c)}
                          style={[styles.colorDot, { backgroundColor: c }, color === c && styles.colorActive]}
                        />
                      ))}
                    </View>
                  </>
                )}

                {/* Start Time Section */}
                <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Scheduled Time</Text>
                
                {/* Time status badge */}
                <View style={[styles.timeStatusBox, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}>
                  <AppIcon name="cool:clock" size={16} color={color} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.timeStatusTitle, { color: isScheduled ? t.textPrimary : t.textMuted }]}>
                      {isScheduled ? formatMinutes(startTime) : 'No time set'}
                    </Text>
                    {isScheduled && (
                      <Text style={[styles.timeStatusSub, { color: color }]}>
                        {formatMinutes(startTime)} – {formatMinutes(endTimeMinutes)} ({formatDuration(duration)})
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity
                    style={[styles.timePickerBtn, { borderColor: color, backgroundColor: `${color}22` }]}
                    onPress={() => setShowTimePicker(true)}
                  >
                    <Text style={[styles.timePickerBtnText, { color }]}>Change Time</Text>
                  </TouchableOpacity>
                </View>

                {/* Start Time Presets */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: SPACING[1] }}>
                  {START_TIME_PRESETS.map((p) => {
                    const isSelected = startTime === p.value;
                    return (
                      <TouchableOpacity
                        key={p.label}
                        onPress={() => setStartTime(p.value)}
                        style={[
                          styles.presetChip,
                          {
                            backgroundColor: isSelected ? `${color}22` : t.bgCard,
                            borderColor:     isSelected ? color : t.bgPanelBorder,
                          },
                        ]}
                      >
                        <Text style={[styles.presetText, { color: isSelected ? color : t.textMuted }]}>
                          {p.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {showTimePicker && (
                  <DateTimePicker
                    value={minutesToDate(startTime)}
                    mode="time"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(ev, selectedDate) => {
                      setShowTimePicker(false);
                      if (ev.type === 'dismissed' || !selectedDate) return;
                      setStartTime(snapMinutes(dateToMinutes(selectedDate)));
                    }}
                  />
                )}

                {/* Duration Section */}
                <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Duration</Text>
                <View style={styles.durationRow}>
                  {DURATION_PRESETS.map((p) => (
                    <TouchableOpacity
                      key={p.value}
                      onPress={() => {
                        setDuration(p.value);
                        setCustomDurOpen(false);
                      }}
                      style={[styles.durationChip, durationChipStyle(duration === p.value)]}
                    >
                      <Text style={[styles.durationText, { color: duration === p.value ? color : t.textMuted }]}>
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    onPress={() => setCustomDurOpen((v) => !v)}
                    style={[styles.durationChip, durationChipStyle(customDurOpen || !isPresetDuration)]}
                  >
                    <Text
                      style={[
                        styles.durationText,
                        { color: (customDurOpen || !isPresetDuration) ? color : t.textMuted },
                      ]}
                    >
                      Custom
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Custom Hours + Minutes selector */}
                {customDurOpen && (
                  <View style={[styles.customDurPanel, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}>
                    <Text style={[styles.customDurPreview, { color }]}>
                      {formatDuration(duration)}
                    </Text>
                    <View style={styles.wheelRow}>
                      <WheelColumn
                        label="Hours"
                        values={HOUR_VALUES}
                        selected={wheelHours}
                        onChange={(h) => setDuration(h * 60 + wheelMinutes)}
                        color={color}
                        textMuted={t.textMuted}
                        borderColor={t.bgPanelBorder}
                        bgCard={t.bgCard}
                      />
                      <Text style={[styles.wheelColon, { color: t.textMuted }]}>:</Text>
                      <WheelColumn
                        label="Minutes"
                        values={MINUTE_VALUES}
                        selected={wheelMinutes}
                        onChange={(m) => setDuration(wheelHours * 60 + m)}
                        color={color}
                        textMuted={t.textMuted}
                        borderColor={t.bgPanelBorder}
                        bgCard={t.bgCard}
                      />
                    </View>

                    <View style={[styles.customDurDivider, { backgroundColor: t.bgPanelBorder }]} />
                    <Text style={[styles.customDurPresetsLabel, { color: t.textMuted }]}>Presets</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: SPACING[2] }}
                    >
                      {DURATION_PRESETS.map((p) => {
                        const isSelected = duration === p.value;
                        return (
                          <TouchableOpacity
                            key={p.value}
                            onPress={() => setDuration(p.value)}
                            style={[styles.durationChip, durationChipStyle(isSelected)]}
                          >
                            <Text style={[styles.durationText, { color: isSelected ? color : t.textMuted }]}>
                              {p.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}

                <GoldDivider margin={SPACING[3]} />
                
                {/* Form Action Buttons */}
                <View style={styles.formActions}>
                  {isEditing && onDelete && (
                    <TouchableOpacity
                      onPress={() => { onDelete(event!.id); onClose(); }}
                      style={[styles.btnDelete, { borderColor: t.accentRed }]}
                    >
                      <Text style={[styles.btnText, { color: t.accentRed }]}>Remove</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={onClose} style={[styles.btnCancel, { borderColor: t.bgPanelBorder }]}>
                    <Text style={[styles.btnText, { color: t.textMuted }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSave}
                    style={[styles.btnSave, { backgroundColor: color, opacity: title.trim() ? 1 : 0.5 }]}
                  >
                    <Text style={[styles.btnText, { color: '#1A1628' }]}>
                      {isEditing ? 'Save Changes' : 'Add to Daily'}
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

// ─── Date nav strip ───────────────────────────────────────────────────────────
function DateNav({ activeDate, onDateChange }: { activeDate: string; onDateChange: (d: string) => void }) {
  const t = useTheme();

  const getOffset = (offset: number): string => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const days = [-1, 0, 1, 2, 3].map((o) => {
    const dateStr = getOffset(o);
    const d       = new Date(dateStr + 'T00:00:00');
    return {
      dateStr,
      label:    d.toLocaleDateString('en-US', { weekday: 'short' }),
      num:      d.getDate(),
      isToday:  o === 0,
      isActive: dateStr === activeDate,
    };
  });

  return (
    <View style={[styles.dateNav, { borderBottomColor: t.bgPanelBorder }]}>
      <TouchableOpacity onPress={() => onDateChange(getOffset(-1))} style={styles.dateArrow}>
        <Text style={{ color: t.textMuted, fontSize: 18 }}>‹</Text>
      </TouchableOpacity>

      {days.map((d) => (
        <TouchableOpacity
          key={d.dateStr}
          onPress={() => onDateChange(d.dateStr)}
          style={[
            styles.dayChip,
            d.isActive && { backgroundColor: `${t.accentGold}22`, borderColor: t.accentGold },
            !d.isActive && { borderColor: 'transparent' },
          ]}
        >
          <Text style={[styles.dayLabel, { color: d.isActive ? t.accentGold : t.textMuted }]}>
            {d.label}
          </Text>
          <Text style={[
            styles.dayNum,
            { color: d.isActive ? t.accentGold : d.isToday ? t.textPrimary : t.textSecondary },
            d.isActive && { fontFamily: FONTS.bodySemiBold },
          ]}>
            {d.num}
          </Text>
          {d.isToday && !d.isActive && (
            <View style={[styles.todayDot, { backgroundColor: t.interactive }]} />
          )}
        </TouchableOpacity>
      ))}

      <TouchableOpacity onPress={() => onDateChange(getOffset(1))} style={styles.dateArrow}>
        <Text style={{ color: t.textMuted, fontSize: 18 }}>›</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── DayPlanScreen ────────────────────────────────────────────────────────────
export function DayPlanScreen() {
  const t          = useTheme();
  const activeDate = useDayPlanStore((s) => s.activeDate);
  const setDate    = useDayPlanStore((s) => s.setActiveDate);
  const startDrag  = useDayPlanStore((s) => s.startDrag); // used by the timeline drag

  const {
    scheduledEvents, inboxEvents, loading,
    createEvent, updateEvent, deleteEvent,
    completeEvent, uncompleteEvent, commitDrop,
  } = useDayPlan();

  const [formOpen,    setFormOpen]    = useState(false);
  const [editingEv,   setEditingEv]   = useState<DayPlanEvent | null>(null);

  const handleEventPress = useCallback((id: string) => {
    const ev = [...scheduledEvents, ...inboxEvents].find((e) => e.id === id);
    if (ev) { setEditingEv(ev); setFormOpen(true); }
  }, [scheduledEvents, inboxEvents]);

  // Inbox tray drag handler is disabled with the tray.
  // const handleDragStart = useCallback((ev: DayPlanEvent) => {
  //   startDrag(ev.id);
  // }, [startDrag]);

  const handleSave = useCallback(async (params: CreateEventParams) => {
    if (editingEv) {
      await updateEvent(editingEv.id, params);
    } else {
      await createEvent({ ...params, eventDate: activeDate });
    }
    setEditingEv(null);
  }, [editingEv, updateEvent, createEvent, activeDate]);

  const completedCount = scheduledEvents.filter((e) => e.isCompleted).length;

  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      {/* Date nav */}
      <DateNav activeDate={activeDate} onDateChange={setDate} />

      {/* Progress summary */}
      {scheduledEvents.length > 0 && (
        <View style={[styles.progressBar, { backgroundColor: t.bgCard }]}>
          <View
            style={[
              styles.progressFill,
              {
                width:           `${(completedCount / scheduledEvents.length) * 100}%`,
                backgroundColor: t.accentGold,
              },
            ]}
          />
        </View>
      )}

      {/* Timeline */}
      <View style={styles.timelineWrap}>
        <Timeline
          events={scheduledEvents}
          onEventPress={handleEventPress}
          onEventLong={(id) => { const ev = scheduledEvents.find((e) => e.id === id); if (ev) { setEditingEv(ev); setFormOpen(true); } }}
          onComplete={completeEvent}
          onUncomplete={uncompleteEvent}
          onDropEvent={commitDrop}
        />
      </View>

      {/* Floating Action Button (FAB) to Add Block / Quest */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: t.accentGold }, SHADOW.gold]}
        onPress={() => { setEditingEv(null); setFormOpen(true); }}
        activeOpacity={0.85}
      >
        <Text style={styles.fabIcon}>＋</Text>
        <Text style={styles.fabText}>Add Block</Text>
      </TouchableOpacity>

      {/* Inbox tray is removed from the Day Plan screen (code kept in InboxTray.tsx)
      <InboxTray
        events={inboxEvents}
        onDragStart={handleDragStart}
        onEventPress={(ev) => { setEditingEv(ev); setFormOpen(true); }}
        onAddEvent={() => { setEditingEv(null); setFormOpen(true); }}
      />
      */}

      {/* Event form */}
      <EventFormSheet
        visible={formOpen}
        event={editingEv}
        defaultDate={activeDate}
        onSave={handleSave}
        onDelete={deleteEvent}
        onClose={() => { setFormOpen(false); setEditingEv(null); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  dateNav: {
    flexDirection:    'row',
    alignItems:       'center',
    paddingHorizontal: SPACING[2],
    paddingVertical:  SPACING[2],
    borderBottomWidth: 1,
    gap:              SPACING[1],
  },
  dateArrow: { padding: SPACING[2] },
  dayChip: {
    flex:         1,
    alignItems:   'center',
    paddingVertical: SPACING[2],
    borderRadius: RADIUS.lg,
    borderWidth:  1,
    position:     'relative',
  },
  dayLabel: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },
  dayNum:   { fontFamily: FONTS.body, fontSize: FONT_SIZE.base, marginTop: 1 },
  todayDot: {
    position:     'absolute',
    bottom:       4,
    width:        4, height: 4,
    borderRadius: RADIUS.full,
  },
  progressBar:  { height: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: RADIUS.full },
  timelineWrap: { flex: 1 },

  // FAB
  fab: {
    position:          'absolute',
    right:             SPACING[4],
    bottom:            SPACING[5],
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[1.5],
    paddingHorizontal: SPACING[4],
    paddingVertical:   SPACING[3],
    borderRadius:      RADIUS.full,
    zIndex:            50,
  },
  fabIcon: {
    fontSize:   16,
    color:      '#1A1628',
    fontFamily: FONTS.bodyBold,
  },
  fabText: {
    fontFamily: FONTS.bodyBold,
    fontSize:   FONT_SIZE.sm,
    color:      '#1A1628',
  },

  // Form sheet
  scrim:       { flex: 1, justifyContent: 'flex-end' },
  sheetWrap:   { margin: SPACING[3], marginBottom: SPACING[4], maxHeight: '88%' },
  handle:      { alignItems: 'center', paddingTop: SPACING[2] },
  handleBar:   { width: 40, height: 4, borderRadius: RADIUS.full },
  formContent: { padding: SPACING[4], gap: SPACING[2.5] },
  formTitle:   { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.xl, letterSpacing: 1 },
  fieldLabel:  { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs, letterSpacing: 1.5, textTransform: 'uppercase' },
  
  // Tabs
  tabRow: {
    flexDirection: 'row',
    gap:           SPACING[2],
    marginBottom:  SPACING[1],
  },
  tabBtn: {
    flex:              1,
    paddingVertical:   SPACING[2],
    borderRadius:      RADIUS.lg,
    borderWidth:       1,
    alignItems:        'center',
    justifyContent:    'center',
  },
  tabBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },

  // Quest list
  questPickerSection: {
    gap: SPACING[1.5],
  },
  questListScroll: {
    maxHeight: 140,
  },
  questItemRow: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[2],
    borderWidth:       1,
    borderRadius:      RADIUS.lg,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2],
    marginBottom:      SPACING[1.5],
  },
  questColorBar: {
    width:        4,
    height:       24,
    borderRadius: 2,
  },
  questItemTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
  questListTag: {
    fontFamily: FONTS.body,
    fontSize:   10,
  },
  emptyQuestBox: {
    padding:      SPACING[3],
    borderRadius: RADIUS.lg,
    borderWidth:  1,
  },
  mutedNote: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
  },

  titleInput:  { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.lg, borderBottomWidth: 2, paddingVertical: SPACING[2] },
  iconOpt:     { width: 40, height: 40, borderRadius: RADIUS.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginRight: SPACING[2] },
  colorRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2] },
  colorDot:    { width: 28, height: 28, borderRadius: RADIUS.full },
  colorActive: { borderWidth: 3, borderColor: '#fff' },

  // Time & Duration
  timeStatusBox: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[3],
    borderWidth:       1,
    borderRadius:      RADIUS.lg,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2.5],
  },
  timeStatusTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
  timeStatusSub: {
    fontFamily: FONTS.mono,
    fontSize:   FONT_SIZE.xs,
    marginTop:  1,
  },
  timePickerBtn: {
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1.5],
  },
  timePickerBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
  presetChip: {
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1.5],
    marginRight:       SPACING[2],
  },
  presetText: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
  },
  durationRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2] },
  durationChip: { borderWidth: 1, borderRadius: RADIUS.full, paddingHorizontal: SPACING[3], paddingVertical: SPACING[1.5] },
  durationText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },
  customDurPanel: {
    borderWidth:       1,
    borderRadius:      RADIUS.lg,
    padding:           SPACING[3],
    gap:               SPACING[2],
    marginTop:         SPACING[1],
  },
  customDurPreview: {
    fontFamily: FONTS.bodyBold,
    fontSize:   FONT_SIZE.base,
    textAlign:  'center',
  },
  wheelRow: {
    flexDirection:  'row',
    alignItems:     'flex-end',
    justifyContent: 'center',
    gap:            SPACING[3],
  },
  wheelCol:   { alignItems: 'center', gap: SPACING[1] },
  wheelLabel: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  wheelBox: {
    width:        72,
    height:       WHEEL_ITEM_H * WHEEL_ROWS,
    borderWidth:  1,
    borderRadius: RADIUS.lg,
    overflow:     'hidden',
  },
  wheelHighlight: {
    position:      'absolute',
    left:          0,
    right:         0,
    height:        WHEEL_ITEM_H,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    zIndex:        1,
  },
  wheelItem: {
    height:         WHEEL_ITEM_H,
    alignItems:     'center',
    justifyContent: 'center',
  },
  wheelItemText: {
    fontSize: FONT_SIZE.base,
  },
  wheelColon: {
    fontFamily:    FONTS.bodyBold,
    fontSize:      FONT_SIZE.xl,
    paddingBottom: WHEEL_ITEM_H + (FONT_SIZE.base / 2),
  },
  customDurDivider: { height: 1, marginVertical: SPACING[1] },
  customDurPresetsLabel: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },

  formActions: { flexDirection: 'row', gap: SPACING[2], marginTop: SPACING[1] },
  btnDelete:   { borderWidth: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[2.5], paddingHorizontal: SPACING[4], alignItems: 'center', justifyContent: 'center' },
  btnCancel:   { borderWidth: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[2.5], paddingHorizontal: SPACING[4], alignItems: 'center', justifyContent: 'center' },
  btnSave:     { flex: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[2.5], alignItems: 'center', justifyContent: 'center' },
  btnText:     { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
});

export default DayPlanScreen;

