import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  ErrorView,
  Input,
  LoadingView,
  Screen,
  SectionHeader,
  Title,
} from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import {
  listConversations,
  otherMember,
  subscribeToConversationList,
  getOrCreateConversation,
} from '../../src/lib/api/messages';
import { searchProfiles } from '../../src/lib/api/profiles';
import { friendlyError } from '../../src/lib/errors';
import { displayName, formatTimeAgo } from '../../src/lib/format';
import { colors, fonts, spacing } from '../../src/lib/theme';
import type { Conversation, ProfileLite } from '../../src/lib/types';

export default function MessagesScreen() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [people, setPeople] = useState<ProfileLite[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setError(null);
    try {
      const [threads, found] = await Promise.all([
        listConversations(userId),
        query.trim().length > 0 ? searchProfiles(query.trim(), 12) : Promise.resolve([]),
      ]);
      setConversations(threads);
      setPeople(found.filter((person) => person.id !== userId));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [userId, query]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    const unsubscribe = subscribeToConversationList(userId, () => {
      void load();
    });
    return unsubscribe;
  }, [userId, load]);

  useEffect(() => {
    if (!query) {
      setPeople([]);
      return;
    }
    const timer = setTimeout(() => {
      void load();
    }, 350);
    return () => clearTimeout(timer);
  }, [query, load]);

  async function startConversation(otherId: string) {
    try {
      const conversationId = await getOrCreateConversation(otherId);
      router.push(`/messages/${conversationId}`);
    } catch (err) {
      Alert.alert('Messagerie', friendlyError(err));
    }
  }

  return (
    <Screen refreshing={false} onRefresh={() => void load()}>
      <View style={styles.header}>
        <Title>MESSAGES</Title>
        <Badge label="Temps réel" tone="success" icon="flash" />
      </View>

      <Input
        icon="search"
        placeholder="Chercher un rider pour écrire"
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
      />

      {query.trim().length > 0 ? (
        <>
          <SectionHeader title="Nouvelle conversation" subtitle={`${people.length} rider${people.length > 1 ? 's' : ''}`} />
          {people.length === 0 ? (
            <EmptyState
              icon="person-add-outline"
              title="Aucun rider trouvé"
              message="Vérifie le nom d’utilisateur recherché."
            />
          ) : (
            <View style={styles.list}>
              {people.map((person) => (
                <Card key={person.id} style={styles.row} onPress={() => void startConversation(person.id)}>
                  <Avatar uri={person.avatar_url} name={displayName(person)} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{displayName(person)}</Text>
                    <Text style={styles.meta}>@{person.username} · {person.city || 'Montréal'}</Text>
                  </View>
                  <Text style={styles.start}>Écrire</Text>
                </Card>
              ))}
            </View>
          )}
        </>
      ) : loading ? (
        <LoadingView label="Chargement des conversations…" />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void load()} />
      ) : conversations.length === 0 ? (
        <EmptyState
          icon="chatbubbles-outline"
          title="Aucune conversation"
          message="Cherche un rider ci-dessus pour démarrer une discussion privée."
        />
      ) : (
        <>
          <SectionHeader title="Conversations" subtitle="Messages privés et photos" />
          <View style={styles.list}>
            {conversations.map((conversation) => {
              const other = otherMember(conversation, userId);
              const unread = conversation.unread_count ?? 0;
              const last = conversation.last_message;
              return (
                <Card
                  key={conversation.id}
                  style={styles.row}
                  onPress={() => router.push(`/messages/${conversation.id}`)}
                >
                  <Avatar uri={other?.avatar_url} name={displayName(other)} size={46} ring={unread > 0} />
                  <View style={{ flex: 1 }}>
                    <View style={styles.rowTop}>
                      <Text style={styles.name} numberOfLines={1}>
                        {displayName(other)}
                      </Text>
                      <Text style={styles.time}>{formatTimeAgo(conversation.last_message_at)}</Text>
                    </View>
                    <Text style={[styles.preview, unread > 0 && styles.previewUnread]} numberOfLines={1}>
                      {last
                        ? `${last.sender_id === userId ? 'Toi : ' : ''}${last.media_url ? '📷 Photo' : last.content || ''}`
                        : 'Nouvelle conversation'}
                    </Text>
                  </View>
                  {unread > 0 ? (
                    <View style={styles.unreadDot}>
                      <Text style={styles.unreadText}>{unread > 99 ? '99+' : unread}</Text>
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  list: { gap: spacing.sm, marginTop: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  name: { fontFamily: fonts.display, fontSize: 13.5, color: colors.text, letterSpacing: 0.3, flexShrink: 1 },
  meta: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint, marginTop: 2 },
  preview: { fontFamily: fonts.body, fontSize: 12, color: colors.textFaint, marginTop: 3 },
  previewUnread: { color: colors.textMuted, fontFamily: fonts.bodyMedium },
  time: { fontFamily: fonts.body, fontSize: 10, color: colors.textFaint },
  start: { fontFamily: fonts.bodyMedium, fontSize: 11.5, color: colors.redBright },
  unreadDot: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  unreadText: { fontFamily: fonts.bodyBold, fontSize: 10, color: '#fff' },
});
