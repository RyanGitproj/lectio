-- Progression et temps restant, calculés en base plutôt que dans l'application :
-- une seule définition, utilisable depuis n'importe quel client.
create or replace view public.book_progress
with (security_invoker = true) as
select
  b.id                                                          as book_id,
  count(u.id)::int                                              as units_total,
  count(u.id) filter (where u.status = 'termine')::int           as units_done,
  count(u.id) filter (where u.status = 'en_cours')::int          as units_in_progress,
  case when count(u.id) = 0 then 0
       else round(100.0 * count(u.id) filter (where u.status = 'termine')
                  / count(u.id))::int
  end                                                            as percent,
  ((count(u.id) - count(u.id) filter (where u.status = 'termine'))
    * b.minutes_per_unit)::int                                   as minutes_left,
  max(u.completed_at)                                            as last_completed_at
from public.books b
left join public.units u on u.book_id = b.id
group by b.id;

-- Vue révision : uniquement les champs marqués « synthèse », uniquement pour
-- les unités terminées, et uniquement des notes écrites par l'utilisateur.
-- Les explications du tuteur sont structurellement hors de portée.
create or replace view public.unit_summaries
with (security_invoker = true) as
select
  u.book_id,
  u.id          as unit_id,
  u.number      as unit_number,
  u.title       as unit_title,
  u.completed_at,
  f.key         as field_key,
  f.label       as field_label,
  f.position    as field_position,
  n.content
from public.units u
join public.books b          on b.id = u.book_id
join public.template_fields f on f.template_id = b.template_id and f.is_summary
left join public.notes n      on n.unit_id = u.id and n.field_key = f.key
where u.status = 'termine';
