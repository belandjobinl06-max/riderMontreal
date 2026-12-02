import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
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
import { getProfileStats, uploadAvatar } from '../../src/lib/api/profiles';
import { listFeed } from '../../src/lib/api/posts';
import { listVehiclesByOwner } from '../../src/lib/api/vehicles';
import { PostCard } from '../../src/components/PostCard';
import { friendlyError } from '../../src/lib/errors';
import { displayName, formatDate } from '../../src/lib/format';
import { colors, fonts, radius, spacing } from '../../src/lib/theme';
import type { Post, Vehicle } from '../../src/lib/types';

export default function ProfilScreen() {
  const { profile, session, signOut, refreshProfile, isAdmin, isModerator } = useAuth();
  const userId = session?.user.id ?? '';
  const [stats, setStats] = useState({ posts: 0, followers: 0, following: 0, vehicles: 0 });
  const [posts, setPosts] = useState<Post[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    setError(null);
    try {
      const [profileStats, myPosts, myVehicles] = await Promise.all([
        getProfileStats(userId),
        listFeed(userId, { authorId: userId, limit: 20 }),
        listVehiclesByOwner(userId),
      ]);
      setStats(profileStats);
      setPosts(myPosts);
      setVehicles(myVehicles);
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
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]) return;
    setUploading(true);
    try {
      await uploadAvatar(userId, result.assets[0].uri);
      await refreshProfile();
      await load();
    } catch (err) {
      Alert.alert('Photo de profil', friendlyError(err));
    } finally {
      setUploading(false);
    }
  }

  async function confirmSignOut() {
    Alert.alert('Déconnexion', 'Veux-tu vraiment te déconnecter de RIDER MONTRÉAL ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Me déconnecter',
        style: 'destructive',
        onPress: () => {
          void signOut();
        },
      },
    ]);
  }

  if (!profile) {
    return (
      <Screen>
        <LoadingView label="Chargement du profil…" />
      </Screen>
    );
  }

  return (
    <Screen refreshing={false} onRefresh={() => void load()}>
      <Card style={styles.hero}>
        <Pressable onPress={() => void changeAvatar()} accessibilityLabel="Changer la photo de profil">
          <Avatar uri={profile.avatar_url} name={displayName(profile)} size={92} ring />
          <View style={styles.cameraBadge}>
            <Ionicons name={uploading ? 'hourglass' : 'camera'} size={13} color="#fff" />
          </View>
        </Pressable>

        <Text style={styles.name}>{displayName(profile)}</Text>
        <Text style={styles.username}>@{profile.username}</Text>
        {profile.role !== 'rider' ? (
          <Badge
            label={profile.role === 'admin' ? 'Administrateur' : 'Modérateur'}
            tone="red"
            icon="shield-checkmark"
            style={{ marginTop: 6 }}
          />
        ) : null}
        {profile.is_suspended ? (
          <Badge label="Compte suspendu" tone="warning" icon="lock-closed" style={{ marginTop: 6 }} />
        ) : null}

        <Text style={styles.bio}>
          {profile.bio?.trim() ? profile.bio : 'Ajoute une bio pour présenter ton style de ride.'}
        </Text>

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="location-outline" size={13} color={colors.redBright} />
            <Text style={styles.metaText}>{profile.city || 'Montréal'}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="calendar-outline" size={13} color={colors.redBright} />
            <Text style={styles.metaText}>Membre depuis {formatDate(profile.created_at)}</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <Stat label="Publications" value={stats.posts} />
          <Stat label="Abonnés" value={stats.followers} />
          <Stat label="Abonnements" value={stats.following} />
          <Stat label="Véhicules" value={stats.vehicles} />
        </View>

        <View style={styles.heroActions}>
          <Button label="Modifier mon profil" icon="create-outline" variant="primary" small onPress={() => router.push('/parametres')} />
          <Button label="Notifications" icon="notifications-outline" variant="secondary" small onPress={() => router.push('/notifications')} />
        </View>
      </Card>

      <SectionHeader title="Mon garage" actionLabel="Gérer" onAction={() => router.push('/garage')} />
      {vehicles.length === 0 ? (
        <EmptyState
          icon="construct-outline"
          title="Garage vide"
          message="Ajoute ta trottinette, ta moto ou ton vélo électrique avec ses specs et ses photos."
          actionLabel="Ajouter un véhicule"
          onAction={() => router.push('/garage/ajouter')}
        />
      ) : (
        <View style={styles.vehicles}>
          {vehicles.slice(0, 3).map((vehicle) => (
            <Card key={vehicle.id} style={styles.vehicleCard} onPress={() => router.push(`/garage/${vehicle.id}`)}>
              {vehicle.photos[0] ? (
                <Image source={{ uri: vehicle.photos[0] }} style={styles.vehiclePhoto} contentFit="cover" />
              ) : (
                <View style={[styles.vehiclePhoto, styles.vehicleFallback]}>
                  <Ionicons name="bicycle" size={22} color={colors.redBright} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.vehicleName}>{vehicle.brand} {vehicle.model}</Text>
                <Text style={styles.vehicleMeta}>
                  {vehicle.year ?? '—'} · {vehicle.max_speed_kmh != null ? `${vehicle.max_speed_kmh} km/h` : 'Vitesse n/d'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
            </Card>
          ))}
        </View>
      )}

      <SectionHeader title="Paramètres" />
      <Card style={styles.menu}>
        <MenuRow icon="person-outline" label="Modifier mon profil" onPress={() => router.push('/parametres')} />
        <Divider />
        <MenuRow icon="notifications-outline" label="Notifications" onPress={() => router.push('/notifications')} />
        <Divider />
        <MenuRow icon="construct-outline" label="Mon garage" onPress={() => router.push('/garage')} />
        <Divider />
        <MenuRow icon="shield-checkmark-outline" label="Sécurité et mot de passe" onPress={() => router.push('/parametres')} />
        {isAdmin || isModerator ? (
          <>
            <Divider />
            <MenuRow
              icon="grid-outline"
              label="Tableau de bord administrateur"
              onPress={() => router.push('/admin')}
              highlight
            />
          </>
        ) : null}
        <Divider />
        <MenuRow icon="log-out-outline" label="Me déconnecter" onPress={() => void confirmSignOut()} danger />
      </Card>

      <SectionHeader title="Mes publications" />
      {loading ? (
        <LoadingView label="Chargement de tes publications…" />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void load()} />
      ) : posts.length === 0 ? (
        <EmptyState
          icon="images-outline"
          title="Aucune publication"
          message="Partage ta première photo ou vidéo dans le fil d’actualité."
          actionLabel="Aller au fil"
          onAction={() => router.push('/(tabs)')}
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={userId}
              onChanged={() => void load()}
              onDeleted={() => void load()}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function MenuRow({
  icon,
  label,
  onPress,
  danger,
  highlight,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  danger?: boolean;
  highlight?: boolean;
}) {
  const tint = danger ? colors.danger : highlight ? colors.redBright : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name={icon} size={18} color={tint} />
      <Text style={[styles.menuLabel, { color: tint }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: spacing.lg, gap: 2 },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  name: { fontFamily: fonts.display, fontSize: 20, color: colors.text, letterSpacing: 0.6, marginTop: spacing.sm },
  username: { fontFamily: fonts.body, fontSize: 12, color: colors.textFaint },
  bio: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  metaRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
  statsRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    width: '100%',
    justifyContent: 'space-around',
  },
  stat: { alignItems: 'center' },
  statValue: { fontFamily: fonts.display, fontSize: 17, color: colors.text },
  statLabel: { fontFamily: fonts.body, fontSize: 9.5, color: colors.textFaint, letterSpacing: 0.4, marginTop: 1 },
  heroActions: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.md, flexWrap: 'wrap', justifyContent: 'center' },
  vehicles: { gap: spacing.sm },
  vehicleCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  vehiclePhoto: { width: 54, height: 54, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
  vehicleFallback: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  vehicleName: { fontFamily: fonts.display, fontSize: 13, color: colors.text, letterSpacing: 0.3 },
  vehicleMeta: { fontFamily: fonts.body, fontSize: 11, color: colors.textFaint, marginTop: 2 },
  menu: { paddingVertical: 2 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 12 },
  menuLabel: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 13 },
});
