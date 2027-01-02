import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
} from 'react-native';
import { useTheme } from '../../store/useThemeStore';
import { AppIcon } from '../ui';
import { useDayPlanStore } from '../../store/useDayPlanStore';
import { GlassPanel, DiamondIcon } from '../ui';
import { formatMinutes, formatDuration } from '../../utils/timelineLayout';
import { INBOX_START_TIME } from '../../db/models/DayPlanEvent';
import { FONTS, FONT_SIZE, SPACING, RADIUS } from '../../constants/theme';
import type DayPlanEvent from '../../db/models/DayPlanEvent';

// ─── Props ────────────────────────────────────────────────────────────────────
interface DayPlanMiniWidgetProps {
  events:    DayPlanEvent[];
  onViewAll: () => void;
}

// ─── Event row ────────────────────────────────────────────────────────────────
function MiniEvent({ event, isActive }: { event: DayPlanEvent; isActive: boolean }) {
  const t       = useTheme();
  const nowMin  = useDayPlanStore((s) => s.nowMinutes);
  const progress = event.isCompleted ? 1 : event.progressRatio(nowMin);

  return (
    <View
      style={[
        styles.miniEvent,
        {
          backgroundColor: t.bgCard,
          borderColor:     isActive ? event.colorHex : t.bgPanelBorder,
          borderLeftColor: event.colorHex,
          opacity:         event.isCompleted ? 0.5 : 1,
        },
      ]}
    >
      {/* Progress fill */}
      {progress > 0 && progress < 1 && (
        <View
          style={[
            styles.eventProgressFill,
            { width: `${progress * 100}%`, backgroundColor: `${event.colorHex}20` },
          ]}
        />
      )}

      {/* Active pulse dot */}
      {isActive && (
        <View style={[styles.activeDot, { backgroundColor: event.colorHex }]} />
      )}

      <AppIcon name={event.icon || 'cool:clipboard-list'} size={12} color={event.colorHex} />

      <View style={styles.eventInfo}>
        <Text
          style={[
            styles.eventTitle,
            {
              color: event.isCompleted ? t.textMuted : t.textPrimary,
              textDecorationLine: event.isCompleted ? 'line-through' : 'none',
            },
          ]}
          numberOfLines={1}
        >
          {event.title}
        </Text>
        <Text style={[styles.eventMeta, { color: t.textMuted }]}>
          {formatMinutes(event.startTime)} · {formatDuration(event.durationMinutes)}
        </Text>
      </View>

      {event.isCompleted && (
        <Text style={[styles.completedCheck, { color: t.accentGreen }]}>✓</Text>
      )}
      {isActive && !event.isCompleted && (
        <Text style={[styles.progressPct, { color: event.colorHex }]}>
          {Math.round(progress * 100)}%
        </Text>
      )}
    </View>
  );
}

