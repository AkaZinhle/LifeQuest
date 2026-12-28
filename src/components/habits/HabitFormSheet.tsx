import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  ScrollView, Modal, Pressable, StyleSheet, Platform, Switch, KeyboardAvoidingView,
} from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Q } from '@nozbe/watermelondb';
import { collections } from '../../db';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon, GlassPanel, GoldDivider, IconPicker, SheetTopBar, useSheetDrag } from '../ui';
import { formatMinutes } from '../../utils/timelineLayout';
import type Habit from '../../db/models/Habit';
import type { HabitType } from '../../db/models/Habit';
import type { CreateHabitParams } from '../../hooks/useHabits';
import { FONTS, FONT_SIZE, SPACING, RADIUS } from '../../constants/theme';
import { scheduleNotification, cancelNotification } from '../../services/notifications';
import {
  DEFAULT_SCHEDULE, DAY_LETTERS, buildSchedule, parseSchedule, scheduleSummary, scheduleTypeLabel,
} from '../../utils/habitSchedule';
import type { HabitSchedule, ScheduleType } from '../../utils/habitSchedule';

// ─── Presets ──────────────────────────────────────────────────────────────────
const HABIT_COLORS = [
  '#7C83FD', '#9B79F0', '#72D97A', '#F4C542',
  '#E05C6A', '#4FC3F7', '#FFB74D', '#F06292',
];

const SCHEDULE_TYPES: { id: ScheduleType; label: string; icon: string }[] = [
  { id: 'daily',    label: 'Every day',        icon: 'cool:calendar-check' },
  { id: 'specific', label: 'On specific days', icon: 'cool:calendar-days' },
  { id: 'weekly',   label: 'Times a week',     icon: 'cool:calendar-week' },
  { id: 'monthly',  label: 'Times a month',    icon: 'cool:calendar' },
  { id: 'interval', label: 'Every few days',   icon: 'cool:calendar-sync-corner' },
];

const DAY_ORDER = [0, 1, 2, 3, 4, 5, 6];

const DAY_PRESETS: { label: string; days: number[] }[] = [
  { label: 'Weekdays',  days: [1, 2, 3, 4, 5] },
  { label: 'Weekends',  days: [0, 6] },
  { label: 'Every day', days: [0, 1, 2, 3, 4, 5, 6] },
];

