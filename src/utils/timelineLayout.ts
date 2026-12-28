/**
 * LifeQuest — Timeline Layout Utilities
 *
 * The Day Plan timeline renders one pixel-per-minute by default, but
 * dynamically stretches gaps between events to keep the visible
 * viewport useful even when events are spread hours apart.
 *
 * Key concepts:
 *   MIN_PX_PER_MIN   — tightest density (zoomed out)
 *   BASE_PX_PER_MIN  — comfortable default
 *   MAX_PX_PER_MIN   — most expanded (zoomed in)
 *   GAP_STRETCH      — multiplier applied to empty time between events
 */

// ─── Scale constants ──────────────────────────────────────────────────────────
export const MIN_PX_PER_MIN  = 1.2;   // Very compressed
export const BASE_PX_PER_MIN = 2.8;   // Default
export const MAX_PX_PER_MIN  = 6.0;   // Zoomed in

/** Minimum block height in px (so very short events remain tappable). */
export const MIN_BLOCK_HEIGHT = 36;

/** Hour label interval — draw a label every N minutes. */
export const HOUR_LABEL_INTERVAL = 60;

/** Minutes snapped to when dragging onto the timeline. */
export const SNAP_MINUTES = 5;

/** Day boundaries for the timeline (minutes from midnight). */
export const DAY_START_MIN = 0;
export const DAY_END_MIN   = 24 * 60;   // 1440

// ─── Types ────────────────────────────────────────────────────────────────────
export interface LayoutEvent {
  id:              string;
  startTime:       number;   // minutes from midnight; -1 = inbox
  durationMinutes: number;
  title:           string;
  colorHex:        string;
  icon:            string;
  isCompleted:     boolean;
}

export interface PositionedEvent extends LayoutEvent {
  /** Top offset in px from the top of the scroll container. */
  topPx:    number;
  /** Height in px. */
  heightPx: number;
  progressRatio?: (nowMinutes: number) => number;
}

export interface HourLabel {
  minutesMidnight: number;
  topPx:           number;
  label:           string;    // "9:00 AM"
  /** Draw the horizontal line across the timeline (hour labels only). */
  showLine:        boolean;
}

export interface TimelineLayout {
  positionedEvents: PositionedEvent[];
  hourLabels:       HourLabel[];
  /** Total scroll container height in px. */
  totalHeightPx:    number;
  /** Px per minute used for this layout (may vary by zoom level). */
  pxPerMin:         number;
  /** Top offset in px for the current time indicator. */
  nowIndicatorPx:   number;
}

// ─── Segment interface ────────────────────────────────────────────────────────
interface TimelineSegment {
  type:        'gap' | 'event';
  startMin:    number;
  endMin:      number;
  eventIndex?: number;
  heightPx:    number;
}

// ─── Core layout computation ──────────────────────────────────────────────────

/**
 * computeTimelineLayout
 *
 * Given a list of scheduled events (startTime !== -1) and the current
 * zoom level, computes pixel positions for every element on the timeline.
 *
 * Gap stretching algorithm:
 *   - For each gap between consecutive events, if the gap is > 30 min,
 *     the empty space is rendered at a reduced px-per-min to compress
 *     dead time. Events themselves always render at BASE_PX_PER_MIN
 *     so their height reflects duration honestly.
 *
 * @param events        Scheduled events only (startTime >= 0), sorted ascending.
 * @param pxPerMin      Current zoom level (use BASE_PX_PER_MIN as default).
 * @param nowMinutes    Current time as minutes from midnight.
 */
