-- =====================================================================
-- Livoja Update 7: Livoja Plus bezahlen (Stripe)
-- Voraussetzung: Update 5 und 6. In Supabase: SQL Editor → New query → alles einfügen → Run.
-- Kann gefahrlos mehrmals ausgeführt werden.
-- Am Ende zeigt Supabase einen langen Wert an: diesen in Netlify als
-- LIVO_BILLING_SECRET eintragen. Er steht NICHT in dieser Datei (die Datei ist öffentlich).
-- =====================================================================

alter table public.subscriptions add column if not exists stripe_customer text;
alter table public.subscriptions add column if not exists stripe_subscription text;

-- Geheimer Wert, mit dem nur der Livoja-Server Zahlungen eintragen darf
create table if not exists public.billing_secret (
  id          integer primary key default 1 check (id = 1),
  secret      text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at  timestamptz not null default now()
);
alter table public.billing_secret enable row level security;   -- keine Regeln: für die App unsichtbar
revoke all on public.billing_secret from anon, authenticated;
insert into public.billing_secret (id) values (1) on conflict (id) do nothing;

-- Vom Livoja-Server (Stripe-Webhook) aufgerufen: Abo eintragen oder beenden
create or replace function public.billing_apply(p_secret text, p_user uuid, p_tier text, p_until timestamptz, p_customer text, p_subscription text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_secret is null or not exists (select 1 from public.billing_secret where id = 1 and secret = p_secret) then raise exception 'forbidden'; end if;
  if p_tier not in ('free', 'plus', 'familie') then raise exception 'bad_tier'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'unknown_user'; end if;
  if p_tier = 'free' then
    -- Nur ein über Stripe gebuchtes Abo beenden (Codes und Admins bleiben)
    update public.subscriptions set tier = 'free', until = null, source = null, updated_at = now()
      where user_id = p_user and source = 'stripe' and stripe_subscription = p_subscription;
    update public.subscriptions set stripe_customer = coalesce(stripe_customer, p_customer) where user_id = p_user;
    return;
  end if;
  insert into public.subscriptions (user_id, tier, until, source, stripe_customer, stripe_subscription)
  values (p_user, p_tier, p_until, 'stripe', p_customer, p_subscription)
  on conflict (user_id) do update set tier = excluded.tier, until = excluded.until, source = 'stripe',
    stripe_customer = excluded.stripe_customer, stripe_subscription = excluded.stripe_subscription, updated_at = now();
end $$;

-- Für die App: eigene Stripe-Kundennummer (für „Abo verwalten“)
create or replace function public.my_billing()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('customer', s.stripe_customer, 'stripe', s.source = 'stripe' and s.tier <> 'free' and (s.until is null or s.until > now()))
  from public.subscriptions s where s.user_id = auth.uid()
$$;

-- „Zurück zu Livoja Free“ beendet kein bezahltes Abo (das geht nur über „Abo verwalten“)
create or replace function public.reset_plan()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  update public.subscriptions set tier = 'free', until = null, source = null, updated_at = now()
    where user_id = auth.uid() and source is distinct from 'stripe';
end $$;

revoke all on function public.billing_apply(text, uuid, text, timestamptz, text, text), public.my_billing(), public.reset_plan() from public;
grant execute on function public.billing_apply(text, uuid, text, timestamptz, text, text) to anon, authenticated;
grant execute on function public.my_billing(), public.reset_plan() to authenticated;

-- Diesen Wert in Netlify als LIVO_BILLING_SECRET eintragen:
select secret as "LIVO_BILLING_SECRET" from public.billing_secret;
