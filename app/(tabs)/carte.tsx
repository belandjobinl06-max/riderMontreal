import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Button, Card, Chip, EmptyState, ErrorView, LoadingView, SectionHeader } from '../../src/components/ui';
import { LiveMap, type MapPoint } from '../../src/components/LiveMap';
import { useAuth } from '../../src/lib/auth';
import {
  listVisibleRiders,
  setGpsSharing,
  shareMyLocation,
  sharingTimeLeft,
  stopSharingLocation,
  subscribeToLiveRiders,
} from '../../src/lib/api/locations';
import { listRides } from '../../src/lib/api/rides';
import { friendlyError } from '../../src/lib/errors';
import { formatDateTime, displayName } from '../../src/lib/format';
import { colors, fonts, radius, spacing } from '../../src/lib/theme';
import type { LiveLocation, Ride } from '../../src/lib/types';

const DURATIONS = [
  { label: '15 min', minutes: 15 },
  { label: '1 heure', minutes: 60 },
  { label: '4 heures', minutes: 240 },
  { label: 'Jusqu’à désactivation', minutes: null as number | null },
];

export default function CarteScreen() {
  const { session, profile, refreshProfile } = useAuth();
  const insets = useSafeAreaInsets();
  const [riders, setRiders] = useState<LiveLocation[]>([]);
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(Boolean(profile?.gps_sharing_enabled));
  const [busy, setBusy] = useState(false);
  const [myPosition, setMyPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [duration, setDuration] = useState<number | null>(60);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const watchRef = useRef<Location.LocationSubscription | null>(null);
  const userId = session?.user.id ?? '';

  const load = useCallback(async () => {
    if (!userId) return;
    setError(null);
    try {
      const [liveRiders, upcoming] = await Promise.all([listVisibleRiders(), listRides(userId, { limit: 20 })]);
      setRiders(liveRiders);
      setRides(upcoming.filter((ride) => ride.latitude != null && ride.longitude != null));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    const unsubscribe = subscribeToLiveRiders(() => {
      void load();
    });
    return unsubscribe;
  }, [load]);

  useEffect(() => {
    setSharing(Boolean(profile?.gps_sharing_enabled));
  }, [profile?.gps_sharing_enabled]);

  useEffect(() => {
    return () => {
      watchRef.current?.remove();
      watchRef.current = null;
    };
  }, []);

  async function startWatching() {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      setPermissionDenied(true);
      Alert.alert(
        'Position refusée',
        'RIDER MONTRÉAL ne partage jamais ta position sans ton autorisation. Active la localisation dans les réglages du téléphone pour apparaître sur la carte.',
      );
      return false;
    }
    setPermissionDenied(false);
    watchRef.current?.remove();
    watchRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 15_000, distanceInterval: 25 },
      (position) => {
        const coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        setMyPosition(coords);
        void shareMyLocation(userId, {
          latitude: coords.latitude,
          longitude: coords.longitude,
          heading: position.coords.heading,
          speedKmh:
            position.coords.speed != null && position.coords.speed >= 0
              ? Math.round(position.coords.speed * 3.6)
              : null,
          accuracyM: position.coords.accuracy,
          expiresInMinutes: duration ?? undefined,
        }).catch(() => undefined);
      },
    );
    return true;
  }

  async function toggleSharing(next: boolean) {
    if (!userId) return;
    setBusy(true);
    try {
      if (next) {
        const ok = await startWatching();
        if (!ok) {
          setSharing(false);
          return;
        }
        await setGpsSharing(userId, true);
        setSharing(true);
        await refreshProfile();
        void load();
      } else {
        watchRef.current?.remove();
        watchRef.current = null;
        await stopSharingLocation(userId);
        await setGpsSharing(userId, false);
        setSharing(false);
        await refreshProfile();
        void load();
      }
    } catch (err) {
      Alert.alert('Partage GPS', friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function refreshMyPositionOnce() {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setPermissionDenied(true);
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setMyPosition({ latitude: position.coords.latitude, longitude: position.coords.longitude });
    } catch (err) {
      Alert.alert('Position indisponible', friendlyError(err));
    }
  }

  const points: MapPoint[] = [
    ...(myPosition && sharing
      ? [
          {
            id: 'me',
            latitude: myPosition.latitude,
            longitude: myPosition.longitude,
            label: 'Ma position',
            sublabel: 'Partagée en direct',
            kind: 'me' as const,
          },
        ]
      : []),
    ...riders.map((rider) => ({
      id: rider.user_id,
      latitude: rider.latitude,
      longitude: rider.longitude,
      label: displayName(rider.profile),
      sublabel: [
        rider.speed_kmh != null ? `${Math.round(rider.speed_kmh)} km/h` : null,
        sharingTimeLeft(rider),
      ]
        .filter(Boolean)
        .join(' · '),
      avatarUrl: rider.profile?.avatar_url ?? null,
      kind: 'rider' as const,
    })),
    ...rides.map((ride) => ({
      id: ride.id,
      latitude: ride.latitude as number,
      longitude: ride.longitude as number,
      label: ride.title,
      sublabel: `${ride.meeting_point} · ${formatDateTime(ride.starts_at)}`,
      kind: 'ride' as const,
    })),
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + spacing.sm, paddingBottom: 120 }}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>CARTE EN DIRECT</Text>
          <Text style={styles.subtitle}>Riders consentants et points de rencontre</Text>
        </View>
        <Badge
          label={sharing ? 'Partage actif' : 'Partage inactif'}
          tone={sharing ? 'success' : 'neutral'}
          icon={sharing ? 'radio' : 'radio-outline'}
        />
      </View>

      <View style={styles.mapWrapper}>
        <LiveMap
          points={points}
          height={380}
          initialZoom={11}
          onSelectPoint={(point) => {
            if (point.kind === 'ride') {
              router.push(`/sorties/${point.id}`);
            }
          }}
        />
        <View style={styles.mapOverlay}>
          <Button
            label="Ma position"
            icon="locate-outline"
            variant="secondary"
            small
            fullWidth={false}
            onPress={() => void refreshMyPositionOnce()}
          />
          <Badge
            label={`${riders.length} rider${riders.length > 1 ? 's' : ''} en direct`}
            tone="red"
            icon="pulse"
          />
        </View>
      </View>

      <Card style={styles.sharingCard}>
        <View style={styles.sharingHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sharingTitle}>Partager ma position</Text>
            <Text style={styles.sharingText}>
              Personne ne voit ta position sans cette autorisation. Tu peux l’arrêter à tout moment.
            </Text>
          </View>
          <Switch
            value={sharing}
            onValueChange={(value) => void toggleSharing(value)}
            disabled={busy}
            trackColor={{ false: colors.border, true: 'rgba(255,30,39,0.5)' }}
            thumbColor={sharing ? colors.redBright : '#8A8A93'}
          />
        </View>

        <View style={styles.durations}>
          {DURATIONS.map((option) => (
            <Chip
              key={option.label}
              label={option.label}
              active={duration === option.minutes}
              onPress={() => setDuration(option.minutes)}
            />
          ))}
        </View>

        {permissionDenied ? (
          <Text style={styles.warning}>
            La permission de localisation est refusée : active-la dans les réglages du téléphone pour
            partager ta position.
          </Text>
        ) : (
          <Text style={styles.hint}>
            {Platform.OS === 'web'
              ? 'Sur le web, le navigateur demandera aussi l’autorisation de localisation.'
              : 'La position est mise à jour toutes les 15 secondes pendant le partage.'}
          </Text>
        )}
      </Card>

      <SectionHeader title="Riders en direct" subtitle="Positions partagées volontairement" />
      {loading ? (
        <LoadingView label="Chargement de la carte…" />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void load()} />
      ) : riders.length === 0 ? (
        <EmptyState
          icon="navigate-outline"
          title="Personne en direct"
          message="Aucun rider ne partage sa position en ce moment. Active ton partage pour lancer la carte."
        />
      ) : (
        <View style={styles.list}>
          {riders.map((rider) => (
            <Card key={rider.user_id} style={styles.riderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.riderName}>{displayName(rider.profile)}</Text>
                <Text style={styles.riderMeta}>
                  {rider.profile?.city || 'Montréal'} · {formatDateTime(rider.updated_at)}
                </Text>
              </View>
              <View style={styles.riderStats}>
                {rider.speed_kmh != null ? (
                  <Badge label={`${Math.round(rider.speed_kmh)} km/h`} tone="neutral" icon="speedometer-outline" />
                ) : null}
                {sharingTimeLeft(rider) ? <Badge label={sharingTimeLeft(rider) as string} tone="warning" icon="time-outline" /> : null}
              </View>
            </Card>
          ))}
        </View>
      )}

      <SectionHeader title="Points de rencontre" subtitle="Sorties à venir sur la carte" />
      {rides.length === 0 ? (
        <EmptyState
          icon="flag-outline"
          title="Aucun point de rencontre"
          message="Crée une sortie avec un point de rencontre : elle apparaîtra ici pour tous les membres."
          actionLabel="Créer une sortie"
          onAction={() => router.push('/sorties/creer')}
        />
      ) : (
        <View style={styles.list}>
          {rides.map((ride) => (
            <Card key={ride.id} style={styles.riderRow} onPress={() => router.push(`/sorties/${ride.id}`)}>
              <Ionicons name="flag" size={18} color="#FF9F1C" />
              <View style={{ flex: 1 }}>
                <Text style={styles.riderName}>{ride.title}</Text>
                <Text style={styles.riderMeta}>
                  {ride.meeting_point} · {formatDateTime(ride.starts_at)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
            </Card>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.md },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  title: { fontFamily: fonts.display, fontSize: 20, letterSpacing: 1.6, color: colors.text },
  subtitle: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textFaint, marginTop: 2 },
  mapWrapper: { marginBottom: spacing.md },
  mapOverlay: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sharingCard: { gap: spacing.sm, marginBottom: spacing.md },
  sharingHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sharingTitle: { fontFamily: fonts.display, fontSize: 14, color: colors.text, letterSpacing: 0.6 },
  sharingText: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted, marginTop: 3, lineHeight: 16 },
  durations: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  hint: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint },
  warning: { fontFamily: fonts.body, fontSize: 11.5, color: colors.warning, lineHeight: 16 },
  list: { gap: spacing.sm },
  riderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  riderName: { fontFamily: fonts.display, fontSize: 13.5, color: colors.text, letterSpacing: 0.3 },
  riderMeta: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint, marginTop: 2 },
  riderStats: { flexDirection: 'row', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' },
});
