/**
 * Variables lisibles par le navigateur. Séparé de env.ts qui importe
 * server-only : les importer ensemble ferait échouer le build côté client.
 * Next remplace ces expressions à la compilation, elles ne peuvent pas
 * être lues dynamiquement.
 */
function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`${name} est absente. Copiez .env.example vers .env.local.`);
  return value;
}

export const env = {
  SUPABASE_URL: required('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL),
  SUPABASE_ANON_KEY: required(
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  ),
} as const;
