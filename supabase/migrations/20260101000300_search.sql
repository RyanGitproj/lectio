-- Vecteur de recherche.
-- Colonne générée plutôt que trigger : impossible de désynchroniser le contenu
-- et son index, y compris lors d'un import en masse.
alter table public.notes
  add column search_vector tsvector
  generated always as (to_tsvector('public.fr_unaccent', coalesce(content, ''))) stored;

create index notes_search_idx on public.notes using gin (search_vector);

-- Recherche transversale à toute la bibliothèque.
-- security invoker : la fonction s'exécute avec les droits de l'appelant,
-- les politiques RLS s'appliquent donc normalement.
create or replace function public.search_notes(
  p_query text,
  p_limit int default 50
)
returns table (
  note_id     uuid,
  unit_id     uuid,
  book_id     uuid,
  book_title  text,
  unit_label  text,
  unit_number smallint,
  unit_title  text,
  field_key   text,
  content     text,
  headline    text,
  rank        real
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    n.id, u.id, b.id, b.title, b.unit_label, u.number, u.title,
    n.field_key,
    n.content,
    ts_headline('public.fr_unaccent', n.content, q,
                'StartSel=<mark>, StopSel=</mark>, MaxFragments=2, MaxWords=22, MinWords=8'),
    ts_rank(n.search_vector, q)
  from public.notes n
  join public.units u on u.id = n.unit_id
  join public.books b on b.id = u.book_id,
  websearch_to_tsquery('public.fr_unaccent', p_query) q
  where n.search_vector @@ q
    and length(btrim(n.content)) > 0
  order by ts_rank(n.search_vector, q) desc, b.position, u.number
  limit least(greatest(p_limit, 1), 200);
$$;
