import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  Input,
  Screen,
  SectionHeader,
} from '../src/components/ui';
import { useAuth } from '../src/lib/auth';
import { listVehiclesByOwner } from '../src/lib/api/vehicles';
import { listFeed } from '../src/lib/api/posts';
import { setGpsSharing } from '../src/lib/api/locations';
import { friendlyError } from '../src/lib/errors';
import { displayName, formatDate } from '../src/lib/format';
import { colors, fonts, radius, spacing } from '../src/lib/theme';

export default function ParametresScreen() {
  const { profile, session, updateProfile, updatePassword, deleteAccount, signOut, isModerator, refreshProfile } = useAuth();
  const userId = session?.user.id ?? '';

  const [displayNameValue, setDisplayNameValue] = useState(profile?.display_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [city, setCity] = useState(profile?.city ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [gpsDefault, setGpsDefault] = useState(Boolean(profile?.gps_sharing_enabled));

  const saveProfile = useCallback(async () => {
    if (username.trim().length < 3) {
      Alert.alert('Profil', 'Le nom d’utilisateur doit contenir au moins 3 caractères.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        display_name: displayNameValue.trim() || null,
        username: username.trim().toLowerCase(),
        bio: bio.trim(),
        city: city.trim(),
      });
      await refreshProfile();
      Alert.alert('Profil', 'Ton profil a été mis à jour.');
    } catch (err) {
      Alert.alert('Profil', friendlyError(err));
    } finally {
      setSavingProfile(false);
    }
  }, [bio, city, displayNameValue, refreshProfile, updateProfile, username]);

  async function changeAvatar() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photos', 'Autorise l’accès aux photos pour changer ta photo de profil.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
    });
    if (result.canceled || !result.assets[0]) return;
    try {
      await updateProfile({ avatar_url: result.assets[0].uri });
      await refreshProfile();
    } catch (err) {
      Alert.alert('Photo', friendlyError(err));
    }
  }

  async function savePassword() {
    if (password.length < 8) {
      Alert.alert('Mot de passe', 'Utilise au moins 8 caractères.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Mot de passe', 'Les deux mots de passe ne correspondent pas.');
      return;
    }
    setSavingPassword(true);
    try {
      await updatePassword(password);
      setPassword('');
      setConfirmPassword('');
      Alert.alert('Mot de passe', 'Ton mot de passe a été modifié.');
    } catch (err) {
      Alert.alert('Mot de passe', friendlyError(err));
    } finally {
      setSavingPassword(false);
    }
  }

  async function toggleGps(value: boolean) {
    setGpsDefault(value);
    try {
      if (userId) await setGpsSharing(userId, value);
      await refreshProfile();
    } catch (err) {
      setGpsDefault(!value);
      Alert.alert('GPS', friendlyError(err));
    }
  }

  async function exportData() {
    try {
      const [vehicles, posts] = await Promise.all([
        userId ? listVehiclesByOwner(userId) : Promise.resolve([]),
        userId ? listFeed(userId, { limit: 200, authorId: userId }) : Promise.resolve([]),
      ]);
      const payload = {
        exported_at: new Date().toISOString(),
        profile,
        vehicles,
        posts,
      };
      const json = JSON.stringify(payload, null, 2);
      if (Platform.OS === 'web') {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'rider-montreal-mes-donnees.json';
        link.click();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({ message: json, title: 'Mes données RIDER MONTRÉAL' });
      }
    } catch (err) {
      Alert.alert('Mes données', friendlyError(err));
    }
  }

  function confirmDeleteAccount() {
    Alert.alert(
      'Supprimer mon compte',
      'Cette action est définitive : profil, publications, messages et véhicules seront supprimés.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer définitivement',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await deleteAccount();
                router.replace('/');
              } catch (err) {
                Alert.alert('Compte', friendlyError(err));
              }
            })();
          },
        },
      ],
    );
  }

  function confirmSignOut() {
    Alert.alert('Déconnexion', 'Veux-tu te déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Déconnexion',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            await signOut();
            router.replace('/');
          })();
        },
      },
    ]);
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Button label="Retour" variant="ghost" icon="chevron-back" small fullWidth={false} onPress={() => router.back()} />
      </View>

      <SectionHeader title="PARAMÈTRES" subtitle="Profil, sécurité et confidentialité" />

      <Card style={styles.profileCard}>
        <Pressable onPress={() => void changeAvatar()} style={styles.avatarWrap} accessibilityLabel="Changer la photo de profil">
          <Avatar uri={profile?.avatar_url} name={displayName(profile)} size={72} ring />
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={13} color="#fff" />
          </View>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{displayName(profile)}</Text>
          <Text style={styles.meta}>@{profile?.username}</Text>
          <Text style={styles.meta}>Membre depuis le {formatDate(profile?.created_at)}</Text>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
            <Badge label={profile?.role ?? 'rider'} tone={profile?.role === 'admin' ? 'red' : 'neutral'} />
          </View>
        </View>
      </Card>

      <SectionHeader title="INFORMATIONS PUBLIQUES" />
      <Input label="Nom affiché" value={displayNameValue} onChangeText={setDisplayNameValue} maxLength={40} placeholder="Ton nom de rider" />
      <Input label="Nom d’utilisateur" value={username} onChangeText={setUsername} autoCapitalize="none" maxLength={24} placeholder="ex. rider_mtl" />
      <Input
        label="Biographie"
        value={bio}
        onChangeText={setBio}
        multiline
        numberOfLines={3}
        style={{ minHeight: 80, textAlignVertical: 'top' }}
        maxLength={300}
        placeholder="Ton style, ta machine, tes spots préférés…"
      />
      <Input label="Ville" value={city} onChangeText={setCity} maxLength={60} placeholder="Montréal" />
      <Button label="Enregistrer le profil" icon="save" loading={savingProfile} onPress={() => void saveProfile()} />

      <SectionHeader title="SÉCURITÉ" />
      <Input label="Nouveau mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" placeholder="8 caractères minimum" />
      <Input label="Confirmer le mot de passe" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoCapitalize="none" />
      <Button label="Modifier le mot de passe" variant="secondary" icon="lock-closed" loading={savingPassword} onPress={() => void savePassword()} />

      <SectionHeader title="CONFIDENTIALITÉ" />
      <Card style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>Partage GPS par défaut</Text>
          <Text style={styles.rowHint}>
            Quand c’est activé, l’onglet Carte peut partager ta position avec la communauté. Tu peux couper à tout moment.
          </Text>
        </View>
        <Switch
          value={gpsDefault}
          onValueChange={(value) => void toggleGps(value)}
          trackColor={{ false: colors.surfaceAlt, true: colors.red }}
          thumbColor="#fff"
        />
      </Card>
      <Card style={styles.row} onPress={() => void exportData()}>
        <Ionicons name="download-outline" size={18} color={colors.redBright} />
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>Exporter mes données</Text>
          <Text style={styles.rowHint}>Télécharge un fichier JSON avec ton profil, tes véhicules et tes publications.</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </Card>

      <SectionHeader title="RACCOURCIS" />
      <Card style={styles.row} onPress={() => router.push('/notifications')}>
        <Ionicons name="notifications-outline" size={18} color={colors.redBright} />
        <Text style={styles.rowTitle}>Notifications</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </Card>
      <Card style={styles.row} onPress={() => router.push('/garage')}>
        <Ionicons name="construct-outline" size={18} color={colors.redBright} />
        <Text style={styles.rowTitle}>Mon garage</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </Card>
      {isModerator ? (
        <Card style={styles.row} onPress={() => router.push('/admin')}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.redBright} />
          <Text style={styles.rowTitle}>Administration</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
        </Card>
      ) : null}

      <SectionHeader title="COMPTE" />
      <Button label="Se déconnecter" variant="secondary" icon="log-out-outline" onPress={confirmSignOut} />
      <Button label="Supprimer mon compte" variant="danger" icon="trash-outline" onPress={confirmDeleteAccount} style={{ marginTop: spacing.xs }} />

      <Divider />
      <Text style={styles.footer}>
        RIDER MONTRÉAL · version 1.0.0{'\n'}
        Tes données sont protégées par les politiques RLS de Supabase. La position GPS n’est jamais partagée sans ton accord.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', marginBottom: spacing.sm },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatarWrap: { position: 'relative' },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  name: { fontFamily: fonts.display, fontSize: 15, color: colors.text, letterSpacing: 0.3 },
  meta: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint, marginTop: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  rowTitle: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 12.5, color: colors.text },
  rowHint: { fontFamily: fonts.body, fontSize: 10.5, color: colors.textFaint, marginTop: 2, lineHeight: 15 },
  footer: { fontFamily: fonts.body, fontSize: 10.5, color: colors.textFaint, textAlign: 'center', lineHeight: 16, paddingVertical: spacing.md },
  divider: { height: 1, backgroundColor: colors.border },
});
