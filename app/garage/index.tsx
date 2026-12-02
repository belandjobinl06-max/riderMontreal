import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorView,
  LoadingView,
  Screen,
  SectionHeader,
  Title,
} from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import { listVehiclesByOwner } from '../../src/lib/api/vehicles';
import { friendlyError } from '../../src/lib/errors';
import { colors, fonts, radius, spacing } from '../../src/lib/theme';
import type { Vehicle, VehicleType } from '../../src/lib/types';

const TYPE_LABELS: Record<VehicleType, string> = {
  trottinette: 'Trottinette électrique',
  moto: 'Moto',
  velo: 'Vélo électrique',
  autre: 'Autre véhicule',
};

export default function GarageScreen() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setError(null);
    try {
      setVehicles(await listVehiclesByOwner(userId));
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

  return (
    <Screen refreshing={false} onRefresh={() => void load()}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Title>MON GARAGE</Title>
          <Text style={styles.subtitle}>
            {vehicles.length} véhicule{vehicles.length > 1 ? 's' : ''} enregistré{vehicles.length > 1 ? 's' : ''}
          </Text>
        </View>
        <Button label="Ajouter" icon="add" small fullWidth={false} onPress={() => router.push('/garage/ajouter')} />
      </View>

      {loading ? (
        <LoadingView label="Chargement du garage…" />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void load()} />
      ) : vehicles.length === 0 ? (
        <EmptyState
          icon="construct-outline"
          title="Garage vide"
          message="Enregistre ta trottinette, ta moto ou ton vélo électrique avec ses specs et ses photos."
          actionLabel="Ajouter mon premier véhicule"
          onAction={() => router.push('/garage/ajouter')}
        />
      ) : (
        <>
          <SectionHeader title="Mes véhicules" subtitle="Appuie pour modifier les détails" />
          <View style={{ gap: spacing.sm }}>
            {vehicles.map((vehicle) => (
              <Card key={vehicle.id} onPress={() => router.push(`/vehicule/${vehicle.id}`)} style={styles.card}>
                {vehicle.photos[0] ? (
                  <Image source={{ uri: vehicle.photos[0] }} style={styles.photo} contentFit="cover" />
                ) : (
                  <View style={[styles.photo, styles.fallback]}>
                    <Ionicons name="bicycle" size={26} color={colors.redBright} />
                  </View>
                )}
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.name}>
                    {vehicle.brand} {vehicle.model}
                  </Text>
                  <Text style={styles.type}>{TYPE_LABELS[vehicle.type]}</Text>
                  <View style={styles.specs}>
                    {vehicle.year != null ? <Badge label={String(vehicle.year)} tone="neutral" /> : null}
                    {vehicle.max_speed_kmh != null ? (
                      <Badge label={`${vehicle.max_speed_kmh} km/h`} tone="red" icon="speedometer-outline" />
                    ) : null}
                    {vehicle.range_km != null ? (
                      <Badge label={`${vehicle.range_km} km`} tone="neutral" icon="battery-half-outline" />
                    ) : null}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
              </Card>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.md },
  subtitle: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textFaint, marginTop: 2 },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  photo: { width: 74, height: 74, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
  fallback: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  name: { fontFamily: fonts.display, fontSize: 14, color: colors.text, letterSpacing: 0.3 },
  type: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint },
  specs: { flexDirection: 'row', gap: 5, flexWrap: 'wrap', marginTop: 2 },
});
