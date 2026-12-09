-- =====================================================================
-- Livoja – Update 4: Eigene Kontakte (Vermieter, Hebamme, Umzugsfirma …)
-- Supabase → SQL Editor → New query → einfügen → Run.
-- Kann gefahrlos mehrmals ausgeführt werden.
-- =====================================================================

create table if not exists public.contacts (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  data        jsonb not null,
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  primary key (user_id, id)
);

alter table public.contacts enable row level security;

drop policy if exists "Eigene Kontakte" on public.contacts;
create policy "Eigene Kontakte" on public.contacts
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.contacts to authenticated;

notify pgrst, 'reload schema';
