import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, StyleProp, StyleSheet, View, ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector, ScrollView } from 'react-native-gesture-handler';
import { SPACING } from '../../constants/theme';

// ─── Tuning ───────────────────────────────────────────────────────────────────
const LONG_PRESS_MS   = 320;  // hold time before drag or menu
const MOVE_THRESHOLD  = 8;    // px of movement that turns a hold into a drag
const EDGE_ZONE       = 72;   // px from list edge that starts auto-scroll
const SCROLL_STEP     = 12;   // px moved per auto-scroll tick
const SCROLL_INTERVAL = 16;   // ms per auto-scroll tick

interface RowLayout {
  y:      number;
  height: number;
}

interface RowCtx {
  onStart:    (id: string) => void;
  onMove:     (absY: number, dy: number) => void;
  onEnd:      (dy: number, dx: number) => void;
  onFinalize: (id: string) => void;
}

export interface ReorderableRenderContext {
  reorderMode: boolean;
}

interface ReorderableListProps<T> {
  data:            T[];
  keyExtractor:    (item: T) => string;
  renderItem:      (item: T, index: number, ctx: ReorderableRenderContext) => React.ReactNode;
  /** Called with the new id order after a drag drop. */
  onReorder:       (orderedIds: string[]) => void;
  /** Called when an item is held without moving. */
  onLongPressItem: (item: T) => void;
  /** Called when a drag starts (use it to switch on reorder mode). */
  onDragStart?:    () => void;
  reorderMode:     boolean;
  contentPadding?: number;
  header?:         React.ReactNode;
  footer?:         React.ReactNode;
  empty?:          React.ReactNode;
  style?:          StyleProp<ViewStyle>;
}

// ─── Draggable row wrapper ────────────────────────────────────────────────────
function DraggableRow({
  id, children, ctxRef, active, onRowLayout,
}: {
  id:          string;
  children:    React.ReactNode;
  ctxRef:      React.MutableRefObject<RowCtx>;
  active:      boolean;
  onRowLayout: (id: string, y: number, height: number) => void;
}) {
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .activateAfterLongPress(LONG_PRESS_MS)
        .runOnJS(true)
        .onStart(() => ctxRef.current.onStart(id))
        .onUpdate((e) => ctxRef.current.onMove(e.absoluteY, e.translationY))
        .onEnd((e) => ctxRef.current.onEnd(e.translationY, e.translationX))
        .onFinalize(() => ctxRef.current.onFinalize(id)),
    [id, ctxRef],
  );

  return (
    <GestureDetector gesture={gesture}>
      <View
        collapsable={false}
        onLayout={(e) => onRowLayout(id, e.nativeEvent.layout.y, e.nativeEvent.layout.height)}
        style={active ? styles.placeholder : undefined}
      >
        {children}
      </View>
    </GestureDetector>
  );
}

