import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Modal, Pressable,
  TextInput, ScrollView,
} from 'react-native';
import Animated, { FadeIn, SlideInRight } from 'react-native-reanimated';
import { useTheme, useQuestTheme, QuestPalette } from '../../store/useThemeStore';
import { useDiary, todayStr } from '../../hooks/useDiary';
import { JournalCalendarNav } from './JournalCalendarNav';
import { EntryEditor }        from './EntryEditor';
import { AppIcon, GlassPanel, GoldDivider, IconPicker, SwipeToDelete } from '../ui';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS,
} from '../../constants/theme';
import type DiaryFolder from '../../db/models/DiaryFolder';
import type DiaryEntry  from '../../db/models/DiaryEntry';

// ─── Folder icon + color presets ─────────────────────────────────────────────
const FOLDER_COLORS = ['#9B79F0', '#7C83FD', '#72D97A', '#F4C542', '#E05C6A', '#FFB74D', '#4FC3F7'];

// ─── Navigation layers ───────────────────────────────────────────────────────
// Folders -> Calendar / Notes -> Entry. Each layer is a full page.
type DiaryLayer = 'folders' | 'list' | 'entry';

// ─── New Folder Modal ─────────────────────────────────────────────────────────
function NewFolderModal({
  visible, onClose, onCreate,
}: {
  visible:  boolean;
  onClose:  () => void;
  onCreate: (name: string, icon: string, color: string) => void;
}) {
  const t = useTheme();
  const styles = useStyles();
  const [name,  setName]  = useState('');
  const [icon,  setIcon]  = useState('cool:folder');
  const [color, setColor] = useState(FOLDER_COLORS[0]);

  const handleCreate = () => {
    if (!name.trim()) return;
    onCreate(name.trim(), icon, color);
    setName(''); setIcon('cool:folder'); setColor(FOLDER_COLORS[0]);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.modalScrim, { backgroundColor: 'rgba(10,10,25,0.75)' }]} onPress={onClose}>
        <Pressable>
          <GlassPanel style={styles.newFolderPanel} accentBorder animated>
            <Text style={[styles.newFolderTitle, { color: t.accentGold }]}>New Folder</Text>
            <GoldDivider margin={SPACING[3]} />
            <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Travel, Ideas, Work…"
              placeholderTextColor={t.textMuted}
              style={[styles.nameInput, { color: t.textPrimary, borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
              autoFocus maxLength={40}
            />
            <Text style={[styles.fieldLabel, { color: t.textMuted, marginTop: SPACING[3] }]}>Icon</Text>
            <IconPicker value={icon} onChange={setIcon} color={color} />
            <Text style={[styles.fieldLabel, { color: t.textMuted, marginTop: SPACING[3] }]}>Colour</Text>
            <View style={styles.colorGrid}>
              {FOLDER_COLORS.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setColor(c)}
                  style={[styles.colorSwatch, { backgroundColor: c }, color === c && styles.colorActive]}
                />
              ))}
            </View>
            <GoldDivider margin={SPACING[4]} />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={onClose} style={[styles.btnCancel, { borderColor: t.bgPanelBorder }]}>
                <Text style={[styles.btnText, { color: t.textMuted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreate}
                style={[styles.btnCreate, { backgroundColor: color, opacity: name.trim() ? 1 : 0.5 }]}
              >
                <Text style={[styles.btnText, { color: '#1A1628' }]}>Create</Text>
              </TouchableOpacity>
            </View>
          </GlassPanel>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Folder row ───────────────────────────────────────────────────────────────
function FolderRow({
  folder, isActive, onPress, onDelete, entryCount,
}: {
  folder:     DiaryFolder;
  isActive:   boolean;
  onPress:    () => void;
  onDelete:   (folder: DiaryFolder) => void;
  entryCount: number;
}) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <SwipeToDelete
      enabled={!folder.isDailyJournal}
      confirmTitle={`Delete "${folder.name}"?`}
      confirmMessage="Are you sure you want to delete this folder and all of its notes? This action cannot be undone."
      onDelete={() => onDelete(folder)}
      radius={RADIUS.lg}
      style={{ marginVertical: SPACING[1] }}
    >
      <TouchableOpacity
        onPress={onPress}
        style={[
          styles.folderRow,
          {
            backgroundColor: isActive ? `${folder.colorHex}18` : t.bgCard,
            borderColor:     isActive ? folder.colorHex : t.bgPanelBorder,
          },
        ]}
        activeOpacity={0.75}
      >
        <View style={[styles.folderIconWrap, { backgroundColor: `${folder.colorHex}22` }]}>
          <AppIcon name={folder.icon} size={18} color={folder.colorHex} />
        </View>
        <View style={styles.folderInfo}>
          <Text
            style={[
              styles.folderName,
              {
                color:      isActive ? folder.colorHex : t.textPrimary,
                fontFamily: isActive ? FONTS.bodySemiBold : FONTS.body,
              },
            ]}
            numberOfLines={1}
          >
            {folder.name}
          </Text>
          {folder.isDailyJournal && (
            <Text style={[styles.journalBadge, { color: folder.colorHex }]}>journal</Text>
          )}
        </View>
        {entryCount > 0 && (
          <Text style={[styles.entryCount, { color: t.textMuted }]}>{entryCount}</Text>
        )}
        <Text style={[styles.chevron, { color: t.textMuted }]}>›</Text>
      </TouchableOpacity>
    </SwipeToDelete>
  );
}

