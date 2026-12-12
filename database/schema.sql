begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 18),
  avatar_url text,
  selected_car text not null default 'tek-racer',
  paint_color text not null default '#a7ff43' check (paint_color ~* '^#[0-9a-f]{6}$'),
  wheel_style text not null default 'slick' check (wheel_style in ('slick', 'bronze', 'neon', 'redline')),
  engine_level smallint not null default 0 check (engine_level between 0 and 3),
  handling_setting smallint not null default 50 check (handling_setting between 0 and 100),
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  points integer not null default 0 check (points >= 0),
  rank text not null default 'Rookie',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists paint_color text not null default '#a7ff43'
  check (paint_color ~* '^#[0-9a-f]{6}$');
alter table public.profiles add column if not exists wheel_style text not null default 'slick'
  check (wheel_style in ('slick', 'bronze', 'neon', 'redline'));
alter table public.profiles add column if not exists engine_level smallint not null default 0
  check (engine_level between 0 and 3);
alter table public.profiles add column if not exists handling_setting smallint not null default 50
  check (handling_setting between 0 and 100);

create table if not exists public.race_sessions (
  id uuid primary key,
  track_id text not null,
  laps smallint not null check (laps between 1 and 20),
  created_at timestamptz not null default now()
);

create table if not exists public.race_results (
  id bigint generated always as identity primary key,
  race_id uuid not null references public.race_sessions (id) on delete cascade,
  player_id uuid not null references public.profiles (id) on delete cascade,
  finish_position smallint not null check (finish_position between 1 and 8),
  race_time_ms integer check (race_time_ms is null or race_time_ms >= 0),
  laps_completed smallint not null check (laps_completed between 0 and 20),
  score integer not null check (score between 0 and 1000),
  created_at timestamptz not null default now(),
  unique (race_id, player_id)
);

create table if not exists public.car_catalog (
  id text primary key,
  display_name text not null,
  specs jsonb not null default '{}'::jsonb,
  unlocked_by_default boolean not null default false
);

create table if not exists public.track_catalog (
  id text primary key,
  display_name text not null,
  environment text not null,
  unlocked_by_default boolean not null default false
);

insert into public.car_catalog (id, display_name, specs, unlocked_by_default) values
  ('tek-racer', 'TEKU RACER', '{"speed":82,"acceleration":82,"handling":82,"braking":82}'::jsonb, true),
  ('nitro-xr', 'NITRO XR', '{"speed":94,"acceleration":84,"handling":68,"braking":72}'::jsonb, true),
  ('vortex-s', 'VORTEX S', '{"speed":77,"acceleration":78,"handling":95,"braking":88}'::jsonb, true),
  ('atlas-r', 'ATLAS R', '{"speed":86,"acceleration":74,"handling":80,"braking":92}'::jsonb, true),
  ('mirage-x', 'MIRAGE X', '{"speed":85,"acceleration":92,"handling":77,"braking":72}'::jsonb, true),
  ('stormhawk', 'STORMHAWK', '{"speed":91,"acceleration":78,"handling":75,"braking":82}'::jsonb, true),
  ('eclipse-r', 'ECLIPSE R', '{"speed":74,"acceleration":76,"handling":91,"braking":91}'::jsonb, true),
  ('kestrel-gt', 'KESTREL GT', '{"speed":78,"acceleration":86,"handling":92,"braking":75}'::jsonb, true),
  ('dune-wolf', 'DUNE WOLF', '{"speed":80,"acceleration":90,"handling":72,"braking":88}'::jsonb, true),
  ('nova-gt', 'NOVA GT', '{"speed":87,"acceleration":84,"handling":84,"braking":83}'::jsonb, true)
on conflict (id) do update set
  display_name = excluded.display_name,
  specs = excluded.specs;

insert into public.track_catalog (id, display_name, environment, unlocked_by_default)
values
  ('teku-grand-circuit', 'TEKU GRAND CIRCUIT', 'circuit', true),
  ('neon-city-loop', 'NEON CITY LOOP', 'city', true),
  ('red-dune-run', 'RED DUNE RUN', 'desert', true),
  ('highland-pass', 'HIGHLAND PASS', 'mountain', true)
