import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Badge, Button, Chip, EmptyState, ErrorView, IconButton, Input, Sheet } from '../../src/components/ui';
import { LogoMark } from '../../src/components/Logo';
import { PostCard } from '../../src/components/PostCard';
import { useAuth } from '../../src/lib/auth';
import { createPost, listFeed, subscribeToFeed, type FeedOptions } from '../../src/lib/api/posts';
import { countUnreadNotifications } from '../../src/lib/api/notifications';
import { friendlyError } from '../../src/lib/errors';
import { colors, fonts, radius, spacing } from '../../src/lib/theme';
import type { Post } from '../../src/lib/types';

type Filter = 'tout' | 'abonnements' | 'mes';

const PAGE = 20;

export default function AccueilScreen() {
  const { profile, session } = useAuth();
  const insets = useSafeAreaInsets();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('tout');
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [unread, setUnread] = useState(0);
  const [composerOpen, setComposerOpen] = useState(false);
  const limit = useRef(PAGE);

  const userId = session?.user.id ?? '';

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!userId) return;
      if (mode === 'refresh') setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const options: FeedOptions = { limit: limit.current };
        if (filter === 'abonnements') options.followingOf = userId;
        if (filter === 'mes') options.authorId = userId;
        const data = await listFeed(userId, options);
        setPosts(data);
        setHasMore(data.length >= limit.current);
      } catch (err) {
        setError(friendlyError(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filter, userId],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial');
    }, [load]),
  );

  useEffect(() => {
    if (!userId) return;
    countUnreadNotifications(userId).then(setUnread).catch(() => undefined);
  }, [userId]);

  useEffect(() => {
    const unsubscribe = subscribeToFeed(() => {
      void load('refresh');
    });
    return unsubscribe;
  }, [load]);

  async function loadMore() {
    if (loadingMore || !hasMore || !userId) return;
    setLoadingMore(true);
    try {
      limit.current += PAGE;
      const data = await listFeed(userId, {
        limit: limit.current,
        ...(filter === 'abonnements' ? { followingOf: userId } : {}),
        ...(filter === 'mes' ? { authorId: userId } : {}),
      });
      setPosts(data);
      setHasMore(data.length >= limit.current);
    } catch {
      /* silencieux : l'utilisateur peut réessayer */
    } finally {
      setLoadingMore(false);
    }
  }

  function patchPost(postId: string, patch: Partial<Post>) {
    setPosts((current) => current.map((item) => (item.id === postId ? { ...item, ...patch } : item)));
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <LogoMark size={30} />
          <View>
            <Text style={styles.brandTitle}>RIDER MONTRÉAL</Text>
            <Text style={styles.brandSub}>Le fil de la communauté</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <IconButton
            icon="notifications-outline"
            label="Notifications"
            badge={unread}
            color={colors.text}
            onPress={() => router.push('/notifications')}
          />
          <Pressable
            onPress={() => router.push('/(tabs)/profil')}
            accessibilityRole="button"
            accessibilityLabel="Mon profil"
          >
            <Avatar uri={profile?.avatar_url} name={profile?.display_name ?? profile?.username} size={34} />
          </Pressable>
        </View>
      </View>

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={() => void load('refresh')}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Pressable
              style={styles.composerTrigger}
              onPress={() => setComposerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Créer une publication"
            >
              <Avatar uri={profile?.avatar_url} name={profile?.display_name ?? profile?.username} size={36} />
              <Text style={styles.composerPlaceholder}>Partage ton ride, une photo, une sortie…</Text>
              <View style={styles.composerIcon}>
                <Ionicons name="add" size={20} color="#fff" />
              </View>
            </Pressable>

            <View style={styles.filters}>
              <Chip label="Tout" active={filter === 'tout'} onPress={() => setFilter('tout')} icon="planet-outline" />
              <Chip
                label="Abonnements"
                active={filter === 'abonnements'}
                onPress={() => setFilter('abonnements')}
                icon="people-outline"
              />
              <Chip label="Mes publications" active={filter === 'mes'} onPress={() => setFilter('mes')} icon="person-outline" />
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <PostCard
            post={item}
            currentUserId={userId}
            isModerator={profile?.role === 'admin' || profile?.role === 'moderateur'}
            onChanged={(patch) => patchPost(item.id, patch)}
            onDeleted={(id) => setPosts((current) => current.filter((post) => post.id !== id))}
            onOpenAuthor={(authorId, username) =>
              router.push(username ? `/profil/${username}` : `/profil/${authorId}`)
            }
            onOpenComments={(postId) => router.push(`/publication/${postId}`)}
          />
        )}
        ListEmptyComponent={
          loading ? undefined : error ? (
            <ErrorView message={error} onRetry={() => void load('initial')} />
          ) : (
            <EmptyState
              icon="megaphone-outline"
              title={filter === 'mes' ? 'Aucune publication' : 'Le fil est calme'}
              message={
                filter === 'mes'
                  ? 'Publie ta première photo de ride pour lancer ta présence dans la communauté.'
                  : 'Sois le premier rider à publier aujourd’hui. Photos, vidéos, sorties : tout se passe ici.'
              }
              actionLabel="Publier maintenant"
              onAction={() => setComposerOpen(true)}
            />
          )
        }
        ListFooterComponent={
          <View style={styles.footer}>
            {loading ? <ActivityIndicator color={colors.red} /> : null}
            {loadingMore ? <ActivityIndicator color={colors.red} /> : null}
            {!hasMore && posts.length > 0 ? (
              <Text style={styles.footerText}>Tu es à jour, rider.</Text>
            ) : null}
          </View>
        }
      />

      <Composer
        visible={composerOpen}
        onClose={() => setComposerOpen(false)}
        onPublished={() => {
          setComposerOpen(false);
          void load('refresh');
        }}
      />
    </View>
  );
}

