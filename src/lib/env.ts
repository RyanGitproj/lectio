import 'server-only';
import { z } from 'zod';

/**
 * Validation de la configuration au démarrage. Une variable manquante casse
 * le build plutôt que la première requête d'un utilisateur.
 */
const schema = z.object({
  SUPABASE_URL: z
    .string({ required_error: 'absente.' })
    .url('doit être une URL complète, https comprise.'),
  SUPABASE_ANON_KEY: z
    .string({ required_error: 'absente.' })
    .min(20, 'semble tronquée.'),
  OPENROUTER_API_KEY: z.string().optional(),
  // Liste ordonnée, séparée par des virgules. Les modèles gratuits tournent
  // sur des pools partagés régulièrement saturés : OpenRouter bascule sur le
  // suivant quand le premier refuse (429).
  OPENROUTER_MODELS: z
    .string()
    .default('google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free')
    .transform((value) => value.split(',').map((model) => model.trim()).filter(Boolean))
    .pipe(z.array(z.string()).nonempty('OPENROUTER_MODELS ne peut pas être vide.')),
  APP_URL: z.string().url().default('http://localhost:3000'),
});

const parsed = schema.safeParse({
  SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
  OPENROUTER_MODELS: process.env.OPENROUTER_MODELS,
  APP_URL: process.env.NEXT_PUBLIC_APP_URL,
});

/**
 * Les clés du schéma sont internes ; l'erreur doit nommer la variable telle
 * qu'elle est écrite dans l'environnement, seule chose que l'on peut corriger.
 */
const ENV_NAME: Record<string, string> = {
  SUPABASE_URL: 'NEXT_PUBLIC_SUPABASE_URL',
  SUPABASE_ANON_KEY: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  OPENROUTER_API_KEY: 'OPENROUTER_API_KEY',
  OPENROUTER_MODELS: 'OPENROUTER_MODELS',
  APP_URL: 'NEXT_PUBLIC_APP_URL',
};

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => {
      const key = String(issue.path[0]);
      return `  - ${ENV_NAME[key] ?? key} : ${issue.message}`;
    })
    .join('\n');

  throw new Error(
    'Configuration incomplète.\n' +
      'En local : copiez .env.example vers .env.local.\n' +
      "En hébergé (Vercel) : renseignez ces variables dans les réglages du projet, " +
      'puis relancez le déploiement.\n' +
      details,
  );
}

export const env = parsed.data;

/** Le tuteur est optionnel : sans clé, l'interface le masque proprement. */
export const isTutorEnabled = Boolean(env.OPENROUTER_API_KEY);
