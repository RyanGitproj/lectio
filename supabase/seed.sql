-- Amorçage local (supabase db reset).
-- Applique la bibliothèque de départ au premier utilisateur existant.
-- En production, l'application appelle bootstrap_library() au premier login.
do $$
declare v_user uuid;
begin
  select id into v_user from auth.users order by created_at limit 1;
  if v_user is null then
    raise notice 'Aucun utilisateur : créez un compte, puis relancez le seed.';
  else
    perform public.bootstrap_library(v_user);
    raise notice 'Bibliothèque initialisée pour %', v_user;
  end if;
end $$;
