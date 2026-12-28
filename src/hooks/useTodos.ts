import { useState, useEffect, useCallback } from 'react';
import { Q } from '@nozbe/watermelondb';
import { database, collections } from '../db';
import { useUserStore } from '../store/useUserStore';
import { XP_BY_PRIORITY } from '../db/models/Todo';
import type Todo from '../db/models/Todo';
import type TodoList from '../db/models/TodoList';
import type { TodoPriority } from '../db/models/Todo';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface DayPlanLinkParams {
  addToDay:        boolean;
  date?:           string;   // YYYY-MM-DD
  startTime?:      number;   // minutes from midnight or -1
  durationMinutes?: number;
}

/** One checklist row sent from the quest form. No id = new item. */
export interface ChecklistItemInput {
  id?:    string;
  title:  string;
}

export interface CreateTodoParams {
  listId:          string;
  title:           string;
  icon?:           string;
  notes?:          string;
  priority?:       TodoPriority;
  dueDate?:        Date | null;
  reminderAt?:     Date | null;
  recurrenceRule?: string;
  parentTodoId?:   string;
  dayPlan?:        DayPlanLinkParams;
  checklist?:      ChecklistItemInput[];
}

export interface UpdateTodoParams {
  title?:          string;
  icon?:           string;
  notes?:          string;
  priority?:       TodoPriority;
  dueDate?:        Date | null;
  reminderAt?:     Date | null;
  recurrenceRule?: string;
  listId?:         string;
  dayPlan?:        DayPlanLinkParams;
  checklist?:      ChecklistItemInput[];
}

export interface CreateListParams {
  name:                string;
  colorHex?:           string;
  icon?:               string;
  backgroundPhotoUri?: string;
}