// ─── ReorderableList ──────────────────────────────────────────────────────────
export function ReorderableList<T>({
  data,
  keyExtractor,
  renderItem,
  onReorder,
  onLongPressItem,
  onDragStart,
  reorderMode,
  contentPadding = SPACING[4],
  header,
  footer,
  empty,
  style,
}: ReorderableListProps<T>) {
  const scrollRef  = useRef<ScrollView>(null);
  const wrapperRef = useRef<View>(null);

  const [order, setOrder] = useState<string[]>(() => data.map(keyExtractor));
  const orderRef   = useRef<string[]>(order);

  const itemsByIdRef = useRef<Record<string, T>>({});
  const layoutsRef   = useRef<Record<string, RowLayout>>({});
  const scrollYRef   = useRef(0);
  const viewportRef  = useRef<{ top: number; bottom: number } | null>(null);

  const activeIdRef = useRef<string | null>(null);
  const dragRef     = useRef<{
    id:            string;
    startY:        number;
    height:        number;
    startScrollY:  number;
    lastDy:        number;
    lastAbsY:      number;
    moved:         boolean;
  } | null>(null);

  const autoScrollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoDirRef    = useRef(0);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [overlay, setOverlay]   = useState<{ id: string; top: number } | null>(null);
  const overlayTranslate = useRef(new Animated.Value(0)).current;

  // Always-fresh callbacks + item lookup
  const callbacksRef = useRef({ onReorder, onLongPressItem, onDragStart, keyExtractor });
  callbacksRef.current = { onReorder, onLongPressItem, onDragStart, keyExtractor };

  const itemsById: Record<string, T> = {};
  for (const item of data) itemsById[keyExtractor(item)] = item;
  itemsByIdRef.current = itemsById;

  // ── Sync order from props (skipped while dragging) ─────────────────────────
  useEffect(() => {
    if (activeIdRef.current) return;
    const ids = data.map((item) => callbacksRef.current.keyExtractor(item));
    const cur = orderRef.current;
    if (ids.length !== cur.length || ids.some((id, i) => id !== cur[i])) {
      orderRef.current = ids;
      setOrder(ids);
    }
  }, [data]);

  // ── Auto-scroll helpers ────────────────────────────────────────────────────
  const stopAutoScroll = useCallback(() => {
    if (autoScrollRef.current) {
      clearInterval(autoScrollRef.current);
      autoScrollRef.current = null;
    }
    autoDirRef.current = 0;
  }, []);

  // Recomputes overlay position, target slot and edge auto-scroll.
  const recompute = useCallback(() => {
    const drag = dragRef.current;
    if (!drag) return;

    const scrollDelta = scrollYRef.current - drag.startScrollY;
    overlayTranslate.setValue(drag.lastDy - scrollDelta);

    // Pointer position in list content coordinates
    const pointerContentY = drag.startY + drag.lastDy - scrollDelta + drag.height / 2;

    const others = orderRef.current.filter((otherId) => otherId !== drag.id);
    let insertAt = others.length;
    for (let i = 0; i < others.length; i++) {
      const layout = layoutsRef.current[others[i]];
      if (!layout) continue;
      if (pointerContentY < layout.y + layout.height / 2) {
        insertAt = i;
        break;
      }
    }
    const next = [...others.slice(0, insertAt), drag.id, ...others.slice(insertAt)];
    const cur  = orderRef.current;
    if (next.length === cur.length && next.some((id, i) => id !== cur[i])) {
      orderRef.current = next;
      setOrder(next);
    }

    // Edge auto-scroll
    const vp = viewportRef.current;
    let dir = 0;
    if (vp) {
      if (drag.lastAbsY > vp.bottom - EDGE_ZONE) dir = 1;
      else if (drag.lastAbsY < vp.top + EDGE_ZONE) dir = -1;
    }
    if (dir === 0) {
      stopAutoScroll();
      return;
    }
    autoDirRef.current = dir;
    if (!autoScrollRef.current) {
      autoScrollRef.current = setInterval(() => {
        const y = Math.max(0, scrollYRef.current + autoDirRef.current * SCROLL_STEP);
        scrollRef.current?.scrollTo({ y, animated: false });
      }, SCROLL_INTERVAL);
    }
  }, [overlayTranslate, stopAutoScroll]);

  // ── Drag lifecycle ─────────────────────────────────────────────────────────
  const handleStart = useCallback((id: string) => {
    const layout = layoutsRef.current[id];
    if (!layout) return;
    activeIdRef.current = id;
    dragRef.current = {
      id,
      startY:       layout.y,
      height:       layout.height,
      startScrollY: scrollYRef.current,
      lastDy:       0,
      lastAbsY:     0,
      moved:        false,
    };
    overlayTranslate.setValue(0);
    setActiveId(id);
    setOverlay({ id, top: layout.y });
    wrapperRef.current?.measureInWindow((_x, y, _w, h) => {
      viewportRef.current = { top: y, bottom: y + h };
    });
    callbacksRef.current.onDragStart?.();
  }, [overlayTranslate]);

  const handleMove = useCallback((absY: number, dy: number) => {
    const drag = dragRef.current;
    if (!drag) return;
    drag.lastAbsY = absY;
    drag.lastDy   = dy;
    if (Math.abs(dy) > MOVE_THRESHOLD) drag.moved = true;
    recompute();
  }, [recompute]);

  const handleEnd = useCallback((dy: number, dx: number) => {
    const drag = dragRef.current;
    if (!drag) return;
    const moved = drag.moved
      || Math.abs(dy) > MOVE_THRESHOLD
      || Math.abs(dx) > MOVE_THRESHOLD;
    const id = drag.id;
    stopAutoScroll();
    dragRef.current     = null;
    activeIdRef.current = null;
    setActiveId(null);
    setOverlay(null);
    if (moved) {
      callbacksRef.current.onReorder(orderRef.current);
    } else {
      const item = itemsByIdRef.current[id];
      if (item !== undefined) callbacksRef.current.onLongPressItem(item);
    }
  }, [stopAutoScroll]);

  const handleFinalize = useCallback((id: string) => {
    // Cancel path only — after a normal end, activeIdRef is already cleared.
    if (activeIdRef.current !== id) return;
    stopAutoScroll();
    dragRef.current     = null;
    activeIdRef.current = null;
    setActiveId(null);
    setOverlay(null);
  }, [stopAutoScroll]);

  const rowCtxRef = useRef<RowCtx>({
    onStart: handleStart, onMove: handleMove, onEnd: handleEnd, onFinalize: handleFinalize,
  });
  rowCtxRef.current = {
    onStart: handleStart, onMove: handleMove, onEnd: handleEnd, onFinalize: handleFinalize,
  };

  const handleRowLayout = useCallback((id: string, y: number, height: number) => {
    layoutsRef.current[id] = { y, height };
  }, []);

  const handleScroll = useCallback((e: any) => {
    scrollYRef.current = e.nativeEvent.contentOffset.y;
    if (dragRef.current) recompute();
  }, [recompute]);

  // ── Render list ────────────────────────────────────────────────────────────
  const orderedItems = order
    .map((id) => itemsById[id])
    .filter((item): item is T => item !== undefined);
  const overlayItem = overlay ? itemsById[overlay.id] : undefined;

  return (
    <View ref={wrapperRef} style={[styles.root, style]} collapsable={false}>
      <ScrollView
        ref={scrollRef}
        style={styles.root}
        contentContainerStyle={{ padding: contentPadding }}
        showsVerticalScrollIndicator={false}
        scrollEnabled={activeId === null}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
      >
        {header}

        {orderedItems.length === 0
          ? empty
          : orderedItems.map((item, index) => {
              const id = keyExtractor(item);
              return (
                <DraggableRow
                  key={id}
                  id={id}
                  active={id === activeId}
                  ctxRef={rowCtxRef}
                  onRowLayout={handleRowLayout}
                >
                  {renderItem(item, index, { reorderMode })}
                </DraggableRow>
              );
            })}

        {footer}

        {/* Floating copy that follows the finger while dragging */}
        {overlay && overlayItem !== undefined && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.overlay,
              {
                top:       overlay.top,
                left:      contentPadding,
                right:     contentPadding,
                transform: [{ translateY: overlayTranslate }],
              },
            ]}
          >
            {renderItem(overlayItem, Math.max(0, order.indexOf(overlay.id)), { reorderMode: true })}
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  placeholder: { opacity: 0.3 },
  overlay: {
    position:  'absolute',
    elevation: 14,
    zIndex:    1000,
    shadowColor:   '#000',
    shadowOffset:  { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius:  12,
  },
});

export default ReorderableList;
