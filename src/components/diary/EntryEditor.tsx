import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  Image, StyleSheet, Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable,
  NativeSyntheticEvent, TextInputSelectionChangeEventData, TextLayoutEventData,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useUserStore } from '../../store/useUserStore';
import { AppIcon, GoldDivider } from '../ui';
import { dateLabel } from '../../hooks/useDiary';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
} from '../../constants/theme';
import type DiaryEntry from '../../db/models/DiaryEntry';
import type DiaryAttachment from '../../db/models/DiaryAttachment';

// ─── Toolbar button ───────────────────────────────────────────────────────────
function ToolbarBtn({
  icon, label, onPress, active = false, locked = false,
}: {
  icon:     string;
  label:    string;
  onPress:  () => void;
  active?:  boolean;
  locked?:  boolean;
}) {
  const t = useTheme();
  return (
    <TouchableOpacity
      onPress={locked ? undefined : onPress}
      style={[
        styles.toolBtn,
        {
          backgroundColor: active ? `${t.accentGold}22` : 'transparent',
          borderColor:     active ? t.accentGold : 'transparent',
          opacity:         locked ? 0.45 : 1,
        },
      ]}
      activeOpacity={locked ? 1 : 0.7}
    >
      <AppIcon name={icon} size={15} color={t.textSecondary} />
      {locked && (
        <View style={[styles.lockPip, { backgroundColor: t.accentGold }]}>
          <AppIcon name="cool:sparkles" size={7} color="#1A1628" />
        </View>
      )}
    </TouchableOpacity>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface EntryEditorProps {
  entry:        DiaryEntry;
  attachments:  DiaryAttachment[];
  onBack?:      () => void;
  onUpdateBody:  (id: string, body: string) => void;
  onUpdateTitle: (id: string, title: string) => void;
  onAttachImage: (entryId: string) => void;
  onRemoveAttachment: (id: string) => void;
  onDelete:     (id: string) => void;
}

// ─── EntryEditor ──────────────────────────────────────────────────────────────
export function EntryEditor({
  entry, attachments, onBack,
  onUpdateBody, onUpdateTitle, onAttachImage,
  onRemoveAttachment, onDelete,
}: EntryEditorProps) {
  const t          = useTheme();
  const isPremium  = useUserStore((s) => s.subscriptionTier === 'premium');

  // ── Local state for text (debounced save) ──────────────────────────────────
  const [title,       setTitle]       = useState(entry.title);
  const [body,        setBody]        = useState(entry.bodyJson);
  const [isBold,      setIsBold]      = useState(false);
  const [isItalic,    setIsItalic]    = useState(false);
  const [wordCount,   setWordCount]   = useState(
    entry.bodyJson.trim() === '' ? 0 : entry.bodyJson.trim().split(/\s+/).length
  );
  const [saveStatus,  setSaveStatus]  = useState<'saved' | 'saving'>('saved');

  const saveTimer       = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentTitleRef = useRef(entry.title);
  const currentBodyRef  = useRef(entry.bodyJson);
  const entryIdRef      = useRef(entry.id);

  // ── Keyboard cursor tracking ───────────────────────────────────────────────
  const scrollRef     = useRef<ScrollView>(null);
  const scrollYRef    = useRef(0);
  const [viewportH, setViewportH] = useState(0);
  const [titleLayout, setTitleLayout] = useState({ y: 0, height: 0 });
  const [bodyLayout, setBodyLayout] = useState({ y: 0, height: 0, width: 0 });
  const [bodyLines, setBodyLines] = useState<{ y: number; height: number; text: string }[]>([]);
  const [cursor, setCursor] = useState<{ field: 'title' | 'body'; end: number } | null>(null);

  const handleBodyTextLayout = (e: NativeSyntheticEvent<TextLayoutEventData>) => {
    setBodyLines(e.nativeEvent.lines.map((l) => ({ y: l.y, height: l.height, text: l.text })));
  };

  // Keep the cursor above the keyboard. Runs on typing, focus and keyboard resize.
  useEffect(() => {
    if (!cursor || viewportH === 0) return;
    const MARGIN = 28;
    let cursorTop = 0;
    let cursorBottom = 0;

    if (cursor.field === 'title') {
      cursorTop    = titleLayout.y;
      cursorBottom = titleLayout.y + titleLayout.height;
    } else {
      const lines = bodyLines;
      let top: number | null = null;
      let pos = 0;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const lineEnd = pos + line.text.length;
        if (cursor.end <= lineEnd || i === lines.length - 1) {
          top = bodyLayout.y + line.y;
          cursorBottom = top + line.height;
          // Trailing newlines that the mirror text does not report
          if (i === lines.length - 1 && cursor.end > lineEnd) {
            const extra = body.slice(lineEnd, cursor.end).split('\n').length - 1;
            cursorBottom += Math.max(0, extra) * line.height;
          }
          break;
        }
        pos = lineEnd;
        if (body[pos] === '\n') pos += 1; // hard line break
      }
      if (top === null) {
        cursorBottom = bodyLayout.y + bodyLayout.height;
        top = cursorBottom;
      }
      cursorTop = top;
    }

    const scrollY = scrollYRef.current;
    let target: number | null = null;
    if (cursorBottom > scrollY + viewportH - MARGIN) {
      target = cursorBottom - viewportH + MARGIN;
    } else if (cursorTop < scrollY + MARGIN) {
      target = cursorTop - MARGIN;
    }
    if (target !== null) {
      scrollRef.current?.scrollTo({ y: Math.max(0, target), animated: true });
    }
  }, [cursor, viewportH, titleLayout, bodyLayout, bodyLines, body]);

  // ── Sync local state ───────────────────────────────────────────────────────

  // 1. Reset state when switching entries (ID changes)
  useEffect(() => {
    if (entryIdRef.current !== entry.id) {
      entryIdRef.current      = entry.id;
      currentTitleRef.current = entry.title;
      currentBodyRef.current  = entry.bodyJson;
      setTitle(entry.title);
      setBody(entry.bodyJson);
      setWordCount(entry.bodyJson.trim() === '' ? 0 : entry.bodyJson.trim().split(/\s+/).length);
      setSaveStatus('saved');
    }
  }, [entry.id]);

  // 2. Sync from database ONLY when saved and idle (prevents echo/overwrite while typing)
  // This allows external updates (cloud sync) to appear while not editing.
  useEffect(() => {
    if (saveStatus === 'saved') {
      if (entry.title !== title) {
        setTitle(entry.title);
        currentTitleRef.current = entry.title;
      }
      if (entry.bodyJson !== body) {
        setBody(entry.bodyJson);
        currentBodyRef.current = entry.bodyJson;
        setWordCount(entry.bodyJson.trim() === '' ? 0 : entry.bodyJson.trim().split(/\s+/).length);
      }
    }
  }, [entry.title, entry.bodyJson, saveStatus]);

  // Debounced auto-save: 400ms after last keystroke
  const handleBodyChange = (text: string) => {
    setBody(text);
    currentBodyRef.current = text;
    setWordCount(text.trim() === '' ? 0 : text.trim().split(/\s+/).length);
    setSaveStatus('saving');

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      onUpdateBody(entryIdRef.current, currentBodyRef.current);
      setSaveStatus('saved');
    }, 400);
  };

  const handleTitleChange = (text: string) => {
    setTitle(text);
    currentTitleRef.current = text;
    setSaveStatus('saving');

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      onUpdateTitle(entryIdRef.current, currentTitleRef.current);
      setSaveStatus('saved');
    }, 400);
  };

  const handleBlur = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    onUpdateTitle(entryIdRef.current, currentTitleRef.current);
    onUpdateBody(entryIdRef.current, currentBodyRef.current);
    setSaveStatus('saved');
  };

  // Flush latest text on unmount using refs
  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      onUpdateTitle(entryIdRef.current, currentTitleRef.current);
      onUpdateBody(entryIdRef.current, currentBodyRef.current);
    };
  }, [onUpdateTitle, onUpdateBody]);

  const handleVoiceNote = () => {
    if (!isPremium) {
      Alert.alert(
        '✦ Premium Feature',
        'Voice notes are available on the Premium plan. Upgrade to record your thoughts hands-free.',
        [
          { text: 'Maybe Later', style: 'cancel' },
          { text: 'Upgrade', onPress: () => { /* Navigate to paywall */ } },
        ]
      );
    }
  };

  const handleDeleteConfirm = () => {
    Alert.alert(
      'Delete Entry?',
      'This will permanently delete this entry and all its attachments.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => onDelete(entry.id) },
      ]
    );
  };

  return (
    <KeyboardAvoidingView 
      style={[styles.root, { backgroundColor: t.bgPrimary }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
    >
      <Pressable style={{ flex: 1 }} onPress={() => Keyboard.dismiss()} accessible={false}>
        {/* ── Toolbar ─────────────────────────────────────────────────────── */}
        <View style={[styles.toolbar, { borderBottomColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}>
          {onBack && (
            <TouchableOpacity
              onPress={onBack}
              style={styles.backBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <AppIcon name="cool:arrow-left" size={18} color={t.textPrimary} />
            </TouchableOpacity>
          )}
          <ToolbarBtn icon="𝐁"  label="Bold"        onPress={() => setIsBold(!isBold)}     active={isBold}   />
          <ToolbarBtn icon="𝘐"  label="Italic"      onPress={() => setIsItalic(!isItalic)} active={isItalic} />
          <View style={[styles.toolDivider, { backgroundColor: t.bgPanelBorder }]} />
          <ToolbarBtn icon="cool:camera" label="Add Photo"   onPress={() => onAttachImage(entry.id)} />
          <ToolbarBtn icon="cool:microphone" label="Voice Note"  onPress={handleVoiceNote} locked={!isPremium} />
          
          <View style={{ flex: 1 }} />

          {/* Save status badge */}
          <Text style={[styles.saveStatusText, { color: saveStatus === 'saving' ? t.accentGold : t.textMuted }]}>
            {saveStatus === 'saving' ? 'Saving…' : 'Saved ✓'}
          </Text>

          <ToolbarBtn icon="cool:trash" label="Delete"      onPress={handleDeleteConfirm} />
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onLayout={(e) => setViewportH(e.nativeEvent.layout.height)}
          onScroll={(e) => { scrollYRef.current = e.nativeEvent.contentOffset.y; }}
        >
          {/* ── Date header ───────────────────────────────────────────────── */}
          <Text style={[styles.dateHeader, { color: t.textMuted }]}>
            {dateLabel(entry.entryDate)}
          </Text>

          {/* ── Title ─────────────────────────────────────────────────────── */}
          <TextInput
            value={title}
            onChangeText={handleTitleChange}
            onBlur={handleBlur}
            onFocus={() => setCursor({ field: 'title', end: title.length })}
            onSelectionChange={(e) => setCursor({ field: 'title', end: e.nativeEvent.selection.end })}
            onLayout={(e) => setTitleLayout({ y: e.nativeEvent.layout.y, height: e.nativeEvent.layout.height })}
            placeholder="Title (optional)"
            placeholderTextColor={t.textMuted}
            style={[styles.titleInput, { color: t.textPrimary }]}
            multiline={false}
            maxLength={100}
            returnKeyType="next"
          />

          <GoldDivider margin={SPACING[2]} />
          
          {/* ... */}

        {/* ── Image attachments ─────────────────────────────────────────── */}
        {attachments.length > 0 && (
          <ScrollView
            horizontal
            style={styles.imageStrip}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.imageStripContent}
          >
            {attachments.map((att) => (
              <View key={att.id} style={styles.imageWrap}>
                <Image
                  source={{ uri: att.displayUri }}
                  style={styles.attachImage}
                  resizeMode="cover"
                />
                {!att.isSynced && (
                  <View style={styles.uploadingBadge}>
                    <Text style={styles.uploadingText}>↑</Text>
                  </View>
                )}
                <TouchableOpacity
                  onPress={() => onRemoveAttachment(att.id)}
                  style={[styles.removeBtn, { backgroundColor: t.accentRed }]}
                >
                  <Text style={{ color: '#fff', fontSize: 10, fontFamily: FONTS.bodyBold }}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
            {/* Add more button */}
            <TouchableOpacity
              onPress={() => onAttachImage(entry.id)}
              style={[styles.addImageBtn, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
            >
              <Text style={{ color: t.textMuted, fontSize: 22 }}>+</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {/* ── Body ──────────────────────────────────────────────────────── */}
        <TextInput
          value={body}
          onChangeText={handleBodyChange}
          onBlur={handleBlur}
          onFocus={() => setCursor({ field: 'body', end: body.length })}
          onSelectionChange={(e: NativeSyntheticEvent<TextInputSelectionChangeEventData>) =>
            setCursor({ field: 'body', end: e.nativeEvent.selection.end })}
          onLayout={(e) => setBodyLayout({
            y: e.nativeEvent.layout.y,
            height: e.nativeEvent.layout.height,
            width: e.nativeEvent.layout.width,
          })}
          placeholder="Write your thoughts…"
          placeholderTextColor={t.textMuted}
          style={[
            styles.bodyInput,
            {
              color:      t.textPrimary,
              fontWeight: isBold   ? '700' : '400',
              fontStyle:  isItalic ? 'italic' : 'normal',
            },
          ]}
          multiline
          textAlignVertical="top"
          scrollEnabled={false}
          autoCorrect
          spellCheck
        />

        {/* Invisible mirror text: measures body line positions for cursor scroll */}
        <Text
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          onTextLayout={handleBodyTextLayout}
          style={[
            styles.bodyInput,
            styles.mirror,
            {
              width:      bodyLayout.width || undefined,
              fontWeight: isBold   ? '700' : '400',
              fontStyle:  isItalic ? 'italic' : 'normal',
            },
          ]}
        >
          {body}
        </Text>

        {/* Word count */}
        <Text style={[styles.wordCount, { color: t.textMuted }]}>
          {wordCount} {wordCount === 1 ? 'word' : 'words'}
        </Text>
      </ScrollView>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1 },

  toolbar: {
    flexDirection:    'row',
    alignItems:       'center',
    paddingHorizontal: SPACING[3],
    paddingVertical:  SPACING[1],
    borderBottomWidth: 1,
    gap:              SPACING[1],
  },
  backBtn: {
    padding:     SPACING[1],
    marginRight: SPACING[1],
  },
  toolBtn: {
    width:        34,
    height:       34,
    borderRadius: RADIUS.md,
    borderWidth:  1,
    alignItems:   'center',
    justifyContent: 'center',
    position:     'relative',
  },
  lockPip: {
    position:     'absolute',
    top:          -4,
    right:        -4,
    width:        14,
    height:       14,
    borderRadius: RADIUS.full,
    alignItems:   'center',
    justifyContent: 'center',
  },
  toolDivider: { width: 1, height: 20, marginHorizontal: SPACING[1] },
  saveStatusText: {
    fontFamily:       FONTS.mono,
    fontSize:         FONT_SIZE.xs,
    marginHorizontal: SPACING[2],
  },

  scroll: { flex: 1 },
  scrollContent: { padding: SPACING[5], paddingBottom: SPACING[16] },

  dateHeader: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom:  SPACING[3],
  },
  titleInput: {
    fontFamily:   FONTS.displayBold,
    fontSize:     FONT_SIZE.xl,
    letterSpacing: 0.5,
    paddingVertical: SPACING[1],
    minHeight:    42,
  },

  imageStrip:        { flexGrow: 0, marginVertical: SPACING[3] },
  imageStripContent: { gap: SPACING[2], paddingRight: SPACING[2] },
  imageWrap: {
    position:     'relative',
    borderRadius: RADIUS.lg,
    overflow:     'hidden',
  },
  attachImage: {
    width:        120,
    height:       90,
    borderRadius: RADIUS.lg,
  },
  uploadingBadge: {
    position:         'absolute',
    bottom:           SPACING[1],
    right:            SPACING[1],
    backgroundColor:  'rgba(0,0,0,0.6)',
    borderRadius:     RADIUS.full,
    width:            20,
    height:           20,
    alignItems:       'center',
    justifyContent:   'center',
  },
  uploadingText: { color: '#fff', fontSize: 10 },
  removeBtn: {
    position:  'absolute',
    top:       SPACING[1],
    right:     SPACING[1],
    width:     18,
    height:    18,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addImageBtn: {
    width:          80,
    height:         90,
    borderRadius:   RADIUS.lg,
    borderWidth:    1.5,
    borderStyle:    'dashed',
    alignItems:     'center',
    justifyContent: 'center',
  },

  bodyInput: {
    fontFamily:   FONTS.body,
    fontSize:     FONT_SIZE.md,
    lineHeight:   FONT_SIZE.md * 1.75,
    minHeight:    300,
  },
  mirror: {
    position: 'absolute',
    left:     0,
    top:      0,
    opacity:  0,
  },
  wordCount: {
    fontFamily:  FONTS.body,
    fontSize:    FONT_SIZE.xs,
    textAlign:   'right',
    marginTop:   SPACING[4],
  },
});

export default EntryEditor;
