'use client';
import { createBrowserClient } from '@supabase/ssr';
import { env } from '@/lib/env.public';
import type { Database } from './database.types';

let instance: ReturnType<typeof createBrowserClient<Database>> | null = null;

/** Singleton : plusieurs instances dupliqueraient les écouteurs de session. */
export function createClient() {
  instance ??= createBrowserClient<Database>(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);
  return instance;
}
