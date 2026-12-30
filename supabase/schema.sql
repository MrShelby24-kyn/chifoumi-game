create table rooms (code text primary key, p1 uuid not null, p2 uuid, seen1 timestamptz default now(), seen2 timestamptz);
create table moves (code text references rooms on delete cascade, round int, seat int, move int check (move between 0 and 2), primary key (code, round, seat));
-- Aucune règle d’accès : les tables ne sont lisibles que par les fonctions ci-dessous.
alter table rooms enable row level security;
alter table moves enable row level security;

create function seat_of(c text, t uuid) returns int language sql security definer set search_path = public as
$$ select case when p1 = t then 1 when p2 = t then 2 end from rooms where code = c $$;

create function join_room(c text, t uuid) returns int language plpgsql security definer set search_path = public as $$
begin
  insert into rooms(code, p1) values (c, t) on conflict do nothing;
  update rooms set p2 = t where code = c and p1 <> t and p2 is null;
  return seat_of(c, t);
end $$;

create function play(c text, t uuid, m int) returns void language plpgsql security definer set search_path = public as $$
declare s int := seat_of(c, t); r int;
begin
  if s is null then raise exception 'salon interdit'; end if;
  perform 1 from rooms where code = c and p2 is not null for update;
  if not found then raise exception 'adversaire absent'; end if;
  select coalesce(max(round), 1) into r from moves where code = c;
  if (select count(*) from moves where code = c and round = r) = 2 then r := r + 1; end if;
  insert into moves values (c, r, s, m) on conflict do nothing;
end $$;

create function room_state(c text, t uuid) returns json language plpgsql security definer set search_path = public as $$
declare s int := seat_of(c, t); r int; mine int; theirs int; here boolean; w int; l int;
begin
  if s is null then raise exception 'salon interdit'; end if;
  update rooms set seen1 = case when s = 1 then now() else seen1 end, seen2 = case when s = 2 then now() else seen2 end where code = c;
  select coalesce((case when s = 1 then seen2 else seen1 end) > now() - interval '8 seconds', false) into here from rooms where code = c;
  select coalesce(max(round), 1) into r from moves where code = c;
  select move into mine from moves where code = c and round = r and seat = s;
  select move into theirs from moves where code = c and round = r and seat <> s;
  select count(*) filter (where (a.move - b.move + 3) % 3 = 1), count(*) filter (where (a.move - b.move + 3) % 3 = 2)
    into w, l from moves a join moves b on b.code = a.code and b.round = a.round and b.seat <> s where a.code = c and a.seat = s;
  return json_build_object('round', r, 'mine', mine, 'ready', theirs is not null,
    'theirs', case when mine is not null then theirs end, 'here', here, 'wins', w, 'losses', l);
end $$;
