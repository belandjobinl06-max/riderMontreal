import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const rawUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const rawKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/**
 * L'application refuse de prétendre fonctionner sans base de données.
 * Si les clés publiques Supabase ne sont pas fournies, un écran de
 * configuration s'affiche et aucune donnée factice n'est présentée.
 */
export const isSupabaseConfigured =
  /^https?:\/\/.+/.test(rawUrl) && rawKey.length > 20;

export const supabase: SupabaseClient = createClient(
  isSupabaseConfigured ? rawUrl : 'https://configuration-requise.supabase.co',
  isSupabaseConfigured ? rawKey : 'cle-publique-non-configuree',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
      flowType: 'pkce',
    },
    global: {
      headers: { 'x-application-name': 'rider-montreal' },
    },
  },
);

// Rafraîchit le jeton quand l'application revient au premier plan (natif).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
