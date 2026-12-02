import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Button, Chip, Input, Screen, SectionHeader } from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import { createGroup } from '../../src/lib/api/groups';
import { friendlyError } from '../../src/lib/errors';
import { colors, fonts, radius, spacing } from '../../src/lib/theme';

export default function CreerGroupeScreen() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('Montréal');
  const [isPrivate, setIsPrivate] = useState(false);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function pickCover() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photos', 'Autorise l’accès aux photos pour choisir une image de groupe.');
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
    if (name.trim().length < 3) {
      Alert.alert('Groupe', 'Le nom du groupe doit contenir au moins 3 caractères.');
      return;
    }
    setSaving(true);
    try {
      const group = await createGroup({
        ownerId: userId,
        name,
        description,
        city,
        isPrivate,
        coverUri,
      });
      router.replace(`/groupes/${group.id}`);
    } catch (err) {
      Alert.alert('Groupe', friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Button label="Retour" variant="ghost" icon="chevron-back" small fullWidth={false} onPress={() => router.back()} />
      </View>

      <SectionHeader title="NOUVEAU GROUPE" subtitle="Rassemble ton crew de riders" />

      <Pressable style={styles.coverPicker} onPress={() => void pickCover()} accessibilityLabel="Choisir une image de groupe">
        {coverUri ? (
          <Image source={{ uri: coverUri }} style={styles.cover} contentFit="cover" />
        ) : (
          <View style={styles.coverEmpty}>
            <Ionicons name="image-outline" size={26} color={colors.redBright} />
            <Text style={styles.coverText}>Ajouter une image de couverture</Text>
          </View>
        )}
      </Pressable>

      <Input label="Nom du groupe *" placeholder="Ex. Riders du Plateau" value={name} onChangeText={setName} maxLength={60} />
      <Input
        label="Description"
        placeholder="Style de ride, niveau, quartier, règles du groupe…"
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={4}
        style={{ minHeight: 90, textAlignVertical: 'top' }}
        maxLength={800}
      />
      <Input label="Ville" placeholder="Montréal" value={city} onChangeText={setCity} />

      <Text style={styles.label}>Confidentialité</Text>
      <View style={styles.chips}>
        <Chip label="Public" icon="globe-outline" active={!isPrivate} onPress={() => setIsPrivate(false)} />
        <Chip label="Privé" icon="lock-closed-outline" active={isPrivate} onPress={() => setIsPrivate(true)} />
      </View>
      <Text style={styles.hint}>
        Un groupe public est visible dans la communauté. Un groupe privé reste accessible seulement aux membres invités.
      </Text>

      <Button label="Créer le groupe" icon="checkmark" loading={saving} onPress={() => void submit()} style={{ marginTop: spacing.md }} />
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
  label: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.textMuted, marginTop: spacing.xs },
  chips: { flexDirection: 'row', gap: spacing.xs, marginTop: 4 },
  hint: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint, lineHeight: 16, marginTop: 6 },
});
