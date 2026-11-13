import { useState, useEffect, useCallback, useMemo } from 'react';
import { Q } from '@nozbe/watermelondb';
import { database, collections } from '../db';
import type CalendarLayer from '../db/models/CalendarLayer';
import type CalendarEvent from '../db/models/CalendarEvent';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface CreateEventParams {
  layerId:       string;
  title:         string;
  notes?:        string;
  startAt:       Date;
  endAt:         Date;
  isAllDay?:     boolean;
  recurrenceRule?: string;
}

export interface CreateLayerParams {
  name:     string;
  colorHex: string;
}

/** A date range used to scope event queries. */
export interface DateRange {
  start: Date;
  end:   Date;
}

/** Builds the range for a given month view (includes trailing/leading days). */
export function monthRange(year: number, month: number): DateRange {
  const start = new Date(year, month - 1, 1);
  const end   = new Date(year, month, 0, 23, 59, 59);
  return { start, end };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
interface UseCalendarReturn {
  layers:          CalendarLayer[];
  visibleLayers:   CalendarLayer[];
  events:          CalendarEvent[];
  loading:         boolean;

  // Active month state
  activeYear:      number;
  activeMonth:     number;
  setActiveMonth:  (year: number, month: number) => void;

  // Selected day
  selectedDate:    string | null;    // YYYY-MM-DD
  setSelectedDate: (d: string | null) => void;
  eventsForDate:   (dateStr: string) => CalendarEvent[];

  // Layer actions
  createLayer:     (params: CreateLayerParams) => Promise<CalendarLayer>;
  toggleLayerVisibility: (id: string) => Promise<void>;
  deleteLayer:     (id: string) => Promise<void>;

  // Event actions
  createEvent:     (params: CreateEventParams) => Promise<CalendarEvent>;
  updateEvent:     (id: string, params: Partial<CreateEventParams>) => Promise<void>;
  deleteEvent:     (id: string) => Promise<void>;

  // Dot map for month grid: date string → array of layer colors
  dotMap:          Record<string, string[]>;
}

export function useCalendar(): UseCalendarReturn {
  const now = new Date();
  const [activeYear,  setActiveYear]  = useState(now.getFullYear());
  const [activeMonth, setActiveMonthState] = useState(now.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string | null>(todayStr());
  const [layers, setLayers] = useState<CalendarLayer[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  // ── Reactive layers ────────────────────────────────────────────────────────
  useEffect(() => {
    const sub = collections.calendarLayers
      .query(Q.sortBy('created_at', Q.asc))
      .observe()
      .subscribe((results) => {
        setLayers(results);
        setLoading(false);
      });
    return () => sub.unsubscribe();
  }, []);

  // ── Reactive events for the active month ──────────────────────────────────
  useEffect(() => {
    const { start, end } = monthRange(activeYear, activeMonth);
    const sub = collections.calendarEvents
      .query(
        Q.where('start_at', Q.gte(start.getTime())),
        Q.where('start_at', Q.lte(end.getTime())),
        Q.sortBy('start_at', Q.asc),
      )
      .observe()
      .subscribe((results) => {
        setEvents(results);
      });
    return () => sub.unsubscribe();
  }, [activeYear, activeMonth]);

  // ── Derived: visible layers ────────────────────────────────────────────────
  const visibleLayers = useMemo(
    () => layers.filter((l) => l.isVisible),
    [layers]
  );

  const visibleLayerIds = useMemo(
    () => new Set(visibleLayers.map((l) => l.id)),
    [visibleLayers]
  );

  // ── Derived: visible events ────────────────────────────────────────────────
  const visibleEvents = useMemo(
    () => events.filter((e) => visibleLayerIds.has(e.layerId)),
    [events, visibleLayerIds]
  );

  // ── Dot map for month grid ─────────────────────────────────────────────────
  const dotMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    const layerColorById: Record<string, string> = {};
    for (const l of layers) layerColorById[l.id] = l.colorHex;

    for (const ev of visibleEvents) {
      const dateStr = toDateStr(ev.startAt);
      if (!map[dateStr]) map[dateStr] = [];
      const color = layerColorById[ev.layerId] ?? '#7C83FD';
      if (!map[dateStr].includes(color)) map[dateStr].push(color);
    }
    return map;
  }, [visibleEvents, layers]);

  // ── Events for a specific date ─────────────────────────────────────────────
  const eventsForDate = useCallback((dateStr: string): CalendarEvent[] => {
    return visibleEvents.filter((e) => toDateStr(e.startAt) === dateStr);
  }, [visibleEvents]);

  // ── Month navigation ───────────────────────────────────────────────────────
  const setActiveMonth = useCallback((year: number, month: number) => {
    setActiveYear(year);
    setActiveMonthState(month);
  }, []);

  // ── Layer CRUD ─────────────────────────────────────────────────────────────
  const createLayer = useCallback(async (params: CreateLayerParams): Promise<CalendarLayer> => {
    return database.write(async () => {
      return collections.calendarLayers.create((l) => {
        l.name               = params.name;
        l.colorHex           = params.colorHex;
        l.isVisible          = true;
        l.externalCalendarId = '';
        l.source             = 'local';
      });
    });
  }, []);

  const toggleLayerVisibility = useCallback(async (id: string) => {
    await database.write(async () => {
      const layer = await collections.calendarLayers.find(id);
      await layer.update((l) => { l.isVisible = !l.isVisible; });
    });
  }, []);

  const deleteLayer = useCallback(async (id: string) => {
    await database.write(async () => {
      // Delete all events in this layer first
      const layerEvents = await collections.calendarEvents
        .query(Q.where('layer_id', id))
        .fetch();
      for (const ev of layerEvents) await ev.destroyPermanently();
      const layer = await collections.calendarLayers.find(id);
      await layer.destroyPermanently();
    });
  }, []);

  // ── Event CRUD ─────────────────────────────────────────────────────────────
  const createEvent = useCallback(async (params: CreateEventParams): Promise<CalendarEvent> => {
    return database.write(async () => {
      return collections.calendarEvents.create((e) => {
        e.layerId         = params.layerId;
        e.externalEventId = '';
        e.title           = params.title;
        e.notes           = params.notes ?? '';
        e.startAt         = params.startAt;
        e.endAt           = params.endAt;
        e.isAllDay        = params.isAllDay ?? false;
        e.recurrenceRule  = params.recurrenceRule ?? '';
      });
    });
  }, []);

  const updateEvent = useCallback(async (id: string, params: Partial<CreateEventParams>) => {
    await database.write(async () => {
      const ev = await collections.calendarEvents.find(id);
      await ev.update((e) => {
        if (params.title          !== undefined) e.title   = params.title;
        if (params.notes          !== undefined) e.notes   = params.notes;
        if (params.startAt        !== undefined) e.startAt = params.startAt;
        if (params.endAt          !== undefined) e.endAt   = params.endAt;
        if (params.isAllDay       !== undefined) e.isAllDay = params.isAllDay;
        if (params.recurrenceRule !== undefined) e.recurrenceRule = params.recurrenceRule;
        if (params.layerId        !== undefined) e.layerId = params.layerId;
      });
    });
  }, []);

  const deleteEvent = useCallback(async (id: string) => {
    await database.write(async () => {
      const ev = await collections.calendarEvents.find(id);
      await ev.destroyPermanently();
    });
  }, []);

  return {
    layers, visibleLayers, events: visibleEvents, loading,
    activeYear, activeMonth, setActiveMonth,
    selectedDate, setSelectedDate, eventsForDate,
    createLayer, toggleLayerVisibility, deleteLayer,
    createEvent, updateEvent, deleteEvent,
    dotMap,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function toDateStr(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
