import { create } from 'zustand';

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * In-memory stopwatch for timer-type habits.
 * Persisted seconds are written to HabitLog when the user stops/completes.
 */
export interface HabitTimer {
  habitId:   string;
  startedAt: number;    // Date.now() snapshot
  elapsedMs: number;    // Accumulated ms across pause/resume cycles
  isRunning: boolean;
}

/**
 * Tracks the slider drag state for numeric-type habits.
 * Used to animate the background fill in real time during a drag gesture.
 */
export interface SliderDragState {
  habitId:       string;
  currentValue:  number;   // Live value while dragging
  isDragging:    boolean;
}

// ─── Store ────────────────────────────────────────────────────────────────────
interface HabitState {
  /**
   * Map of habitId → today's logged value.
   * Populated on screen mount from HabitLog queries; kept in sync on writes.
   * Used to drive progress bar fills without querying the DB on every render.
   */
  todayValues:   Record<string, number>;

  /** Map of habitId → HabitTimer for running stopwatches. */
  timers:        Record<string, HabitTimer>;

  /** Active slider drag (at most one at a time). */
  sliderDrag:    SliderDragState | null;

  /**
   * Set of habitIds that have been completed today.
   * Used to suppress re-triggering particle effects on re-renders.
   */
  completedToday: Set<string>;

  // ── Actions ──────────────────────────────────────────────────────────────

  /** Bulk-load today's values from DB (called on HabitTracker mount). */
  hydrateTodayValues: (values: Record<string, number>) => void;

  /** Update a single habit's logged value in the cache. */
  setTodayValue: (habitId: string, value: number) => void;

  markCompleted:   (habitId: string) => void;
  unmarkCompleted: (habitId: string) => void;  // for undo support
  isCompleted:     (habitId: string) => boolean;

  // Timer controls
  startTimer:    (habitId: string) => void;
  pauseTimer:    (habitId: string) => void;
  /** Stops and removes timer; returns total elapsed ms for DB write. */
  stopTimer:     (habitId: string) => number;
  getElapsedMs:  (habitId: string) => number;
  /** Returns elapsed seconds, rounded. Used for display label. */
  getElapsedSec: (habitId: string) => number;

  // Slider drag
  beginSliderDrag:  (habitId: string, initialValue: number) => void;
  updateSliderDrag: (value: number) => void;
  endSliderDrag:    () => SliderDragState | null;  // returns final state for DB write
}

export const useHabitStore = create<HabitState>()((set, get) => ({
  todayValues:    {},
  timers:         {},
  sliderDrag:     null,
  completedToday: new Set(),

  // ── Today Values Cache ────────────────────────────────────────────────────
  hydrateTodayValues: (values) => set({ todayValues: { ...values } }),

  setTodayValue: (habitId, value) =>
    set((s) => ({
      todayValues: { ...s.todayValues, [habitId]: value },
    })),

  // ── Completion Flags ──────────────────────────────────────────────────────
  markCompleted: (habitId) =>
    set((s) => {
      const next = new Set(s.completedToday);
      next.add(habitId);
      return { completedToday: next };
    }),

  unmarkCompleted: (habitId) =>
    set((s) => {
      const next = new Set(s.completedToday);
      next.delete(habitId);
      return { completedToday: next };
    }),

  isCompleted: (habitId) => get().completedToday.has(habitId),

  // ── Stopwatch ─────────────────────────────────────────────────────────────
  startTimer: (habitId) => {
    const existing = get().timers[habitId];
    if (existing?.isRunning) return;

    set((s) => ({
      timers: {
        ...s.timers,
        [habitId]: {
          habitId,
          startedAt: Date.now(),
          elapsedMs: existing?.elapsedMs ?? 0,
          isRunning: true,
        },
      },
    }));
  },

  pauseTimer: (habitId) => {
    const timer = get().timers[habitId];
    if (!timer?.isRunning) return;

    const elapsed = timer.elapsedMs + (Date.now() - timer.startedAt);
    set((s) => ({
      timers: {
        ...s.timers,
        [habitId]: { ...timer, elapsedMs: elapsed, isRunning: false },
      },
    }));
  },

  stopTimer: (habitId) => {
    const timer = get().timers[habitId];
    if (!timer) return 0;

    const total = timer.isRunning
      ? timer.elapsedMs + (Date.now() - timer.startedAt)
      : timer.elapsedMs;

    set((s) => {
      const timers = { ...s.timers };
      delete timers[habitId];
      return { timers };
    });

    return total;
  },

  getElapsedMs: (habitId) => {
    const timer = get().timers[habitId];
    if (!timer) return 0;
    return timer.isRunning
      ? timer.elapsedMs + (Date.now() - timer.startedAt)
      : timer.elapsedMs;
  },

  getElapsedSec: (habitId) => Math.floor(get().getElapsedMs(habitId) / 1000),

  // ── Slider Drag ───────────────────────────────────────────────────────────
  beginSliderDrag: (habitId, initialValue) =>
    set({ sliderDrag: { habitId, currentValue: initialValue, isDragging: true } }),

  updateSliderDrag: (value) =>
    set((s) =>
      s.sliderDrag
        ? { sliderDrag: { ...s.sliderDrag, currentValue: value } }
        : {}
    ),

  /**
   * Ends the slider drag and returns the final state snapshot so the
   * calling component can write the value to the DB.
   * Returns null if no drag was active.
   */
  endSliderDrag: () => {
    const final = get().sliderDrag;
    set({ sliderDrag: null });
    return final;
  },
}));

// ─── Selectors ────────────────────────────────────────────────────────────────
export const selectTodayValue  = (habitId: string) =>
  (s: HabitState) => s.todayValues[habitId] ?? 0;

export const selectTimerRunning = (habitId: string) =>
  (s: HabitState) => s.timers[habitId]?.isRunning ?? false;

export const selectSliderDrag = (s: HabitState) => s.sliderDrag;
