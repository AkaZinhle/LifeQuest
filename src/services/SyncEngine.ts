import { synchronize, SyncPullResult, SyncPushArgs, SyncDatabaseChangeSet } from '@nozbe/watermelondb/sync';
import { database } from '../db';
import { supabase, isSyncAvailable, getCurrentUser } from './supabase';

// ─── Tables included in sync ──────────────────────────────────────────────────
// Tables are processed in dependency order so foreign-key references
// resolve correctly during a full initial pull.
const SYNC_TABLES = [
  'user_profile',
  'xp_transactions',
  'todo_lists',
  'todos',
  'habits',
  'habit_logs',
  'day_plan_events',
  'calendar_layers',
  'calendar_events',
  'diary_folders',
  'diary_entries',
  'diary_attachments',
  'avatar_config',
  'shop_items',
  'shop_purchases',
] as const;

// ─── Sync state (module-level, not in Zustand — sync isn't UI state) ──────────
let isSyncing = false;
let lastSyncAt: number | null = null;

// ─── Helper: Smart Text Merge (Zero Data Loss) ──────────────────────────────
/**
 * Merges two conflicting text bodies without losing data.
 * - If one text contains the other, returns the longer one.
 * - If both diverged independently, combines them cleanly with a divider 
 *   so no typed thoughts are ever silently overwritten.
 */
function mergeText(local: string, remote: string): string {
  const l = (local || '').trim();
  const r = (remote || '').trim();

  if (!l) return r;
  if (!r) return l;
  if (l === r) return l;

  // Superset check
  if (l.includes(r)) return l;
  if (r.includes(l)) return r;

  // Divergent edits: append both cleanly with a divider to prevent data loss
  return `${l}\n\n[Merged Conflict]\n${r}`;
}

// ─── Pull: fetch remote changes since lastPulledAt ────────────────────────────
/**
 * For each table, we query Supabase for rows where:
 *   - user_id = current user (enforced by RLS, but we also filter explicitly)
 *   - _synced_at > lastPulledAt (new / updated since last sync)
 *
 * Deleted rows are identified by _deleted = true and returned in the
 * `deleted` array as an array of IDs (WatermelonDB sync protocol).
 *
 * WatermelonDB expects the pull response in the shape:
 *   {
 *     changes: {
 *       [tableName]: { created: Row[], updated: Row[], deleted: string[] }
 *     },
 *     timestamp: number  // server timestamp to use as next lastPulledAt
 *   }
 */
async function pullChanges(lastPulledAt: number | null): Promise<SyncPullResult> {
  const user = await getCurrentUser();
  if (!user) throw new Error('Not authenticated');

  // Convert WatermelonDB ms timestamp → ISO string for Postgres timestamptz comparison
  const since = lastPulledAt
    ? new Date(lastPulledAt).toISOString()
    : new Date(0).toISOString();   // epoch = full initial pull

  const changes: SyncDatabaseChangeSet = {};

  for (const table of SYNC_TABLES) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('user_id', user.id)
      .gt('_synced_at', since);

    if (error) {
      console.error(`[Sync] Pull error on table "${table}":`, error.message);
      throw error;
    }

    const rows = data ?? [];

    // Separate soft-deleted rows from live rows
    const deleted = rows
      .filter((row) => row._deleted)
      .map((row) => row.id as string);

    const liveRows = rows
      .filter((row) => !row._deleted)
      .map(stripSyncMeta);

    // Split into created vs updated by checking if WatermelonDB already has the row.
    // WatermelonDB handles this automatically — we just pass everything as `updated`
    // when we can't distinguish (safe; WM upserts based on ID).
    (changes as Record<string, any>)[table] = {
      created: [],
      updated: liveRows as any,
      deleted,
    };
  }

  // Use the server's current time as the new pull cursor.
  // We fetch this separately to avoid clock-skew issues between client and DB.
  const { data: tsData } = await supabase
    .rpc('now_ms');    // Custom Postgres function: SELECT EXTRACT(epoch FROM now()) * 1000

  const timestamp = tsData as number ?? Date.now();

  return { changes, timestamp };
}

// ─── Push: send local changes to Supabase ────────────────────────────────────
/**
 * WatermelonDB calls pushChanges with a batch of local writes since lastPulledAt.
 *
 * For each table:
 *   - created + updated → upsert (insert or update on conflict by id)
 *   - deleted           → set _deleted = true (tombstone, NOT destroyPermanently)
 *
 * The entire push is done table-by-table. If any table push fails, we throw
 * and WatermelonDB will retry on the next sync.
 */