function dateToYmd(d?: Date | null): string {
  const date = d ?? new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
interface UseTodosReturn {
  // Lists
  lists:             TodoList[];
  listsLoading:      boolean;
  activeListId:      string | null;
  setActiveListId:   (id: string | null) => void;
  createList:        (params: CreateListParams) => Promise<TodoList>;
  updateList:        (id: string, params: Partial<CreateListParams>) => Promise<void>;
  deleteList:        (id: string) => Promise<void>;

  // Todos for active list
  todos:             Todo[];
  todosLoading:      boolean;
  subtasksFor:       (parentId: string) => Todo[];
  /** Replaces a quest's checklist with the given items (create, rename, delete). */
  saveChecklistItems: (parentId: string, items: ChecklistItemInput[]) => Promise<void>;
  createTodo:        (params: CreateTodoParams) => Promise<Todo>;
  updateTodo:        (id: string, params: UpdateTodoParams) => Promise<void>;
  completeTodo:      (id: string) => Promise<{ xpGained: number; coinsGained: number }>;
  uncompleteTodo:    (id: string) => Promise<void>;
  deleteTodo:        (id: string) => Promise<void>;
  reorderTodos:      (orderedIds: string[]) => Promise<void>;
  moveTodo:          (id: string, toListId: string) => Promise<void>;
  touchTodo:         (id: string) => Promise<void>;   // Updates last_interacted_at

  // Derived
  completedCount:    number;
  totalCount:        number;
  overdueCount:      number;
}

export function useTodos(): UseTodosReturn {
  const [lists, setLists]             = useState<TodoList[]>([]);
  const [listsLoading, setListsLoading] = useState(true);
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [todos, setTodos]             = useState<Todo[]>([]);
  const [allSubtasks, setAllSubtasks] = useState<Todo[]>([]);
  const [todosLoading, setTodosLoading] = useState(false);

  const grantXP = useUserStore((s) => s.grantXP);

  // ── Lists ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const subscription = collections.todoLists
      .query(Q.where('is_archived', false), Q.sortBy('sort_order', Q.asc))
      .observe()
      .subscribe((results) => {
        setLists(results);
        // Auto-select first list on initial load
        if (results.length > 0 && !activeListId) {
          setActiveListId(results[0].id);
        }
        setListsLoading(false);
      });
    return () => subscription.unsubscribe();
  }, []);

  // ── Todos for active list ──────────────────────────────────────────────────
  useEffect(() => {
    if (!activeListId) {
      setTodos([]);
      setAllSubtasks([]);
      return;
    }
    setTodosLoading(true);
    const subscription = collections.todos
      .query(Q.where('list_id', activeListId))
      .observeWithColumns([
        'title', 'icon', 'notes', 'is_completed', 'priority', 'due_date',
        'reminder_at', 'recurrence_rule', 'xp_reward', 'last_interacted_at',
        'is_stale_dismissed', 'sort_order',
      ])
      .subscribe((results) => {
        // Top-level quests: manual order (sort_order asc), newer first on ties.
        const topLevel = results.filter((t) => !t.parentTodoId);
        const sorted = [...topLevel].sort((a, b) =>
          (a.sortOrder - b.sortOrder) || (b.createdAt.getTime() - a.createdAt.getTime())
        );
        // Checklist items (subtasks) are kept separate so they never show as quests.
        const nested = results
          .filter((t) => !!t.parentTodoId)
          .sort((a, b) => (a.sortOrder - b.sortOrder) || (a.createdAt.getTime() - b.createdAt.getTime()));
        setTodos(sorted);
        setAllSubtasks(nested);
        setTodosLoading(false);
      });
    return () => subscription.unsubscribe();
  }, [activeListId]);

  // ── Checklist items (subtasks) ─────────────────────────────────────────────
  const subtasksFor = useCallback(
    (parentId: string) => allSubtasks.filter((t) => t.parentTodoId === parentId),
    [allSubtasks]
  );

  // ── List CRUD ──────────────────────────────────────────────────────────────
  const createList = useCallback(async (params: CreateListParams): Promise<TodoList> => {
    const maxOrder = lists.reduce((m, l) => Math.max(m, l.sortOrder), -1);
    return database.write(async () => {
      return collections.todoLists.create((l) => {
        l.name               = params.name;
        l.colorHex           = params.colorHex ?? '#7C83FD';
        l.icon               = params.icon ?? 'cool:clipboard-list';
        l.backgroundPhotoUri = params.backgroundPhotoUri ?? '';
        l.sortOrder          = maxOrder + 1;
        l.isArchived         = false;
      });
    });
  }, [lists]);

  const updateList = useCallback(async (id: string, params: Partial<CreateListParams>) => {
    await database.write(async () => {
      const list = await collections.todoLists.find(id);
      await list.update((l) => {
        if (params.name               !== undefined) l.name               = params.name;
        if (params.colorHex           !== undefined) l.colorHex           = params.colorHex;
        if (params.icon               !== undefined) l.icon               = params.icon;
        if (params.backgroundPhotoUri !== undefined) l.backgroundPhotoUri = params.backgroundPhotoUri;
      });
    });
  }, []);

  const deleteList = useCallback(async (id: string) => {
    await database.write(async () => {
      // Delete all todos (and their subtasks) in this list
      const listTodos = await collections.todos
        .query(Q.where('list_id', id))
        .fetch();
      for (const todo of listTodos) await todo.destroyPermanently();

      const list = await collections.todoLists.find(id);
      await list.destroyPermanently();
    });
    if (activeListId === id) setActiveListId(lists[0]?.id ?? null);
  }, [activeListId, lists]);

  // ── Todo CRUD ──────────────────────────────────────────────────────────────
  const createTodo = useCallback(async (params: CreateTodoParams): Promise<Todo> => {
    const priority = params.priority ?? 'none';
    const todo = await database.write(async () => {
      // New quests go to the top of the manual order.
      const siblings = await collections.todos
        .query(Q.where('list_id', params.listId), Q.where('parent_todo_id', params.parentTodoId ?? ''))
        .fetch();
      const minOrder = siblings.reduce((m, s) => Math.min(m, s.sortOrder), 0);
      return collections.todos.create((t) => {
        t.listId          = params.listId;
        t.parentTodoId    = params.parentTodoId ?? '';
        t.sortOrder       = minOrder - 1;
        t.title           = params.title;
        t.icon            = params.icon ?? (params.parentTodoId ? 'cool:checkbox' : 'cool:target');
        t.notes           = params.notes ?? '';
        t.isCompleted     = false;
        t.priority        = priority;
        t.dueDate         = params.dueDate ?? null;
        t.reminderAt      = params.reminderAt ?? null;
        t.recurrenceRule  = params.recurrenceRule ?? '';
        // Checklist items never give XP.
        t.xpReward        = params.parentTodoId ? 0 : XP_BY_PRIORITY[priority];
        t.lastInteractedAt = new Date();
        t.isStaleDismissed = false;
      });
    });

    if (params.dayPlan?.addToDay) {
      const planDate = params.dayPlan.date || dateToYmd(params.dueDate);
      const startTime = params.dayPlan.startTime ?? -1;
      const duration = params.dayPlan.durationMinutes ?? 30;

      let listColor = '#7C83FD';
      try {
        const list = await collections.todoLists.find(params.listId);
        listColor = list.colorHex || listColor;
      } catch {}

      await database.write(async () => {
        await collections.dayPlanEvents.create((e) => {
          e.todoId          = todo.id;
          e.title           = todo.title;
          e.icon            = todo.icon;
          e.colorHex        = listColor;
          e.eventDate       = planDate;
          e.startTime       = startTime;
          e.durationMinutes = duration;
          e.isCompleted     = false;
        });
      });
    }

    return todo;
  }, []);

  const updateTodo = useCallback(async (id: string, params: UpdateTodoParams) => {
    await database.write(async () => {
      const todo = await collections.todos.find(id);
      await todo.update((t) => {
        if (params.title          !== undefined) t.title          = params.title;
        if (params.icon           !== undefined) t.icon           = params.icon;
        if (params.notes          !== undefined) t.notes          = params.notes;
        if (params.priority       !== undefined) {
          t.priority  = params.priority;
          t.xpReward  = XP_BY_PRIORITY[params.priority];
        }
        if (params.dueDate        !== undefined) t.dueDate        = params.dueDate;
        if (params.reminderAt     !== undefined) t.reminderAt     = params.reminderAt;
        if (params.recurrenceRule !== undefined) t.recurrenceRule = params.recurrenceRule;
        if (params.listId         !== undefined) t.listId         = params.listId;
        t.lastInteractedAt = new Date();
      });

      // Update or create linked DayPlanEvent if dayPlan config passed
      if (params.dayPlan) {
        const linked = await collections.dayPlanEvents
          .query(Q.where('todo_id', id))
          .fetch();

        if (params.dayPlan.addToDay) {
          const planDate = params.dayPlan.date || dateToYmd(params.dueDate ?? todo.dueDate);
          const startTime = params.dayPlan.startTime ?? -1;
          const duration = params.dayPlan.durationMinutes ?? 30;

          if (linked.length > 0) {
            await linked[0].update((e) => {
              e.title           = params.title ?? todo.title;
              e.icon            = params.icon ?? todo.icon;
              e.eventDate       = planDate;
              e.startTime       = startTime;
              e.durationMinutes = duration;
            });
          } else {
            let listColor = '#7C83FD';
            try {
              const list = await collections.todoLists.find(todo.listId);
              listColor = list.colorHex || listColor;
            } catch {}

            await collections.dayPlanEvents.create((e) => {
              e.todoId          = id;
              e.title           = params.title ?? todo.title;
              e.icon            = params.icon ?? todo.icon;
              e.colorHex        = listColor;
              e.eventDate       = planDate;
              e.startTime       = startTime;
              e.durationMinutes = duration;
              e.isCompleted     = todo.isCompleted;
            });
          }
        } else {
          // Explicitly unselected "Add to Day Plan"
          for (const ev of linked) {
            await ev.destroyPermanently();
          }
        }
      }
    });
  }, []);

  const saveChecklistItems = useCallback(async (parentId: string, items: ChecklistItemInput[]) => {
    await database.write(async () => {
      const parent   = await collections.todos.find(parentId);
      const existing = await collections.todos
        .query(Q.where('parent_todo_id', parentId))
        .fetch();
      const clean = items
        .map((i) => ({ id: i.id, title: i.title.trim() }))
        .filter((i) => i.title.length > 0);
      const keepIds = new Set(clean.filter((i) => i.id).map((i) => i.id as string));

      for (const row of existing) {
        if (!keepIds.has(row.id)) await row.destroyPermanently();
      }

      let order = existing.reduce((m, r) => Math.max(m, r.sortOrder), -1);
      for (const item of clean) {
        if (item.id) {
          const row = existing.find((r) => r.id === item.id);
          if (row && row.title !== item.title) {
            await row.update((r) => { r.title = item.title; r.lastInteractedAt = new Date(); });
          }
        } else {
          order += 1;
          await collections.todos.create((t) => {
            t.listId           = parent.listId;
            t.parentTodoId     = parentId;
            t.sortOrder        = order;
            t.title            = item.title;
            t.icon             = 'cool:checkbox';
            t.notes            = '';
            t.isCompleted      = false;
            t.priority         = 'none';
            t.dueDate          = null;
            t.reminderAt       = null;
            t.recurrenceRule   = '';
            t.xpReward         = 0;
            t.lastInteractedAt = new Date();
            t.isStaleDismissed = false;
          });
        }
      }
    });
  }, []);

  const completeTodo = useCallback(async (id: string) => {
    const todo = await collections.todos.find(id);
    // Checklist items (subtasks) give no XP.
    const xpAmount = todo.isSubtask ? 0 : todo.xpReward;

    await database.write(async () => {
      await todo.update((t) => {
        t.isCompleted      = true;
        t.lastInteractedAt = new Date();
      });
      // Also complete subtasks
      const subtasks = await collections.todos
        .query(Q.where('parent_todo_id', id))
        .fetch();
      for (const sub of subtasks) {
        await sub.update((s) => { s.isCompleted = true; });
      }

      // Also sync linked DayPlanEvents
      const linkedDayEvents = await collections.dayPlanEvents
        .query(Q.where('todo_id', id))
        .fetch();
      for (const ev of linkedDayEvents) {
        await ev.update((e) => { e.isCompleted = true; });
      }
    });

    if (xpAmount <= 0) {
      return { xpGained: 0, coinsGained: 0 };
    }

    const result = await grantXP({
      xpAmount,
      sourceType:  'todo',
      sourceId:    id,
      description: `Completed: ${todo.title}`,
    });

    return { xpGained: xpAmount, coinsGained: result.coinsAwarded };
  }, [grantXP]);

  const uncompleteTodo = useCallback(async (id: string) => {
    await database.write(async () => {
      const todo = await collections.todos.find(id);
      await todo.update((t) => {
        t.isCompleted      = false;
        t.lastInteractedAt = new Date();
      });

      // Also uncomplete linked DayPlanEvents
      const linkedDayEvents = await collections.dayPlanEvents
        .query(Q.where('todo_id', id))
        .fetch();
      for (const ev of linkedDayEvents) {
        await ev.update((e) => { e.isCompleted = false; });
      }
    });
  }, []);

  const deleteTodo = useCallback(async (id: string) => {
    await database.write(async () => {
      const subtasks = await collections.todos
        .query(Q.where('parent_todo_id', id))
        .fetch();
      for (const sub of subtasks) await sub.destroyPermanently();
      const todo = await collections.todos.find(id);
      await todo.destroyPermanently();
    });
  }, []);

  /** Writes the given id order into todos.sort_order. */
  const reorderTodos = useCallback(async (orderedIds: string[]) => {
    await database.write(async () => {
      const rows = await collections.todos.query(Q.where('id', Q.oneOf(orderedIds))).fetch();
      const byId = new Map(rows.map((r) => [r.id, r]));
      for (let i = 0; i < orderedIds.length; i++) {
        const todo = byId.get(orderedIds[i]);
        if (todo && todo.sortOrder !== i) {
          await todo.update((t) => { t.sortOrder = i; });
        }
      }
    });
  }, []);

  const moveTodo = useCallback(async (id: string, toListId: string) => {
    await database.write(async () => {
      const todo = await collections.todos.find(id);
      await todo.update((t) => { t.listId = toListId; });
    });
  }, []);

  const touchTodo = useCallback(async (id: string) => {
    await database.write(async () => {
      const todo = await collections.todos.find(id);
      await todo.update((t) => { t.lastInteractedAt = new Date(); });
    });
  }, []);

  // ── Derived counts ─────────────────────────────────────────────────────────
  const completedCount = todos.filter((t) => t.isCompleted).length;
  const totalCount     = todos.length;
  const overdueCount   = todos.filter((t) => t.isOverdue).length;

  return {
    lists, listsLoading, activeListId, setActiveListId,
    createList, updateList, deleteList,
    todos, todosLoading, subtasksFor, saveChecklistItems,
    createTodo, updateTodo, completeTodo, uncompleteTodo,
    deleteTodo, reorderTodos, moveTodo, touchTodo,
    completedCount, totalCount, overdueCount,
  };
}
