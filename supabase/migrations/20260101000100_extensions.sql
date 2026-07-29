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
