-- Correctif à exécuter une fois dans le SQL Editor (la base a déjà reçu les
-- migrations ; seul ce trigger était bogué). Supprimable après usage.
-- Bug : le CASE de littéraux se résout en text, refusé par l'enum book_status.
create or replace function public.sync_book_status()
returns trigger language plpgsql as $$
declare
  v_book_id uuid := coalesce(new.book_id, old.book_id);
  v_total   int;
  v_done    int;
  v_started int;
begin
  select count(*),
         count(*) filter (where status = 'termine'),
         count(*) filter (where status <> 'a_lire')
    into v_total, v_done, v_started
  from public.units where book_id = v_book_id;

  update public.books b
     set status = case
       when b.status = 'abandonne' then 'abandonne'
       when v_total > 0 and v_done = v_total then 'termine'
       when v_started > 0 then 'en_cours'
       else 'a_lire'
     end::public.book_status
   where b.id = v_book_id;

  return null;
end $$;