on conflict (id) do update set
  display_name = excluded.display_name,
  environment = excluded.environment,
  unlocked_by_default = excluded.unlocked_by_default;

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  status text not null default 'open' check (status in ('open', 'in_progress', 'completed', 'cancelled')),
  track_id text not null references public.track_catalog (id),
  weather text not null default 'clear' check (weather in ('clear', 'rain', 'sunset', 'night')),
  max_players smallint not null default 8 check (max_players between 2 and 128),
  starts_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.tournaments add column if not exists winner_id uuid references public.profiles (id) on delete set null;
alter table public.tournaments add column if not exists weather text not null default 'clear';
alter table public.tournaments
  drop constraint if exists tournaments_weather_check;
alter table public.tournaments
  add constraint tournaments_weather_check
  check (weather in ('clear', 'rain', 'sunset', 'night'));

create table if not exists public.tournament_entries (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  player_id uuid not null references public.profiles (id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  joined_at timestamptz not null default now(),
  primary key (tournament_id, player_id)
);

create table if not exists public.tournament_rounds (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  round_number smallint not null check (round_number between 1 and 7),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  primary key (tournament_id, round_number)
);

create table if not exists public.tournament_matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null,
  round_number smallint not null,
  match_number smallint not null check (match_number > 0),
  player_one_id uuid references public.profiles (id) on delete set null,
  player_two_id uuid references public.profiles (id) on delete set null,
  winner_id uuid references public.profiles (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'racing', 'completed')),
  unique (tournament_id, round_number, match_number),
  foreign key (tournament_id, round_number)
    references public.tournament_rounds (tournament_id, round_number) on delete cascade,
  check (player_one_id is null or player_two_id is null or player_one_id <> player_two_id),
  check (winner_id is null or winner_id = player_one_id or winner_id = player_two_id)
);

alter table public.tournament_matches
  drop constraint if exists tournament_matches_status_check;
alter table public.tournament_matches
  add constraint tournament_matches_status_check
  check (status in ('pending', 'racing', 'completed'));

create table if not exists public.achievements (
  id text primary key,
  display_name text not null,
  description text not null
);

create table if not exists public.player_achievements (
  player_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id text not null references public.achievements (id),
  awarded_at timestamptz not null default now(),
  primary key (player_id, achievement_id)
);

create table if not exists public.player_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_player_id uuid references public.profiles (id) on delete set null,
  category text not null check (category in ('fair_play', 'chat', 'technical', 'other')),
  details text not null check (char_length(details) between 10 and 2000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('admin', 'moderator')),
  created_at timestamptz not null default now()
);

create index if not exists race_results_player_created_idx
  on public.race_results (player_id, created_at desc);
create index if not exists race_results_leaderboard_idx
  on public.race_results (finish_position, score desc);
create index if not exists tournament_entries_player_idx
  on public.tournament_entries (player_id, joined_at desc);
create index if not exists tournaments_status_start_idx
  on public.tournaments (status, starts_at);
create index if not exists tournament_matches_tournament_round_idx
  on public.tournament_matches (tournament_id, round_number, match_number);

alter table public.profiles enable row level security;
alter table public.race_sessions enable row level security;
alter table public.race_results enable row level security;
alter table public.car_catalog enable row level security;
alter table public.track_catalog enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_entries enable row level security;
alter table public.tournament_rounds enable row level security;
alter table public.tournament_matches enable row level security;
alter table public.achievements enable row level security;
alter table public.player_achievements enable row level security;
alter table public.player_reports enable row level security;
alter table public.admin_users enable row level security;

revoke all on public.profiles, public.race_sessions, public.race_results from anon, authenticated;
revoke all on public.car_catalog, public.track_catalog, public.tournaments, public.achievements from anon, authenticated;
revoke all on public.tournament_entries, public.player_achievements, public.player_reports, public.admin_users from anon, authenticated;
revoke all on public.tournament_rounds, public.tournament_matches from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant update (
  display_name, avatar_url, selected_car, paint_color, wheel_style, engine_level, handling_setting
) on public.profiles to authenticated;
grant select on public.race_sessions, public.race_results to anon, authenticated;
grant select on public.car_catalog, public.track_catalog, public.tournaments, public.achievements to anon, authenticated;
grant select on public.tournament_entries to authenticated;
grant insert (tournament_id, player_id) on public.tournament_entries to authenticated;
grant select on public.tournament_rounds, public.tournament_matches to anon, authenticated;
grant select on public.player_achievements to authenticated;
grant select on public.player_reports to authenticated;
grant insert (reporter_id, reported_player_id, category, details) on public.player_reports to authenticated;

