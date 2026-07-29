# Architecture

Notes de conception : ce qui a été décidé, et pourquoi. À lire avant de
modifier une couche.

## Couches

```
src/core/domain   ── types, règles, calculs purs. Aucune I/O, aucun framework.
src/data          ── dépôts Supabase + mappers SQL → domaine.
src/core/services ── cas d'usage. Seule couche autorisée à traverser vers data.
src/app           ── routes et Server Actions : adaptateurs minces.
src/components    ── présentation.
```

Les dépendances descendent, jamais l'inverse. Deux règles ESLint le vérifient
au build :

- `src/app/**` et `src/components/**` ne peuvent pas importer
  `@/data/repositories/*` ni `@/data/supabase/server` ;
- `src/core/domain/**` ne peut importer ni Next, ni Supabase, ni les couches
  supérieures.

Conséquence pratique : `core/domain` est testable sans base ni serveur, et un
changement de schéma s'arrête à la frontière des mappers.

## La logique métier est en base

Ce qui garantit une invariante est un trigger ou une contrainte, pas du code
applicatif : la base est la seule chose qu'aucun client ne peut contourner.

| Invariante | Mécanisme |
|---|---|
| Un livre de 48 lois a 48 unités | trigger `books_generate_units` |
| `completed_at` cohérent avec `status` | trigger + `CHECK` |
| Le statut du livre découle de ses unités | trigger `units_sync_book_status` |
| Une note par (unité, champ) | contrainte `UNIQUE` |
| Réduire `total_units` ne détruit pas de notes | trigger `reconcile_book_units` |
| Isolation des données | RLS sur les six tables |

La contrainte `UNIQUE (unit_id, field_key)` mérite un mot : c'est elle qui rend
la sauvegarde automatique fiable. Un `upsert` fait un seul aller-retour, sans
lecture préalable, donc deux sauvegardes rapprochées ne peuvent pas se marcher
dessus.

La progression et le temps restant vivent dans la vue `book_progress` : une
seule définition, quel que soit le client.

## Le tuteur ne peut pas écrire vos notes

Ce n'est pas une consigne donnée au modèle, c'est une propriété de la structure.

1. Ses réponses vont dans `explanations`, une table distincte de `notes`.
2. La vue `unit_summaries` (source unique de la révision) lit `notes` et
   ignore `explanations`.
3. `Explanation` et `Note` sont deux types sans conversion possible.
4. Aucun composant n'expose d'action recopiant une réponse dans un champ.

Le prompt lui demande aussi de ne pas proposer de formulation à recopier, mais
c'est une politesse : même s'il le faisait, le texte n'aurait aucun chemin vers
une fiche.

Le tuteur ne reçoit jamais vos notes : seulement le passage du PDF et votre
question.

## Sauvegarde automatique

`src/lib/hooks/use-autosave.ts`. Quatre décisions, chacune motivée par un bug
d'éditeur classique :

- **Champ non contrôlé** (`defaultValue`) : React ne réécrit jamais la valeur
  pendant la frappe, donc le curseur ne saute pas.
- **Une seule écriture en vol** : ce qui est tapé pendant un enregistrement est
  renvoyé après, jamais en parallèle. Une réponse lente ne peut donc pas écraser
  une saisie plus récente.
- **`visibilitychange` et `pagehide`** plutôt que `beforeunload` : seuls
  événements fiables quand on bascule d'application sur mobile.
- **Pas de `revalidatePath`** sur `saveNote` : rafraîchir l'arbre serveur à
  chaque frappe annulerait le debounce. La revalidation n'a lieu qu'au
  changement de statut, où la progression change réellement.

## Un seul écran pour deux formats

`ReadingWorkspace` rend trois zones côte à côte au-dessus de 1024px, et les
mêmes en onglets en dessous. Pas de branche mobile séparée.

Deux détails qui comptent :

- `useMediaQuery` s'appuie sur `useSyncExternalStore` avec un instantané serveur
  à `false`. Le serveur rend donc la version mobile : le lecteur PDF n'est jamais
  inclus dans le rendu initial d'un téléphone.
- En mode onglets, les panneaux sont montés en permanence et masqués en CSS.
  Changer d'onglet ne doit perdre ni la page courante du PDF, ni un champ en
  cours de saisie.

Le lecteur est chargé par `next/dynamic` avec `ssr: false` : pdf.js n'entre dans
le bundle que si un PDF existe. La page de lecture pèse ~5 kB, le reste arrive à
la demande.

## Écritures : Server Actions

Toutes les écritures passent par des Server Actions, validées par Zod à
l'entrée. Elles ne lèvent jamais vers le client : Next masque les erreurs en
production, ce qui rendrait tout échec indistinct. Elles renvoient un
`ActionResult` : `{ ok: true, data }` ou `{ ok: false, error, fields? }`.

Le tuteur est la seule exception : il est aussi exposé en `POST /api/tutor`,
pour un client externe éventuel. Les deux appellent le même service.

## Identifiants nominaux

`BookId`, `UnitId`, `TemplateId` sont des `string` marqués par un symbole. Ce
sont tous des uuid : sans ce marquage, le compilateur laisserait passer un
`bookId` là où un `unitId` est attendu. C'est l'erreur la plus coûteuse à
diagnostiquer, puisqu'elle ne produit qu'un résultat vide.

## Recherche

Colonne générée `search_vector` plutôt qu'un trigger : impossible de
désynchroniser le contenu et son index. La configuration `fr_unaccent`
combine le stemmer français et `unaccent`, donc « stratégie » et « strategie »
donnent le même résultat.

La fonction `search_notes` est en `SECURITY INVOKER` : elle s'exécute avec les
droits de l'appelant, RLS s'applique normalement. Le surlignage vient de
`ts_headline`, qui ne produit que des balises `<mark>` sur du texte écrit par
l'utilisateur lui-même.

## Types de base de données

`src/data/supabase/database.types.ts` est écrit à la main mais doit être
régénéré après chaque migration (`npm run db:types`).

Un piège : les listes de colonnes passées à `.select()` doivent être des types
littéraux (`as const`, sans concaténation). Le parseur de requêtes de
supabase-js dérive le type de retour de cette chaîne ; une concaténation à
l'exécution la réduit à `string` et tout le résultat devient `never`.

## Points laissés ouverts

- **Édition des modèles dans l'interface** : la page `/templates` est en lecture
  seule. Réordonner des champs demande une UI de glisser-déposer et une
  migration des notes existantes ; à faire quand le besoin se présentera.
- **Lecture hors-ligne** : un service worker mettant en cache les pages du
  chapitre courant permettrait de lire sans réseau.
- **Rattachement automatique des unités aux pages** : aujourd'hui `page_start`
  se saisit à la main. La table des matières du PDF pourrait l'alimenter.
- **Export** : les notes sont exportables en SQL ; un export Markdown par livre
  serait une trentaine de lignes.
