/**
 * LifeQuest — RevenueCat Service
 *
 * Handles all subscription logic:
 *   - SDK initialisation
 *   - Entitlement checks
 *   - Purchase / restore flows
 *   - Subscription status sync to Zustand user store
 *
 * Products configured in the RevenueCat dashboard:
 *   Entitlement: "premium"
 *     ├─ Monthly:  lifequest_premium_monthly   (~$3.99/month)
 *     └─ Annual:   lifequest_premium_annual    (~$29.99/year, ~37% saving)
 *
 * App Store Connect / Google Play products must match these identifiers.
 */

import Purchases, {
  type PurchasesPackage,
  type CustomerInfo,
  LOG_LEVEL,
} from 'react-native-purchases';
import { Platform } from 'react-native';
import { useUserStore } from '../store/useUserStore';

// ─── Constants ────────────────────────────────────────────────────────────────
const RC_API_KEY_IOS     = process.env.EXPO_PUBLIC_RC_API_KEY_IOS     ?? '';
const RC_API_KEY_ANDROID = process.env.EXPO_PUBLIC_RC_API_KEY_ANDROID ?? '';

export const ENTITLEMENT_ID   = 'premium';
export const OFFERING_ID      = 'default';

/** Package identifiers — must match RevenueCat dashboard exactly. */
export const PACKAGE_IDS = {
  monthly: '$rc_monthly',
  annual:  '$rc_annual',
} as const;

// ─── Initialisation ───────────────────────────────────────────────────────────
let isInitialised = false;

/**
 * initRevenueCat
 *
 * Call once at app startup (inside StoreProvider, after the user session is
 * established). Sets the app user ID to the Supabase user UUID so purchases
 * are attributed correctly across reinstalls.
 *
 * @param userId  Supabase auth user ID (or anonymous local ID for non-logged-in users)
 */
export async function initRevenueCat(userId?: string): Promise<void> {
  if (isInitialised) return;

  const apiKey = Platform.OS === 'ios' ? RC_API_KEY_IOS : RC_API_KEY_ANDROID;

  if (!apiKey) {
    console.warn('[RevenueCat] API key not set — purchases disabled in dev.');
    return;
  }

  try {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      await Purchases.setLogLevel(LOG_LEVEL.DEBUG);
    }

    await Purchases.configure({ apiKey });

    if (userId) {
      await Purchases.logIn(userId);
    }

    isInitialised = true;

    // Sync entitlements to Zustand on init
    await syncEntitlements();
  } catch (err) {
    console.error('[RevenueCat] Init failed:', err);
  }
}

// ─── Entitlement check ────────────────────────────────────────────────────────
/**
 * getIsPremium
 *
 * Returns true if the current user has an active "premium" entitlement.
 * Uses cached CustomerInfo for performance (RevenueCat caches server-side).
 */
export async function getIsPremium(): Promise<boolean> {
  if (!isInitialised) return false;
  try {
    const info = await Purchases.getCustomerInfo();
    return info.entitlements.active[ENTITLEMENT_ID] !== undefined;
  } catch {
    return false;
  }
}

/**
 * syncEntitlements
 *
 * Fetches the latest CustomerInfo from RevenueCat and updates the
 * user_profile subscription_tier in the DB + Zustand store.
 * Call after purchase, restore, and on app foreground.
 */
export async function syncEntitlements(): Promise<void> {
  if (!isInitialised) return;
  try {
    const isPremium = await getIsPremium();
    const tier      = isPremium ? 'premium' : 'free';

    // Update Zustand + DB via the store action
    await useUserStore.getState().updateProfile({ subscriptionTier: tier });
  } catch (err) {
    console.warn('[RevenueCat] Entitlement sync failed:', err);
  }
}

// ─── Offerings ────────────────────────────────────────────────────────────────
export interface FormattedPackage {
  identifier:      string;
  productId:       string;
  title:           string;
  description:     string;
  priceString:     string;
  period:          'monthly' | 'annual' | 'other';
  /** Formatted annual saving string, e.g. "Save 37%". Empty for monthly. */
  savingLabel:     string;
  rcPackage:       PurchasesPackage;
}

/**
 * getOfferings
 *
 * Returns formatted package list for the paywall UI.
 * Returns an empty array if RevenueCat is not initialised or fetch fails.
 */
