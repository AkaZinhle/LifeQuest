import { useState, useEffect, useCallback } from 'react';
import * as ExpoCalendar from 'expo-calendar';
import { Platform } from 'react-native';
import { Q } from '@nozbe/watermelondb';
import { database, collections } from '../db';
import type CalendarLayer from '../db/models/CalendarLayer';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface SyncStatus {
  isSyncing:     boolean;
  lastSyncAt:    Date | null;
  errorMessage:  string | null;
  permissionGranted: boolean;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
interface UseCalendarSyncReturn {
  status:          SyncStatus;
  requestPermission: () => Promise<boolean>;
  importExternalCalendars: () => Promise<void>;
  syncLayerEvents: (layerId: string) => Promise<void>;
  pushEventToExternal: (calendarEventId: string) => Promise<void>;
}

/**
 * useCalendarSync
 *
 * Bridges expo-calendar (the device's native calendar store) with
 * LifeQuest's local WatermelonDB calendar_layers / calendar_events tables.
 *
 * Two-way sync model:
 *   PULL: On mount (and on demand), fetch all events from native calendars
 *         and upsert them into WatermelonDB by external_event_id.
 *
 *   PUSH: When a LifeQuest CalendarEvent is created/updated with no
 *         external_event_id, write it to the native calendar and store
 *         the returned ID.
 *
 * Note: expo-calendar on iOS requires NSCalendarsUsageDescription in
 * app.config.ts. On Android, READ_CALENDAR + WRITE_CALENDAR permissions.
 */
export function useCalendarSync(): UseCalendarSyncReturn {
  const [status, setStatus] = useState<SyncStatus>({
    isSyncing:         false,
    lastSyncAt:        null,
    errorMessage:      null,
    permissionGranted: false,
  });

  // ── Permission check on mount ──────────────────────────────────────────────
  useEffect(() => {
    ExpoCalendar.getCalendarPermissionsAsync().then(({ status: s }) => {
      setStatus((prev) => ({ ...prev, permissionGranted: s === 'granted' }));
    });
  }, []);

  // ── Request permission ─────────────────────────────────────────────────────
  const requestPermission = useCallback(async (): Promise<boolean> => {
    const { status: s } = await ExpoCalendar.requestCalendarPermissionsAsync();
    const granted = s === 'granted';
    setStatus((prev) => ({ ...prev, permissionGranted: granted }));
    return granted;
  }, []);

  // ── Import external calendars ──────────────────────────────────────────────
  /**
   * Reads all device calendars and creates CalendarLayer rows for any
   * that don't already exist in the DB (matched by external_calendar_id).
   *
   * Existing layers are updated if the calendar name has changed.
   */
  const importExternalCalendars = useCallback(async (): Promise<void> => {
    if (!status.permissionGranted) {
      const granted = await requestPermission();
      if (!granted) return;
    }

    setStatus((prev) => ({ ...prev, isSyncing: true, errorMessage: null }));

    try {
      const deviceCalendars = await ExpoCalendar.getCalendarsAsync(
        ExpoCalendar.EntityTypes.EVENT
      );

      // Fetch existing layers keyed by external_calendar_id
      const existingLayers = await collections.calendarLayers
        .query(Q.where('source', Q.notEq('local')))
        .fetch();

      const existingByExtId: Record<string, CalendarLayer> = {};
      for (const layer of existingLayers) {
        existingByExtId[layer.externalCalendarId] = layer;
      }

      await database.write(async () => {
        for (const cal of deviceCalendars) {
          const source = detectSource(cal.source?.name ?? '');
          const existing = existingByExtId[cal.id];

          if (existing) {
            // Update name if changed
            if (existing.name !== cal.title) {
              await existing.update((l) => { l.name = cal.title; });
            }
          } else {
            // Create new layer
            await collections.calendarLayers.create((l) => {
              l.name               = cal.title;
              l.colorHex           = cal.color ?? '#7C83FD';
              l.isVisible          = true;
              l.externalCalendarId = cal.id;
              l.source             = source;
            });
          }
        }
      });

      setStatus((prev) => ({ ...prev, isSyncing: false, lastSyncAt: new Date() }));
    } catch (err: any) {
      setStatus((prev) => ({
        ...prev,
        isSyncing:    false,
        errorMessage: err?.message ?? 'Calendar import failed',
      }));
    }
  }, [status.permissionGranted, requestPermission]);

  // ── Sync events for a layer ────────────────────────────────────────────────
  /**
   * Fetches events from the device calendar for a given layer and upserts
   * them into WatermelonDB. Looks back 1 month and forward 3 months.
   */
  const syncLayerEvents = useCallback(async (layerId: string): Promise<void> => {
    setStatus((prev) => ({ ...prev, isSyncing: true, errorMessage: null }));

    try {
      const layer = await collections.calendarLayers.find(layerId);
      if (!layer.externalCalendarId) {
        setStatus((prev) => ({ ...prev, isSyncing: false }));
        return;
      }

      const startDate = new Date();
      startDate.setMonth(startDate.getMonth() - 1);
      const endDate = new Date();
      endDate.setMonth(endDate.getMonth() + 3);

      const deviceEvents = await ExpoCalendar.getEventsAsync(
        [layer.externalCalendarId],
        startDate,
        endDate,
      );

      // Fetch existing events for this layer keyed by external_event_id
      const existing = await collections.calendarEvents
        .query(Q.where('layer_id', layerId))
        .fetch();

      const existingByExtId: Record<string, typeof existing[0]> = {};
      for (const ev of existing) {
        if (ev.externalEventId) existingByExtId[ev.externalEventId] = ev;
      }

      await database.write(async () => {
        for (const devEv of deviceEvents) {
          const existingEv = existingByExtId[devEv.id];

          if (existingEv) {
            // Update if changed (compare by title + start time)
            const devStart = new Date(devEv.startDate).getTime();
            if (
              existingEv.title     !== devEv.title ||
              existingEv.startAt.getTime() !== devStart
            ) {
              await existingEv.update((e) => {
                e.title      = devEv.title ?? '';
                e.notes      = devEv.notes ?? '';
                e.startAt    = new Date(devEv.startDate);
                e.endAt      = new Date(devEv.endDate);
                e.isAllDay   = devEv.allDay ?? false;
              });
            }
          } else {
            // Insert new event
            await collections.calendarEvents.create((e) => {
              e.layerId          = layerId;
              e.externalEventId  = devEv.id;
              e.title            = devEv.title ?? '';
              e.notes            = devEv.notes ?? '';
              e.startAt          = new Date(devEv.startDate);
              e.endAt            = new Date(devEv.endDate);
              e.isAllDay         = devEv.allDay ?? false;
              e.recurrenceRule   = '';
            });
          }
        }
      });

      setStatus((prev) => ({ ...prev, isSyncing: false, lastSyncAt: new Date() }));
    } catch (err: any) {
      setStatus((prev) => ({
        ...prev,
        isSyncing:    false,
        errorMessage: err?.message ?? 'Event sync failed',
      }));
    }
  }, []);

  // ── Push event to external calendar ───────────────────────────────────────
  /**
   * Writes a LifeQuest CalendarEvent to the native calendar and stores
   * the returned external event ID back in the DB row.
   */
  const pushEventToExternal = useCallback(async (calendarEventId: string): Promise<void> => {
    const event = await collections.calendarEvents.find(calendarEventId);
    const layer = await collections.calendarLayers.find(event.layerId);

    if (!layer.externalCalendarId || event.externalEventId) return;

    try {
      const extId = await ExpoCalendar.createEventAsync(layer.externalCalendarId, {
        title:     event.title,
        notes:     event.notes,
        startDate: event.startAt,
        endDate:   event.endAt,
        allDay:    event.isAllDay,
      });

      await database.write(async () => {
        await event.update((e) => { e.externalEventId = extId; });
      });
    } catch (err: any) {
      console.warn('[CalendarSync] Push failed:', err?.message);
    }
  }, []);

  return {
    status,
    requestPermission,
    importExternalCalendars,
    syncLayerEvents,
    pushEventToExternal,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function detectSource(sourceName: string): 'google' | 'apple' | 'local' {
  const lower = sourceName.toLowerCase();
  if (lower.includes('google')) return 'google';
  if (lower.includes('icloud') || lower.includes('apple')) return 'apple';
  return 'local';
}
