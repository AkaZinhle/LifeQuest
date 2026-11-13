import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Vibration,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, withSequence,
  FadeIn,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../store/useThemeStore';
import { useDayPlanStore } from '../../store/useDayPlanStore';
import { XPParticles, XPLabel } from '../particles';
import { formatMinutes, formatDuration } from '../../utils/timelineLayout';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW, DURATION,
} from '../../constants/theme';
import type { PositionedEvent } from '../../utils/timelineLayout';

// ─── Props ────────────────────────────────────────────────────────────────────
interface TimelineBlockProps {
  event:          PositionedEvent;
  onPress:        (id: string) => void;
  onLongPress:    (id: string) => void;
  onComplete:     (id: string) => Promise<{ xpGained: number }>;
  onUncomplete:   (id: string) => void;
  isDragTarget?:  boolean;   // Highlight if the drag ghost is hovering here
}

// ─── Component ────────────────────────────────────────────────────────────────
export function TimelineBlock({
  event,
  onPress,
  onLongPress,
  onComplete,
  onUncomplete,
  isDragTarget = false,
}: TimelineBlockProps) {
  const t          = useTheme();
  const nowMinutes = useDayPlanStore((s) => s.nowMinutes);
  const blockRef   = useRef<View>(null);

  // ── Particle state ─────────────────────────────────────────────────────────
  const [particleActive, setParticleActive] = useState(false);
  const [particleOrigin, setParticleOrigin] = useState({ x: 0, y: 0 });
  const [xpGained,       setXpGained]       = useState(0);
  const [showXpLabel,    setShowXpLabel]     = useState(false);

  // ── Progress ratio — live ──────────────────────────────────────────────────
  const progress = event.isCompleted
    ? 1
    : (event.progressRatio ? event.progressRatio(nowMinutes) : 0);

  const fillWidth = useSharedValue(progress);

  useEffect(() => {
    fillWidth.value = withSpring(progress, { damping: 20, stiffness: 80 });
  }, [progress]);

  const fillStyle = useAnimatedStyle(() => ({
    height: `${Math.min(Math.max(fillWidth.value * 100, 0), 100)}%` as any,
  }));

  // ── Press scale ────────────────────────────────────────────────────────────
  const scale    = useSharedValue(1);
  const pressIn  = () => { scale.value = withSpring(0.97, { damping: 15 }); };
  const pressOut = () => { scale.value = withSpring(1.0,  { damping: 12 }); };
  const scaleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  // ── Complete handler ───────────────────────────────────────────────────────
  const handleCompleteTap = async () => {
    if (event.isCompleted) {
      onUncomplete(event.id);
      return;
    }
    blockRef.current?.measureInWindow((x, y, w, h) => {
      if (typeof x === 'number' && typeof y === 'number' && !isNaN(x) && !isNaN(y)) {
        setParticleOrigin({ x: x + (w || 0) / 2, y: y + (h || 0) / 2 });
      }
    });
    const result = await onComplete(event.id);
    setXpGained(result.xpGained);
    setParticleActive(true);
    setShowXpLabel(true);
    Vibration.vibrate(40);
    setTimeout(() => {
      setParticleActive(false);
      setShowXpLabel(false);
    }, DURATION.particle + 100);
  };

  // ── Status state ───────────────────────────────────────────────────────────
  const isActive   = nowMinutes >= event.startTime && nowMinutes < event.startTime + event.durationMinutes;
  const isPast     = nowMinutes > event.startTime + event.durationMinutes && !event.isCompleted;
  const isCompact  = event.heightPx < 56;  // Short block: minimal layout

  // ── Icon scaling with duration ─────────────────────────────────────────────
  const iconSize = Math.max(
    14,
    Math.min(28, Math.floor(event.durationMinutes / 4))
  );

  return (
    <Animated.View
      ref={blockRef as any}
      style={[
        styles.wrapper,
        {
          top:    event.topPx,
          height: event.heightPx,
        },
        scaleStyle,
        isDragTarget && { opacity: 0.6 },
      ]}
      entering={FadeIn.duration(200)}
    >
      {/* Particle / XP layer */}
      <XPParticles
        active={particleActive}
        count={8}
        originX={particleOrigin.x}
        originY={particleOrigin.y}
      />
      {showXpLabel && (
        <XPLabel
          xp={xpGained}
          active={showXpLabel}
          originX={particleOrigin.x - 20}
          originY={particleOrigin.y}
        />
      )}

      <TouchableOpacity
        onPressIn={pressIn}
        onPressOut={pressOut}
        onPress={() => onPress(event.id)}
        onLongPress={() => { onLongPress(event.id); Vibration.vibrate(50); }}
        activeOpacity={1}
        style={[
          styles.block,
          {
            borderColor:     isActive  ? event.colorHex : t.bgPanelBorder,
            borderLeftColor: event.colorHex,
            backgroundColor: t.bgCard,
            opacity:         event.isCompleted ? 0.55 : isPast ? 0.75 : 1,
          },
          isActive && SHADOW.gold,
        ]}
      >
        {/* ── Real-time progress fill ───────────────────────────────────── */}
        {(isActive || event.isCompleted) && (
          <Animated.View style={[styles.progressLayer, fillStyle]}>
            <LinearGradient
              colors={[`${event.colorHex}45`, `${event.colorHex}25`, `${event.colorHex}08`]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            {isActive && !event.isCompleted && (
              <View
                style={[
                  styles.progressGlowEdge,
                  { backgroundColor: event.colorHex },
                ]}
              />
            )}
          </Animated.View>
        )}

        {/* Active pulse border */}
        {isActive && (
          <View
            style={[
              StyleSheet.absoluteFill,
              styles.activeBorder,
              { borderColor: event.colorHex },
            ]}
          />
        )}

        {/* ── Content ───────────────────────────────────────────────────── */}
        <View style={styles.content}>
          <View style={styles.topRow}>
            {/* Icon — scales with duration */}
            {event.icon ? (
              <Text style={{ fontSize: iconSize, lineHeight: iconSize + 4 }}>
                {event.icon}
              </Text>
            ) : null}

            {/* Title + time */}
            <View style={styles.titleGroup}>
              <Text
                style={[
                  styles.title,
                  {
                    color:              event.isCompleted ? t.textMuted : t.textPrimary,
                    textDecorationLine: event.isCompleted ? 'line-through' : 'none',
                    fontSize:           isCompact ? FONT_SIZE.xs : FONT_SIZE.sm,
                  },
                ]}
                numberOfLines={isCompact ? 1 : 2}
              >
                {event.title}
              </Text>
              {!isCompact && (
                <Text style={[styles.timeMeta, { color: t.textMuted }]}>
                  {formatMinutes(event.startTime)}
                  {' · '}
                  {formatDuration(event.durationMinutes)}
                </Text>
              )}
            </View>

            {/* Completion check */}
            <TouchableOpacity
              onPress={handleCompleteTap}
              style={[
                styles.completionCheck,
                {
                  backgroundColor: event.isCompleted ? event.colorHex : 'transparent',
                  borderColor:     event.colorHex,
                },
              ]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              {event.isCompleted && (
                <Text style={{ fontSize: 9, color: '#1A1628', fontFamily: FONTS.bodyBold }}>
                  ✓
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Progress percentage (only for active blocks with enough height) */}
          {isActive && !isCompact && progress > 0 && progress < 1 && (
            <Text style={[styles.progressText, { color: event.colorHex }]}>
              {Math.round(progress * 100)}%
            </Text>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  wrapper: {
    position:  'absolute',
    left:      60,     // Leave room for hour labels
    right:     SPACING[3],
  },
  block: {
    flex:            1,
    borderRadius:    RADIUS.lg,
    borderWidth:     1,
    borderLeftWidth: 3,
    overflow:        'hidden',
    position:        'relative',
  },
  progressLayer: {
    position:     'absolute',
    top:          0,
    left:         0,
    right:        0,
    overflow:     'hidden',
    borderRadius: RADIUS.lg,
  },
  progressGlowEdge: {
    position:     'absolute',
    bottom:       0,
    left:         0,
    right:        0,
    height:       2,
    opacity:      0.8,
  },
  activeBorder: {
    borderRadius: RADIUS.lg,
    borderWidth:  1.5,
    opacity:      0.6,
  },
  content: {
    flex:    1,
    padding: SPACING[2],
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems:    'flex-start',
    gap:           SPACING[1],
    flex:          1,
  },
  titleGroup: {
    flex: 1,
    gap:  1,
  },
  title: {
    fontFamily:  FONTS.bodySemiBold,
    lineHeight:  18,
  },
  timeMeta: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
  },
  completionCheck: {
    width:        18,
    height:       18,
    borderRadius: 4,
    borderWidth:  1.5,
    alignItems:   'center',
    justifyContent: 'center',
    flexShrink:   0,
    marginTop:    1,
  },
  progressText: {
    fontFamily: FONTS.mono,
    fontSize:   FONT_SIZE.xs,
    alignSelf:  'flex-end',
  },
});

export default TimelineBlock;
