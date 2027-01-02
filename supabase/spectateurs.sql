-- Spectateurs et commentaires. À exécuter UNE fois, après tournoi.sql.
create table comments (id bigint generated always as identity primary key, duel uuid not null references duels on delete cascade,
  author uuid not null references profiles, body text not null check (length(body) between 1 and 140), created timestamptz not null default now());
alter table comments enable row level security;

-- Membre du tournoi, et pas l’un des deux joueurs tant que le duel est en cours.
create function can_watch(d uuid) returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from duels g join tour_players p on p.tour = g.tour
    where g.id = d and p.player = auth.uid() and not (g.winner is null and auth.uid() in (g.p1, g.p2))) $$;

create function watch(d uuid) returns json language plpgsql security definer set search_path = public as $$
declare g duels;
begin
  if not can_watch(d) then raise exception 'réservé aux spectateurs'; end if;
  select * into g from duels where id = d;
  return json_build_object('a', (select pseudo from profiles where id = g.p1), 'b', (select pseudo from profiles where id = g.p2),
    's1', g.s1, 's2', g.s2, 'round', g.round, 'done', g.winner is not null,
    -- Uniquement la dernière manche terminée : les coups en cours restent cachés.
    'last', (select json_agg(move order by seat) from duel_moves where duel = d and round = g.round - 1),
    'comments', (select json_agg(json_build_object('id', x.id, 'who', x.pseudo, 'body', x.body) order by x.id)
      from (select c.id, p.pseudo, c.body from comments c join profiles p on p.id = c.author where c.duel = d order by c.id desc limit 30) x));
end $$;

create function add_comment(d uuid, t text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not can_watch(d) then raise exception 'réservé aux spectateurs'; end if;
  if exists (select 1 from comments where author = auth.uid() and created > now() - interval '2 seconds') then raise exception 'doucement'; end if;
  insert into comments(duel, author, body) values (d, auth.uid(), trim(t));
end $$;

create or replace function tour_matches_ids(c text) returns json language sql security definer set search_path = public as $$
  select json_object_agg(g.tround || '-' || g.tpos, g.id) from duels g join tours t on t.id = g.tour join tour_players p on p.tour = t.id
  where t.code = c and p.player = auth.uid() $$;
notify pgrst, 'reload schema';
