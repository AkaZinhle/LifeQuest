-- ============================================================
-- LifeQuest — Supabase Remote Schema (Migration v1)
-- ============================================================
-- This schema mirrors the WatermelonDB local schema exactly,
-- with three additions per table:
--   1. user_id  (uuid, FK → auth.users) — for row-level security
--   2. _synced_at (timestamptz)         — server-side sync timestamp
--   3. _deleted  (boolean, default false) — soft-delete for sync tombstones
--
-- Tombstoning (soft delete) is required by WatermelonDB sync protocol:
-- instead of destroying rows server-side, we set _deleted = true so
-- pull responses can tell clients to remove the record locally.
--
-- All tables use uuid primary keys generated client-side (matching
-- WatermelonDB's ID generation). This avoids server-side ID collisions
-- and keeps sync deterministic.
-- ============================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ─── Helper: updated_at auto-trigger ────────────────────────────────────────
-- Attach this trigger to every table so _synced_at is updated server-side
-- on any upsert, regardless of client clock.
create or replace function update_synced_at()
returns trigger language plpgsql as $$
begin
  new._synced_at = now();
  return new;
end;
$$;


-- ============================================================
-- user_profile
-- ============================================================
create table if not exists public.user_profile (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  display_name        text not null default 'Hero',
  xp_total            integer not null default 0,
  xp_current_level    integer not null default 0,
  level               integer not null default 1,
  coins               integer not null default 0,
  subscription_tier   text not null default 'free',
  default_landing     text not null default 'dashboard',
  theme_id            text not null default 'default',
  created_at          bigint not null,
  updated_at          bigint not null,
  _synced_at          timestamptz not null default now(),
  _deleted            boolean not null default false
);

create trigger trg_user_profile_synced_at
  before insert or update on public.user_profile
  for each row execute function update_synced_at();

alter table public.user_profile enable row level security;
create policy "users can access own profile"
  on public.user_profile for all
  using (auth.uid() = user_id);


-- ============================================================
-- xp_transactions  (append-only ledger — no updates, only inserts)
-- ============================================================
create table if not exists public.xp_transactions (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  source_type  text not null,
  source_id    text not null default '',
  xp_amount    integer not null default 0,
  coin_amount  integer not null default 0,
  description  text not null default '',
  created_at   bigint not null,
  _synced_at   timestamptz not null default now(),
  _deleted     boolean not null default false
);

create trigger trg_xp_transactions_synced_at
  before insert or update on public.xp_transactions
  for each row execute function update_synced_at();

alter table public.xp_transactions enable row level security;
create policy "users can access own xp_transactions"
  on public.xp_transactions for all
  using (auth.uid() = user_id);


-- ============================================================
-- todo_lists
-- ============================================================
create table if not exists public.todo_lists (
  id                    uuid primary key default uuid_generate_v4(),
  user_id               uuid not null references auth.users(id) on delete cascade,
  name                  text not null,
  color_hex             text not null default '#7C83FD',
  icon                  text not null default 'list',
  background_photo_uri  text not null default '',
  sort_order            integer not null default 0,
  is_archived           boolean not null default false,
  created_at            bigint not null,
  updated_at            bigint not null,
  _synced_at            timestamptz not null default now(),
  _deleted              boolean not null default false
);

create trigger trg_todo_lists_synced_at
  before insert or update on public.todo_lists
  for each row execute function update_synced_at();

alter table public.todo_lists enable row level security;
create policy "users can access own todo_lists"
  on public.todo_lists for all
  using (auth.uid() = user_id);


-- ============================================================
-- todos
-- ============================================================
create table if not exists public.todos (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  list_id             uuid not null,
  parent_todo_id      text not null default '',
  title               text not null,
  notes               text not null default '',
  is_completed        boolean not null default false,
  priority            text not null default 'none',
  due_date            bigint,
  reminder_at         bigint,
  recurrence_rule     text not null default '',
  xp_reward           integer not null default 10,
  last_interacted_at  bigint not null,
  is_stale_dismissed  boolean not null default false,
  created_at          bigint not null,
  updated_at          bigint not null,
  _synced_at          timestamptz not null default now(),
  _deleted            boolean not null default false
);

create index if not exists idx_todos_list_id on public.todos(list_id);
create index if not exists idx_todos_user_id on public.todos(user_id);

create trigger trg_todos_synced_at
  before insert or update on public.todos
  for each row execute function update_synced_at();

alter table public.todos enable row level security;
create policy "users can access own todos"
  on public.todos for all
  using (auth.uid() = user_id);


-- ============================================================
-- habits
-- ============================================================
create table if not exists public.habits (
  id               uuid primary key default uuid_generate_v4(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  name             text not null,
  icon             text not null default '',
  color_hex        text not null default '#7C83FD',
  type             text not null default 'boolean',
  target_value     numeric not null default 1,
  unit_label       text not null default '',
  recurrence_rule  text not null default 'FREQ=DAILY',
  xp_reward        integer not null default 10,
  sort_order       integer not null default 0,
  current_streak   integer not null default 0,
  longest_streak   integer not null default 0,
  is_archived      boolean not null default false,
  created_at       bigint not null,
  updated_at       bigint not null,
  _synced_at       timestamptz not null default now(),
  _deleted         boolean not null default false
);

create trigger trg_habits_synced_at
  before insert or update on public.habits
  for each row execute function update_synced_at();

alter table public.habits enable row level security;
create policy "users can access own habits"
  on public.habits for all
  using (auth.uid() = user_id);


-- ============================================================
-- habit_logs
-- ============================================================
create table if not exists public.habit_logs (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  habit_id    uuid not null,
  log_date    text not null,
  value       numeric not null default 0,
  is_complete boolean not null default false,
  created_at  bigint not null,
  _synced_at  timestamptz not null default now(),
  _deleted    boolean not null default false
);

create index if not exists idx_habit_logs_habit_id on public.habit_logs(habit_id);

create trigger trg_habit_logs_synced_at
  before insert or update on public.habit_logs
  for each row execute function update_synced_at();

alter table public.habit_logs enable row level security;
create policy "users can access own habit_logs"
  on public.habit_logs for all
  using (auth.uid() = user_id);


-- ============================================================
-- day_plan_events
-- ============================================================
create table if not exists public.day_plan_events (
  id                uuid primary key default uuid_generate_v4(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  todo_id           text not null default '',
  title             text not null,
  icon              text not null default '',
  color_hex         text not null default '',
  event_date        text not null,
  start_time        integer not null default -1,
  duration_minutes  integer not null default 30,
  is_completed      boolean not null default false,
  created_at        bigint not null,
  updated_at        bigint not null,
  _synced_at        timestamptz not null default now(),
  _deleted          boolean not null default false
);

create trigger trg_day_plan_events_synced_at
  before insert or update on public.day_plan_events
  for each row execute function update_synced_at();

alter table public.day_plan_events enable row level security;
create policy "users can access own day_plan_events"
  on public.day_plan_events for all
  using (auth.uid() = user_id);


-- ============================================================
-- calendar_layers
-- ============================================================
create table if not exists public.calendar_layers (
  id                    uuid primary key default uuid_generate_v4(),
  user_id               uuid not null references auth.users(id) on delete cascade,
  name                  text not null,
  color_hex             text not null,
  is_visible            boolean not null default true,
  external_calendar_id  text not null default '',
  source                text not null default 'local',
  created_at            bigint not null,
  updated_at            bigint not null,
  _synced_at            timestamptz not null default now(),
  _deleted              boolean not null default false
);

create trigger trg_calendar_layers_synced_at
  before insert or update on public.calendar_layers
  for each row execute function update_synced_at();

alter table public.calendar_layers enable row level security;
create policy "users can access own calendar_layers"
  on public.calendar_layers for all
  using (auth.uid() = user_id);


-- ============================================================
-- calendar_events
-- ============================================================
create table if not exists public.calendar_events (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  layer_id            uuid not null,
  external_event_id   text not null default '',
  title               text not null,
  notes               text not null default '',
  start_at            bigint not null,
  end_at              bigint not null,
  is_all_day          boolean not null default false,
  recurrence_rule     text not null default '',
  created_at          bigint not null,
  updated_at          bigint not null,
  _synced_at          timestamptz not null default now(),
  _deleted            boolean not null default false
);

create trigger trg_calendar_events_synced_at
  before insert or update on public.calendar_events
  for each row execute function update_synced_at();

alter table public.calendar_events enable row level security;
create policy "users can access own calendar_events"
  on public.calendar_events for all
  using (auth.uid() = user_id);


-- ============================================================
-- diary_folders
-- ============================================================
create table if not exists public.diary_folders (
  id               uuid primary key default uuid_generate_v4(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  name             text not null,
  icon             text not null default '',
  color_hex        text not null default '',
  is_daily_journal boolean not null default false,
  sort_order       integer not null default 0,
  created_at       bigint not null,
  updated_at       bigint not null,
  _synced_at       timestamptz not null default now(),
  _deleted         boolean not null default false
);

create trigger trg_diary_folders_synced_at
  before insert or update on public.diary_folders
  for each row execute function update_synced_at();

alter table public.diary_folders enable row level security;
create policy "users can access own diary_folders"
  on public.diary_folders for all
  using (auth.uid() = user_id);


-- ============================================================
-- diary_entries
-- ============================================================
create table if not exists public.diary_entries (
  id             uuid primary key default uuid_generate_v4(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  folder_id      uuid not null,
  entry_date     text not null,
  title          text not null default '',
  body_json      text not null default '',
  has_voice_note boolean not null default false,
  voice_note_uri text not null default '',
  created_at     bigint not null,
  updated_at     bigint not null,
  _synced_at     timestamptz not null default now(),
  _deleted       boolean not null default false
);

create index if not exists idx_diary_entries_folder_id on public.diary_entries(folder_id);

create trigger trg_diary_entries_synced_at
  before insert or update on public.diary_entries
  for each row execute function update_synced_at();

alter table public.diary_entries enable row level security;
create policy "users can access own diary_entries"
  on public.diary_entries for all
  using (auth.uid() = user_id);


-- ============================================================
-- diary_attachments
-- ============================================================
create table if not exists public.diary_attachments (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  entry_id    uuid not null,
  local_uri   text not null default '',
  remote_url  text not null default '',
  mime_type   text not null default 'image/jpeg',
  sort_order  integer not null default 0,
  created_at  bigint not null,
  _synced_at  timestamptz not null default now(),
  _deleted    boolean not null default false
);

create index if not exists idx_diary_attachments_entry_id on public.diary_attachments(entry_id);

create trigger trg_diary_attachments_synced_at
  before insert or update on public.diary_attachments
  for each row execute function update_synced_at();

alter table public.diary_attachments enable row level security;
create policy "users can access own diary_attachments"
  on public.diary_attachments for all
  using (auth.uid() = user_id);


-- ============================================================
-- avatar_config
-- ============================================================
create table if not exists public.avatar_config (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  skin_tone       text not null default 'tone_2',
  hair_id         text not null default 'hair_01',
  top_id          text not null default 'top_01',
  bottom_id       text not null default 'bottom_01',
  shoes_id        text not null default 'shoes_01',
  glasses_id      text not null default '',
  accessory_id    text not null default '',
  unlocked_parts  text not null default '[]',
  updated_at      bigint not null,
  _synced_at      timestamptz not null default now(),
  _deleted        boolean not null default false
);

create trigger trg_avatar_config_synced_at
  before insert or update on public.avatar_config
  for each row execute function update_synced_at();

alter table public.avatar_config enable row level security;
create policy "users can access own avatar_config"
  on public.avatar_config for all
  using (auth.uid() = user_id);


-- ============================================================
-- shop_items
-- ============================================================
create table if not exists public.shop_items (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  name         text not null,
  description  text not null default '',
  icon         text not null default '',
  coin_cost    integer not null default 0,
  is_archived  boolean not null default false,
  created_at   bigint not null,
  updated_at   bigint not null,
  _synced_at   timestamptz not null default now(),
  _deleted     boolean not null default false
);

create trigger trg_shop_items_synced_at
  before insert or update on public.shop_items
  for each row execute function update_synced_at();

alter table public.shop_items enable row level security;
create policy "users can access own shop_items"
  on public.shop_items for all
  using (auth.uid() = user_id);


-- ============================================================
-- shop_purchases
-- ============================================================
create table if not exists public.shop_purchases (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  shop_item_id  uuid not null,
  coins_spent   integer not null default 0,
  purchased_at  bigint not null,
  created_at    bigint not null,
  _synced_at    timestamptz not null default now(),
  _deleted      boolean not null default false
);

create trigger trg_shop_purchases_synced_at
  before insert or update on public.shop_purchases
  for each row execute function update_synced_at();

alter table public.shop_purchases enable row level security;
create policy "users can access own shop_purchases"
  on public.shop_purchases for all
  using (auth.uid() = user_id);


-- ============================================================
-- Supabase Storage bucket for diary image attachments
-- ============================================================
-- Run this via Supabase Dashboard or CLI, not via SQL migration,
-- as storage bucket creation uses the Storage API.
--
-- supabase storage create diary-attachments --public=false
--
-- RLS for storage objects:
--   Allow authenticated users to insert/select/delete in folder: {user_id}/*
-- ============================================================
