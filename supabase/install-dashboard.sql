-- Fichier généré : concaténation des 8 migrations dans l'ordre, pour une
-- exécution en un seul coup dans le SQL Editor du dashboard Supabase.
-- Supprimable après usage ; la source de vérité reste supabase/migrations/.


-- ══════════ supabase/migrations/20260101000100_extensions.sql ══════════

-- Extensions requises.
-- pgcrypto : gen_random_uuid()
-- unaccent  : recherche plein-texte insensible aux accents (indispensable en français)
create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Configuration de recherche dédiée : français + suppression des accents.
-- Doit être IMMUTABLE côté usage pour être indexable, d'où une config nommée
-- plutôt qu'un appel à unaccent() dans l'expression de l'index.
do $$
begin
  if not exists (select 1 from pg_ts_config where cfgname = 'fr_unaccent') then
    create text search configuration public.fr_unaccent (copy = french);
    alter text search configuration public.fr_unaccent
      alter mapping for hword, hword_part, word
      with unaccent, french_stem;
  end if;
end $$;

-- ══════════ supabase/migrations/20260101000200_tables.sql ══════════

-- ============================================================================
--  Modèles de fiche de lecture
--  Un modèle décrit les champs d'une fiche. Les livres pointent vers un modèle
--  plutôt que de coder leurs champs en dur : ajouter un type de livre ne
--  demande aucune modification du code applicatif.
-- ============================================================================

create table public.note_templates (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 120),
  description text check (length(description) <= 500),
  is_system   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.note_templates is
  'Modèle de fiche réutilisable entre plusieurs livres.';
comment on column public.note_templates.is_system is
  'Modèle fourni à l''installation. Protégé contre la suppression.';

create type public.field_input as enum ('text', 'textarea', 'list');

create table public.template_fields (
  id          uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.note_templates (id) on delete cascade,
  key         text not null check (key ~ '^[a-z][a-z0-9_]{0,48}$'),
  label       text not null check (length(btrim(label)) between 1 and 120),
  hint        text check (length(hint) <= 300),
  input       public.field_input not null default 'textarea',
  position    smallint not null check (position >= 0),
  is_summary  boolean not null default false,
  is_required boolean not null default false,

  constraint template_fields_key_unique unique (template_id, key),
  constraint template_fields_position_unique unique (template_id, position)
    deferrable initially deferred
);

comment on column public.template_fields.key is
  'Identifiant stable du champ (principe, idees_cles...). Sert de clé de note.';
comment on column public.template_fields.is_summary is
  'Champ repris dans la vue révision. Au moins un par modèle, en pratique.';

create index template_fields_template_idx
  on public.template_fields (template_id, position);

-- ============================================================================
--  Livres
-- ============================================================================

create type public.book_status as enum ('a_lire', 'en_cours', 'termine', 'abandonne');

