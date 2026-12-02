import { supabase } from '../supabase';
import { friendlyError } from '../errors';
import type { LiveLocation } from '../types';

const PROFILE = 'id, username, display_name, avatar_url, city, role, is_suspended';

export type LocationInput = {
  latitude: number;
  longitude: number;
  heading?: number | null;
  speedKmh?: number | null;
  accuracyM?: number | null;
  /** Durée de partage temporaire en minutes (null = jusqu'à désactivation). */
  expiresInMinutes?: number | null;
};

/**
 * Publie la position du membre. Le partage n'a lieu que si le membre
 * l'a explicitement activé : la politique RLS refuse sinon l'écriture.
 */
export async function shareMyLocation(userId: string, input: LocationInput): Promise<void> {
  const expiresAt = input.expiresInMinutes
    ? new Date(Date.now() + input.expiresInMinutes * 60_000).toISOString()
    : null;

  const { error } = await supabase.from('live_locations').upsert(
    {
      user_id: userId,
      latitude: input.latitude,
      longitude: input.longitude,
      heading: input.heading ?? null,
      speed_kmh: input.speedKmh ?? null,
      accuracy_m: input.accuracyM ?? null,
      is_visible: true,
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) throw new Error(friendlyError(error));
}

/** Active ou coupe le partage GPS du profil. Couper supprime la position. */
export async function setGpsSharing(userId: string, enabled: boolean): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ gps_sharing_enabled: enabled })
    .eq('id', userId);
  if (error) throw new Error(friendlyError(error));

  if (!enabled) {
    await stopSharingLocation(userId);
  }
}

export async function stopSharingLocation(userId: string): Promise<void> {
  const { error } = await supabase.from('live_locations').delete().eq('user_id', userId);
  if (error) throw new Error(friendlyError(error));
}

export async function listVisibleRiders(): Promise<LiveLocation[]> {
  const { data, error } = await supabase
    .from('live_locations')
    .select(`user_id, latitude, longitude, heading, speed_kmh, accuracy_m, is_visible, expires_at, updated_at,
      profile:profiles!live_locations_user_id_fkey(${PROFILE})`)
    .eq('is_visible', true)
    .order('updated_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(friendlyError(error));

  const now = Date.now();
  return ((data ?? []) as unknown as LiveLocation[]).filter(
    (location) => !location.expires_at || new Date(location.expires_at).getTime() > now,
  );
}

/** Temps réel : mouvements des riders qui partagent leur position. */
export function subscribeToLiveRiders(onChange: () => void) {
  const channel = supabase
    .channel('live-riders')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'live_locations' }, onChange)
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

/** Durée restante lisible pour un partage temporaire. */
export function sharingTimeLeft(location: LiveLocation): string | null {
  if (!location.expires_at) return null;
  const ms = new Date(location.expires_at).getTime() - Date.now();
  if (ms <= 0) return 'expiré';
  const minutes = Math.ceil(ms / 60_000);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.ceil(minutes / 60)} h`;
}
