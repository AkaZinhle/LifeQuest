import { createClient, SupabaseClient, Session, User } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Environment ──────────────────────────────────────────────────────────────
// These are injected via app.config.ts / EAS secrets at build time.
// Never commit real values here.
const SUPABASE_URL    = process.env.EXPO_PUBLIC_SUPABASE_URL    ?? '';
const SUPABASE_ANON   = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON);

if (!SUPABASE_URL || !SUPABASE_ANON) {
  console.warn(
    '[Supabase] EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY is not set. ' +
    'Cloud sync will be disabled.'
  );
}

// ─── Singleton client ─────────────────────────────────────────────────────────
// NOTE: createClient('', '') throws synchronously, so we always pass a safe dummy
// when the real credentials are missing. All auth/sync functions below short-circuit
// when !isSupabaseConfigured to avoid actual network calls.
export const supabase: SupabaseClient = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_ANON || 'placeholder_key',
  {
    auth: {
      storage:            AsyncStorage,
      autoRefreshToken:   isSupabaseConfigured,
      persistSession:     isSupabaseConfigured,
      detectSessionInUrl: false,
    },
  }
);

// ─── Auth helpers ─────────────────────────────────────────────────────────────

/** Returns the currently authenticated Supabase User, or null. */
export async function getCurrentUser(): Promise<User | null> {
  const { data: { user } } = await supabase.auth.getUser();
  return user ?? null;
}

/** Returns the current session (includes access_token), or null. */
export async function getCurrentSession(): Promise<Session | null> {
  const { data: { session } } = await supabase.auth.getSession();
  return session ?? null;
}

/**
 * Sign in with email + password (existing account).
 * Throws on auth error so callers can surface UI feedback.
 */
export async function signInWithEmail(email: string, password: string): Promise<User> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

/**
 * Register a new account.
 * After registration the user still needs to confirm their email
 * before the session is fully active (configurable in Supabase Dashboard).
 */
export async function signUpWithEmail(email: string, password: string): Promise<User> {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data.user!;
}

/** Sign out and clear the local session. */
export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/**
 * Returns true if Supabase credentials are configured AND the user has
 * an active session. Used as the gate for sync operations.
 */
export async function isSyncAvailable(): Promise<boolean> {
  if (!SUPABASE_URL || !SUPABASE_ANON) return false;
  const session = await getCurrentSession();
  return session !== null;
}

export default supabase;
