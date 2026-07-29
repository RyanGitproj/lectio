import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

export default [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // Règle d'architecture : les couches hautes ne parlent pas à la base.
    // Seuls core/services franchit la frontière vers data/.
    files: ['src/app/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
    ignores: ['src/app/**/*.d.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['@/data/repositories/*', '@/data/supabase/server'],
          message:
            "Passez par @/core/services. Les pages et composants ne parlent pas aux dépôts.",
        }],
      }],
    },
  },
  {
    // Le domaine est pur : ni framework, ni base de données.
    files: ['src/core/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['@/data/*', '@/app/*', '@/components/*', 'next/*', '@supabase/*'],
          message: 'La couche domaine ne dépend d\'aucune infrastructure.',
        }],
      }],
    },
  },
  { ignores: ['.next/**', 'node_modules/**', 'src/data/supabase/database.types.ts'] },
];
