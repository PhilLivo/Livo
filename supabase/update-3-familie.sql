-- =====================================================================
-- Fristo – Update 3: Familie (Projekte teilen, Aufgaben zuweisen)
-- Supabase → SQL Editor → New query → einfügen → Run.
-- Kann gefahrlos mehrmals ausgeführt werden.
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
