import { appSchema, tableSchema } from '@nozbe/watermelondb';

/**
 * LifeQuest — WatermelonDB Schema (v2)
 *
 * Design rules:
 *  - All IDs are strings (UUID v4), generated client-side.
 *  - Timestamps use WatermelonDB's built-in `created_at` / `updated_at`
 *    columns (set via @date + @readonly decorators in models).
 *  - Booleans stored as `is_` prefixed columns.
 *  - Nullable foreign keys use `_id` suffix and default to empty string ''
 *    (WatermelonDB convention); treat '' as null in application code.
 *  - JSON blobs stored as serialized strings; parse/stringify in model accessors.
 */

export default appSchema({
  version: 6,
  tables: [

    // ─────────────────────────────────────────────
    // USER PROFILE  (singleton — one row per device user)
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'user_profile',
      columns: [
        { name: 'display_name',        type: 'string' },
        { name: 'xp_total',            type: 'number' },   // Lifetime XP earned
        { name: 'xp_current_level',    type: 'number' },   // XP progress within current level
        { name: 'level',               type: 'number' },
        { name: 'coins',               type: 'number' },   // Quest Coins balance
        { name: 'subscription_tier',   type: 'string' },   // 'free' | 'premium'
        { name: 'default_landing',     type: 'string' },   // 'dashboard' | 'todos' | 'habits' | 'dayplan' | 'calendar' | 'diary'
        { name: 'theme_id',            type: 'string' },   // key into themes.ts constants
        { name: 'created_at',          type: 'number' },
        { name: 'updated_at',          type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // XP TRANSACTIONS  (append-only ledger)
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'xp_transactions',
      columns: [
        // source_type: 'todo' | 'habit' | 'dayplan' | 'shop_purchase' | 'manual'
        { name: 'source_type',  type: 'string' },
        // source_id: ID of the originating row; empty string if manual/system
        { name: 'source_id',    type: 'string' },
        // xp_amount: positive = earned; negative = penalty (reserved for future)
        { name: 'xp_amount',    type: 'number' },
        // coin_amount: coins granted simultaneously with this XP event
        { name: 'coin_amount',  type: 'number' },
        // Human-readable label shown in XP history, e.g. "Completed: Morning Run"
        { name: 'description',  type: 'string' },
        { name: 'created_at',   type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // TO-DO LISTS
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'todo_lists',
      columns: [
        { name: 'name',                  type: 'string' },
        { name: 'color_hex',             type: 'string' },   // e.g. '#7C83FD'
        { name: 'icon',                  type: 'string' },   // icon key from constants
        { name: 'background_photo_uri',  type: 'string' },   // local URI or remote URL; '' = none
        { name: 'sort_order',            type: 'number' },
        { name: 'is_archived',           type: 'boolean' },
        { name: 'created_at',            type: 'number' },
        { name: 'updated_at',            type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // TO-DOs
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'todos',
      columns: [
        { name: 'list_id',            type: 'string', isIndexed: true },
        // parent_todo_id: '' means this is a top-level task
        { name: 'parent_todo_id',     type: 'string', isIndexed: true },
        { name: 'title',              type: 'string' },
        { name: 'icon',               type: 'string' },
        { name: 'notes',              type: 'string' },      // '' = none
        { name: 'is_completed',       type: 'boolean' },
        // priority: 'none' | 'low' | 'medium' | 'high'
        { name: 'priority',           type: 'string' },
        { name: 'due_date',           type: 'number', isOptional: true },
        { name: 'reminder_at',        type: 'number', isOptional: true },
        // recurrence_rule: iCal RRULE string, e.g. 'FREQ=DAILY;INTERVAL=1'; '' = none
        { name: 'recurrence_rule',    type: 'string' },
        { name: 'xp_reward',          type: 'number' },      // default 10, scales w/ priority
        // last_interacted_at: updated on open/edit/complete — drives stale detection
        { name: 'last_interacted_at', type: 'number' },
        { name: 'is_stale_dismissed', type: 'boolean' },
        { name: 'sort_order',         type: 'number' },
        { name: 'created_at',         type: 'number' },
        { name: 'updated_at',         type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // HABITS
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'habits',
      columns: [
        { name: 'name',            type: 'string' },
        { name: 'icon',            type: 'string' },
        { name: 'color_hex',       type: 'string' },
        // type: 'boolean' | 'numeric' | 'timer'
        { name: 'type',            type: 'string' },
        // target_value: reps for numeric, seconds for timer, 1 for boolean
        { name: 'target_value',    type: 'number' },
        // unit_label: display string e.g. 'reps', 'mins', 'glasses'; '' = none
        { name: 'unit_label',      type: 'string' },
        // recurrence_rule: iCal RRULE; e.g. 'FREQ=DAILY' or 'FREQ=WEEKLY;BYDAY=MO,WE,FR'
        { name: 'recurrence_rule', type: 'string' },
        { name: 'xp_reward',       type: 'number' },
        { name: 'sort_order',      type: 'number' },
        // ── Streak columns (denormalized for O(1) reads) ──────────────────────
        // Recalculated on every habit_log write via model action
        { name: 'current_streak',  type: 'number' },
        { name: 'longest_streak',  type: 'number' },
        // ─────────────────────────────────────────────────────────────────────
        { name: 'is_archived',     type: 'boolean' },
        // is_quit: true = "Quit a Habit" (bool, no schedule; complete = day off)
        { name: 'is_quit',         type: 'boolean' },
        { name: 'created_at',      type: 'number' },
        { name: 'updated_at',      type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // HABIT LOGS  (one row per habit per day)
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'habit_logs',
      columns: [
        { name: 'habit_id',    type: 'string', isIndexed: true },
        // log_date: stored as YYYY-MM-DD string for easy date-range queries
        { name: 'log_date',    type: 'string', isIndexed: true },
        // value: 1 for boolean, N for numeric, elapsed seconds for timer
        { name: 'value',       type: 'number' },
        { name: 'is_complete', type: 'boolean' },
        // note: optional short note for this day; '' = none
        { name: 'note',        type: 'string' },
        { name: 'created_at',  type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // DAY PLAN EVENTS
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'day_plan_events',
      columns: [
        // todo_id: '' means this is a standalone day plan block (not linked to a todo)
        { name: 'todo_id',          type: 'string', isIndexed: true },
        { name: 'title',            type: 'string' },
        { name: 'icon',             type: 'string' },     // '' = none
        { name: 'color_hex',        type: 'string' },
        // event_date: YYYY-MM-DD string
        { name: 'event_date',       type: 'string', isIndexed: true },
        // start_time: minutes from midnight (0–1439); -1 = unscheduled (in Inbox tray)
        { name: 'start_time',       type: 'number' },
        { name: 'duration_minutes', type: 'number' },
        { name: 'is_completed',     type: 'boolean' },
        { name: 'created_at',       type: 'number' },
        { name: 'updated_at',       type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // CALENDAR LAYERS
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'calendar_layers',
      columns: [
        { name: 'name',                  type: 'string' },
        { name: 'color_hex',             type: 'string' },
        { name: 'is_visible',            type: 'boolean' },
        // external_calendar_id: system calendar ID from expo-calendar; '' = local only
        { name: 'external_calendar_id',  type: 'string' },
        // source: 'local' | 'google' | 'apple'
        { name: 'source',                type: 'string' },
        { name: 'created_at',            type: 'number' },
        { name: 'updated_at',            type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // CALENDAR EVENTS
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'calendar_events',
      columns: [
        { name: 'layer_id',          type: 'string', isIndexed: true },
        // external_event_id: system event ID from expo-calendar; '' = local only
        { name: 'external_event_id', type: 'string' },
        { name: 'title',             type: 'string' },
        { name: 'notes',             type: 'string' },
        { name: 'start_at',          type: 'number' },
        { name: 'end_at',            type: 'number' },
        { name: 'is_all_day',        type: 'boolean' },
        { name: 'recurrence_rule',   type: 'string' },  // '' = none
        { name: 'created_at',        type: 'number' },
        { name: 'updated_at',        type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // DIARY FOLDERS
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'diary_folders',
      columns: [
        { name: 'name',              type: 'string' },
        { name: 'icon',              type: 'string' },       // '' = none
        { name: 'color_hex',         type: 'string' },
        // is_daily_journal: exactly ONE folder should have this true (enforced in app logic)
        { name: 'is_daily_journal',  type: 'boolean' },
        { name: 'sort_order',        type: 'number' },
        { name: 'created_at',        type: 'number' },
        { name: 'updated_at',        type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // DIARY ENTRIES
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'diary_entries',
      columns: [
        { name: 'folder_id',       type: 'string', isIndexed: true },
        // entry_date: YYYY-MM-DD — for journal folders this is the journaled day
        { name: 'entry_date',      type: 'string', isIndexed: true },
        { name: 'title',           type: 'string' },   // '' = untitled
        // body_json: serialized rich-text document (Plate/TipTap format)
        { name: 'body_json',       type: 'string' },
        // 🔒 PREMIUM: voice note fields
        { name: 'has_voice_note',  type: 'boolean' },
        { name: 'voice_note_uri',  type: 'string' },   // local path; '' = none
        { name: 'created_at',      type: 'number' },
        { name: 'updated_at',      type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // DIARY ATTACHMENTS  (image attachments for diary entries)
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'diary_attachments',
      columns: [
        { name: 'entry_id',     type: 'string', isIndexed: true },
        // local_uri: always written first; source of truth until synced
        { name: 'local_uri',    type: 'string' },
        // remote_url: populated after successful Supabase Storage upload; '' = pending
        { name: 'remote_url',   type: 'string' },
        // mime_type: 'image/jpeg' | 'image/png' | 'image/heic' etc.
        { name: 'mime_type',    type: 'string' },
        { name: 'sort_order',   type: 'number' },
        { name: 'created_at',   type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // AVATAR CONFIG  (singleton — one row per user)
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'avatar_config',
      columns: [
        { name: 'skin_tone',       type: 'string' },   // key into skin tone palette
        { name: 'hair_id',         type: 'string' },   // key into avatarParts constants
        { name: 'top_id',          type: 'string' },
        { name: 'bottom_id',       type: 'string' },
        { name: 'shoes_id',        type: 'string' },
        { name: 'glasses_id',      type: 'string' },   // '' = none equipped
        { name: 'accessory_id',    type: 'string' },   // '' = none equipped
        // unlocked_parts: JSON array of part IDs the user has unlocked, e.g. '["hair_02","top_05"]'
        { name: 'unlocked_parts',  type: 'string' },
        { name: 'updated_at',      type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // SHOP ITEMS  (user-defined real-life rewards)
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'shop_items',
      columns: [
        { name: 'name',         type: 'string' },
        { name: 'description',  type: 'string' },    // '' = none
        { name: 'icon',         type: 'string' },    // '' = default
        { name: 'coin_cost',    type: 'number' },
        { name: 'is_archived',  type: 'boolean' },
        { name: 'sort_order',   type: 'number' },
        { name: 'created_at',   type: 'number' },
        { name: 'updated_at',   type: 'number' },
      ],
    }),

    // ─────────────────────────────────────────────
    // SHOP PURCHASES  (transaction log)
    // ─────────────────────────────────────────────
    tableSchema({
      name: 'shop_purchases',
      columns: [
        { name: 'shop_item_id',   type: 'string', isIndexed: true },
        // coins_spent: snapshot of coin_cost at time of purchase
        { name: 'coins_spent',    type: 'number' },
        { name: 'purchased_at',   type: 'number' },
        { name: 'created_at',     type: 'number' },
      ],
    }),

  ],
});
