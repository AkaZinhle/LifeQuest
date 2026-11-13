import { create } from 'zustand';
import { database, collections } from '../db';
import type { AvatarEquipped } from '../db/models/AvatarConfig';

// ─── Avatar Part Categories ────────────────────────────────────────────────────
export type AvatarCategory = 'hair' | 'top' | 'bottom' | 'shoes' | 'glasses' | 'accessory';

export const AVATAR_CATEGORIES: AvatarCategory[] = [
  'hair', 'top', 'bottom', 'shoes', 'glasses', 'accessory',
];

// ─── Store ────────────────────────────────────────────────────────────────────
interface AvatarState {
  configId:      string | null;
  skinTone:      string;
  equipped:      AvatarEquipped;
  unlockedParts: Set<string>;

  /** True while the avatar editor sheet is open. */
  isEditorOpen:  boolean;
  /** The category tab currently selected in the editor. */
  editorTab:     AvatarCategory;

  // ── Actions ──────────────────────────────────────────────────────────────
  loadAvatar:     () => Promise<void>;
  equipPart:      (category: AvatarCategory, partId: string) => Promise<void>;
  equipSkinTone:  (tone: string) => Promise<void>;
  unlockPart:     (partId: string) => Promise<void>;
  isUnlocked:     (partId: string) => boolean;

  openEditor:     (tab?: AvatarCategory) => void;
  closeEditor:    () => void;
  setEditorTab:   (tab: AvatarCategory) => void;
}

const DEFAULT_EQUIPPED: AvatarEquipped = {
  skinTone:    'tone_2',
  hairId:      'hair_01',
  topId:       'top_01',
  bottomId:    'bottom_01',
  shoesId:     'shoes_01',
  glassesId:   '',
  accessoryId: '',
};

export const useAvatarStore = create<AvatarState>()((set, get) => ({
  configId:      null,
  skinTone:      DEFAULT_EQUIPPED.skinTone,
  equipped:      DEFAULT_EQUIPPED,
  unlockedParts: new Set(['hair_01', 'top_01', 'bottom_01', 'shoes_01']),
  isEditorOpen:  false,
  editorTab:     'hair',

  // ── Load ─────────────────────────────────────────────────────────────────
  loadAvatar: async () => {
    const configs = await collections.avatarConfig.query().fetch();

    let config;

    if (configs.length === 0) {
      // First launch — seed default avatar
      config = await database.write(async () => {
        return collections.avatarConfig.create((c) => {
          c.skinTone      = DEFAULT_EQUIPPED.skinTone;
          c.hairId        = DEFAULT_EQUIPPED.hairId;
          c.topId         = DEFAULT_EQUIPPED.topId;
          c.bottomId      = DEFAULT_EQUIPPED.bottomId;
          c.shoesId       = DEFAULT_EQUIPPED.shoesId;
          c.glassesId     = DEFAULT_EQUIPPED.glassesId;
          c.accessoryId   = DEFAULT_EQUIPPED.accessoryId;
          c._unlockedParts = JSON.stringify([
            'hair_01', 'top_01', 'bottom_01', 'shoes_01',
          ]);
        });
      });
    } else {
      config = configs[0];
    }

    set({
      configId: config.id,
      skinTone: config.skinTone,
      equipped: config.equipped,
      unlockedParts: new Set(config.unlockedParts),
    });
  },

  // ── Equip ─────────────────────────────────────────────────────────────────
  equipPart: async (category, partId) => {
    const { configId, equipped } = get();
    if (!configId) return;

    // Map category enum to model field key
    const fieldMap: Record<AvatarCategory, keyof AvatarEquipped> = {
      hair:      'hairId',
      top:       'topId',
      bottom:    'bottomId',
      shoes:     'shoesId',
      glasses:   'glassesId',
      accessory: 'accessoryId',
    };

    const newEquipped = { ...equipped, [fieldMap[category]]: partId };

    await database.write(async () => {
      const config = await collections.avatarConfig.find(configId);
      await config.update((c) => {
        switch (category) {
          case 'hair':      c.hairId      = partId; break;
          case 'top':       c.topId       = partId; break;
          case 'bottom':    c.bottomId    = partId; break;
          case 'shoes':     c.shoesId     = partId; break;
          case 'glasses':   c.glassesId   = partId; break;
          case 'accessory': c.accessoryId = partId; break;
        }
      });
    });

    set({ equipped: newEquipped });
  },

  equipSkinTone: async (tone) => {
    const { configId } = get();
    if (!configId) return;

    await database.write(async () => {
      const config = await collections.avatarConfig.find(configId);
      await config.update((c) => { c.skinTone = tone; });
    });

    set({ skinTone: tone });
  },

  // ── Unlock ────────────────────────────────────────────────────────────────
  unlockPart: async (partId) => {
    const { configId, unlockedParts } = get();
    if (!configId || unlockedParts.has(partId)) return;

    await database.write(async () => {
      const config = await collections.avatarConfig.find(configId);
      await config.unlockPart(partId);
    });

    const next = new Set(unlockedParts);
    next.add(partId);
    set({ unlockedParts: next });
  },

  isUnlocked: (partId) => get().unlockedParts.has(partId),

  // ── Editor Sheet ──────────────────────────────────────────────────────────
  openEditor:   (tab = 'hair') => set({ isEditorOpen: true, editorTab: tab }),
  closeEditor:  ()             => set({ isEditorOpen: false }),
  setEditorTab: (tab)          => set({ editorTab: tab }),
}));

// ─── Selectors ────────────────────────────────────────────────────────────────
export const selectEquipped      = (s: AvatarState) => s.equipped;
export const selectSkinTone      = (s: AvatarState) => s.skinTone;
export const selectIsEditorOpen  = (s: AvatarState) => s.isEditorOpen;
export const selectEditorTab     = (s: AvatarState) => s.editorTab;
