import { supabase } from '../supabase';
import { friendlyError } from '../errors';
import { publicUrl, uploadFile } from '../storage';
import type { Group, GroupMember, GroupMessage, ProfileLite } from '../types';

const PROFILE = 'id, username, display_name, avatar_url, city, role, is_suspended';
const GROUP_SELECT = `id, owner_id, name, description, city, cover_url, is_private, member_count, created_at,
  owner:profiles!groups_owner_id_fkey(${PROFILE})`;

export async function listGroups(viewerId: string, query = ''): Promise<Group[]> {
  let request = supabase
    .from('groups')
    .select(GROUP_SELECT)
    .order('member_count', { ascending: false })
    .limit(60);

  if (query.trim()) {
    request = request.or(`name.ilike.%${query.trim()}%,city.ilike.%${query.trim()}%,description.ilike.%${query.trim()}%`);
  }

  const { data, error } = await request;
  if (error) throw new Error(friendlyError(error));

  const groups = (data ?? []) as unknown as Group[];
  if (groups.length === 0) return [];

  const { data: memberships } = await supabase
    .from('group_members')
    .select('group_id, role')
    .eq('user_id', viewerId)
    .in('group_id', groups.map((group) => group.id));

  const mine = new Map(
    ((memberships ?? []) as { group_id: string; role: Group['my_role'] }[]).map((row) => [row.group_id, row.role]),
  );

  return groups.map((group) => ({
    ...group,
    is_member: mine.has(group.id),
    my_role: mine.get(group.id) ?? null,
  }));
}

export async function listMyGroups(viewerId: string): Promise<Group[]> {
  const { data: memberships, error: memberError } = await supabase
    .from('group_members')
    .select('group_id, role')
    .eq('user_id', viewerId);
  if (memberError) throw new Error(friendlyError(memberError));

  const rows = (memberships ?? []) as { group_id: string; role: Group['my_role'] }[];
  if (rows.length === 0) return [];

  const { data, error } = await supabase
    .from('groups')
    .select(GROUP_SELECT)
    .in('id', rows.map((row) => row.group_id))
    .order('member_count', { ascending: false });
  if (error) throw new Error(friendlyError(error));

  const roleMap = new Map(rows.map((row) => [row.group_id, row.role]));
  return ((data ?? []) as unknown as Group[]).map((group) => ({
    ...group,
    is_member: true,
    my_role: roleMap.get(group.id) ?? null,
  }));
}

export async function getGroup(groupId: string, viewerId: string): Promise<Group | null> {
  const { data, error } = await supabase
    .from('groups')
    .select(GROUP_SELECT)
    .eq('id', groupId)
    .maybeSingle();
  if (error) throw new Error(friendlyError(error));
  if (!data) return null;

  const group = data as unknown as Group;
  const { data: membership } = await supabase
    .from('group_members')
    .select('role')
    .eq('group_id', groupId)
    .eq('user_id', viewerId)
    .maybeSingle();

  return {
    ...group,
    is_member: Boolean(membership),
    my_role: (membership as { role: Group['my_role'] } | null)?.role ?? null,
  };
}

export type CreateGroupInput = {
  ownerId: string;
  name: string;
  description: string;
  city: string;
  isPrivate: boolean;
  coverUri?: string | null;
};

export async function createGroup(input: CreateGroupInput): Promise<Group> {
  if (input.name.trim().length < 3) throw new Error('Le nom du groupe doit contenir au moins 3 caractères.');

  let coverUrl: string | null = null;
  if (input.coverUri) {
    const path = await uploadFile('groupes', input.ownerId, input.coverUri, 'image');
    coverUrl = publicUrl('groupes', path);
  }

  const { data, error } = await supabase
    .from('groups')
    .insert({
      owner_id: input.ownerId,
      name: input.name.trim(),
      description: input.description.trim(),
      city: input.city.trim() || 'Montréal',
      is_private: input.isPrivate,
      cover_url: coverUrl,
    })
    .select(GROUP_SELECT)
    .maybeSingle();

  if (error) throw new Error(friendlyError(error));
  if (!data) throw new Error('Groupe non créé.');
  return { ...(data as unknown as Group), is_member: true, my_role: 'proprietaire' };
}

export async function updateGroup(
  groupId: string,
  patch: Partial<Pick<Group, 'name' | 'description' | 'city' | 'is_private'>>,
): Promise<void> {
  const { error } = await supabase.from('groups').update(patch).eq('id', groupId);
  if (error) throw new Error(friendlyError(error));
}

export async function joinGroup(groupId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('group_members')
    .insert({ group_id: groupId, user_id: userId, role: 'membre' });
  if (error && error.code !== '23505') throw new Error(friendlyError(error));
}

export async function leaveGroup(groupId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', userId);
  if (error) throw new Error(friendlyError(error));
}

export async function deleteGroup(groupId: string): Promise<void> {
  const { error } = await supabase.from('groups').delete().eq('id', groupId);
  if (error) throw new Error(friendlyError(error));
}

export async function listGroupMembers(groupId: string): Promise<GroupMember[]> {
  const { data, error } = await supabase
    .from('group_members')
    .select(`group_id, user_id, role, joined_at, profile:profiles!group_members_user_id_fkey(${PROFILE})`)
    .eq('group_id', groupId)
    .order('joined_at', { ascending: true })
    .limit(300);
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as unknown as GroupMember[];
}

export async function inviteToGroup(groupId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('group_members')
    .insert({ group_id: groupId, user_id: userId, role: 'membre' });
  if (error && error.code !== '23505') throw new Error(friendlyError(error));
}

export async function listGroupMessages(groupId: string): Promise<GroupMessage[]> {
  const { data, error } = await supabase
    .from('group_messages')
    .select(`id, group_id, sender_id, content, media_url, created_at,
      sender:profiles!group_messages_sender_id_fkey(${PROFILE})`)
    .eq('group_id', groupId)
    .order('created_at', { ascending: true })
    .limit(300);
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as unknown as GroupMessage[];
}

export async function sendGroupMessage(
  groupId: string,
  senderId: string,
  content: string,
  mediaUri?: string | null,
): Promise<GroupMessage> {
  const clean = content.trim();
  if (!clean && !mediaUri) throw new Error('Écris un message avant d’envoyer.');

  let mediaUrl: string | null = null;
  if (mediaUri) {
    const path = await uploadFile('groupes', senderId, mediaUri, 'image');
    mediaUrl = publicUrl('groupes', path);
  }

  const { data, error } = await supabase
    .from('group_messages')
    .insert({ group_id: groupId, sender_id: senderId, content: clean, media_url: mediaUrl })
    .select(`id, group_id, sender_id, content, media_url, created_at,
      sender:profiles!group_messages_sender_id_fkey(${PROFILE})`)
    .maybeSingle();
  if (error) throw new Error(friendlyError(error));
  if (!data) throw new Error('Message non envoyé.');
  return data as unknown as GroupMessage;
}

export function subscribeToGroup(groupId: string, onChange: () => void) {
  const channel = supabase
    .channel(`group-${groupId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'group_messages', filter: `group_id=eq.${groupId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function memberProfiles(members: GroupMember[]): ProfileLite[] {
  return members.map((member) => member.profile).filter((p): p is ProfileLite => Boolean(p));
}

export type { GroupMember } from '../types';
