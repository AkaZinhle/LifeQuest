import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { syncDatabase, getLastSyncAt, getSyncStatus, SyncResult } from '../services/SyncEngine';
import { isSyncAvailable } from '../services/supabase';

// ─── Types ────────────────────────────────────────────────────────────────────
export type SyncStage = 'idle' | 'pull' | 'push' | 'done' | 'error';

export interface SyncState {
  stage:         SyncStage;
  lastSyncAt:    number | null;
  errorMessage:  string | null;
  isSyncing:     boolean;
  syncAvailable: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────
/** Minimum ms between automatic background syncs. */
const AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000;   // 5 minutes

/** Minimum ms between foreground-trigger syncs (debounce). */
const FOREGROUND_DEBOUNCE_MS = 30 * 1000;       // 30 seconds

// ─── Hook ─────────────────────────────────────────────────────────────────────
interface UseSyncReturn extends SyncState {
  triggerSync:  () => Promise<SyncResult>;
}

/**
 * useSync
 *
 * Manages the full sync lifecycle:
 *   1. Checks sync availability on mount.
 *   2. Runs an initial sync when the app becomes available.
 *   3. Re-syncs when the app returns to foreground (debounced).
 *   4. Exposes `triggerSync` for manual / post-write syncs.
 *   5. Runs a periodic background sync every AUTO_SYNC_INTERVAL_MS.
 *
 * Usage:
 *   const { isSyncing, stage, lastSyncAt, triggerSync } = useSync();
 */
export function useSync(): UseSyncReturn {
  const [state, setState] = useState<SyncState>({
    stage:         'idle',
    lastSyncAt:    getLastSyncAt(),
    errorMessage:  null,
    isSyncing:     false,
    syncAvailable: false,
  });

  const lastForegroundSync = useRef<number>(0);
  const periodicTimer      = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Check availability on mount ────────────────────────────────────────────
  useEffect(() => {
    isSyncAvailable().then((available) => {
      setState((s) => ({ ...s, syncAvailable: available }));
      if (available) runSync();   // Initial sync
    });
  }, []);

  // ── Core sync runner ───────────────────────────────────────────────────────
  const runSync = useCallback(async (): Promise<SyncResult> => {
    if (getSyncStatus()) {
      return { success: false, error: 'Already syncing' };
    }

    setState((s) => ({ ...s, isSyncing: true, stage: 'pull', errorMessage: null }));

    const result = await syncDatabase((stage) => {
      setState((s) => ({
        ...s,
        stage: stage as SyncStage,
      }));
    });

    setState((s) => ({
      ...s,
      isSyncing:    false,
      stage:        result.success ? 'done' : 'error',
      lastSyncAt:   result.syncedAt ?? s.lastSyncAt,
      errorMessage: result.error ?? null,
    }));

    // Reset to idle after a short display window
    setTimeout(() => {
      setState((s) => ({ ...s, stage: 'idle' }));
    }, 3000);

    return result;
  }, []);

  // ── AppState listener — re-sync on foreground ──────────────────────────────
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState !== 'active') return;

      const now     = Date.now();
      const elapsed = now - lastForegroundSync.current;

      if (elapsed < FOREGROUND_DEBOUNCE_MS) return;
      lastForegroundSync.current = now;

      isSyncAvailable().then((available) => {
        if (available) runSync();
      });
    });

    return () => subscription.remove();
  }, [runSync]);

  // ── Periodic background sync ───────────────────────────────────────────────
  useEffect(() => {
    periodicTimer.current = setInterval(() => {
      isSyncAvailable().then((available) => {
        if (available) runSync();
      });
    }, AUTO_SYNC_INTERVAL_MS);

    return () => {
      if (periodicTimer.current) clearInterval(periodicTimer.current);
    };
  }, [runSync]);

  return {
    ...state,
    triggerSync: runSync,
  };
}

// ─── Sync indicator label helper ─────────────────────────────────────────────
export function syncStageLabel(stage: SyncStage): string {
  switch (stage) {
    case 'pull':  return 'Pulling changes…';
    case 'push':  return 'Pushing changes…';
    case 'done':  return 'Synced';
    case 'error': return 'Sync failed';
    default:      return '';
  }
}

/** Returns a human-readable "Synced X ago" label. */
export function formatLastSyncAt(ts: number | null): string {
  if (!ts) return 'Never synced';

  const diffMs  = Date.now() - ts;
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHr  = Math.floor(diffMs / 3_600_000);

  if (diffMin < 1)  return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24)  return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString();
}
