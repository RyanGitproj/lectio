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
