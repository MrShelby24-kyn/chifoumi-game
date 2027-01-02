-- Tournois entre amis. À exécuter UNE fois, après reparer_bots.sql.
create table tours (id uuid primary key default gen_random_uuid(), code text unique not null, size int not null check (size in (4, 8, 16)), started boolean not null default false);
create table tour_players (tour uuid references tours on delete cascade, player uuid references profiles, primary key (tour, player));
alter table tours enable row level security;
alter table tour_players enable row level security;
alter table duels add column tour uuid references tours on delete cascade, add column tround int, add column tpos int;
alter table duels add constraint un_match unique (tour, tround, tpos);

-- Un match de tournoi ne change ni les points ni les statistiques.
create or replace function finish_duel(d uuid, w uuid) returns void language plpgsql security definer set search_path = public as $$
declare m duels; l uuid; k int;
begin
  select * into m from duels where id = d for update;
  if m.winner is not null then return; end if;
  if m.tour is not null then update duels set winner = w, delta = 0 where id = d; return; end if;
  l := case when w = m.p1 then m.p2 else m.p1 end;
  select greatest(1, round(32 * (1 - 1 / (1 + power(10, (b.rating - a.rating) / 400.0))))) into k from profiles a, profiles b where a.id = w and b.id = l;
  update profiles set rating = rating + k, wins = wins + 1, streak = streak + 1, best_streak = greatest(best_streak, streak + 1) where id = w;
  update profiles set rating = greatest(0, rating - k), losses = losses + 1, streak = 0 where id = l;
  update duels set winner = w, delta = k where id = d;
end $$;

create function tour_create(n int) returns text language plpgsql security definer set search_path = public as $$
declare c text := substr(md5(gen_random_uuid()::text), 1, 6); t uuid;
begin
  if auth.uid() is null then raise exception 'connexion requise'; end if;
  insert into tours(code, size) values (c, n) returning id into t;
  insert into tour_players values (t, auth.uid());
  return c;
end $$;

create function tour_join(c text) returns void language plpgsql security definer set search_path = public as $$
declare t tours; n int;
begin
  if auth.uid() is null then raise exception 'connexion requise'; end if;
  select * into t from tours where code = c for update;
  if t.id is null then raise exception 'code inconnu'; end if;
  if t.started then return; end if;
  insert into tour_players values (t.id, auth.uid()) on conflict do nothing;
  select count(*) into n from tour_players where tour = t.id;
  if n = t.size then
    update tours set started = true where id = t.id;
    insert into duels(p1, p2, seen2, tour, tround, tpos)
      select (array_agg(player order by rn))[1], (array_agg(player order by rn))[2], now(), t.id, 1, (rn - 1) / 2
      from (select player, row_number() over (order by random()) as rn from tour_players where tour = t.id) x group by (rn - 1) / 2;
  end if;
end $$;

create function tour_state(c text) returns json language plpgsql security definer set search_path = public as $$
declare t tours;
begin
  select * into t from tours where code = c;
  if t.id is null then raise exception 'code inconnu'; end if;
  insert into duels(p1, p2, seen2, tour, tround, tpos)
    select a.winner, b.winner, now(), t.id, a.tround + 1, a.tpos / 2
    from duels a join duels b on b.tour = a.tour and b.tround = a.tround and b.tpos = a.tpos + 1
    where a.tour = t.id and a.tpos % 2 = 0 and a.winner is not null and b.winner is not null
    on conflict do nothing;
  return json_build_object('size', t.size, 'started', t.started,
    'players', (select json_agg(p.pseudo) from tour_players q join profiles p on p.id = q.player where q.tour = t.id),
    'mine', (select id from duels where tour = t.id and winner is null and auth.uid() in (p1, p2) limit 1),
    'matches', (select json_agg(json_build_object('round', d.tround, 'pos', d.tpos, 'a', a.pseudo, 'b', b.pseudo, 's1', d.s1, 's2', d.s2,
        'winner', case when d.winner = d.p1 then 1 when d.winner = d.p2 then 2 end) order by d.tround, d.tpos)
      from duels d join profiles a on a.id = d.p1 join profiles b on b.id = d.p2 where d.tour = t.id));
