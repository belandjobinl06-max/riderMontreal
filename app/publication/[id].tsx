import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  Avatar,
  Button,
  Card,
  Divider,
  ErrorView,
  Input,
  LoadingView,
  Screen,
} from '../../src/components/ui';
import { MediaView } from '../../src/components/MediaView';
import { useAuth } from '../../src/lib/auth';
import {
  addComment,
  deleteComment,
  deletePost,
  getPost,
  listComments,
  reportContent,
  toggleLike,
} from '../../src/lib/api/posts';
import { friendlyError } from '../../src/lib/errors';
import { displayName, formatTimeAgo } from '../../src/lib/format';
import { colors, fonts, radius, spacing } from '../../src/lib/theme';
import type { Comment, Post } from '../../src/lib/types';

export default function PublicationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, profile, isAdmin, isModerator } = useAuth();
  const userId = session?.user.id ?? '';
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const [found, list] = await Promise.all([getPost(userId, id), listComments(id)]);
      setPost(found);
      setComments(list);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [id, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function like() {
    if (!post) return;
    const liked = Boolean(post.liked_by_me);
    setPost({ ...post, liked_by_me: !liked, like_count: Math.max(0, post.like_count + (liked ? -1 : 1)) });
    try {
      await toggleLike(post.id, userId, liked);
    } catch (err) {
      Alert.alert('Réaction', friendlyError(err));
      await load();
    }
  }

  async function submitComment() {
    const content = draft.trim();
    if (!content || !post) return;
    setSending(true);
    try {
      await addComment(post.id, userId, content);
      setDraft('');
      await load();
    } catch (err) {
      Alert.alert('Commentaire', friendlyError(err));
    } finally {
      setSending(false);
    }
  }

  async function removePost() {
    if (!post) return;
    Alert.alert('Supprimer', 'Cette publication sera supprimée définitivement.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              if (post.author_id === userId) {
                await deletePost(post.id);
              } else {
                await reportContent({
                  reporterId: userId,
                  targetType: 'publication',
                  targetId: post.id,
                  reason: 'Signalement modérateur',
                  details: 'Suppression demandée depuis la fiche de la publication',
                });
              }
              router.back();
            } catch (err) {
              Alert.alert('Suppression', friendlyError(err));
            }
          })();
        },
      },
    ]);
  }

  function removeComment(comment: Comment) {
    Alert.alert('Commentaire', 'Supprimer ce commentaire ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteComment(comment.id);
              await load();
            } catch (err) {
              Alert.alert('Commentaire', friendlyError(err));
            }
          })();
        },
      },
    ]);
  }

  if (loading) {
    return (
      <Screen>
        <LoadingView label="Chargement de la publication…" />
      </Screen>
    );
  }

  if (error || !post) {
    return (
      <Screen>
        <ErrorView message={error ?? 'Publication introuvable.'} onRetry={() => void load()} />
      </Screen>
    );
  }

  const canModerate = isAdmin || isModerator;

  return (
    <Screen refreshing={false} onRefresh={() => void load()}>
      <Card style={{ gap: spacing.sm }}>
        <Pressable
          style={styles.authorRow}
          onPress={() => router.push(`/profil/${post.author?.username ?? ''}`)}
          disabled={!post.author?.username}
        >
          <Avatar uri={post.author?.avatar_url} name={displayName(post.author)} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={styles.author}>{displayName(post.author)}</Text>
            <Text style={styles.meta}>
              @{post.author?.username} · {formatTimeAgo(post.created_at)}
            </Text>
          </View>
          <Pressable
            onPress={() => void removePost()}
            accessibilityLabel="Supprimer la publication"
            hitSlop={10}
            style={styles.iconBtn}
          >
            <Ionicons name="ellipsis-horizontal" size={16} color={colors.textMuted} />
          </Pressable>
        </Pressable>

        {post.content ? <Text style={styles.content}>{post.content}</Text> : null}
        {post.media_url ? (
          <MediaView uri={post.media_url} type={post.media_type} style={styles.media} />
        ) : null}

        <View style={styles.actions}>
          <Pressable style={styles.actionBtn} onPress={() => void like()} accessibilityLabel="Aimer">
            <Ionicons
              name={post.liked_by_me ? 'flame' : 'flame-outline'}
              size={18}
              color={post.liked_by_me ? colors.redBright : colors.textMuted}
            />
            <Text style={[styles.actionText, post.liked_by_me && { color: colors.redBright }]}>
              {post.like_count}
            </Text>
          </Pressable>
          <View style={styles.actionBtn}>
            <Ionicons name="chatbubble-outline" size={17} color={colors.textMuted} />
            <Text style={styles.actionText}>{post.comment_count}</Text>
          </View>
        </View>
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Text style={styles.sectionTitle}>Commentaires ({comments.length})</Text>
        <Divider />
        {comments.length === 0 ? (
          <Text style={styles.empty}>Sois le premier à commenter cette publication.</Text>
        ) : (
          comments.map((comment) => (
            <View key={comment.id} style={styles.commentRow}>
              <Avatar uri={comment.author?.avatar_url} name={displayName(comment.author)} size={32} />
              <View style={{ flex: 1 }}>
                <Text style={styles.commentAuthor}>
                  {displayName(comment.author)} <Text style={styles.commentTime}>{formatTimeAgo(comment.created_at)}</Text>
                </Text>
                <Text style={styles.commentText}>{comment.content}</Text>
              </View>
              {comment.author_id === userId || canModerate ? (
                <Pressable onPress={() => removeComment(comment)} hitSlop={8} accessibilityLabel="Supprimer le commentaire">
                  <Ionicons name="trash-outline" size={15} color={colors.textFaint} />
                </Pressable>
              ) : null}
            </View>
          ))
        )}

        <View style={styles.composer}>
          <Avatar uri={profile?.avatar_url} name={displayName(profile)} size={32} />
          <View style={{ flex: 1 }}>
            <Input
              placeholder="Écris un commentaire…"
              value={draft}
              onChangeText={setDraft}
              multiline
              maxLength={500}
            />
          </View>
          <Button
            label="Envoyer"
            small
            fullWidth={false}
            loading={sending}
            disabled={!draft.trim()}
            onPress={() => void submitComment()}
          />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  author: { fontFamily: fonts.display, fontSize: 14, color: colors.text, letterSpacing: 0.3 },
  meta: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint, marginTop: 1 },
  iconBtn: { padding: 4 },
  content: { fontFamily: fonts.body, fontSize: 13.5, color: colors.text, lineHeight: 20 },
  media: { width: '100%', height: 300, borderRadius: radius.md },
  actions: { flexDirection: 'row', gap: spacing.lg, alignItems: 'center' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.textMuted },
  sectionTitle: { fontFamily: fonts.display, fontSize: 12.5, color: colors.text, letterSpacing: 0.6 },
  empty: { fontFamily: fonts.body, fontSize: 12, color: colors.textFaint },
  commentRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', paddingVertical: 5 },
  commentAuthor: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.text },
  commentTime: { fontFamily: fonts.body, fontSize: 10, color: colors.textFaint },
  commentText: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted, lineHeight: 18, marginTop: 1 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs, marginTop: spacing.xs },
});
