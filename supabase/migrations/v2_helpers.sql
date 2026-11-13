-- ============================================================
-- LifeQuest — Supabase helper functions (Migration v2)
-- ============================================================

-- now_ms()
-- Returns the current server epoch in milliseconds (bigint).
-- Used as the sync cursor timestamp during WatermelonDB pull
-- to avoid client clock-skew causing missed or duplicate rows.
--
-- Called from the JS client as:
--   supabase.rpc('now_ms')
-- ============================================================

create or replace function public.now_ms()
returns bigint
language sql
stable
security definer
as $$
  select floor(extract(epoch from now()) * 1000)::bigint;
$$;

-- Grant execution to authenticated users only
grant execute on function public.now_ms() to authenticated;
