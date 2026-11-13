import { useState, useEffect, useCallback } from 'react';
import { AppState } from 'react-native';
import { useUserStore } from '../store/useUserStore';
import {
  syncEntitlements,
  getOfferings,
  purchasePackage,
  restorePurchases,
  type FormattedPackage,
  type PurchaseResult,
} from '../services/revenuecat';

// ─── Premium features registry ────────────────────────────────────────────────
/**
 * Every gated feature in LifeQuest has an entry here.
 * Use `useSubscription().isFeatureAvailable('voice_notes')` anywhere in the app.
 *
 * Free tier gets a generous feature set so the app is genuinely useful.
 * Premium gates high-value persistence / power-user features.
 */
export type PremiumFeature =
  | 'voice_notes'           // Diary voice recording
  | 'unlimited_journal'     // Unlimited journal history (free: 30 days)
  | 'advanced_formatting'   // Rich text in diary (bold/italic/lists)
  | 'cloud_sync'            // Supabase cross-device sync
  | 'custom_themes'         // Theme overrides + colour picker
  | 'export_data'           // Export diary/habits as PDF/CSV
  | 'habit_analytics'       // 90-day charts, completion heatmaps
  | 'calendar_two_way'      // Two-way external calendar push
  | 'avatar_legendary'      // Legendary-tier avatar parts unlock
  | 'priority_support';     // Premium support channel

const PREMIUM_FEATURES: Set<PremiumFeature> = new Set([
  'voice_notes',
  'unlimited_journal',
  'advanced_formatting',
  'cloud_sync',
  'custom_themes',
  'export_data',
  'habit_analytics',
  'calendar_two_way',
  'avatar_legendary',
  'priority_support',
]);

// ─── Hook ─────────────────────────────────────────────────────────────────────
export interface UseSubscriptionReturn {
  isPremium:          boolean;
  isLoading:          boolean;
  packages:           FormattedPackage[];
  selectedPackage:    FormattedPackage | null;
  setSelectedPackage: (pkg: FormattedPackage) => void;

  isFeatureAvailable: (feature: PremiumFeature) => boolean;
  /** Returns a short reason string if feature is locked, or null if available. */
  featureLockReason:  (feature: PremiumFeature) => string | null;

  purchase:           () => Promise<PurchaseResult>;
  restore:            () => Promise<{ restored: boolean; errorMessage?: string }>;
  syncStatus:         () => Promise<void>;
}

export function useSubscription(): UseSubscriptionReturn {
  const isPremium    = useUserStore((s) => s.subscriptionTier === 'premium');
  const [packages,   setPackages]   = useState<FormattedPackage[]>([]);
  const [selected,   setSelected]   = useState<FormattedPackage | null>(null);
  const [isLoading,  setIsLoading]  = useState(true);

  // ── Load offerings on mount ────────────────────────────────────────────────
  useEffect(() => {
    getOfferings().then((pkgs) => {
      setPackages(pkgs);
      // Default: pre-select the annual package (best value)
      const annual = pkgs.find((p) => p.period === 'annual');
      setSelected(annual ?? pkgs[0] ?? null);
      setIsLoading(false);
    });
  }, []);

  // ── Sync on foreground ────────────────────────────────────────────────────
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncEntitlements();
    });
    return () => sub.remove();
  }, []);

  // ── Feature gates ──────────────────────────────────────────────────────────
  const isFeatureAvailable = useCallback((feature: PremiumFeature): boolean => {
    if (isPremium) return true;
    return !PREMIUM_FEATURES.has(feature);
  }, [isPremium]);

  const featureLockReason = useCallback((feature: PremiumFeature): string | null => {
    if (isFeatureAvailable(feature)) return null;
    return FEATURE_DESCRIPTIONS[feature] ?? 'Available on Premium';
  }, [isFeatureAvailable]);

  // ── Purchase ───────────────────────────────────────────────────────────────
  const purchase = useCallback(async (): Promise<PurchaseResult> => {
    if (!selected) {
      return { success: false, userCancelled: false, errorMessage: 'No package selected' };
    }
    setIsLoading(true);
    const result = await purchasePackage(selected.rcPackage);
    setIsLoading(false);
    return result;
  }, [selected]);

  // ── Restore ────────────────────────────────────────────────────────────────
  const restore = useCallback(async () => {
    setIsLoading(true);
    const result = await restorePurchases();
    setIsLoading(false);
    return result;
  }, []);

  const syncStatus = useCallback(async () => {
    await syncEntitlements();
  }, []);

  return {
    isPremium,
    isLoading,
    packages,
    selectedPackage:    selected,
    setSelectedPackage: setSelected,
    isFeatureAvailable,
    featureLockReason,
    purchase,
    restore,
    syncStatus,
  };
}

// ─── Feature descriptions (shown in paywall / lock prompts) ──────────────────
const FEATURE_DESCRIPTIONS: Partial<Record<PremiumFeature, string>> = {
  voice_notes:        'Record voice memos in your diary entries',
  unlimited_journal:  'Access your full journal history, no limits',
  advanced_formatting:'Bold, italic, lists and more in your notes',
  cloud_sync:         'Sync across all your devices automatically',
  custom_themes:      'Create your own colour themes',
  export_data:        'Export your data as PDF or CSV',
  habit_analytics:    'Deep insights: 90-day charts & heatmaps',
  calendar_two_way:   'Push LifeQuest events to Google & Apple Calendar',
  avatar_legendary:   'Unlock exclusive Legendary-tier avatar items',
  priority_support:   'Direct access to the LifeQuest support team',
};

export { PREMIUM_FEATURES, FEATURE_DESCRIPTIONS };
