import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Chip, Input, Screen, SectionHeader } from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import { createRide } from '../../src/lib/api/rides';
import { friendlyError } from '../../src/lib/errors';
import { colors, fonts, radius, spacing } from '../../src/lib/theme';

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function defaultDate() {
  const date = new Date(Date.now() + 24 * 3600 * 1000);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const PRESETS = [
  { label: 'Mont-Royal', lat: 45.5036, lng: -73.5878 },
  { label: 'Vieux-Port', lat: 45.5019, lng: -73.5526 },
  { label: 'Olympique', lat: 45.5601, lng: -73.5516 },
  { label: 'Lachine', lat: 45.4341, lng: -73.6756 },
];

export default function CreerSortieScreen() {
  const params = useLocalSearchParams<{ groupId?: string }>();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(defaultDate());
  const [time, setTime] = useState('19:00');
  const [meetingPoint, setMeetingPoint] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function pickCover() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photos', 'Autorise l’accès aux photos pour ajouter une image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    setCoverUri(result.assets[0].uri);
  }

  async function submit() {
    const startsAt = new Date(`${date}T${time || '00:00'}:00`);
    if (Number.isNaN(startsAt.getTime())) {
      Alert.alert('Sortie', 'Vérifie la date et l’heure (AAAA-MM-JJ et HH:MM).');
      return;
    }
    setSaving(true);
    try {
      const ride = await createRide({
        createdBy: userId,
        title,
        description,
        startsAt: startsAt.toISOString(),
        meetingPoint,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        groupId: params.groupId ?? null,
        coverUri,
      });
      router.replace(`/sorties/${ride.id}`);
    } catch (err) {
      Alert.alert('Sortie', friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Button label="Retour" variant="ghost" icon="chevron-back" small fullWidth={false} onPress={() => router.back()} />
      </View>

      <SectionHeader
        title="NOUVELLE SORTIE"
        subtitle={params.groupId ? 'Sortie liée à ton groupe' : 'Rassemble les riders de Montréal'}
      />

      <Pressable style={styles.coverPicker} onPress={() => void pickCover()} accessibilityLabel="Choisir une image de sortie">
        {coverUri ? (
          <Image source={{ uri: coverUri }} style={styles.cover} contentFit="cover" />
        ) : (
          <View style={styles.coverEmpty}>
            <Ionicons name="image-outline" size={26} color={colors.redBright} />
            <Text style={styles.coverText}>Ajouter une image</Text>
          </View>
        )}
      </Pressable>

      <Input label="Titre de la sortie *" placeholder="Ex. Ride nocturne au Mont-Royal" value={title} onChangeText={setTitle} maxLength={80} />
      <Input
        label="Détails"
        placeholder="Parcours, niveau, ce qu’il faut apporter…"
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={4}
        style={{ minHeight: 90, textAlignVertical: 'top' }}
        maxLength={1000}
      />

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Input label="Date *" placeholder="AAAA-MM-JJ" value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" />
        </View>
        <View style={{ width: 110 }}>
          <Input label="Heure *" placeholder="HH:MM" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" />
        </View>
      </View>

      <Input label="Point de rencontre *" placeholder="Ex. Stationnement du parc Jeanne-Mance" value={meetingPoint} onChangeText={setMeetingPoint} maxLength={160} />

      <Text style={styles.label}>Point sur la carte (optionnel)</Text>
      <View style={styles.chips}>
        {PRESETS.map((preset) => {
          const active = coords?.lat === preset.lat && coords?.lng === preset.lng;
          return (
            <Chip
              key={preset.label}
              label={preset.label}
              icon="location"
              active={active}
              onPress={() => setCoords(active ? null : { lat: preset.lat, lng: preset.lng })}
            />
          );
        })}
      </View>
      <Text style={styles.hint}>
        {coords
          ? `Position enregistrée : ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}. Elle sera affichée sur la carte en direct.`
          : 'Sans coordonnées, la sortie reste visible mais n’apparaît pas sur la carte.'}
      </Text>

      <Button label="Publier la sortie" icon="flag" loading={saving} onPress={() => void submit()} style={{ marginTop: spacing.md }} />

      {params.groupId ? (
        <Card style={{ marginTop: spacing.sm }}>
          <Text style={styles.hint}>Cette sortie sera rattachée au groupe et visible par ses membres.</Text>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', marginBottom: spacing.sm },
  coverPicker: { marginBottom: spacing.sm },
  cover: { width: '100%', height: 140, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  coverEmpty: {
    height: 140,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  coverText: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
  row: { flexDirection: 'row', gap: spacing.xs },
  label: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.textMuted, marginTop: spacing.xs },
  chips: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 },
  hint: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint, lineHeight: 16, marginTop: 6 },
});