drop policy if exists profiles_public_read on public.profiles;
create policy profiles_public_read on public.profiles
  for select to anon, authenticated using (true);

drop policy if exists profiles_owner_update on public.profiles;
create policy profiles_owner_update on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists race_results_public_read on public.race_results;
create policy race_results_public_read on public.race_results
  for select to anon, authenticated using (true);

drop policy if exists race_sessions_public_read on public.race_sessions;
create policy race_sessions_public_read on public.race_sessions
  for select to anon, authenticated using (true);

drop policy if exists car_catalog_public_read on public.car_catalog;
create policy car_catalog_public_read on public.car_catalog
  for select to anon, authenticated using (true);

drop policy if exists track_catalog_public_read on public.track_catalog;
create policy track_catalog_public_read on public.track_catalog
  for select to anon, authenticated using (true);

drop policy if exists tournaments_public_read on public.tournaments;
create policy tournaments_public_read on public.tournaments
  for select to anon, authenticated using (true);

drop policy if exists tournament_entries_public_read on public.tournament_entries;
create policy tournament_entries_public_read on public.tournament_entries
  for select to authenticated using (true);

drop policy if exists tournament_entries_owner_join on public.tournament_entries;
create policy tournament_entries_owner_join on public.tournament_entries
  for insert to authenticated
  with check (
    player_id = (select auth.uid())
    and exists (
      select 1 from public.tournaments t
      where t.id = tournament_id and t.status = 'open'
    )
  );

drop policy if exists tournament_rounds_public_read on public.tournament_rounds;
create policy tournament_rounds_public_read on public.tournament_rounds
  for select to anon, authenticated using (true);

drop policy if exists tournament_matches_public_read on public.tournament_matches;
create policy tournament_matches_public_read on public.tournament_matches
  for select to anon, authenticated using (true);

create or replace function public.enforce_tournament_capacity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  tournament_status text;
  player_limit smallint;
  entry_count integer;
  tournament_start timestamptz;
begin
  select status, max_players, starts_at into tournament_status, player_limit, tournament_start
  from public.tournaments
  where id = new.tournament_id
  for update;

  if tournament_status <> 'open' then
    raise exception 'This tournament is not accepting entries.';
  end if;
  if tournament_start is not null and tournament_start <= now() then
    raise exception 'Tournament entry has closed.';
  end if;

  select count(*) into entry_count
  from public.tournament_entries
  where tournament_id = new.tournament_id;

  if entry_count >= player_limit then
    raise exception 'This tournament is full.';
  end if;
  return new;
end;
$$;

drop trigger if exists before_tournament_entry_insert on public.tournament_entries;
create trigger before_tournament_entry_insert
  before insert on public.tournament_entries
  for each row execute function public.enforce_tournament_capacity();

revoke all on function public.enforce_tournament_capacity() from public, anon, authenticated;