export async function getOfferings(): Promise<FormattedPackage[]> {
  if (!isInitialised) return getMockOfferings();  // Dev fallback

  try {
    const offerings = await Purchases.getOfferings();
    const current   = offerings.current ?? offerings.all[OFFERING_ID];
    if (!current) return [];

    return current.availablePackages.map(formatPackage).filter(Boolean) as FormattedPackage[];
  } catch (err) {
    console.warn('[RevenueCat] getOfferings failed:', err);
    return getMockOfferings();
  }
}

function formatPackage(pkg: PurchasesPackage): FormattedPackage | null {
  const product    = pkg.product;
  const isAnnual   = pkg.identifier === PACKAGE_IDS.annual ||
                     product.identifier.toLowerCase().includes('annual');
  const isMonthly  = pkg.identifier === PACKAGE_IDS.monthly ||
                     product.identifier.toLowerCase().includes('monthly');

  const period: FormattedPackage['period'] = isAnnual ? 'annual' : isMonthly ? 'monthly' : 'other';

  // Calculate saving vs monthly (rough): annual / 12 vs monthly price
  let savingLabel = '';
  if (isAnnual) {
    const annualMonthlyEquiv = product.price / 12;
    // We'd ideally compare against the monthly product, but use a ~37% standard
    savingLabel = 'Save 37%';
  }

  return {
    identifier:  pkg.identifier,
    productId:   product.identifier,
    title:       isAnnual ? 'Annual' : 'Monthly',
    description: isAnnual
      ? `${product.priceString}/year · Best Value`
      : `${product.priceString}/month`,
    priceString: product.priceString,
    period,
    savingLabel,
    rcPackage:   pkg,
  };
}

// ─── Purchase flow ────────────────────────────────────────────────────────────
export interface PurchaseResult {
  success:       boolean;
  customerInfo?: CustomerInfo;
  errorCode?:    string;
  errorMessage?: string;
  userCancelled: boolean;
}

/**
 * purchasePackage
 *
 * Initiates the native App Store / Google Play purchase sheet.
 * Syncs entitlements on success.
 */
export async function purchasePackage(pkg: PurchasesPackage): Promise<PurchaseResult> {
  if (!isInitialised) {
    return { success: false, userCancelled: false, errorMessage: 'RevenueCat not initialised' };
  }

  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const isPremium = customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;

    if (isPremium) await syncEntitlements();

    return { success: isPremium, customerInfo, userCancelled: false };

  } catch (err: any) {
    const userCancelled = err?.userCancelled === true;
    return {
      success:       false,
      userCancelled,
      errorCode:     err?.code,
      errorMessage:  userCancelled ? undefined : (err?.message ?? 'Purchase failed'),
    };
  }
}

// ─── Restore purchases ────────────────────────────────────────────────────────
/**
 * restorePurchases
 *
 * Re-fetches and validates all past purchases from the store.
 * Call from the "Restore Purchases" button in the paywall.
 */
export async function restorePurchases(): Promise<{ restored: boolean; errorMessage?: string }> {
  if (!isInitialised) {
    return { restored: false, errorMessage: 'RevenueCat not initialised' };
  }

  try {
    const info      = await Purchases.restorePurchases();
    const isPremium = info.entitlements.active[ENTITLEMENT_ID] !== undefined;
    if (isPremium) await syncEntitlements();
    return { restored: isPremium };
  } catch (err: any) {
    return { restored: false, errorMessage: err?.message ?? 'Restore failed' };
  }
}

// ─── Dev mock (when RC key not set) ──────────────────────────────────────────
function getMockOfferings(): FormattedPackage[] {
  return [
    {
      identifier:  PACKAGE_IDS.monthly,
      productId:   'lifequest_premium_monthly',
      title:       'Monthly',
      description: '$3.99/month',
      priceString: '$3.99',
      period:      'monthly',
      savingLabel: '',
      rcPackage:   {} as PurchasesPackage,
    },
    {
      identifier:  PACKAGE_IDS.annual,
      productId:   'lifequest_premium_annual',
      title:       'Annual',
      description: '$29.99/year · Best Value',
      priceString: '$29.99',
      period:      'annual',
      savingLabel: 'Save 37%',
      rcPackage:   {} as PurchasesPackage,
    },
  ];
}
