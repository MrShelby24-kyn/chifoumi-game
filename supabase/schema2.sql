-- À exécuter UNE fois, après schema.sql.
create table profiles (id uuid primary key references auth.users on delete cascade, pseudo text unique not null,
  country text not null default 'CI', rating int not null default 1000, wins int not null default 0, losses int not null default 0,
  draws int not null default 0, streak int not null default 0, best_streak int not null default 0, hands int[] not null default '{0,0,0}');
alter table profiles enable row level security;
create policy "lecture publique" on profiles for select using (true);

create function new_profile() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into profiles(id, pseudo) values (new.id, 'Joueur-' || substr(new.id::text, 1, 8)) on conflict do nothing; return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_profile();
insert into profiles(id, pseudo) select id, 'Joueur-' || substr(id::text, 1, 8) from auth.users on conflict do nothing;

create function set_profile(p text, c text) returns void language sql security definer set search_path = public as
$$ update profiles set pseudo = trim(p), country = upper(c) where id = auth.uid() and length(trim(p)) between 3 and 16 and c ~* '^[a-z]{2}$' $$;

create table duels (id uuid primary key default gen_random_uuid(), p1 uuid not null references profiles, p2 uuid references profiles,
  s1 int not null default 0, s2 int not null default 0, round int not null default 1, winner uuid, delta int,
  seen1 timestamptz default now(), seen2 timestamptz, created timestamptz default now());
create table duel_moves (duel uuid references duels on delete cascade, round int, seat int, move int check (move between 0 and 2), primary key (duel, round, seat));
alter table duels enable row level security;
alter table duel_moves enable row level security;

create function finish_duel(d uuid, w uuid) returns void language plpgsql security definer set search_path = public as $$
declare m duels; l uuid; k int;
begin
  select * into m from duels where id = d for update;
  if m.winner is not null then return; end if;
  l := case when w = m.p1 then m.p2 else m.p1 end;
  select greatest(1, round(32 * (1 - 1 / (1 + power(10, (b.rating - a.rating) / 400.0))))) into k from profiles a, profiles b where a.id = w and b.id = l;
  update profiles set rating = rating + k, wins = wins + 1, streak = streak + 1, best_streak = greatest(best_streak, streak + 1) where id = w;
  update profiles set rating = greatest(0, rating - k), losses = losses + 1, streak = 0 where id = l;
  update duels set winner = w, delta = k where id = d;
end $$;
revoke execute on function finish_duel(uuid, uuid) from public, anon, authenticated;

create function find_match() returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); d uuid;
begin
  if me is null then raise exception 'connexion requise'; end if;
  select id into d from duels where winner is null and ((p1 = me and seen2 > now() - interval '30 seconds') or (p2 = me and seen1 > now() - interval '30 seconds')) limit 1;
  if d is not null then return d; end if;
  delete from duels where p1 = me and p2 is null;
  -- Au plus 3 matchs classés par jour contre la même personne.
  select id into d from duels q where p2 is null and p1 <> me and seen1 > now() - interval '8 seconds'
    and (select count(*) from duels h where h.created > now() - interval '1 day' and ((h.p1 = me and h.p2 = q.p1) or (h.p2 = me and h.p1 = q.p1))) < 3
    limit 1 for update skip locked;
  if d is null then insert into duels(p1) values (me) returning id into d;
  else update duels set p2 = me, seen2 = now() where id = d; end if;
  return d;
end $$;

create function duel_play(d uuid, m int) returns void language plpgsql security definer set search_path = public as $$
declare g duels; s int; a int; b int;
begin
  select * into g from duels where id = d for update;
  s := case when g.p1 = auth.uid() then 1 when g.p2 = auth.uid() then 2 end;
  if s is null or g.p2 is null or g.winner is not null then raise exception 'coup refusé'; end if;
  insert into duel_moves values (d, g.round, s, m) on conflict do nothing;
  select move into a from duel_moves where duel = d and round = g.round and seat = 1;
  select move into b from duel_moves where duel = d and round = g.round and seat = 2;
  if a is null or b is null then return; end if;
  update profiles set hands[a + 1] = hands[a + 1] + 1, draws = draws + (a = b)::int where id = g.p1;
  update profiles set hands[b + 1] = hands[b + 1] + 1, draws = draws + (a = b)::int where id = g.p2;
  update duels set round = round + 1, s1 = s1 + ((a - b + 3) % 3 = 1)::int, s2 = s2 + ((a - b + 3) % 3 = 2)::int where id = d returning * into g;
  if g.s1 = 3 then perform finish_duel(d, g.p1); elsif g.s2 = 3 then perform finish_duel(d, g.p2); end if;
end $$;

create function duel_state(d uuid) returns json language plpgsql security definer set search_path = public as $$
declare g duels; s int; o profiles;
begin
  select * into g from duels where id = d;
  s := case when g.p1 = auth.uid() then 1 when g.p2 = auth.uid() then 2 end;
  if s is null then raise exception 'duel interdit'; end if;
  update duels set seen1 = case when s = 1 then now() else seen1 end, seen2 = case when s = 2 then now() else seen2 end where id = d;
  if g.p2 is not null and g.winner is null and (case when s = 1 then g.seen2 else g.seen1 end) < now() - interval '30 seconds' then
    perform finish_duel(d, auth.uid()); select * into g from duels where id = d;
  end if;
  select * into o from profiles where id = case when s = 1 then g.p2 else g.p1 end;
  return json_build_object('opponent', o.pseudo, 'rating', o.rating,
    'me', case when s = 1 then g.s1 else g.s2 end, 'them', case when s = 1 then g.s2 else g.s1 end,
    'mine', (select move from duel_moves where duel = d and round = g.round and seat = s),
    'last', (select json_agg(move order by (seat <> s)) from duel_moves where duel = d and round = g.round - 1),
    'won', g.winner = auth.uid(), 'delta', g.delta);
end $$;

grant select on table public.profiles to anon, authenticated;
