import React, { useRef, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  TouchableOpacity, PanResponder,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useDayPlanStore } from '../../store/useDayPlanStore';
import { TimelineBlock } from './TimelineBlock';
import {
  computeTimelineLayout,
  computeBlockHeight,
  BASE_PX_PER_MIN,
  formatMinutes,
  pxToSnappedMinutes,
  type LayoutEvent,
} from '../../utils/timelineLayout';
import { FONTS, FONT_SIZE, SPACING, RADIUS, DURATION } from '../../constants/theme';
import type DayPlanEvent from '../../db/models/DayPlanEvent';

// ─── Props ────────────────────────────────────────────────────────────────────
interface TimelineProps {
  events:        DayPlanEvent[];
  onEventPress:  (id: string) => void;
  onEventLong:   (id: string) => void;
  onComplete:    (id: string) => Promise<{ xpGained: number }>;
  onUncomplete:  (id: string) => void;
  onDropEvent:   (eventId: string, startTime: number) => void;
}

// ─── Now indicator pulse ──────────────────────────────────────────────────────
function NowIndicator({ topPx }: { topPx: number }) {
  const t       = useTheme();
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.4, { duration: 800 }),
        withTiming(1.0, { duration: 800 }),
      ),
      -1, true
    );
  }, []);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <View style={[styles.nowRow, { top: topPx }]}>
      <Animated.View style={[styles.nowDot, { backgroundColor: t.accentRed }, pulseStyle]} />
      <View style={[styles.nowLine, { backgroundColor: t.accentRed }]} />
    </View>
  );
}

// ─── Ghost block (drag preview) ───────────────────────────────────────────────
function GhostBlock({
  topPx,
  heightPx,
  color,
}: {
  topPx:    number;
  heightPx: number;
  color:    string;
}) {
  return (
    <View
      style={[
        styles.ghost,
        {
          top:         topPx,
          height:      heightPx,
          borderColor: color,
          backgroundColor: `${color}22`,
        },
      ]}
    />
  );
}

