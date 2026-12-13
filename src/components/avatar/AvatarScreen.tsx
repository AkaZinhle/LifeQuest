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
import { AppIcon, GlassPanel, GoldDivider, XPBar, CoinBadge, DiamondIcon } from '../ui';
import { rankForLevel } from '../../constants/xpTable';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS,
  LETTER_SPACING, SHADOW,
} from '../../constants/theme';

export function AvatarScreen() {
  const t               = useTheme();
  const level           = useUserStore((s) => s.level);
  const xpTotal         = useUserStore((s) => s.xpTotal);
  const coins           = useUserStore((s) => s.coins);
  const displayName     = useUserStore((s) => s.displayName);
  const profilePhotoUri = useUserStore((s) => s.profilePhotoUri);
  const updateProfile   = useUserStore((s) => s.updateProfile);
  const setProfilePhoto = useUserStore((s) => s.setProfilePhoto);

  const rank = rankForLevel(level);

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

  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Profile Picture & Name Section ───────────────────────────── */}
        <Animated.View entering={FadeIn.duration(300)} style={styles.avatarSection}>
          {/* Glow orb */}
          <View style={[styles.glowOrb, { backgroundColor: rank.color }]} />

          {/* Profile Picture Frame */}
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

        {/* ── Stat cards ───────────────────────────────────────────────── */}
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

        {/* Photo Hint */}
        <TouchableOpacity
          onPress={handlePickPhoto}
          style={[styles.actionBox, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
        >
          <AppIcon name="cool:camera" size={18} color={t.accentGold} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.actionBoxTitle, { color: t.textPrimary }]}>
              Change Profile Picture
            </Text>
            <Text style={[styles.actionBoxSub, { color: t.textMuted }]}>
              Tap to choose a custom photo from your device
            </Text>
          </View>
          <Text style={{ color: t.accentGold, fontSize: 18 }}>›</Text>
        </TouchableOpacity>

        <View style={{ height: SPACING[12] }} />
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:    { flex: 1 },
  content: { padding: SPACING[4], alignItems: 'center' },

  avatarSection: { alignItems: 'center', paddingTop: SPACING[4], gap: SPACING[2.5], width: '100%' },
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

  actionBox: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[3],
    width:             '100%',
    padding:           SPACING[4],
    borderRadius:      RADIUS.xl,
    borderWidth:       1,
  },
  actionBoxTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.base,
  },
  actionBoxSub: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    marginTop:  1,
  },
});

export default AvatarScreen;