function sameDaySet(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

const TIMER_PRESETS = [
  { label: '5m',  seconds: 300 },
  { label: '10m', seconds: 600 },
  { label: '15m', seconds: 900 },
  { label: '20m', seconds: 1200 },
  { label: '30m', seconds: 1800 },
  { label: '45m', seconds: 2700 },
  { label: '1h',  seconds: 3600 },
];

const REMINDER_PRESETS = [
  { label: '8:00 AM',  time: '08:00' },
  { label: '12:00 PM', time: '12:00' },
  { label: '6:00 PM',  time: '18:00' },
  { label: '8:00 PM',  time: '20:00' },
  { label: '9:00 PM',  time: '21:00' },
];

type TypeOption = { id: HabitType; label: string; icon: string; desc: string };
const TYPE_OPTIONS: TypeOption[] = [
  { id: 'boolean', label: 'Yes / No',  icon: 'cool:check', desc: 'One tap to complete' },
  { id: 'numeric', label: 'Count',     icon: 'cool:hash', desc: 'Track a number (reps, glasses…)' },
  { id: 'timer',   label: 'Timer',     icon: 'cool:timer', desc: 'Track elapsed time' },
];

// ─── Props ────────────────────────────────────────────────────────────────────
interface HabitFormSheetProps {
  visible:    boolean;
  habit?:     Habit | null;
  onSave:     (params: CreateHabitParams) => void;
  onDelete?:  (id: string) => void;
  onClose:    () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────
export function HabitFormSheet({ visible, habit, onSave, onDelete, onClose }: HabitFormSheetProps) {
  const t         = useTheme();
  const isEditing = !!habit;
  const { panHandlers, animatedStyle } = useSheetDrag(visible, onClose);

  const [name,          setName]          = useState('');
  const [isQuit,        setIsQuit]        = useState(false);
  const [icon,          setIcon]          = useState('cool:activity');
  const [color,         setColor]         = useState(HABIT_COLORS[0]);
  const [type,          setType]          = useState<HabitType>('boolean');
  const [target,        setTarget]        = useState('1');
  const [unit,          setUnit]          = useState('');
  const [schedule,      setSchedule]      = useState<HabitSchedule>(DEFAULT_SCHEDULE);
  const [scheduleOpen,  setScheduleOpen]  = useState(false);
  const [reminderTime,  setReminderTime]  = useState('');
  const [showTimePicker,setShowTimePicker]= useState(false);
  const [xpReward,      setXpReward]      = useState('15');

  const [addToDayPlan,    setAddToDayPlan]    = useState(false);
  const [dayPlanTime,     setDayPlanTime]     = useState<number>(-1);
  const [dayPlanDuration, setDayPlanDuration] = useState<number>(30);
  const [showDayPlanPicker, setShowDayPlanPicker] = useState(false);

  useEffect(() => {
    if (habit) {
      setName(habit.name);
      setIsQuit(!!habit.isQuit);
      setIcon(habit.icon);
      setColor(habit.colorHex);
      setType(habit.type);
      setTarget(String(habit.targetValue));
      setUnit(habit.unitLabel);
      
      const rawRule = habit.recurrenceRule || '';
      const match = rawRule.match(/;REMINDER=(\d{1,2}:\d{2})/);
      const baseRule = match ? rawRule.replace(/;REMINDER=\d{1,2}:\d{2}/, '') : rawRule;
      setReminderTime(match ? match[1] : '');
      setSchedule(parseSchedule(baseRule || 'FREQ=DAILY'));
      setScheduleOpen(false);

      setXpReward(String(habit.xpReward));

      const d = new Date();
      const todayString = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      collections.dayPlanEvents
        .query(
          Q.where('todo_id', `habit:${habit.id}`),
          Q.where('event_date', todayString),
        )
        .fetch()
        .then((events) => {
          if (events.length > 0) {
            setAddToDayPlan(true);
            setDayPlanTime(events[0].startTime);
            setDayPlanDuration(events[0].durationMinutes);
          } else {
            setAddToDayPlan(false);
            setDayPlanTime(match ? timeStrToMinutes(match[1]) : -1);
            setDayPlanDuration(habit.type === 'timer' ? Math.max(5, Math.round(habit.targetValue / 60)) : 30);
          }
        })
        .catch(() => {
          setAddToDayPlan(false);
        });
    } else {
      setName(''); setIsQuit(false); setIcon('cool:activity'); setColor(HABIT_COLORS[0]);
      setType('boolean'); setTarget('1'); setUnit('');
      setSchedule(DEFAULT_SCHEDULE); setScheduleOpen(false); setReminderTime(''); setXpReward('15');
      setAddToDayPlan(false);
      setDayPlanTime(-1);
      setDayPlanDuration(30);
    }
  }, [habit, visible]);

// ... inside HabitFormSheet component
  const updateSchedule = (patch: Partial<HabitSchedule>) => {
    setSchedule((prev) => ({ ...prev, ...patch }));
  };

  const toggleDay = (wd: number) => {
    setSchedule((prev) => ({
      ...prev,
      days: prev.days.includes(wd)
        ? prev.days.filter((d) => d !== wd)
        : [...prev.days, wd].sort(),
    }));
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    if (!isQuit && schedule.type === 'specific' && schedule.days.length === 0) return;
    const schedRule = isQuit ? 'FREQ=DAILY' : buildSchedule(schedule);
    const finalRecur = reminderTime ? `${schedRule};REMINDER=${reminderTime}` : schedRule;

    // Convert reminderTime (HH:mm) to Date (build habits only)
    let reminderDate: Date | null = null;
    if (!isQuit && reminderTime) {
       const [h, m] = reminderTime.split(':').map(Number);
       reminderDate = new Date();
       reminderDate.setHours(h, m, 0, 0);
       // If in the past, move to tomorrow
       if (reminderDate < new Date()) reminderDate.setDate(reminderDate.getDate() + 1);
    }

    onSave({
      name:           name.trim(),
      icon,
      colorHex:       color,
      type:           isQuit ? 'boolean' : type,
      targetValue:    isQuit ? 1 : (parseFloat(target) || 1),
      unitLabel:      isQuit ? '' : unit.trim(),
      recurrenceRule: finalRecur,
      xpReward:       parseInt(xpReward) || 15,
      isQuit,
      dayPlan: isQuit ? undefined : {
        addToDay:        addToDayPlan,
        startTime:       dayPlanTime,
        durationMinutes: dayPlanDuration,
      },
    });

    if (!isQuit && reminderDate) {
      await scheduleNotification(name.trim(), 'Time for your habit!', reminderDate, habit?.id ?? 'new-habit');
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
                >
                <Text style={[styles.title, { color: t.accentGold }]}>
                  {isEditing ? 'Edit Habit' : 'New Habit'}
                </Text>
                <GoldDivider margin={SPACING[3]} />

                {/* Build or Quit switch */}
                <View style={[styles.modeSwitch, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}>
                  {([
                    { quit: false, label: 'Build a Habit' },
                    { quit: true,  label: 'Quit a Habit' },
                  ] as const).map((opt) => {
                    const active = isQuit === opt.quit;
                    return (
                      <TouchableOpacity
                        key={opt.label}
                        onPress={() => setIsQuit(opt.quit)}
                        style={[
                          styles.modeOption,
                          active && { backgroundColor: `${color}22`, borderColor: color },
                        ]}
                      >
                        <Text style={[styles.modeText, { color: active ? color : t.textMuted }]}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Name */}
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Habit name…"
                  placeholderTextColor={t.textMuted}
                  style={[styles.nameInput, { color: t.textPrimary, borderColor: color }]}
                  autoFocus={!isEditing}
                  maxLength={50}
                />

                {/* Icon row */}
                <Text style={[styles.label, { color: t.textMuted }]}>Icon</Text>
                <IconPicker value={icon} onChange={setIcon} color={color} />

                {/* Color row */}
                <Text style={[styles.label, { color: t.textMuted }]}>Colour</Text>
                <View style={styles.colorRow}>
                  {HABIT_COLORS.map((c) => (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setColor(c)}
                      style={[
                        styles.colorSwatch,
                        { backgroundColor: c },
                        color === c && styles.colorActive,
                      ]}
                    />
                  ))}
                </View>

                {!isQuit && (<>
                {/* Type */}
                <Text style={[styles.label, { color: t.textMuted }]}>Type</Text>
                {TYPE_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.id}
                    onPress={() => setType(opt.id)}
                    style={[
                      styles.typeOption,
                      {
                        backgroundColor: type === opt.id ? `${color}18` : t.bgCard,
                        borderColor:     type === opt.id ? color : t.bgPanelBorder,
                      },
                    ]}
                  >
                    <AppIcon name={opt.icon} size={18} color={type === opt.id ? color : t.textMuted} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.typeLabel, { color: type === opt.id ? color : t.textPrimary }]}>
                        {opt.label}
                      </Text>
                      <Text style={[styles.typeDesc, { color: t.textMuted }]}>{opt.desc}</Text>
                    </View>
                    {type === opt.id && (
                      <Text style={{ color }}>✓</Text>
                    )}
                  </TouchableOpacity>
                ))}

                {/* Target (timer / numeric) */}
                {type === 'timer' && (
                  <View style={{ gap: SPACING[2] }}>
                    <Text style={[styles.label, { color: t.textMuted }]}>Target Duration</Text>
                    {/* Quick presets */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING[1] }}>
                      {TIMER_PRESETS.map((p) => {
                        const isSelected = parseInt(target, 10) === p.seconds;
                        return (
                          <TouchableOpacity
                            key={p.label}
                            onPress={() => setTarget(String(p.seconds))}
                            style={[
                              styles.recurChip,
                              {
                                backgroundColor: isSelected ? `${color}22` : t.bgCard,
                                borderColor:     isSelected ? color : t.bgPanelBorder,
                                marginRight:     SPACING[2],
                              },
                            ]}
                          >
                            <Text style={[styles.recurText, { color: isSelected ? color : t.textMuted }]}>
                              {p.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    {/* Minutes and Seconds inputs */}
                    <View style={styles.row}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.subLabel, { color: t.textMuted }]}>Minutes</Text>
                        <TextInput
                          value={String(Math.floor((parseInt(target, 10) || 0) / 60))}
                          onChangeText={(minStr) => {
                            const min = parseInt(minStr, 10) || 0;
                            const sec = (parseInt(target, 10) || 0) % 60;
                            setTarget(String(min * 60 + sec));
                          }}
                          keyboardType="numeric"
                          placeholder="0"
                          placeholderTextColor={t.textMuted}
                          style={[styles.smallInput, { color: t.textPrimary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.subLabel, { color: t.textMuted }]}>Seconds</Text>
                        <TextInput
                          value={String((parseInt(target, 10) || 0) % 60)}
                          onChangeText={(secStr) => {
                            const min = Math.floor((parseInt(target, 10) || 0) / 60);
                            const sec = Math.min(59, parseInt(secStr, 10) || 0);
                            setTarget(String(min * 60 + sec));
                          }}
                          keyboardType="numeric"
                          placeholder="0"
                          placeholderTextColor={t.textMuted}
                          style={[styles.smallInput, { color: t.textPrimary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                        />
                      </View>
                    </View>
                  </View>
                )}

                {type === 'numeric' && (
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.label, { color: t.textMuted }]}>Target count</Text>
                      <TextInput
                        value={target}
                        onChangeText={setTarget}
                        keyboardType="numeric"
                        placeholder="10"
                        placeholderTextColor={t.textMuted}
                        style={[styles.smallInput, { color: t.textPrimary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.label, { color: t.textMuted }]}>Unit label</Text>
                      <TextInput
                        value={unit}
                        onChangeText={setUnit}
                        placeholder="reps, glasses…"
                        placeholderTextColor={t.textMuted}
                        style={[styles.smallInput, { color: t.textPrimary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                      />
                    </View>
                  </View>
                )}

                {/* Schedule */}
                <Text style={[styles.label, { color: t.textMuted }]}>Schedule</Text>
                <TouchableOpacity
                  onPress={() => setScheduleOpen((o) => !o)}
                  activeOpacity={0.85}
                  style={[
                    styles.typeOption,
                    {
                      backgroundColor: scheduleOpen ? `${color}18` : t.bgCard,
                      borderColor:     scheduleOpen ? color : t.bgPanelBorder,
                    },
                  ]}
                >
                  <AppIcon
                    name={SCHEDULE_TYPES.find((s) => s.id === schedule.type)?.icon ?? 'cool:calendar'}
                    size={18}
                    color={scheduleOpen ? color : t.textMuted}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.typeLabel, { color: scheduleOpen ? color : t.textPrimary }]}>
                      {scheduleTypeLabel(schedule.type)}
                    </Text>
                    <Text style={[styles.typeDesc, { color: t.textMuted }]}>
                      {scheduleSummary(schedule)}
                    </Text>
                  </View>
                  <AppIcon
                    name={scheduleOpen ? 'cool:chevron-up' : 'cool:chevron-down'}
                    size={16}
                    color={t.textMuted}
                  />
                </TouchableOpacity>

                {scheduleOpen && (
                  <View style={[styles.schedulePanel, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}>
                    {SCHEDULE_TYPES.map((opt) => {
                      const active = schedule.type === opt.id;
                      return (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() => updateSchedule({ type: opt.id })}
                          style={[
                            styles.scheduleOption,
                            {
                              backgroundColor: active ? `${color}18` : t.bgPrimary,
                              borderColor:     active ? color : t.bgPanelBorder,
                            },
                          ]}
                        >
                          <AppIcon name={opt.icon} size={16} color={active ? color : t.textMuted} />
                          <Text style={[styles.scheduleOptionText, { color: active ? color : t.textPrimary }]}>
                            {opt.label}
                          </Text>
                          {active && <Text style={{ color }}>✓</Text>}
                        </TouchableOpacity>
                      );
                    })}

                    {schedule.type === 'specific' && (
                      <View style={[styles.scheduleOptionsBox, { borderColor: t.bgPanelBorder, backgroundColor: t.bgPrimary }]}>
                        <Text style={[styles.subFieldLabel, { color: t.textMuted }]}>Choose days</Text>
                        <View style={styles.dayRow}>
                          {DAY_ORDER.map((wd) => {
                            const selected = schedule.days.includes(wd);
                            return (
                              <TouchableOpacity
                                key={wd}
                                onPress={() => toggleDay(wd)}
                                style={[
                                  styles.dayChip,
                                  {
                                    backgroundColor: selected ? `${color}22` : t.bgCard,
                                    borderColor:     selected ? color : t.bgPanelBorder,
                                  },
                                ]}
                              >
                                <Text style={[styles.dayChipText, { color: selected ? color : t.textMuted }]}>
                                  {DAY_LETTERS[wd]}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        <Text style={[styles.subFieldLabel, { color: t.textMuted, marginTop: SPACING[2] }]}>Presets</Text>
                        <View style={styles.presetRow}>
                          {DAY_PRESETS.map((p) => {
                            const isSelected = sameDaySet(schedule.days, p.days);
                            return (
                              <TouchableOpacity
                                key={p.label}
                                onPress={() => updateSchedule({ days: [...p.days] })}
                                style={[
                                  styles.recurChip,
                                  {
                                    backgroundColor: isSelected ? `${color}22` : t.bgCard,
                                    borderColor:     isSelected ? color : t.bgPanelBorder,
                                  },
                                ]}
                              >
                                <Text style={[styles.recurText, { color: isSelected ? color : t.textMuted }]}>
                                  {p.label}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        {schedule.days.length === 0 && (
                          <Text style={[styles.scheduleHint, { color: t.accentRed }]}>
                            Pick at least one day.
                          </Text>
                        )}
                      </View>
                    )}

                    {schedule.type === 'weekly' && (
                      <CountStepper
                        label="How many times a week"
                        value={schedule.weeklyTimes}
                        min={1}
                        max={7}
                        color={color}
                        onChange={(v) => updateSchedule({ weeklyTimes: v })}
                      />
                    )}

                    {schedule.type === 'monthly' && (
                      <CountStepper
                        label="How many times a month"
                        value={schedule.monthlyTimes}
                        min={1}
                        max={31}
                        color={color}
                        onChange={(v) => updateSchedule({ monthlyTimes: v })}
                      />
                    )}

                    {schedule.type === 'interval' && (
                      <CountStepper
                        label="Repeat every (days)"
                        value={schedule.interval}
                        min={2}
                        max={30}
                        color={color}
                        onChange={(v) => updateSchedule({ interval: v })}
                      />
                    )}
                  </View>
                )}

                {/* Reminder Time */}
                <Text style={[styles.label, { color: t.textMuted }]}>Reminder</Text>
                <View style={{ gap: SPACING[2] }}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {REMINDER_PRESETS.map((p) => {
                      const isSelected = reminderTime === p.time;
                      return (
                        <TouchableOpacity
                          key={p.time}
                          onPress={() => setReminderTime(p.time)}
                          style={[
                            styles.recurChip,
                            {
                              backgroundColor: isSelected ? `${color}22` : t.bgCard,
                              borderColor:     isSelected ? color : t.bgPanelBorder,
                              marginRight:     SPACING[2],
                            },
                          ]}
                        >
                          <Text style={[styles.recurText, { color: isSelected ? color : t.textMuted }]}>
                            {p.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <View style={styles.dateTimeGroup}>
                    <TouchableOpacity
                      style={[styles.dateTimeChip, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard, flex: 1 }]}
                      onPress={() => setShowTimePicker(true)}
                    >
                      <AppIcon name="cool:bell" size={16} color={color} />
                      <Text style={[styles.dateText, { color: reminderTime ? t.textPrimary : t.textMuted }]}>
                        {reminderTime ? `Reminder at ${formatTimeStr(reminderTime)}` : 'Set custom reminder time'}
                      </Text>
                    </TouchableOpacity>

                    {reminderTime ? (
                      <TouchableOpacity
                        style={[styles.clearBtn, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                        onPress={() => setReminderTime('')}
                      >
                        <Text style={{ color: t.textMuted, fontSize: 14 }}>✕</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>

                {showTimePicker && (
                  <DateTimePicker
                    value={reminderDateFromStr(reminderTime)}
                    mode="time"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(event, selectedDate) => {
                      setShowTimePicker(false);
                      if (event.type === 'dismissed' || !selectedDate) return;
                      const h = String(selectedDate.getHours()).padStart(2, '0');
                      const m = String(selectedDate.getMinutes()).padStart(2, '0');
                      setReminderTime(`${h}:${m}`);
                    }}
                  />
                )}

                {/* Add to Day Plan */}
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.label, { color: t.textMuted }]}>Add to Day Plan</Text>
                  <Switch
                    value={addToDayPlan}
                    onValueChange={setAddToDayPlan}
                    trackColor={{ false: t.bgCard, true: color }}
                    thumbColor={addToDayPlan ? '#1A1628' : t.textMuted}
                  />
                </View>

                {addToDayPlan && (
                  <View style={[styles.dayPlanBox, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}>
                    {/* Time selection */}
                    <Text style={[styles.subFieldLabel, { color: t.textMuted }]}>Scheduled Time</Text>
                    <View style={styles.timeStatusBox}>
                      <AppIcon name="cool:clock" size={15} color={color} />
                      <Text style={[styles.dateText, { color: dayPlanTime >= 0 ? t.textPrimary : t.textMuted }]}>
                        {dayPlanTime >= 0 ? formatMinutes(dayPlanTime) : 'Unscheduled (Inbox Tray)'}
                      </Text>
                      <TouchableOpacity
                        style={[styles.smallActionBtn, { borderColor: color, backgroundColor: `${color}22` }]}
                        onPress={() => setShowDayPlanPicker(true)}
                      >
                        <Text style={[styles.smallActionBtnText, { color }]}>Pick Time</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Quick time presets */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: SPACING[1] }}>
                      {[
                        { label: 'Inbox', value: -1 },
                        { label: '8:00 AM', value: 8 * 60 },
                        { label: '12:00 PM', value: 12 * 60 },
                        { label: '2:00 PM', value: 14 * 60 },
                        { label: '6:00 PM', value: 18 * 60 },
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
                                backgroundColor: isSelected ? `${color}22` : t.bgPrimary,
                                borderColor:     isSelected ? color : t.bgPanelBorder,
                              },
                            ]}
                          >
                            <Text style={[styles.smallPresetText, { color: isSelected ? color : t.textMuted }]}>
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
                                backgroundColor: isSelected ? `${color}22` : t.bgPrimary,
                                borderColor:     isSelected ? color : t.bgPanelBorder,
                              },
                            ]}
                          >
                            <Text style={[styles.durationChipText, { color: isSelected ? color : t.textMuted }]}>
                              {dur >= 60 ? `${dur / 60}h` : `${dur}m`}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}

                {showDayPlanPicker && (
                  <DateTimePicker
                    value={minutesToDate(dayPlanTime >= 0 ? dayPlanTime : 8 * 60)}
                    mode="time"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(event, selectedDate) => {
                      setShowDayPlanPicker(false);
                      if (event.type === 'dismissed' || !selectedDate) return;
                      setDayPlanTime(selectedDate.getHours() * 60 + selectedDate.getMinutes());
                    }}
                  />
                )}

                </>)}

                {/* XP reward */}
                <View style={styles.row}>
                  <Text style={[styles.label, { color: t.textMuted, flex: 1 }]}>XP reward</Text>
                  <TextInput
                    value={xpReward}
                    onChangeText={setXpReward}
                    keyboardType="numeric"
                    style={[styles.smallInput, { color: t.accentGold, borderColor: t.accentGoldDim, backgroundColor: t.bgCard, width: 70, textAlign: 'center' }]}
                  />
                </View>

                <GoldDivider margin={SPACING[4]} />
                <View style={styles.actions}>
                  {isEditing && onDelete && (
                    <TouchableOpacity
                      onPress={() => { onDelete(habit!.id); onClose(); }}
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
                    style={[styles.btnSave, { backgroundColor: color, opacity: name.trim() ? 1 : 0.5 }]}
                  >
                    <Text style={[styles.btnText, { color: '#1A1628' }]}>
                      {isEditing ? 'Confirm' : 'Add Habit'}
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

function CountStepper({
  label, value, min, max, color, onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  color: string;
  onChange: (value: number) => void;
}) {
  const t = useTheme();
  return (
    <View style={[styles.stepperBox, { borderColor: t.bgPanelBorder, backgroundColor: t.bgPrimary }]}>
      <Text style={[styles.subFieldLabel, { color: t.textMuted, flex: 1 }]}>{label}</Text>
      <TouchableOpacity
        onPress={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        style={[
          styles.stepBtn,
          { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard, opacity: value <= min ? 0.4 : 1 },
        ]}
      >
        <AppIcon name="cool:minus" size={14} color={color} />
      </TouchableOpacity>
      <Text style={[styles.stepValue, { color: t.textPrimary }]}>{value}</Text>
      <TouchableOpacity
        onPress={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        style={[
          styles.stepBtn,
          { borderColor: color, backgroundColor: `${color}22`, opacity: value >= max ? 0.4 : 1 },
        ]}
      >
        <AppIcon name="cool:plus" size={14} color={color} />
      </TouchableOpacity>
    </View>
  );
}

function reminderDateFromStr(timeStr: string): Date {
  const d = new Date();
  if (!timeStr) {
    d.setHours(9, 0, 0, 0);
    return d;
  }
  const [h, m] = timeStr.split(':').map((n) => parseInt(n, 10) || 0);
  d.setHours(h, m, 0, 0);
  return d;
}

function timeStrToMinutes(timeStr: string): number {
  if (!timeStr) return -1;
  const [h, m] = timeStr.split(':').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

function minutesToDate(minutes: number): Date {
  const d = new Date();
  if (minutes < 0) {
    d.setHours(8, 0, 0, 0);
  } else {
    d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  }
  return d;
}

function formatTimeStr(timeStr: string): string {
  const d = reminderDateFromStr(timeStr);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

const styles = StyleSheet.create({
  scrim:     { flex: 1, justifyContent: 'flex-end' },
  sheetWrap: {
    margin:       SPACING[3],
    marginBottom: Platform.OS === 'ios' ? SPACING[6] : SPACING[4],
    flex: 1,
    maxHeight:    '88%',
  },
  handle:    { alignItems: 'center', paddingTop: SPACING[2] },
  handleBar: { width: 40, height: 4, borderRadius: RADIUS.full },
  content:   { padding: SPACING[5], gap: SPACING[3] },
  title:     { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.xl, letterSpacing: 1 },
  modeSwitch: {
    flexDirection:  'row',
    borderWidth:    1,
    borderRadius:   RADIUS.full,
    padding:        3,
    gap:            3,
  },
  modeOption: {
    flex:              1,
    borderWidth:       1,
    borderColor:       'transparent',
    borderRadius:      RADIUS.full,
    paddingVertical:   SPACING[2],
    alignItems:        'center',
    justifyContent:    'center',
  },
  modeText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
  label:     { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs, letterSpacing: 1.5, textTransform: 'uppercase' },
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
  nameInput: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.lg, borderBottomWidth: 2, paddingVertical: SPACING[2] },
  colorRow:  { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2] },
  colorSwatch: { width: 32, height: 32, borderRadius: RADIUS.full },
  colorActive: { borderWidth: 3, borderColor: '#fff' },
  typeOption: { flexDirection: 'row', alignItems: 'center', gap: SPACING[3], borderWidth: 1, borderRadius: RADIUS.lg, padding: SPACING[3] },
  typeLabel: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
  typeDesc:  { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs, marginTop: 2 },
  subLabel:  { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs, marginBottom: 4 },
  row:       { flexDirection: 'row', alignItems: 'flex-end', gap: SPACING[3] },
  smallInput: { borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: SPACING[3], paddingVertical: SPACING[2], fontFamily: FONTS.mono, fontSize: FONT_SIZE.base },
  schedulePanel: {
    borderWidth:    1,
    borderRadius:   RADIUS.lg,
    padding:        SPACING[3],
    gap:            SPACING[2],
  },
  scheduleOption: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[2.5],
    borderWidth:       1,
    borderRadius:      RADIUS.lg,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2],
  },
  scheduleOptionText: {
    flex:       1,
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
  scheduleOptionsBox: {
    borderWidth:    1,
    borderRadius:   RADIUS.lg,
    padding:        SPACING[3],
  },
  scheduleHint: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    marginTop:  SPACING[2],
  },
  dayRow: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    marginTop:      SPACING[1.5],
  },
  dayChip: {
    width:          36,
    height:         36,
    borderRadius:   RADIUS.full,
    borderWidth:    1,
    alignItems:     'center',
    justifyContent: 'center',
  },
  dayChipText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           SPACING[2],
    marginTop:     SPACING[1.5],
  },
  stepperBox: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[2],
    borderWidth:       1,
    borderRadius:      RADIUS.lg,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2],
  },
  stepBtn: {
    width:          32,
    height:         32,
    borderRadius:   RADIUS.full,
    borderWidth:    1,
    alignItems:     'center',
    justifyContent: 'center',
  },
  stepValue: {
    fontFamily: FONTS.monoBold,
    fontSize:   FONT_SIZE.base,
    minWidth:   24,
    textAlign:  'center',
  },
  recurRow:  { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2] },
  recurChip: { borderWidth: 1, borderRadius: RADIUS.full, paddingHorizontal: SPACING[3], paddingVertical: SPACING[1] },
  recurText: { fontFamily: FONTS.body, fontSize: FONT_SIZE.sm },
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
  actions:   { flexDirection: 'row', gap: SPACING[2] },
  btnDelete: {
    borderWidth:       1,
    borderRadius:      RADIUS.xl,
    paddingVertical:   SPACING[3],
    paddingHorizontal: SPACING[4],
    alignItems:        'center',
    justifyContent:    'center',
  },
  btnCancel: { flex: 1, borderWidth: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[3], alignItems: 'center', justifyContent: 'center' },
  btnSave:   { flex: 2, borderRadius: RADIUS.xl, paddingVertical: SPACING[3], alignItems: 'center', justifyContent: 'center' },
  btnText:   { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
});

export default HabitFormSheet;
