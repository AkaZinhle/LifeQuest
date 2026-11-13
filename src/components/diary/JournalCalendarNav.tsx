import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring,
  FadeIn,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { FONTS, FONT_SIZE, SPACING, RADIUS } from '../../constants/theme';

// ─── Props ────────────────────────────────────────────────────────────────────
interface JournalCalendarNavProps {
  /** Set of YYYY-MM-DD strings that have written entries. */
  entryDates:    Set<string>;
  selectedDate:  string;
  onSelectDate:  (dateStr: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const TODAY = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
})();

function buildGrid(year: number, month: number): (string | null)[][] {
  const firstDay    = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => {
      const d = i + 1;
      return `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

// ─── Component ────────────────────────────────────────────────────────────────
export function JournalCalendarNav({
  entryDates, selectedDate, onSelectDate,
}: JournalCalendarNavProps) {
  const t = useTheme();

  // Parse selected date for initial month view
  const [selYear, selMonth] = selectedDate.split('-').map(Number);
  const [viewYear,  setViewYear]  = useState(selYear);
  const [viewMonth, setViewMonth] = useState(selMonth - 1);  // 0-indexed

  const grid = useMemo(() => buildGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  };

  // Jump to today
  const goToday = () => {
    const [ty, tm] = TODAY.split('-').map(Number);
    setViewYear(ty);
    setViewMonth(tm - 1);
    onSelectDate(TODAY);
  };

  return (
    <View style={[styles.root, { backgroundColor: t.bgCard, borderColor: t.bgPanelBorder }]}>
      {/* Month nav row */}
      <View style={styles.navRow}>
        <TouchableOpacity onPress={prevMonth} style={styles.navBtn}>
          <Text style={[styles.navArrow, { color: t.textMuted }]}>‹</Text>
        </TouchableOpacity>

        <Text style={[styles.monthLabel, { color: t.textPrimary }]}>
          {MONTH_NAMES[viewMonth]} {viewYear}
        </Text>

        <TouchableOpacity onPress={nextMonth} style={styles.navBtn}>
          <Text style={[styles.navArrow, { color: t.textMuted }]}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={goToday} style={[styles.todayBtn, { borderColor: t.bgPanelBorder }]}>
          <Text style={[styles.todayText, { color: t.interactive }]}>Today</Text>
        </TouchableOpacity>
      </View>

      {/* Weekday labels */}
      <View style={styles.weekdays}>
        {['S','M','T','W','T','F','S'].map((d, i) => (
          <Text key={i} style={[styles.wdLabel, { color: t.textMuted }]}>{d}</Text>
        ))}
      </View>

      {/* Month grid */}
      {grid.map((week, wi) => (
        <View key={wi} style={styles.week}>
          {week.map((ds, di) => {
            if (!ds) return <View key={di} style={styles.cell} />;

            const isToday     = ds === TODAY;
            const isSelected  = ds === selectedDate;
            const hasEntry    = entryDates.has(ds);
            const isFuture    = ds > TODAY;
            const dayNum      = parseInt(ds.split('-')[2]);

            return (
              <TouchableOpacity
                key={di}
                onPress={() => !isFuture && onSelectDate(ds)}
                style={styles.cell}
                activeOpacity={isFuture ? 1 : 0.7}
              >
                {/* Selection highlight */}
                {isSelected && (
                  <View style={[styles.selBg, { backgroundColor: t.accentPurple ?? t.interactive }]} />
                )}
                {/* Today ring */}
                {isToday && !isSelected && (
                  <View style={[styles.todayRing, { borderColor: t.interactive }]} />
                )}

                <Text
                  style={[
                    styles.dayNum,
                    {
                      color: isFuture     ? t.textMuted
                           : isSelected   ? '#fff'
                           : isToday      ? t.interactive
                           : t.textPrimary,
                      opacity: isFuture ? 0.3 : 1,
                    },
                  ]}
                >
                  {dayNum}
                </Text>

                {/* Entry dot */}
                {hasEntry && (
                  <View
                    style={[
                      styles.entryDot,
                      { backgroundColor: isSelected ? '#fff' : t.accentGold },
                    ]}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    borderRadius: RADIUS.xl,
    borderWidth:  1,
    padding:      SPACING[3],
    overflow:     'hidden',
  },
  navRow: {
    flexDirection:  'row',
    alignItems:     'center',
    marginBottom:   SPACING[2],
  },
  navBtn: { padding: SPACING[1] },
  navArrow: { fontSize: 20, fontWeight: '600', paddingHorizontal: SPACING[1] },
  monthLabel: {
    flex:        1,
    fontFamily:  FONTS.bodySemiBold,
    fontSize:    FONT_SIZE.sm,
    textAlign:   'center',
  },
  todayBtn: {
    borderWidth:      1,
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  2,
  },
  todayText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },

  weekdays: { flexDirection: 'row', marginBottom: SPACING[1] },
  wdLabel: {
    flex:       1,
    textAlign:  'center',
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
  week: { flexDirection: 'row' },
  cell: {
    flex:             1,
    aspectRatio:      1,
    alignItems:       'center',
    justifyContent:   'center',
    position:         'relative',
  },
  selBg: {
    position:     'absolute',
    width:         28,
    height:        28,
    borderRadius:  14,
  },
  todayRing: {
    position:     'absolute',
    width:         26,
    height:        26,
    borderRadius:  13,
    borderWidth:   1.5,
  },
  dayNum: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    zIndex:     1,
  },
  entryDot: {
    position:     'absolute',
    bottom:       3,
    width:        4,
    height:       4,
    borderRadius: RADIUS.full,
  },
});

export default JournalCalendarNav;
