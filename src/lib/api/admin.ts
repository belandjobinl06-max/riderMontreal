import { supabase } from '../supabase';
import { friendlyError } from '../errors';
import type { Profile, Report, ReportStatus, UserRole } from '../types';

const PROFILE = 'id, username, display_name, bio, city, avatar_url, role, is_suspended, suspended_reason, created_at';

export type AdminStats = {
  members: number;
  posts: number;
  groups: number;
  openReports: number;
  liveRiders: number;
};

export async function getAdminStats(): Promise<AdminStats> {
  const [members, posts, groups, reports, live] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('posts').select('id', { count: 'exact', head: true }),
    supabase.from('groups').select('id', { count: 'exact', head: true }),
    supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'ouvert'),
    supabase.from('live_locations').select('user_id', { count: 'exact', head: true }).eq('is_visible', true),
  ]);

  return {
    members: members.count ?? 0,
    posts: posts.count ?? 0,
    groups: groups.count ?? 0,
    openReports: reports.count ?? 0,
    liveRiders: live.count ?? 0,
  };
}

export async function listMembers(query = '', limit = 60): Promise<Profile[]> {
  let request = supabase
    .from('profiles')
    .select(PROFILE)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (query.trim()) {
    request = request.or(`username.ilike.%${query.trim()}%,display_name.ilike.%${query.trim()}%,city.ilike.%${query.trim()}%`);
  }

  const { data, error } = await request;
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as Profile[];
}

export async function setMemberSuspension(
  userId: string,
  suspended: boolean,
  reason?: string,
): Promise<void> {
  const { error } = await supabase.rpc('admin_set_suspension', {
    p_user: userId,
    p_suspended: suspended,
    p_reason: reason ?? null,
  });
  if (error) throw new Error(friendlyError(error));
}

export async function setMemberRole(userId: string, role: UserRole): Promise<void> {
  const { error } = await supabase.rpc('admin_set_role', { p_user: userId, p_role: role });
  if (error) throw new Error(friendlyError(error));
}

export async function deleteMemberAccount(userId: string): Promise<void> {
  // Suppression réelle du compte : réservée aux administrateurs par RLS.
  const { error } = await supabase.from('profiles').delete().eq('id', userId);
  if (error) throw new Error(friendlyError(error));
}

export async function listReports(status?: ReportStatus): Promise<Report[]> {
  let request = supabase
    .from('reports')
    .select(`id, reporter_id, target_type, target_id, reason, details, status, resolved_by, resolved_at, created_at,
      reporter:profiles!reports_reporter_id_fkey(id, username, display_name, avatar_url, city, role, is_suspended)`)
    .order('created_at', { ascending: false })
    .limit(100);

  if (status) request = request.eq('status', status);

  const { data, error } = await request;
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as unknown as Report[];
}

export async function resolveReport(reportId: string, status: ReportStatus): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase
    .from('reports')
    .update({
      status,
      resolved_by: auth.user?.id ?? null,
      resolved_at: new Date().toISOString(),
    })
    .eq('id', reportId);
  if (error) throw new Error(friendlyError(error));
}

export async function moderatePost(postId: string, hidden: boolean): Promise<void> {
  const { error } = await supabase.rpc('admin_moderate_post', { p_post: postId, p_hidden: hidden });
  if (error) throw new Error(friendlyError(error));
}

export async function deletePostAsModerator(postId: string): Promise<void> {
  const { error } = await supabase.from('posts').delete().eq('id', postId);
  if (error) throw new Error(friendlyError(error));
}

export async function listPostsForModeration(limit = 50): Promise<
  { id: string; content: string; created_at: string; is_hidden: boolean; author: { username: string; display_name: string | null } | null }[]
> {
  const { data, error } = await supabase
    .from('posts')
    .select('id, content, created_at, is_hidden, author:profiles!posts_author_id_fkey(username, display_name)')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as unknown as {
    id: string;
    content: string;
    created_at: string;
    is_hidden: boolean;
    author: { username: string; display_name: string | null } | null;
  }[];
}

export async function listGroupsForModeration(limit = 50): Promise<
  { id: string; name: string; member_count: number; created_at: string; is_private: boolean }[]
> {
  const { data, error } = await supabase
    .from('groups')
    .select('id, name, member_count, created_at, is_private')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as {
    id: string;
    name: string;
    member_count: number;
    created_at: string;
    is_private: boolean;
  }[];
}

export async function deleteGroupAsAdmin(groupId: string): Promise<void> {
  const { error } = await supabase.from('groups').delete().eq('id', groupId);
  if (error) throw new Error(friendlyError(error));
}
