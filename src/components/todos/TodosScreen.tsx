import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TouchableOpacity,
  StyleSheet, useWindowDimensions, Alert,
} from 'react-native';
import Animated, {
  FadeIn, useSharedValue, useAnimatedStyle, withSpring,
} from 'react-native-reanimated';
import { useTheme } from '../../store/useThemeStore';
import { useTodos } from '../../hooks/useTodos';
import { useStaleQuests } from '../../hooks/useStaleQuests';
import { TodoListPanel }    from './TodoListPanel';
import { TodoItem }         from './TodoItem';
import { StaleQuestsModal } from './StaleQuestsModal';
import { TodoDetailSheet }  from './TodoDetailSheet';
import { AppIcon, GlassPanel, GoldDivider, DiamondIcon, ItemActionSheet, ReorderableList } from '../ui';
import type { ItemAction } from '../ui';
import type Todo from '../../db/models/Todo';
import type { CreateTodoParams, UpdateTodoParams } from '../../hooks/useTodos';
import {
  FONTS, FONT_SIZE, SPACING, RADIUS,
  LETTER_SPACING, BREAKPOINTS,
} from '../../constants/theme';

// ─── Screen ───────────────────────────────────────────────────────────────────
export function TodosScreen() {
  const t           = useTheme();
  const { width }   = useWindowDimensions();
  const isTablet    = width >= BREAKPOINTS.tablet;

  const {
    lists, listsLoading,
    activeListId, setActiveListId,
    createList, updateList, deleteList,
    todos, todosLoading,
    subtasksFor, saveChecklistItems,
    createTodo, updateTodo,
    completeTodo, uncompleteTodo,
    deleteTodo, reorderTodos, moveTodo, touchTodo,
    completedCount, totalCount, overdueCount,
  } = useTodos();

  const {
    staleTodos, hasStaleTodos,
    resolveStale,
  } = useStaleQuests();

  // ── UI state ────────────────────────────────────────────────────────────────
  const [showFolders, setShowFolders] = useState(false);

  // Default to folders view if no list is active
  useEffect(() => {
    if (!activeListId && !listsLoading && lists.length > 0) {
      setShowFolders(true);
    }
  }, [activeListId, listsLoading, lists.length]);

  const [staleModalOpen,  setStaleModalOpen]  = useState(false);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [editingTodo,     setEditingTodo]     = useState<Todo | null>(null);
  const [expandedIds,     setExpandedIds]     = useState<Set<string>>(new Set());
  const [menuTodo,        setMenuTodo]        = useState<Todo | null>(null);
  const [reorderMode,     setReorderMode]     = useState(false);
  const [completedOpen,   setCompletedOpen]   = useState(false);

  // Surface stale toast once per session when stale todos exist
  useEffect(() => {
    if (hasStaleTodos) {
      const timer = setTimeout(() => setStaleModalOpen(true), 2000);
      return () => clearTimeout(timer);
    }
  }, [hasStaleTodos]);

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleSelectList = useCallback((id: string) => {
    setActiveListId(id);
    setShowFolders(false);
  }, [setActiveListId]);
  const handleToggleExpand = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const openTodoSheet = useCallback((todo: Todo) => {
    touchTodo(todo.id);
    setEditingTodo(todo);
    setDetailSheetOpen(true);
  }, [touchTodo]);

  // Tap a quest with checklist items to drop its checklist down.
  // Quests without a checklist open the edit sheet as before.
  const handlePressTodo = useCallback((todo: Todo) => {
    touchTodo(todo.id);
    if (subtasksFor(todo.id).length > 0) {
      handleToggleExpand(todo.id);
      return;
    }
    setEditingTodo(todo);
    setDetailSheetOpen(true);
  }, [touchTodo, subtasksFor, handleToggleExpand]);

  const handleSave = useCallback(async (params: CreateTodoParams | UpdateTodoParams) => {
    const { checklist, ...todoParams } = params;
    let todoId = editingTodo?.id;
    if (editingTodo) {
      await updateTodo(editingTodo.id, todoParams as UpdateTodoParams);
    } else {
      const created = await createTodo(todoParams as CreateTodoParams);
      todoId = created.id;
    }
    if (todoId && checklist) {
      await saveChecklistItems(todoId, checklist);
    }
    setEditingTodo(null);
  }, [editingTodo, updateTodo, createTodo, saveChecklistItems]);

  const handleAddSubtask = useCallback(async (parentId: string, title: string) => {
    if (!activeListId) return;
    await createTodo({ listId: activeListId, title, parentTodoId: parentId });
  }, [activeListId, createTodo]);

  const handleNewTodo = () => {
    setEditingTodo(null);
    setDetailSheetOpen(true);
  };

  // ── Long-press menu ────────────────────────────────────────────────────────
  const menuActions: ItemAction[] = menuTodo ? [
    { key: 'edit',    label: 'Edit',    icon: 'cool:pencil',        color: t.interactive },
    { key: 'reorder', label: 'Reorder', icon: 'cool:drag-vertical', color: t.accentGold },
    { key: 'delete',  label: 'Delete',  icon: 'cool:trash',         color: t.accentRed, destructive: true },
  ] : [];

  const handleMenuAction = useCallback((key: string) => {
    const todo = menuTodo;
    setMenuTodo(null);
    if (!todo) return;

    if (key === 'edit') {
      openTodoSheet(todo);
    } else if (key === 'reorder') {
      setReorderMode(true);
    } else if (key === 'delete') {
      Alert.alert(
        `Delete "${todo.title}"?`,
        'Are you sure you want to delete this quest? This action cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => { deleteTodo(todo.id); } },
        ]
      );
    }
  }, [menuTodo, openTodoSheet, deleteTodo]);

  // ── Active list metadata ───────────────────────────────────────────────────
  const activeList = lists.find((l) => l.id === activeListId);
  const listColor  = activeList?.colorHex ?? t.interactive;

  // ── Completion map for sidebar progress bars ───────────────────────────────
  const completionMap = React.useMemo(() =>
    Object.fromEntries(
      lists.map((l) => {
        const listTodos = l.id === activeListId ? todos : [];
        return [l.id, { done: completedCount, total: totalCount }];
      })
    ),
    [lists, todos, completedCount, totalCount, activeListId]
  );

  // Active quests keep their manual order (sort_order). Completed quests
  // move to a separate, collapsible section and can not be reordered.
  const activeTodos    = React.useMemo(() => todos.filter((t) => !t.isCompleted), [todos]);
  const completedTodos = React.useMemo(() => todos.filter((t) => t.isCompleted), [todos]);

  // ── Render ─────────────────────────────────────────────────────────────────
  if (showFolders) {
    return (
      <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: t.accentGold }]}>QUEST FOLDERS</Text>
        </View>
        <TodoListPanel
          lists={lists}
          activeListId={activeListId}
          onSelectList={handleSelectList}
          onCreateList={createList}
          onDeleteList={deleteList}
          onUpdateList={updateList}
          completionMap={completionMap}
        />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      {/* Stale banner */}
      {hasStaleTodos && (
        <Animated.View entering={FadeIn.duration(300)}>
          <TouchableOpacity
            onPress={() => setStaleModalOpen(true)}
            style={[styles.staleBanner, { backgroundColor: `${t.accentRed}18`, borderColor: t.accentRed }]}
          >
            <Text style={{ fontSize: 14 }}>⚠</Text>
            <Text style={[styles.staleBannerText, { color: t.accentRed }]}>
              {staleTodos.length} stale quest{staleTodos.length !== 1 ? 's' : ''} need your attention
            </Text>
            <Text style={[styles.staleBannerAction, { color: t.accentRed }]}>Review →</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Task panel */}
      <View style={styles.taskPanel}>
        {/* Panel header */}
        <View style={[styles.taskHeader, { borderBottomColor: t.bgPanelBorder }]}>
          <View style={styles.taskHeaderLeft}>
            <TouchableOpacity
              onPress={() => setShowFolders(true)}
              style={{ marginRight: SPACING[2] }}
            >
              <AppIcon name="cool:arrow-left" size={18} color={t.textPrimary} />
            </TouchableOpacity>
            
            {activeList && (
              <DiamondIcon size="sm" color={listColor}>
                <AppIcon name={activeList.icon} size={11} color={listColor} />
              </DiamondIcon>
            )}
            <Text style={[styles.taskHeaderTitle, { color: t.textPrimary }]}>
              {activeList?.name ?? 'Select a list'}
            </Text>
          </View>

          <View style={styles.taskHeaderMeta}>
            {overdueCount > 0 && (
              <View style={[styles.overdueBadge, { backgroundColor: `${t.accentRed}22`, borderColor: t.accentRed }]}>
                <Text style={[styles.overdueBadgeText, { color: t.accentRed }]}>
                  {overdueCount} overdue
                </Text>
              </View>
            )}
            <Text style={[styles.countText, { color: t.textMuted }]}>
              {completedCount}/{totalCount}
            </Text>
          </View>
        </View>

        {/* Progress bar */}
        {totalCount > 0 && (
          <View style={[styles.progressTrack, { backgroundColor: t.bgCard }]}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  width:           `${(completedCount / totalCount) * 100}%`,
                  backgroundColor: listColor,
                },
              ]}
            />
          </View>
        )}

        {/* Reorder mode banner */}
        {reorderMode && (
          <View style={[styles.reorderBanner, { backgroundColor: `${t.accentGold}18`, borderColor: t.accentGold }]}>
            <AppIcon name="cool:drag-vertical" size={14} color={t.accentGold} />
            <Text style={[styles.reorderBannerText, { color: t.accentGold }]}>
              Hold and drag an item to move it
            </Text>
            <TouchableOpacity
              onPress={() => setReorderMode(false)}
              style={[styles.reorderDoneBtn, { backgroundColor: t.accentGold }]}
            >
              <Text style={styles.reorderDoneText}>Done</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Todo list */}
        <ReorderableList
          data={activeTodos}
          keyExtractor={(todo) => todo.id}
          reorderMode={reorderMode}
          contentPadding={SPACING[4]}
          onReorder={reorderTodos}
          onDragStart={() => setReorderMode(true)}
          onLongPressItem={(todo) => setMenuTodo(todo)}
          empty={
            !todosLoading && todos.length === 0 ? (
              <View style={styles.emptyState}>
                <DiamondIcon size="xl" color={t.bgCard}>
                  <AppIcon name="cool:sword" size={24} color={t.interactive} />
                </DiamondIcon>
                <Text style={[styles.emptyTitle, { color: t.textSecondary }]}>
                  No quests yet
                </Text>
                <Text style={[styles.emptySubtitle, { color: t.textMuted }]}>
                  Tap the + button to add your first task
                </Text>
              </View>
            ) : null
          }
          footer={
            <View>
              {completedTodos.length > 0 && (
                <View>
                  <TouchableOpacity
                    onPress={() => setCompletedOpen((v) => !v)}
                    activeOpacity={0.7}
                    style={[styles.completedHeader, { borderColor: t.bgPanelBorder }]}
                  >
                    <AppIcon
                      name={completedOpen ? 'cool:arrow-down-small' : 'cool:arrow-right-small'}
                      size={16}
                      color={t.textMuted}
                    />
                    <Text style={[styles.completedHeaderText, { color: t.textMuted }]}>
                      Completed ({completedTodos.length})
                    </Text>
                    <View style={[styles.completedLine, { backgroundColor: t.bgPanelBorder }]} />
                  </TouchableOpacity>

                  {completedOpen && completedTodos.map((item) => (
                    <TodoItem
                      key={item.id}
                      todo={item}
                      subtasks={subtasksFor(item.id)}
                      listColor={listColor}
                      onComplete={completeTodo}
                      onUncomplete={uncompleteTodo}
                      onDelete={deleteTodo}
                      onPress={handlePressTodo}
                      onAddSubtask={handleAddSubtask}
                      isExpanded={expandedIds.has(item.id)}
                      onToggleExpand={handleToggleExpand}
                    />
                  ))}
                </View>
              )}
              <View style={{ height: SPACING[12] }} />
            </View>
          }
          renderItem={(item) => (
            <TodoItem
              todo={item}
              subtasks={subtasksFor(item.id)}
              listColor={listColor}
              onComplete={completeTodo}
              onUncomplete={uncompleteTodo}
              onDelete={deleteTodo}
              onPress={handlePressTodo}
              onAddSubtask={handleAddSubtask}
              isExpanded={expandedIds.has(item.id)}
              onToggleExpand={handleToggleExpand}
              reorderMode={reorderMode}
            />
          )}
        />

        {/* FAB */}
        {activeListId && (
          <TouchableOpacity
            onPress={handleNewTodo}
            style={[styles.fab, { backgroundColor: listColor }]}
            activeOpacity={0.85}
          >
            <Text style={styles.fabText}>+</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Long-press action menu */}
      <ItemActionSheet
        visible={menuTodo !== null}
        title={menuTodo?.title ?? ''}
        subtitle="Quest"
        actions={menuActions}
        onAction={handleMenuAction}
        onClose={() => setMenuTodo(null)}
      />

      {/* Modals */}
      <StaleQuestsModal
        visible={staleModalOpen}
        staleTodos={staleTodos}
        onResolve={resolveStale}
        onClose={() => setStaleModalOpen(false)}
      />

      <TodoDetailSheet
        visible={detailSheetOpen}
        todo={editingTodo}
        defaultListId={activeListId ?? ''}
        listColor={listColor}
        onSave={handleSave}
        onDelete={deleteTodo}
        onClose={() => {
          setDetailSheetOpen(false);
          setEditingTodo(null);
        }}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    padding: SPACING[4],
    marginTop: SPACING[4],
  },
  headerTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: FONT_SIZE.xl,
    letterSpacing: 1,
  },
  staleBanner: {
    flexDirection:    'row',
    alignItems:       'center',
    paddingHorizontal: SPACING[3],
    paddingVertical:  SPACING[2],
    marginHorizontal: SPACING[3],
    marginBottom:     SPACING[2],
    borderRadius:     RADIUS.md,
    borderWidth:      1,
  },
  staleBannerText: {
    flex: 1,
    marginHorizontal: SPACING[2],
    fontSize:         FONT_SIZE.sm,
    fontFamily:       FONTS.bodySemiBold,
  },
  staleBannerAction: {
    fontWeight: '600',
    fontSize:   FONT_SIZE.sm,
    fontFamily: FONTS.bodySemiBold,
  },
  taskPanel: { flex: 1, position: 'relative' },
  taskHeader: {
    flexDirection:    'row',
    alignItems:       'center',
    paddingHorizontal: SPACING[4],
    paddingVertical:  SPACING[3],
    borderBottomWidth: 1,
  },
