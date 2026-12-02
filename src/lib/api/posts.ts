import { supabase } from '../supabase';
import { friendlyError } from '../errors';
import { publicUrl, uploadFile } from '../storage';
import type { Comment, MediaType, Post } from '../types';

const POST_SELECT = `
  id, author_id, content, media_url, media_type, group_id, ride_id,
  like_count, comment_count, is_hidden, created_at,
  author:profiles!posts_author_id_fkey(id, username, display_name, avatar_url, city, role, is_suspended),
  group:groups(id, name)
`;

const COMMENT_SELECT = `
  id, post_id, author_id, content, is_hidden, created_at,
  author:profiles!comments_author_id_fkey(id, username, display_name, avatar_url, city, role, is_suspended)
`;

export type FeedOptions = {
  limit?: number;
  authorId?: string;
  groupId?: string;
  rideId?: string;
  /** Ne garder que les publications des membres suivis (+ soi-même). */
  followingOf?: string;
  includeHidden?: boolean;
};

export async function listFeed(viewerId: string, options: FeedOptions = {}): Promise<Post[]> {
  const { limit = 25, authorId, groupId, rideId, followingOf } = options;

  let request = supabase
    .from('posts')
    .select(POST_SELECT)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (followingOf) {
    const { data: followingRows, error: followError } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', followingOf);
    if (followError) throw new Error(friendlyError(followError));
    const ids = ((followingRows ?? []) as { following_id: string }[]).map((row) => row.following_id);
    if (ids.length === 0) return [];
    request = request.in('author_id', [...ids, followingOf]);
  }
  if (authorId) request = request.eq('author_id', authorId);
  if (groupId) request = request.eq('group_id', groupId);
  if (rideId) request = request.eq('ride_id', rideId);

  const { data, error } = await request;
  if (error) throw new Error(friendlyError(error));

  const posts = (data ?? []) as unknown as Post[];
  if (posts.length === 0) return [];

  const { data: likes } = await supabase
    .from('post_likes')
    .select('post_id')
    .eq('user_id', viewerId)
    .in('post_id', posts.map((post) => post.id));

  const liked = new Set((likes ?? []).map((row) => (row as { post_id: string }).post_id));
  return posts.map((post) => ({ ...post, liked_by_me: liked.has(post.id) }));
}

export async function getPost(viewerId: string, postId: string): Promise<Post | null> {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('id', postId)
    .maybeSingle();
  if (error) throw new Error(friendlyError(error));
  if (!data) return null;

  const post = data as unknown as Post;
  const { data: like } = await supabase
    .from('post_likes')
    .select('post_id')
    .eq('user_id', viewerId)
    .eq('post_id', postId)
    .maybeSingle();

  return { ...post, liked_by_me: Boolean(like) };
}

export type CreatePostInput = {
  authorId: string;
  content: string;
  mediaUri?: string | null;
  mediaType?: MediaType | null;
  groupId?: string | null;
  rideId?: string | null;
};

export async function createPost(input: CreatePostInput): Promise<Post> {
  const { authorId, content, mediaUri, mediaType, groupId, rideId } = input;

  if (!content.trim() && !mediaUri) {
    throw new Error('Ajoute du texte ou un média avant de publier.');
  }
  if (content.length > 2000) {
    throw new Error('La publication est limitée à 2000 caractères.');
  }

  let mediaUrl: string | null = null;
  if (mediaUri) {
    const path = await uploadFile('publications', authorId, mediaUri, mediaType === 'video' ? 'video' : 'image');
    mediaUrl = publicUrl('publications', path);
  }

  const { data, error } = await supabase
    .from('posts')
    .insert({
      author_id: authorId,
      content: content.trim(),
      media_url: mediaUrl,
      media_type: mediaUri ? mediaType ?? 'image' : null,
      group_id: groupId ?? null,
      ride_id: rideId ?? null,
    })
    .select(POST_SELECT)
    .maybeSingle();

  if (error) throw new Error(friendlyError(error));
  if (!data) throw new Error('Publication non enregistrée.');
  return data as unknown as Post;
}

export async function deletePost(postId: string): Promise<void> {
  const { error } = await supabase.from('posts').delete().eq('id', postId);
  if (error) throw new Error(friendlyError(error));
}

export async function toggleLike(
  postId: string,
  userId: string,
  currentlyLiked: boolean,
): Promise<{ liked: boolean; likeCount: number }> {
  if (currentlyLiked) {
    const { error } = await supabase
      .from('post_likes')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', userId);
    if (error) throw new Error(friendlyError(error));
  } else {
    const { error } = await supabase
      .from('post_likes')
      .insert({ post_id: postId, user_id: userId });
    if (error && error.code !== '23505') throw new Error(friendlyError(error));
  }

  const { data } = await supabase
    .from('posts')
    .select('like_count')
    .eq('id', postId)
    .maybeSingle();

  return {
    liked: !currentlyLiked,
    likeCount: (data as { like_count: number } | null)?.like_count ?? 0,
  };
}

export async function listComments(postId: string): Promise<Comment[]> {
  const { data, error } = await supabase
    .from('comments')
    .select(COMMENT_SELECT)
    .eq('post_id', postId)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as unknown as Comment[];
}

export async function addComment(postId: string, authorId: string, content: string): Promise<Comment> {
  const clean = content.trim();
  if (!clean) throw new Error('Écris un commentaire avant d’envoyer.');
  if (clean.length > 800) throw new Error('Le commentaire est limité à 800 caractères.');

  const { data, error } = await supabase
    .from('comments')
    .insert({ post_id: postId, author_id: authorId, content: clean })
    .select(COMMENT_SELECT)
    .maybeSingle();
  if (error) throw new Error(friendlyError(error));
  if (!data) throw new Error('Commentaire non enregistré.');
  return data as unknown as Comment;
}

export async function deleteComment(commentId: string): Promise<void> {
  const { error } = await supabase.from('comments').delete().eq('id', commentId);
  if (error) throw new Error(friendlyError(error));
}

export async function reportContent(input: {
  reporterId: string;
  targetType: 'publication' | 'commentaire' | 'profil' | 'groupe' | 'message';
  targetId: string;
  reason: string;
  details?: string;
}): Promise<void> {
  const { error } = await supabase.from('reports').insert({
    reporter_id: input.reporterId,
    target_type: input.targetType,
    target_id: input.targetId,
    reason: input.reason,
    details: input.details ?? '',
  });
  if (error) throw new Error(friendlyError(error));
}

/** Abonnement temps réel aux nouvelles publications du fil. */
export function subscribeToFeed(onChange: () => void) {
  const channel = supabase
    .channel('feed-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'post_likes' }, onChange)
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
