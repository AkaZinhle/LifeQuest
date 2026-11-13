import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

// ─── Types ────────────────────────────────────────────────────────────────────

/** Tracks a drag in progress from the Inbox tray onto the timeline. */
export interface DragState {
  isDragging:       boolean;
  draggingEventId:  string | null;   // DayPlanEvent.id being dragged
  /** Ghost position: minutes from midnight (snapped to 5-min grid) */
  ghostStartTime:   number | null;
}

/** A single running stopwatch (for timer-type DayPlanEvents). */
export interface ActiveTimer {
  eventId:      string;    // DayPlanEvent.id
  startedAt:    number;    // Date.now() when timer started
  elapsedMs:    number;    // Accumulated ms before the current run (for pause/resume)
  isRunning:    boolean;
}

// ─── Store ────────────────────────────────────────────────────────────────────
interface DayPlanState {
  /** Currently viewed date as YYYY-MM-DD string. */
  activeDate:         string;

  /** Minutes from midnight, updated every 60s by a ticker. Used for progress fills. */
  nowMinutes:         number;

  /** Whether the Inbox tray bottom sheet is expanded. */
  inboxExpanded:      boolean;

  /** Drag state for inbox → timeline drops. */
  drag:               DragState;

  /** Map of eventId → ActiveTimer for running event timers. */
  activeTimers:       Record<string, ActiveTimer>;

  // ── Actions ──────────────────────────────────────────────────────────────
  setActiveDate:      (date: string) => void;
  tickNow:            () => void;           // Called by a 60s interval in the component
  setInboxExpanded:   (open: boolean) => void;
  toggleInbox:        () => void;

  startDrag:          (eventId: string) => void;
  updateDragGhost:    (startTime: number) => void;  // snapped minutes
  endDrag:            () => void;
  cancelDrag:         () => void;

  startTimer:         (eventId: string) => void;
  pauseTimer:         (eventId: string) => void;
  stopTimer:          (eventId: string) => number;  // returns total elapsed ms
  getElapsedMs:       (eventId: string) => number;
}

function todayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function nowInMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export const useDayPlanStore = create<DayPlanState>()(
  subscribeWithSelector((set, get) => ({
    activeDate:    todayString(),
    nowMinutes:    nowInMinutes(),
    inboxExpanded: false,
    drag: {
      isDragging:      false,
      draggingEventId: null,
      ghostStartTime:  null,
    },
    activeTimers: {},

    // ── Date / Time ──────────────────────────────────────────────────────────
    setActiveDate: (date) => set({ activeDate: date }),

    tickNow: () => set({ nowMinutes: nowInMinutes() }),

    // ── Inbox ────────────────────────────────────────────────────────────────
    setInboxExpanded: (open) => set({ inboxExpanded: open }),
    toggleInbox: () => set((s) => ({ inboxExpanded: !s.inboxExpanded })),

    // ── Drag & Drop ──────────────────────────────────────────────────────────
    startDrag: (eventId) =>
      set({
        drag: {
          isDragging:      true,
          draggingEventId: eventId,
          ghostStartTime:  null,
        },
      }),

    updateDragGhost: (startTime) =>
      set((s) => ({
        drag: { ...s.drag, ghostStartTime: snapTo5Min(startTime) },
      })),

    endDrag: () =>
      set({
        drag: { isDragging: false, draggingEventId: null, ghostStartTime: null },
      }),

    cancelDrag: () =>
      set({
        drag: { isDragging: false, draggingEventId: null, ghostStartTime: null },
      }),

    // ── Event Timers ─────────────────────────────────────────────────────────
    startTimer: (eventId) => {
      const existing = get().activeTimers[eventId];
      if (existing?.isRunning) return;  // already running

      set((s) => ({
        activeTimers: {
          ...s.activeTimers,
          [eventId]: {
            eventId,
            startedAt: Date.now(),
            elapsedMs: existing?.elapsedMs ?? 0,
            isRunning: true,
          },
        },
      }));
    },

    pauseTimer: (eventId) => {
      const timer = get().activeTimers[eventId];
      if (!timer?.isRunning) return;

      const elapsed = timer.elapsedMs + (Date.now() - timer.startedAt);
      set((s) => ({
        activeTimers: {
          ...s.activeTimers,
          [eventId]: { ...timer, elapsedMs: elapsed, isRunning: false },
        },
      }));
    },

    /**
     * Stops the timer and removes it from the store.
     * Returns total elapsed milliseconds so the caller can persist it.
     */
    stopTimer: (eventId) => {
      const timer = get().activeTimers[eventId];
      if (!timer) return 0;

      const total = timer.isRunning
        ? timer.elapsedMs + (Date.now() - timer.startedAt)
        : timer.elapsedMs;

      set((s) => {
        const timers = { ...s.activeTimers };
        delete timers[eventId];
        return { activeTimers: timers };
      });

      return total;
    },

    getElapsedMs: (eventId) => {
      const timer = get().activeTimers[eventId];
      if (!timer) return 0;
      if (!timer.isRunning) return timer.elapsedMs;
      return timer.elapsedMs + (Date.now() - timer.startedAt);
    },
  }))
);

// ─── Helpers ──────────────────────────────────────────────────────────────────
/** Snaps minutes to the nearest 5-minute increment. */
function snapTo5Min(minutes: number): number {
  return Math.round(minutes / 5) * 5;
}

// ─── Selectors ────────────────────────────────────────────────────────────────
export const selectDrag       = (s: DayPlanState) => s.drag;
export const selectActiveDate = (s: DayPlanState) => s.activeDate;
export const selectNowMinutes = (s: DayPlanState) => s.nowMinutes;
export const selectInboxOpen  = (s: DayPlanState) => s.inboxExpanded;
