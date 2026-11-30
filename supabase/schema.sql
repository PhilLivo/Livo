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

-- =====================================================================
-- Update 3: Familie (identisch mit supabase/update-3-familie.sql)
-- =====================================================================

-- ---------- Mitglieder geteilter Projekte ----------
create table if not exists public.project_members (
  owner_id    uuid not null references auth.users (id) on delete cascade,
  project_id  text not null,
  member_id   uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (owner_id, project_id, member_id)
);

-- ---------- Einladungscodes ----------
create table if not exists public.invites (
  code        text primary key,
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id  text not null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '7 days',
  used_by     uuid references auth.users (id) on delete set null,
  used_at     timestamptz
);

-- ---------- Zuständige Person je Aufgabe ----------
alter table public.tasks add column if not exists assignee uuid;

-- ---------- Hilfsfunktion: Ist die angemeldete Person Mitglied dieses Projekts? ----------
create or replace function public.is_project_member(p_owner uuid, p_project text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.project_members
    where owner_id = p_owner and project_id = p_project and member_id = auth.uid()
  );
$$;
revoke all on function public.is_project_member(uuid, text) from public, anon;
grant execute on function public.is_project_member(uuid, text) to authenticated;

-- ---------- Zugriffsregeln: eigene UND mit mir geteilte Projekte ----------
alter table public.project_members enable row level security;
alter table public.invites enable row level security;

drop policy if exists "Eigene Projekte" on public.projects;
drop policy if exists "Eigene und geteilte Projekte" on public.projects;
create policy "Eigene und geteilte Projekte" on public.projects
  for all to authenticated
  using (user_id = auth.uid() or public.is_project_member(user_id, id))
  with check (user_id = auth.uid() or public.is_project_member(user_id, id));

drop policy if exists "Eigene Aufgaben" on public.tasks;
drop policy if exists "Eigene und geteilte Aufgaben" on public.tasks;
create policy "Eigene und geteilte Aufgaben" on public.tasks
  for all to authenticated
  using (user_id = auth.uid() or public.is_project_member(user_id, project_id))
  with check (user_id = auth.uid() or public.is_project_member(user_id, project_id));

drop policy if exists "Eigene Ausgaben" on public.expenses;
drop policy if exists "Eigene und geteilte Ausgaben" on public.expenses;
create policy "Eigene und geteilte Ausgaben" on public.expenses
  for all to authenticated
  using (user_id = auth.uid() or public.is_project_member(user_id, project_id))
  with check (user_id = auth.uid() or public.is_project_member(user_id, project_id));

-- Profile: eigenes Profil bearbeiten, Namen von Familienmitgliedern sehen
drop policy if exists "Eigenes Profil" on public.profiles;
drop policy if exists "Eigenes Profil bearbeiten" on public.profiles;
drop policy if exists "Profile der Familie sehen" on public.profiles;
create policy "Eigenes Profil bearbeiten" on public.profiles
  for all to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "Profile der Familie sehen" on public.profiles
  for select to authenticated
  using (exists (
    select 1 from public.project_members m
    where (m.owner_id = profiles.id and m.member_id = auth.uid())
       or (m.member_id = profiles.id and m.owner_id = auth.uid())
       or (m.member_id = profiles.id and public.is_project_member(m.owner_id, m.project_id))
  ));

-- Mitgliedschaften: sehen und beenden (Besitzer entfernt, Mitglied verlässt)
drop policy if exists "Mitgliedschaften sehen" on public.project_members;
create policy "Mitgliedschaften sehen" on public.project_members
  for select to authenticated
  using (owner_id = auth.uid() or member_id = auth.uid() or public.is_project_member(owner_id, project_id));
drop policy if exists "Mitgliedschaft beenden" on public.project_members;
create policy "Mitgliedschaft beenden" on public.project_members
  for delete to authenticated using (owner_id = auth.uid() or member_id = auth.uid());

-- Einladungen: nur die eigenen
drop policy if exists "Eigene Einladungen" on public.invites;
create policy "Eigene Einladungen" on public.invites
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

grant select, delete on public.project_members to authenticated;
grant select, insert, delete on public.invites to authenticated;

-- ---------- Einladung annehmen ----------
create or replace function public.accept_invite(p_code text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  inv public.invites;
  t text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into inv from public.invites where code = upper(trim(p_code)) for update;
  if not found then raise exception 'invite_not_found'; end if;
  if inv.used_at is not null then raise exception 'invite_used'; end if;
  if inv.expires_at < now() then raise exception 'invite_expired'; end if;
  if inv.owner_id = auth.uid() then raise exception 'invite_own'; end if;
  select title into t from public.projects where user_id = inv.owner_id and id = inv.project_id and deleted_at is null;
  if t is null then raise exception 'project_gone'; end if;
  insert into public.project_members (owner_id, project_id, member_id)
    values (inv.owner_id, inv.project_id, auth.uid()) on conflict do nothing;
  update public.invites set used_by = auth.uid(), used_at = now() where code = inv.code;
  return json_build_object('owner_id', inv.owner_id, 'project_id', inv.project_id, 'title', t);
end;
$$;
revoke all on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;

notify pgrst, 'reload schema';

-- =====================================================================
-- Update 4: Kontakte (identisch mit supabase/update-4-kontakte.sql)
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
