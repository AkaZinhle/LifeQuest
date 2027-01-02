import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withRepeat, withTiming, withSequence,
  FadeIn, FadeOut,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useSync, syncStageLabel, formatLastSyncAt } from '../../hooks/useSync';
import { FONTS, FONT_SIZE, SPACING, RADIUS, DURATION } from '../../constants/theme';

// ─── Pulsing dot indicator ─────────────────────────────────────────────────────
function SyncDot({ syncing, error }: { syncing: boolean; error: boolean }) {
  const t       = useTheme();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (syncing) {
      opacity.value = withRepeat(
        withSequence(
          withTiming(0.3, { duration: 500 }),
          withTiming(1.0, { duration: 500 }),
        ),
        -1,  // infinite
        true,
      );
    } else {
      opacity.value = withTiming(1, { duration: DURATION.fast });
    }
  }, [syncing]);

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  const dotColor = error ? t.accentRed : syncing ? t.accentGold : t.accentGreen;

  return (
    <Animated.View
      style={[
        styles.dot,
        { backgroundColor: dotColor },
        animStyle,
      ]}
    />
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface SyncStatusBarProps {
  /** Show the full bar (for Settings screen). Default: compact chip. */
  expanded?:   boolean;
  style?:      object;
}

// ─── Component ────────────────────────────────────────────────────────────────
export function SyncStatusBar({ expanded = false, style }: SyncStatusBarProps) {
  const t = useTheme();
  const {
    stage, isSyncing, lastSyncAt,
    errorMessage, syncAvailable, triggerSync,
  } = useSync();

  const isError = stage === 'error';

  if (!syncAvailable) {
    // Not logged in — show a subtle "offline" indicator
    return (
      <View style={[styles.chip, { borderColor: t.bgPanelBorder }, style]}>
        <SyncDot syncing={false} error={false} />
        <Text style={[styles.label, { color: t.textMuted }]}>Offline</Text>
      </View>
    );
  }

  if (expanded) {
    return (
      <View style={[styles.expandedWrap, { borderColor: t.bgPanelBorder }, style]}>
        <View style={styles.expandedRow}>
          <SyncDot syncing={isSyncing} error={isError} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.expandedTitle, { color: t.textPrimary }]}>
              {isSyncing ? syncStageLabel(stage) : isError ? 'Sync Failed' : 'Cloud Sync'}
            </Text>
            <Text style={[styles.expandedSub, { color: t.textMuted }]}>
              {isError
                ? (errorMessage ?? 'An error occurred')
                : `Last synced: ${formatLastSyncAt(lastSyncAt)}`}
            </Text>
          </View>
          {!isSyncing && (
            <TouchableOpacity
              onPress={triggerSync}
              style={[styles.syncBtn, { borderColor: t.accentGold }]}
            >
              <Text style={[styles.syncBtnText, { color: t.accentGold }]}>
                {isError ? 'Retry' : 'Sync Now'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }

  // Compact chip (default — used in nav header)
  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      style={[
        styles.chip,
        {
          borderColor: isError ? t.accentRed : t.bgPanelBorder,
          backgroundColor: isError ? `${t.accentRed}11` : 'transparent',
        },
        style,
      ]}
    >
      <SyncDot syncing={isSyncing} error={isError} />
      {isSyncing && (
        <Text style={[styles.label, { color: t.textMuted }]}>
          {syncStageLabel(stage)}
        </Text>
      )}
      {!isSyncing && isError && (
        <TouchableOpacity onPress={triggerSync}>
          <Text style={[styles.label, { color: t.accentRed }]}>Retry</Text>
        </TouchableOpacity>
      )}
    </Animated.View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  dot: {
    width:        7,
    height:       7,
    borderRadius: RADIUS.full,
  },
  chip: {
<<<<<<< Updated upstream
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[1],
    borderWidth:      1,
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  3,
=======
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'center',
    gap:               SPACING[1.5],
    minWidth:          36,
    minHeight:         36,
    borderRadius:      q.chronicle ? 4 : RADIUS.full,
    backgroundColor:   q.raisedFill,
    paddingHorizontal: SPACING[2] + 2,
    shadowColor:       q.shadow,
    shadowOffset:      { width: 4, height: 5 },
    shadowOpacity:     0.5,
    shadowRadius:      9,
    elevation:         5,
>>>>>>> Stashed changes
  },
  label: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
  },
  expandedWrap: {
<<<<<<< Updated upstream
    borderWidth:   1,
    borderRadius:  RADIUS.lg,
    padding:       SPACING[4],
=======
    borderRadius:    q.chronicle ? 6 : 22,
    backgroundColor: q.glassFill,
    padding:         SPACING[4],
    shadowColor:     q.shadow,
    shadowOffset:    { width: 5, height: 6 },
    shadowOpacity:   0.5,
    shadowRadius:    12,
    elevation:       6,
>>>>>>> Stashed changes
  },
  expandedRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[3],
  },
  expandedTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.base,
  },
  expandedSub: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    marginTop:  2,
  },
  syncBtn: {
<<<<<<< Updated upstream
    borderWidth:      1,
    borderRadius:     RADIUS.full,
=======
    borderRadius:      q.chronicle ? 3 : RADIUS.full,
    backgroundColor:   q.gold,
>>>>>>> Stashed changes
    paddingHorizontal: SPACING[3],
    paddingVertical:  SPACING[1],
  },
  syncBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm,
  },
});

export default SyncStatusBar;