create table public.books (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  template_id      uuid references public.note_templates (id) on delete restrict,

  title            text not null check (length(btrim(title)) between 1 and 300),
  author           text check (length(author) <= 200),

  -- Vocabulaire propre au livre : « loi 15 » ou « chapitre 15 ».
  unit_label       text not null default 'chapitre'
                   check (length(btrim(unit_label)) between 1 and 40),
  total_units      smallint not null default 0 check (total_units between 0 and 999),
  minutes_per_unit smallint not null default 15 check (minutes_per_unit between 1 and 240),

  -- Fichier source dans le bucket « books » (chemin relatif, pas d'URL publique).
  pdf_path         text,
  pdf_page_count   smallint check (pdf_page_count > 0),
  -- Décalage entre la page du PDF et la page imprimée (préface non numérotée...).
  pdf_page_offset  smallint not null default 0,
  last_page_read   smallint check (last_page_read > 0),

  status           public.book_status not null default 'a_lire',
  position         smallint not null default 0,

  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on column public.books.pdf_page_offset is
  'pdf_page = printed_page + offset. Permet de naviguer par numéro imprimé.';
comment on column public.books.last_page_read is
  'Position de lecture synchronisée entre appareils.';

create index books_user_idx on public.books (user_id, position, created_at desc);

-- ============================================================================
--  Unités (lois, chapitres, sections)
-- ============================================================================

create type public.unit_status as enum ('a_lire', 'en_cours', 'termine');

create table public.units (
  id           uuid primary key default gen_random_uuid(),
  book_id      uuid not null references public.books (id) on delete cascade,
  number       smallint not null check (number > 0),
  title        text check (length(title) <= 300),
  status       public.unit_status not null default 'a_lire',
  page_start   smallint check (page_start > 0),
  page_end     smallint check (page_end > 0),
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint units_number_unique unique (book_id, number),
  constraint units_page_range check (page_end is null or page_start is null or page_end >= page_start),
  -- completed_at et status ne peuvent pas diverger.
  constraint units_completed_consistency check (
    (status = 'termine' and completed_at is not null) or
    (status <> 'termine' and completed_at is null)
  )
);

create index units_book_idx on public.units (book_id, number);
create index units_book_status_idx on public.units (book_id, status);

-- ============================================================================
--  Notes : une ligne par (unité, champ)
-- ============================================================================

create table public.notes (
  id         uuid primary key default gen_random_uuid(),
  unit_id    uuid not null references public.units (id) on delete cascade,
  -- field_key est dénormalisé volontairement : une note survit à la suppression
  -- ou au renommage du champ de modèle dont elle est issue.
  field_key  text not null check (field_key ~ '^[a-z][a-z0-9_]{0,48}$'),
  field_id   uuid references public.template_fields (id) on delete set null,
  content    text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint notes_unit_field_unique unique (unit_id, field_key)
);

comment on constraint notes_unit_field_unique on public.notes is
  'Permet un upsert direct depuis la sauvegarde automatique, sans lecture préalable.';

create index notes_unit_idx on public.notes (unit_id);

-- ============================================================================
--  Explications du tuteur, strictement séparées des notes de l'utilisateur.
--  Elles ne sont jamais reprises dans la vue révision.
-- ============================================================================

create table public.explanations (
  id         uuid primary key default gen_random_uuid(),
  unit_id    uuid not null references public.units (id) on delete cascade,
  question   text not null check (length(btrim(question)) between 1 and 2000),
  excerpt    text check (length(excerpt) <= 8000),
  answer     text not null,
  page       smallint check (page > 0),
  model      text not null,
  created_at timestamptz not null default now()
);

create index explanations_unit_idx on public.explanations (unit_id, created_at desc);

-- ══════════ supabase/migrations/20260101000300_search.sql ══════════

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

-- ══════════ supabase/migrations/20260101000400_triggers.sql ══════════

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

-- ══════════ supabase/migrations/20260101000500_views.sql ══════════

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

-- ══════════ supabase/migrations/20260101000600_rls.sql ══════════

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

-- ══════════ supabase/migrations/20260101000700_storage.sql ══════════

-- Bucket privé pour les PDF. Aucune URL publique : l'application signe des URL
-- à durée de vie courte, côté serveur uniquement.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('books', 'books', false, 209715200, array['application/pdf'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Convention de chemin : {user_id}/{book_id}.pdf
-- Le premier segment porte l'isolation.
create policy books_bucket_read on storage.objects
  for select to authenticated
  using (bucket_id = 'books' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy books_bucket_write on storage.objects
  for insert to authenticated
  with check (bucket_id = 'books' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy books_bucket_update on storage.objects
  for update to authenticated
  using (bucket_id = 'books' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy books_bucket_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'books' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ══════════ supabase/migrations/20260101000800_bootstrap.sql ══════════

-- ============================================================================
--  Amorçage d'une bibliothèque pour un utilisateur.
--  Idempotent : rejouable sans créer de doublon.
--  Appelée depuis l'application au premier login, ou via supabase/seed.sql.
-- ============================================================================
create or replace function public.bootstrap_library(p_user_id uuid default auth.uid())
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_principle uuid;
  v_synthesis uuid;
begin
  if p_user_id is null then
    raise exception 'bootstrap_library : utilisateur inconnu.';
  end if;

  if exists (select 1 from public.books where user_id = p_user_id) then
    return;
  end if;

  -- ── Modèle 1 : analyse d'un principe (5 champs) ──────────────────────────
  insert into public.note_templates (user_id, name, description, is_system)
  values (p_user_id, 'Analyse d''un principe',
          'Pour les livres construits en principes ou en lois autonomes.', true)
  returning id into v_principle;

  insert into public.template_fields (template_id, key, label, hint, position, is_summary, is_required) values
    (v_principle, 'principe', 'Le principe en une phrase',
     'Avec tes mots. Si tu ne peux pas l''écrire simplement, relis.', 0, true, true),
    (v_principle, 'exemple_historique', 'Le cas cité dans le livre',
     'En deux lignes : qui, quoi, quel résultat.', 1, false, false),
    (v_principle, 'mecanisme', 'Pourquoi ça marche',
     'Le ressort psychologique, pas la description du cas.', 2, false, false),
    (v_principle, 'exemple_perso', 'Un cas à moi',
     'Vécu ou observé. C''est ce champ qui ancre le principe.', 3, false, false),
    (v_principle, 'defense', 'Comment s''en défendre',
     'Le signal qui doit alerter, et la contre-mesure.', 4, false, false);

  -- ── Modèle 2 : synthèse de chapitre (2 champs) ───────────────────────────
  insert into public.note_templates (user_id, name, description, is_system)
  values (p_user_id, 'Synthèse de chapitre',
          'Pour les textes continus, où le chapitre n''isole pas une règle.', true)
  returning id into v_synthesis;

  insert into public.template_fields (template_id, key, label, hint, position, is_summary, is_required) values
    (v_synthesis, 'idees_cles', 'Une ou deux idées clés',
     'Ce que tu retiendrais si tu ne gardais qu''une phrase.', 0, true, true),
    (v_synthesis, 'contexte', 'Le contexte qui l''explique',
     'À quoi l''auteur répond, et pourquoi ça compte pour lui.', 1, false, false);

  -- ── Bibliothèque de départ ───────────────────────────────────────────────
  insert into public.books (user_id, template_id, title, author, unit_label,
                            total_units, minutes_per_unit, position) values
    (p_user_id, v_principle, 'Influence et manipulation', 'Robert Cialdini',  'chapitre',  7, 25, 0),
    (p_user_id, v_principle, '48 lois du pouvoir',        'Robert Greene',    'loi',      48, 15, 1),
    (p_user_id, v_principle, 'Les lois de la nature humaine', 'Robert Greene','loi',      18, 30, 2),
    (p_user_id, v_synthesis, 'Le Prince',                 'Machiavel',        'chapitre', 26, 15, 3);
end $$;

comment on function public.bootstrap_library is
  'Crée les deux modèles de fiche et les quatre livres de départ. Sans effet si la bibliothèque existe déjà.';