async function pushChanges({ changes, lastPulledAt }: SyncPushArgs): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error('Not authenticated');

  for (const table of SYNC_TABLES) {
    const tableChanges = (changes as Record<string, any>)[table];
    if (!tableChanges) continue;

    const { created, updated, deleted } = tableChanges;

    // ── Upsert created + updated ────────────────────────────────────────────
    const toUpsert = [...created, ...updated];

    if (toUpsert.length > 0) {
      // Inject user_id into every row (not stored locally)
      const rows = toUpsert.map((row) => ({
        ...row,
        user_id: user.id,
      }));

      const { error } = await supabase
        .from(table)
        .upsert(rows, { onConflict: 'id' });

      if (error) {
        console.error(`[Sync] Push upsert error on "${table}":`, error.message);
        throw error;
      }
    }

    // ── Soft-delete ─────────────────────────────────────────────────────────
    if (deleted.length > 0) {
      const { error } = await supabase
        .from(table)
        .update({ _deleted: true })
        .in('id', deleted)
        .eq('user_id', user.id);

      if (error) {
        console.error(`[Sync] Push delete error on "${table}":`, error.message);
        throw error;
      }
    }
  }
}

// ─── Public sync entry point ──────────────────────────────────────────────────
export interface SyncResult {
  success:   boolean;
  error?:    string;
  syncedAt?: number;
}

/**
 * syncDatabase()
 *
 * Runs a full WatermelonDB ↔ Supabase synchronisation cycle.
 * Safe to call from anywhere — debounced against concurrent calls.
 *
 * Call this:
 *   - On app foreground (AppState change)
 *   - After any significant local write (complete todo, add habit log)
 *   - Periodically from a background task (every 5 min)
 *
 * @param onProgress  Optional callback for UI progress indicators.
 */
export async function syncDatabase(
  onProgress?: (stage: 'pull' | 'push' | 'done') => void
): Promise<SyncResult> {
  if (isSyncing) {
    return { success: false, error: 'Sync already in progress' };
  }

  const available = await isSyncAvailable();
  if (!available) {
    return { success: false, error: 'Sync not available (no session or credentials)' };
  }

  isSyncing = true;

  try {
    await synchronize({
      database,

      pullChanges: async ({ lastPulledAt }) => {
        onProgress?.('pull');
        return pullChanges(lastPulledAt ?? null);
      },

      pushChanges: async (args) => {
        onProgress?.('push');
        await pushChanges(args);
      },

      /**
       * Conflict resolution strategy: Smart Merge with LWW fallback.
       * 
       * Instead of simple Last-Write-Wins (which overwrites the entire record), 
       * we perform a field-level merge for specific types like diary text.
       */
      conflictResolver: (table, local, remote) => {
        const localObj  = local  as any;
        const remoteObj = remote as any;
        
        // 1. If it's a diary entry, try to merge the body text
        if (table === 'diary_entries') {
          return {
            ...remoteObj, // Start with remote as baseline
            ...localObj,  // Apply local fields
            // Smart merge the bodyJson (text) specifically
            bodyJson: mergeText(localObj.bodyJson, remoteObj.bodyJson),
            // Take the longer title if they differ
            title: (localObj.title?.length ?? 0) >= (remoteObj.title?.length ?? 0) 
              ? localObj.title 
              : remoteObj.title,
            // Always keep the most recent update timestamp
            updated_at: Math.max(localObj.updated_at ?? 0, remoteObj.updated_at ?? 0)
          };
        }

        // 2. Default Fallback: Last-Write-Wins (LWW)
        const localTs  = localObj.updated_at ?? 0;
        const remoteTs = remoteObj.updated_at ?? 0;
        return localTs >= remoteTs ? local : remote;
      },

      migrationsEnabledAtVersion: 1,
    });

    lastSyncAt = Date.now();
    onProgress?.('done');

    return { success: true, syncedAt: lastSyncAt };

  } catch (err: any) {
    console.error('[Sync] Synchronisation failed:', err);
    return { success: false, error: err?.message ?? 'Unknown sync error' };

  } finally {
    isSyncing = false;
  }
}

/** Returns the timestamp of the last successful sync, or null. */
export function getLastSyncAt(): number | null {
  return lastSyncAt;
}

/** Returns true if a sync is currently in progress. */
export function getSyncStatus(): boolean {
  return isSyncing;
}

// ─── Helper: strip Supabase-only meta columns before passing to WatermelonDB ──
/**
 * WatermelonDB doesn't know about _synced_at, _deleted, or user_id —
 * these are sync-layer concerns only. Strip them before feeding rows
 * into WatermelonDB's pull response.
 */
function stripSyncMeta(row: Record<string, unknown>): Record<string, unknown> {
  const { _synced_at, _deleted, user_id, ...rest } = row;
  return rest;
}
