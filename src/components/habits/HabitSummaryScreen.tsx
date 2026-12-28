import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, TextInput,
  StyleSheet, useWindowDimensions,
} from 'react-native';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon, GlassPanel } from '../ui';
import { useHabitSummary } from '../../hooks/useHabitSummary';
import {
  parseSchedule, scheduleSummary, scheduleTypeLabel, isScheduledOn,
} from '../../utils/habitSchedule';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
} from '../../constants/theme';
import type Habit from '../../db/models/Habit';

// ─── Props ────────────────────────────────────────────────────────────────────
interface HabitSummaryScreenProps {
  habitId:  string;
  onBack:   () => void;
  onEdit:   (habit: Habit) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// ─── Date helpers ─────────────────────────────────────────────────────────────
function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function todayStr(): string {
  return ymd(new Date());
}
function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
function formatLongDate(s: string): string {
  return parseYmd(s).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}

// ─── Component ────────────────────────────────────────────────────────────────
export function HabitSummaryScreen({ habitId, onBack, onEdit }: HabitSummaryScreenProps) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const { habit, loading, logs, toggleDay, setDayNote } = useHabitSummary(habitId);

  const now = new Date();
  const currentYear  = now.getFullYear();
  const currentMonth = now.getMonth();
  const today        = todayStr();

  const [year,         setYear]         = useState(currentYear);
  const [selectedDate, setSelectedDate] = useState(today);
  const [noteDraft,    setNoteDraft]    = useState('');
  const [noteSaved,    setNoteSaved]    = useState(false);

  const scrollRef = useRef<ScrollView>(null);

  // Layout sizes for the horizontal month strip
  const cardWidth = Math.min(width - SPACING[4] * 2, 340);
  const innerPad  = SPACING[3];
  const cellSize  = Math.floor((cardWidth - innerPad * 2) / 7);
  const snapGap   = SPACING[3];

  // Close the screen if the habit was deleted
  useEffect(() => {
    if (!loading && !habit) onBack();
  }, [loading, habit, onBack]);

  // Sync the note draft when the selected day changes (or logs finish loading)
  useEffect(() => {
    setNoteDraft(logs[selectedDate]?.note ?? '');
    setNoteSaved(false);
  }, [selectedDate, loading]);

  // Keep latest values for save-on-leave
  const noteDraftRef = useRef(noteDraft);
  noteDraftRef.current = noteDraft;
  const selectedRef = useRef(selectedDate);
  selectedRef.current = selectedDate;
  const logsRef = useRef(logs);
  logsRef.current = logs;

  // Save a pending note when leaving the screen
  useEffect(() => () => {
    const d = selectedRef.current;
    const draft = noteDraftRef.current;
    if (draft.trim() !== (logsRef.current[d]?.note ?? '').trim()) {
      setDayNote(d, draft);
    }
  }, [setDayNote]);

