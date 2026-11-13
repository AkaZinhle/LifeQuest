/**
 * LifeQuest Avatar Parts Registry
 *
 * Each part entry describes one equippable cosmetic item.
 * The `spriteKey` maps to the actual asset path under assets/avatar/{category}/{spriteKey}.png
 *
 * Unlock mechanism:
 *   - coinCost: 0   → unlocked by default (starter kit)
 *   - coinCost: N   → purchasable from the Reward Shop with Quest Coins
 *   - levelRequired → gated until the user reaches this level (regardless of coins)
 *
 * Skin tones are handled separately — they're a palette swap on the base
 * sprite, not a separate layer, so they don't appear in this registry.
 */

export type AvatarCategory = 'hair' | 'top' | 'bottom' | 'shoes' | 'glasses' | 'accessory';

export interface AvatarPart {
  id:             string;
  category:       AvatarCategory;
  label:          string;
  /** Path segment under assets/avatar/{category}/. Used in PixelAvatar for Image source. */
  spriteKey:      string;
  /** Quest Coins required to unlock. 0 = free. */
  coinCost:       number;
  /** Minimum level required. 0 = no requirement. */
  levelRequired:  number;
  /** Short style descriptor shown in the editor. */
  tag:            string;
}

// ─── Skin Tones ───────────────────────────────────────────────────────────────
export interface SkinTone {
  id:       string;
  label:    string;
  /** Hex of the primary skin fill — used for the swatch in the editor. */
  swatchHex: string;
}

export const SKIN_TONES: SkinTone[] = [
  { id: 'tone_1', label: 'Porcelain', swatchHex: '#FFDFC4' },
  { id: 'tone_2', label: 'Fair',      swatchHex: '#F0C8A0' },
  { id: 'tone_3', label: 'Medium',    swatchHex: '#D4A574' },
  { id: 'tone_4', label: 'Tan',       swatchHex: '#B8835A' },
  { id: 'tone_5', label: 'Brown',     swatchHex: '#8D5524' },
  { id: 'tone_6', label: 'Deep',      swatchHex: '#4A2912' },
];

// ─── Part Registry ────────────────────────────────────────────────────────────

