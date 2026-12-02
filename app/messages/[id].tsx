import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, EmptyState, LoadingView } from '../../../src/components/ui';
import { useAuth } from '../../../src/lib/auth';
import {
  listConversations,
  listMessages,
  markConversationRead,
  messageMediaUrl,
  otherMember,
  sendMessage,
  subscribeToConversation,
} from '../../../src/lib/api/messages';
import { friendlyError } from '../../../src/lib/errors';
import { displayName, formatTimeAgo } from '../../../src/lib/format';
import { colors, fonts, radius, spacing } from '../../../src/lib/theme';
import type { Conversation, Message, ProfileLite } from '../../../src/lib/types';

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<Message>>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [media, setMedia] = useState<Record<string, string>>({});
  const [other, setOther] = useState<ProfileLite | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [thread, conversations] = await Promise.all([listMessages(id), listConversations(userId)]);
      setMessages(thread);
      const found: Conversation | undefined = conversations.find((item) => item.id === id);
      setOther(found ? otherMember(found, userId) : null);
      const entries = await Promise.all(
        thread
          .filter((message) => message.media_url)
          .map(async (message) => [message.id, await messageMediaUrl(message.media_url)] as const),
      );
      const resolved: Record<string, string> = {};
      entries.forEach(([key, url]) => {
        if (url) resolved[key] = url;
      });
      setMedia(resolved);
      await markConversationRead(id);
    } catch (err) {
      Alert.alert('Conversation', friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [id, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!id) return undefined;
    const unsubscribe = subscribeToConversation(id, () => {
      void load();
    });
    return unsubscribe;
  }, [id, load]);

  async function send(uri?: string) {
    const content = draft.trim();
    if (!content && !uri) return;
    setSending(true);
    try {
      if (id) {
        await sendMessage(id, userId, content, uri ?? null);
      }
      setDraft('');
      await load();
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    } catch (err) {
      Alert.alert('Message', friendlyError(err));
    } finally {
      setSending(false);
    }
  }

  async function attachPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photos', 'Autorise l’accès aux photos pour envoyer une image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    await send(result.assets[0].uri);
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Retour" style={styles.headerBtn}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Pressable
          style={styles.headerCenter}
          onPress={() => other?.username && router.push(`/profil/${other.username}`)}
          disabled={!other?.username}
        >
          <Avatar uri={other?.avatar_url} name={displayName(other)} size={34} />
          <View>
            <Text style={styles.headerName}>{displayName(other)}</Text>
            <Text style={styles.headerMeta}>{other?.username ? `@${other.username}` : 'Conversation privée'}</Text>
          </View>
        </Pressable>
        <View style={styles.headerBtn} />
      </View>

      {loading ? (
        <LoadingView label="Chargement des messages…" />
      ) : messages.length === 0 ? (
        <EmptyState
          icon="chatbubble-ellipses-outline"
          title="Début de la conversation"
          message={`Envoie un premier message à ${displayName(other)}.`}
        />
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const mine = item.sender_id === userId;
            return (
              <View style={[styles.bubbleRow, mine ? styles.bubbleRowMine : null]}>
                {!mine ? <Avatar uri={item.sender?.avatar_url} name={displayName(item.sender)} size={26} /> : null}
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  {media[item.id] ? (
                    <Image source={{ uri: media[item.id] }} style={styles.bubbleImage} contentFit="cover" />
                  ) : item.media_url ? (
                    <View style={[styles.bubbleImage, styles.bubbleImageLoading]}>
                      <Ionicons name="image-outline" size={18} color={colors.textFaint} />
                    </View>
                  ) : null}
                  {item.content ? <Text style={styles.bubbleText}>{item.content}</Text> : null}
                  <Text style={styles.bubbleTime}>{formatTimeAgo(item.created_at)}</Text>
                </View>
              </View>
            );
          }}
        />
      )}

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <Pressable onPress={() => void attachPhoto()} style={styles.attach} accessibilityLabel="Envoyer une photo">
            <Ionicons name="image-outline" size={20} color={colors.redBright} />
          </Pressable>
          <TextInput
            style={styles.input}
            placeholder="Écris un message…"
            placeholderTextColor={colors.textFaint}
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={2000}
            selectionColor={colors.red}
          />
          <Pressable
            onPress={() => void send()}
            disabled={sending || !draft.trim()}
            style={[styles.send, (sending || !draft.trim()) && { opacity: 0.4 }]}
            accessibilityLabel="Envoyer le message"
          >
            <Ionicons name={sending ? 'hourglass' : 'send'} size={18} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  headerName: { fontFamily: fonts.display, fontSize: 13, color: colors.text, letterSpacing: 0.3 },
  headerMeta: { fontFamily: fonts.body, fontSize: 10.5, color: colors.textFaint },
  list: { padding: spacing.md, gap: spacing.xs },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, maxWidth: '88%' },
  bubbleRowMine: { alignSelf: 'flex-end', justifyContent: 'flex-end' },
  bubble: { borderRadius: radius.md, paddingHorizontal: 11, paddingVertical: 8, gap: 4, maxWidth: '100%' },
  bubbleMine: { backgroundColor: colors.red, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: 4 },
  bubbleText: { fontFamily: fonts.body, fontSize: 13, color: '#fff', lineHeight: 18 },
  bubbleTime: { fontFamily: fonts.body, fontSize: 9, color: 'rgba(255,255,255,0.65)', alignSelf: 'flex-end' },
  bubbleImage: { width: 190, height: 190, borderRadius: radius.sm, backgroundColor: colors.surface },
  bubbleImageLoading: { alignItems: 'center', justifyContent: 'center' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  attach: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 110,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 13,
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.red,
  },
});
