import { useState } from 'react';
import { Alert, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Badge, IconButton, Sheet } from './ui';
import { MediaView } from './MediaView';
import { deletePost, reportContent, toggleLike } from '../lib/api/posts';
import { friendlyError } from '../lib/errors';
import { formatTimeAgo, displayName } from '../lib/format';
import { colors, fonts, radius, spacing } from '../lib/theme';
import type { Post } from '../lib/types';

const REPORT_REASONS = [
  'Contenu dangereux ou illégal',
  'Harcèlement ou intimidation',
  'Contenu haineux',
  'Spam ou arnaque',
  'Usurpation d’identité',
];

export function PostCard({
  post,
  currentUserId,
  isModerator = false,
  onChanged,
  onOpenAuthor,
  onOpenComments,
  onDeleted,
}: {
  post: Post;
  currentUserId: string;
  isModerator?: boolean;
  onChanged: (patch: Partial<Post>) => void;
  onOpenAuthor?: (authorId: string, username?: string) => void;
  onOpenComments?: (postId: string) => void;
  onDeleted?: (postId: string) => void;
}) {
  const [liking, setLiking] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const isOwner = post.author_id === currentUserId;
  const authorName = displayName(post.author);

  async function handleLike() {
    if (liking) return;
    setLiking(true);
    const optimistic = !post.liked_by_me;
    onChanged({
      liked_by_me: optimistic,
      like_count: Math.max(0, post.like_count + (optimistic ? 1 : -1)),
    });
    try {
      const result = await toggleLike(post.id, currentUserId, Boolean(post.liked_by_me));
      onChanged({ liked_by_me: result.liked, like_count: result.likeCount });
    } catch (error) {
      onChanged({ liked_by_me: post.liked_by_me, like_count: post.like_count });
      Alert.alert('Impossible d’aimer', friendlyError(error));
    } finally {
      setLiking(false);
    }
  }

  async function handleShare() {
    const link =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? `${window.location.origin}/publication/${post.id}`
        : `ridermontreal://publication/${post.id}`;
    const message = `${authorName} sur RIDER MONTRÉAL :\n${post.content}\n${link}`;
    try {
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(message);
        Alert.alert('Lien copié', 'La publication est copiée : colle-la où tu veux la partager.');
      } else {
        await Share.share({ message, url: link });
      }
    } catch (error) {
      Alert.alert('Partage impossible', friendlyError(error));
    }
  }

  function confirmDelete() {
    Alert.alert(
      'Supprimer la publication ?',
      'Cette action est définitive.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await deletePost(post.id);
              onDeleted?.(post.id);
            } catch (error) {
              Alert.alert('Suppression impossible', friendlyError(error));
            } finally {
              setBusy(false);
            }
          },
        },
      ],
      { cancelable: true },
    );
  }

  async function sendReport(reason: string) {
    setBusy(true);
    try {
      await reportContent({
        reporterId: currentUserId,
        targetType: 'publication',
        targetId: post.id,
        reason,
        details: '',
      });
      setReportOpen(false);
      Alert.alert('Signalement envoyé', 'Merci, la modération va examiner cette publication.');
    } catch (error) {
      Alert.alert('Signalement impossible', friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Pressable
          style={styles.authorZone}
          onPress={() => onOpenAuthor?.(post.author_id, post.author?.username)}
          accessibilityRole="button"
          accessibilityLabel={`Profil de ${authorName}`}
        >
          <Avatar uri={post.author?.avatar_url} name={authorName} size={42} ring />
          <View style={{ flex: 1 }}>
            <Text style={styles.authorName} numberOfLines={1}>
              {authorName}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              @{post.author?.username ?? 'rider'}
              {post.author?.city ? ` · ${post.author.city}` : ''} · {formatTimeAgo(post.created_at)}
            </Text>
          </View>
        </Pressable>

        {isOwner || isModerator ? (
          <IconButton
            icon="trash-outline"
            label="Supprimer la publication"
            color={colors.textMuted}
            size={18}
            onPress={confirmDelete}
          />
        ) : (
          <IconButton
            icon="flag-outline"
            label="Signaler la publication"
            color={colors.textMuted}
            size={18}
            onPress={() => setReportOpen(true)}
          />
        )}
      </View>

      {post.group ? (
        <Badge label={post.group.name} tone="red" icon="people-outline" style={{ alignSelf: 'flex-start' }} />
      ) : null}

      {post.content ? <Text style={styles.content}>{post.content}</Text> : null}

      {post.media_url ? (
        <MediaView uri={post.media_url} type={post.media_type} style={styles.media} />
      ) : null}

      <View style={styles.actions}>
        <Pressable
          style={styles.action}
          onPress={handleLike}
          accessibilityRole="button"
          accessibilityLabel={post.liked_by_me ? 'Retirer mon j’aime' : 'Aimer la publication'}
        >
          <Ionicons
            name={post.liked_by_me ? 'flame' : 'flame-outline'}
            size={20}
            color={post.liked_by_me ? colors.redBright : colors.textMuted}
          />
          <Text style={[styles.actionText, post.liked_by_me && styles.actionTextActive]}>
            {post.like_count}
          </Text>
        </Pressable>

        <Pressable
          style={styles.action}
          onPress={() => onOpenComments?.(post.id)}
          accessibilityRole="button"
          accessibilityLabel="Voir les commentaires"
        >
          <Ionicons name="chatbubble-outline" size={19} color={colors.textMuted} />
          <Text style={styles.actionText}>{post.comment_count}</Text>
        </Pressable>

        <Pressable
          style={styles.action}
          onPress={handleShare}
          accessibilityRole="button"
          accessibilityLabel="Partager la publication"
        >
          <Ionicons name="share-social-outline" size={19} color={colors.textMuted} />
          <Text style={styles.actionText}>Partager</Text>
        </Pressable>

        {busy ? <Text style={styles.meta}>…</Text> : null}
      </View>

      <Sheet visible={reportOpen} onClose={() => setReportOpen(false)} title="Signaler la publication">
        <Text style={styles.sheetIntro}>Choisis le motif du signalement.</Text>
        {REPORT_REASONS.map((reason) => (
          <Pressable
            key={reason}
            style={styles.reportRow}
            onPress={() => sendReport(reason)}
            accessibilityRole="button"
            accessibilityLabel={`Signaler : ${reason}`}
          >
            <Ionicons name="alert-circle-outline" size={18} color={colors.redBright} />
            <Text style={styles.reportText}>{reason}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
          </Pressable>
        ))}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  authorZone: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  authorName: {
    fontFamily: fonts.display,
    fontSize: 15,
    color: colors.text,
    letterSpacing: 0.3,
  },
  meta: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textFaint, marginTop: 2 },
  content: {
    fontFamily: fonts.body,
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.text,
  },
  media: { marginTop: 2 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingTop: spacing.xs,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted },
  actionTextActive: { color: colors.redBright },
  sheetIntro: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  reportText: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.text },
});