export const AVATAR_PARTS: AvatarPart[] = [

  // ── HAIR ──────────────────────────────────────────────────────────────────
  { id: 'hair_01', category: 'hair', label: 'Short Crop',      spriteKey: 'hair_01',  coinCost: 0,   levelRequired: 0,  tag: 'casual'    },
  { id: 'hair_02', category: 'hair', label: 'Wavy Medium',     spriteKey: 'hair_02',  coinCost: 80,  levelRequired: 0,  tag: 'relaxed'   },
  { id: 'hair_03', category: 'hair', label: 'Buzz Cut',        spriteKey: 'hair_03',  coinCost: 60,  levelRequired: 0,  tag: 'minimal'   },
  { id: 'hair_04', category: 'hair', label: 'Long Straight',   spriteKey: 'hair_04',  coinCost: 100, levelRequired: 3,  tag: 'elegant'   },
  { id: 'hair_05', category: 'hair', label: 'Afro',            spriteKey: 'hair_05',  coinCost: 120, levelRequired: 0,  tag: 'bold'      },
  { id: 'hair_06', category: 'hair', label: 'Bun',             spriteKey: 'hair_06',  coinCost: 90,  levelRequired: 0,  tag: 'tidy'      },
  { id: 'hair_07', category: 'hair', label: 'Mohawk',          spriteKey: 'hair_07',  coinCost: 150, levelRequired: 5,  tag: 'punk'      },
  { id: 'hair_08', category: 'hair', label: 'Ponytail',        spriteKey: 'hair_08',  coinCost: 80,  levelRequired: 0,  tag: 'sporty'    },
  { id: 'hair_09', category: 'hair', label: 'Curtains',        spriteKey: 'hair_09',  coinCost: 70,  levelRequired: 0,  tag: 'retro'     },
  { id: 'hair_10', category: 'hair', label: 'Dreads',          spriteKey: 'hair_10',  coinCost: 200, levelRequired: 8,  tag: 'cultural'  },
  { id: 'hair_11', category: 'hair', label: 'Hero Cut',        spriteKey: 'hair_11',  coinCost: 300, levelRequired: 10, tag: 'legendary' },

  // ── TOPS ──────────────────────────────────────────────────────────────────
  { id: 'top_01', category: 'top', label: 'Plain Tee',         spriteKey: 'top_01',   coinCost: 0,   levelRequired: 0,  tag: 'casual'    },
  { id: 'top_02', category: 'top', label: 'Hoodie',            spriteKey: 'top_02',   coinCost: 100, levelRequired: 0,  tag: 'streetwear'},
  { id: 'top_03', category: 'top', label: 'Bomber Jacket',     spriteKey: 'top_03',   coinCost: 180, levelRequired: 5,  tag: 'streetwear'},
  { id: 'top_04', category: 'top', label: 'Dress Shirt',       spriteKey: 'top_04',   coinCost: 120, levelRequired: 0,  tag: 'formal'    },
  { id: 'top_05', category: 'top', label: 'Tank Top',          spriteKey: 'top_05',   coinCost: 60,  levelRequired: 0,  tag: 'sporty'    },
  { id: 'top_06', category: 'top', label: 'Varsity Jacket',    spriteKey: 'top_06',   coinCost: 220, levelRequired: 8,  tag: 'retro'     },
  { id: 'top_07', category: 'top', label: 'Turtleneck',        spriteKey: 'top_07',   coinCost: 140, levelRequired: 0,  tag: 'elegant'   },
  { id: 'top_08', category: 'top', label: 'Quest Armour',      spriteKey: 'top_08',   coinCost: 500, levelRequired: 15, tag: 'legendary' },
  { id: 'top_09', category: 'top', label: 'Windbreaker',       spriteKey: 'top_09',   coinCost: 160, levelRequired: 0,  tag: 'sporty'    },

  // ── BOTTOMS ───────────────────────────────────────────────────────────────
  { id: 'bottom_01', category: 'bottom', label: 'Jeans',       spriteKey: 'bottom_01', coinCost: 0,   levelRequired: 0,  tag: 'casual'    },
  { id: 'bottom_02', category: 'bottom', label: 'Joggers',     spriteKey: 'bottom_02', coinCost: 80,  levelRequired: 0,  tag: 'sporty'    },
  { id: 'bottom_03', category: 'bottom', label: 'Chinos',      spriteKey: 'bottom_03', coinCost: 100, levelRequired: 0,  tag: 'smart'     },
  { id: 'bottom_04', category: 'bottom', label: 'Cargo Pants', spriteKey: 'bottom_04', coinCost: 120, levelRequired: 0,  tag: 'streetwear'},
  { id: 'bottom_05', category: 'bottom', label: 'Shorts',      spriteKey: 'bottom_05', coinCost: 60,  levelRequired: 0,  tag: 'casual'    },
  { id: 'bottom_06', category: 'bottom', label: 'Skirt',       spriteKey: 'bottom_06', coinCost: 90,  levelRequired: 0,  tag: 'casual'    },
  { id: 'bottom_07', category: 'bottom', label: 'Quest Legging',spriteKey:'bottom_07', coinCost: 400, levelRequired: 12, tag: 'legendary' },

  // ── SHOES ─────────────────────────────────────────────────────────────────
  { id: 'shoes_01', category: 'shoes', label: 'Sneakers',      spriteKey: 'shoes_01',  coinCost: 0,   levelRequired: 0,  tag: 'casual'    },
  { id: 'shoes_02', category: 'shoes', label: 'High-tops',     spriteKey: 'shoes_02',  coinCost: 80,  levelRequired: 0,  tag: 'streetwear'},
  { id: 'shoes_03', category: 'shoes', label: 'Boots',         spriteKey: 'shoes_03',  coinCost: 120, levelRequired: 0,  tag: 'bold'      },
  { id: 'shoes_04', category: 'shoes', label: 'Loafers',       spriteKey: 'shoes_04',  coinCost: 100, levelRequired: 0,  tag: 'smart'     },
  { id: 'shoes_05', category: 'shoes', label: 'Running Shoes', spriteKey: 'shoes_05',  coinCost: 90,  levelRequired: 0,  tag: 'sporty'    },
  { id: 'shoes_06', category: 'shoes', label: 'Platform Boots',spriteKey: 'shoes_06',  coinCost: 200, levelRequired: 6,  tag: 'bold'      },
  { id: 'shoes_07', category: 'shoes', label: 'Quest Boots',   spriteKey: 'shoes_07',  coinCost: 350, levelRequired: 12, tag: 'legendary' },

  // ── GLASSES (optional) ────────────────────────────────────────────────────
  { id: 'glasses_01', category: 'glasses', label: 'Round',     spriteKey: 'glasses_01', coinCost: 60,  levelRequired: 0, tag: 'classic'   },
  { id: 'glasses_02', category: 'glasses', label: 'Cat-eye',   spriteKey: 'glasses_02', coinCost: 80,  levelRequired: 0, tag: 'retro'     },
  { id: 'glasses_03', category: 'glasses', label: 'Square',    spriteKey: 'glasses_03', coinCost: 70,  levelRequired: 0, tag: 'minimal'   },
  { id: 'glasses_04', category: 'glasses', label: 'Shades',    spriteKey: 'glasses_04', coinCost: 100, levelRequired: 0, tag: 'cool'      },
  { id: 'glasses_05', category: 'glasses', label: 'Monocle',   spriteKey: 'glasses_05', coinCost: 250, levelRequired: 10,tag: 'fancy'     },

  // ── ACCESSORIES (optional) ────────────────────────────────────────────────
  { id: 'acc_01', category: 'accessory', label: 'Backpack',    spriteKey: 'acc_01',    coinCost: 120, levelRequired: 0,  tag: 'adventurer'},
  { id: 'acc_02', category: 'accessory', label: 'Headband',    spriteKey: 'acc_02',    coinCost: 60,  levelRequired: 0,  tag: 'sporty'    },
  { id: 'acc_03', category: 'accessory', label: 'Scarf',       spriteKey: 'acc_03',    coinCost: 80,  levelRequired: 0,  tag: 'cozy'      },
  { id: 'acc_04', category: 'accessory', label: 'Cap',         spriteKey: 'acc_04',    coinCost: 70,  levelRequired: 0,  tag: 'streetwear'},
  { id: 'acc_05', category: 'accessory', label: 'Crown',       spriteKey: 'acc_05',    coinCost: 800, levelRequired: 20, tag: 'legendary' },
  { id: 'acc_06', category: 'accessory', label: 'Wings',       spriteKey: 'acc_06',    coinCost: 600, levelRequired: 15, tag: 'mythic'    },
  { id: 'acc_07', category: 'accessory', label: 'Earrings',    spriteKey: 'acc_07',    coinCost: 50,  levelRequired: 0,  tag: 'accessory' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns all parts for a given category, sorted by coinCost ascending. */
export function partsForCategory(category: AvatarCategory): AvatarPart[] {
  return AVATAR_PARTS
    .filter((p) => p.category === category)
    .sort((a, b) => a.coinCost - b.coinCost);
}

/** Returns a part by ID, or undefined if not found. */
export function partById(id: string): AvatarPart | undefined {
  return AVATAR_PARTS.find((p) => p.id === id);
}

/** Starter kit — parts unlocked at level 1 with no coin cost. */
export const STARTER_PART_IDS: string[] = AVATAR_PARTS
  .filter((p) => p.coinCost === 0 && p.levelRequired === 0)
  .map((p) => p.id);

/**
 * Returns the default equipped set (one per required category).
 * Uses the first free part in each required category.
 */
export const DEFAULT_EQUIPPED: Record<string, string> = {
  hair:      'hair_01',
  top:       'top_01',
  bottom:    'bottom_01',
  shoes:     'shoes_01',
  glasses:   '',          // optional — none by default
  accessory: '',          // optional — none by default
};

/** Categories that must always have a part equipped. */
export const REQUIRED_CATEGORIES: AvatarCategory[] = ['hair', 'top', 'bottom', 'shoes'];

/** Categories where '' (nothing) is a valid equipped state. */
export const OPTIONAL_CATEGORIES: AvatarCategory[] = ['glasses', 'accessory'];
