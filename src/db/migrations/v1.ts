import { addColumns, schemaMigrations, unsafeExecuteSql } from '@nozbe/watermelondb/Schema/migrations';

/**
 * LifeQuest Database Migrations
 *
 * Rules:
 *  - Initial schema (v1) tables are created automatically by WatermelonDB directly from `schema.ts`.
 *  - Migrations are only required for schema upgrades from version 2 onwards.
 *  - Each new app release that changes the schema adds a new `toVersion` block (e.g. toVersion: 2).
 */
export default schemaMigrations({
  migrations: [
    {
      toVersion: 2,
      steps: [
        addColumns({
          table: 'todos',
          columns: [{ name: 'icon', type: 'string' }],
        }),
      ],
    },
    {
      toVersion: 3,
      steps: [
        addColumns({
          table: 'habits',
          columns: [{ name: 'is_quit', type: 'boolean' }],
        }),
      ],
    },
    {
      toVersion: 4,
      steps: [
        addColumns({
          table: 'todos',
          columns: [{ name: 'sort_order', type: 'number' }],
        }),
        // Match the old display order: incomplete first, newest first, grouped by list/parent.
        unsafeExecuteSql(
          `UPDATE todos SET sort_order = (
            SELECT COUNT(*) FROM todos AS t2
            WHERE t2.list_id = todos.list_id
              AND t2.parent_todo_id = todos.parent_todo_id
              AND (
                t2.is_completed < todos.is_completed
                OR (t2.is_completed = todos.is_completed AND t2.created_at > todos.created_at)
              )
          )`
        ),
      ],
    },
    {
      toVersion: 5,
      steps: [
        addColumns({
          table: 'habit_logs',
          columns: [{ name: 'note', type: 'string' }],
        }),
        unsafeExecuteSql(`UPDATE habit_logs SET note = '' WHERE note IS NULL`),
      ],
    },
    {
      toVersion: 6,
      steps: [
        addColumns({
          table: 'shop_items',
          columns: [{ name: 'sort_order', type: 'number' }],
        }),
        // Keep the old order (oldest first) as the starting manual order.
        unsafeExecuteSql(`UPDATE shop_items SET sort_order = created_at`),
      ],
    },
  ],
});

