import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, Switch, Pressable, Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { AppIcon } from '../ui';
import { SyncStatusBar } from '../ui/SyncStatusBar';
import { feedback } from '../../utils/feedback';
import { useUserStore } from '../../store/useUserStore';
import {
  useThemeStore, useQuestTheme, useUiStyle, resolveTokens, THEME_IDS,
  type ThemeId, type UiStyle, type QuestPalette,
} from '../../store/useThemeStore';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS,
} from '../../constants/theme';
import { WALLPAPERS, CUSTOM_WALLPAPER_ID } from '../../constants/wallpapers';
import type { LandingPage } from '../../db/models/UserProfile';

// ─── Props ────────────────────────────────────────────────────────────────────
interface SettingsScreenProps {
  onNavigate: (screen: string) => void;
}

// ─── Static option lists ──────────────────────────────────────────────────────
const ACCENT_OPTIONS: { id: ThemeId; label: string }[] = [
  { id: 'default',  label: 'Violet'    },
  { id: 'midnight', label: 'Midnight'  },
  { id: 'rosegold', label: 'Rose Gold' },
  { id: 'forest',   label: 'Forest'    },
  { id: 'orange',   label: 'Orange'    },
];

// Accent names for the Chronicle style (game quest menu look).
const CHRONICLE_ACCENT_LABELS: Record<ThemeId, string> = {
  default:  'Gilded',
  midnight: 'Tide',
  rosegold: 'Crimson',
  forest:   'Verdant',
  orange:   'Ember',
};

// Interface style options.
const UI_STYLE_OPTIONS: { id: UiStyle; label: string; sub: string }[] = [
  { id: 'neu',       label: 'Neumorphism', sub: 'Soft raised layers' },
  { id: 'chronicle', label: 'Chronicle',   sub: 'Dark glass and gold' },
];

const LANDING_OPTIONS: { id: LandingPage; label: string }[] = [
  { id: 'dashboard', label: 'Home'     },
  { id: 'todos',     label: 'Quests'   },
  { id: 'habits',    label: 'Habits'   },
  { id: 'dayplan',   label: 'Day Plan' },
  { id: 'diary',     label: 'Diary'    },
];

const SHORTCUTS: { id: string; label: string; sub: string; icon: string }[] = [
  { id: 'avatar',    label: 'Profile & Avatar', sub: 'Photo, name and look',      icon: 'cool:user'      },
  { id: 'shop',      label: 'Reward Shop',      sub: 'Spend your coins',          icon: 'cool:gift'      },
  { id: 'xphistory', label: 'XP History',       sub: 'All XP and coin activity',  icon: 'cool:star'      },
  { id: 'paywall',   label: 'LifeQuest Premium', sub: 'Plans and billing',        icon: 'cool:shield'    },
];

