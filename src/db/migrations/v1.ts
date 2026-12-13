import { addColumns, schemaMigrations } from '@nozbe/watermelondb/Schema/migrations';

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
  ],
});

