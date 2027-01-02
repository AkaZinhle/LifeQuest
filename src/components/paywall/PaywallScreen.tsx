import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator, Linking,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, withDelay,
  FadeIn, SlideInDown,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../store/useThemeStore';
import { useSubscription, FEATURE_DESCRIPTIONS, type PremiumFeature } from '../../hooks/useSubscription';
import { AppIcon, GlassPanel, GoldDivider, XPBar, DiamondIcon } from '../ui';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
  LETTER_SPACING, DURATION,
} from '../../constants/theme';
import type { FormattedPackage } from '../../services/revenuecat';

// ─── Feature list shown on the paywall ───────────────────────────────────────
const PAYWALL_FEATURES: { feature: PremiumFeature; icon: string }[] = [
  { feature: 'cloud_sync',         icon: 'cool:cloud' },
  { feature: 'voice_notes',        icon: 'cool:microphone' },
  { feature: 'unlimited_journal',  icon: 'cool:notebook' },
  { feature: 'habit_analytics',    icon: 'cool:chart-bar-vertical' },
  { feature: 'advanced_formatting',icon: 'cool:pencil' },
  { feature: 'custom_themes',      icon: 'cool:palette' },
  { feature: 'export_data',        icon: 'cool:upload' },
  { feature: 'avatar_legendary',   icon: 'cool:crown' },
];

