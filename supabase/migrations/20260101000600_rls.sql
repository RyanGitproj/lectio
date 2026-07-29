-- ============================================================================
--  Row Level Security
--  L'application est mono-utilisateur, mais l'isolation est posée dès le départ :
--  la clé anon de Supabase est exposée au navigateur, RLS est la seule barrière
--  réelle. Les tables filles remontent la chaîne de clés étrangères.
-- ============================================================================

alter table public.note_templates  enable row level security;
alter table public.template_fields enable row level security;
alter table public.books           enable row level security;
alter table public.units           enable row level security;
alter table public.notes           enable row level security;
alter table public.explanations    enable row level security;

-- Fonctions d'appartenance. STABLE + search_path figé : évite la réévaluation
-- par ligne et protège contre le détournement de schéma.
create or replace function public.owns_template(p_template_id uuid)
returns boolean language sql stable security invoker set search_path = public as $$
  select exists (
    select 1 from public.note_templates t
    where t.id = p_template_id and t.user_id = (select auth.uid())
  );
$$;

create or replace function public.owns_book(p_book_id uuid)
returns boolean language sql stable security invoker set search_path = public as $$
  select exists (
    select 1 from public.books b
    where b.id = p_book_id and b.user_id = (select auth.uid())
  );
$$;

create or replace function public.owns_unit(p_unit_id uuid)
returns boolean language sql stable security invoker set search_path = public as $$
  select exists (
    select 1 from public.units u
    join public.books b on b.id = u.book_id
    where u.id = p_unit_id and b.user_id = (select auth.uid())
  );
$$;

create policy note_templates_owner on public.note_templates
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy template_fields_owner on public.template_fields
  for all to authenticated
  using (public.owns_template(template_id))
  with check (public.owns_template(template_id));

create policy books_owner on public.books
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy units_owner on public.units
  for all to authenticated
  using (public.owns_book(book_id))
  with check (public.owns_book(book_id));

create policy notes_owner on public.notes
  for all to authenticated
  using (public.owns_unit(unit_id))
  with check (public.owns_unit(unit_id));

create policy explanations_owner on public.explanations
  for all to authenticated
  using (public.owns_unit(unit_id))
  with check (public.owns_unit(unit_id));

-- Les modèles fournis à l'installation ne peuvent pas être supprimés :
-- ils sont référencés par les livres (on delete restrict) et servent de socle.
create or replace function public.protect_system_templates()
returns trigger language plpgsql as $$
begin
  if old.is_system then
    raise exception 'Ce modèle est fourni avec l''application et ne peut pas être supprimé.'
      using errcode = 'check_violation';
  end if;
  return old;
end $$;

create trigger note_templates_protect before delete on public.note_templates
  for each row execute function public.protect_system_templates();
