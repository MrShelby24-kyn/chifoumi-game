-- Remplace schema3.sql et schema4.sql. Peut être exécuté plusieurs fois.
alter table duels add column if not exists bot_level int, add column if not exists bot_name text;

create or replace function find_match() returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); d uuid; mine duels;
begin
  if me is null then raise exception 'connexion requise'; end if;
  select id into d from duels where winner is null and ((p1 = me and (bot_level is not null or seen2 > now() - interval '30 seconds'))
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

create or replace function start_bot(d uuid) returns void language plpgsql security definer set search_path = public as $$
declare lv int := 1 + floor(random() * 3);
begin
  if (select count(*) from duels where p1 = auth.uid() and bot_level is not null and created > now() - interval '1 day') >= 10 then
    raise exception 'limite de bots atteinte';
  end if;
  update duels set bot_level = lv, bot_name = (array['Kader225','Awa_LaGo','YaoBoss','Fatim_07','Konan_Flash','Mimi2Yop','SergeK','AyaCool','Drogba_Fan','Petit_Vieux','Nadia_CIV','IsmoBabi'])[1 + floor(random() * 12)]
  where id = d and p1 = auth.uid() and p2 is null and bot_level is null and winner is null and created < now() - interval '10 seconds';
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
  update profiles set hands[a + 1] = hands[a + 1] + 1, draws = draws + (a = b)::int where id = g.p1;
  if g.p2 is not null then update profiles set hands[b + 1] = hands[b + 1] + 1, draws = draws + (a = b)::int where id = g.p2; end if;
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

create or replace function duel_state(d uuid) returns json language plpgsql security definer set search_path = public as $$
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
  return json_build_object('opponent', coalesce(g.bot_name, o.pseudo), 'rating', coalesce(900 + 100 * g.bot_level, o.rating), 'bot', g.bot_level,
    'me', case when s = 1 then g.s1 else g.s2 end, 'them', case when s = 1 then g.s2 else g.s1 end,
    'mine', (select move from duel_moves where duel = d and round = g.round and seat = s),
    'last', (select json_agg(move order by (seat <> s)) from duel_moves where duel = d and round = g.round - 1),
    'won', g.winner = auth.uid(), 'delta', g.delta);
end $$;

notify pgrst, 'reload schema';
