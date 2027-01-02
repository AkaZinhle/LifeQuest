import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ViewStyle,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring, FadeIn,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useSubscription, type PremiumFeature, FEATURE_DESCRIPTIONS } from '../../hooks/useSubscription';
import { FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW } from '../../constants/theme';

// ─── Props ────────────────────────────────────────────────────────────────────
interface PremiumGateProps {
  feature:    PremiumFeature;
  /** Content to render when the feature is available. */
  children:   React.ReactNode;
  /** Optional: custom lock overlay style instead of default blur gate. */
  renderLock?: (onUpgrade: () => void) => React.ReactNode;
  /** Called when the user taps "Upgrade" — navigate to paywall here. */
  onUpgrade:  () => void;
  style?:     ViewStyle;
}

// ─── Lock overlay ─────────────────────────────────────────────────────────────
function LockOverlay({
  feature,
  onUpgrade,
}: {
  feature:   PremiumFeature;
  onUpgrade: () => void;
}) {
  const t     = useTheme();
  const desc  = FEATURE_DESCRIPTIONS[feature] ?? 'Available on Premium';
  const scale = useSharedValue(1);

  const pressIn  = () => { scale.value = withSpring(0.96, { damping: 12 }); };
  const pressOut = () => { scale.value = withSpring(1.0,  { damping: 10 }); };
  const btnStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      style={[
        styles.lockOverlay,
        { backgroundColor: `${t.bgPrimary}E0` },
      ]}
    >
      <View style={[styles.lockCard, { backgroundColor: t.bgCard, borderColor: t.accentGold }]}>
        {/* Star icon */}
        <View style={[styles.starWrap, { backgroundColor: `${t.accentGold}22` }]}>
          <Text style={styles.starIcon}>✦</Text>
        </View>

        <Text style={[styles.lockTitle, { color: t.accentGold }]}>
          Premium Feature
        </Text>
        <Text style={[styles.lockDesc, { color: t.textSecondary }]}>
          {desc}
        </Text>

        <Animated.View style={btnStyle}>
          <TouchableOpacity
            onPressIn={pressIn}
            onPressOut={pressOut}
            onPress={onUpgrade}
            style={[styles.upgradeBtn, { backgroundColor: t.accentGold }]}
            activeOpacity={1}
          >
<<<<<<< Updated upstream
            <Text style={[styles.upgradeBtnText, { color: '#1A1628' }]}>
=======
            <Text style={[styles.upgradeBtnText, { color: t.textOnAccent }]}>
>>>>>>> Stashed changes
              Upgrade to Premium
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

// ─── PremiumGate ──────────────────────────────────────────────────────────────
/**
 * PremiumGate
 *
 * Renders children if the feature is available.
 * If locked, renders children at reduced opacity with a lock overlay on top.
 * This approach shows the feature exists while making it clear it's gated —
 * more effective than hiding content entirely.
 *
 * Usage:
 *   <PremiumGate feature="voice_notes" onUpgrade={() => navigation.push('Paywall')}>
 *     <VoiceNoteRecorder />
 *   </PremiumGate>
 */
export function PremiumGate({
  feature, children, renderLock, onUpgrade, style,
}: PremiumGateProps) {
  const { isFeatureAvailable } = useSubscription();
  const available = isFeatureAvailable(feature);

  if (available) {
    return <View style={style}>{children}</View>;
  }

  return (
    <View style={[styles.gateWrap, style]}>
      {/* Blurred / dimmed content */}
      <View style={styles.lockedContent} pointerEvents="none">
        {children}
      </View>

      {/* Lock overlay */}
      {renderLock
        ? renderLock(onUpgrade)
        : <LockOverlay feature={feature} onUpgrade={onUpgrade} />
      }
    </View>
  );
}

// ─── PremiumBadge ─────────────────────────────────────────────────────────────
/**
 * A compact inline badge for toolbar buttons and settings rows.
 * Shows "✦ PREMIUM" in gold.
 */
export function PremiumBadge({ style }: { style?: ViewStyle }) {
  const t = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: `${t.accentGold}22`, borderColor: t.accentGold }, style]}>
      <Text style={[styles.badgeText, { color: t.accentGold }]}>✦ PREMIUM</Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  gateWrap: {
    position: 'relative',
  },
  lockedContent: {
    opacity: 0.2,
  },
  lockOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems:     'center',
    justifyContent: 'center',
    padding:        SPACING[4],
    borderRadius:   RADIUS.xl,
  },
  lockCard: {
    alignItems:    'center',
    borderRadius:  RADIUS['2xl'],
    borderWidth:   1,
    padding:       SPACING[5],
    gap:           SPACING[3],
    width:         '100%',
    maxWidth:      280,
    ...SHADOW.gold,
  },
  starWrap: {
    width:          44,
    height:         44,
    borderRadius:   RADIUS.full,
    alignItems:     'center',
    justifyContent: 'center',
  },
  starIcon: {
    fontSize: 22,
    color:    '#F4C542',
  },
  lockTitle: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.base,
    letterSpacing: 1,
    textAlign:     'center',
  },
  lockDesc: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.sm,
    textAlign:  'center',
    lineHeight: 20,
  },
  upgradeBtn: {
    borderRadius:  RADIUS.xl,
    paddingVertical: SPACING[3],
    paddingHorizontal: SPACING[6],
    ...SHADOW.gold,
  },
  upgradeBtnText: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.sm,
    letterSpacing: 0.5,
  },
  badge: {
    borderWidth:      1,
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  2,
  },
  badgeText: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      8,
    letterSpacing: 1,
  },
});

export default PremiumGate;
