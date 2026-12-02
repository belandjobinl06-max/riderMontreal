import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorView,
  LoadingView,
  Screen,
  SectionHeader,
} from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import {
  deleteRide,
  getRide,
  joinRide,
  leaveRide,
  listRideParticipants,
  type RideParticipant,
} from '../../src/lib/api/rides';
import { friendlyError } from '../../src/lib/errors';
import { displayName, formatDateTime } from '../../src/lib/format';
import { colors, fonts, radius, spacing } from '../../src/lib/theme';
import type { Ride } from '../../src/lib/types';

export default function SortieScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [ride, setRide] = useState<Ride | null>(null);
  const [participants, setParticipants] = useState<RideParticipant[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const found = await getRide(id, userId);
      setRide(found);
      if (found) setParticipants(await listRideParticipants(id));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [id, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle() {
    if (!ride) return;
    setBusy(true);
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
      setBusy(false);
    }
  }

  function confirmDelete() {
    if (!ride) return;
    Alert.alert('Annuler la sortie', 'La sortie sera supprimée pour tous les participants.', [
      { text: 'Retour', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteRide(ride.id);
              router.replace('/(tabs)/communaute');
            } catch (err) {
              Alert.alert('Sortie', friendlyError(err));
            }
          })();
        },
      },
    ]);
  }

  if (loading) {
    return (
      <Screen>
        <LoadingView label="Chargement de la sortie…" />
      </Screen>
    );
  }

  if (error || !ride) {
    return (
      <Screen>
        <ErrorView message={error ?? 'Sortie introuvable.'} onRetry={() => void load()} />
      </Screen>
    );
  }

  const isCreator = ride.created_by === userId;
  const startsAt = new Date(ride.starts_at);
  const past = startsAt.getTime() < Date.now();

  return (
    <Screen>
      <View style={styles.header}>
        <Button label="Retour" variant="ghost" icon="chevron-back" small fullWidth={false} onPress={() => router.back()} />
        {isCreator ? (
          <Pressable onPress={confirmDelete} hitSlop={10} accessibilityLabel="Supprimer la sortie">
            <Ionicons name="trash-outline" size={18} color={colors.danger} />
          </Pressable>
        ) : null}
      </View>

      {ride.cover_url ? (
        <Image source={{ uri: ride.cover_url }} style={styles.cover} contentFit="cover" />
      ) : (
        <View style={styles.coverFallback}>
          <Ionicons name="flag" size={30} color={colors.redBright} />
        </View>
      )}

      <Card style={{ gap: spacing.sm }}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{ride.title}</Text>
          <Badge label={past ? 'Terminée' : 'À venir'} tone={past ? 'neutral' : 'success'} />
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="calendar-outline" size={16} color={colors.redBright} />
          <Text style={styles.infoText}>{formatDateTime(ride.starts_at)}</Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={16} color={colors.redBright} />
          <Text style={styles.infoText}>{ride.meeting_point}</Text>
        </View>
        {ride.group ? (
          <Pressable style={styles.infoRow} onPress={() => router.push(`/groupes/${ride.group?.id}`)}>
            <Ionicons name="people-outline" size={16} color={colors.redBright} />
            <Text style={[styles.infoText, styles.link]}>{ride.group.name}</Text>
          </Pressable>
        ) : null}
        {ride.latitude != null && ride.longitude != null ? (
          <Pressable style={styles.infoRow} onPress={() => router.push('/(tabs)/carte')}>
            <Ionicons name="map-outline" size={16} color={colors.redBright} />
            <Text style={[styles.infoText, styles.link]}>Voir le point de rencontre sur la carte</Text>
          </Pressable>
        ) : null}

        {ride.description ? <Text style={styles.description}>{ride.description}</Text> : null}

        {ride.creator ? (
          <Pressable
            style={styles.creatorRow}
            onPress={() => ride.creator?.username && router.push(`/profil/${ride.creator.username}`)}
          >
            <Avatar uri={ride.creator.avatar_url} name={displayName(ride.creator)} size={30} />
            <Text style={styles.creatorName}>Organisée par {displayName(ride.creator)}</Text>
          </Pressable>
        ) : null}

        <Button
          label={ride.is_participant ? 'Annuler ma participation' : 'Rejoindre la sortie'}
          variant={ride.is_participant ? 'secondary' : 'primary'}
          icon={ride.is_participant ? 'close' : 'checkmark'}
          loading={busy}
          disabled={past}
          onPress={() => void toggle()}
        />
        {past ? <Text style={styles.hint}>Cette sortie est passée.</Text> : null}
      </Card>

      <SectionHeader title={`PARTICIPANTS (${participants.length})`} />
      {participants.length === 0 ? (
        <EmptyState icon="people-outline" title="Personne pour l’instant" message="Sois le premier à rejoindre cette sortie." />
      ) : (
        <View style={{ gap: spacing.xs }}>
          {participants.map((participant) => (
            <Card
              key={participant.user_id}
              style={styles.participantRow}
              onPress={() => participant.profile?.username && router.push(`/profil/${participant.profile.username}`)}
            >
              <Avatar uri={participant.profile?.avatar_url} name={displayName(participant.profile)} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={styles.participantName}>{displayName(participant.profile)}</Text>
                <Text style={styles.meta}>@{participant.profile?.username}</Text>
              </View>
              {participant.user_id === ride.created_by ? <Badge label="Organisateur" tone="red" /> : null}
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  cover: { width: '100%', height: 160, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, marginBottom: spacing.sm },
  coverFallback: {
    height: 110,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 18, color: colors.text, letterSpacing: 0.4 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted },
  link: { color: colors.redBright, textDecorationLine: 'underline' },
  description: { fontFamily: fonts.body, fontSize: 12.5, color: colors.text, lineHeight: 19 },
  creatorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  creatorName: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
  hint: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint },
  participantRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  participantName: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 10.5, color: colors.textFaint },
});