// ─── Section label (diamond bullet in Chronicle) ──────────────────────────────
function SectionLabel({ children }: { children: React.ReactNode }) {
  const q = useQuestTheme();
  const styles = useStyles();
  return (
    <View style={styles.sectionHead}>
      {q.chronicle && <View style={styles.sectionDiamond} />}
      <Text style={styles.sectionLabel}>{children}</Text>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────
export function SettingsScreen({ onNavigate }: SettingsScreenProps) {
  const q = useQuestTheme();
  const styles = useStyles();

  // Theme store
  const mode       = useThemeStore((s) => s.mode);
  const themeId    = useThemeStore((s) => s.themeId);
  const toggleMode = useThemeStore((s) => s.toggleMode);
  const setTheme   = useThemeStore((s) => s.setTheme);
  const uiStyle    = useUiStyle();
  const setUiStyle = useThemeStore((s) => s.setUiStyle);

  // Chronicle wallpaper
  const wallpaper          = useThemeStore((s) => s.wallpaper);
  const customWallpaperUri = useThemeStore((s) => s.customWallpaperUri);
  const setWallpaper       = useThemeStore((s) => s.setWallpaper);
  const setCustomWallpaper = useThemeStore((s) => s.setCustomWallpaper);

  // User store
  const displayName    = useUserStore((s) => s.displayName);
  const defaultLanding = useUserStore((s) => s.defaultLanding);
  const tier           = useUserStore((s) => s.subscriptionTier);
  const updateProfile  = useUserStore((s) => s.updateProfile);

  const [name, setName] = useState(displayName);
  useEffect(() => { setName(displayName); }, [displayName]);

  const nameDirty = name.trim() !== '' && name.trim() !== displayName;

  const handleSaveName = async () => {
    if (!nameDirty) return;
    feedback.success();
    await updateProfile({ displayName: name.trim() });
  };

  const handleLanding = async (id: LandingPage) => {
    if (id === defaultLanding) return;
    feedback.select();
    await updateProfile({ defaultLanding: id });
  };

  const handleAccent = (id: ThemeId) => {
    if (id === themeId) return;
    feedback.select();
    setTheme(id);
  };

  const handleUiStyle = (id: UiStyle) => {
    if (id === uiStyle) return;
    feedback.select();
    setUiStyle(id);
  };

  const handleWallpaper = (id: string) => {
    if (id === wallpaper) return;
    feedback.select();
    setWallpaper(id);
  };

  const handleUploadWallpaper = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [9, 16],
      quality: 0.9,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      feedback.success();
      setCustomWallpaper(result.assets[0].uri);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Appearance ─────────────────────────────────────────────── */}
        <View style={styles.section}>
          <SectionLabel>APPEARANCE</SectionLabel>
          <View style={styles.card}>
            {/* Interface style */}
            <View style={styles.styleHeader}>
              <View style={styles.iconWell}>
                <AppIcon name="cool:layout-template" size={18} color={q.gold} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Interface style</Text>
                <Text style={styles.rowSub}>Choose the look of the whole app</Text>
              </View>
            </View>
            <View style={styles.styleRow}>
              {UI_STYLE_OPTIONS.map((opt) => {
                const selected = opt.id === uiStyle;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => handleUiStyle(opt.id)}
                    style={[styles.styleCard, selected && styles.styleCardActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`${opt.label} interface`}
                    accessibilityState={{ selected }}
                  >
                    {opt.id === 'neu' ? (
                      <View style={styles.previewNeu}>
                        <View style={styles.previewNeuRaised}>
                          <View style={styles.previewNeuWell} />
                        </View>
                      </View>
                    ) : (
                      <View style={styles.previewChronicle}>
                        <View style={styles.previewChDiamond} />
                        <View style={styles.previewChLine} />
                        <View style={styles.previewChCard}>
                          <View style={styles.previewChBar} />
                          <View style={[styles.previewChBar, { width: '55%' }]} />
                        </View>
                      </View>
                    )}
                    <Text style={[styles.styleTitle, selected && { color: q.gold }]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.styleSub}>{opt.sub}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.divider} />

            {/* Dark mode (Neumorphism only) */}
            {uiStyle === 'neu' && (
              <>
                <View style={styles.row}>
                  <View style={styles.iconWell}>
                    <AppIcon name={mode === 'dark' ? 'cool:moon' : 'cool:sun'} size={18} color={q.gold} />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>Dark mode</Text>
                    <Text style={styles.rowSub}>
                      {mode === 'dark' ? 'Dark profile is on' : 'Use the dark profile'}
                    </Text>
                  </View>
                  <Switch
                    value={mode === 'dark'}
                    onValueChange={() => { feedback.select(); toggleMode(); }}
                    trackColor={{ false: q.track, true: q.gold }}
                    thumbColor={mode === 'dark' ? '#FFFFFF' : q.raisedFill}
                    accessibilityLabel="Dark mode"
                  />
                </View>

                <View style={styles.divider} />
              </>
            )}

            {/* Accent colour */}
            <View style={styles.accentHeader}>
              <View style={styles.iconWell}>
                <AppIcon name="cool:palette" size={18} color={q.gold} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Accent colour</Text>
                <Text style={styles.rowSub}>One colour for buttons and highlights</Text>
              </View>
            </View>
            <View style={styles.accentRow}>
              {ACCENT_OPTIONS.map((opt) => {
                const selected = opt.id === themeId;
                const swatch = resolveTokens(opt.id, mode, {}, uiStyle).accentGold;
                const label = uiStyle === 'chronicle' ? CHRONICLE_ACCENT_LABELS[opt.id] : opt.label;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => handleAccent(opt.id)}
                    style={styles.accentItem}
                    accessibilityRole="button"
                    accessibilityLabel={`${label} accent`}
                    accessibilityState={{ selected }}
                  >
                    <View style={[styles.accentRing, q.chronicle && styles.accentRingCh, selected && { borderColor: swatch }]}>
                      <View style={[styles.accentSwatch, q.chronicle && styles.accentSwatchCh, { backgroundColor: swatch }]}>
                        {selected && (
                          <View style={q.chronicle ? { transform: [{ rotate: '-45deg' }] } : undefined}>
                            <AppIcon name="cool:check" size={14} color={q.night} />
                          </View>
                        )}
                      </View>
                    </View>
                    <Text style={[styles.accentLabel, selected && { color: q.ink }]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* ── Wallpaper (Chronicle only) ─────────────────────────────── */}
        {uiStyle === 'chronicle' && (
          <View style={styles.section}>
            <SectionLabel>WALLPAPER</SectionLabel>
            <View style={styles.card}>
              <Text style={[styles.rowSub, { marginTop: SPACING[2] }]}>
                Backdrop behind the glass panels
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.wallpaperRow}
              >
                {WALLPAPERS.map((wp) => {
                  const selected = wallpaper === wp.id;
                  return (
                    <Pressable
                      key={wp.id}
                      onPress={() => handleWallpaper(wp.id)}
                      style={styles.wpItem}
                      accessibilityRole="button"
                      accessibilityLabel={`${wp.label} wallpaper`}
                      accessibilityState={{ selected }}
                    >
                      <View style={[styles.wpThumb, selected && styles.wpThumbActive]}>
                        {wp.source !== undefined ? (
                          <Image source={wp.source} style={styles.wpImg} resizeMode="cover" />
                        ) : (
                          <LinearGradient
                            colors={['#1E3348', '#142436', '#0B141E']}
                            style={styles.wpImg}
                          />
                        )}
                        {selected && (
                          <View style={styles.wpCheck}>
                            <View style={{ transform: [{ rotate: '-45deg' }] }}>
                              <AppIcon name="cool:check" size={11} color={q.night} />
                            </View>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.wpLabel, selected && { color: q.gold }]} numberOfLines={1}>
                        {wp.label}
                      </Text>
                    </Pressable>
                  );
                })}

                {customWallpaperUri && (
                  <Pressable
                    onPress={() => handleWallpaper(CUSTOM_WALLPAPER_ID)}
                    style={styles.wpItem}
                    accessibilityRole="button"
                    accessibilityLabel="Your photo wallpaper"
                    accessibilityState={{ selected: wallpaper === CUSTOM_WALLPAPER_ID }}
                  >
                    <View style={[styles.wpThumb, wallpaper === CUSTOM_WALLPAPER_ID && styles.wpThumbActive]}>
                      <Image source={{ uri: customWallpaperUri }} style={styles.wpImg} resizeMode="cover" />
                      {wallpaper === CUSTOM_WALLPAPER_ID && (
                        <View style={styles.wpCheck}>
                          <View style={{ transform: [{ rotate: '-45deg' }] }}>
                            <AppIcon name="cool:check" size={11} color={q.night} />
                          </View>
                        </View>
                      )}
                    </View>
                    <Text
                      style={[styles.wpLabel, wallpaper === CUSTOM_WALLPAPER_ID && { color: q.gold }]}
                      numberOfLines={1}
                    >
                      Your photo
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  onPress={handleUploadWallpaper}
                  style={styles.wpItem}
                  accessibilityRole="button"
                  accessibilityLabel="Upload a custom wallpaper"
                >
                  <View style={[styles.wpThumb, styles.wpUpload]}>
                    <AppIcon name="cool:square-plus" size={20} color={q.gold} />
                  </View>
                  <Text style={styles.wpLabel} numberOfLines={1}>
                    {customWallpaperUri ? 'Replace' : 'Upload'}
                  </Text>
                </Pressable>
              </ScrollView>
            </View>
          </View>
        )}

        {/* ── Profile ────────────────────────────────────────────────── */}
        <View style={styles.section}>
          <SectionLabel>PROFILE</SectionLabel>
          <View style={styles.card}>
            <View style={styles.nameRow}>
              <View style={styles.nameInputWrap}>
                <Text style={styles.fieldLabel}>Display name</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Hero"
                  placeholderTextColor={q.mute}
                  style={styles.nameInput}
                  maxLength={30}
                  returnKeyType="done"
                  onSubmitEditing={handleSaveName}
                  accessibilityLabel="Display name"
                />
              </View>
              {nameDirty && (
                <Pressable
                  onPress={handleSaveName}
                  style={styles.saveBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Save display name"
                >
                  <Text style={styles.saveBtnText}>Save</Text>
                </Pressable>
              )}
            </View>

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>Start screen</Text>
            <View style={styles.chipRow}>
              {LANDING_OPTIONS.map((opt) => {
                const selected = opt.id === defaultLanding;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => handleLanding(opt.id)}
                    style={[styles.chip, selected && styles.chipActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${opt.label} at launch`}
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.chipText, selected && { color: q.gold }]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* ── Shortcuts ──────────────────────────────────────────────── */}
        <View style={styles.section}>
          <SectionLabel>SHORTCUTS</SectionLabel>
          <View style={styles.card}>
            {SHORTCUTS.map((item, i) => (
              <React.Fragment key={item.id}>
                {i > 0 && <View style={styles.divider} />}
                <Pressable
                  onPress={() => { feedback.tap(); onNavigate(item.id); }}
                  style={styles.row}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                >
                  <View style={styles.iconWell}>
                    <AppIcon name={item.icon} size={17} color={q.gold} />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{item.label}</Text>
                    <Text style={styles.rowSub}>
                      {item.id === 'paywall' && tier === 'premium' ? 'Premium is active' : item.sub}
                    </Text>
                  </View>
                  <AppIcon name="cool:chevron-right" size={18} color={q.mute} />
                </Pressable>
              </React.Fragment>
            ))}
          </View>
        </View>

        {/* ── Cloud sync (status at the bottom) ──────────────────────── */}
        <View style={styles.section}>
          <SectionLabel>CONNECTION</SectionLabel>
          <SyncStatusBar expanded style={styles.syncCard} />
        </View>

        {/* ── About ──────────────────────────────────────────────────── */}
        <View style={styles.section}>
          <SectionLabel>ABOUT</SectionLabel>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.iconWell}>
                <AppIcon name="cool:circle-info" size={17} color={q.gold} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>LifeQuest</Text>
                <Text style={styles.rowSub}>Version 1.0.0 · Made for daily quests</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={{ height: SPACING[10] }} />
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const useStyles = () => {
  const q = useQuestTheme();
  return useMemo(() => makeStyles(q), [q]);
};

const makeStyles = (q: QuestPalette) => StyleSheet.create({
  root:    { flex: 1, backgroundColor: q.bg },
  content: { paddingHorizontal: SPACING[4], paddingTop: SPACING[3] },

  section:      { marginBottom: SPACING[4] },
  sectionHead: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           8,
    marginBottom:  SPACING[2],
    marginLeft:    SPACING[1],
  },
  sectionDiamond: {
    width:           6,
    height:          6,
    backgroundColor: q.gold,
    opacity:         0.9,
    transform:       [{ rotate: '45deg' }],
  },
  sectionLabel: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: q.chronicle ? 2 : 1.2,
    color:         q.chronicle ? q.gold : q.mute,
  },
  card: {
    borderRadius:    q.chronicle ? 6 : 26,
    backgroundColor: q.glassFill,
    paddingHorizontal: SPACING[4],
    paddingVertical: SPACING[2],
    shadowColor:     q.shadow,
    shadowOffset:    { width: 5, height: 7 },
    shadowOpacity:   0.45,
    shadowRadius:    14,
    elevation:       6,
  },
  divider: {
    height:          1,
    backgroundColor: q.lineSoft,
    marginVertical:   SPACING[1],
  },

  row: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[3],
    paddingVertical: SPACING[3],
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.base + 1,
    color:      q.ink,
    letterSpacing: -0.1,
  },
  rowSub: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs + 1,
    color:      q.mute,
  },
  iconWell: {
    width:           38,
    height:          38,
    borderRadius:    q.chronicle ? 4 : 19,
    borderWidth:     q.chronicle ? 1 : 0,
    borderColor:     q.line,
    backgroundColor: q.recessFill,
    alignItems:      'center',
    justifyContent:  'center',
  },

  // Interface style picker
  styleHeader: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[3],
    paddingTop:    SPACING[3],
    paddingBottom: SPACING[2],
  },
  styleRow: {
    flexDirection: 'row',
    gap:           SPACING[3],
    paddingBottom: SPACING[3],
  },
  styleCard: {
    flex:              1,
    borderRadius:      q.chronicle ? 4 : 18,
    borderWidth:       1.5,
    borderColor:       'transparent',
    backgroundColor:   q.recessFill,
    padding:           SPACING[2],
    gap:               4,
  },
  styleCardActive: {
    borderColor:     q.gold,
    backgroundColor: q.accentSoft,
  },
  styleTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm + 1,
    color:      q.ink,
    marginTop:  4,
  },
  styleSub: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.xs,
    color:      q.mute,
  },
  previewNeu: {
    height:            54,
    borderRadius:      12,
    backgroundColor:   '#ECEDF1',
    alignItems:        'center',
    justifyContent:    'center',
  },
  previewNeuRaised: {
    width:           58,
    height:          30,
    borderRadius:    10,
    backgroundColor: '#F7F8FA',
    alignItems:      'center',
    justifyContent:   'center',
    shadowColor:     '#A4ADC0',
    shadowOffset:    { width: 3, height: 4 },
    shadowOpacity:   0.7,
    shadowRadius:    5,
    elevation:       4,
  },
  previewNeuWell: {
    width:           26,
    height:          10,
    borderRadius:    5,
    backgroundColor: '#DDE0E7',
  },
  previewChronicle: {
    height:          54,
    borderRadius:    12,
    backgroundColor: '#16273A',
    borderWidth:     1,
    borderColor:     'rgba(217,190,134,0.45)',
    padding:         8,
    overflow:        'hidden',
  },
  previewChDiamond: {
    position:        'absolute',
    right:           10,
    top:             8,
    width:           14,
    height:          14,
    borderWidth:     1,
    borderColor:     'rgba(217,190,134,0.55)',
    backgroundColor: 'rgba(217,190,134,0.12)',
    transform:       [{ rotate: '45deg' }],
  },
  previewChLine: {
    width:           34,
    height:          3,
    borderRadius:    2,
    backgroundColor: '#D9BE86',
    marginBottom:    6,
  },
  previewChCard: {
    flex:            1,
    borderRadius:    5,
    backgroundColor: 'rgba(236,224,198,0.12)',
    borderWidth:     1,
    borderColor:     'rgba(236,224,198,0.22)',
    paddingHorizontal: 6,
    justifyContent:  'center',
    gap:             4,
  },
  previewChBar: {
    height:          3,
    width:           '80%',
    borderRadius:    2,
    backgroundColor: 'rgba(236,229,216,0.65)',
  },

  // Wallpaper picker
  wallpaperRow: {
    flexDirection: 'row',
    gap:           SPACING[3],
    paddingTop:    SPACING[3],
    paddingBottom: SPACING[3],
    paddingRight:  SPACING[2],
  },
  wpItem: {
    width:      64,
    alignItems: 'center',
    gap:        6,
  },
  wpThumb: {
    width:           64,
    height:          100,
    borderRadius:    q.chronicle ? 4 : 14,
    borderWidth:     1.5,
    borderColor:     q.line,
    backgroundColor: q.recessFill,
    overflow:        'hidden',
  },
  wpThumbActive: {
    borderColor: q.gold,
  },
  wpImg: {
    width:  '100%',
    height: '100%',
  },
  wpCheck: {
    position:        'absolute',
    top:             39,
    left:            21,
    width:           22,
    height:          22,
    borderRadius:    3,
    backgroundColor: q.gold,
    alignItems:      'center',
    justifyContent:  'center',
    transform:       [{ rotate: '45deg' }],
  },
  wpUpload: {
    borderStyle:     'dashed',
    borderColor:     q.gold,
    alignItems:      'center',
    justifyContent:  'center',
  },
  wpLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
    color:      q.mute,
  },

  // Accent picker
  accentHeader: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[3],
    paddingTop:    SPACING[3],
    paddingBottom: SPACING[3],
  },
  accentRow: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    paddingBottom:  SPACING[3],
    paddingHorizontal: SPACING[1],
  },
  accentItem: {
    alignItems: 'center',
    gap:        6,
    flex:       1,
  },
  accentRing: {
    width:           46,
    height:          46,
    borderRadius:    23,
    borderWidth:     2,
    borderColor:     'transparent',
    alignItems:      'center',
    justifyContent:  'center',
  },
  accentRingCh: {
    borderRadius: 7,
    transform:    [{ rotate: '45deg' }],
  },
  accentSwatch: {
    width:           34,
    height:          34,
    borderRadius:    17,
    alignItems:      'center',
    justifyContent:  'center',
  },
  accentSwatchCh: {
    borderRadius: 5,
  },
  accentLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
    color:      q.mute,
  },

  // Profile
  nameRow: {
    flexDirection: 'row',
    alignItems:    'flex-end',
    gap:           SPACING[2],
    paddingTop:    SPACING[3],
    paddingBottom: SPACING[3],
  },
  nameInputWrap: { flex: 1, gap: 4 },
  fieldLabel: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: 1,
    color:         q.mute,
    marginBottom:  2,
  },
  nameInput: {
    fontFamily:        FONTS.bodySemiBold,
    fontSize:          FONT_SIZE.md,
    color:             q.ink,
    backgroundColor:   q.recessFill,
    borderRadius:      RADIUS.xl,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2] + 2,
    borderWidth:       1,
    borderTopColor:    q.recessTop,
    borderLeftColor:   q.recessTop,
    borderBottomColor: q.recessBot,
    borderRightColor:  q.recessBot,
  },
  saveBtn: {
    borderRadius:      q.chronicle ? 4 : RADIUS.full,
    backgroundColor:   q.gold,
    paddingHorizontal: SPACING[4],
    paddingVertical:   SPACING[2] + 2,
    marginBottom:      1,
  },
  saveBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm + 1,
    color:      q.night,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           SPACING[2],
    paddingBottom: SPACING[3],
  },
  chip: {
    borderRadius:      q.chronicle ? 3 : RADIUS.full,
    backgroundColor:   q.recessFill,
    paddingHorizontal: SPACING[3] + 2,
    paddingVertical:   SPACING[2],
    borderWidth:       1,
    borderColor:       'transparent',
  },
  chipActive: {
    borderColor: q.gold,
    backgroundColor: q.accentSoft,
  },
  chipText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.sm + 1,
    color:      q.silver,
  },

  // Sync card sits flush in its section (no extra shadow on the inner wrap)
  syncCard: {
    shadowOpacity: 0,
    elevation:     0,
    backgroundColor: q.glassFill,
  },
});

export default SettingsScreen;
