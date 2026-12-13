import { useState, useEffect, useCallback, useRef } from 'react';
import { Q } from '@nozbe/watermelondb';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { database, collections } from '../db';
import { uploadPendingAttachments } from '../services/DiaryAttachmentSync';
import { isSyncAvailable } from '../services/supabase';
import type DiaryFolder from '../db/models/DiaryFolder';
import type DiaryEntry  from '../db/models/DiaryEntry';
import type DiaryAttachment from '../db/models/DiaryAttachment';

const LAST_DIARY_ENTRY_KEY  = '@lifequest_last_diary_entry';
const LAST_DIARY_FOLDER_KEY = '@lifequest_last_diary_folder';

// Module-level in-memory cache for instant zero-delay tab switching
let cachedActiveEntryId: string | null = null;
let cachedActiveFolderId: string | null = null;

// ─── Types ────────────────────────────────────────────────────────────────────
export interface CreateFolderParams {
  name:           string;
  icon?:          string;
  colorHex?:      string;
  isDailyJournal?: boolean;
}

export interface CreateEntryParams {
  folderId:   string;
  title?:     string;
  bodyJson?:  string;
  entryDate?: string;     // YYYY-MM-DD, defaults to today
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dateLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
interface UseDiaryReturn {
  folders:         DiaryFolder[];
  activeFolderId:  string | null;
  setActiveFolder: (id: string | null) => void;
  journalFolder:   DiaryFolder | null;

  entries:         DiaryEntry[];
  activeEntryId:   string | null;
  setActiveEntry:  (id: string | null) => void;
  activeEntry:     DiaryEntry | null;

  /** Date strings (YYYY-MM-DD) that have at least one non-empty entry. */
  entryDates:      Set<string>;

  attachments:     DiaryAttachment[];

  loading:         boolean;

  // Folder CRUD
  createFolder:    (params: CreateFolderParams) => Promise<DiaryFolder>;
  updateFolder:    (id: string, params: Partial<CreateFolderParams>) => Promise<void>;
  deleteFolder:    (id: string) => Promise<void>;

  // Entry CRUD
  createEntry:     (params: CreateEntryParams) => Promise<DiaryEntry>;
  updateBody:      (id: string, bodyJson: string) => Promise<void>;
  updateTitle:     (id: string, title: string) => Promise<void>;
  deleteEntry:     (id: string) => Promise<void>;
  /** Returns or creates the journal entry for a given date. */
  openJournalDate: (dateStr: string) => Promise<DiaryEntry>;

