import React, { useMemo, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, Modal, Pressable, TextInput, Platform,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring,
  FadeIn, SlideInDown, SlideOutDown,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { GlassPanel, GoldDivider } from '../ui';
import { FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW } from '../../constants/theme';
import type CalendarEvent from '../../db/models/CalendarEvent';
import type CalendarLayer from '../../db/models/CalendarLayer';
import type { CreateEventParams } from '../../hooks/useCalendar';

// ─── Month grid helpers ───────────────────────────────────────────────────────
function buildMonthGrid(year: number, month: number): (string | null)[][] {
  const firstDay  = new Date(year, month - 1, 1).getDay();  // 0 = Sun
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (string | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => {
      const d = i + 1;
      return `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }),
  ];
  // Pad to complete weeks
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatEventTime(date: Date, isAllDay: boolean): string {
  if (isAllDay) return 'All day';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

// ─── Event detail sheet ───────────────────────────────────────────────────────
function EventFormSheet({
  visible,
  event,
  layers,
  defaultDate,
  onSave,
  onDelete,
  onClose,
}: {
  visible:     boolean;
  event?:      CalendarEvent | null;
  layers:      CalendarLayer[];
  defaultDate: string;
  onSave:      (params: CreateEventParams) => void;
  onDelete?:   (id: string) => void;
  onClose:     () => void;
}) {
  const t         = useTheme();
  const isEditing = !!event;
  const [title,     setTitle]    = React.useState('');
  const [notes,     setNotes]    = React.useState('');
  const [layerId,   setLayerId]  = React.useState(layers[0]?.id ?? '');
  const [isAllDay,  setIsAllDay] = React.useState(true);
  const [startTime, setStartTime] = React.useState('09:00');
  const [endTime,   setEndTime]   = React.useState('10:00');

  React.useEffect(() => {
    if (event) {
      setTitle(event.title);
      setNotes(event.notes ?? '');
      setLayerId(event.layerId);
      setIsAllDay(event.isAllDay);
    } else {
      setTitle(''); setNotes('');
      setLayerId(layers[0]?.id ?? '');
      setIsAllDay(true);
    }
  }, [event, visible]);

  const activeLayer = layers.find((l) => l.id === layerId);

  const handleSave = () => {
    if (!title.trim() || !layerId) return;
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    const [y, mo, d] = defaultDate.split('-').map(Number);
    const startAt = isAllDay ? new Date(y, mo - 1, d) : new Date(y, mo - 1, d, sh, sm);
    const endAt   = isAllDay ? new Date(y, mo - 1, d, 23, 59) : new Date(y, mo - 1, d, eh, em);
    onSave({ layerId, title: title.trim(), notes: notes.trim(), startAt, endAt, isAllDay });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.scrim, { backgroundColor: 'rgba(10,10,25,0.75)' }]} onPress={onClose}>
        <Animated.View
          entering={SlideInDown.springify().damping(22)}
          exiting={SlideOutDown.duration(200)}
          style={styles.formWrap}
        >
          <Pressable style={{ maxHeight: '100%' }}>
            <GlassPanel padding={false} radius={24} accentBorder style={{ maxHeight: '100%' }}>
              <View style={styles.handle}><View style={[styles.handleBar, { backgroundColor: t.bgPanelBorder }]} /></View>
              <ScrollView
                contentContainerStyle={styles.formContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={true}
              >
                <Text style={[styles.formTitle, { color: activeLayer?.colorHex ?? t.accentGold }]}>
                  {isEditing ? 'Edit Event' : 'New Event'}
                </Text>
                <GoldDivider margin={SPACING[3]} />

                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Event title"
                  placeholderTextColor={t.textMuted}
                  style={[styles.titleInput, { color: t.textPrimary, borderColor: activeLayer?.colorHex ?? t.accentGold }]}
                  autoFocus={!isEditing}
                  maxLength={80}
                />

                {/* Layer picker */}
                <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Calendar</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {layers.map((l) => (
                    <TouchableOpacity
                      key={l.id}
                      onPress={() => setLayerId(l.id)}
                      style={[
                        styles.layerChip,
                        {
                          backgroundColor: layerId === l.id ? `${l.colorHex}22` : t.bgCard,
                          borderColor:     layerId === l.id ? l.colorHex : t.bgPanelBorder,
                        },
                      ]}
                    >
                      <View style={[styles.layerDot, { backgroundColor: l.colorHex }]} />
                      <Text style={[styles.layerChipText, { color: layerId === l.id ? l.colorHex : t.textMuted }]}>
                        {l.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* All day toggle */}
                <TouchableOpacity
                  onPress={() => setIsAllDay(!isAllDay)}
                  style={[styles.allDayRow, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                >
                  <Text style={[styles.allDayLabel, { color: t.textPrimary }]}>All Day</Text>
                  <View style={[styles.toggle, { backgroundColor: isAllDay ? t.accentGold : t.bgCard, borderColor: t.bgPanelBorder }]}>
                    <View style={[styles.toggleKnob, { backgroundColor: isAllDay ? '#1A1628' : t.textMuted, transform: [{ translateX: isAllDay ? 14 : 0 }] }]} />
                  </View>
                </TouchableOpacity>

                {/* Time pickers (when not all-day) */}
                {!isAllDay && (
                  <View style={styles.timeRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Start</Text>
                      <TextInput
                        value={startTime}
                        onChangeText={setStartTime}
                        placeholder="09:00"
                        style={[styles.timeInput, { color: t.textPrimary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.fieldLabel, { color: t.textMuted }]}>End</Text>
                      <TextInput
                        value={endTime}
                        onChangeText={setEndTime}
                        placeholder="10:00"
                        style={[styles.timeInput, { color: t.textPrimary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                      />
                    </View>
                  </View>
                )}

                {/* Notes */}
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Add notes…"
                  placeholderTextColor={t.textMuted}
                  style={[styles.notesInput, { color: t.textSecondary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                  multiline
                  numberOfLines={2}
                />

                <GoldDivider margin={SPACING[3]} />
                <View style={styles.formActions}>
                  {isEditing && onDelete && (
                    <TouchableOpacity onPress={() => { onDelete(event!.id); onClose(); }} style={[styles.btnDel, { borderColor: t.accentRed }]}>
                      <Text style={[styles.btnTxt, { color: t.accentRed }]}>Delete</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={onClose} style={[styles.btnCancel, { borderColor: t.bgPanelBorder }]}>
                    <Text style={[styles.btnTxt, { color: t.textMuted }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSave}
                    style={[styles.btnSave, { backgroundColor: activeLayer?.colorHex ?? t.accentGold, opacity: title.trim() ? 1 : 0.5 }]}
                  >
                    <Text style={[styles.btnTxt, { color: '#1A1628' }]}>{isEditing ? 'Confirm' : 'Add Event'}</Text>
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

// ─── Props ────────────────────────────────────────────────────────────────────
interface CalendarViewProps {
  activeYear:     number;
  activeMonth:    number;
  selectedDate:   string | null;
  dotMap:         Record<string, string[]>;
  layers:         CalendarLayer[];
  eventsForDate:  (d: string) => CalendarEvent[];
  onSelectDate:   (d: string) => void;
  onMonthChange:  (year: number, month: number) => void;
  onCreateEvent:  (params: CreateEventParams) => void;
  onUpdateEvent:  (id: string, params: Partial<CreateEventParams>) => void;
  onDeleteEvent:  (id: string) => void;
}

// ─── CalendarView ─────────────────────────────────────────────────────────────
export function CalendarView({
  activeYear, activeMonth, selectedDate,
  dotMap, layers, eventsForDate,
  onSelectDate, onMonthChange,
  onCreateEvent, onUpdateEvent, onDeleteEvent,
}: CalendarViewProps) {
  const t      = useTheme();
  const today  = todayStr();
  const grid   = useMemo(() => buildMonthGrid(activeYear, activeMonth), [activeYear, activeMonth]);
  const [formOpen,    setFormOpen]    = React.useState(false);
  const [editingEv,   setEditingEv]   = React.useState<CalendarEvent | null>(null);
  const selectedEvents = selectedDate ? eventsForDate(selectedDate) : [];

  const layerById = useMemo(() => {
    const map: Record<string, CalendarLayer> = {};
    for (const l of layers) map[l.id] = l;
    return map;
  }, [layers]);

  const prevMonth = () => {
    if (activeMonth === 1) onMonthChange(activeYear - 1, 12);
    else onMonthChange(activeYear, activeMonth - 1);
  };
  const nextMonth = () => {
    if (activeMonth === 12) onMonthChange(activeYear + 1, 1);
    else onMonthChange(activeYear, activeMonth + 1);
  };

  return (
    <View style={styles.root}>
      {/* Month header */}
      <View style={[styles.monthHeader, { borderBottomColor: t.bgPanelBorder }]}>
        <TouchableOpacity onPress={prevMonth} style={styles.navBtn}>
          <Text style={[styles.navArrow, { color: t.textMuted }]}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.monthTitle, { color: t.textPrimary }]}>
          {MONTH_NAMES[activeMonth - 1]} {activeYear}
        </Text>
        <TouchableOpacity onPress={nextMonth} style={styles.navBtn}>
          <Text style={[styles.navArrow, { color: t.textMuted }]}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => { setEditingEv(null); setFormOpen(true); }}
          style={[styles.addEventBtn, { borderColor: t.bgPanelBorder }]}
        >
          <Text style={{ color: t.accentGold, fontSize: 18, lineHeight: 20 }}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Weekday labels */}
      <View style={styles.weekdayRow}>
        {WEEKDAY_LABELS.map((d) => (
          <Text key={d} style={[styles.weekdayLabel, { color: t.textMuted }]}>{d}</Text>
        ))}
      </View>

      {/* Month grid */}
      <View style={styles.grid}>
        {grid.map((week, wi) => (
          <View key={wi} style={styles.week}>
            {week.map((dateStr, di) => {
              if (!dateStr) return <View key={di} style={styles.cell} />;
              const isToday    = dateStr === today;
              const isSelected = dateStr === selectedDate;
              const dots       = dotMap[dateStr] ?? [];
              const day        = parseInt(dateStr.split('-')[2]);
              return (
                <TouchableOpacity
                  key={di}
                  onPress={() => onSelectDate(dateStr)}
                  style={styles.cell}
                  activeOpacity={0.7}
                >
                  {/* Selection ring */}
                  {isSelected && (
                    <View style={[styles.selectionRing, { borderColor: t.accentGold }]} />
                  )}
                  {/* Today fill */}
                  {isToday && !isSelected && (
                    <View style={[styles.todayBg, { backgroundColor: `${t.interactive}30` }]} />
                  )}
                  <Text style={[
                    styles.dayNum,
                    { color: isSelected ? t.accentGold : isToday ? t.interactive : t.textPrimary },
                    isSelected && { fontFamily: FONTS.bodySemiBold },
                  ]}>
                    {day}
                  </Text>
                  {/* Event dots (max 3) */}
                  {dots.length > 0 && (
                    <View style={styles.dots}>
                      {dots.slice(0, 3).map((color, i) => (
                        <View key={i} style={[styles.dot, { backgroundColor: color }]} />
                      ))}
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* Selected day events */}
      {selectedDate && (
        <View style={[styles.dayPanel, { borderTopColor: t.bgPanelBorder }]}>
          <Text style={[styles.dayPanelTitle, { color: t.textPrimary }]}>
            {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </Text>

          {selectedEvents.length === 0 ? (
            <Text style={[styles.noEventsText, { color: t.textMuted }]}>
              No events · tap + to add one
            </Text>
          ) : (
            <ScrollView style={styles.eventList} showsVerticalScrollIndicator={false}>
              {selectedEvents.map((ev) => {
                const layer = layerById[ev.layerId];
                return (
                  <TouchableOpacity
                    key={ev.id}
                    onPress={() => { setEditingEv(ev); setFormOpen(true); }}
                    style={[
                      styles.eventRow,
                      {
                        backgroundColor:  t.bgCard,
                        borderColor:      t.bgPanelBorder,
                        borderLeftColor:  layer?.colorHex ?? t.interactive,
                      },
                    ]}
                  >
                    <View style={styles.eventMain}>
                      <Text style={[styles.eventTitle, { color: t.textPrimary }]} numberOfLines={1}>
                        {ev.title}
                      </Text>
                      <Text style={[styles.eventMeta, { color: t.textMuted }]}>
                        {formatEventTime(ev.startAt, ev.isAllDay)}
                        {layer ? ` · ${layer.name}` : ''}
                      </Text>
                    </View>
                    <View style={[styles.eventDot, { backgroundColor: layer?.colorHex ?? t.interactive }]} />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>
      )}

      {/* Event form */}
      <EventFormSheet
        visible={formOpen}
        event={editingEv}
        layers={layers}
        defaultDate={selectedDate ?? today}
        onSave={editingEv
          ? (p) => onUpdateEvent(editingEv.id, p)
          : onCreateEvent
        }
        onDelete={onDeleteEvent}
        onClose={() => { setFormOpen(false); setEditingEv(null); }}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const CELL_SIZE = '14.28%';

const styles = StyleSheet.create({
  root: { flex: 1 },
  monthHeader: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: SPACING[3], paddingVertical: SPACING[2],
    borderBottomWidth: 1,
  },
  navBtn:     { padding: SPACING[2] },
  navArrow:   { fontSize: 22, fontWeight: '600' },
  monthTitle: { flex: 1, fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.base, textAlign: 'center', letterSpacing: 1 },
  addEventBtn: {
    width: 30, height: 30, borderRadius: RADIUS.md, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  weekdayRow: { flexDirection: 'row', paddingVertical: SPACING[1] },
  weekdayLabel: { flex: 1, textAlign: 'center', fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },
  grid:   { paddingHorizontal: SPACING[1] },
  week:   { flexDirection: 'row' },
  cell: {
    flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 2, position: 'relative',
  },
  selectionRing: {
    position: 'absolute', width: 32, height: 32, borderRadius: 16,
    borderWidth: 1.5, top: '50%', left: '50%',
    marginLeft: -16, marginTop: -16,
  },
  todayBg: {
    position: 'absolute', width: 30, height: 30, borderRadius: 15,
    top: '50%', left: '50%', marginLeft: -15, marginTop: -15,
  },
  dayNum: { fontFamily: FONTS.body, fontSize: FONT_SIZE.sm, zIndex: 1 },
  dots:   { flexDirection: 'row', gap: 2, marginTop: 2 },
  dot:    { width: 4, height: 4, borderRadius: RADIUS.full },

  dayPanel: {
    borderTopWidth: 1, paddingHorizontal: SPACING[4],
    paddingTop: SPACING[3], flex: 1,
  },
  dayPanelTitle: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base, marginBottom: SPACING[2] },
  noEventsText:  { fontFamily: FONTS.body, fontSize: FONT_SIZE.sm, marginTop: SPACING[2] },
  eventList:     { flex: 1 },
  eventRow: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderLeftWidth: 3, borderRadius: RADIUS.lg,
    padding: SPACING[3], gap: SPACING[2], marginBottom: SPACING[2],
  },
  eventMain: { flex: 1, gap: 2 },
  eventTitle:  { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm },
  eventMeta:   { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs },
  eventDot:    { width: 8, height: 8, borderRadius: RADIUS.full, flexShrink: 0 },

  // Form
  scrim:    { flex: 1, justifyContent: 'flex-end' },
  formWrap: {
    margin:       SPACING[3],
    marginBottom: Platform.OS === 'ios' ? SPACING[6] : SPACING[4],
    maxHeight:    '88%',
  },
  handle:   { alignItems: 'center', paddingTop: SPACING[2] },
  handleBar: { width: 40, height: 4, borderRadius: RADIUS.full },
  formContent: { padding: SPACING[5], gap: SPACING[3] },
  formTitle:  { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.xl, letterSpacing: 1 },
  fieldLabel: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs, letterSpacing: 1.5, textTransform: 'uppercase' },
  titleInput: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.lg, borderBottomWidth: 2, paddingVertical: SPACING[2] },
  layerChip: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING[1],
    borderWidth: 1, borderRadius: RADIUS.full,
    paddingHorizontal: SPACING[3], paddingVertical: SPACING[1], marginRight: SPACING[2],
  },
  layerDot:      { width: 8, height: 8, borderRadius: RADIUS.full },
  layerChipText: { fontFamily: FONTS.body, fontSize: FONT_SIZE.sm },
  allDayRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: SPACING[4], paddingVertical: SPACING[3],
  },
  allDayLabel: { fontFamily: FONTS.body, fontSize: FONT_SIZE.base },
  toggle: {
    width: 38, height: 22, borderRadius: 11, borderWidth: 1,
    justifyContent: 'center', paddingHorizontal: 2,
  },
  toggleKnob: {
    width: 16, height: 16, borderRadius: 8,
  },
  timeRow:   { flexDirection: 'row', gap: SPACING[4] },
  timeInput: {
    fontFamily: FONTS.mono, fontSize: FONT_SIZE.base,
    borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: SPACING[3], paddingVertical: SPACING[2],
  },
  notesInput: {
    fontFamily: FONTS.body, fontSize: FONT_SIZE.base,
    borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: SPACING[3], paddingVertical: SPACING[3],
    minHeight: 60, textAlignVertical: 'top',
  },
  formActions: { flexDirection: 'row', gap: SPACING[2] },
  btnDel:    { borderWidth: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[2], paddingHorizontal: SPACING[4], alignItems: 'center' },
  btnCancel: { borderWidth: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[2], paddingHorizontal: SPACING[4], alignItems: 'center' },
  btnSave:   { flex: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[3], alignItems: 'center' },
  btnTxt:    { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
});

export default CalendarView;