// ─── Package card ─────────────────────────────────────────────────────────────
function PackageCard({
  pkg,
  isSelected,
  onSelect,
}: {
  pkg:        FormattedPackage;
  isSelected: boolean;
  onSelect:   () => void;
}) {
  const t     = useTheme();
  const scale = useSharedValue(1);

  const pressIn  = () => { scale.value = withSpring(0.97, { damping: 12 }); };
  const pressOut = () => { scale.value = withSpring(1.0,  { damping: 10 }); };
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={cardStyle}>
      <TouchableOpacity
        onPressIn={pressIn}
        onPressOut={pressOut}
        onPress={onSelect}
        activeOpacity={1}
      >
        <View
          style={[
            styles.pkgCard,
            {
              backgroundColor: isSelected ? `${t.accentGold}15` : t.bgCard,
              borderColor:     isSelected ? t.accentGold : t.bgPanelBorder,
            },
            isSelected && SHADOW.gold,
          ]}
        >
          {/* Best value badge (annual only) */}
          {pkg.savingLabel ? (
            <View style={[styles.savingBadge, { backgroundColor: t.accentGold }]}>
<<<<<<< Updated upstream
              <Text style={[styles.savingText, { color: '#1A1628' }]}>{pkg.savingLabel}</Text>
=======
              <Text style={[styles.savingText, { color: t.textOnAccent }]}>{pkg.savingLabel}</Text>
>>>>>>> Stashed changes
            </View>
          ) : null}

          {/* Selection radio */}
          <View
            style={[
              styles.radio,
              {
                borderColor:     isSelected ? t.accentGold : t.bgPanelBorder,
                backgroundColor: isSelected ? t.accentGold : 'transparent',
              },
            ]}
          >
            {isSelected && (
              <View style={[styles.radioDot, { backgroundColor: '#1A1628' }]} />
            )}
          </View>

          {/* Package info */}
          <View style={styles.pkgInfo}>
            <Text style={[styles.pkgTitle, { color: isSelected ? t.accentGold : t.textPrimary }]}>
              {pkg.title}
            </Text>
            <Text style={[styles.pkgPrice, { color: isSelected ? t.textSecondary : t.textMuted }]}>
              {pkg.description}
            </Text>
          </View>

          {/* Price highlight */}
          <Text style={[styles.priceTag, { color: isSelected ? t.accentGold : t.textSecondary }]}>
            {pkg.priceString}
          </Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Feature row ──────────────────────────────────────────────────────────────
function FeatureRow({
  icon, label, delay,
}: {
  icon: string; label: string; delay: number;
}) {
  const t = useTheme();
  return (
    <Animated.View
      entering={FadeIn.delay(delay).duration(200)}
      style={styles.featureRow}
    >
      <View style={[styles.featureIcon, { backgroundColor: `${t.accentGold}18` }]}>
        <AppIcon name={icon} size={16} color={t.accentGold} />
      </View>
      <Text style={[styles.featureLabel, { color: t.textSecondary }]}>{label}</Text>
      <Text style={[styles.featureCheck, { color: t.accentGreen }]}>✓</Text>
    </Animated.View>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface PaywallScreenProps {
  onClose:     () => void;
  /** Optional: highlighted feature to call out at the top of the screen. */
  sourceFeature?: PremiumFeature;
}

// ─── PaywallScreen ────────────────────────────────────────────────────────────
export function PaywallScreen({ onClose, sourceFeature }: PaywallScreenProps) {
  const t = useTheme();
  const {
    isPremium, isLoading, packages,
    selectedPackage, setSelectedPackage,
    purchase, restore,
  } = useSubscription();

  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRestoring,  setIsRestoring]  = useState(false);

  // Close immediately if already premium
  useEffect(() => {
    if (isPremium) onClose();
  }, [isPremium]);

  // ── Entrance animations ────────────────────────────────────────────────────
  const headerY = useSharedValue(-20);
  const headerO = useSharedValue(0);

  useEffect(() => {
    headerY.value = withSpring(0, { damping: 18, stiffness: 150 });
    headerO.value = withTiming(1, { duration: DURATION.normal });
  }, []);

  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: headerY.value }],
    opacity:   headerO.value,
  }));

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handlePurchase = async () => {
    if (!selectedPackage) return;
    setIsPurchasing(true);

    const result = await purchase();
    setIsPurchasing(false);

    if (result.success) {
      Alert.alert(
        '✦ Welcome to Premium!',
        'Your subscription is now active. Enjoy all premium features.',
        [{ text: 'Start Questing', onPress: onClose }]
      );
    } else if (!result.userCancelled && result.errorMessage) {
      Alert.alert('Purchase Failed', result.errorMessage);
    }
  };

  const handleRestore = async () => {
    setIsRestoring(true);
    const result = await restore();
    setIsRestoring(false);

    if (result.restored) {
      Alert.alert('✦ Restored', 'Your Premium subscription has been restored.', [
        { text: 'Continue', onPress: onClose },
      ]);
    } else {
      Alert.alert(
        'No Purchase Found',
        result.errorMessage ?? 'No active subscription found for this account.'
      );
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      {/* Background gradient orbs */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={[styles.orb, styles.orbTL, { backgroundColor: t.accentGold }]} />
        <View style={[styles.orb, styles.orbBR, { backgroundColor: t.accentPurple }]} />
      </View>

      {/* Close button */}
      <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
        <Text style={[styles.closeBtnText, { color: t.textMuted }]}>✕</Text>
      </TouchableOpacity>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <Animated.View style={[styles.header, headerStyle]}>
          {/* Star diamond */}
          <DiamondIcon size="xl" color={t.accentGold} style={styles.headerDiamond}>
            <Text style={{ fontSize: 28 }}>✦</Text>
          </DiamondIcon>

          <Text style={[styles.premiumLabel, { color: t.accentGold }]}>
            LIFEQUEST PREMIUM
          </Text>

          <Text style={[styles.headline, { color: t.textPrimary }]}>
            Unlock Your Full Quest
          </Text>

          <Text style={[styles.subheadline, { color: t.textSecondary }]}>
            {sourceFeature
              ? `${FEATURE_DESCRIPTIONS[sourceFeature]} — and much more.`
              : 'Everything you need to build an extraordinary life.'}
          </Text>
        </Animated.View>

        <GoldDivider animated margin={SPACING[4]} />

        {/* ── Feature list ────────────────────────────────────────────────── */}
        <View style={styles.features}>
          {PAYWALL_FEATURES.map(({ feature, icon }, i) => (
            <FeatureRow
              key={feature}
              icon={icon}
              label={FEATURE_DESCRIPTIONS[feature] ?? feature}
              delay={i * 50}
            />
          ))}
        </View>

        <GoldDivider margin={SPACING[4]} />

        {/* ── Package selector ────────────────────────────────────────────── */}
        <Text style={[styles.choosePlan, { color: t.textMuted }]}>CHOOSE YOUR PLAN</Text>

        {isLoading ? (
          <ActivityIndicator color={t.accentGold} style={{ marginVertical: SPACING[6] }} />
        ) : (
          <View style={styles.packages}>
            {packages.map((pkg) => (
              <PackageCard
                key={pkg.identifier}
                pkg={pkg}
                isSelected={selectedPackage?.identifier === pkg.identifier}
                onSelect={() => setSelectedPackage(pkg)}
              />
            ))}
          </View>
        )}

        {/* ── CTA button ──────────────────────────────────────────────────── */}
        <TouchableOpacity
          onPress={handlePurchase}
          disabled={isPurchasing || !selectedPackage || isLoading}
          style={[
            styles.ctaBtn,
            { opacity: (isPurchasing || !selectedPackage || isLoading) ? 0.6 : 1 },
          ]}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={[t.accentGold, '#E8A030']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.ctaGradient}
          >
            {isPurchasing ? (
              <ActivityIndicator color="#1A1628" />
            ) : (
              <Text style={[styles.ctaBtnText, { color: '#1A1628' }]}>
                Start Premium{selectedPackage ? ` · ${selectedPackage.priceString}` : ''}
              </Text>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {/* ── Secondary actions ────────────────────────────────────────────── */}
        <TouchableOpacity
          onPress={handleRestore}
          disabled={isRestoring}
          style={styles.restoreBtn}
        >
          <Text style={[styles.restoreText, { color: t.textMuted }]}>
            {isRestoring ? 'Restoring…' : 'Restore Purchases'}
          </Text>
        </TouchableOpacity>

        {/* Legal */}
        <View style={styles.legal}>
          <Text style={[styles.legalText, { color: t.textMuted }]}>
            Subscriptions renew automatically. Cancel anytime in your{' '}
            {/* Platform-specific store settings link */}
          </Text>
          <TouchableOpacity onPress={() => Linking.openURL('https://apps.apple.com/account/subscriptions')}>
            <Text style={[styles.legalLink, { color: t.interactive }]}>
              App Store settings.
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => Linking.openURL('https://lifequest.app/privacy')}>
            <Text style={[styles.legalLink, { color: t.interactive }]}>Privacy Policy</Text>
          </TouchableOpacity>
          <Text style={[styles.legalText, { color: t.textMuted }]}>  ·  </Text>
          <TouchableOpacity onPress={() => Linking.openURL('https://lifequest.app/terms')}>
            <Text style={[styles.legalLink, { color: t.interactive }]}>Terms of Use</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:    { flex: 1, position: 'relative' },
  orb: {
    position:     'absolute',
    borderRadius: RADIUS.full,
    opacity:      0.06,
  },
  orbTL: { width: 300, height: 300, top: -100, left: -100 },
  orbBR: { width: 250, height: 250, bottom: -80, right: -80 },

  closeBtn: {
    position:  'absolute',
    top:       SPACING[6],
    right:     SPACING[5],
    zIndex:    10,
    padding:   SPACING[2],
  },
  closeBtnText: { fontSize: 20 },

  content: {
    padding:       SPACING[5],
    paddingTop:    SPACING[10],
    paddingBottom: SPACING[12],
    alignItems:    'stretch',
  },

  header: { alignItems: 'center', gap: SPACING[2] },
  headerDiamond: { marginBottom: SPACING[2] },
  premiumLabel: {
    fontFamily:    FONTS.display,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: LETTER_SPACING.widest,
  },
  headline: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE['3xl'],
    textAlign:     'center',
    letterSpacing: LETTER_SPACING.tight,
  },
  subheadline: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.base,
    textAlign:  'center',
    lineHeight: 24,
  },

  features: { gap: SPACING[2] },
  featureRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[3],
  },
  featureIcon: {
    width:        36,
    height:       36,
    borderRadius: RADIUS.lg,
    alignItems:   'center',
    justifyContent: 'center',
  },
  featureLabel: { flex: 1, fontFamily: FONTS.body, fontSize: FONT_SIZE.sm },
  featureCheck: { fontFamily: FONTS.bodyBold, fontSize: FONT_SIZE.base },

  choosePlan: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: LETTER_SPACING.widest,
    textAlign:     'center',
    marginBottom:  SPACING[3],
  },
  packages: { gap: SPACING[2], marginBottom: SPACING[5] },

  pkgCard: {
    flexDirection:  'row',
    alignItems:     'center',
    borderWidth:    1,
    borderRadius:   RADIUS.xl,
    padding:        SPACING[4],
    gap:            SPACING[3],
    position:       'relative',
    overflow:       'hidden',
  },
  savingBadge: {
    position:         'absolute',
    top:              0,
    right:            0,
    borderBottomLeftRadius: RADIUS.lg,
    paddingHorizontal: SPACING[2],
    paddingVertical:  2,
  },
  savingText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs },
  radio: {
    width:          22,
    height:         22,
    borderRadius:   11,
    borderWidth:    2,
    alignItems:     'center',
    justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  pkgInfo:  { flex: 1, gap: 2 },
  pkgTitle: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
  pkgPrice: { fontFamily: FONTS.body,         fontSize: FONT_SIZE.xs },
  priceTag: { fontFamily: FONTS.displayBold,  fontSize: FONT_SIZE.lg },

  ctaBtn:      { borderRadius: RADIUS['2xl'], overflow: 'hidden', marginBottom: SPACING[3] },
  ctaGradient: { paddingVertical: SPACING[4], alignItems: 'center', justifyContent: 'center' },
  ctaBtnText:  { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.lg, letterSpacing: 0.5 },

  restoreBtn: { alignItems: 'center', paddingVertical: SPACING[2] },
  restoreText: { fontFamily: FONTS.body, fontSize: FONT_SIZE.sm },

  legal: {
    flexDirection:  'row',
    flexWrap:       'wrap',
    justifyContent: 'center',
    gap:            2,
    marginTop:      SPACING[3],
  },
  legalText: { fontFamily: FONTS.body, fontSize: 10 },
  legalLink: { fontFamily: FONTS.body, fontSize: 10 },
});

export default PaywallScreen;
