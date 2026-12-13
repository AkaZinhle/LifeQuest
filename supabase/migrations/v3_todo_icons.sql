alter table public.todos
  add column if not exists icon text not null default 'cool:target';
