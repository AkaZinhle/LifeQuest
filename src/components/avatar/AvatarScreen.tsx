import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useUserStore } from '../../store/useUserStore';
import { useAvatarStore } from '../../store/useAvatarStore';
import { PixelAvatar } from './PixelAvatar';
import { AvatarEditor } from './AvatarEditor';
import { GlassPanel, GoldDivider, XPBar, CoinBadge, DiamondIcon } from '../ui';
import { StreakBadge } from '../gamification/StreakBadge';
import { rankForLevel } from '../../constants/xpTable';
import { AVATAR_PARTS, STARTER_PART_IDS } from '../../constants/avatarParts';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS,
  LETTER_SPACING, SHADOW,
} from '../../constants/theme';

export function AvatarScreen() {
  const t    = useTheme();
  const rank = rankForLevel(useUserStore((s) => s.level));

  const level       = useUserStore((s) => s.level);
  const xpTotal     = useUserStore((s) => s.xpTotal);
  const coins       = useUserStore((s) => s.coins);
  const displayName = useUserStore((s) => s.displayName);

  const unlockedParts = useAvatarStore((s) => s.unlockedParts);

  const [editorOpen, setEditorOpen] = useState(false);

  // ── Unlock stats ───────────────────────────────────────────────────────────
  const totalParts    = AVATAR_PARTS.length;
  const unlockedCount = unlockedParts.size;
  const completionPct = Math.round((unlockedCount / totalParts) * 100);

  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Avatar display ───────────────────────────────────────────── */}
        <Animated.View entering={FadeIn.duration(300)} style={styles.avatarSection}>
          {/* Glow orb behind avatar */}
          <View style={[styles.glowOrb, { backgroundColor: rank.color }]} />

          {/* Avatar */}
          <TouchableOpacity
            onPress={() => setEditorOpen(true)}
            style={styles.avatarTap}
            activeOpacity={0.9}
          >
            <PixelAvatar
              size="xl"
              animated
              showRing
              ringColor={rank.color}
            />
            {/* Edit badge */}
            <View style={[styles.editBadge, { backgroundColor: t.accentGold }]}>
              <Text style={[styles.editBadgeText, { color: '#1A1628' }]}>✏ Edit</Text>
            </View>
          </TouchableOpacity>

          {/* Name + rank */}
          <Text style={[styles.displayName, { color: t.textPrimary }]}>
            {displayName}
          </Text>
          <View style={[styles.rankPill, { backgroundColor: `${rank.color}22`, borderColor: rank.color }]}>
            <Text style={{ fontSize: 14 }}>{rank.icon}</Text>
            <Text style={[styles.rankText, { color: rank.color }]}>
              {rank.title.toUpperCase()}
            </Text>
          </View>
        </Animated.View>

        <GoldDivider animated margin={SPACING[2]} />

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
            <Text style={[styles.statLbl, { color: t.textMuted }]}>Coins</Text>
          </GlassPanel>
        </View>

        {/* ── XP Bar ───────────────────────────────────────────────────── */}
        <GlassPanel style={styles.xpPanel} padding={SPACING[4]}>
          <XPBar />
        </GlassPanel>

        {/* ── Wardrobe completion ───────────────────────────────────────── */}
        <GlassPanel style={styles.wardrobeCard} padding={SPACING[4]}>
          <View style={styles.wardrobeHeader}>
            <DiamondIcon size="sm" color={t.accentGold}>
              <Text style={{ fontSize: 9 }}>🎨</Text>
            </DiamondIcon>
            <Text style={[styles.wardrobeTitle, { color: t.textPrimary }]}>Wardrobe</Text>
            <Text style={[styles.wardrobeCount, { color: t.accentGold }]}>
              {unlockedCount}/{totalParts}
            </Text>
          </View>
          <GoldDivider margin={SPACING[2]} />

          {/* Progress bar */}
          <View style={[styles.wardrobeTrack, { backgroundColor: t.bgCard }]}>
            <View
              style={[
                styles.wardrobeFill,
                {
                  width:           `${completionPct}%`,
                  backgroundColor: t.accentGold,
                },
              ]}
            />
          </View>
          <Text style={[styles.wardrobePct, { color: t.textMuted }]}>
            {completionPct}% unlocked
          </Text>

          <TouchableOpacity
            onPress={() => setEditorOpen(true)}
            style={[styles.customiseBtn, { borderColor: t.accentGold }]}
          >
            <Text style={[styles.customiseBtnText, { color: t.accentGold }]}>
              Open Wardrobe →
            </Text>
          </TouchableOpacity>
        </GlassPanel>

        <View style={{ height: SPACING[12] }} />
      </ScrollView>

      {/* Avatar editor modal */}
      <AvatarEditor
        visible={editorOpen}
        onClose={() => setEditorOpen(false)}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:    { flex: 1 },
  content: { padding: SPACING[4], alignItems: 'center' },

  avatarSection: { alignItems: 'center', paddingTop: SPACING[6], gap: SPACING[3] },
  glowOrb: {
    position:     'absolute',
    top:          0,
    width:        240,
    height:       240,
    borderRadius: 120,
    opacity:      0.08,
    transform:    [{ scaleY: 0.5 }],
  },
  avatarTap:     { position: 'relative' },
  editBadge: {
    position:         'absolute',
    bottom:           -4,
    right:            -4,
    borderRadius:     RADIUS.full,
    paddingHorizontal: SPACING[2],
    paddingVertical:  2,
    ...SHADOW.gold,
  },
  editBadgeText: {
    fontFamily:  FONTS.bodySemiBold,
    fontSize:    FONT_SIZE.xs,
    letterSpacing: 0.5,
  },
  displayName: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE['2xl'],
    letterSpacing: LETTER_SPACING.wide,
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

  wardrobeCard:   { width: '100%' },
  wardrobeHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING[2] },
  wardrobeTitle:  { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
  wardrobeCount:  { fontFamily: FONTS.monoBold, fontSize: FONT_SIZE.sm },
  wardrobeTrack:  { height: 6, borderRadius: RADIUS.full, overflow: 'hidden' },
  wardrobeFill:   { height: '100%', borderRadius: RADIUS.full },
  wardrobePct:    { fontFamily: FONTS.body, fontSize: FONT_SIZE.xs, textAlign: 'right', marginTop: 4 },
  customiseBtn: {
    marginTop:    SPACING[3],
    borderWidth:  1,
    borderRadius: RADIUS.xl,
    paddingVertical: SPACING[2],
    alignItems:   'center',
  },
  customiseBtnText: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm, letterSpacing: 0.5 },
});

export default AvatarScreen;
