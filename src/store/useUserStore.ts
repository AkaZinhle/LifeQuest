import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { database, collections } from '../db';
import type UserProfile from '../db/models/UserProfile';
import type { SubscriptionTier, LandingPage } from '../db/models/UserProfile';
import type { XpSourceType } from '../db/models/XpTransaction';

const PROFILE_PHOTO_KEY = '@lifequest_profile_photo';

// ─── XP Level Table ────────────────────────────────────────────────────────────
// XP required to reach each level. Index = level number.
// Formula: level N requires Math.floor(100 * (N ^ 1.5)) XP from previous level.
export function xpRequiredForLevel(level: number): number {
  return Math.floor(100 * Math.pow(level, 1.5));
}

// ─── Coin reward multipliers by source ────────────────────────────────────────
const COIN_RATIO: Record<XpSourceType, number> = {
  todo:           0.5,   // 10 XP todo → 5 coins
  habit:          0.4,   // 10 XP habit → 4 coins
  dayplan:        0.3,
  shop_purchase:  0,     // spending coins doesn't grant coins
  manual:         1.0,
};

// ─── State shape ──────────────────────────────────────────────────────────────
export interface UserState {
  // Profile fields (mirrors UserProfile model for fast synchronous reads)
  profileId:           string | null;
  displayName:         string;
  profilePhotoUri:     string | null;
  xpTotal:             number;
  xpCurrentLevel:      number;
  level:               number;
  coins:               number;
  subscriptionTier:    SubscriptionTier;
  defaultLanding:      LandingPage;
  themeId:             string;

  // Derived / UI state
  xpToNextLevel:       number;   // XP needed to complete current level
  xpProgressRatio:     number;   // 0–1 for the XP progress bar
  isLevelUpPending:    boolean;  // true while level-up modal is showing

  // Actions
  loadProfile:         () => Promise<void>;
  setProfilePhoto:     (uri: string | null) => Promise<void>;
  grantXP:             (params: GrantXPParams) => Promise<LevelUpResult>;
  revokeXP:            (params: GrantXPParams) => Promise<void>;
  spendCoins:          (amount: number, itemName: string) => Promise<boolean>;
  updateProfile:       (fields: Partial<ProfileUpdateFields>) => Promise<void>;
  dismissLevelUp:      () => void;
}

export interface GrantXPParams {
  xpAmount:    number;
  sourceType:  XpSourceType;
  sourceId:    string;
  description: string;
}

export interface LevelUpResult {
  didLevelUp:  boolean;
  newLevel:    number;
  coinsAwarded: number;
}

export interface ProfileUpdateFields {
  displayName?:    string;
  defaultLanding?: LandingPage;
  themeId?:        string;
  subscriptionTier?: SubscriptionTier;
}