/* ------------------------------- Composer -------------------------------- */

function Composer({
  visible,
  onClose,
  onPublished,
  groupId,
  onPublishedForGroup,
}: {
  visible: boolean;
  onClose: () => void;
  onPublished?: () => void;
  groupId?: string;
  onPublishedForGroup?: () => void;
}) {
  const { session } = useAuth();
  const [content, setContent] = useState('');
  const [media, setMedia] = useState<{ uri: string; type: 'image' | 'video' } | null>(null);
  const [posting, setPosting] = useState(false);

  async function pickMedia(kind: 'image' | 'video') {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Accès refusé',
          'Autorise l’accès à tes photos pour joindre un média à ta publication.',
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: kind === 'image' ? ['images'] : ['videos'],
        quality: 0.85,
        videoMaxDuration: 60,
      });
      if (!result.canceled && result.assets[0]) {
        setMedia({ uri: result.assets[0].uri, type: kind });
      }
    } catch (error) {
      Alert.alert('Sélection impossible', friendlyError(error));
    }
  }

  async function publish() {
    if (!session?.user.id) return;
    if (!content.trim() && !media) {
      Alert.alert('Publication vide', 'Ajoute du texte ou un média avant de publier.');
      return;
    }
    setPosting(true);
    try {
      await createPost({
        authorId: session.user.id,
        content: content.trim(),
        mediaUri: media?.uri ?? null,
        mediaType: media?.type ?? null,
        groupId: groupId ?? null,
      });
      setContent('');
      setMedia(null);
      onPublishedForGroup?.();
      onPublished?.();
    } catch (error) {
      Alert.alert('Publication impossible', friendlyError(error));
    } finally {
      setPosting(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={groupId ? 'Publier dans le groupe' : 'Nouvelle publication'}>
      <Input
        placeholder="Quoi de neuf, rider ?"
        value={content}
        onChangeText={setContent}
        multiline
        maxLength={2000}
        style={{ minHeight: 110, textAlignVertical: 'top' }}
      />
      <Text style={styles.counter}>{content.length}/2000</Text>

      {media ? (
        <View style={styles.previewWrapper}>
          <Image source={{ uri: media.uri }} style={styles.preview} contentFit="cover" />
          <Pressable
            style={styles.removeMedia}
            onPress={() => setMedia(null)}
            accessibilityRole="button"
            accessibilityLabel="Retirer le média"
          >
            <Ionicons name="close" size={16} color="#fff" />
          </Pressable>
          <Badge
            label={media.type === 'image' ? 'Photo' : 'Vidéo'}
            tone="red"
            style={{ position: 'absolute', left: 10, bottom: 10 }}
          />
        </View>
      ) : null}

      <View style={styles.mediaRow}>
        <Chip label="Photo" icon="image-outline" onPress={() => void pickMedia('image')} />
        <Chip label="Vidéo" icon="videocam-outline" onPress={() => void pickMedia('video')} />
      </View>

      <Button
        label="Publier"
        icon="send"
        onPress={publish}
        loading={posting}
        disabled={!content.trim() && !media}
        style={{ marginTop: spacing.md }}
      />
      <View style={{ height: Platform.OS === 'ios' ? 20 : 8 }} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandTitle: {
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: 1.4,
    color: colors.text,
  },
  brandSub: { fontFamily: fonts.body, fontSize: 10.5, color: colors.textFaint, letterSpacing: 0.4 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  list: { padding: spacing.md, gap: spacing.md, paddingBottom: 120 },
  listHeader: { gap: spacing.md, marginBottom: spacing.sm },
  composerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
  },
  composerPlaceholder: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: colors.textFaint,
  },
  composerIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filters: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  footer: { paddingVertical: spacing.lg, alignItems: 'center', gap: spacing.sm },
  footerText: { fontFamily: fonts.body, fontSize: 12, color: colors.textFaint },
  counter: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textFaint,
    textAlign: 'right',
    marginTop: 4,
  },
  previewWrapper: { marginTop: spacing.md },
  preview: { width: '100%', height: 220, borderRadius: radius.md },
  removeMedia: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