end $$;

create or replace function find_match() returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); d uuid; mine duels;
begin
  if me is null then raise exception 'connexion requise'; end if;
  select id into d from duels where winner is null and tour is null and ((p1 = me and (bot_level is not null or seen2 > now() - interval '30 seconds'))
    or (p2 = me and seen1 > now() - interval '30 seconds')) limit 1;
  if d is not null then return d; end if;
  delete from duels where p1 = me and p2 is null and bot_level is null and seen1 < now() - interval '15 seconds';
  select * into mine from duels where p1 = me and p2 is null and bot_level is null limit 1 for update;
  -- On ne rejoint qu’un salon plus ancien que le sien : deux joueurs ne peuvent pas se croiser.
  select id into d from duels q where p2 is null and bot_level is null and p1 <> me and seen1 > now() - interval '8 seconds'
    and (mine.id is null or (q.created, q.id) < (mine.created, mine.id))
    and (select count(*) from duels h where h.created > now() - interval '1 day' and ((h.p1 = me and h.p2 = q.p1) or (h.p2 = me and h.p1 = q.p1))) < 10
    order by abs((select rating from profiles where id = q.p1) - (select rating from profiles where id = me)), created limit 1 for update skip locked;
  if d is not null then
    delete from duels where id = mine.id;
    update duels set p2 = me, seen2 = now() where id = d;
    return d;
  end if;
  if mine.id is not null then update duels set seen1 = now() where id = mine.id; return mine.id; end if;
  insert into duels(p1) values (me) returning id into d;
  return d;
end $$;
create or replace function duel_play(d uuid, m int) returns void language plpgsql security definer set search_path = public as $$
declare g duels; s int; a int; b int; guess int; k int;
begin
  select * into g from duels where id = d for update;
  s := case when g.p1 = auth.uid() then 1 when g.p2 = auth.uid() then 2 end;
  if s is null or (g.p2 is null and g.bot_level is null) or g.winner is not null or m not between 0 and 2 then raise exception 'coup refusé'; end if;
  if g.bot_level is not null then
    -- Le bot choisit d’après les manches PASSÉES, jamais d’après le coup en cours.
    if g.bot_level = 2 and random() < 0.4 then
      select move into guess from duel_moves where duel = d and seat = 1 group by move order by count(*) desc, random() limit 1;
    elsif g.bot_level = 3 and random() < 0.6 then
      select move into guess from duel_moves where duel = d and seat = 1 order by round desc limit 1;
    end if;
    insert into duel_moves values (d, g.round, 2, coalesce((guess + 1) % 3, floor(random() * 3)::int));
  end if;
  insert into duel_moves values (d, g.round, s, m) on conflict do nothing;
  select move into a from duel_moves where duel = d and round = g.round and seat = 1;
  select move into b from duel_moves where duel = d and round = g.round and seat = 2;
  if a is null or b is null then return; end if;
  if g.tour is null then update profiles set hands[a + 1] = hands[a + 1] + 1, draws = draws + (a = b)::int where id = g.p1; end if;
  if g.p2 is not null and g.tour is null then update profiles set hands[b + 1] = hands[b + 1] + 1, draws = draws + (a = b)::int where id = g.p2; end if;
  update duels set round = round + 1, s1 = s1 + ((a - b + 3) % 3 = 1)::int, s2 = s2 + ((a - b + 3) % 3 = 2)::int where id = d returning * into g;
  if greatest(g.s1, g.s2) < 3 then return; end if;
  if g.bot_level is null then
    perform finish_duel(d, case when g.s1 = 3 then g.p1 else g.p2 end);
  else
    -- Bot : peu de points, et ni victoire ni défaite dans les statistiques.
    k := case when g.s1 = 3 then 3 * g.bot_level else 6 end;
    update profiles set rating = greatest(0, rating + case when g.s1 = 3 then k else -k end) where id = g.p1;
    update duels set delta = k, winner = case when g.s1 = 3 then g.p1 else '00000000-0000-0000-0000-000000000000'::uuid end where id = d;
  end if;
end $$;

notify pgrst, 'reload schema';
