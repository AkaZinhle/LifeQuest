// supabase/functions/now_ms/index.ts
//
// A tiny Postgres RPC function that returns the server's current
// epoch time in milliseconds. Used as the sync cursor timestamp
// during pull to avoid client clock-skew issues.
//
// Deploy with:
//   supabase functions deploy now_ms
//
// Or add as a Postgres function via the Supabase SQL editor:
//
//   CREATE OR REPLACE FUNCTION public.now_ms()
//   RETURNS bigint
//   LANGUAGE sql
//   STABLE
//   AS $$
//     SELECT FLOOR(EXTRACT(epoch FROM now()) * 1000)::bigint;
//   $$;
//
// The Edge Function below wraps it for cases where RPC calls
// from the JS client are preferred over raw SQL.

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req: Request) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const { data, error } = await supabase.rpc('now_ms');

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status:  500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify(data), {
    status:  200,
    headers: { 'Content-Type': 'application/json' },
  });
});
