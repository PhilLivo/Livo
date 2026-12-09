-- =====================================================================
-- Fristo – Datenbank für Konten und Online-Speicher (Supabase)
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
  delete from auth.users where id = auth.uid();   -- löscht über "on delete cascade" auch alle Fristo-Daten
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

-- =====================================================================
-- (aus update-5-abo.sql)
-- =====================================================================
-- Fristo Update 5: Abo und Einstellungen im Konto, KI-Grenzen auf dem Server
-- In Supabase: SQL Editor → New query → alles einfügen → Run.
-- Kann gefahrlos mehrmals ausgeführt werden.
-- Freischalt-Codes stehen NICHT hier (die Datei ist öffentlich), sondern
-- werden einzeln im SQL Editor angelegt.
-- =====================================================================

-- ---------- Abo pro Konto ----------
create table if not exists public.subscriptions (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  tier        text not null default 'free' check (tier in ('free', 'plus', 'familie')),
  until       timestamptz,            -- leer = unbegrenzt
  source      text,                   -- 'code', 'test' (später: 'apple', 'google')
  trial_used  boolean not null default false,
  updated_at  timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
grant select on public.subscriptions to authenticated;
drop policy if exists "Eigenes Abo lesen" on public.subscriptions;
create policy "Eigenes Abo lesen" on public.subscriptions
  for select to authenticated using (user_id = auth.uid());
-- Ändern nur über die Funktionen unten (kein insert/update für die App)

-- ---------- Freischalt-Codes (für Testpersonen) ----------
create table if not exists public.redeem_codes (
  code        text primary key,
  tier        text not null check (tier in ('plus', 'familie')),
  days        integer,                -- leer = unbegrenzt
  max_uses    integer,                -- leer = beliebig oft
  uses        integer not null default 0,
  active      boolean not null default true,
  note        text,
  created_at  timestamptz not null default now()
);
alter table public.redeem_codes enable row level security;   -- keine Regeln: für die App unsichtbar

create table if not exists public.code_redemptions (
  code     text not null references public.redeem_codes (code) on delete cascade,
  user_id  uuid not null references auth.users (id) on delete cascade,
  at       timestamptz not null default now(),
  primary key (code, user_id)
);
alter table public.code_redemptions enable row level security;

-- ---------- Einstellungen pro Konto (Farbe, Hintergrund, Antworten …) ----------
create table if not exists public.user_settings (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);
alter table public.user_settings enable row level security;
grant select, insert, update on public.user_settings to authenticated;
drop policy if exists "Eigene Einstellungen" on public.user_settings;
create policy "Eigene Einstellungen" on public.user_settings
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- KI-Nutzung pro Monat und Art ----------
create table if not exists public.ai_usage_month (
  user_id  uuid not null references auth.users (id) on delete cascade,
  month    text not null,              -- z. B. '2026-12'
  kind     text not null,              -- chat, document, plan, costs, places
  count    integer not null default 0,
  primary key (user_id, month, kind)
);
alter table public.ai_usage_month enable row level security;

-- ---------- Funktionen ----------
create or replace function public.current_tier(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((
    select case when tier <> 'free' and (until is null or until > now()) then tier else 'free' end
    from public.subscriptions where user_id = uid
  ), 'free')
$$;
revoke all on function public.current_tier(uuid) from public, anon, authenticated;

create or replace function public.redeem_code(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare
  c public.redeem_codes;
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
  v_until timestamptz;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into c from public.redeem_codes where code = v_code and active for update;
  if not found then raise exception 'code_invalid'; end if;
  if not exists (select 1 from public.code_redemptions where code = v_code and user_id = auth.uid()) then
    if c.max_uses is not null and c.uses >= c.max_uses then raise exception 'code_used_up'; end if;
    insert into public.code_redemptions (code, user_id) values (v_code, auth.uid());
    update public.redeem_codes set uses = uses + 1 where code = v_code;
  end if;
  v_until := case when c.days is null then null else now() + make_interval(days => c.days) end;
  insert into public.subscriptions (user_id, tier, until, source)
  values (auth.uid(), c.tier, v_until, 'code')
  on conflict (user_id) do update set tier = excluded.tier, until = excluded.until, source = 'code', updated_at = now();
  return json_build_object('tier', c.tier, 'until', v_until);
end $$;

create or replace function public.start_trial()
returns json language plpgsql security definer set search_path = public as $$
declare v_until timestamptz := now() + interval '7 days';
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.subscriptions where user_id = auth.uid() and trial_used) then raise exception 'trial_used'; end if;
  if public.current_tier(auth.uid()) <> 'free' then raise exception 'already_plus'; end if;
  insert into public.subscriptions (user_id, tier, until, source, trial_used)
  values (auth.uid(), 'plus', v_until, 'test', true)
  on conflict (user_id) do update set tier = 'plus', until = v_until, source = 'test', trial_used = true, updated_at = now();
  return json_build_object('tier', 'plus', 'until', v_until);
end $$;

create or replace function public.reset_plan()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  update public.subscriptions set tier = 'free', until = null, source = null, updated_at = now() where user_id = auth.uid();
end $$;

-- Prüft und zählt eine KI-Anfrage. Grenzen: 40 pro Tag für alle;
-- Free: 5 Fragen und 1 Brief im Monat, KI-Plan, Kosten und Ämtersuche nur mit Plus.
create or replace function public.ai_use(p_kind text)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  t text;
  d integer;
  m integer;
  lim integer;
  mon text := to_char(now() at time zone 'Europe/Berlin', 'YYYY-MM');
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  insert into public.ai_usage (user_id, day, count)
  values (uid, (now() at time zone 'Europe/Berlin')::date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count into d;
  t := public.current_tier(uid);
  if d > 40 then return json_build_object('allowed', false, 'reason', 'daily', 'tier', t); end if;
  if t = 'free' then
    lim := case p_kind when 'chat' then 5 when 'document' then 1 else 0 end;
    if lim = 0 then return json_build_object('allowed', false, 'reason', 'plus', 'tier', t); end if;
    insert into public.ai_usage_month (user_id, month, kind, count) values (uid, mon, p_kind, 1)
    on conflict (user_id, month, kind) do update set count = public.ai_usage_month.count + 1
    returning count into m;
    if m > lim then return json_build_object('allowed', false, 'reason', 'limit', 'tier', t); end if;
  end if;
  return json_build_object('allowed', true, 'tier', t);
end $$;

revoke all on function public.redeem_code(text), public.start_trial(), public.reset_plan(), public.ai_use(text) from public, anon;
grant execute on function public.redeem_code(text), public.start_trial(), public.reset_plan(), public.ai_use(text) to authenticated;

-- =====================================================================
-- (aus update-6-admin.sql)
-- =====================================================================
-- Fristo Update 6: Admin-Rolle (Statistik und Codes in der App verwalten)
-- Voraussetzung: Update 5. In Supabase: SQL Editor → New query → einfügen → Run.
-- Kann gefahrlos mehrmals ausgeführt werden.
-- Wer Admin ist, wird NICHT hier festgelegt (die Datei ist öffentlich),
-- sondern einzeln im SQL Editor (siehe README).
-- =====================================================================

create table if not exists public.admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.admins enable row level security;   -- keine Regeln: für die App unsichtbar

create or replace function public.is_admin(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = uid)
$$;
revoke all on function public.is_admin(uuid) from public, anon, authenticated;

-- Admins haben immer Fristo Familie
create or replace function public.current_tier(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when public.is_admin(uid) then 'familie' else coalesce((
    select case when tier <> 'free' and (until is null or until > now()) then tier else 'free' end
    from public.subscriptions where user_id = uid
  ), 'free') end
$$;
revoke all on function public.current_tier(uuid) from public, anon, authenticated;

-- Eigenes Abo inkl. Admin-Kennzeichen (für die App)
create or replace function public.my_plan()
returns json language plpgsql stable security definer set search_path = public as $$
declare s public.subscriptions;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into s from public.subscriptions where user_id = auth.uid();
  return json_build_object(
    'tier', public.current_tier(auth.uid()),
    'until', case when public.is_admin(auth.uid()) then null else s.until end,
    'source', case when public.is_admin(auth.uid()) then 'admin' else s.source end,
    'trial_used', coalesce(s.trial_used, false),
    'admin', public.is_admin(auth.uid())
  );
end $$;

-- KI-Grenzen: Admins 200 pro Tag und keine Monatsgrenzen
create or replace function public.ai_use(p_kind text)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  t text;
  d integer;
  m integer;
  lim integer;
  mon text := to_char(now() at time zone 'Europe/Berlin', 'YYYY-MM');
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  insert into public.ai_usage (user_id, day, count)
  values (uid, (now() at time zone 'Europe/Berlin')::date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count into d;
  t := public.current_tier(uid);
  if d > (case when public.is_admin(uid) then 200 else 40 end) then
    return json_build_object('allowed', false, 'reason', 'daily', 'tier', t);
  end if;
  if t = 'free' then
    lim := case p_kind when 'chat' then 5 when 'document' then 1 else 0 end;
    if lim = 0 then return json_build_object('allowed', false, 'reason', 'plus', 'tier', t); end if;
    insert into public.ai_usage_month (user_id, month, kind, count) values (uid, mon, p_kind, 1)
    on conflict (user_id, month, kind) do update set count = public.ai_usage_month.count + 1
    returning count into m;
    if m > lim then return json_build_object('allowed', false, 'reason', 'limit', 'tier', t); end if;
  end if;
  return json_build_object('allowed', true, 'tier', t);
end $$;

-- ---------- Nur für Admins: Statistik (nur Zahlen, keine persönlichen Daten) ----------
create or replace function public.admin_stats()
returns json language plpgsql stable security definer set search_path = public as $$
declare today date := (now() at time zone 'Europe/Berlin')::date;
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return json_build_object(
    'users', (select count(*) from auth.users),
    'users_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'users_30d', (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'active_7d', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'projects', (select count(*) from public.projects where deleted_at is null),
    'projects_by_type', (select coalesce(json_object_agg(type, n), '{}'::json) from (
      select type, count(*) n from public.projects where deleted_at is null group by type order by n desc) x),
    'tasks', (select count(*) from public.tasks where deleted_at is null),
    'tasks_done', (select count(*) from public.tasks where deleted_at is null and status = 'erledigt'),
    'documents', (select count(*) from public.documents where deleted_at is null),
    'ai_today', (select coalesce(sum(count), 0) from public.ai_usage where day = today),
    'ai_month', (select coalesce(sum(count), 0) from public.ai_usage where day >= date_trunc('month', today)::date),
    'plans', (select json_build_object(
      'plus', count(*) filter (where public.current_tier(user_id) = 'plus'),
      'familie', count(*) filter (where public.current_tier(user_id) = 'familie')) from public.subscriptions),
    'shared_projects', (select count(distinct project_id) from public.project_members)
  );
end $$;

-- ---------- Nur für Admins: Codes verwalten ----------
create or replace function public.admin_codes()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return (select coalesce(json_agg(json_build_object(
    'code', code, 'tier', tier, 'days', days, 'max_uses', max_uses, 'uses', uses, 'active', active, 'note', note, 'created_at', created_at
  ) order by created_at desc), '[]'::json) from public.redeem_codes);
end $$;

create or replace function public.admin_create_code(p_code text, p_tier text, p_days integer, p_max_uses integer, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if length(v) < 6 then raise exception 'code_too_short'; end if;
  if p_tier not in ('plus', 'familie') then raise exception 'bad_tier'; end if;
  insert into public.redeem_codes (code, tier, days, max_uses, note) values (v, p_tier, p_days, p_max_uses, nullif(trim(p_note), ''));
exception when unique_violation then raise exception 'code_exists';
end $$;

create or replace function public.admin_set_code_active(p_code text, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  update public.redeem_codes set active = p_active where code = p_code;
end $$;

revoke all on function public.my_plan(), public.ai_use(text), public.admin_stats(), public.admin_codes(),
  public.admin_create_code(text, text, integer, integer, text), public.admin_set_code_active(text, boolean) from public, anon;
grant execute on function public.my_plan(), public.ai_use(text), public.admin_stats(), public.admin_codes(),
  public.admin_create_code(text, text, integer, integer, text), public.admin_set_code_active(text, boolean) to authenticated;