// ─── Widget ───────────────────────────────────────────────────────────────────
export function DayPlanMiniWidget({ events, onViewAll }: DayPlanMiniWidgetProps) {
  const t      = useTheme();
  const nowMin = useDayPlanStore((s) => s.nowMinutes);

  // Filter to only scheduled events (not inbox), sort by start time
  const scheduled = events
    .filter((e) => e.startTime !== INBOX_START_TIME)
    .sort((a, b) => a.startTime - b.startTime);

  if (scheduled.length === 0) return null;

  // Find currently active event
  const activeId = scheduled.find(
    (e) => !e.isCompleted && nowMin >= e.startTime && nowMin < e.startTime + e.durationMinutes
  )?.id;

  // Show: next 4 events from now onwards (or last 4 if all past)
  const upcoming = scheduled.filter((e) => e.startTime + e.durationMinutes >= nowMin - 30);
  const display  = (upcoming.length > 0 ? upcoming : scheduled).slice(0, 4);

  const completedCount = scheduled.filter((e) => e.isCompleted).length;

  return (
    <GlassPanel animated style={styles.panel} padding={SPACING[4]}>
      <View style={styles.header}>
        <DiamondIcon size="sm" color={t.bgCard}>
          <AppIcon name="cool:calendar" size={10} color={t.accentGold} />
        </DiamondIcon>
        <Text style={[styles.title, { color: t.textPrimary }]}>Today's Plan</Text>
        <Text style={[styles.count, { color: t.textMuted }]}>
          {completedCount}/{scheduled.length}
        </Text>
        <TouchableOpacity onPress={onViewAll}>
          <Text style={[styles.viewAll, { color: t.interactive }]}>Full →</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.eventList}>
        {display.map((ev) => (
          <MiniEvent key={ev.id} event={ev} isActive={ev.id === activeId} />
        ))}
        {scheduled.length > 4 && (
          <TouchableOpacity onPress={onViewAll} style={styles.moreRow}>
            <Text style={[styles.moreText, { color: t.textMuted }]}>
              +{scheduled.length - 4} more events
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  panel: { marginBottom: SPACING[3] },
  header: {
    flexDirection: 'row', alignItems: 'center',
    gap: SPACING[2], marginBottom: SPACING[3],
  },
  title:   { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
  count:   { fontFamily: FONTS.mono, fontSize: FONT_SIZE.xs },
  viewAll: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },
  eventList: { gap: SPACING[2] },
  miniEvent: {
<<<<<<< Updated upstream
    flexDirection:  'row',
    alignItems:     'center',
    gap:            SPACING[2],
    borderRadius:   RADIUS.lg,
    borderWidth:    1,
    borderLeftWidth: 3,
    padding:        SPACING[2],
    overflow:       'hidden',
    position:       'relative',
=======
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[3],
    borderRadius:      q.chronicle ? 4 : 18,
    backgroundColor:   q.recessFill,
    borderWidth:       1,
    borderTopColor:    q.recessTop,
    borderLeftColor:   q.recessTop,
    borderBottomColor: q.recessBot,
    borderRightColor:  q.recessBot,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[3],
>>>>>>> Stashed changes
  },
  eventProgressFill: {
    position: 'absolute', left: 0, top: 0, bottom: 0,
    borderRadius: RADIUS.lg,
  },
<<<<<<< Updated upstream
  activeDot: {
    width: 6, height: 6, borderRadius: 3,
    position: 'absolute', left: 6, top: 6,
=======
  eventCheckActive: {
    backgroundColor: q.accentSoft,
  },
  eventCheckDot: {
    width:        6,
    height:       6,
    borderRadius: 3,
    backgroundColor: q.gold,
  },
  eventInfo: { flex: 1 },
  eventTitle: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.sm + 1,
    color:         q.ink,
    letterSpacing: -0.1,
  },
  eventMeta: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs + 1,
    color:      q.mute,
    marginTop:  2,
  },
  progressPct: { fontFamily: FONTS.monoBold, fontSize: FONT_SIZE.xs, color: q.gold },
  moreRow: { paddingVertical: 4 },
  moreText: { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs + 1, color: q.mute, textAlign: 'center' },
  emptyWrap: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[3],
    paddingVertical: SPACING[1],
  },
  emptyIcon: {
    width:           36,
    height:          36,
    borderRadius:    q.chronicle ? 4 : 12,
    backgroundColor: q.recessFill,
    alignItems:      'center',
    justifyContent:  'center',
  },
  emptyText: { flex: 1, fontFamily: FONTS.body, fontSize: FONT_SIZE.sm + 1, color: q.mute },
  emptyAction: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               4,
    minHeight:         34,
    paddingHorizontal: SPACING[3],
    borderRadius:      q.chronicle ? 3 : RADIUS.full,
    backgroundColor:   q.gold,
  },
  emptyActionText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
    color:      q.night,
>>>>>>> Stashed changes
  },
  eventInfo:      { flex: 1 },
  eventTitle:     { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },
  eventMeta:      { fontFamily: FONTS.mono, fontSize: FONT_SIZE.xs, marginTop: 1 },
  completedCheck: { fontSize: 12, fontFamily: FONTS.bodyBold },
  progressPct:    { fontFamily: FONTS.mono, fontSize: FONT_SIZE.xs },
  moreRow:        { paddingVertical: SPACING[1] },
  moreText:       { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs, textAlign: 'center' },
});
