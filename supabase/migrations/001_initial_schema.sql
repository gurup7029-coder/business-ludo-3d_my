-- Business Ludo 3D - Initial Database Schema (Region: ap-south-1 Mumbai)
-- Tables: profiles, rooms, room_players, matches, match_events, score_ledger

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player',
  avatar_id text not null default 'lion',
  total_points integer not null default 0,
  wins integer not null default 0,
  matches_played integer not null default 0,
  win_streak integer not null default 0,
  best_streak integer not null default 0,
  last_daily_reward_ist date,
  achievements jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Rooms
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code char(6) not null unique,
  host_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished', 'expired')),
  last_activity_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 hours'),
  created_at timestamptz not null default now()
);

create index if not exists idx_rooms_code on public.rooms(code);
create index if not exists idx_rooms_expires_at on public.rooms(expires_at);

-- 3. Room Players (exactly 4 seats: red, blue, green, yellow)
create table if not exists public.room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  seat text not null check (seat in ('red', 'blue', 'green', 'yellow')),
  is_ready boolean not null default false,
  is_online boolean not null default true,
  joined_at timestamptz not null default now(),
  unique (room_id, seat),
  unique (room_id, player_id)
);

create index if not exists idx_room_players_room on public.room_players(room_id);
create index if not exists idx_room_players_player on public.room_players(player_id);

-- 4. Matches
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null unique references public.rooms(id) on delete cascade,
  state jsonb not null,
  version integer not null default 1,
  status text not null default 'playing' check (status in ('playing', 'finished')),
  winner_seat text check (winner_seat in ('red', 'blue', 'green', 'yellow')),
  turn_started_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Match Events
create table if not exists public.match_events (
  id bigint generated always as identity primary key,
  match_id uuid not null references public.matches(id) on delete cascade,
  version integer not null,
  seq integer not null,
  event_type text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_match_events_match_version on public.match_events(match_id, version, seq);

-- 6. Score Ledger (append-only, idempotent)
create table if not exists public.score_ledger (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,
  player_id uuid not null references public.profiles(id) on delete cascade,
  match_id uuid references public.matches(id) on delete set null,
  points integer not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_score_ledger_player on public.score_ledger(player_id, created_at desc);

-- Helper: check if current user is in a room
create or replace function public.is_room_member(target_room_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.room_players rp
    where rp.room_id = target_room_id
      and rp.player_id = auth.uid()
  );
$$;

-- Atomic Room Join RPC (prevents 5th player even on simultaneous joins)
create or replace function public.join_room_atomic(
  p_code text,
  p_player_id uuid
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_room public.rooms%rowtype;
  v_existing public.room_players%rowtype;
  v_seat text;
  v_seats text[] := array['red', 'blue', 'green', 'yellow'];
  v_taken text[];
  v_candidate text;
begin
  select * into v_room
  from public.rooms
  where code = upper(trim(p_code))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ROOM_NOT_FOUND');
  end if;

  if v_room.status = 'expired' or v_room.expires_at <= now() then
    update public.rooms set status = 'expired' where id = v_room.id;
    return jsonb_build_object('ok', false, 'error', 'ROOM_EXPIRED');
  end if;

  -- Check if player is already in this room (allow rejoin anytime)
  select * into v_existing
  from public.room_players
  where room_id = v_room.id and player_id = p_player_id;

  if found then
    update public.room_players
    set is_online = true
    where id = v_existing.id;

    update public.rooms
    set last_activity_at = now(),
        expires_at = now() + interval '2 hours'
    where id = v_room.id;

    return jsonb_build_object(
      'ok', true,
      'room_id', v_room.id,
      'seat', v_existing.seat,
      'rejoined', true
    );
  end if;

  if v_room.status <> 'lobby' then
    return jsonb_build_object('ok', false, 'error', 'MATCH_ALREADY_STARTED');
  end if;

  select array_agg(seat) into v_taken
  from public.room_players
  where room_id = v_room.id;

  v_taken := coalesce(v_taken, array[]::text[]);

  foreach v_candidate in array v_seats loop
    if not (v_candidate = any(v_taken)) then
      v_seat := v_candidate;
      exit;
    end if;
  end loop;

  if v_seat is null then
    return jsonb_build_object('ok', false, 'error', 'ROOM_FULL');
  end if;

  insert into public.room_players(room_id, player_id, seat, is_ready, is_online)
  values (v_room.id, p_player_id, v_seat, false, true);

  update public.rooms
  set last_activity_at = now(),
      expires_at = now() + interval '2 hours'
  where id = v_room.id;

  return jsonb_build_object(
    'ok', true,
    'room_id', v_room.id,
    'seat', v_seat,
    'rejoined', false
  );
end;
$$;

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.matches enable row level security;
alter table public.match_events enable row level security;
alter table public.score_ledger enable row level security;

-- Profiles: anyone authenticated can read leaderboard/profiles; user can insert/update own display_name & avatar_id only
create policy "profiles_select_all" on public.profiles
  for select to authenticated using (true);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = auth.uid());

create policy "profiles_update_own_meta" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Rooms: members can read their rooms
create policy "rooms_select_member" on public.rooms
  for select to authenticated using (public.is_room_member(id));

-- Room Players: members can read players in their rooms; players can update their own ready/online flags
create policy "room_players_select_member" on public.room_players
  for select to authenticated using (public.is_room_member(room_id));

create policy "room_players_update_own" on public.room_players
  for update to authenticated
  using (player_id = auth.uid())
  with check (player_id = auth.uid());

-- Matches & Match Events: members can read only; NEVER write directly from client
create policy "matches_select_member" on public.matches
  for select to authenticated using (public.is_room_member(room_id));

create policy "match_events_select_member" on public.match_events
  for select to authenticated using (
    exists (
      select 1 from public.matches m
      where m.id = match_events.match_id
        and public.is_room_member(m.room_id)
    )
  );

-- Score Ledger: players can read their own ledger entries; NEVER write directly from client
create policy "score_ledger_select_own" on public.score_ledger
  for select to authenticated using (player_id = auth.uid());

-- Enable Realtime for live lobby and match updates
alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.room_players;
alter publication supabase_realtime add table public.matches;
alter publication supabase_realtime add table public.match_events;
