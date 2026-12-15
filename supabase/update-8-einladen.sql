-- =====================================================================
-- Livoja Update 8: Freunde einladen – beide bekommen 1 Monat Livoja Plus
-- In Supabase: SQL Editor → New query → alles einfügen → Run.
-- Kann gefahrlos mehrmals ausgeführt werden.
-- =====================================================================

-- ---------- Eigener Einladungs-Code pro Konto ----------
create table if not exists public.invite_codes (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  code       text not null unique,
  created_at timestamptz not null default now()
);
alter table public.invite_codes enable row level security;   -- nur über die Funktionen unten

-- ---------- Wer wurde von wem eingeladen (jede Person nur einmal) ----------
create table if not exists public.invites (
  invitee    uuid primary key references auth.users (id) on delete cascade,
  inviter    uuid not null references auth.users (id) on delete cascade,
  rewarded   boolean not null default false,  -- hat die einladende Person ihren Monat bekommen?
  at         timestamptz not null default now()
);
create index if not exists invites_inviter on public.invites (inviter);
alter table public.invites enable row level security;

-- Schenkt einem Konto Tage Livoja Plus. Bezahlte Abos (Stripe) und unbegrenzte bleiben unverändert.
create or replace function public.gift_plus_days(uid uuid, p_days integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare s public.subscriptions;
begin
  select * into s from public.subscriptions where user_id = uid for update;
  if found and s.source = 'stripe' and s.tier <> 'free' and (s.until is null or s.until > now()) then return false; end if;
  if found and s.tier <> 'free' and s.until is null then return false; end if;
  if found and s.tier <> 'free' and s.until > now() then
    update public.subscriptions set until = s.until + make_interval(days => p_days), updated_at = now() where user_id = uid;
  else
    insert into public.subscriptions (user_id, tier, until, source)
    values (uid, 'plus', now() + make_interval(days => p_days), 'einladung')
    on conflict (user_id) do update set tier = 'plus', until = excluded.until, source = 'einladung', updated_at = now();
  end if;
  return true;
end $$;
revoke all on function public.gift_plus_days(uuid, integer) from public, anon, authenticated;

-- Eigenen Code holen (wird beim ersten Mal angelegt) + wie viele schon mitmachen
create or replace function public.my_invite()
returns json language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   -- ohne 0/O und 1/I
  i integer;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select code into v_code from public.invite_codes where user_id = auth.uid();
  while v_code is null loop
    v_code := '';
    for i in 1..6 loop v_code := v_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); end loop;
    begin
      insert into public.invite_codes (user_id, code) values (auth.uid(), v_code);
    exception when unique_violation then v_code := null;
    end;
  end loop;
  return json_build_object('code', v_code, 'count', (select count(*) from public.invites where inviter = auth.uid()));
end $$;

-- Einladung einlösen: nur neue Konten (höchstens 14 Tage alt), nur einmal, nicht sich selbst.
-- Die einladende Person bekommt höchstens 12 Monate geschenkt.
create or replace function public.redeem_invite(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
  v_inviter uuid;
  v_created timestamptz;
  v_rewards integer;
  v_lohn boolean := false;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select user_id into v_inviter from public.invite_codes where code = v_code;
  if v_inviter is null then raise exception 'invite_invalid'; end if;
  if v_inviter = auth.uid() then raise exception 'invite_self'; end if;
  if exists (select 1 from public.invites where invitee = auth.uid()) then raise exception 'invite_used'; end if;
  select created_at into v_created from auth.users where id = auth.uid();
  if v_created < now() - interval '14 days' then raise exception 'invite_too_old'; end if;

  select count(*) into v_rewards from public.invites where inviter = v_inviter and rewarded;
  if v_rewards < 12 then v_lohn := public.gift_plus_days(v_inviter, 30); end if;
  insert into public.invites (invitee, inviter, rewarded) values (auth.uid(), v_inviter, v_lohn);
  perform public.gift_plus_days(auth.uid(), 30);
  return json_build_object('ok', true);
end $$;

revoke all on function public.my_invite(), public.redeem_invite(text) from public, anon;
grant execute on function public.my_invite(), public.redeem_invite(text) to authenticated;
