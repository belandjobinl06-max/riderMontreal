import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorView,
  Input,
  LoadingView,
  Screen,
  SectionHeader,
  Title,
} from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import { joinGroup, listGroups, listMyGroups } from '../../src/lib/api/groups';
import { joinRide, leaveRide, listRides } from '../../src/lib/api/rides';
import { getOrCreateConversation } from '../../src/lib/api/messages';
import { searchProfiles } from '../../src/lib/api/profiles';
import { friendlyError } from '../../src/lib/errors';
import { displayName, formatDateTime } from '../../src/lib/format';
import { colors, fonts, spacing } from '../../src/lib/theme';
import type { Group, ProfileLite, Ride } from '../../src/lib/types';

type Tab = 'groupes' | 'sorties' | 'membres';

export default function CommunauteScreen() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [tab, setTab] = useState<Tab>('groupes');
  const [groups, setGroups] = useState<Group[]>([]);
  const [myGroups, setMyGroups] = useState<Group[]>([]);
  const [rides, setRides] = useState<Ride[]>([]);
  const [members, setMembers] = useState<ProfileLite[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setError(null);
    try {
      const [allGroups, mine, allRides, people] = await Promise.all([
        listGroups(userId),
        listMyGroups(userId),
        listRides(userId, { limit: 40 }),
        searchProfiles(query.trim() || '', 30),
      ]);
      setGroups(allGroups);
      setMyGroups(mine);
      setRides(allRides);
      setMembers(people.filter((person) => person.id !== userId));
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
    const timer = setTimeout(() => {
      void load();
    }, 350);
    return () => clearTimeout(timer);
  }, [query, load]);

  async function handleJoinGroup(group: Group) {
    setBusyId(group.id);
    try {
      await joinGroup(group.id, userId);
      await load();
    } catch (err) {
      Alert.alert('Groupe', friendlyError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleJoinRide(ride: Ride) {
    setBusyId(ride.id);
    try {
      if (ride.is_participant) {
        await leaveRide(ride.id, userId);
      } else {
        await joinRide(ride.id, userId);
      }
      await load();
    } catch (err) {
      Alert.alert('Sortie', friendlyError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function openConversation(otherId: string) {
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
        <Title>COMMUNAUTÉ</Title>
        <Badge label="Montréal" tone="red" icon="location" />
      </View>

      <View style={styles.tabs}>
        <Chip label="Groupes" active={tab === 'groupes'} onPress={() => setTab('groupes')} icon="people" />
        <Chip label="Sorties" active={tab === 'sorties'} onPress={() => setTab('sorties')} icon="flag" />
        <Chip label="Membres" active={tab === 'membres'} onPress={() => setTab('membres')} icon="search" />
      </View>

      {loading ? (
        <LoadingView label="Chargement de la communauté…" />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void load()} />
      ) : tab === 'groupes' ? (
        <>
          <SectionHeader
            title="Mes groupes"
            subtitle="Tes crews et discussions de groupe"
            actionLabel="Créer"
            onAction={() => router.push('/groupes/creer')}
          />
          {myGroups.length === 0 ? (
            <EmptyState
              icon="people-outline"
              title="Aucun groupe"
              message="Crée ton crew, invite des riders et organisez vos sorties ensemble."
              actionLabel="Créer un groupe"
              onAction={() => router.push('/groupes/creer')}
            />
          ) : (
            <View style={styles.list}>
              {myGroups.map((group) => (
                <GroupRow key={group.id} group={group} onPress={() => router.push(`/groupes/${group.id}`)} />
              ))}
            </View>
          )}

          <SectionHeader title="Découvrir des groupes" subtitle="Tous les crews de la communauté" />
          {groups.length === 0 ? (
            <EmptyState
              icon="trail-sign-outline"
              title="Aucun groupe public"
              message="Les groupes créés apparaîtront ici pour tous les riders."
            />
          ) : (
            <View style={styles.list}>
              {groups.map((group) => (
                <GroupRow
                  key={group.id}
                  group={group}
                  onPress={() => router.push(`/groupes/${group.id}`)}
                  onJoin={group.is_member ? undefined : () => void handleJoinGroup(group)}
                  joining={busyId === group.id}
                />
              ))}
            </View>
          )}
        </>
      ) : tab === 'sorties' ? (
        <>
          <SectionHeader
            title="Sorties à venir"
            subtitle="Points de rencontre et participants"
            actionLabel="Créer"
            onAction={() => router.push('/sorties/creer')}
          />
          {rides.length === 0 ? (
            <EmptyState
              icon="flag-outline"
              title="Aucune sortie prévue"
              message="Crée la prochaine ride : date, heure et point de rencontre."
              actionLabel="Créer une sortie"
              onAction={() => router.push('/sorties/creer')}
            />
          ) : (
            <View style={styles.list}>
              {rides.map((ride) => (
                <Card key={ride.id} onPress={() => router.push(`/sorties/${ride.id}`)} style={styles.rideCard}>
                  <View style={styles.rideHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{ride.title}</Text>
                      <Text style={styles.cardMeta}>
                        {formatDateTime(ride.starts_at)} · {ride.meeting_point}
                      </Text>
                    </View>
                    <Badge
                      label={`${ride.participant_count} participant${ride.participant_count > 1 ? 's' : ''}`}
                      tone="neutral"
                      icon="people-outline"
                    />
                  </View>
                  {ride.description ? (
                    <Text style={styles.cardBody} numberOfLines={2}>
                      {ride.description}
                    </Text>
                  ) : null}
                  <View style={styles.rideActions}>
                    <Button
                      label={ride.is_participant ? 'Quitter' : 'Rejoindre'}
                      variant={ride.is_participant ? 'secondary' : 'primary'}
                      small
                      fullWidth={false}
                      loading={busyId === ride.id}
                      onPress={() => void handleJoinRide(ride)}
                    />
                    <Button
                      label="Détails"
                      variant="ghost"
                      small
                      fullWidth={false}
                      onPress={() => router.push(`/sorties/${ride.id}`)}
                    />
                  </View>
                </Card>
              ))}
            </View>
          )}
        </>
      ) : (
        <>
          <Input
            label="Rechercher un rider"
            icon="search"
            placeholder="Nom d’utilisateur ou nom affiché"
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
          />
          <SectionHeader title="Riders" subtitle={`${members.length} membre${members.length > 1 ? 's' : ''} trouvé${members.length > 1 ? 's' : ''}`} />
          {members.length === 0 ? (
            <EmptyState
              icon="search-outline"
              title="Aucun rider trouvé"
              message="Essaie un autre nom d’utilisateur ou invite tes amis à rejoindre RIDER MONTRÉAL."
            />
          ) : (
            <View style={styles.list}>
              {members.map((member) => (
                <Card key={member.id} style={styles.memberRow}>
                  <Avatar uri={member.avatar_url} name={displayName(member)} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{displayName(member)}</Text>
                    <Text style={styles.cardMeta}>@{member.username} · {member.city || 'Montréal'}</Text>
                  </View>
                  <Button
                    label="Écrire"
                    variant="secondary"
                    small
                    fullWidth={false}
                    icon="chatbubble-outline"
                    onPress={() => void openConversation(member.id)}
                  />
                  <Button
                    label="Profil"
                    variant="ghost"
                    small
                    fullWidth={false}
                    onPress={() => router.push(`/profil/${member.username}`)}
                  />
                </Card>
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

function GroupRow({
  group,
  onPress,
  onJoin,
  joining,
}: {
  group: Group;
  onPress: () => void;
  onJoin?: () => void;
  joining?: boolean;
}) {
  return (
    <Card onPress={onPress} style={styles.groupCard}>
      {group.cover_url ? (
        <Image source={{ uri: group.cover_url }} style={styles.cover} contentFit="cover" />
      ) : (
        <View style={[styles.cover, styles.coverFallback]}>
          <Ionicons name="people" size={26} color={colors.redBright} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <View style={styles.groupTitleRow}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {group.name}
          </Text>
          {group.is_private ? <Ionicons name="lock-closed" size={12} color={colors.textFaint} /> : null}
        </View>
        <Text style={styles.cardMeta} numberOfLines={1}>
          {group.city || 'Montréal'} · {group.member_count} membre{group.member_count > 1 ? 's' : ''}
        </Text>
        {group.is_member ? (
          <Badge label={group.my_role === 'proprietaire' ? 'Propriétaire' : 'Membre'} tone="success" style={{ marginTop: 6 }} />
        ) : onJoin ? (
          <Button
            label="Rejoindre"
            small
            fullWidth={false}
            loading={joining}
            onPress={onJoin}
            style={{ marginTop: 8, alignSelf: 'flex-start' }}
          />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  tabs: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.md },
  list: { gap: spacing.sm },
  cardTitle: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.3, color: colors.text },
  cardMeta: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint, marginTop: 2 },
  cardBody: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted, lineHeight: 18, marginTop: spacing.xs },
  groupCard: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  groupTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cover: { width: 62, height: 62, borderRadius: 12, backgroundColor: colors.surfaceAlt },
  coverFallback: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  rideCard: { gap: spacing.xs },
  rideHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  rideActions: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
});