  // Attachments
  attachImage:     (entryId: string) => Promise<DiaryAttachment | null>;
  removeAttachment: (attachmentId: string) => Promise<void>;
}

export function useDiary(): UseDiaryReturn {
  const [folders,            setFolders]            = useState<DiaryFolder[]>([]);
  const [entries,            setEntries]            = useState<DiaryEntry[]>([]);
  const [journalEntries,     setJournalEntries]     = useState<DiaryEntry[]>([]);
  const [attachments,        setAttachments]        = useState<DiaryAttachment[]>([]);
  const [activeFolderId,     setActiveFolderIdState]= useState<string | null>(cachedActiveFolderId);
  const [activeEntryId,      setActiveEntryIdState] = useState<string | null>(cachedActiveEntryId);
  const [activeEntryRecord,  setActiveEntryRecord]  = useState<DiaryEntry | null>(null);
  const [loading,            setLoading]            = useState(true);

  // ── Setter wrappers with persistence ───────────────────────────────────────
  const setActiveEntry = useCallback((id: string | null) => {
    cachedActiveEntryId = id;
    setActiveEntryIdState(id);
    if (id) {
      AsyncStorage.setItem(LAST_DIARY_ENTRY_KEY, id).catch(() => {});
    } else {
      AsyncStorage.removeItem(LAST_DIARY_ENTRY_KEY).catch(() => {});
    }
  }, []);

  const setActiveFolder = useCallback((id: string | null) => {
    cachedActiveFolderId = id;
    setActiveFolderIdState(id);
    if (id) {
      AsyncStorage.setItem(LAST_DIARY_FOLDER_KEY, id).catch(() => {});
    } else {
      AsyncStorage.removeItem(LAST_DIARY_FOLDER_KEY).catch(() => {});
    }
  }, []);

  // ── Restore last opened entry / folder on initial mount ────────────────────
  useEffect(() => {
    async function restoreLastOpened() {
      try {
        const [savedFolderId, savedEntryId] = await Promise.all([
          AsyncStorage.getItem(LAST_DIARY_FOLDER_KEY),
          AsyncStorage.getItem(LAST_DIARY_ENTRY_KEY),
        ]);

        const entryToRestore  = cachedActiveEntryId || savedEntryId;
        const folderToRestore = cachedActiveFolderId || savedFolderId;

        if (entryToRestore) {
          try {
            const entry = await collections.diaryEntries.find(entryToRestore);
            if (entry) {
              cachedActiveEntryId  = entry.id;
              cachedActiveFolderId = entry.folderId;
              setActiveEntryIdState(entry.id);
              setActiveFolderIdState(entry.folderId);
              return;
            }
          } catch {
            // Entry not found
          }
        }

        if (folderToRestore) {
          try {
            const folder = await collections.diaryFolders.find(folderToRestore);
            if (folder) {
              cachedActiveFolderId = folder.id;
              setActiveFolderIdState(folder.id);
            }
          } catch {
            // Folder not found
          }
        }
      } catch (err) {
        console.warn('Failed to restore last opened diary entry:', err);
      }
    }

    restoreLastOpened();
  }, []);

  // ── Seed journal folder ────────────────────────────────────────────────────
  const seedJournalFolder = useCallback(async (): Promise<DiaryFolder> => {
    return database.write(async () => {
      return collections.diaryFolders.create((f) => {
        f.name           = 'Daily Journal';
        f.icon           = 'cool:notebook';
        f.colorHex       = '#9B79F0';
        f.isDailyJournal = true;
        f.sortOrder      = 0;
      });
    });
  }, []);

  // ── Reactive folders ───────────────────────────────────────────────────────
  useEffect(() => {
    const sub = collections.diaryFolders
      .query(Q.sortBy('sort_order', Q.asc))
      .observe()
      .subscribe(async (results) => {
        setFolders(results);
        setLoading(false);

        // Auto-select journal folder on first load if nothing selected
        if (!activeFolderId && !cachedActiveFolderId && results.length > 0) {
          const journal = results.find((f) => f.isDailyJournal);
          const initialFolderId = journal?.id ?? results[0].id;
          setActiveFolder(initialFolderId);
        }

        // Seed the daily journal folder if missing
        if (results.length === 0) {
          const seeded = await seedJournalFolder();
          setActiveFolder(seeded.id);
        }
      });
    return () => sub.unsubscribe();
  }, [activeFolderId, seedJournalFolder, setActiveFolder]);

  // ── Derived journalFolder ──────────────────────────────────────────────────
  const journalFolder = folders.find((f) => f.isDailyJournal) ?? null;

  // ── Reactive all journal entries (for calendar dots) ───────────────────────
  useEffect(() => {
    if (!journalFolder) { setJournalEntries([]); return; }

    const sub = collections.diaryEntries
      .query(Q.where('folder_id', journalFolder.id))
      .observe()
      .subscribe((results) => { setJournalEntries(results); });
    return () => sub.unsubscribe();
  }, [journalFolder?.id]);

  // ── Reactive entries for active folder ────────────────────────────────────
  useEffect(() => {
    if (!activeFolderId) { setEntries([]); return; }

    const sub = collections.diaryEntries
      .query(
        Q.where('folder_id', activeFolderId),
        Q.sortBy('entry_date', Q.desc),
      )
      .observe()
      .subscribe((results) => { setEntries(results); });
    return () => sub.unsubscribe();
  }, [activeFolderId]);

  // ── Reactive single active entry record (findAndObserve) ──────────────────
  useEffect(() => {
    if (!activeEntryId) {
      setActiveEntryRecord(null);
      return;
    }

    const sub = collections.diaryEntries
      .findAndObserve(activeEntryId)
      .subscribe({
        next: (entry) => {
          setActiveEntryRecord(entry);
        },
        error: () => {
          setActiveEntryRecord(null);
        },
      });
    return () => sub.unsubscribe();
  }, [activeEntryId]);

  // ── Reactive attachments for active entry ─────────────────────────────────
  useEffect(() => {
    if (!activeEntryId) { setAttachments([]); return; }

    const sub = collections.diaryAttachments
      .query(
        Q.where('entry_id', activeEntryId),
        Q.sortBy('sort_order', Q.asc),
      )
      .observe()
      .subscribe((results) => { setAttachments(results); });
    return () => sub.unsubscribe();
  }, [activeEntryId]);

  // ── Derived ────────────────────────────────────────────────────────────────
  const entryDates = new Set(
    journalEntries
      .filter((e) => !e.isEmpty)
      .map((e) => e.entryDate)
  );

  const activeEntry = activeEntryRecord ?? entries.find((e) => e.id === activeEntryId) ?? null;

  // ── Folder CRUD ────────────────────────────────────────────────────
  const createFolder = useCallback(async (params: CreateFolderParams): Promise<DiaryFolder> => {
    const maxOrder = folders.reduce((m, f) => Math.max(m, f.sortOrder), -1);
    return database.write(async () => {
      return collections.diaryFolders.create((f) => {
        f.name           = params.name;
        f.icon           = params.icon ?? 'cool:folder';
        f.colorHex       = params.colorHex ?? '#7C83FD';
        f.isDailyJournal = params.isDailyJournal ?? false;
        f.sortOrder      = maxOrder + 1;
      });
    });
  }, [folders]);

  const updateFolder = useCallback(async (id: string, params: Partial<CreateFolderParams>) => {
    await database.write(async () => {
      const folder = await collections.diaryFolders.find(id);
      await folder.update((f) => {
        if (params.name     !== undefined) f.name     = params.name;
        if (params.icon     !== undefined) f.icon     = params.icon;
        if (params.colorHex !== undefined) f.colorHex = params.colorHex;
      });
    });
  }, []);

  const deleteFolder = useCallback(async (id: string) => {
    await database.write(async () => {
      const folderEntries = await collections.diaryEntries
        .query(Q.where('folder_id', id))
        .fetch();
      for (const entry of folderEntries) {
        const atts = await collections.diaryAttachments
          .query(Q.where('entry_id', entry.id))
          .fetch();
        for (const att of atts) await att.destroyPermanently();
        await entry.destroyPermanently();
      }
      const folder = await collections.diaryFolders.find(id);
      await folder.destroyPermanently();
    });
    if (activeFolderId === id) {
      setActiveFolder(folders[0]?.id ?? null);
      setActiveEntry(null);
    }
  }, [activeFolderId, folders, setActiveFolder, setActiveEntry]);

  // ── Entry CRUD ─────────────────────────────────────────────────────────────
  const createEntry = useCallback(async (params: CreateEntryParams): Promise<DiaryEntry> => {
    return database.write(async () => {
      return collections.diaryEntries.create((e) => {
        e.folderId  = params.folderId;
        e.entryDate = params.entryDate ?? todayStr();
        e.title     = params.title ?? '';
        e.bodyJson  = params.bodyJson ?? '';
        e.hasVoiceNote = false;
        e.voiceNoteUri = '';
      });
    });
  }, []);

  const updateBody = useCallback(async (id: string, bodyJson: string) => {
    await database.write(async () => {
      const entry = await collections.diaryEntries.find(id);
      await entry.update((e) => { e.bodyJson = bodyJson; });
    });
  }, []);

  const updateTitle = useCallback(async (id: string, title: string) => {
    await database.write(async () => {
      const entry = await collections.diaryEntries.find(id);
      await entry.update((e) => { e.title = title; });
    });
  }, []);

  const deleteEntry = useCallback(async (id: string) => {
    await database.write(async () => {
      const atts = await collections.diaryAttachments
        .query(Q.where('entry_id', id))
        .fetch();
      for (const att of atts) await att.destroyPermanently();
      const entry = await collections.diaryEntries.find(id);
      await entry.destroyPermanently();
    });
    if (activeEntryId === id) {
      setActiveEntry(null);
    }
  }, [activeEntryId, setActiveEntry]);

  const openJournalDate = useCallback(async (dateStr: string): Promise<DiaryEntry> => {
    let jFolder = journalFolder;
    if (!jFolder) {
      const foldersList = await collections.diaryFolders
        .query(Q.where('is_daily_journal', true))
        .fetch();
      if (foldersList.length > 0) {
        jFolder = foldersList[0];
      } else {
        jFolder = await seedJournalFolder();
      }
    }

    setActiveFolder(jFolder.id);

    const existing = await collections.diaryEntries
      .query(
        Q.where('folder_id', jFolder.id),
        Q.where('entry_date', dateStr),
      )
      .fetch();

    if (existing.length > 0) {
      setActiveEntry(existing[0].id);
      return existing[0];
    }

    const newEntry = await createEntry({ folderId: jFolder.id, entryDate: dateStr });
    setActiveEntry(newEntry.id);
    return newEntry;
  }, [journalFolder, seedJournalFolder, createEntry, setActiveFolder, setActiveEntry]);

  // ── Attachments ────────────────────────────────────────────────────────────
  const attachImage = useCallback(async (entryId: string): Promise<DiaryAttachment | null> => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return null;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality:    0.85,
      allowsMultipleSelection: false,
    });