  // Scroll the month strip to the current month (current year) or to January
  const scrollToMonth = useCallback((monthIndex: number) => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ x: monthIndex * (cardWidth + snapGap), animated: false });
    });
  }, [cardWidth, snapGap]);

  useEffect(() => {
    scrollToMonth(year === currentYear ? currentMonth : 0);
  }, [year, currentYear, currentMonth, scrollToMonth]);

  // ── Derived stats ──────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const rule = habit?.recurrenceRule ?? 'FREQ=DAILY';
    const yearPrefix = `${year}-`;
    let completedInYear = 0;
    for (const [dateStr, log] of Object.entries(logs)) {
      if (log.isComplete && dateStr.startsWith(yearPrefix)) completedInYear += 1;
    }

    // How many scheduled days have passed in the selected year (up to today)
    let scheduledSoFar = 0;
    const lastDay = year === currentYear
      ? new Date(currentYear, currentMonth, now.getDate())
      : (year < currentYear ? new Date(year, 11, 31) : null);
    if (lastDay) {
      const cursor = new Date(year, 0, 1);
      while (cursor <= lastDay) {
        if (isScheduledOn(ymd(cursor), rule)) scheduledSoFar += 1;
        cursor.setDate(cursor.getDate() + 1);
      }
    }
    const rate = scheduledSoFar > 0
      ? Math.min(100, Math.round((completedInYear / scheduledSoFar) * 100))
      : 0;

    return { completedInYear, scheduledSoFar, rate };
  }, [logs, year, habit?.recurrenceRule, currentYear, currentMonth, now.getDate()]);

  if (!habit) {
    return (
      <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
        <TouchableOpacity onPress={onBack} style={styles.backRow}>
          <AppIcon name="cool:arrow-left" size={18} color={t.textPrimary} />
          <Text style={[styles.backText, { color: t.textPrimary }]}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const accent = habit.colorHex;
  const schedule = parseSchedule(habit.recurrenceRule);

  // ── Day tap: save pending note, select the day, toggle completion ──────────
  const handleSelectDay = async (dateStr: string) => {
    if (dateStr === selectedDate) {
      await toggleDay(dateStr);
      return;
    }
    const prevDate = selectedDate;
    const draft = noteDraft;
    if (draft.trim() !== (logs[prevDate]?.note ?? '').trim()) {
      await setDayNote(prevDate, draft);
    }
    setSelectedDate(dateStr);
    await toggleDay(dateStr);
  };

  const handleToggleSelected = async () => {
    await toggleDay(selectedDate);
  };

  const handleSaveNote = async () => {
    await setDayNote(selectedDate, noteDraft);
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 1800);
  };

  const handleJumpToday = () => {
    setYear(currentYear);
    setSelectedDate(today);
    // On the current year the effect scrolls to the current month; if the year
    // did not change, scroll directly.
    if (year === currentYear) scrollToMonth(currentMonth);
  };

  // ── Month card ─────────────────────────────────────────────────────────────
  const renderMonth = (monthIndex: number) => {
    const firstWeekday = new Date(year, monthIndex, 1).getDay();
    const daysInMonth  = new Date(year, monthIndex + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);

    return (
      <View
        key={monthIndex}
        style={[
          styles.monthCard,
          { width: cardWidth, backgroundColor: t.bgCard, borderColor: t.bgPanelBorder },
          SHADOW.sm,
        ]}
      >
        <Text style={[styles.monthTitle, { color: t.textPrimary }]}>
          {MONTH_NAMES[monthIndex]} {year}
        </Text>

        <View style={[styles.weekHeader, { width: cellSize * 7 }]}>
          {DAY_HEADERS.map((d, i) => (
            <Text key={i} style={[styles.weekHeaderText, { color: t.textMuted, width: cellSize }]}>
              {d}
            </Text>
          ))}
        </View>

        <View style={[styles.grid, { width: cellSize * 7 }]}>
          {cells.map((day, idx) => {
            if (day === null) {
              return <View key={idx} style={{ width: cellSize, height: cellSize + 5 }} />;
            }
            const dateStr = ymd(new Date(year, monthIndex, day));
            const log = logs[dateStr];
            const completed = !!log?.isComplete;
            const hasNote = !!(log?.note && log.note.length > 0);
            const isToday = dateStr === today;
            const isSelected = dateStr === selectedDate;
            const isFuture = dateStr > today;
            const scheduled = isScheduledOn(dateStr, habit.recurrenceRule);
            const circleSize = cellSize - 8;

            return (
              <TouchableOpacity
                key={idx}
                disabled={isFuture}
                activeOpacity={0.7}
                onPress={() => handleSelectDay(dateStr)}
                style={[styles.cell, { width: cellSize, height: cellSize + 5 }]}
              >
                <View
                  style={[
                    styles.dayCircle,
                    {
                      width: circleSize,
                      height: circleSize,
                      borderRadius: circleSize / 2,
                      backgroundColor: completed
                        ? accent
                        : scheduled && !isFuture
                          ? `${accent}18`
                          : 'transparent',
                      borderColor: isSelected ? t.accentGold : isToday ? accent : 'transparent',
                      borderWidth: isSelected || isToday ? 1.5 : 0,
                      opacity: isFuture ? 0.3 : 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: completed ? '#1A1628' : t.textSecondary,
                      fontFamily: completed ? FONTS.bodyBold : FONTS.body,
                      fontSize: FONT_SIZE.xs,
                    }}
                  >
                    {day}
                  </Text>
                </View>
                {hasNote && (
                  <View style={[styles.noteDot, { backgroundColor: isSelected ? t.accentGold : accent }]} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  const selectedLog = logs[selectedDate];
  const selectedComplete = !!selectedLog?.isComplete;

  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: t.bgPanelBorder }]}>
        <TouchableOpacity onPress={onBack} style={styles.backRow} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <AppIcon name="cool:arrow-left" size={18} color={t.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <AppIcon name={habit.icon || 'cool:activity'} size={18} color={accent} />
          <Text style={[styles.headerTitle, { color: t.textPrimary }]} numberOfLines={1}>
            {habit.name}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => onEdit(habit)}
          style={[styles.editBtn, { borderColor: accent, backgroundColor: `${accent}22` }]}
          activeOpacity={0.8}
        >
          <AppIcon name="cool:pencil" size={14} color={accent} />
          <Text style={[styles.editBtnText, { color: accent }]}>Edit</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Schedule */}
        <GlassPanel noBlur style={styles.scheduleCard} padding={SPACING[3]}>
          <View style={[styles.scheduleIcon, { backgroundColor: `${accent}22` }]}>
            <AppIcon name="cool:calendar" size={16} color={accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.scheduleLabel, { color: t.textMuted }]}>Schedule</Text>
            <Text style={[styles.scheduleMain, { color: t.textPrimary }]}>
              {scheduleTypeLabel(schedule.type)}
            </Text>
            <Text style={[styles.scheduleSub, { color: t.textSecondary }]}>
              {scheduleSummary(schedule)}
            </Text>
          </View>
        </GlassPanel>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}>
            <AppIcon name="cool:flame" size={14} color={accent} />
            <Text style={[styles.statValue, { color: accent }]}>{habit.currentStreak}d</Text>
            <Text style={[styles.statLabel, { color: t.textMuted }]}>
              {habit.isQuit ? 'Current days off' : 'Current streak'}
            </Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}>
            <AppIcon name="cool:trophy" size={14} color={t.accentGold} />
            <Text style={[styles.statValue, { color: t.accentGold }]}>{habit.longestStreak}d</Text>
            <Text style={[styles.statLabel, { color: t.textMuted }]}>Longest streak</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}>
            <AppIcon name="cool:calendar-check" size={14} color={t.interactive} />
            <Text style={[styles.statValue, { color: t.textPrimary }]}>{stats.completedInYear}</Text>
            <Text style={[styles.statLabel, { color: t.textMuted }]}>Done in {year}</Text>
          </View>
        </View>

        {/* Year strip header */}
        <View style={styles.yearHeader}>
          <TouchableOpacity onPress={() => setYear((y) => y - 1)} style={styles.yearArrow} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <AppIcon name="cool:chevron-left" size={16} color={t.textSecondary} />
          </TouchableOpacity>
          <Text style={[styles.yearTitle, { color: t.accentGold }]}>{year}</Text>
          <TouchableOpacity onPress={() => setYear((y) => y + 1)} style={styles.yearArrow} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <AppIcon name="cool:chevron-right" size={16} color={t.textSecondary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }} />
          <Text style={[styles.rateText, { color: t.textMuted }]}>
            {stats.rate}% of scheduled days
          </Text>
          {(year !== currentYear || selectedDate !== today) && (
            <TouchableOpacity onPress={handleJumpToday} style={[styles.todayChip, { borderColor: accent }]}>
              <Text style={[styles.todayChipText, { color: accent }]}>Today</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Horizontally scrollable months */}
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardWidth + snapGap}
          decelerationRate="fast"
          contentContainerStyle={styles.monthsScroll}
        >
          {MONTH_NAMES.map((_, i) => renderMonth(i))}
        </ScrollView>

        <Text style={[styles.legend, { color: t.textMuted }]}>
          Tap a day to check or uncheck it. Scroll sideways for other months.
        </Text>

        {/* Selected day panel */}
        <GlassPanel noBlur style={styles.dayPanel} padding={SPACING[4]}>
          <View style={styles.dayPanelHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.dayPanelTitle, { color: t.textPrimary }]}>
                {formatLongDate(selectedDate)}
              </Text>
              <Text style={[styles.dayPanelStatus, { color: selectedComplete ? accent : t.textMuted }]}>
                {selectedComplete ? 'Completed' : 'Not completed'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleToggleSelected}
              style={[
                styles.toggleBtn,
                {
                  backgroundColor: selectedComplete ? `${accent}22` : accent,
                  borderColor: accent,
                },
              ]}
              activeOpacity={0.8}
            >
              <Text style={[styles.toggleBtnText, { color: selectedComplete ? accent : '#1A1628' }]}>
                {selectedComplete ? 'Uncheck day' : 'Check day'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.noteLabel, { color: t.textMuted }]}>Note</Text>
          <TextInput
            value={noteDraft}
            onChangeText={(text) => { setNoteDraft(text); setNoteSaved(false); }}
            onBlur={handleSaveNote}
            placeholder="Add a note for this day…"
            placeholderTextColor={t.textMuted}
            style={[styles.noteInput, { color: t.textPrimary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
            multiline
            maxLength={200}
          />
          <View style={styles.noteFooter}>
            <Text style={[styles.noteHint, { color: t.textMuted }]}>One note per day</Text>
            <TouchableOpacity
              onPress={handleSaveNote}
              style={[styles.saveNoteBtn, { borderColor: accent }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.saveNoteText, { color: accent }]}>
                {noteSaved ? 'Saved ✓' : 'Save note'}
              </Text>
            </TouchableOpacity>
          </View>
        </GlassPanel>

        <View style={{ height: SPACING[12] }} />
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[2],
    paddingHorizontal: SPACING[4],
    paddingVertical:   SPACING[3],
    borderBottomWidth: 1,
  },
  backRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[1],
  },
  backText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
  headerTitleWrap: {
    flex:          1,
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
    marginLeft:    SPACING[1],
  },
  headerTitle: {
    flex:       1,
    fontFamily: FONTS.displayBold,
    fontSize:   FONT_SIZE.lg,
  },
  editBtn: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[1],
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1.5],
  },
  editBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
  content: {
    padding: SPACING[4],
    gap:     SPACING[3],
  },
  scheduleCard: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[3],
    borderRadius:  RADIUS.xl,
    borderWidth:   1,
    borderColor:   'transparent',
  },
  scheduleIcon: {
    width:          36,
    height:         36,
    borderRadius:   RADIUS.full,
    alignItems:     'center',
    justifyContent: 'center',
  },
  scheduleLabel: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  scheduleMain: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.base,
  },
  scheduleSub: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
  },
  statsRow: {
    flexDirection: 'row',
    gap:           SPACING[2],
  },
  statCard: {
    flex:           1,
    alignItems:     'center',
    gap:            2,
    borderWidth:    1,
    borderRadius:   RADIUS.lg,
    paddingVertical: SPACING[3],
    paddingHorizontal: SPACING[1],
  },
  statValue: {
    fontFamily: FONTS.monoBold,
    fontSize:   FONT_SIZE.lg,
  },
  statLabel: {
    fontFamily: FONTS.body,
    fontSize:   10,
    textAlign:  'center',
  },
  yearHeader: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
    marginTop:     SPACING[1],
  },
  yearArrow: {
    padding: SPACING[1],
  },
  yearTitle: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.lg,
    letterSpacing: 1,
  },
  rateText: {
    fontFamily: FONTS.mono,
    fontSize:   FONT_SIZE.xs,
    marginRight: SPACING[2],
  },
  todayChip: {
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[2.5],
    paddingVertical:   2,
  },
  todayChipText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
  monthsScroll: {
    paddingRight: SPACING[2],
    gap:          SPACING[3],
  },
  monthCard: {
    borderRadius: RADIUS.xl,
    borderWidth:  1,
    padding:      SPACING[3],
  },
  monthTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
    marginBottom: SPACING[2],
  },
  weekHeader: {
    flexDirection: 'row',
    alignSelf:     'center',
    marginBottom:  SPACING[1],
  },
  weekHeaderText: {
    fontFamily: FONTS.mono,
    fontSize:   10,
    textAlign:  'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    alignSelf:     'center',
  },
  cell: {
    alignItems:     'center',
    justifyContent: 'center',
  },
  dayCircle: {
    alignItems:     'center',
    justifyContent: 'center',
  },
  noteDot: {
    width:        4,
    height:       4,
    borderRadius: 2,
    marginTop:    1,
  },
  legend: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    marginTop:  -SPACING[1],
  },
  dayPanel: {
    borderRadius: RADIUS.xl,
    borderWidth:  1,
    borderColor:  'transparent',
    gap:          SPACING[2],
  },
  dayPanelHeader: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
  },
  dayPanelTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.base,
  },
  dayPanelStatus: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
  },
  toggleBtn: {
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2],
  },
  toggleBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
  noteLabel: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop:     SPACING[1],
  },
  noteInput: {
    borderWidth:       1,
    borderRadius:      RADIUS.lg,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2],
    minHeight:         60,
    fontFamily:        FONTS.body,
    fontSize:          FONT_SIZE.sm,
    textAlignVertical: 'top',
  },
  noteFooter: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
  },
  noteHint: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
  },
  saveNoteBtn: {
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1.5],
  },
  saveNoteText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
});

export default HabitSummaryScreen;
