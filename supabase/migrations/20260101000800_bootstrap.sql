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
