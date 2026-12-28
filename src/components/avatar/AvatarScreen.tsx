import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, Image, TextInput, Alert,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../store/useThemeStore';
import { useUserStore } from '../../store/useUserStore';
import { useUserStats, formatStatDuration } from '../../hooks/useUserStats';
import { AppIcon, GlassPanel, GoldDivider, XPBar, CoinBadge, DiamondIcon } from '../ui';
import { rankForLevel } from '../../constants/xpTable';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS,
  LETTER_SPACING, SHADOW,
} from '../../constants/theme';

// ─── Props ────────────────────────────────────────────────────────────────────
interface AvatarScreenProps {
  /** Opens the Reward Store from the profile summary. */
  onOpenShop?: () => void;
}

// ─── Small stat tile ──────────────────────────────────────────────────────────
function StatTile({
  icon, value, label, sub, color, wide = false,
}: {
  icon:  string;
  value: string;
  label: string;
  sub?:  string;
  color: string;
  wide?: boolean;
}) {
  const t = useTheme();
  return (
    <GlassPanel
      style={[styles.summaryCard, wide && styles.summaryCardWide]}
      padding={SPACING[3]}
    >
      <View style={styles.summaryTop}>
        <View style={[styles.summaryIcon, { backgroundColor: `${color}22` }]}>
          <AppIcon name={icon} size={14} color={color} />
        </View>
        <Text
          style={[styles.summaryValue, { color: wide ? t.textPrimary : color }]}
          numberOfLines={1}
        >
          {value}
        </Text>
      </View>
      <Text style={[styles.summaryLabel, { color: t.textMuted }]}>{label}</Text>
      {sub ? (
        <Text style={[styles.summarySub, { color: t.textSecondary }]} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </GlassPanel>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────
export function AvatarScreen({ onOpenShop }: AvatarScreenProps) {
  const t               = useTheme();
  const level           = useUserStore((s) => s.level);
  const xpTotal         = useUserStore((s) => s.xpTotal);
  const coins           = useUserStore((s) => s.coins);
  const displayName     = useUserStore((s) => s.displayName);
  const profilePhotoUri = useUserStore((s) => s.profilePhotoUri);
  const updateProfile   = useUserStore((s) => s.updateProfile);
  const setProfilePhoto = useUserStore((s) => s.setProfilePhoto);

  const stats = useUserStats();
  const rank  = rankForLevel(level);

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput,     setNameInput]     = useState(displayName);

  const handlePickPhoto = async () => {
    Alert.alert('Profile Picture', 'Choose an option', [
      {
        text: 'Choose from Library',
        onPress: async () => {
          const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (status !== 'granted') return;
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
          });
          if (!result.canceled && result.assets[0]?.uri) {
            await setProfilePhoto(result.assets[0].uri);
          }
        },
      },
      {
        text: 'Take Photo',
        onPress: async () => {
          const { status } = await ImagePicker.requestCameraPermissionsAsync();
          if (status !== 'granted') return;
          const result = await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.85,
          });
          if (!result.canceled && result.assets[0]?.uri) {
            await setProfilePhoto(result.assets[0].uri);
          }
        },
      },
      ...(profilePhotoUri ? [{
        text: 'Remove Photo',
        style: 'destructive' as const,
        onPress: () => setProfilePhoto(null),
      }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const handleSaveName = async () => {
    if (nameInput.trim()) {
      await updateProfile({ displayName: nameInput.trim() });
    }
    setIsEditingName(false);
  };

  const incompleteSub = stats.incompleteQuests > 0
    ? `${stats.incompleteQuests} still open`
    : 'All done';
  const questRate = stats.totalQuests > 0
    ? Math.round((stats.questsCompleted / stats.totalQuests) * 100)
    : 0;
  const longestIncompleteSub = stats.longestIncompleteDays === null
    ? 'No open quests'
    : stats.longestIncompleteDays <= 0
      ? 'Started today'
      : `${stats.longestIncompleteDays} day${stats.longestIncompleteDays === 1 ? '' : 's'} open`;

  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Reward Store button (top) ─────────────────────────────────── */}
        {onOpenShop && (
          <TouchableOpacity
            onPress={onOpenShop}
            activeOpacity={0.85}
            style={[styles.storeBtn, { borderColor: t.accentGold, backgroundColor: `${t.accentGold}14` }]}
          >
            <View style={[styles.storeIcon, { backgroundColor: `${t.accentGold}22` }]}>
              <AppIcon name="cool:gift" size={18} color={t.accentGold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.storeTitle, { color: t.accentGold }]}>Reward Store</Text>
              <Text style={[styles.storeSub, { color: t.textMuted }]}>
                Edit rewards, set costs and spend your coins
              </Text>
            </View>
            <AppIcon name="cool:chevron-right" size={16} color={t.accentGold} />
          </TouchableOpacity>
        )}

        {/* ── Profile Picture & Name Section ───────────────────────────── */}
        <Animated.View entering={FadeIn.duration(300)} style={styles.avatarSection}>
          {/* Glow orb */}
          <View style={[styles.glowOrb, { backgroundColor: rank.color }]} />

          {/* Profile Picture Frame — tap to change the photo */}
          <TouchableOpacity
            onPress={handlePickPhoto}
            style={[
              styles.profileFrame,
              {
                borderColor: rank.color,
                shadowColor: rank.color,
              },
            ]}
            activeOpacity={0.85}
          >
            {profilePhotoUri ? (
              <Image
                source={{ uri: profilePhotoUri }}
                style={styles.profilePhoto}
                resizeMode="cover"
              />
            ) : (
              <LinearGradient
                colors={[`${rank.color}35`, `${rank.color}15`]}
                style={styles.profilePlaceholder}
              >
                <Text style={[styles.profileInitials, { color: rank.color }]}>
                  {displayName ? displayName.charAt(0).toUpperCase() : 'H'}
                </Text>
              </LinearGradient>
            )}

            {/* Change Photo Badge */}
            <View style={[styles.photoBadge, { backgroundColor: rank.color }]}>
              <AppIcon name="cool:camera" size={12} color="#1A1628" />
            </View>
          </TouchableOpacity>

          {/* Hero Name / Edit Name */}
          {isEditingName ? (
            <View style={styles.nameEditRow}>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                style={[styles.nameTextInput, { color: t.textPrimary, borderColor: t.accentGold }]}
                placeholder="Hero Name"
                placeholderTextColor={t.textMuted}
                autoFocus
                maxLength={24}
              />
              <TouchableOpacity
                onPress={handleSaveName}
                style={[styles.saveNameBtn, { backgroundColor: t.accentGold }]}
              >
                <Text style={styles.saveNameBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => { setNameInput(displayName); setIsEditingName(true); }}
              style={styles.nameDisplayRow}
            >
              <Text style={[styles.displayName, { color: t.textPrimary }]}>
                {displayName || 'Hero'}
              </Text>
              <AppIcon name="cool:pencil" size={14} color={t.accentGold} />
            </TouchableOpacity>
          )}

          {/* Rank Badge */}
          <View style={[styles.rankPill, { backgroundColor: `${rank.color}22`, borderColor: rank.color }]}>
            <AppIcon name={rank.icon} size={14} color={rank.color} />
            <Text style={[styles.rankText, { color: rank.color }]}>
              {rank.title.toUpperCase()}
            </Text>
          </View>
        </Animated.View>

        <GoldDivider animated margin={SPACING[3]} />

        {/* ── Top stat cards ───────────────────────────────────────────── */}
        <View style={styles.statsGrid}>
          {/* Level */}
          <GlassPanel style={styles.statCard} padding={SPACING[3]}>
            <Text style={[styles.statVal, { color: t.accentGold }]}>{level}</Text>
            <Text style={[styles.statLbl, { color: t.textMuted }]}>Level</Text>
          </GlassPanel>

          {/* Total XP */}
          <GlassPanel style={styles.statCard} padding={SPACING[3]}>
            <Text style={[styles.statVal, { color: t.accentGreen }]}>
              {xpTotal >= 1000 ? `${(xpTotal / 1000).toFixed(1)}k` : xpTotal}
            </Text>
            <Text style={[styles.statLbl, { color: t.textMuted }]}>Total XP</Text>
          </GlassPanel>

          {/* Coins */}
          <GlassPanel style={styles.statCard} padding={SPACING[3]}>
            <Text style={[styles.statVal, { color: t.accentGold }]}>
              {coins >= 1000 ? `${(coins / 1000).toFixed(1)}k` : coins}
            </Text>
            <Text style={[styles.statLbl, { color: t.textMuted }]}>Quest Coins</Text>
          </GlassPanel>
        </View>

        {/* ── XP Bar ───────────────────────────────────────────────────── */}
        <GlassPanel style={styles.xpPanel} padding={SPACING[4]}>
          <XPBar />
        </GlassPanel>

        {/* ── User Summary ─────────────────────────────────────────────── */}
        <View style={styles.sectionHeader}>
          <DiamondIcon size="sm" color={t.accentGold}>
            <AppIcon name="cool:sparkles" size={10} color={t.accentGold} />
          </DiamondIcon>
          <Text style={[styles.sectionTitle, { color: t.accentGold }]}>Summary</Text>
          <View style={[styles.sectionLine, { backgroundColor: t.bgPanelBorder }]} />
        </View>

        <View style={styles.summaryGrid}>
          <StatTile
            icon="cool:sword"
            value={String(stats.questsCompleted)}
            label="Quests completed"
            sub={`${questRate}% of all quests`}
            color={t.accentGold}
          />
          <StatTile
            icon="cool:clipboard-list"
            value={String(stats.totalQuests)}
            label="Number of quests"
            sub={incompleteSub}
            color={t.interactive}
          />
          <StatTile
            icon="cool:flame"
            value={String(stats.habitCompletions)}
            label="Habit completions"
            sub="All-time check-ins"
            color={t.accentGreen}
          />
          <StatTile
            icon="cool:trophy"
            value={`${stats.longestStreak} days`}
            label="Longest streak"
            sub="Best habit streak"
            color={t.accentGold}
          />
          <StatTile
            icon="cool:flame"
            value={`${stats.longestOngoingStreak} days`}
            label="Longest ongoing streak"
            sub="Running right now"
            color={t.accentRed}
          />
          <StatTile
            icon="cool:clock"
            value={formatStatDuration(stats.avgQuestCompletionMs)}
            label="Avg quest time"
            sub="Create to complete"
            color={t.interactive}
          />
          <StatTile
            icon="cool:calendar"
            value={stats.longestIncompleteTitle ?? 'None'}
            label="Longest incomplete quest"
            sub={longestIncompleteSub}
            color={t.accentRed}
            wide
          />
        </View>

        <View style={{ height: SPACING[12] }} />
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:    { flex: 1 },
  content: { padding: SPACING[4], alignItems: 'center' },

  // Reward Store button
  storeBtn: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[3],
    width:             '100%',
    borderWidth:       1,
    borderRadius:      RADIUS.xl,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[3],
    marginBottom:      SPACING[4],
  },
  storeIcon: {
    width:          38,
    height:         38,
    borderRadius:   RADIUS.lg,
    alignItems:     'center',
    justifyContent: 'center',
  },
  storeTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.base,
  },
  storeSub: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    marginTop:  1,
  },

  avatarSection: { alignItems: 'center', paddingTop: SPACING[1], gap: SPACING[2.5], width: '100%' },
  glowOrb: {
    position:     'absolute',
    top:          0,
    width:        240,
    height:       240,
    borderRadius: 120,
    opacity:      0.08,
    transform:    [{ scaleY: 0.5 }],
  },
  profileFrame: {
    width:          110,
    height:         110,
    borderRadius:   55,
    borderWidth:    3,
    position:       'relative',
    justifyContent: 'center',
    alignItems:     'center',
    overflow:       'visible',
    shadowOffset:   { width: 0, height: 0 },
    shadowOpacity:  0.8,
    shadowRadius:   12,
    elevation:      8,
  },
  profilePhoto: {
    width:        100,
    height:       100,
    borderRadius: 50,
  },
  profilePlaceholder: {
    width:          100,
    height:         100,
    borderRadius:   50,
    alignItems:     'center',
    justifyContent: 'center',
  },
  profileInitials: {
    fontFamily: FONTS.displayBold,
    fontSize:   44,
  },
  photoBadge: {
    position:        'absolute',
    bottom:          -2,
    right:           -2,
    width:           28,
    height:          28,
    borderRadius:    14,
    alignItems:      'center',
    justifyContent:  'center',
    borderWidth:     1.5,
    borderColor:     '#1A1628',
    ...SHADOW.gold,
  },
  nameDisplayRow: {
    flexDirection: 'row',
    alignItems:    'center',
    paddingVertical: SPACING[1],
  },
  displayName: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE['2xl'],
    letterSpacing: LETTER_SPACING.wide,
  },
  nameEditRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
  },
  nameTextInput: {
    fontFamily:   FONTS.bodySemiBold,
    fontSize:     FONT_SIZE.lg,
    borderWidth:  1,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1],
    minWidth:     160,
    textAlign:    'center',
  },
  saveNameBtn: {
    borderRadius:      RADIUS.lg,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1.5],
  },
  saveNameBtnText: {
    fontFamily: FONTS.bodyBold,
    fontSize:   FONT_SIZE.sm,
    color:      '#1A1628',
  },
  rankPill: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[2],
    borderWidth:      1,
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[4],
    paddingVertical:  SPACING[1],
  },
  rankText: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.xs, letterSpacing: 2 },

  statsGrid: {
    flexDirection: 'row',
    gap:           SPACING[3],
    width:         '100%',
    marginBottom:  SPACING[3],
  },
  statCard: { flex: 1, alignItems: 'center' },
  statVal:  { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE['2xl'] },
  statLbl:  { fontFamily: FONTS.body,        fontSize: FONT_SIZE.xs, marginTop: 2 },

  xpPanel: { width: '100%', marginBottom: SPACING[3] },

  // Summary
  sectionHeader: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
    width:         '100%',
    marginBottom:  SPACING[2],
    marginTop:     SPACING[1],
  },
  sectionTitle: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  sectionLine: {
    flex:   1,
    height: 1,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           SPACING[2],
    width:         '100%',
    marginBottom:  SPACING[3],
  },
  summaryCard: {
    width: '48%',
  },
  summaryCardWide: {
    width: '100%',
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
  },
  summaryIcon: {
    width:          26,
    height:         26,
    borderRadius:   RADIUS.sm,
    alignItems:     'center',
    justifyContent: 'center',
  },
  summaryValue: {
    flex:       1,
    fontFamily: FONTS.monoBold,
    fontSize:   FONT_SIZE.md,
  },
  summaryLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
    marginTop:  SPACING[1.5],
  },
  summarySub: {
    fontFamily: FONTS.body,
    fontSize:   10,
    marginTop:  1,
  },
});

export default AvatarScreen;
