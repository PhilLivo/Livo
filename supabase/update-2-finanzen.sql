-- =====================================================================
-- Fristo – Update 2: Finanzen (Budget, Ausgaben, Zuschüsse)
-- Supabase → SQL Editor → New query → einfügen → Run.
-- Kann gefahrlos mehrmals ausgeführt werden.
-- =====================================================================

-- Budget und Zuschuss-Status je Lebensprojekt
alter table public.projects add column if not exists budget_cents bigint;
alter table public.projects add column if not exists benefits jsonb;

-- Ausgaben
create table if not exists public.expenses (
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id            text not null,
  project_id    text not null default '',
  title         text not null,
  amount_cents  bigint not null default 0,
  category      text not null default 'sonstiges',
  status        text not null default 'geplant',     -- geplant | bezahlt
  date          date,
  note          text,
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  primary key (user_id, id)
);

alter table public.expenses enable row level security;

drop policy if exists "Eigene Ausgaben" on public.expenses;
create policy "Eigene Ausgaben" on public.expenses
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.expenses to authenticated;

-- Supabase-Schnittstelle über die neuen Spalten informieren
notify pgrst, 'reload schema';
