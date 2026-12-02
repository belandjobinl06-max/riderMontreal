import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Button, Chip, Input, SectionHeader } from '../ui';
import type { Vehicle, VehicleType } from '../../lib/types';
import { colors, fonts, radius, spacing } from '../../lib/theme';

export type VehicleFormValues = {
  type: VehicleType;
  brand: string;
  model: string;
  year: string;
  power: string;
  maxSpeed: string;
  range: string;
  description: string;
  photoUris: string[];
};

const TYPES: { value: VehicleType; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { value: 'trottinette', label: 'Trottinette', icon: 'flash' },
  { value: 'moto', label: 'Moto', icon: 'bicycle' },
  { value: 'velo', label: 'Vélo élec.', icon: 'bicycle-outline' },
  { value: 'autre', label: 'Autre', icon: 'ellipsis-horizontal' },
];

export function initialValues(vehicle?: Vehicle | null): VehicleFormValues {
  return {
    type: vehicle?.type ?? 'trottinette',
    brand: vehicle?.brand ?? '',
    model: vehicle?.model ?? '',
    year: vehicle?.year != null ? String(vehicle.year) : '',
    power: vehicle?.power ?? '',
    maxSpeed: vehicle?.max_speed_kmh != null ? String(vehicle.max_speed_kmh) : '',
    range: vehicle?.range_km != null ? String(vehicle.range_km) : '',
    description: vehicle?.description ?? '',
    photoUris: [],
  };
}

export function validate(values: VehicleFormValues): string | null {
  if (values.brand.trim().length < 1) return 'Indique la marque du véhicule.';
  if (values.model.trim().length < 1) return 'Indique le modèle du véhicule.';
  if (values.year && (!/^\d{4}$/.test(values.year) || Number(values.year) < 1950)) {
    return 'Année invalide (format AAAA).';
  }
  return null;
}

export function VehicleForm({
  values,
  onChange,
  existingPhotos = [],
}: {
  values: VehicleFormValues;
  onChange: (next: VehicleFormValues) => void;
  existingPhotos?: string[];
}) {
  const patch = (partial: Partial<VehicleFormValues>) => onChange({ ...values, ...partial });

  async function pickPhotos() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photos', 'Autorise l’accès aux photos pour ajouter des images à ton véhicule.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 4,
      quality: 0.8,
    });
    if (result.canceled) return;
    patch({ photoUris: [...values.photoUris, ...result.assets.map((asset) => asset.uri)].slice(0, 6) });
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title="Type de véhicule" />
      <View style={styles.chips}>
        {TYPES.map((type) => (
          <Chip
            key={type.value}
            label={type.label}
            icon={type.icon}
            active={values.type === type.value}
            onPress={() => patch({ type: type.value })}
          />
        ))}
      </View>

      <SectionHeader title="Identification" />
      <Input label="Marque *" placeholder="Ex. Segway, Sur-Ron, Aprilia" value={values.brand} onChangeText={(brand) => patch({ brand })} />
      <Input label="Modèle *" placeholder="Ex. Ninebot Max G2" value={values.model} onChangeText={(model) => patch({ model })} />
      <Input
        label="Année"
        placeholder="2024"
        keyboardType="number-pad"
        maxLength={4}
        value={values.year}
        onChangeText={(year) => patch({ year: year.replace(/\D/g, '') })}
      />

      <SectionHeader title="Performance" />
      <Input label="Puissance" placeholder="Ex. 1000 W" value={values.power} onChangeText={(power) => patch({ power })} />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Input
            label="Vitesse max (km/h)"
            placeholder="45"
            keyboardType="number-pad"
            value={values.maxSpeed}
            onChangeText={(maxSpeed) => patch({ maxSpeed: maxSpeed.replace(/\D/g, '') })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Input
            label="Autonomie (km)"
            placeholder="80"
            keyboardType="number-pad"
            value={values.range}
            onChangeText={(range) => patch({ range: range.replace(/\D/g, '') })}
          />
        </View>
      </View>

      <Input
        label="Description"
        placeholder="Modifications, usage, particularités…"
        value={values.description}
        onChangeText={(description) => patch({ description })}
        multiline
        numberOfLines={4}
        style={{ minHeight: 90, textAlignVertical: 'top' }}
        maxLength={1000}
      />

      <SectionHeader title="Photos" subtitle="Jusqu’à 6 photos" />
      <View style={styles.photos}>
        {existingPhotos.map((uri) => (
          <Image key={uri} source={{ uri }} style={styles.photo} contentFit="cover" />
        ))}
        {values.photoUris.map((uri) => (
          <View key={uri}>
            <Image source={{ uri }} style={styles.photo} contentFit="cover" />
            <Pressable
              style={styles.remove}
              onPress={() => patch({ photoUris: values.photoUris.filter((item) => item !== uri) })}
              accessibilityLabel="Retirer la photo"
            >
              <Ionicons name="close" size={12} color="#fff" />
            </Pressable>
          </View>
        ))}
        <Pressable style={styles.addPhoto} onPress={() => void pickPhotos()} accessibilityLabel="Ajouter des photos">
          <Ionicons name="camera-outline" size={20} color={colors.redBright} />
          <Text style={styles.addPhotoText}>Ajouter</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  photo: { width: 84, height: 84, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhoto: {
    width: 84,
    height: 84,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addPhotoText: { fontFamily: fonts.body, fontSize: 10, color: colors.textMuted },
});
