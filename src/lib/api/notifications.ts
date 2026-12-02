import { supabase } from '../supabase';
import { friendlyError } from '../errors';
import type { NotificationRow } from '../types';

const SELECT = `id, user_id, actor_id, type, title, body, entity_type, entity_id, is_read, created_at,
  actor:profiles!notifications_actor_id_fkey(id, username, display_name, avatar_url, city, role, is_suspended)`;

export async function listNotifications(userId: string, limit = 60): Promise<NotificationRow[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select(SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as unknown as NotificationRow[];
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error) throw new Error(friendlyError(error));
  return count ?? 0;
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) throw new Error(friendlyError(error));
}

export async function markAllNotificationsRead(): Promise<void> {
  const { error } = await supabase.rpc('mark_all_notifications_read');
  if (error) throw new Error(friendlyError(error));
}

export async function deleteNotification(id: string): Promise<void> {
  const { error } = await supabase.from('notifications').delete().eq('id', id);
  if (error) throw new Error(friendlyError(error));
}

export function subscribeToNotifications(userId: string, onChange: () => void) {
  const channel = supabase
    .channel(`notifications-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export const NOTIFICATION_LABELS: Record<string, string> = {
  message: 'Message',
  commentaire: 'Commentaire',
  abonne: 'Nouvel abonné',
  invitation_groupe: 'Invitation',
  nouvelle_sortie: 'Nouvelle sortie',
  participation_sortie: 'Sortie',
  moderation: 'Modération',
  systeme: 'Système',
};
