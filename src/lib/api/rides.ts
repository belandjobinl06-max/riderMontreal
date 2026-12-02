import { supabase } from '../supabase';
import { friendlyError } from '../errors';
import { publicUrl, uploadFile } from '../storage';
import type { Ride, RideParticipant } from '../types';

const PROFILE = 'id, username, display_name, avatar_url, city, role, is_suspended';
const RIDE_SELECT = `id, created_by, group_id, title, description, starts_at, meeting_point,
  latitude, longitude, cover_url, participant_count, created_at,
  creator:profiles!rides_created_by_fkey(${PROFILE}),
  group:groups(id, name)`;

export async function listRides(viewerId: string, options: { limit?: number; groupId?: string } = {}): Promise<Ride[]> {
  let request = supabase
    .from('rides')
    .select(RIDE_SELECT)
    .gte('starts_at', new Date(Date.now() - 12 * 3600 * 1000).toISOString())
    .order('starts_at', { ascending: true })
    .limit(options.limit ?? 50);

  if (options.groupId) request = request.eq('group_id', options.groupId);

  const { data, error } = await request;
  if (error) throw new Error(friendlyError(error));

  const rides = (data ?? []) as unknown as Ride[];
  if (rides.length === 0) return [];

  const { data: participations } = await supabase
    .from('ride_participants')
    .select('ride_id')
    .eq('user_id', viewerId)
    .in('ride_id', rides.map((ride) => ride.id));

  const mine = new Set(((participations ?? []) as { ride_id: string }[]).map((row) => row.ride_id));
  return rides.map((ride) => ({ ...ride, is_participant: mine.has(ride.id) }));
}

export async function listMyRides(viewerId: string): Promise<Ride[]> {
  const { data: participations, error: partError } = await supabase
    .from('ride_participants')
    .select('ride_id')
    .eq('user_id', viewerId);
  if (partError) throw new Error(friendlyError(partError));

  const ids = ((participations ?? []) as { ride_id: string }[]).map((row) => row.ride_id);
  const { data: created, error: createdError } = await supabase
    .from('rides')
    .select(RIDE_SELECT)
    .eq('created_by', viewerId)
    .order('starts_at', { ascending: false })
    .limit(50);
  if (createdError) throw new Error(friendlyError(createdError));

  let joined: Ride[] = [];
  if (ids.length > 0) {
    const { data, error } = await supabase
      .from('rides')
      .select(RIDE_SELECT)
      .in('id', ids)
      .order('starts_at', { ascending: false })
      .limit(50);
    if (error) throw new Error(friendlyError(error));
    joined = (data ?? []) as unknown as Ride[];
  }

  const map = new Map<string, Ride>();
  for (const ride of [...((created ?? []) as unknown as Ride[]), ...joined]) {
    map.set(ride.id, { ...ride, is_participant: ids.includes(ride.id) || ride.created_by === viewerId });
  }
  return [...map.values()].sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
}

export async function getRide(rideId: string, viewerId: string): Promise<Ride | null> {
  const { data, error } = await supabase
    .from('rides')
    .select(RIDE_SELECT)
    .eq('id', rideId)
    .maybeSingle();
  if (error) throw new Error(friendlyError(error));
  if (!data) return null;

  const { data: participation } = await supabase
    .from('ride_participants')
    .select('ride_id')
    .eq('ride_id', rideId)
    .eq('user_id', viewerId)
    .maybeSingle();

  return { ...(data as unknown as Ride), is_participant: Boolean(participation) };
}

export type CreateRideInput = {
  createdBy: string;
  title: string;
  description: string;
  startsAt: string;
  meetingPoint: string;
  latitude?: number | null;
  longitude?: number | null;
  groupId?: string | null;
  coverUri?: string | null;
};

export async function createRide(input: CreateRideInput): Promise<Ride> {
  if (input.title.trim().length < 3) throw new Error('Donne un titre à la sortie (3 caractères minimum).');
  if (!input.meetingPoint.trim()) throw new Error('Indique un point de rencontre.');
  const startsAt = new Date(input.startsAt);
  if (Number.isNaN(startsAt.getTime())) throw new Error('Date et heure invalides.');
  if (startsAt.getTime() < Date.now() - 3600 * 1000) throw new Error('La sortie doit être planifiée dans le futur.');

  let coverUrl: string | null = null;
  if (input.coverUri) {
    const path = await uploadFile('sorties', input.createdBy, input.coverUri, 'image');
    coverUrl = publicUrl('sorties', path);
  }

  const { data, error } = await supabase
    .from('rides')
    .insert({
      created_by: input.createdBy,
      title: input.title.trim(),
      description: input.description.trim(),
      starts_at: startsAt.toISOString(),
      meeting_point: input.meetingPoint.trim(),
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      group_id: input.groupId ?? null,
      cover_url: coverUrl,
    })
    .select(RIDE_SELECT)
    .maybeSingle();

  if (error) throw new Error(friendlyError(error));
  if (!data) throw new Error('Sortie non créée.');
  return { ...(data as unknown as Ride), is_participant: true };
}

export async function updateRide(
  rideId: string,
  patch: Partial<Pick<Ride, 'title' | 'description' | 'starts_at' | 'meeting_point' | 'latitude' | 'longitude'>>,
): Promise<void> {
  const { error } = await supabase.from('rides').update(patch).eq('id', rideId);
  if (error) throw new Error(friendlyError(error));
}

export async function deleteRide(rideId: string): Promise<void> {
  const { error } = await supabase.from('rides').delete().eq('id', rideId);
  if (error) throw new Error(friendlyError(error));
}

export async function joinRide(rideId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('ride_participants')
    .insert({ ride_id: rideId, user_id: userId });
  if (error && error.code !== '23505') throw new Error(friendlyError(error));
}

export async function leaveRide(rideId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('ride_participants')
    .delete()
    .eq('ride_id', rideId)
    .eq('user_id', userId);
  if (error) throw new Error(friendlyError(error));
}

export async function listRideParticipants(rideId: string): Promise<RideParticipant[]> {
  const { data, error } = await supabase
    .from('ride_participants')
    .select(`ride_id, user_id, joined_at, profile:profiles!ride_participants_user_id_fkey(${PROFILE})`)
    .eq('ride_id', rideId)
    .order('joined_at', { ascending: true })
    .limit(300);
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as unknown as RideParticipant[];
}

export type { RideParticipant } from '../types';
