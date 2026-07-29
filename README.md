# Lectio

Une application de lecture active : on lit un PDF, on reformule ce qu'on a
compris dans une fiche structurée, et l'application en tire un condensé
relisible en cinq minutes.

Elle n'est liée à aucun livre en particulier. Un livre pointe vers un *modèle
de fiche* (une liste de questions nommées) et changer de type d'ouvrage ne
demande aucune modification du code.

---

## Démarrage

### 1. Dépendances

```bash
npm install
```

Node 20.9 ou plus.

### 2. Base de données

**En local** (nécessite Docker et la CLI Supabase) :

```bash
npx supabase start
npx supabase db reset     # applique les migrations puis supabase/seed.sql
```

**Sur un projet hébergé** :

```bash
npx supabase link --project-ref <votre-ref>
npx supabase db push
```

Dans les deux cas, activez ensuite l'authentification par e-mail dans
*Authentication → Providers*. Pour un usage strictement personnel, désactivez
aussi l'inscription publique une fois votre compte créé.

### 3. Configuration

```bash
cp .env.example .env.local
```

| Variable | Rôle |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | *Project settings → API* |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | idem |
| `OPENROUTER_API_KEY` | facultatif : sans elle, le tuteur est masqué |
| `OPENROUTER_MODELS` | liste ordonnée, séparée par des virgules ; modèles gratuits par défaut |

Une variable obligatoire manquante fait échouer le démarrage avec un message
explicite, plutôt que la première requête d'un utilisateur.

### 4. Lancer

```bash
npm run dev
```

Créez votre compte sur `/login`. Au premier login, l'application crée les deux
modèles de fiche et quatre livres de départ. L'opération est idempotente.

---

## Vos PDF

Depuis la page d'un livre, « Ajouter le PDF ». Le fichier part dans un bucket
privé : il n'a pas d'URL publique, l'application signe un lien temporaire à
chaque ouverture.

**Un point à vérifier une fois.** Ouvrez un de vos PDF et essayez de
sélectionner un paragraphe à la souris.

- *Ça marche* : rien à faire.
- *Ça ne marche pas* : c'est un PDF image. La lecture et les notes fonctionnent
  normalement, mais la recherche dans le livre et le tuteur n'ont aucun texte à
  lire. Pour y remédier, une fois par fichier :

  ```bash
  ocrmypdf --language fra --skip-text entree.pdf sortie.pdf
  ```

---

## Ce que fait l'application

**Bibliothèque** · progression par livre, temps de lecture restant, et le point
de reprise exact de chacun.

**Séance de lecture** · sur grand écran, le PDF et la fiche côte à côte ; sur
téléphone, les mêmes zones en onglets. La position de lecture se synchronise
entre appareils : on reprend page 131 sur le PC là où on s'était arrêté dans le
métro.

**Prise de notes** · les champs viennent du modèle du livre. Sauvegarde
automatique, sans bouton. Quitter l'onglet ne perd rien.

**Révision** · le livre réduit aux champs de synthèse de ses unités terminées.
Uniquement vos phrases.

**Recherche** · plein texte français, accents ignorés, sur toutes vos notes,
regroupée par livre. C'est là que plusieurs ouvrages sur un même sujet
commencent à se répondre.

**Tuteur** *(facultatif)* · explique un passage difficile : un nom propre, une
référence historique, un argument obscur. Il ne rédige jamais vos notes ; voir
`ARCHITECTURE.md` pour la façon dont c'est garanti.

---

## Modèles de fiche

Un modèle est une liste de champs ordonnés. Un champ marqué « synthèse »
alimente la vue révision.

Deux modèles sont livrés :

| Modèle | Champs |
|---|---|
| Analyse d'un principe | principe · exemple historique · mécanisme · exemple personnel · défense |
| Synthèse de chapitre | idées clés · contexte |

Pour en ajouter un, un insert suffit ; l'interface s'adapte seule :

```sql
with t as (
  insert into note_templates (user_id, name, description)
  values (auth.uid(), 'Lecture technique', 'Manuels et documentation.')
  returning id
)
insert into template_fields (template_id, key, label, hint, position, is_summary)
select t.id, v.key, v.label, v.hint, v.position, v.is_summary
from t, (values
  ('probleme', 'Le problème résolu', 'Sans jargon.', 0, true),
  ('api',      'Ce qu''il faut retenir', 'Signatures, pièges.', 1, false)
) as v(key, label, hint, position, is_summary);
```

---

## Commandes

| Commande | Effet |
|---|---|
| `npm run dev` | serveur de développement |
| `npm run build` | build de production |
| `npm run typecheck` | vérification des types |
| `npm run lint` | ESLint, règles d'architecture comprises |
| `npm run db:reset` | rejoue migrations + seed en local |
| `npm run db:push` | applique les migrations à distance |
| `npm run db:types` | régénère `database.types.ts` |

Après toute migration, régénérez les types : c'est le contrat entre le SQL et
le TypeScript.

---

## Déploiement

Vercel : importez le dépôt, ajoutez les variables d'environnement, déployez.
Renseignez `NEXT_PUBLIC_APP_URL` avec l'URL finale.

Sur mobile, ouvrez le site puis « Ajouter à l'écran d'accueil » : l'application
s'affiche en plein écran, sans barre d'adresse.