    if (result.canceled || !result.assets[0]) return null;

    const asset    = result.assets[0];
    const mimeType = asset.mimeType ?? 'image/jpeg';

    // Get current max sort_order
    const existing = await collections.diaryAttachments
      .query(Q.where('entry_id', entryId), Q.sortBy('sort_order', Q.desc))
      .fetch();
    const maxOrder = existing[0]?.sortOrder ?? -1;

    return database.write(async () => {
      const attachment = await collections.diaryAttachments.create((a) => {
        a.entryId   = entryId;
        a.localUri  = asset.uri;
        a.remoteUrl = '';
        a.mimeType  = mimeType;
        a.sortOrder = maxOrder + 1;
      });

      // Background upload to Supabase if connected
      isSyncAvailable().then((avail) => {
        if (avail) uploadPendingAttachments().catch(console.warn);
      });

      return attachment;
    });
  }, []);

  const removeAttachment = useCallback(async (attachmentId: string) => {
    await database.write(async () => {
      const att = await collections.diaryAttachments.find(attachmentId);
      await att.destroyPermanently();
    });
  }, []);

  return {
    folders, activeFolderId, setActiveFolder, journalFolder,
    entries, activeEntryId, setActiveEntry, activeEntry,
    entryDates, attachments, loading,
    createFolder, updateFolder, deleteFolder,
    createEntry, updateBody, updateTitle, deleteEntry, openJournalDate,
    attachImage, removeAttachment,
  };
}

export default useDiary;
