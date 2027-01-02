-- À exécuter après schema3.sql.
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

