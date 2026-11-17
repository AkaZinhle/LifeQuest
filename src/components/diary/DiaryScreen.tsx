import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Alert, Modal, Pressable,
  TextInput, ScrollView, useWindowDimensions,
} from 'react-native';
import Animated, {
  FadeIn, SlideInRight, Layout,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useDiary, todayStr, dateLabel } from '../../hooks/useDiary';
import { JournalCalendarNav } from './JournalCalendarNav';
import { EntryEditor }        from './EntryEditor';
import { GlassPanel, GoldDivider, DiamondIcon, SwipeToDelete } from '../ui';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS, SHADOW,
  LETTER_SPACING, BREAKPOINTS,
} from '../../constants/theme';
import type DiaryFolder from '../../db/models/DiaryFolder';
import type DiaryEntry  from '../../db/models/DiaryEntry';

// ─── Folder icon + color presets ─────────────────────────────────────────────
const FOLDER_ICONS  = ['📔', '📁', '📝', '💭', '✍️', '🗒', '📓', '🔖', '📜', '💡'];
const FOLDER_COLORS = ['#9B79F0', '#7C83FD', '#72D97A', '#F4C542', '#E05C6A', '#FFB74D', '#4FC3F7'];

// ─── New Folder Modal ─────────────────────────────────────────────────────────
function NewFolderModal({
  visible, onClose, onCreate,
}: {
  visible:  boolean;
  onClose:  () => void;
  onCreate: (name: string, icon: string, color: string) => void;
}) {
  const t = useTheme();
  const [name,  setName]  = useState('');
  const [icon,  setIcon]  = useState(FOLDER_ICONS[1]);
  const [color, setColor] = useState(FOLDER_COLORS[0]);

  const handleCreate = () => {
    if (!name.trim()) return;
    onCreate(name.trim(), icon, color);
    setName(''); setIcon(FOLDER_ICONS[1]); setColor(FOLDER_COLORS[0]);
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
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {FOLDER_ICONS.map((ic) => (
                <TouchableOpacity
                  key={ic}
                  onPress={() => setIcon(ic)}
                  style={[
                    styles.iconOpt,
                    {
                      backgroundColor: icon === ic ? `${color}33` : t.bgCard,
                      borderColor:     icon === ic ? color : t.bgPanelBorder,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 20 }}>{ic}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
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
  return (
    <SwipeToDelete
      enabled={!folder.isDailyJournal}
      confirmTitle={`Delete "${folder.name}"?`}
      confirmMessage="Are you sure you want to delete this folder and all of its notes? This action cannot be undone."
      onDelete={() => onDelete(folder)}
      radius={RADIUS.md}
      style={{ marginVertical: 1 }}
    >
      <TouchableOpacity
        onPress={onPress}
        style={[
          styles.folderRow,
          {
            backgroundColor: isActive ? `${folder.colorHex}18` : 'transparent',
            borderLeftColor: folder.colorHex,
            borderLeftWidth: isActive ? 3 : 0,
          },
        ]}
      >
        <Text style={{ fontSize: 16 }}>{folder.icon}</Text>
        <View style={styles.folderInfo}>
          <Text
            style={[
              styles.folderName,
              {
                color:      isActive ? folder.colorHex : t.textSecondary,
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
      </TouchableOpacity>
    </SwipeToDelete>
  );
}

// ─── Entry list item ──────────────────────────────────────────────────────────
function EntryItem({
  entry, isActive, onPress, onDelete,
}: {
  entry:    DiaryEntry;
  isActive: boolean;
  onPress:  () => void;
  onDelete: (id: string) => void;
}) {
  const t = useTheme();
  const preview = entry.bodyJson.replace(/[{}":\\]/g, '').slice(0, 80);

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
            backgroundColor: isActive ? `${t.interactive}15` : t.bgCard,
            borderColor:     isActive ? t.interactive : t.bgPanelBorder,
            marginBottom:    0,
          },
        ]}
      >
        <Text style={[styles.entryDate, { color: t.accentGold }]}>
          {formatShortDate(entry.entryDate)}
        </Text>
        {entry.title ? (
          <Text style={[styles.entryTitle, { color: t.textPrimary }]} numberOfLines={1}>
            {entry.title}
          </Text>
        ) : null}
        <Text style={[styles.entryPreview, { color: t.textMuted }]} numberOfLines={2}>
          {preview || 'Empty entry'}
        </Text>
      </TouchableOpacity>
    </SwipeToDelete>
  );
}

// ─── DiaryScreen ──────────────────────────────────────────────────────────────
export function DiaryScreen() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const isTablet  = width >= BREAKPOINTS.tablet;

  const {
    folders, activeFolderId, setActiveFolder, journalFolder,
    entries, activeEntryId, setActiveEntry, activeEntry,
    entryDates, attachments, loading,
    createFolder, updateFolder, deleteFolder,
    createEntry, updateBody, updateTitle, deleteEntry, openJournalDate,
    attachImage, removeAttachment,
  } = useDiary();

  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [showFolders,   setShowFolders]   = useState(isTablet);
  const [showEntries,   setShowEntries]   = useState(isTablet);

  // Journal calendar state
  const [journalDate, setJournalDate] = useState(todayStr());

  // On mobile, when an entry is opened, auto-collapse sidebars so editor gets full width
  useEffect(() => {
    if (!isTablet && activeEntryId) {
      setShowFolders(false);
      setShowEntries(false);
    }
  }, [activeEntryId, isTablet]);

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
  }, [deleteEntry]);

  const handleNewEntry = useCallback(async () => {
    if (!activeFolderId) return;
    const entry = await createEntry({ folderId: activeFolderId, entryDate: todayStr() });
    setActiveEntry(entry.id);
    if (!isTablet) {
      setShowFolders(false);
      setShowEntries(false);
    }
  }, [activeFolderId, createEntry, setActiveEntry, isTablet]);

  const handleJournalDateSelect = useCallback(async (dateStr: string) => {
    setJournalDate(dateStr);
    await openJournalDate(dateStr);
  }, [openJournalDate]);

  const isJournalActive = activeFolderId === journalFolder?.id;
  const activeFolder    = folders.find((f) => f.id === activeFolderId);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      {/* ── Top navigation / sidebar toggle bar ───────────────────────── */}
      <View style={[styles.topBar, { borderBottomColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}>
        <TouchableOpacity
          onPress={() => setShowFolders(!showFolders)}
          style={[
            styles.toggleBtn,
            {
              borderColor:     showFolders ? t.accentGold : t.bgPanelBorder,
              backgroundColor: showFolders ? `${t.accentGold}18` : 'transparent',
            },
          ]}
          activeOpacity={0.7}
        >
          <Text style={{ fontSize: 13 }}>📁</Text>
          <Text style={[styles.toggleBtnText, { color: showFolders ? t.accentGold : t.textMuted }]}>
            Folders {showFolders ? '◀' : '▶'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setShowEntries(!showEntries)}
          style={[
            styles.toggleBtn,
            {
              borderColor:     showEntries ? (activeFolder?.colorHex ?? t.interactive) : t.bgPanelBorder,
              backgroundColor: showEntries ? `${activeFolder?.colorHex ?? t.interactive}18` : 'transparent',
            },
          ]}
          activeOpacity={0.7}
        >
          <Text style={{ fontSize: 13 }}>📋</Text>
          <Text style={[styles.toggleBtnText, { color: showEntries ? (activeFolder?.colorHex ?? t.textPrimary) : t.textMuted }]}>
            {isJournalActive ? 'Calendar' : 'Notes'} {showEntries ? '◀' : '▶'}
          </Text>
        </TouchableOpacity>

        <View style={{ flex: 1 }} />

        {/* Active folder name badge */}
        {activeFolder && (
          <View style={[styles.activeFolderChip, { borderColor: t.bgPanelBorder, backgroundColor: t.bgPrimary }]}>
            <Text style={{ fontSize: 13 }}>{activeFolder.icon}</Text>
            <Text style={[styles.activeFolderChipText, { color: activeFolder.colorHex }]} numberOfLines={1}>
              {activeFolder.name}
            </Text>
          </View>
        )}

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

      {/* ── Main body area ────────────────────────────────────────────── */}
      <View style={styles.body}>
        {/* ── Folder sidebar ──────────────────────────────────────────────── */}
        {showFolders && (
          <Animated.View
            entering={FadeIn.duration(150)}
            style={[
              styles.folderSidebar,
              {
                width: isTablet ? 170 : Math.min(180, width * 0.45),
                borderRightColor: t.bgPanelBorder,
                backgroundColor: t.bgPrimary,
              },
            ]}
          >
            <View style={styles.sidebarHeader}>
              <Text style={[styles.sidebarTitle, { color: t.accentGold }]}>NOTES</Text>
              <View style={{ flexDirection: 'row', gap: SPACING[1], alignItems: 'center' }}>
                <TouchableOpacity
                  onPress={() => setNewFolderOpen(true)}
                  style={[styles.addBtn, { borderColor: t.bgPanelBorder, backgroundColor: t.bgCard }]}
                >
                  <Text style={{ color: t.accentGold, fontSize: 16, lineHeight: 18 }}>+</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setShowFolders(false)}
                  style={[styles.collapseBtn, { borderColor: t.bgPanelBorder }]}
                >
                  <Text style={{ color: t.textMuted, fontSize: 11 }}>◀</Text>
                </TouchableOpacity>
              </View>
            </View>
            <GoldDivider margin={SPACING[1]} />

            <ScrollView showsVerticalScrollIndicator={false}>
              {folders.map((folder) => (
                <FolderRow
                  key={folder.id}
                  folder={folder}
                  isActive={folder.id === activeFolderId}
                  onPress={() => {
                    setActiveFolder(folder.id);
                    setActiveEntry(null);
                    if (!isTablet) {
                      setShowFolders(false);
                      setShowEntries(true);
                    }
                  }}
                  onDelete={handleDeleteFolder}
                  entryCount={folder.id === activeFolderId ? entries.length : 0}
                />
              ))}
            </ScrollView>
          </Animated.View>
        )}

        {/* ── Entry panel ─────────────────────────────────────────────────── */}
        {showEntries && (
          <Animated.View
            entering={FadeIn.duration(150)}
            style={[
              styles.entryPanel,
              {
                width: isTablet
                  ? 220
                  : (showFolders ? Math.min(200, width * 0.5) : Math.min(300, width * 0.85)),
                borderRightColor: t.bgPanelBorder,
                backgroundColor: t.bgPrimary,
              },
            ]}
          >
            {/* Journal calendar nav (pinned to top for journal folder) */}
            {isJournalActive && (
              <View style={styles.calNavWrap}>
                <JournalCalendarNav
                  entryDates={entryDates}
                  selectedDate={journalDate}
                  onSelectDate={(ds) => {
                    handleJournalDateSelect(ds);
                    if (!isTablet) {
                      setShowEntries(false);
                      setShowFolders(false);
                    }
                  }}
                />
              </View>
            )}

            {/* Entry list header */}
            <View style={[styles.entryListHeader, { borderBottomColor: t.bgPanelBorder }]}>
              <Text style={[styles.folderTitle, { color: t.textPrimary }]} numberOfLines={1}>
                {activeFolder?.icon} {activeFolder?.name}
              </Text>
              <View style={{ flexDirection: 'row', gap: SPACING[1], alignItems: 'center' }}>
                {!isJournalActive && (
                  <TouchableOpacity
                    onPress={handleNewEntry}
                    style={[styles.newEntryBtn, { borderColor: activeFolder?.colorHex ?? t.bgPanelBorder }]}
                  >
                    <Text style={{ color: activeFolder?.colorHex ?? t.accentGold, fontSize: 16 }}>+</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => setShowEntries(false)}
                  style={[styles.collapseBtn, { borderColor: t.bgPanelBorder }]}
                >
                  <Text style={{ color: t.textMuted, fontSize: 11 }}>◀</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Entry list */}
            <FlatList
              data={entries}
              keyExtractor={(e) => e.id}
              renderItem={({ item }) => (
                <EntryItem
                  entry={item}
                  isActive={item.id === activeEntryId}
                  onPress={() => {
                    setActiveEntry(item.id);
                    if (!isTablet) {
                      setShowEntries(false);
                      setShowFolders(false);
                    }
                  }}
                  onDelete={handleDeleteEntry}
                />
              )}
              contentContainerStyle={styles.entryListContent}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <Text style={[styles.emptyText, { color: t.textMuted }]}>
                  {isJournalActive
                    ? 'Select a date above to write'
                    : 'No notes yet · tap + to begin'}
                </Text>
              }
            />
          </Animated.View>
        )}

        {/* ── Editor panel ────────────────────────────────────────────────── */}
        <View style={styles.editorPanel}>
          {activeEntry ? (
            <Animated.View
              key={activeEntry.id}
              entering={SlideInRight.duration(200)}
              style={{ flex: 1 }}
            >
              <EntryEditor
                entry={activeEntry}
                attachments={attachments}
                onUpdateBody={updateBody}
                onUpdateTitle={updateTitle}
                onAttachImage={attachImage}
                onRemoveAttachment={removeAttachment}
                onDelete={deleteEntry}
              />
            </Animated.View>
          ) : (
            <View style={styles.editorEmpty}>
              <DiamondIcon size="xl" color={t.bgCard}>
                <Text style={{ fontSize: 26 }}>📔</Text>
              </DiamondIcon>
              <Text style={[styles.emptyEditorText, { color: t.textSecondary }]}>
                {isJournalActive ? 'Select a date from calendar to write' : 'Select or create a note'}
              </Text>
              {!showEntries && (
                <TouchableOpacity
                  onPress={() => setShowEntries(true)}
                  style={[styles.openNotesBtn, { borderColor: t.accentGold, backgroundColor: `${t.accentGold}18` }]}
                >
                  <Text style={{ color: t.accentGold, fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm }}>
                    📋 Open {isJournalActive ? 'Calendar' : 'Notes List'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </View>

      {/* New folder modal */}
      <NewFolderModal
        visible={newFolderOpen}
        onClose={() => setNewFolderOpen(false)}
        onCreate={handleCreateFolder}
      />
    </View>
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
const styles = StyleSheet.create({
  root: { flex: 1 },

  topBar: {
    flexDirection:     'row',
    alignItems:        'center',
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2],
    borderBottomWidth: 1,
    gap:               SPACING[2],
  },
  toggleBtn: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[1],
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[2.5],
    paddingVertical:   SPACING[1],
  },
  toggleBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
  activeFolderChip: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[1],
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[2.5],
    paddingVertical:   SPACING[1],
    maxWidth:          140,
  },
  activeFolderChipText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
  addNoteBtn: {
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1],
  },
  addNoteBtnText: {
    fontFamily: FONTS.bodyBold,
    fontSize:   FONT_SIZE.xs,
    color:      '#1A1628',
  },

  body: {
    flex:          1,
    flexDirection: 'row',
  },

  folderSidebar: {
    borderRightWidth: 1,
    paddingTop:       SPACING[3],
  },
  sidebarHeader: {
    flexDirection:    'row',
    alignItems:       'center',
    justifyContent:   'space-between',
    paddingHorizontal: SPACING[3],
    marginBottom:     SPACING[1],
  },
  sidebarTitle: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.xs, letterSpacing: 2.5 },
  addBtn: {
    width: 22, height: 22, borderRadius: RADIUS.md, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  collapseBtn: {
    width: 22, height: 22, borderRadius: RADIUS.md, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  folderRow: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[2],
    paddingHorizontal: SPACING[3],
    paddingVertical:  SPACING[2],
    marginHorizontal: SPACING[1],
    borderRadius:     RADIUS.md,
    marginVertical:   1,
  },
  folderInfo:   { flex: 1, gap: 1 },
  folderName:   { fontSize: FONT_SIZE.xs },
  journalBadge: { fontSize: 8, letterSpacing: 0.5, textTransform: 'uppercase' },
  entryCount:   { fontFamily: FONTS.mono, fontSize: FONT_SIZE.xs },

  entryPanel: {
    borderRightWidth: 1,
    flexDirection:    'column',
  },
  calNavWrap: { padding: SPACING[2] },
  entryListHeader: {
    flexDirection:    'row',
    alignItems:       'center',
    justifyContent:   'space-between',
    paddingHorizontal: SPACING[3],
    paddingVertical:  SPACING[2],
    borderBottomWidth: 1,
  },
  folderTitle:   { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm, flex: 1 },
  newEntryBtn: {
    width: 22, height: 22, borderRadius: RADIUS.md, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  entryListContent: { padding: SPACING[2] },
  entryItem: {
    borderRadius:  RADIUS.lg,
    borderWidth:   1,
    padding:       SPACING[3],
    marginBottom:  SPACING[2],
    gap:           2,
  },
  entryDate:    { fontFamily: FONTS.mono,         fontSize: FONT_SIZE.xs },
  entryTitle:   { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm },
  entryPreview: { fontFamily: FONTS.body,         fontSize: FONT_SIZE.xs, lineHeight: 16 },
  emptyText:    { fontFamily: FONTS.body,         fontSize: FONT_SIZE.xs, textAlign: 'center', marginTop: SPACING[4], lineHeight: 18, color: 'gray' },

  editorPanel: { flex: 1 },
  editorEmpty: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    gap: SPACING[3],
    padding: SPACING[4],
  },
  emptyEditorText: {
    fontFamily: FONTS.body, fontSize: FONT_SIZE.base, textAlign: 'center',
  },
  openNotesBtn: {
    borderWidth:       1,
    borderRadius:      RADIUS.full,
    paddingHorizontal: SPACING[4],
    paddingVertical:   SPACING[2],
  },

  // Modal
  modalScrim:    { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING[6] },
  newFolderPanel: { width: '100%', maxWidth: 340 },
  newFolderTitle: { fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.lg, letterSpacing: 1 },
  fieldLabel:    { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.xs, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: SPACING[1] },
  nameInput:     { fontFamily: FONTS.body, fontSize: FONT_SIZE.base, borderWidth: 1, borderRadius: RADIUS.lg, paddingHorizontal: SPACING[4], paddingVertical: SPACING[3] },
  iconOpt:       { width: 42, height: 42, borderRadius: RADIUS.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginRight: SPACING[2] },
  colorGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2] },
  colorSwatch:   { width: 32, height: 32, borderRadius: RADIUS.full },
  colorActive:   { borderWidth: 3, borderColor: '#fff' },
  modalActions:  { flexDirection: 'row', gap: SPACING[3] },
  btnCancel:     { flex: 1, borderWidth: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[3], alignItems: 'center' },
  btnCreate:     { flex: 1, borderRadius: RADIUS.xl, paddingVertical: SPACING[3], alignItems: 'center' },
  btnText:       { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.base },
});

export default DiaryScreen;
