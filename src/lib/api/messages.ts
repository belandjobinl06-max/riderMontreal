import { supabase } from '../supabase';
import { friendlyError } from '../errors';
import { signedUrl, uploadFile } from '../storage';
import type { Conversation, Message, ProfileLite } from '../types';

const MEMBER_PROFILE =
  'id, username, display_name, avatar_url, city, role, is_suspended';

type MemberRow = {
  user_id: string;
  last_read_at: string;
  profile: ProfileLite | null;
};

/** Liste les conversations du membre avec dernier message et non-lus. */
export async function listConversations(viewerId: string): Promise<Conversation[]> {
  const { data: memberships, error: memberError } = await supabase
    .from('conversation_members')
    .select('conversation_id, last_read_at')
    .eq('user_id', viewerId);

  if (memberError) throw new Error(friendlyError(memberError));

  const rows = (memberships ?? []) as { conversation_id: string; last_read_at: string }[];
  if (rows.length === 0) return [];

  const ids = rows.map((row) => row.conversation_id);
  const readMap = new Map(rows.map((row) => [row.conversation_id, row.last_read_at]));

  const { data: conversations, error } = await supabase
    .from('conversations')
    .select(
      `id, created_by, last_message_at, created_at,
       conversation_members(user_id, last_read_at, profile:profiles!conversation_members_user_id_fkey(${MEMBER_PROFILE}))`,
    )
    .in('id', ids)
    .order('last_message_at', { ascending: false })
    .limit(100);

  if (error) throw new Error(friendlyError(error));

  const { data: lastMessages } = await supabase
    .from('messages')
    .select('conversation_id, content, sender_id, created_at, media_url')
    .in('conversation_id', ids)
    .order('created_at', { ascending: false })
    .limit(400);

  const latest = new Map<string, Message>();
  const unread = new Map<string, number>();
  for (const message of (lastMessages ?? []) as Message[]) {
    if (!latest.has(message.conversation_id)) latest.set(message.conversation_id, message);
    const lastRead = readMap.get(message.conversation_id);
    if (
      message.sender_id !== viewerId &&
      lastRead &&
      new Date(message.created_at).getTime() > new Date(lastRead).getTime()
    ) {
      unread.set(message.conversation_id, (unread.get(message.conversation_id) ?? 0) + 1);
    }
  }

  return ((conversations ?? []) as unknown as {
    id: string;
    created_by: string | null;
    last_message_at: string;
    created_at: string;
    conversation_members: MemberRow[];
  }[]).map((conversation) => {
    const members = (conversation.conversation_members ?? [])
      .map((member) => member.profile)
      .filter((profile): profile is ProfileLite => Boolean(profile));
    const last = latest.get(conversation.id);
    return {
      id: conversation.id,
      created_by: conversation.created_by,
      last_message_at: conversation.last_message_at,
      created_at: conversation.created_at,
      members,
      last_message: last
        ? {
            content: last.content,
            sender_id: last.sender_id,
            created_at: last.created_at,
            media_url: last.media_url,
          }
        : null,
      unread_count: unread.get(conversation.id) ?? 0,
    };
  });
}

export async function totalUnread(viewerId: string): Promise<number> {
  const conversations = await listConversations(viewerId);
  return conversations.reduce((sum, conversation) => sum + (conversation.unread_count ?? 0), 0);
}

export async function getOrCreateConversation(otherId: string): Promise<string> {
  const { data, error } = await supabase.rpc('get_or_create_conversation', { p_other: otherId });
  if (error) throw new Error(friendlyError(error));
  if (!data) throw new Error('Conversation indisponible.');
  return data as string;
}

export async function listMessages(conversationId: string, limit = 200): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select(
      `id, conversation_id, sender_id, content, media_url, created_at,
       sender:profiles!messages_sender_id_fkey(${MEMBER_PROFILE})`,
    )
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(limit);
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as unknown as Message[];
}

export async function sendMessage(
  conversationId: string,
  senderId: string,
  content: string,
  mediaUri?: string | null,
): Promise<Message> {
  const clean = content.trim();
  if (!clean && !mediaUri) throw new Error('Écris un message avant d’envoyer.');
  if (clean.length > 2000) throw new Error('Le message est limité à 2000 caractères.');

  let mediaPath: string | null = null;
  if (mediaUri) {
    mediaPath = await uploadFile('messages', conversationId, mediaUri, 'image');
  }

  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      content: clean,
      media_url: mediaPath,
    })
    .select(
      `id, conversation_id, sender_id, content, media_url, created_at,
       sender:profiles!messages_sender_id_fkey(${MEMBER_PROFILE})`,
    )
    .maybeSingle();

  if (error) throw new Error(friendlyError(error));
  if (!data) throw new Error('Message non envoyé.');
  return data as unknown as Message;
}

export async function markConversationRead(conversationId: string): Promise<void> {
  const { error } = await supabase.rpc('mark_conversation_read', { p_conversation: conversationId });
  if (error) throw new Error(friendlyError(error));
}

/** URL affichable pour une photo de message (bucket privé, URL signée). */
export async function messageMediaUrl(path?: string | null): Promise<string | null> {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const url = await signedUrl('messages', path, 3600);
  return url || null;
}

/** Temps réel : nouveaux messages d'une conversation. */
export function subscribeToConversation(conversationId: string, onChange: () => void) {
  const channel = supabase
    .channel(`conversation-${conversationId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

/** Temps réel : liste des conversations (nouveaux messages entrants). */
export function subscribeToConversationList(userId: string, onChange: () => void) {
  const channel = supabase
    .channel(`conversations-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'messages' },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function otherMember(conversation: Conversation, viewerId: string): ProfileLite | null {
  return conversation.members.find((member) => member.id !== viewerId) ?? null;
}