export function computeTimelineLayout(
  events:     LayoutEvent[],
  pxPerMin:   number = BASE_PX_PER_MIN,
  nowMinutes: number = currentMinutes(),
): TimelineLayout {
  const scheduled = events
    .filter((e) => e.startTime >= 0)
    .sort((a, b) => a.startTime - b.startTime);

  const GAP_PX_PER_MIN = Math.max(pxPerMin * 0.35, MIN_PX_PER_MIN);   // Compress gaps

  // ── Build segment list: alternating [gap, event, gap, event …] ────────────
  const segments: TimelineSegment[] = [];
  let cursor = DAY_START_MIN;

  for (let i = 0; i < scheduled.length; i++) {
    const ev      = scheduled[i];
    const evStart = Math.max(ev.startTime, DAY_START_MIN);
    const evEnd   = Math.min(evStart + ev.durationMinutes, DAY_END_MIN);

    // Gap before this event
    if (evStart > cursor) {
      const gapDuration = evStart - cursor;
      segments.push({
        type:     'gap',
        startMin: cursor,
        endMin:   evStart,
        heightPx: gapDuration * GAP_PX_PER_MIN,
      });
    }

    // Event itself
    const duration = Math.max(evEnd - evStart, 1);
    const evHeight = computeBlockHeight(duration, pxPerMin);
    segments.push({
      type:       'event',
      startMin:   evStart,
      endMin:     evEnd,
      eventIndex: i,
      heightPx:   evHeight,
    });
    cursor = evEnd;
  }

  // Trailing gap to end of day
  if (cursor < DAY_END_MIN) {
    const trailingDuration = DAY_END_MIN - cursor;
    segments.push({
      type:     'gap',
      startMin: cursor,
      endMin:   DAY_END_MIN,
      heightPx: trailingDuration * GAP_PX_PER_MIN,
    });
  }

  // ── Calculate segment top offsets ─────────────────────────────────────────
  let totalHeightPx = 0;
  const segmentTops: number[] = [];

  for (const seg of segments) {
    segmentTops.push(totalHeightPx);
    totalHeightPx += seg.heightPx;
  }

  // ── Positioned events ──────────────────────────────────────────────────────
  const positionedEvents: PositionedEvent[] = scheduled.map((ev, i) => {
    const segIdx = segments.findIndex((s) => s.type === 'event' && s.eventIndex === i);
    const topPx  = segmentTops[segIdx] ?? 0;
    const seg    = segments[segIdx];
    return {
      ...ev,
      topPx,
      heightPx: seg ? seg.heightPx : Math.max(ev.durationMinutes * pxPerMin, MIN_BLOCK_HEIGHT),
    };
  });

  // ── Time labels ────────────────────────────────────────────────────────────
  const hourLabels: HourLabel[] = [];

  const addLabel = (min: number, showLine: boolean) => {
    if (min < DAY_START_MIN || min > DAY_END_MIN) return;
    const existing = hourLabels.find((l) => l.minutesMidnight === min);
    if (existing) {
      if (showLine) existing.showLine = true;
      return;
    }
    hourLabels.push({
      minutesMidnight: min,
      topPx: minutesToPx(min, segments, segmentTops),
      label: formatMinutes(min),
      showLine,
    });
  };

  // Hour labels, except the ones that fall strictly inside a block.
  for (let min = 0; min < DAY_END_MIN; min += HOUR_LABEL_INTERVAL) {
    const isInsideEvent = scheduled.some((ev) => {
      const evStart = Math.max(ev.startTime, DAY_START_MIN);
      const evEnd   = Math.min(evStart + ev.durationMinutes, DAY_END_MIN);
      return min > evStart && min < evEnd;
    });
    if (!isInsideEvent) addLabel(min, true);
  }

  // Block start and end labels. Short blocks (< 1 hour) also get minute
  // labels every 15 minutes so the time inside the block is easy to read.
  for (const ev of scheduled) {
    const evStart = Math.max(ev.startTime, DAY_START_MIN);
    const evEnd   = Math.min(evStart + ev.durationMinutes, DAY_END_MIN);
    addLabel(evStart, false);
    addLabel(evEnd, false);
    if (evEnd - evStart < 60) {
      for (let m = evStart + 15; m < evEnd; m += 15) addLabel(m, false);
    }
  }

  hourLabels.sort((a, b) => a.minutesMidnight - b.minutesMidnight);

  // ── Now indicator ──────────────────────────────────────────────────────────
  const nowIndicatorPx = minutesToPx(nowMinutes, segments, segmentTops);

  return { positionedEvents, hourLabels, totalHeightPx, pxPerMin, nowIndicatorPx };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Height in px for a block of the given duration.
 *
 * Empty time is drawn at a compressed gap scale. A block never stretches the
 * timeline more than empty time of the same length:
 *   - Blocks of 1 hour or less use the gap scale (short blocks still get
 *     MIN_BLOCK_HEIGHT so they stay tappable).
 *   - Blocks longer than 1 hour are compressed: each minute after 60 adds
 *     only 0.3x of the normal height, so they take less space than empty time.
 */
export function computeBlockHeight(durationMinutes: number, pxPerMin: number): number {
  const gapPxPerMin = Math.max(pxPerMin * 0.35, MIN_PX_PER_MIN);
  const effectiveDuration = durationMinutes > 60
    ? 60 + (durationMinutes - 60) * 0.3
    : durationMinutes;
  return Math.max(effectiveDuration * gapPxPerMin, MIN_BLOCK_HEIGHT);
}

/**
 * Maps a minutes-from-midnight value to a continuous, smooth px offset given the segment layout.
 * Interpolates precisely within the segment the minute falls in.
 */
function minutesToPx(
  minutes:      number,
  segments:     TimelineSegment[],
  segmentTops:  number[],
): number {
  if (segments.length === 0) return 0;
  if (minutes <= DAY_START_MIN) return segmentTops[0] ?? 0;

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (minutes >= seg.startMin && minutes <= seg.endMin) {
      const duration = Math.max(seg.endMin - seg.startMin, 1);
      const ratio = Math.max(0, Math.min(1, (minutes - seg.startMin) / duration));
      return segmentTops[i] + ratio * seg.heightPx;
    }
  }

  const lastIdx = segments.length - 1;
  const lastSeg = segments[lastIdx];
  return (segmentTops[lastIdx] ?? 0) + (lastSeg?.heightPx ?? 0);
}

/** Returns minutes from midnight for right now. */
export function currentMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

/** Snaps a minutes value to the nearest SNAP_MINUTES grid. */
export function snapMinutes(minutes: number): number {
  return Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;
}

/** Converts a Y offset within the scroll container back to snapped minutes. */
export function pxToSnappedMinutes(
  pxOffset:    number,
  totalHeight: number,
): number {
  const ratio   = Math.max(0, Math.min(1, pxOffset / totalHeight));
  const minutes = Math.round(ratio * DAY_END_MIN);
  return snapMinutes(minutes);
}

/** Formats minutes from midnight as "9:00 AM" / "2:30 PM". */
export function formatMinutes(minutes: number): string {
  const h24 = Math.floor(minutes / 60);
  const m   = minutes % 60;
  const h12 = h24 % 12 || 12;
  const ampm = h24 < 12 ? 'AM' : 'PM';
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

/** Formats a duration in minutes as "1h 30m" or "45m". */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0)  return `${m}m`;
  if (m === 0)  return `${h}h`;
  return `${h}h ${m}m`;
}
