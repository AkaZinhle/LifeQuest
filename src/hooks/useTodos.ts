import { useState, useEffect, useCallback } from 'react';
import { Q } from '@nozbe/watermelondb';
import { database, collections } from '../db';
import { useUserStore } from '../store/useUserStore';
import { XP_BY_PRIORITY } from '../db/models/Todo';
import type Todo from '../db/models/Todo';
import type TodoList from '../db/models/TodoList';
import type { TodoPriority } from '../db/models/Todo';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface CreateTodoParams {
  listId:          string;
  title:           string;
  notes?:          string;
  priority?:       TodoPriority;
  dueDate?:        Date | null;
  reminderAt?:     Date | null;
  recurrenceRule?: string;
  parentTodoId?:   string;
}

export interface UpdateTodoParams {
  title?:          string;
  notes?:          string;
  priority?:       TodoPriority;
  dueDate?:        Date | null;
  reminderAt?:     Date | null;
  recurrenceRule?: string;
  listId?:         string;
}

export interface CreateListParams {
  name:                string;
  colorHex?:           string;
  icon?:               string;
  backgroundPhotoUri?: string;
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
  createTodo:        (params: CreateTodoParams) => Promise<Todo>;
  updateTodo:        (id: string, params: UpdateTodoParams) => Promise<void>;
  completeTodo:      (id: string) => Promise<{ xpGained: number; coinsGained: number }>;
  uncompleteTodo:    (id: string) => Promise<void>;
  deleteTodo:        (id: string) => Promise<void>;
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
      return;
    }
    setTodosLoading(true);
    const subscription = collections.todos
      .query(
        Q.where('list_id', activeListId),
        Q.where('parent_todo_id', ''),  // Top-level only; subtasks fetched separately
        Q.sortBy('created_at', Q.desc),
      )
      .observe()
      .subscribe((results) => {
        setTodos(results);
        setTodosLoading(false);
      });
    return () => subscription.unsubscribe();
  }, [activeListId]);

  // ── Subtasks ───────────────────────────────────────────────────────────────
  // Pre-fetched into the todos array; this filters client-side for perf
  const subtasksFor = useCallback(
    (parentId: string) => todos.filter((t) => t.parentTodoId === parentId),
    [todos]
  );

  // ── List CRUD ──────────────────────────────────────────────────────────────
  const createList = useCallback(async (params: CreateListParams): Promise<TodoList> => {
    const maxOrder = lists.reduce((m, l) => Math.max(m, l.sortOrder), -1);
    return database.write(async () => {
      return collections.todoLists.create((l) => {
        l.name               = params.name;
        l.colorHex           = params.colorHex ?? '#7C83FD';
        l.icon               = params.icon ?? 'list';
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
    return database.write(async () => {
      return collections.todos.create((t) => {
        t.listId          = params.listId;
        t.parentTodoId    = params.parentTodoId ?? '';
        t.title           = params.title;
        t.notes           = params.notes ?? '';
        t.isCompleted     = false;
        t.priority        = priority;
        t.dueDate         = params.dueDate ?? null;
        t.reminderAt      = params.reminderAt ?? null;
        t.recurrenceRule  = params.recurrenceRule ?? '';
        t.xpReward        = XP_BY_PRIORITY[priority];
        t.lastInteractedAt = new Date();
        t.isStaleDismissed = false;
      });
    });
  }, []);

  const updateTodo = useCallback(async (id: string, params: UpdateTodoParams) => {
    await database.write(async () => {
      const todo = await collections.todos.find(id);
      await todo.update((t) => {
        if (params.title          !== undefined) t.title          = params.title;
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
    });
  }, []);

  const completeTodo = useCallback(async (id: string) => {
    const todo = await collections.todos.find(id);
    const xpAmount = todo.xpReward;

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
    });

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
    todos, todosLoading, subtasksFor,
    createTodo, updateTodo, completeTodo, uncompleteTodo,
    deleteTodo, moveTodo, touchTodo,
    completedCount, totalCount, overdueCount,
  };
}
