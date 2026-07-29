-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger note_templates_touch before update on public.note_templates
  for each row execute function public.touch_updated_at();
create trigger books_touch before update on public.books
  for each row execute function public.touch_updated_at();
create trigger units_touch before update on public.units
  for each row execute function public.touch_updated_at();
create trigger notes_touch before update on public.notes
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- completed_at suit le statut, sans que l'appelant ait à y penser.
-- ---------------------------------------------------------------------------
create or replace function public.sync_unit_completion()
returns trigger language plpgsql as $$
begin
  if new.status = 'termine' and (tg_op = 'INSERT' or old.status is distinct from 'termine') then
    new.completed_at := coalesce(new.completed_at, now());
  elsif new.status <> 'termine' then
    new.completed_at := null;
  end if;
  return new;
end $$;

create trigger units_sync_completion before insert or update on public.units
  for each row execute function public.sync_unit_completion();

-- ---------------------------------------------------------------------------
-- Génération des unités à la création d'un livre.
-- 48 lois créées en un insert plutôt que 48 allers-retours réseau.
-- ---------------------------------------------------------------------------
create or replace function public.generate_book_units()
returns trigger language plpgsql as $$
begin
  if new.total_units > 0 then
    insert into public.units (book_id, number)
    select new.id, generate_series(1, new.total_units)::smallint;
  end if;
  return new;
end $$;

create trigger books_generate_units after insert on public.books
  for each row execute function public.generate_book_units();

-- Ajustement du nombre d'unités après coup : on ajoute les manquantes,
-- on ne supprime jamais une unité qui porte des notes.
create or replace function public.reconcile_book_units()
returns trigger language plpgsql as $$
begin
  if new.total_units > old.total_units then
    insert into public.units (book_id, number)
    select new.id, generate_series(old.total_units + 1, new.total_units)::smallint
    on conflict (book_id, number) do nothing;
  elsif new.total_units < old.total_units then
    delete from public.units u
    where u.book_id = new.id
      and u.number > new.total_units
      and u.status = 'a_lire'
      and not exists (
        select 1 from public.notes n
        where n.unit_id = u.id and length(btrim(n.content)) > 0
      );
  end if;
  return new;
end $$;

create trigger books_reconcile_units after update of total_units on public.books
  for each row when (new.total_units is distinct from old.total_units)
  execute function public.reconcile_book_units();

-- ---------------------------------------------------------------------------
-- Le statut du livre découle de celui de ses unités.
-- ---------------------------------------------------------------------------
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

  -- Le cast est nécessaire : un CASE de littéraux se résout en text,
  -- et text ne se convertit pas implicitement vers l'enum book_status.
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

create trigger units_sync_book_status
  after insert or update of status or delete on public.units
  for each row execute function public.sync_book_status();
