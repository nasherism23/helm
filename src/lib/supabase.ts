/**
 * Supabase client — the only place in the app that talks to Supabase.
 *
 * Loaded lazily via `getSupabase()` so the app boots without a network
 * dependency: the free tier is local-first (expo-sqlite), and Supabase
 * only comes online when the user opts into sync/upgrade. Callers that
 * don't need the backend never touch this module.
 *
 * Config comes from `EXPO_PUBLIC_SUPABASE_URL` and
 * `EXPO_PUBLIC_SUPABASE_ANON_KEY` at build time (see `.env.example`).
 * The anon key is safe to ship — row-level security is what guards data.
 *
 * Auth persistence uses AsyncStorage on device; sessions survive app
 * restarts so a paid user isn't asked to sign in every launch.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

let cached: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (cached) return cached;
  if (!url || !anonKey) {
    throw new Error(
      'Supabase env not configured — set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env',
    );
  }
  cached = createClient(url, anonKey, {
    auth: {
      storage: AsyncStorage,
      // Sessions live on-device; no URL-based callback flow to detect.
      // The paid tier doesn't use OAuth today — we upgrade an existing
      // client-generated identity into a real account at purchase time.
      detectSessionInUrl: false,
      autoRefreshToken: true,
      persistSession: true,
    },
  });
  return cached;
}

/** Test-only: drop the cached client so the next call re-creates one. */
export function __resetSupabaseCacheForTests(): void {
  cached = null;
}