// ─── Timeline ─────────────────────────────────────────────────────────────────
export function Timeline({
  events,
  onEventPress,
  onEventLong,
  onComplete,
  onUncomplete,
  onDropEvent,
}: TimelineProps) {
  const t          = useTheme();
  const scrollRef  = useRef<ScrollView>(null);
  const nowMinutes = useDayPlanStore((s) => s.nowMinutes);
  const tickNow    = useDayPlanStore((s) => s.tickNow);
  const drag       = useDayPlanStore((s) => s.drag);
  const startDrag  = useDayPlanStore((s) => s.startDrag);
  const updateDrag = useDayPlanStore((s) => s.updateDragGhost);
  const cancelDrag = useDayPlanStore((s) => s.cancelDrag);

  // ── Tick now every 60s ─────────────────────────────────────────────────────
  useEffect(() => {
    const id = setInterval(tickNow, 60_000);
    return () => clearInterval(id);
  }, [tickNow]);

  // ── Build layout ───────────────────────────────────────────────────────────
  const layoutEvents: LayoutEvent[] = events.map((e) => ({
    id:              e.id,
    startTime:       e.startTime,
    durationMinutes: e.durationMinutes,
    title:           e.title,
    colorHex:        e.colorHex,
    icon:            e.icon,
    isCompleted:     e.isCompleted,
  }));

  const layout = computeTimelineLayout(layoutEvents, BASE_PX_PER_MIN, nowMinutes);

  // ── Auto-scroll to now on mount ────────────────────────────────────────────
  useEffect(() => {
    const target = Math.max(0, layout.nowIndicatorPx - 120);
    setTimeout(() => scrollRef.current?.scrollTo({ y: target, animated: true }), 400);
  }, []);

  // ── Drop zone pan responder on the scroll container ───────────────────────
  const scrollTopRef = useRef(0);
  const containerRef = useRef<View>(null);

  const dropPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: () => drag.isDragging,

      onPanResponderMove: (e) => {
        if (!drag.isDragging) return;
        containerRef.current?.measureInWindow((_, gy) => {
          const relativeY = e.nativeEvent.pageY - gy + scrollTopRef.current;
          const snapped   = pxToSnappedMinutes(relativeY, layout.totalHeightPx);
          updateDrag(snapped);
        });
      },

      onPanResponderRelease: () => {
        if (drag.isDragging && drag.draggingEventId && drag.ghostStartTime !== null) {
          onDropEvent(drag.draggingEventId, drag.ghostStartTime);
        } else {
          cancelDrag();
        }
      },

      onPanResponderTerminate: () => cancelDrag(),
    })
  ).current;

  // ── Ghost block height ─────────────────────────────────────────────────────
  const draggingEvent = drag.draggingEventId
    ? events.find((e) => e.id === drag.draggingEventId)
    : null;

  const ghostTopPx = drag.ghostStartTime !== null
    ? layout.hourLabels.find((l) => l.minutesMidnight <= drag.ghostStartTime!)?.topPx ?? 0
    : null;

  const ghostHeightPx = draggingEvent
    ? computeBlockHeight(draggingEvent.durationMinutes, BASE_PX_PER_MIN)
    : 36;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <View style={styles.root} ref={containerRef} {...dropPan.panHandlers}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.content, { height: layout.totalHeightPx + 120 }]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => { scrollTopRef.current = e.nativeEvent.contentOffset.y; }}
      >
        {/* ── Hour labels ──────────────────────────────────────────────── */}
        {layout.hourLabels.map((label) => (
          <View
            key={label.minutesMidnight}
            style={[styles.hourRow, { top: label.topPx }]}
          >
            <Text style={[styles.hourLabel, { color: t.textMuted }]}>
              {label.label}
            </Text>
            {label.showLine && (
              <View style={[styles.hourLine, { backgroundColor: t.bgPanelBorder }]} />
            )}
          </View>
        ))}

        {/* ── Event blocks ──────────────────────────────────────────────── */}
        {layout.positionedEvents.map((posEv) => {
          const rawEvent = events.find((e) => e.id === posEv.id);
          if (!rawEvent) return null;

          return (
            <TimelineBlock
              key={posEv.id}
              event={{ ...posEv, progressRatio: rawEvent.progressRatio.bind(rawEvent) }}
              onPress={onEventPress}
              onLongPress={onEventLong}
              onComplete={onComplete}
              onUncomplete={onUncomplete}
              isDragTarget={drag.draggingEventId === posEv.id}
            />
          );
        })}

        {/* ── Now indicator (rendered above blocks so it smoothly glides over tasks) ── */}
        <NowIndicator topPx={layout.nowIndicatorPx} />

        {/* ── Drag ghost ────────────────────────────────────────────────── */}
        {drag.isDragging && ghostTopPx !== null && draggingEvent && (
          <GhostBlock
            topPx={ghostTopPx}
            heightPx={ghostHeightPx}
            color={draggingEvent.colorHex}
          />
        )}

        {/* Ghost time label */}
        {drag.isDragging && drag.ghostStartTime !== null && ghostTopPx !== null && (
          <View style={[styles.ghostLabel, { top: ghostTopPx - 18 }]}>
            <Text style={[styles.ghostLabelText, { color: t.accentGold }]}>
              {formatMinutes(drag.ghostStartTime)}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const HOUR_LABEL_WIDTH = 56;

const styles = StyleSheet.create({
  root:    { flex: 1, position: 'relative' },
  scroll:  { flex: 1 },
  content: { position: 'relative' },

  hourRow: {
    position:      'absolute',
    left:          0,
    right:         0,
    flexDirection: 'row',
    alignItems:    'center',
    height:        1,
  },
  hourLabel: {
    width:        HOUR_LABEL_WIDTH,
    fontFamily:   FONTS.mono,
    fontSize:     FONT_SIZE.xs,
    textAlign:    'right',
    paddingRight: SPACING[2],
    marginTop:    -8,   // Center text on the line
  },
  hourLine: {
    flex:   1,
    height: 1,
    opacity: 0.3,
  },

  nowRow: {
    position:      'absolute',
    left:          0,
    right:         0,
    flexDirection: 'row',
    alignItems:    'center',
    zIndex:        50,
    elevation:     10,
    pointerEvents: 'none',
  },
  nowDot: {
    width:        10,
    height:       10,
    borderRadius: RADIUS.full,
    marginLeft:   HOUR_LABEL_WIDTH - 5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius:  4,
    elevation:     5,
  },
  nowLine: {
    flex:          1,
    height:        2,
    opacity:       0.9,
    shadowOffset:  { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius:  3,
    elevation:     4,
  },

  ghost: {
    position:     'absolute',
    left:         HOUR_LABEL_WIDTH + SPACING[1],
    right:        SPACING[3],
    borderWidth:  2,
    borderStyle:  'dashed',
    borderRadius: RADIUS.lg,
    zIndex:       30,
  },
  ghostLabel: {
    position: 'absolute',
    left:     HOUR_LABEL_WIDTH - 52,
    zIndex:   31,
  },
  ghostLabelText: {
    fontFamily: FONTS.monoBold,
    fontSize:   FONT_SIZE.xs,
  },
});

export default Timeline;