<<<<<<< Updated upstream
  taskHeaderLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
=======
  taskHeaderLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: SPACING[2] },
  backBtn: {
    width:           38,
    height:          38,
    borderRadius:    q.chronicle ? 4 : 19,
    borderWidth:     q.chronicle ? 1 : 0,
    borderColor:     q.line,
    alignItems:      'center',
    justifyContent:  'center',
    backgroundColor: q.raisedFill,
    shadowColor:     q.shadow,
    shadowOffset:    { width: 3, height: 4 },
    shadowOpacity:   0.5,
    shadowRadius:    8,
    elevation:       4,
  },
  headerIcon: {
    width:           32,
    height:          32,
    borderRadius:    q.chronicle ? 4 : 11,
    alignItems:      'center',
    justifyContent:  'center',
    backgroundColor: q.recessFill,
    marginLeft:      SPACING[1],
  },
>>>>>>> Stashed changes
  taskHeaderTitle: {
    fontFamily: FONTS.displayBold,
    fontSize:   FONT_SIZE.lg,
    marginLeft: SPACING[2],
  },
  taskHeaderMeta: { flexDirection: 'row', alignItems: 'center', gap: SPACING[2] },
  overdueBadge: {
    borderWidth: 1, borderRadius: RADIUS.full,
    paddingHorizontal: SPACING[2], paddingVertical: 2,
  },
  overdueBadgeText: { fontFamily: FONTS.mono, fontSize: FONT_SIZE.xs },
  countText: { fontFamily: FONTS.mono, fontSize: FONT_SIZE.sm },

  progressTrack: {
    height: 4,
    marginHorizontal: SPACING[4],
    marginBottom:     SPACING[3],
    borderRadius:     RADIUS.full,
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.full,
  },
  reorderBanner: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               SPACING[2],
    marginHorizontal:  SPACING[4],
    marginBottom:      SPACING[2],
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[2],
    borderRadius:      RADIUS.lg,
    borderWidth:       1,
  },
  reorderBannerText: {
    flex:       1,
    fontFamily: FONTS.bodySemiBold,
    fontSize:   FONT_SIZE.xs,
  },
  reorderDoneBtn: {
<<<<<<< Updated upstream
    borderRadius:      RADIUS.full,
=======
    borderRadius:      q.chronicle ? 3 : RADIUS.full,
    backgroundColor:   q.gold,
>>>>>>> Stashed changes
    paddingHorizontal: SPACING[3],
    paddingVertical:   SPACING[1],
  },
  reorderDoneText: {
    fontFamily: FONTS.bodyBold,
    fontSize:   FONT_SIZE.xs,
<<<<<<< Updated upstream
    color:      '#1A1628',
=======
    color:      q.night,
  },
  completedPanel: {
    marginTop:         SPACING[4],
    paddingHorizontal: SPACING[3],
    paddingBottom:     SPACING[2],
    borderRadius:      q.chronicle ? 8 : RADIUS['3xl'],
    borderWidth:       q.chronicle ? 1 : 0,
    borderColor:       q.line,
    backgroundColor:   q.glassFill,
    shadowColor:       q.shadow,
    shadowOffset:      { width: 6, height: 7 },
    shadowOpacity:     0.55,
    shadowRadius:      14,
    elevation:         7,
>>>>>>> Stashed changes
  },
  completedHeader: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           SPACING[2],
    paddingTop:    SPACING[3],
    paddingBottom: SPACING[2],
  },
  completedHeaderText: {
    fontFamily:    FONTS.bodySemiBold,
    fontSize:      FONT_SIZE.xs,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  completedLine: {
    flex:       1,
    height:     1,
    marginLeft: SPACING[1],
  },
  emptyState: {
    padding:    SPACING[6],
    alignItems: 'center',
    gap:        SPACING[4],
  },
  emptyTitle: {
    fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.xl, letterSpacing: 1,
  },
  emptySubtitle: {
    fontFamily: FONTS.body, fontSize: FONT_SIZE.base, textAlign: 'center',
  },
  fab: {
<<<<<<< Updated upstream
    position:     'absolute',
    right:        SPACING[5],
    bottom:       SPACING[6],
    width:        56, height: 56,
    borderRadius: 28,
    alignItems:   'center',
    justifyContent: 'center',
    elevation:    8,
    shadowColor:  '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius:  8,
  },
  fabText: {
    fontSize: 28, color: '#1A1628', fontFamily: FONTS.bodyBold, lineHeight: 32,
=======
    width:           62,
    height:          62,
    borderRadius:    q.chronicle ? 8 : 31,
    borderWidth:     q.chronicle ? 1 : 0,
    borderColor:     q.chronicle ? q.gold : 'transparent',
    alignItems:      'center',
    justifyContent:  'center',
    backgroundColor: q.raisedFill,
    shadowColor:     q.shadow,
    shadowOffset:    { width: 7, height: 9 },
    shadowOpacity:   0.6,
    shadowRadius:    16,
    elevation:       10,
>>>>>>> Stashed changes
  },
});

export default TodosScreen;
