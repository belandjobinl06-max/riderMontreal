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
  ErrorView,
  LoadingView,
  Screen,
  SectionHeader,
} from '../../src/components/ui';
import { VehicleForm, initialValues, validate, type VehicleFormValues } from '../../src/components/VehicleForm';
import { useAuth } from '../../src/lib/auth';
import { deleteVehicle, getVehicle, removeVehiclePhoto, updateVehicle } from '../../src/lib/api/vehicles';
import { friendlyError } from '../../src/lib/errors';
import { displayName, formatDate } from '../../src/lib/format';
import { colors, fonts, radius, spacing } from '../../src/lib/theme';
import type { Vehicle, VehicleType } from '../../src/lib/types';

const TYPE_LABELS: Record<VehicleType, string> = {
  trottinette: 'Trottinette électrique',
  moto: 'Moto',
  velo: 'Vélo électrique',
  autre: 'Autre véhicule',
};

export default function VehiculeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<VehicleFormValues>(initialValues());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const found = await getVehicle(id);
      setVehicle(found);
      setValues(initialValues(found));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    const problem = validate(values);
    if (problem) {
      Alert.alert('Vérification', problem);
      return;
    }
    if (!vehicle) return;
    setSaving(true);
    try {
      await updateVehicle(vehicle.id, userId, {
        type: values.type,
        brand: values.brand.trim(),
        model: values.model.trim(),
        year: values.year ? Number(values.year) : null,
        power: values.power.trim(),
        max_speed_kmh: values.maxSpeed ? Number(values.maxSpeed) : null,
        range_km: values.range ? Number(values.range) : null,
        description: values.description.trim(),
        photoUris: values.photoUris,
      });
      setEditing(false);
      await load();
    } catch (err) {
      Alert.alert('Garage', friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!vehicle) return;
    Alert.alert('Supprimer', `Retirer ${vehicle.brand} ${vehicle.model} de ton garage ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteVehicle(vehicle.id);
              router.replace('/garage');
            } catch (err) {
              Alert.alert('Garage', friendlyError(err));
            }
          })();
        },
      },
    ]);
  }

  function confirmRemovePhoto(url: string) {
    Alert.alert('Photo', 'Retirer cette photo du véhicule ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await removeVehiclePhoto(vehicle!.id, url);
              await load();
            } catch (err) {
              Alert.alert('Photo', friendlyError(err));
            }
          })();
        },
      },
    ]);
  }

  if (loading) {
    return (
      <Screen>
        <LoadingView label="Chargement du véhicule…" />
      </Screen>
    );
  }

  if (error || !vehicle) {
    return (
      <Screen>
        <ErrorView message={error ?? 'Véhicule introuvable.'} onRetry={() => void load()} />
      </Screen>
    );
  }

  const mine = vehicle.owner_id === userId;

  return (
    <Screen refreshing={false} onRefresh={() => void load()}>
      <View style={styles.header}>
        <Button label="Retour" variant="ghost" icon="chevron-back" small fullWidth={false} onPress={() => router.back()} />
        {mine && !editing ? (
          <View style={styles.headerActions}>
            <Button label="Modifier" variant="secondary" icon="create-outline" small fullWidth={false} onPress={() => setEditing(true)} />
            <Button label="Supprimer" variant="danger" icon="trash-outline" small fullWidth={false} onPress={confirmDelete} />
          </View>
        ) : null}
      </View>

      {editing ? (
        <>
          <SectionHeader title="MODIFIER" subtitle="Mets à jour les specs du véhicule" />
          <VehicleForm values={values} onChange={setValues} existingPhotos={vehicle.photos} />
          <Button label="Enregistrer" icon="checkmark" loading={saving} onPress={() => void save()} style={{ marginTop: spacing.md }} />
          <Button label="Annuler" variant="ghost" onPress={() => setEditing(false)} style={{ marginTop: spacing.xs }} />
        </>
      ) : (
        <>
          {vehicle.photos.length > 0 ? (
            <View style={styles.gallery}>
              {vehicle.photos.map((url) => (
                <Pressable key={url} onLongPress={mine ? () => confirmRemovePhoto(url) : undefined} style={styles.galleryItem}>
                  <Image source={{ uri: url }} style={styles.galleryImage} contentFit="cover" />
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={styles.noPhoto}>
              <Ionicons name="image-outline" size={28} color={colors.textFaint} />
              <Text style={styles.noPhotoText}>Aucune photo</Text>
            </View>
          )}

          <Card style={{ gap: spacing.sm }}>
            <View style={styles.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>
                  {vehicle.brand} {vehicle.model}
                </Text>
                <Text style={styles.subtitle}>{TYPE_LABELS[vehicle.type]}</Text>
              </View>
              {vehicle.year != null ? <Badge label={String(vehicle.year)} tone="neutral" /> : null}
            </View>

            <Divider />

            <View style={styles.specGrid}>
              <Spec icon="flash-outline" label="Puissance" value={vehicle.power || 'Non précisée'} />
              <Spec
                icon="speedometer-outline"
                label="Vitesse max"
                value={vehicle.max_speed_kmh != null ? `${vehicle.max_speed_kmh} km/h` : 'Non précisée'}
              />
              <Spec
                icon="battery-half-outline"
                label="Autonomie"
                value={vehicle.range_km != null ? `${vehicle.range_km} km` : 'Non précisée'}
              />
              <Spec icon="calendar-outline" label="Ajouté le" value={formatDate(vehicle.created_at)} />
            </View>

            {vehicle.description ? (
              <>
                <Divider />
                <Text style={styles.description}>{vehicle.description}</Text>
              </>
            ) : null}
          </Card>

          {vehicle.owner ? (
            <Card
              style={styles.owner}
              onPress={() => vehicle.owner?.username && router.push(`/profil/${vehicle.owner.username}`)}
            >
              <Avatar uri={vehicle.owner.avatar_url} name={displayName(vehicle.owner)} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={styles.ownerName}>{displayName(vehicle.owner)}</Text>
                <Text style={styles.subtitle}>@{vehicle.owner.username}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Spec({
  icon,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
}) {
  return (
    <View style={styles.spec}>
      <Ionicons name={icon} size={16} color={colors.redBright} />
      <Text style={styles.specLabel}>{label}</Text>
      <Text style={styles.specValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm, gap: spacing.xs },
  headerActions: { flexDirection: 'row', gap: spacing.xs },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
  galleryItem: { width: '48.5%' },
  galleryImage: { width: '100%', height: 150, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  noPhoto: {
    height: 130,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: spacing.sm,
  },
  noPhotoText: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { fontFamily: fonts.display, fontSize: 18, color: colors.text, letterSpacing: 0.4 },
  subtitle: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textFaint, marginTop: 2 },
  specGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  spec: { width: '47%', gap: 2 },
  specLabel: { fontFamily: fonts.body, fontSize: 10, color: colors.textFaint, letterSpacing: 0.3 },
  specValue: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: colors.text },
  description: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted, lineHeight: 19 },
  owner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  ownerName: { fontFamily: fonts.display, fontSize: 13, color: colors.text, letterSpacing: 0.3 },
});
