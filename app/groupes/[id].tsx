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
import { Ionicons } from '@expo/vector-icons';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  ErrorView,
  Input,
  LoadingView,
  Screen,
  SectionHeader,
  Sheet,
} from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import {
  deleteGroup,
  getGroup,
  inviteToGroup,
  joinGroup,
  leaveGroup,
  listGroupMembers,
  listGroupMessages,
  memberProfiles,
  sendGroupMessage,
  subscribeToGroup,
  type GroupMember,
} from '../../src/lib/api/groups';
import { joinRide, listRides } from '../../src/lib/api/rides';
import { searchProfiles } from '../../src/lib/api/profiles';
import { friendlyError } from '../../src/lib/errors';
import { displayName, formatDateTime, formatTimeAgo } from '../../src/lib/format';
import { colors, fonts, radius, spacing } from '../../src/lib/theme';
import type { Group, GroupMessage, ProfileLite, Ride } from '../../src/lib/types';

type Tab = 'discussion' | 'membres' | 'sorties';

export default function GroupeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<GroupMessage>>(null);

  const [group, setGroup] = useState<Group | null>(null);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [rides, setRides] = useState<Ride[]>([]);
  const [tab, setTab] = useState<Tab>('discussion');
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteQuery, setInviteQuery] = useState('');
  const [inviteResults, setInviteResults] = useState<ProfileLite[]>([]);

  const isMember = Boolean(group?.is_member);
  const isOwner = group?.my_role === 'proprietaire';

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const found = await getGroup(id, userId);
      setGroup(found);
      const [memberList, rideList] = await Promise.all([
        listGroupMembers(id),
        listRides(userId, { groupId: id, limit: 20 }),
      ]);
      setMembers(memberList);
      setRides(rideList);
      if (found?.is_member) {
        setMessages(await listGroupMessages(id));
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [id, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!id) return undefined;
    const unsubscribe = subscribeToGroup(id, () => {
      void load();
    });
    return unsubscribe;
  }, [id, load]);

  useEffect(() => {
    if (!inviteQuery.trim()) {
      setInviteResults([]);
      return;
    }
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const results = await searchProfiles(inviteQuery.trim(), 10);
          const memberIds = new Set(members.map((member) => member.user_id));
          setInviteResults(results.filter((person) => !memberIds.has(person.id) && person.id !== userId));
        } catch {
          setInviteResults([]);
        }
      })();
    }, 350);
    return () => clearTimeout(timer);
  }, [inviteQuery, members, userId]);

  async function toggleMembership() {
    if (!group) return;
    setBusy(true);
    try {
      if (group.is_member) {
        await leaveGroup(group.id, userId);
      } else {
        await joinGroup(group.id, userId);
      }
      await load();
    } catch (err) {
      Alert.alert('Groupe', friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function send(uri?: string) {
    const content = draft.trim();
    if (!content && !uri) return;
    setSending(true);
    try {
      if (id) await sendGroupMessage(id, userId, content, uri ?? null);
      setDraft('');
      await load();
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    } catch (err) {
      Alert.alert('Discussion', friendlyError(err));
    } finally {
      setSending(false);
    }
  }

  async function invite(person: ProfileLite) {
    if (!group) return;
    try {
      await inviteToGroup(group.id, person.id);
      setInviteOpen(false);
      setInviteQuery('');
      await load();
      Alert.alert('Invitation', `${displayName(person)} a rejoint le groupe.`);
    } catch (err) {
      Alert.alert('Invitation', friendlyError(err));
    }
  }

  async function joinGroupRide(ride: Ride) {
    try {
      if (ride.is_participant) return;
      await joinRide(ride.id, userId);
      await load();
    } catch (err) {
      Alert.alert('Sortie', friendlyError(err));
    }
  }

  function confirmDelete() {
    if (!group) return;
    Alert.alert('Supprimer le groupe', 'Cette action supprime le groupe, ses messages et ses sorties.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteGroup(group.id);
              router.replace('/(tabs)/communaute');
            } catch (err) {
              Alert.alert('Groupe', friendlyError(err));
            }
          })();
        },
      },
    ]);
  }

  if (loading) {
    return (
      <Screen>
        <LoadingView label="Chargement du groupe…" />
      </Screen>
    );
  }

  if (error || !group) {
    return (
      <Screen>
        <ErrorView message={error ?? 'Groupe introuvable.'} onRetry={() => void load()} />
      </Screen>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn} accessibilityLabel="Retour">
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {group.name}
        </Text>
        {isOwner ? (
          <Pressable onPress={confirmDelete} hitSlop={10} style={styles.backBtn} accessibilityLabel="Supprimer le groupe">
            <Ionicons name="trash-outline" size={18} color={colors.danger} />
          </Pressable>
        ) : (
          <View style={styles.backBtn} />
        )}
      </View>

      <FlatList
        data={[{ key: 'header' }]}
        keyExtractor={(item) => item.key}
        renderItem={() => null}
        ListHeaderComponent={
          <View style={{ gap: spacing.sm }}>
            {group.cover_url ? (
              <Image source={{ uri: group.cover_url }} style={styles.cover} contentFit="cover" />
            ) : null}
            <Card style={{ gap: spacing.sm }}>
              <View style={styles.titleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupName}>{group.name}</Text>
                  <Text style={styles.meta}>
                    {group.city || 'Montréal'} · {group.member_count} membre{group.member_count > 1 ? 's' : ''}
                  </Text>
                </View>
                <Badge label={group.is_private ? 'Privé' : 'Public'} tone={group.is_private ? 'neutral' : 'success'} icon={group.is_private ? 'lock-closed' : 'globe'} />
              </View>
              {group.description ? <Text style={styles.description}>{group.description}</Text> : null}
              {group.owner ? (
                <Pressable
                  style={styles.ownerRow}
                  onPress={() => group.owner?.username && router.push(`/profil/${group.owner.username}`)}
                >
                  <Avatar uri={group.owner.avatar_url} name={displayName(group.owner)} size={30} />
                  <Text style={styles.ownerName}>Créé par {displayName(group.owner)}</Text>
                </Pressable>
              ) : null}
              <View style={styles.actions}>
                <Button
                  label={isMember ? 'Quitter le groupe' : 'Rejoindre le groupe'}
                  variant={isMember ? 'secondary' : 'primary'}
                  icon={isMember ? 'exit-outline' : 'add'}
                  small
                  fullWidth={false}
                  loading={busy}
                  onPress={() => void toggleMembership()}
                />
                <Button
                  label="Inviter"
                  variant="secondary"
                  icon="person-add-outline"
                  small
                  fullWidth={false}
                  disabled={!isMember}
                  onPress={() => setInviteOpen(true)}
                />
                <Button
                  label="Créer une sortie"
                  variant="ghost"
                  icon="flag-outline"
                  small
                  fullWidth={false}
                  onPress={() => router.push(`/sorties/creer?groupId=${group.id}`)}
                />
              </View>
            </Card>

            <View style={styles.tabs}>
              <Chip label="Discussion" active={tab === 'discussion'} onPress={() => setTab('discussion')} icon="chatbubbles" />
              <Chip label={`Membres (${members.length})`} active={tab === 'membres'} onPress={() => setTab('membres')} icon="people" />
              <Chip label={`Sorties (${rides.length})`} active={tab === 'sorties'} onPress={() => setTab('sorties')} icon="flag" />
            </View>

            {tab === 'membres' ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title="Membres du groupe" />
                {members.length === 0 ? (
                  <EmptyState icon="people-outline" title="Aucun membre" message="Invite des riders à rejoindre ce groupe." />
                ) : (
                  members.map((member) => (
                    <Card
                      key={member.user_id}
                      style={styles.memberRow}
                      onPress={() => member.profile?.username && router.push(`/profil/${member.profile.username}`)}
                    >
                      <Avatar uri={member.profile?.avatar_url} name={displayName(member.profile)} size={36} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.memberName}>{displayName(member.profile)}</Text>
                        <Text style={styles.meta}>@{member.profile?.username}</Text>
                      </View>
                      {member.role !== 'membre' ? (
                        <Badge label={member.role === 'proprietaire' ? 'Propriétaire' : 'Modérateur'} tone="red" />
                      ) : null}
                    </Card>
                  ))
                )}
              </View>
            ) : tab === 'sorties' ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title="Sorties du groupe" />
                {rides.length === 0 ? (
                  <EmptyState
                    icon="flag-outline"
                    title="Aucune sortie"
                    message="Planifie la prochaine ride du groupe."
                    actionLabel="Créer une sortie"
                    onAction={() => router.push(`/sorties/creer?groupId=${group.id}`)}
                  />
                ) : (
                  rides.map((ride) => (
                    <Card key={ride.id} style={{ gap: spacing.xs }} onPress={() => router.push(`/sorties/${ride.id}`)}>
                      <Text style={styles.rideTitle}>{ride.title}</Text>
                      <Text style={styles.meta}>
                        {formatDateTime(ride.starts_at)} · {ride.meeting_point}
                      </Text>
                      <View style={styles.rideFooter}>
                        <Badge label={`${ride.participant_count} participant${ride.participant_count > 1 ? 's' : ''}`} tone="neutral" />
                        {!ride.is_participant ? (
                          <Button label="Rejoindre" small fullWidth={false} onPress={() => void joinGroupRide(ride)} />
                        ) : (
                          <Badge label="Inscrit" tone="success" icon="checkmark" />
                        )}
                      </View>
                    </Card>
                  ))
                )}
              </View>
            ) : !isMember ? (
              <EmptyState
                icon="lock-closed-outline"
                title="Discussion réservée aux membres"
                message="Rejoins le groupe pour lire et écrire dans la discussion."
                actionLabel="Rejoindre"
                onAction={() => void toggleMembership()}
              />
            ) : (
              <SectionHeader title="Discussion du groupe" subtitle="Messages en temps réel" />
            )}
          </View>
        }
        ListFooterComponent={
          tab === 'discussion' && isMember ? (
            <View style={styles.messages}>
              {messages.length === 0 ? (
                <Text style={styles.empty}>Aucun message. Lance la discussion !</Text>
              ) : (
                messages.map((message) => {
                  const mine = message.sender_id === userId;
                  return (
                    <View key={message.id} style={[styles.bubbleRow, mine ? styles.bubbleRowMine : null]}>
                      {!mine ? <Avatar uri={message.sender?.avatar_url} name={displayName(message.sender)} size={24} /> : null}
                      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                        {!mine ? <Text style={styles.bubbleAuthor}>{displayName(message.sender)}</Text> : null}
                        {message.media_url ? (
                          <Image source={{ uri: message.media_url }} style={styles.bubbleImage} contentFit="cover" />
                        ) : null}
                        {message.content ? <Text style={styles.bubbleText}>{message.content}</Text> : null}
                        <Text style={styles.bubbleTime}>{formatTimeAgo(message.created_at)}</Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          ) : undefined
        }
      />

      {tab === 'discussion' && isMember ? (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <TextInput
              style={styles.input}
              placeholder="Écris dans le groupe…"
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
              accessibilityLabel="Envoyer au groupe"
            >
              <Ionicons name={sending ? 'hourglass' : 'send'} size={18} color="#fff" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      ) : null}

      <Sheet visible={inviteOpen} onClose={() => setInviteOpen(false)} title="Inviter des riders">
        <Input
          icon="search"
          placeholder="Nom d’utilisateur"
          value={inviteQuery}
          onChangeText={setInviteQuery}
          autoCapitalize="none"
        />
        <Divider />
        {inviteResults.length === 0 ? (
          <Text style={styles.empty}>Cherche un rider par son nom d’utilisateur.</Text>
        ) : (
          inviteResults.map((person) => (
            <Card key={person.id} style={styles.memberRow} onPress={() => void invite(person)}>
              <Avatar uri={person.avatar_url} name={displayName(person)} size={34} />
              <View style={{ flex: 1 }}>
                <Text style={styles.memberName}>{displayName(person)}</Text>
                <Text style={styles.meta}>@{person.username}</Text>
              </View>
              <Ionicons name="add-circle-outline" size={20} color={colors.redBright} />
            </Card>
          ))
        )}
        <Text style={styles.hint}>
          Les profils listés sont les riders de la communauté. L’ajout se fait immédiatement, avec notification.
        </Text>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontFamily: fonts.display, fontSize: 13, color: colors.text, letterSpacing: 0.4, textAlign: 'center' },
  cover: { width: '100%', height: 130, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  groupName: { fontFamily: fonts.display, fontSize: 18, color: colors.text, letterSpacing: 0.5 },
  meta: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint, marginTop: 2 },
  description: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted, lineHeight: 18 },
  ownerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ownerName: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
  actions: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  tabs: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  memberName: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: colors.text },
  rideTitle: { fontFamily: fonts.display, fontSize: 13.5, color: colors.text, letterSpacing: 0.3 },
  rideFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  messages: { gap: spacing.xs, paddingTop: spacing.sm },
  empty: { fontFamily: fonts.body, fontSize: 12, color: colors.textFaint, paddingVertical: spacing.sm },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, maxWidth: '88%' },
  bubbleRowMine: { alignSelf: 'flex-end', justifyContent: 'flex-end' },
  bubble: { borderRadius: radius.md, paddingHorizontal: 11, paddingVertical: 7, gap: 3, maxWidth: '100%' },
  bubbleMine: { backgroundColor: colors.red, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: 4 },
  bubbleAuthor: { fontFamily: fonts.bodyMedium, fontSize: 10, color: colors.redBright },
  bubbleText: { fontFamily: fonts.body, fontSize: 13, color: '#fff', lineHeight: 18 },
  bubbleTime: { fontFamily: fonts.body, fontSize: 9, color: 'rgba(255,255,255,0.65)', alignSelf: 'flex-end' },
  bubbleImage: { width: 180, height: 180, borderRadius: radius.sm, backgroundColor: colors.surface },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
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
  hint: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint, lineHeight: 16, marginTop: spacing.xs },
});
