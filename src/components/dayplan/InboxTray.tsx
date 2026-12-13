import React, { useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, PanResponder, Animated as RNAnimated,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming,
  SlideInDown,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useDayPlanStore } from '../../store/useDayPlanStore';
import { AppIcon, GlassPanel, GoldDivider } from '../ui';
import { FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW } from '../../constants/theme';
import type DayPlanEvent from '../../db/models/DayPlanEvent';

// ─── Constants ────────────────────────────────────────────────────────────────
const COLLAPSED_HEIGHT  = 80;
const EXPANDED_HEIGHT   = 260;
const DRAG_THRESHOLD    = 40;

// ─── Inbox item pill ──────────────────────────────────────────────────────────
function InboxPill({
  event,
  onDragStart,
  onPress,
}: {
  event:       DayPlanEvent;
  onDragStart: (event: DayPlanEvent) => void;
  onPress:     (event: DayPlanEvent) => void;
}) {
  const t      = useTheme();
  const scale  = useSharedValue(1);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        scale.value = withSpring(1.06, { damping: 8 });
        onDragStart(event);
      },
      onPanResponderRelease: () => {
        scale.value = withSpring(1.0, { damping: 12 });
      },
      onPanResponderTerminate: () => {
        scale.value = withTiming(1.0);
      },
    })
  ).current;

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={pillStyle}>
      <TouchableOpacity
        onPress={() => onPress(event)}
        activeOpacity={0.85}
        {...panResponder.panHandlers}
      >
        <View
          style={[
            styles.pill,
            {
              backgroundColor:  t.bgCard,
              borderColor:      event.colorHex,
              borderLeftWidth:  3,
            },
            SHADOW.sm,
          ]}
        >
          {event.icon ? (
            <AppIcon name={event.icon} size={14} color={event.colorHex} />
          ) : null}
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.pillTitle, { color: t.textPrimary }]}
              numberOfLines={1}
            >
              {event.title}
            </Text>
            <Text style={[styles.pillMeta, { color: t.textMuted }]}>
              {event.durationMinutes}m · drag to schedule
            </Text>
          </View>
          {/* Drag handle dots */}
          <View style={styles.dragHandle}>
            {[0, 1, 2].map((i) => (
              <View
                key={i}
                style={[styles.handleDot, { backgroundColor: t.textMuted }]}
              />
            ))}
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface InboxTrayProps {
  events:        DayPlanEvent[];
  onDragStart:   (event: DayPlanEvent) => void;
  onEventPress:  (event: DayPlanEvent) => void;
  onAddEvent:    () => void;
}

