-- =====================================================================
-- Livo – Datenbank für Konten und Online-Speicher (Supabase)
--
-- So wird es eingerichtet: Supabase → SQL Editor → „New query“ →
-- diesen kompletten Text einfügen → „Run“. Das Skript kann gefahrlos
-- mehrmals ausgeführt werden.
--
-- Sicherheit: Row Level Security sorgt dafür, dass jede Person nur ihre
-- eigenen Daten lesen und ändern kann.
-- =====================================================================

-- ---------- Profil ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '',
  city        text,
  photo       text,                          -- kleines Profilfoto als data:-URL
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- Lebensprojekte ----------
create table if not exists public.projects (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  title       text not null,
  type        text not null,
  date        date,
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,                   -- gelöscht (bleibt kurz stehen, damit alle Geräte es erfahren)
  primary key (user_id, id)
);

-- ---------- Aufgaben ----------
create table if not exists public.tasks (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  project_id  text not null default '',
  title       text not null,
  note        text,
  due         date,
  status      text not null default 'offen',
  kind        text not null default 'termin',
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  primary key (user_id, id)
);

-- ---------- Erklärte Dokumente ----------
create table if not exists public.documents (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  primary key (user_id, id)
);

-- ---------- KI-Nutzung pro Tag (Schutz vor zu hohen Kosten) ----------
create table if not exists public.ai_usage (
  user_id  uuid not null references auth.users (id) on delete cascade,
  day      date not null,
  count    integer not null default 0,
  primary key (user_id, day)
);

-- ---------- Zugriffsrechte für die App (angemeldete Personen) ----------
-- Neuere Supabase-Projekte vergeben diese Rechte nicht mehr automatisch.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.projects, public.tasks, public.documents to authenticated;

-- ---------- Zugriffsschutz ----------
alter table public.profiles  enable row level security;
alter table public.projects  enable row level security;
alter table public.tasks     enable row level security;
alter table public.documents enable row level security;
alter table public.ai_usage  enable row level security;   -- keine Regeln: nur über die Funktion unten

drop policy if exists "Eigenes Profil" on public.profiles;
create policy "Eigenes Profil" on public.profiles
  for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "Eigene Projekte" on public.projects;
create policy "Eigene Projekte" on public.projects
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "Eigene Aufgaben" on public.tasks;
create policy "Eigene Aufgaben" on public.tasks
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "Eigene Dokumente" on public.documents;
create policy "Eigene Dokumente" on public.documents
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- KI-Zähler: erhöht die heutige Nutzung und gibt den neuen Stand zurück ----------
create or replace function public.bump_ai_usage()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c integer;
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet';
  end if;
  insert into public.ai_usage (user_id, day, count)
  values (auth.uid(), (now() at time zone 'Europe/Berlin')::date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count into c;
  return c;
end;
$$;

revoke all on function public.bump_ai_usage() from public, anon;
grant execute on function public.bump_ai_usage() to authenticated;

-- ---------- Konto löschen (inkl. aller Daten) ----------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet';
  end if;
  delete from auth.users where id = auth.uid();   -- löscht über "on delete cascade" auch alle Livo-Daten
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- =====================================================================
-- Update 2: Finanzen (identisch mit supabase/update-2-finanzen.sql)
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