// ─── Entry list item ──────────────────────────────────────────────────────────
function EntryItem({
  entry, onPress, onDelete,
}: {
  entry:    DiaryEntry;
  onPress:  () => void;
  onDelete: (id: string) => void;
}) {
  const t = useTheme();
  const styles = useStyles();
  const preview = entry.bodyJson.replace(/[{}\":\\]/g, '').slice(0, 180);

  return (
    <SwipeToDelete
      confirmTitle={entry.title ? `Delete "${entry.title}"?` : `Delete Entry (${formatShortDate(entry.entryDate)})?`}
      confirmMessage="Are you sure you want to delete this journal entry? This action cannot be undone."
      onDelete={() => onDelete(entry.id)}
      radius={RADIUS.lg}
      style={{ marginBottom: SPACING[2] }}
    >
      <TouchableOpacity
        onPress={onPress}
        style={[
          styles.entryItem,
          {
            backgroundColor: t.bgCard,
            borderColor:     t.bgPanelBorder,
          },
        ]}
        activeOpacity={0.75}
      >
        <Text style={[styles.entryDate, { color: t.accentGold }]}>
          {formatShortDate(entry.entryDate)}
        </Text>
        {entry.title ? (
          <Text style={[styles.entryTitle, { color: t.textPrimary }]} numberOfLines={1}>
            {entry.title}
          </Text>
        ) : null}
        <Text style={[styles.entryPreview, { color: t.textMuted }]} numberOfLines={3}>
          {preview || 'Empty entry'}
        </Text>
      </TouchableOpacity>
    </SwipeToDelete>
  );
}

// ─── DiaryScreen ──────────────────────────────────────────────────────────────
export function DiaryScreen() {
  const t = useTheme();
  const q = useQuestTheme();
  const styles = useStyles();

  const {
    folders, activeFolderId, setActiveFolder, journalFolder,
    entries, activeEntryId, setActiveEntry, activeEntry,
    entryDates, attachments,
    createFolder, deleteFolder,
    createEntry, updateBody, updateTitle, deleteEntry, openJournalDate,
    attachImage, removeAttachment,
  } = useDiary();

  const [layer, setLayer] = useState<DiaryLayer>('folders');
  const [newFolderOpen, setNewFolderOpen] = useState(false);

  // Journal calendar state
  const [journalDate, setJournalDate] = useState(todayStr());

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleCreateFolder = useCallback(async (name: string, icon: string, color: string) => {
    await createFolder({ name, icon, colorHex: color });
  }, [createFolder]);

  const handleDeleteFolder = useCallback(async (folder: DiaryFolder) => {
    if (folder.isDailyJournal) return;
    await deleteFolder(folder.id);
  }, [deleteFolder]);

  const handleDeleteEntry = useCallback(async (entryId: string) => {
    await deleteEntry(entryId);
    setLayer('list');
  }, [deleteEntry]);

  const handleOpenFolder = useCallback((folder: DiaryFolder) => {
    setActiveFolder(folder.id);
    setActiveEntry(null);
    setLayer('list');
  }, [setActiveFolder, setActiveEntry]);

  const handleOpenEntry = useCallback((entryId: string) => {
    setActiveEntry(entryId);
    setLayer('entry');
  }, [setActiveEntry]);

  const handleNewEntry = useCallback(async () => {
    if (!activeFolderId) return;
    const entry = await createEntry({ folderId: activeFolderId, entryDate: todayStr() });
    setActiveEntry(entry.id);
    setLayer('entry');
  }, [activeFolderId, createEntry, setActiveEntry]);

  const handleJournalDateSelect = useCallback(async (dateStr: string) => {
    setJournalDate(dateStr);
    await openJournalDate(dateStr);
    setLayer('entry');
  }, [openJournalDate]);

  // Back: Entry -> Calendar / Notes
  const handleBackToEntries = useCallback(() => {
    setActiveEntry(null);
    setLayer('list');
  }, [setActiveEntry]);

  // Back: Calendar / Notes -> Folders
  const handleBackToFolders = useCallback(() => {
    setLayer('folders');
  }, []);

  const isJournalActive = activeFolderId === journalFolder?.id;
  const activeFolder    = folders.find((f) => f.id === activeFolderId);

  // ── Layer 1: Folders ───────────────────────────────────────────────────────
  if (layer === 'folders') {
    return (
      <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
        <View style={styles.foldersHeader}>
          <Text style={[styles.foldersTitle, { color: t.accentGold }]}>DIARY FOLDERS</Text>
          <TouchableOpacity
            onPress={() => setNewFolderOpen(true)}
            style={[styles.addFolderBtn, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
            activeOpacity={0.75}
          >
            <Text style={{ color: t.accentGold, fontSize: 20, lineHeight: 22 }}>+</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={folders}
          keyExtractor={(f) => f.id}
          renderItem={({ item }) => (
            <FolderRow
              folder={item}
              isActive={item.id === activeFolderId}
              onPress={() => handleOpenFolder(item)}
              onDelete={handleDeleteFolder}
              entryCount={item.id === activeFolderId ? entries.length : 0}
            />
          )}
          contentContainerStyle={styles.foldersListContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: t.textMuted }]}>
              No folders yet · tap + to create one
            </Text>
          }
        />

        <NewFolderModal
          visible={newFolderOpen}
          onClose={() => setNewFolderOpen(false)}
          onCreate={handleCreateFolder}
        />
      </View>
    );
  }

  // ── Layer 2: Calendar / Notes ──────────────────────────────────────────────
  if (layer === 'list') {
    return (
      <Animated.View
        entering={SlideInRight.duration(180)}
        style={[styles.root, { backgroundColor: t.bgPrimary }]}
      >
        <View style={[styles.layerHeader, { borderBottomColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}>
          <TouchableOpacity
            onPress={handleBackToFolders}
            style={styles.backBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <AppIcon name="cool:arrow-left" size={18} color={t.textPrimary} />
          </TouchableOpacity>

          {activeFolder && (
            <AppIcon name={activeFolder.icon} size={16} color={activeFolder.colorHex} />
          )}
          <Text
            style={[styles.layerTitle, { color: t.textPrimary }]}
            numberOfLines={1}
          >
            {activeFolder?.name ?? (isJournalActive ? 'Calendar' : 'Notes')}
          </Text>

          {!isJournalActive && (
            <TouchableOpacity
              onPress={handleNewEntry}
              style={[styles.addNoteBtn, { backgroundColor: activeFolder?.colorHex ?? t.accentGold }]}
              activeOpacity={0.8}
            >
              <Text style={styles.addNoteBtnText}>+ Note</Text>
            </TouchableOpacity>
          )}
        </View>

        <FlatList
          data={entries}
          keyExtractor={(e) => e.id}
          renderItem={({ item }) => (
            <EntryItem
              entry={item}
              onPress={() => handleOpenEntry(item.id)}
              onDelete={handleDeleteEntry}
            />
          )}
          ListHeaderComponent={
            isJournalActive ? (
              <View style={styles.calNavWrap}>
                <JournalCalendarNav
                  entryDates={entryDates}
                  selectedDate={journalDate}
                  onSelectDate={handleJournalDateSelect}
                />
              </View>
            ) : null
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: t.textMuted }]}>
              {isJournalActive
                ? 'Pick a date above to write'
                : 'No notes yet · tap + Note to begin'}
            </Text>
          }
        />
      </Animated.View>
    );
  }

  // ── Layer 3: Entry ─────────────────────────────────────────────────────────
  return (
    <Animated.View
      entering={SlideInRight.duration(180)}
      style={[styles.root, { backgroundColor: t.bgPrimary }]}
    >
      {activeEntry ? (
        <EntryEditor
          entry={activeEntry}
          attachments={attachments}
          onBack={handleBackToEntries}
          onUpdateBody={updateBody}
          onUpdateTitle={updateTitle}
          onAttachImage={attachImage}
          onRemoveAttachment={removeAttachment}
          onDelete={handleDeleteEntry}
        />
      ) : (
        <View style={{ flex: 1 }}>
          <View style={[styles.layerHeader, { borderBottomWidth: 1, borderBottomColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}>
            <TouchableOpacity
              onPress={handleBackToEntries}
              style={styles.backBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <AppIcon name="cool:arrow-left" size={18} color={t.textPrimary} />
            </TouchableOpacity>
            <Text style={[styles.layerTitle, { color: t.textPrimary }]}>Entry</Text>
          </View>
          <View style={styles.editorLoading}>
            <Text style={[styles.emptyText, { color: t.textMuted }]}>Opening entry…</Text>
          </View>
        </View>
      )}
    </Animated.View>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

// ─── Styles ───────────────────────────────────────────────────────────────────
function makeDiaryScreenStyles(q: QuestPalette) {
  return StyleSheet.create({
  root: { flex: 1 },

  // Folders layer
  foldersHeader: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    padding:           SPACING[4],
    marginTop:         SPACING[4],
  },
  foldersTitle: {
    fontFamily:    FONTS.displayBold,
    fontSize:      FONT_SIZE.xl,
    letterSpacing: 1,
  },
  addFolderBtn: {
    width: 34, height: 34, borderRadius: RADIUS.full, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  foldersListContent: {
    paddingHorizontal: SPACING[4],
    paddingBottom:     SPACING[12],
  },
  folderRow: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[3],
    paddingHorizontal: SPACING[4],
    paddingVertical:   SPACING[3],
    borderRadius:      q.chronicle ? 6 : 20,
    borderWidth:       1,
  },
  folderIconWrap: {
    width: 38, height: 38, borderRadius: RADIUS.md,
    alignItems: 'center', justifyContent: 'center',
  },
  folderInfo:   { flex: 1, gap: 2 },
  folderName:   { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
  journalBadge: { fontSize: 9, letterSpacing: 0.5, textTransform: 'uppercase' },
  entryCount:   { fontFamily: FONTS.mono, fontSize: FONT_SIZE.sm },
  chevron:      { fontSize: 20, fontFamily: FONTS.body },

  // Calendar / Notes layer
  layerHeader: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[2],
    paddingHorizontal: SPACING[4],
    paddingVertical:   SPACING[3],
    borderBottomWidth: 1,
  },
  backBtn: { padding: SPACING[1], marginRight: SPACING[1] },
  layerTitle: {
    flex:       1,
    fontFamily: FONTS.displayBold,
    fontSize:   FONT_SIZE.lg,
    marginLeft: SPACING[1],
  },
  addNoteBtn: {
    borderRadius:      q.chronicle ? 3 : RADIUS.full,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1.5],
  },
  addNoteBtnText: {
    fontFamily: FONTS.bodyBold,
    fontSize:   FONT_SIZE.xs,
    color:      '#1A1628',
  },
  calNavWrap: { paddingTop: SPACING[4], paddingBottom: SPACING[3] },
  listContent: {
    paddingHorizontal: SPACING[4],
    paddingBottom:     SPACING[16],
  },
  entryItem: {
    borderRadius: q.chronicle ? 6 : 20,
    borderWidth:  1,
    padding:      SPACING[4],
    gap:          3,
  },
  entryDate:    { fontFamily: FONTS.mono,         fontSize: FONT_SIZE.xs },
  entryTitle:   { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
  entryPreview: { fontFamily: FONTS.body,         fontSize: FONT_SIZE.sm, lineHeight: 18 },
  emptyText: {
    fontFamily: FONTS.body,
    fontSize:   FONT_SIZE.sm,
    textAlign:  'center',
    marginTop:  SPACING[6],
    lineHeight: 20,
  },

  editorLoading: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  // Modal
  modalScrim:    { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING[6] },
  newFolderPanel: { width: '100%', maxWidth: 340 },
  newFolderTitle: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.lg, letterSpacing: 1 },
  fieldLabel:    { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: SPACING[1] },
  nameInput:     { fontFamily: FONTS.body, fontSize: FONT_SIZE.base, borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: SPACING[4], paddingVertical: SPACING[3] },
  submitBtn:     { fontFamily: FONTS.bodyBold, fontSize: FONT_SIZE.sm, color: '#1A1628' },
  colorGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2] },
  colorSwatch:   { width: 32, height: 32, borderRadius: RADIUS.full },
  colorActive:   { borderWidth: 3, borderColor: '#fff' },
  modalActions:  { flexDirection: 'row', gap: SPACING[3] },
  btnCancel:     { flex: 1, borderWidth: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[3], alignItems: 'center' },
  btnCreate:     { flex: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[3], alignItems: 'center' },
  btnText:       { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
});
}

const useStyles = () => {
  const q = useQuestTheme();
  return useMemo(() => makeDiaryScreenStyles(q), [q]);
};

export default DiaryScreen;