// ─── InboxTray ────────────────────────────────────────────────────────────────
export function InboxTray({
  events,
  onDragStart,
  onEventPress,
  onAddEvent,
}: InboxTrayProps) {
  const t            = useTheme();
  const isExpanded   = useDayPlanStore((s) => s.inboxExpanded);
  const toggleInbox  = useDayPlanStore((s) => s.toggleInbox);

  // ── Sheet height animation ──────────────────────────────────────────────────
  const sheetHeight = useSharedValue(isExpanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT);

  React.useEffect(() => {
    sheetHeight.value = withSpring(
      isExpanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT,
      { damping: 22, stiffness: 200 }
    );
  }, [isExpanded]);

  const sheetStyle = useAnimatedStyle(() => ({
    height: sheetHeight.value,
  }));

  // ── Swipe-up pan responder ──────────────────────────────────────────────────
  const swipeStartY = useRef(0);
  const swipe = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (_, gs) => Math.abs(gs.dy) > 4,
      onMoveShouldSetPanResponder:  (_, gs) => Math.abs(gs.dy) > 4,
      onPanResponderGrant: (e) => { swipeStartY.current = e.nativeEvent.pageY; },
      onPanResponderRelease: (e) => {
        const dy = swipeStartY.current - e.nativeEvent.pageY;
        if (dy > DRAG_THRESHOLD && !isExpanded)  toggleInbox();
        if (dy < -DRAG_THRESHOLD && isExpanded)   toggleInbox();
      },
    })
  ).current;

  return (
    <Animated.View style={[styles.tray, sheetStyle]}>
      <GlassPanel
        padding={false}
        radius={20}
        style={[styles.sheet, { borderBottomWidth: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }]}
      >
        {/* Handle + header */}
        <View style={styles.header} {...swipe.panHandlers}>
          <View style={[styles.dragBar, { backgroundColor: t.bgPanelBorder }]} />
          <View style={styles.headerContent}>
            <Text style={[styles.headerTitle, { color: t.accentGold }]}>
              INBOX
            </Text>
            {events.length > 0 && (
              <View style={[styles.countBadge, { backgroundColor: t.accentGold }]}>
                <Text style={[styles.countText, { color: '#1A1628' }]}>
                  {events.length}
                </Text>
              </View>
            )}
            <TouchableOpacity
              onPress={toggleInbox}
              style={styles.chevron}
            >
              <Text style={{ color: t.textMuted, fontSize: 12 }}>
                {isExpanded ? '▼' : '▲'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <GoldDivider margin={0} />

        {/* Events */}
        {isExpanded && (
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {events.length === 0 ? (
              <View style={styles.emptyInbox}>
                <Text style={[styles.emptyText, { color: t.textMuted }]}>
                  All tasks scheduled ✓
                </Text>
              </View>
            ) : (
              events.map((ev) => (
                <InboxPill
                  key={ev.id}
                  event={ev}
                  onDragStart={onDragStart}
                  onPress={onEventPress}
                />
              ))
            )}

            <TouchableOpacity
              onPress={onAddEvent}
              style={[styles.addBtn, { borderColor: t.bgPanelBorder }]}
            >
              <Text style={[styles.addBtnText, { color: t.interactive }]}>
                + Add to inbox
              </Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {/* Collapsed: show pill previews */}
        {!isExpanded && events.length > 0 && (
          <ScrollView
            horizontal
            style={styles.collapsedRow}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: SPACING[2], alignItems: 'center' }}
          >
            {events.slice(0, 5).map((ev) => (
              <View
                key={ev.id}
                style={[
                  styles.miniPill,
                  { backgroundColor: `${ev.colorHex}22`, borderColor: ev.colorHex },
                ]}
              >
                {ev.icon ? <AppIcon name={ev.icon} size={11} color={ev.colorHex} /> : null}
                <Text
                  style={[styles.miniText, { color: t.textSecondary }]}
                  numberOfLines={1}
                >
                  {ev.title}
                </Text>
              </View>
            ))}
            {events.length > 5 && (
              <Text style={[styles.moreText, { color: t.textMuted }]}>
                +{events.length - 5}
              </Text>
            )}
          </ScrollView>
        )}
      </GlassPanel>
    </Animated.View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  tray: {
    position: 'absolute',
    bottom:   0,
    left:     0,
    right:    0,
    zIndex:   50,
  },
  sheet: {
    flex:   1,
    borderRadius: 20,
  },
  header: {
    alignItems: 'center',
    paddingTop: SPACING[2],
  },
  dragBar: {
    width:        40,
    height:       4,
    borderRadius: RADIUS.full,
    marginBottom: SPACING[2],
  },
  headerContent: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[2],
    paddingHorizontal: SPACING[4],
    paddingBottom:    SPACING[2],
    width:            '100%',
  },
  headerTitle: {
    flex:          1,
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: 2.5,
  },
  countBadge: {
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  1,
    minWidth:         20,
    alignItems:       'center',
  },
  countText: {
    fontFamily: FONTS.monoBold,
    fontSize:   FONT_SIZE.xs,
  },
  chevron: { padding: SPACING[1] },

  scrollArea:   { flex: 1 },
  scrollContent: {
    padding:      SPACING[3],
    gap:          SPACING[2],
    paddingBottom: SPACING[6],
  },
  pill: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[2],
    borderRadius:     RADIUS.lg,
    borderWidth:      1,
    paddingHorizontal: SPACING[3],
    paddingVertical:  SPACING[2],
  },
  pillTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
  pillMeta: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    marginTop:  1,
  },
  dragHandle: {
    gap:         3,
    paddingLeft: SPACING[1],
  },
  handleDot: {
    width: 4, height: 4, borderRadius: RADIUS.full,
  },
  emptyInbox: {
    paddingVertical: SPACING[4],
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.sm,
  },
  addBtn: {
    borderWidth:   1,
    borderRadius:  RADIUS.xl,
    borderStyle:   'dashed',
    paddingVertical: SPACING[2],
    alignItems:    'center',
  },
  addBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
  collapsedRow: {
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1],
    flexGrow:          0,
  },
  miniPill: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              4,
    borderWidth:      1,
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  2,
  },
  miniText: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    maxWidth:   80,
  },
  moreText: {
    fontFamily: FONTS.mono,
    fontSize:   FONT_SIZE.xs,
  },
});

export default InboxTray;
