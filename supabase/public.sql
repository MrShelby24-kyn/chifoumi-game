-- Tournois publics, revanche, commentaires visibles par les joueurs. À exécuter UNE fois, après spectateurs.sql.
alter table tours add column is_public boolean not null default false, add column next text;
alter table tour_players add column seen timestamptz not null default now(), add column again boolean not null default false;

create function tour_public(n int) returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'connexion requise'; end if;
  perform pg_advisory_xact_lock(n);
  select code into c from tours t where is_public and not started and size = n
    and exists (select 1 from tour_players where tour = t.id and seen > now() - interval '10 seconds') limit 1;
  if c is null then
    c := tour_create(n);
    update tours set is_public = true where code = c;
  else
    perform tour_join(c);
  end if;
  return c;
end $$;

-- Quand tous ont accepté : nouveau tournoi avec les mêmes joueurs et un nouveau tirage.
create function tour_vote(c text) returns void language plpgsql security definer set search_path = public as $$
declare t tours; n uuid; code2 text := substr(md5(gen_random_uuid()::text), 1, 6);
begin
  select * into t from tours where code = c for update;
  if t.next is not null or not exists (select 1 from duels where tour = t.id and 2 ^ tround = t.size and winner is not null) then return; end if;
  update tour_players set again = true where tour = t.id and player = auth.uid();
  if exists (select 1 from tour_players where tour = t.id and not again) then return; end if;
  insert into tours(code, size, started, is_public) values (code2, t.size, true, t.is_public) returning id into n;
  insert into tour_players(tour, player) select n, player from tour_players where tour = t.id;
  insert into duels(p1, p2, seen2, tour, tround, tpos)
      select (array_agg(player order by rn))[1], (array_agg(player order by rn))[2], now(), n, 1, (rn - 1) / 2
      from (select player, row_number() over (order by random()) as rn from tour_players where tour = n) x group by (rn - 1) / 2;
  update tours set next = code2 where id = t.id;
end $$;

create or replace function finish_duel(d uuid, w uuid) returns void language plpgsql security definer set search_path = public as $$
declare m duels; l uuid; k int;
begin
  select * into m from duels where id = d for update;
  if m.winner is not null then return; end if;
  if m.tour is not null and not (select is_public from tours where id = m.tour) then update duels set winner = w, delta = 0 where id = d; return; end if;
  l := case when w = m.p1 then m.p2 else m.p1 end;
  select greatest(1, round(32 * (1 - 1 / (1 + power(10, (b.rating - a.rating) / 400.0))))) into k from profiles a, profiles b where a.id = w and b.id = l;
  update profiles set rating = rating + k, wins = wins + 1, streak = streak + 1, best_streak = greatest(best_streak, streak + 1) where id = w;
  update profiles set rating = greatest(0, rating - k), losses = losses + 1, streak = 0 where id = l;
  update duels set winner = w, delta = k where id = d;
end $$;
create or replace function tour_join(c text) returns void language plpgsql security definer set search_path = public as $$
declare t tours; n int;
begin
  if auth.uid() is null then raise exception 'connexion requise'; end if;
  select * into t from tours where code = c for update;
  if t.id is null then raise exception 'code inconnu'; end if;
  if t.started then return; end if;
  if t.is_public then delete from tour_players where tour = t.id and seen < now() - interval '10 seconds'; end if;
  insert into tour_players(tour, player) values (t.id, auth.uid()) on conflict (tour, player) do update set seen = now();
  select count(*) into n from tour_players where tour = t.id;
  if n = t.size then
    update tours set started = true where id = t.id;
    insert into duels(p1, p2, seen2, tour, tround, tpos)
      select (array_agg(player order by rn))[1], (array_agg(player order by rn))[2], now(), t.id, 1, (rn - 1) / 2
      from (select player, row_number() over (order by random()) as rn from tour_players where tour = t.id) x group by (rn - 1) / 2;
  end if;
end $$;
create or replace function tour_state(c text) returns json language plpgsql security definer set search_path = public as $$
declare t tours;
begin
  select * into t from tours where code = c;
  if t.id is null then raise exception 'code inconnu'; end if;
  update tour_players set seen = now() where tour = t.id and player = auth.uid();
  if t.is_public and not t.started then delete from tour_players where tour = t.id and seen < now() - interval '10 seconds'; end if;
  insert into duels(p1, p2, seen2, tour, tround, tpos)
    select a.winner, b.winner, now(), t.id, a.tround + 1, a.tpos / 2
    from duels a join duels b on b.tour = a.tour and b.tround = a.tround and b.tpos = a.tpos + 1
    where a.tour = t.id and a.tpos % 2 = 0 and a.winner is not null and b.winner is not null
    on conflict do nothing;
  return json_build_object('size', t.size, 'public', t.is_public, 'next', t.next,
    'member', exists (select 1 from tour_players where tour = t.id and player = auth.uid()),
    'voted', (select again from tour_players where tour = t.id and player = auth.uid()),
    'votes', (select count(*) from tour_players where tour = t.id and again), 'started', t.started,
    'players', (select json_agg(p.pseudo) from tour_players q join profiles p on p.id = q.player where q.tour = t.id),
    'mine', (select id from duels where tour = t.id and winner is null and auth.uid() in (p1, p2) limit 1),
    'matches', (select json_agg(json_build_object('round', d.tround, 'pos', d.tpos, 'a', a.pseudo, 'b', b.pseudo, 's1', d.s1, 's2', d.s2,
        'winner', case when d.winner = d.p1 then 1 when d.winner = d.p2 then 2 end) order by d.tround, d.tpos)
      from duels d join profiles a on a.id = d.p1 join profiles b on b.id = d.p2 where d.tour = t.id));
end $$;
create or replace function watch(d uuid) returns json language plpgsql security definer set search_path = public as $$
declare g duels;
begin
  if not exists (select 1 from duels g join tour_players p on p.tour = g.tour where g.id = d and p.player = auth.uid()) then raise exception 'réservé aux spectateurs'; end if;
  select * into g from duels where id = d;
  return json_build_object('a', (select pseudo from profiles where id = g.p1), 'b', (select pseudo from profiles where id = g.p2),
    's1', g.s1, 's2', g.s2, 'round', g.round, 'done', g.winner is not null,
    -- Uniquement la dernière manche terminée : les coups en cours restent cachés.
    'last', (select json_agg(move order by seat) from duel_moves where duel = d and round = g.round - 1),
    'comments', (select json_agg(json_build_object('id', x.id, 'who', x.pseudo, 'body', x.body) order by x.id)
      from (select c.id, p.pseudo, c.body from comments c join profiles p on p.id = c.author where c.duel = d order by c.id desc limit 30) x));
end $$;
notify pgrst, 'reload schema';
