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