// ─── Store ────────────────────────────────────────────────────────────────────
export const useUserStore = create<UserState>()(
  subscribeWithSelector((set, get) => ({
    // Initial state (populated by loadProfile)
    profileId:        null,
    displayName:      '',
    profilePhotoUri:  null,
    xpTotal:          0,
    xpCurrentLevel:   0,
    level:            1,
    coins:            0,
    subscriptionTier: 'free',
    defaultLanding:   'dashboard',
    themeId:          'default',
    xpToNextLevel:    xpRequiredForLevel(1),
    xpProgressRatio:  0,
    isLevelUpPending: false,

    // ── loadProfile ─────────────────────────────────────────────────────────
    // Call once at app startup. Creates the singleton profile row if absent.
    loadProfile: async () => {
      const [profiles, savedPhoto] = await Promise.all([
        collections.userProfile.query().fetch(),
        AsyncStorage.getItem(PROFILE_PHOTO_KEY).catch(() => null),
      ]);

      let profile: UserProfile;

      if (profiles.length === 0) {
        // First launch — seed default profile
        profile = await database.write(async () => {
          return collections.userProfile.create((p) => {
            p.displayName     = 'Hero';
            p.xpTotal         = 0;
            p.xpCurrentLevel  = 0;
            p.level           = 1;
            p.coins           = 0;
            p.subscriptionTier = 'free';
            p.defaultLanding  = 'dashboard';
            p.themeId         = 'default';
          });
        });
      } else {
        profile = profiles[0];
      }

      const xpToNext = xpRequiredForLevel(profile.level);
      set({
        profileId:       profile.id,
        displayName:     profile.displayName,
        profilePhotoUri: savedPhoto,
        xpTotal:         profile.xpTotal,
        xpCurrentLevel:  profile.xpCurrentLevel,
        level:           profile.level,
        coins:           profile.coins,
        subscriptionTier: profile.subscriptionTier,
        defaultLanding:  profile.defaultLanding,
        themeId:         profile.themeId,
        xpToNextLevel:   xpToNext,
        xpProgressRatio: safeRatio(profile.xpCurrentLevel, xpToNext),
      });
    },

    // ── setProfilePhoto ─────────────────────────────────────────────────────
    setProfilePhoto: async (uri: string | null) => {
      if (uri) {
        await AsyncStorage.setItem(PROFILE_PHOTO_KEY, uri).catch(() => {});
      } else {
        await AsyncStorage.removeItem(PROFILE_PHOTO_KEY).catch(() => {});
      }
      set({ profilePhotoUri: uri });
    },

    // ── grantXP ─────────────────────────────────────────────────────────────
    // Central XP + coin award. Writes atomically to DB and updates store.
    // Returns whether the user leveled up so the UI can trigger the modal.
    grantXP: async ({ xpAmount, sourceType, sourceId, description }) => {
      const { profileId, xpTotal, xpCurrentLevel, level, coins } = get();
      if (!profileId) return { didLevelUp: false, newLevel: level, coinsAwarded: 0 };

      const coinAmount = Math.floor(xpAmount * COIN_RATIO[sourceType]);
      let newXpTotal        = xpTotal + xpAmount;
      let newXpCurrentLevel = xpCurrentLevel + xpAmount;
      let newLevel          = level;
      let didLevelUp        = false;

      // Level-up loop (handles multi-level jumps)
      while (true) {
        const required = xpRequiredForLevel(newLevel);
        if (newXpCurrentLevel >= required) {
          newXpCurrentLevel -= required;
          newLevel++;
          didLevelUp = true;
        } else {
          break;
        }
      }

      const newCoins = coins + coinAmount;
      const xpToNext = xpRequiredForLevel(newLevel);

      // Atomic DB write: update profile + append ledger entry
      await database.write(async () => {
        const profile = await collections.userProfile.find(profileId);
        await profile.update((p) => {
          p.xpTotal        = newXpTotal;
          p.xpCurrentLevel = newXpCurrentLevel;
          p.level          = newLevel;
          p.coins          = newCoins;
        });

        await collections.xpTransactions.create((tx) => {
          tx.sourceType  = sourceType;
          tx.sourceId    = sourceId;
          tx.xpAmount    = xpAmount;
          tx.coinAmount  = coinAmount;
          tx.description = description;
        });
      });

      set({
        xpTotal:         newXpTotal,
        xpCurrentLevel:  newXpCurrentLevel,
        level:           newLevel,
        coins:           newCoins,
        xpToNextLevel:   xpToNext,
        xpProgressRatio: safeRatio(newXpCurrentLevel, xpToNext),
        isLevelUpPending: didLevelUp,
      });

      return { didLevelUp, newLevel, coinsAwarded: coinAmount };
    },

    // ── revokeXP ────────────────────────────────────────────────────────────
    // Reverses a grantXP call (e.g. when a completed block is unchecked).
    // Removes the same XP and coins, and logs a negative ledger entry.
    revokeXP: async ({ xpAmount, sourceType, sourceId, description }) => {
      const { profileId, xpTotal, xpCurrentLevel, level, coins } = get();
      if (!profileId) return;

      const coinAmount = Math.floor(xpAmount * COIN_RATIO[sourceType]);
      const newXpTotal = Math.max(0, xpTotal - xpAmount);
      const newCoins   = Math.max(0, coins - coinAmount);

      // Step down a level if the removed XP crosses a level boundary.
      let newLevel          = level;
      let newXpCurrentLevel = xpCurrentLevel - xpAmount;
      while (newXpCurrentLevel < 0 && newLevel > 1) {
        newLevel--;
        newXpCurrentLevel += xpRequiredForLevel(newLevel);
      }
      if (newXpCurrentLevel < 0) newXpCurrentLevel = 0;

      const xpToNext = xpRequiredForLevel(newLevel);

      await database.write(async () => {
        const profile = await collections.userProfile.find(profileId);
        await profile.update((p) => {
          p.xpTotal        = newXpTotal;
          p.xpCurrentLevel = newXpCurrentLevel;
          p.level          = newLevel;
          p.coins          = newCoins;
        });

        await collections.xpTransactions.create((tx) => {
          tx.sourceType  = sourceType;
          tx.sourceId    = sourceId;
          tx.xpAmount    = -xpAmount;
          tx.coinAmount  = -coinAmount;
          tx.description = description;
        });
      });

      set({
        xpTotal:         newXpTotal,
        xpCurrentLevel:  newXpCurrentLevel,
        level:           newLevel,
        coins:           newCoins,
        xpToNextLevel:   xpToNext,
        xpProgressRatio: safeRatio(newXpCurrentLevel, xpToNext),
      });
    },

    // ── spendCoins ──────────────────────────────────────────────────────────
    // Returns false if the user can't afford it. Records a negative XP tx for ledger completeness.
    spendCoins: async (amount, itemName) => {
      const { profileId, coins } = get();
      if (!profileId || coins < amount) return false;

      const newCoins = coins - amount;

      await database.write(async () => {
        const profile = await collections.userProfile.find(profileId);
        await profile.update((p) => { p.coins = newCoins; });

        // Log as a negative-coin transaction for history
        await collections.xpTransactions.create((tx) => {
          tx.sourceType  = 'shop_purchase';
          tx.sourceId    = '';
          tx.xpAmount    = 0;
          tx.coinAmount  = -amount;
          tx.description = `Redeemed: ${itemName}`;
        });
      });

      set({ coins: newCoins });
      return true;
    },

    // ── updateProfile ───────────────────────────────────────────────────────
    updateProfile: async (fields) => {
      const { profileId } = get();
      if (!profileId) return;

      await database.write(async () => {
        const profile = await collections.userProfile.find(profileId);
        await profile.update((p) => {
          if (fields.displayName      !== undefined) p.displayName      = fields.displayName;
          if (fields.defaultLanding   !== undefined) p.defaultLanding   = fields.defaultLanding;
          if (fields.themeId          !== undefined) p.themeId          = fields.themeId;
          if (fields.subscriptionTier !== undefined) p.subscriptionTier = fields.subscriptionTier;
        });
      });

      set({ ...fields });
    },

    // ── dismissLevelUp ──────────────────────────────────────────────────────
    dismissLevelUp: () => set({ isLevelUpPending: false }),
  }))
);

// ─── Selectors (memoized for component use) ───────────────────────────────────
export const selectIsPremium  = (s: UserState) => s.subscriptionTier === 'premium';
export const selectLevel       = (s: UserState) => s.level;
export const selectCoins       = (s: UserState) => s.coins;
export const selectXPRatio     = (s: UserState) => s.xpProgressRatio;

// ─── Helpers ─────────────────────────────────────────────────────────────────
function safeRatio(current: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(current / total, 1);
}
