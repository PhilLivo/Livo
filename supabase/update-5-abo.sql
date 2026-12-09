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
