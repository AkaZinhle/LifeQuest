import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, useWindowDimensions,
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
import { AppIcon, GlassPanel, GoldDivider, DiamondIcon } from '../ui';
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
    subtasksFor,
    createTodo, updateTodo,
    completeTodo, uncompleteTodo,
    deleteTodo, moveTodo, touchTodo,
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

  const handlePressTodo = useCallback((todo: Todo) => {
    touchTodo(todo.id);
    setEditingTodo(todo);
    setDetailSheetOpen(true);
  }, [touchTodo]);

  const handleSave = useCallback(async (params: CreateTodoParams | UpdateTodoParams) => {
    if (editingTodo) {
      await updateTodo(editingTodo.id, params as UpdateTodoParams);
    } else {
      await createTodo(params as CreateTodoParams);
    }
    setEditingTodo(null);
  }, [editingTodo, updateTodo, createTodo]);

  const handleAddSubtask = useCallback(async (parentId: string, title: string) => {
    if (!activeListId) return;
    await createTodo({ listId: activeListId, title, parentTodoId: parentId });
  }, [activeListId, createTodo]);

  const handleNewTodo = () => {
    setEditingTodo(null);
    setDetailSheetOpen(true);
  };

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

  // ── Filter: show incomplete first, then completed ──────────────────────────
  const sortedTodos = React.useMemo(() => [
    ...todos.filter((t) => !t.isCompleted),
    ...todos.filter((t) => t.isCompleted),
  ], [todos]);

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

        {/* Todo list */}
        <FlatList
          data={sortedTodos}
          keyExtractor={(todo) => todo.id}
          renderItem={({ item }) => (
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
            />
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            !todosLoading ? (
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
  taskHeaderLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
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
  listContent: {
    padding:       SPACING[4],
    paddingBottom: SPACING[20],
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
  },
});
  root: { flex: 1 },
  staleBanner: {
    flexDirection:    'row',
    alignItems:       'center',
    gap:              SPACING[2],
    paddingHorizontal: SPACING[4],
    paddingVertical:  SPACING[2],
    borderBottomWidth: 1,
  },
  staleBannerText: {
    flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm,
  },
  staleBannerAction: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.sm },

  body: { flex: 1, flexDirection: 'row' },

  taskPanel: { flex: 1, position: 'relative' },
  taskHeader: {
    flexDirection:    'row',
    alignItems:       'center',
    justifyContent:   'space-between',
    paddingHorizontal: SPACING[4],
    paddingVertical:  SPACING[3],
    borderBottomWidth: 1,
  },
  taskHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING[2], flex: 1 },
  taskHeaderTitle: { fontFamily: FONTS.bodySemiBold, fontSize: FONT_SIZE.lg },
  taskHeaderMeta: { flexDirection: 'row', alignItems: 'center', gap: SPACING[2] },
  overdueBadge: {
    borderWidth: 1, borderRadius: RADIUS.full,
    paddingHorizontal: SPACING[2], paddingVertical: 2,
  },
  overdueBadgeText: { fontFamily: FONTS.mono, fontSize: FONT_SIZE.xs },
  countText: { fontFamily: FONTS.mono, fontSize: FONT_SIZE.sm },

  progressTrack: { height: 3, overflow: 'hidden' },
  progressFill:  { height: '100%', borderRadius: RADIUS.full },

  listContent: {
    padding:       SPACING[4],
    paddingBottom: SPACING[20],
  },

  emptyState: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingTop: SPACING[16], gap: SPACING[4],
  },
  emptyTitle: {
    fontFamily: FONTS.displayBold, fontSize: FONT_SIZE.xl, letterSpacing: 1,
  },
  emptySubtitle: {
    fontFamily: FONTS.body, fontSize: FONT_SIZE.base, textAlign: 'center',
  },

  fab: {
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
  },
});

export default TodosScreen;
