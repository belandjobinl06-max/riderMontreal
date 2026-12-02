import { supabase } from '../supabase';
import { friendlyError } from '../errors';
import { uploadFile, publicUrl } from '../storage';
import type { Profile, ProfileLite } from '../types';

const PROFILE_COLUMNS =
  'id, username, display_name, bio, city, avatar_url, role, is_suspended, suspended_reason, gps_sharing_enabled, deleted_at, created_at, updated_at';

export async function getProfileById(id: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(friendlyError(error));
  return (data as Profile) ?? null;
}

export async function getProfileByUsername(username: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .ilike('username', username)
    .maybeSingle();
  if (error) throw new Error(friendlyError(error));
  return (data as Profile) ?? null;
}

export async function updateMyProfile(
  id: string,
  patch: Partial<Pick<Profile, 'username' | 'display_name' | 'bio' | 'city' | 'avatar_url' | 'gps_sharing_enabled'>>,
): Promise<Profile> {
  const clean = { ...patch };
  if (clean.username) {
    clean.username = clean.username.trim().toLowerCase().replace(/[^a-z0-9._]/g, '');
    if (clean.username.length < 3) {
      throw new Error('Le nom d’utilisateur doit contenir au moins 3 caractères.');
    }
  }
  if (clean.bio && clean.bio.length > 400) {
    throw new Error('La biographie est limitée à 400 caractères.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(clean)
    .eq('id', id)
    .select(PROFILE_COLUMNS)
    .maybeSingle();
  if (error) throw new Error(friendlyError(error));
  if (!data) throw new Error('Profil introuvable.');
  return data as Profile;
}

export async function uploadAvatar(userId: string, uri: string): Promise<string> {
  const path = await uploadFile('avatars', userId, uri, 'image');
  return publicUrl('avatars', path);
}

export async function searchProfiles(query: string, limit = 25): Promise<ProfileLite[]> {
  const term = query.trim();
  let request = supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, city, role, is_suspended')
    .is('deleted_at', null)
    .eq('is_suspended', false)
    .limit(limit);

  if (term.length > 0) {
    request = request.or(`username.ilike.%${term}%,display_name.ilike.%${term}%,city.ilike.%${term}%`);
  }

  const { data, error } = await request;
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as ProfileLite[];
}

export async function listSuggestedProfiles(userId: string, limit = 12): Promise<ProfileLite[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, city, role, is_suspended')
    .neq('id', userId)
    .eq('is_suspended', false)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as ProfileLite[];
}

export async function isFollowing(followerId: string, followingId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('follows')
    .select('follower_id')
    .eq('follower_id', followerId)
    .eq('following_id', followingId)
    .maybeSingle();
  if (error) throw new Error(friendlyError(error));
  return Boolean(data);
}

export async function follow(followerId: string, followingId: string): Promise<void> {
  const { error } = await supabase
    .from('follows')
    .insert({ follower_id: followerId, following_id: followingId });
  if (error && error.code !== '23505') throw new Error(friendlyError(error));
}

export async function unfollow(followerId: string, followingId: string): Promise<void> {
  const { error } = await supabase
    .from('follows')
    .delete()
    .eq('follower_id', followerId)
    .eq('following_id', followingId);
  if (error) throw new Error(friendlyError(error));
}

export type ProfileStats = {
  posts: number;
  followers: number;
  following: number;
  vehicles: number;
  rides: number;
};

export async function getProfileStats(userId: string): Promise<ProfileStats> {
  const [posts, followers, following, vehicles, rides] = await Promise.all([
    supabase.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', userId),
    supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', userId),
    supabase.from('follows').select('following_id', { count: 'exact', head: true }).eq('follower_id', userId),
    supabase.from('vehicles').select('id', { count: 'exact', head: true }).eq('owner_id', userId),
    supabase.from('ride_participants').select('ride_id', { count: 'exact', head: true }).eq('user_id', userId),
  ]);

  return {
    posts: posts.count ?? 0,
    followers: followers.count ?? 0,
    following: following.count ?? 0,
    vehicles: vehicles.count ?? 0,
    rides: rides.count ?? 0,
  };
}

export async function listFollowers(userId: string): Promise<ProfileLite[]> {
  const { data, error } = await supabase
    .from('follows')
    .select('follower:profiles!follows_follower_id_fkey(id, username, display_name, avatar_url, city, role, is_suspended)')
    .eq('following_id', userId)
    .limit(200);
  if (error) throw new Error(friendlyError(error));
  return ((data ?? []) as unknown as { follower: ProfileLite | null }[])
    .map((row) => row.follower)
    .filter((p): p is ProfileLite => Boolean(p));
}

export async function listFollowing(userId: string): Promise<ProfileLite[]> {
  const { data, error } = await supabase
    .from('follows')
    .select('following:profiles!follows_following_id_fkey(id, username, display_name, avatar_url, city, role, is_suspended)')
    .eq('follower_id', userId)
    .limit(200);
  if (error) throw new Error(friendlyError(error));
  return ((data ?? []) as unknown as { following: ProfileLite | null }[])
    .map((row) => row.following)
    .filter((p): p is ProfileLite => Boolean(p));
}