create or replace function public.start_tournament(_tournament_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  tournament_status text;
  tournament_start timestamptz;
  entrants uuid[];
  entrant_count integer;
  bracket_size integer := 2;
  round_count integer := 1;
  round_index integer;
  match_count integer;
  match_index integer;
  player_one uuid;
  player_two uuid;
  left_status text;
  right_status text;
  left_winner uuid;
  right_winner uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Only the trusted server can start tournaments.';
  end if;

  select status, starts_at into tournament_status, tournament_start
  from public.tournaments
  where id = _tournament_id
  for update;
  if not found then
    raise exception 'Tournament not found.';
  end if;
  if tournament_status <> 'open' then
    raise exception 'Only open tournaments can be started.';
  end if;
  if tournament_start is not null and tournament_start > now() then
    raise exception 'Tournament start time has not arrived.';
  end if;

  select array_agg(player_id order by joined_at, player_id)
  into entrants
  from public.tournament_entries
  where tournament_id = _tournament_id;
  entrant_count := coalesce(cardinality(entrants), 0);
  if entrant_count < 2 then
    raise exception 'At least two entrants are required to start a tournament.';
  end if;

  while bracket_size < entrant_count loop
    bracket_size := bracket_size * 2;
    round_count := round_count + 1;
  end loop;

  match_count := bracket_size / 2;
  for round_index in 1..round_count loop
    insert into public.tournament_rounds (tournament_id, round_number, status)
    values (_tournament_id, round_index, case when round_index = 1 then 'in_progress' else 'pending' end);

    for match_index in 1..match_count loop
      insert into public.tournament_matches (tournament_id, round_number, match_number)
      values (_tournament_id, round_index, match_index);
    end loop;
    match_count := match_count / 2;
  end loop;

  match_count := bracket_size / 2;
  for match_index in 1..match_count loop
    player_one := entrants[(match_index - 1) * 2 + 1];
    player_two := null;
    if match_index * 2 <= entrant_count then
      player_two := entrants[match_index * 2];
    end if;
    update public.tournament_matches
    set player_one_id = player_one,
        player_two_id = player_two,
        winner_id = case when player_one is null then player_two when player_two is null then player_one else null end,
        status = case when player_one is null or player_two is null then 'completed' else 'pending' end
    where tournament_id = _tournament_id and round_number = 1 and match_number = match_index;
  end loop;

  match_count := bracket_size / 2;
  for round_index in 2..round_count loop
    match_count := match_count / 2;
    for match_index in 1..match_count loop
      select status, winner_id into left_status, left_winner
      from public.tournament_matches
      where tournament_id = _tournament_id and round_number = round_index - 1 and match_number = (match_index * 2) - 1;
      select status, winner_id into right_status, right_winner
      from public.tournament_matches
      where tournament_id = _tournament_id and round_number = round_index - 1 and match_number = match_index * 2;

      if left_status = 'completed' and right_status = 'completed' then
        update public.tournament_matches
        set player_one_id = left_winner,
            player_two_id = right_winner,
            winner_id = case when left_winner is null then right_winner when right_winner is null then left_winner else null end,
            status = case when left_winner is null or right_winner is null then 'completed' else 'pending' end
        where tournament_id = _tournament_id and round_number = round_index and match_number = match_index;
      end if;
    end loop;

    update public.tournament_rounds r
    set status = case
      when not exists (
        select 1 from public.tournament_matches m
        where m.tournament_id = _tournament_id and m.round_number = round_index and m.status <> 'completed'
      ) then 'completed'
      when exists (
        select 1 from public.tournament_matches m
        where m.tournament_id = _tournament_id and m.round_number = round_index
          and m.status = 'pending' and m.player_one_id is not null and m.player_two_id is not null
      ) then 'in_progress'
      else 'pending'
    end
    where r.tournament_id = _tournament_id and r.round_number = round_index;
  end loop;

  update public.tournaments set status = 'in_progress' where id = _tournament_id;
end;
$$;

create or replace function public.record_tournament_match_winner(_tournament_id uuid, _match_id uuid, _winner_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_tournament_id uuid;
  tournament_status text;
  match_round integer;
  match_status text;
  player_one uuid;
  player_two uuid;
  tournament_round_count integer;
  next_round integer;
  match_count integer;
  match_index integer;
  left_status text;
  right_status text;
  left_winner uuid;
  right_winner uuid;
  champion_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Only the trusted server can record tournament winners.';
  end if;

  select tournament_id into target_tournament_id
  from public.tournament_matches
  where id = _match_id;
  if not found then
    raise exception 'Tournament match not found.';
  end if;
  if target_tournament_id is distinct from _tournament_id then
    raise exception 'This match does not belong to the requested tournament.';
  end if;

  select status into tournament_status
  from public.tournaments
  where id = target_tournament_id
  for update;
  if tournament_status <> 'in_progress' then
    raise exception 'This tournament is not in progress.';
  end if;

  select round_number, status, player_one_id, player_two_id
  into match_round, match_status, player_one, player_two
  from public.tournament_matches
  where id = _match_id and tournament_id = target_tournament_id
  for update;
  if not found then
    raise exception 'Tournament match not found.';
  end if;
  if match_status not in ('pending', 'racing') or player_one is null or player_two is null then
    raise exception 'This match is not ready to record a winner.';
  end if;
  if _winner_id is null or (_winner_id is distinct from player_one and _winner_id is distinct from player_two) then
    raise exception 'The winner must be one of the players in this match.';
  end if;

  update public.tournament_matches
  set winner_id = _winner_id, status = 'completed'
  where id = _match_id;
  update public.tournament_entries
  set points = points + 50
  where tournament_id = target_tournament_id and player_id = _winner_id;
  update public.tournament_rounds
  set status = 'completed'
  where tournament_id = target_tournament_id and round_number = match_round
    and not exists (
      select 1 from public.tournament_matches m
      where m.tournament_id = target_tournament_id and m.round_number = match_round and m.status <> 'completed'
    );

  select count(*) into tournament_round_count
  from public.tournament_rounds
  where tournament_id = target_tournament_id;

  for next_round in (match_round + 1)..tournament_round_count loop
    select count(*) into match_count
    from public.tournament_matches
    where tournament_id = target_tournament_id and round_number = next_round;

    for match_index in 1..match_count loop
      select status, winner_id into left_status, left_winner
      from public.tournament_matches
      where tournament_id = target_tournament_id and round_number = next_round - 1 and match_number = (match_index * 2) - 1;
      select status, winner_id into right_status, right_winner
      from public.tournament_matches
      where tournament_id = target_tournament_id and round_number = next_round - 1 and match_number = match_index * 2;

      if left_status = 'completed' and right_status = 'completed' then
        update public.tournament_matches
        set player_one_id = left_winner,
            player_two_id = right_winner,
            winner_id = case when left_winner is null then right_winner when right_winner is null then left_winner else null end,
            status = case when left_winner is null or right_winner is null then 'completed' else 'pending' end
        where tournament_id = target_tournament_id and round_number = next_round and match_number = match_index;
      end if;
    end loop;

    update public.tournament_rounds r
    set status = case
      when not exists (
        select 1 from public.tournament_matches m
        where m.tournament_id = target_tournament_id and m.round_number = next_round and m.status <> 'completed'
      ) then 'completed'
      when exists (
        select 1 from public.tournament_matches m
        where m.tournament_id = target_tournament_id and m.round_number = next_round
          and m.status = 'pending' and m.player_one_id is not null and m.player_two_id is not null
      ) then 'in_progress'
      else 'pending'
    end
    where r.tournament_id = target_tournament_id and r.round_number = next_round;

    exit when exists (
      select 1 from public.tournament_matches m
      where m.tournament_id = target_tournament_id and m.round_number = next_round and m.status <> 'completed'
    );
  end loop;

  if not exists (
    select 1 from public.tournament_matches m
    where m.tournament_id = target_tournament_id and m.round_number = tournament_round_count and m.status <> 'completed'
  ) then
    select winner_id into champion_id
    from public.tournament_matches
    where tournament_id = target_tournament_id and round_number = tournament_round_count and match_number = 1;
    if champion_id is null then
      raise exception 'The final match completed without a tournament winner.';
    end if;

    update public.tournaments
    set status = 'completed', winner_id = champion_id
    where id = target_tournament_id;
    update public.tournament_entries
    set points = points + 250
    where tournament_id = target_tournament_id and player_id = champion_id;
    update public.profiles
    set points = points + 500,
        rank = case
          when points + 500 >= 10000 then 'Legend'
          when points + 500 >= 5000 then 'Champion'
          when points + 500 >= 2000 then 'Pro'
          else 'Rookie'
        end,
        updated_at = now()
    where id = champion_id;
    insert into public.achievements (id, display_name, description)
    values ('championship-champion', 'Championship Champion', 'Won a TEKU single-elimination tournament.')
    on conflict (id) do nothing;
    insert into public.player_achievements (player_id, achievement_id)
    values (champion_id, 'championship-champion')
    on conflict (player_id, achievement_id) do nothing;
  end if;
end;
$$;

revoke all on function public.start_tournament(uuid) from public, anon, authenticated;
revoke all on function public.record_tournament_match_winner(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.start_tournament(uuid) to service_role;
grant execute on function public.record_tournament_match_winner(uuid, uuid, uuid) to service_role;

create or replace function public.claim_tournament_match(_tournament_id uuid, _match_id uuid, _player_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  tournament_status text;
  match_status text;
  player_one uuid;
  player_two uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Only the trusted race server can claim tournament matches.';
  end if;

  select status into tournament_status
  from public.tournaments
  where id = _tournament_id
  for update;
  if tournament_status <> 'in_progress' then
    raise exception 'This tournament is not in progress.';
  end if;

  select status, player_one_id, player_two_id
  into match_status, player_one, player_two
  from public.tournament_matches
  where id = _match_id and tournament_id = _tournament_id
  for update;
  if not found or player_one is null or player_two is null then
    raise exception 'This tournament match is not ready to race.';
  end if;
  if _player_id is distinct from player_one and _player_id is distinct from player_two then
    raise exception 'This player is not assigned to the tournament match.';
  end if;
  if match_status = 'pending' then
    update public.tournament_matches
    set status = 'racing'
    where id = _match_id and tournament_id = _tournament_id;
  elsif match_status <> 'racing' then
    raise exception 'This tournament match is already complete.';
  end if;
end;
$$;

revoke all on function public.claim_tournament_match(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_tournament_match(uuid, uuid, uuid) to service_role;

create or replace function public.reset_abandoned_tournament_matches()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  reset_count integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Only the trusted race server can reset abandoned matches.';
  end if;

  update public.tournament_matches m
  set status = 'pending'
  from public.tournaments t
  where m.tournament_id = t.id
    and t.status = 'in_progress'
    and m.status = 'racing';
  get diagnostics reset_count = row_count;
  return reset_count;
end;
$$;

revoke all on function public.reset_abandoned_tournament_matches() from public, anon, authenticated;
grant execute on function public.reset_abandoned_tournament_matches() to service_role;

drop policy if exists achievements_public_read on public.achievements;
create policy achievements_public_read on public.achievements
  for select to anon, authenticated using (true);

drop policy if exists player_achievements_owner_read on public.player_achievements;
create policy player_achievements_owner_read on public.player_achievements
  for select to authenticated using (player_id = (select auth.uid()));

drop policy if exists player_reports_owner_read on public.player_reports;
create policy player_reports_owner_read on public.player_reports
  for select to authenticated using (reporter_id = (select auth.uid()));

drop policy if exists player_reports_owner_insert on public.player_reports;
create policy player_reports_owner_insert on public.player_reports
  for insert to authenticated with check (reporter_id = (select auth.uid()));

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  safe_display_name text;
begin
  safe_display_name := left(
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Driver'
    ),
    18
  );

  insert into public.profiles (id, display_name)
  values (new.id, safe_display_name);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

insert into public.profiles (id, display_name)
select
  id,
  left(coalesce(nullif(btrim(raw_user_meta_data ->> 'display_name'), ''), nullif(split_part(coalesce(email, ''), '@', 1), ''), 'Driver'), 18)
from auth.users
on conflict (id) do nothing;

drop function if exists public.record_verified_tournament_race(uuid, text, jsonb, uuid, uuid);
drop function if exists public.record_verified_race(uuid, text, jsonb);

create or replace function public.record_verified_race(
  _race_id uuid,
  _track_id text,
  _laps smallint,
  _results jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  race_entry record;
  expected_score integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Only the trusted race server can record results.';
  end if;
  if not exists (select 1 from public.track_catalog where id = _track_id) then
    raise exception 'Unknown race track.';
  end if;
  if _laps not between 1 and 20 then
    raise exception 'Invalid race lap count.';
  end if;
  if jsonb_typeof(_results) is distinct from 'array' then
    raise exception 'Invalid verified race data.';
  end if;
  if jsonb_array_length(_results) not between 1 and 8 then
    raise exception 'Invalid verified race data.';
  end if;

  insert into public.race_sessions (id, track_id, laps)
  values (_race_id, _track_id, _laps);

  for race_entry in
    select * from jsonb_to_recordset(_results) as result(
      "playerId" uuid,
      position integer,
      "raceTimeMs" integer,
      score integer,
      "lapsCompleted" integer
    )
  loop
    if race_entry."playerId" is null
      or race_entry.position not between 1 and 8
      or race_entry."raceTimeMs" < 0
      or race_entry."lapsCompleted" not between 0 and _laps
    then
      raise exception 'Invalid verified race entry.';
    end if;

    expected_score := case
      when race_entry."lapsCompleted" < _laps then 0
      else greatest(100, 1000 - ((race_entry.position - 1) * 100))
    end;
    if race_entry.score <> expected_score then
      raise exception 'Invalid server-computed score.';
    end if;

    insert into public.race_results (
      race_id, player_id, finish_position, race_time_ms, laps_completed, score
    ) values (
      _race_id,
      race_entry."playerId",
      race_entry.position,
      race_entry."raceTimeMs",
      race_entry."lapsCompleted",
      expected_score
    );

    update public.profiles
    set points = points + expected_score,
        wins = wins + case when race_entry.position = 1 and race_entry."lapsCompleted" = _laps then 1 else 0 end,
        losses = losses + case when race_entry.position <> 1 or race_entry."lapsCompleted" < _laps then 1 else 0 end,
        rank = case
          when points + expected_score >= 10000 then 'Legend'
          when points + expected_score >= 5000 then 'Champion'
          when points + expected_score >= 2000 then 'Pro'
          else 'Rookie'
        end,
        updated_at = now()
    where id = race_entry."playerId";
  end loop;
end;
$$;

revoke all on function public.record_verified_race(uuid, text, smallint, jsonb) from public, anon, authenticated;
grant execute on function public.record_verified_race(uuid, text, smallint, jsonb) to service_role;

create or replace function public.record_verified_tournament_race(
  _race_id uuid,
  _track_id text,
  _laps smallint,
  _results jsonb,
  _tournament_id uuid,
  _match_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  tournament_status text;
  match_status text;
  player_one uuid;
  player_two uuid;
  result_count integer;
  distinct_player_count integer;
  winner_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Only the trusted race server can record tournament race results.';
  end if;
  if jsonb_typeof(_results) is distinct from 'array' then
    raise exception 'A tournament race must contain exactly two player results.';
  end if;
  if jsonb_array_length(_results) <> 2 then
    raise exception 'A tournament race must contain exactly two player results.';
  end if;

  select status into tournament_status
  from public.tournaments
  where id = _tournament_id
  for update;
  if tournament_status <> 'in_progress' then
    raise exception 'This tournament is not in progress.';
  end if;

  select status, player_one_id, player_two_id
  into match_status, player_one, player_two
  from public.tournament_matches
  where id = _match_id and tournament_id = _tournament_id
  for update;
  if not found or match_status <> 'racing' or player_one is null or player_two is null then
    raise exception 'This tournament match is not currently racing.';
  end if;

  select count(*), count(distinct result."playerId")
  into result_count, distinct_player_count
  from jsonb_to_recordset(_results) as result("playerId" uuid);
  if result_count <> 2 or distinct_player_count <> 2
    or exists (
      select 1
      from jsonb_to_recordset(_results) as result("playerId" uuid)
      where result."playerId" is distinct from player_one
        and result."playerId" is distinct from player_two
    )
    or not exists (
      select 1 from jsonb_to_recordset(_results) as result("playerId" uuid)
      where result."playerId" = player_one
    )
    or not exists (
      select 1 from jsonb_to_recordset(_results) as result("playerId" uuid)
      where result."playerId" = player_two
    )
  then
    raise exception 'Tournament results must belong to both assigned players.';
  end if;

  select result."playerId" into winner_id
  from jsonb_to_recordset(_results) as result("playerId" uuid, position integer)
  where result.position = 1;
  if winner_id is null then
    raise exception 'The tournament race has no verified winner.';
  end if;

  perform public.record_verified_race(_race_id, _track_id, _laps, _results);
  perform public.record_tournament_match_winner(_tournament_id, _match_id, winner_id);
end;
$$;

revoke all on function public.record_verified_tournament_race(uuid, text, smallint, jsonb, uuid, uuid) from public, anon, authenticated;
grant execute on function public.record_verified_tournament_race(uuid, text, smallint, jsonb, uuid, uuid) to service_role;

create or replace view public.global_leaderboard
with (security_invoker = true)
as
select
  id as player_id,
  display_name,
  avatar_url,
  wins,
  losses,
  points,
  rank,
  dense_rank() over (order by points desc, wins desc, display_name asc) as leaderboard_position
from public.profiles;

grant select on public.global_leaderboard to anon, authenticated;

commit;
