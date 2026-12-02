import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorView,
  LoadingView,
  Screen,
  SectionHeader,
} from '../../src/components/ui';
import { PostCard } from '../../src/components/PostCard';
import { useAuth } from '../../src/lib/auth';
import {
  follow,
  getProfileById,
  getProfileStats,
  isFollowing,
  listSuggestedProfiles,
  searchProfiles,
  unfollow,
} from '../../src/lib/api/profiles';
import { listFeed } from '../../src/lib/api/posts';
import { listVehiclesByOwner } from '../../src/lib/api/vehicles';
import { getOrCreateConversation } from '../../src/lib/api/messages';
import { friendlyError } from '../../src/lib/errors';
import { displayName, formatDate } from '../../src/lib/format';
import { colors, fonts, radius, spacing } from '../../src/lib/theme';
import type { Post, Profile, Vehicle } from '../../src/lib/types';

export default function ProfilPublicScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState({ posts: 0, followers: 0, following: 0, vehicles: 0 });
  const [posts, setPosts] = useState<Post[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!username) return;
    setError(null);
    try {
      let found: Profile | null = null;
      if (username === 'moi' && userId) {
        found = await getProfileById(userId);
      } else {
        const results = await searchProfiles(username, 20);
        const match = results.find((item) => item.username.toLowerCase() === username.toLowerCase());
        if (match) found = await getProfileById(match.id);
      }
      if (!found) {
        setError('Ce rider est introuvable.');
        return;
      }
      setProfile(found);
      const [profileStats, feed, garage, followed] = await Promise.all([
        getProfileStats(found.id),
        listFeed(userId, { authorId: found.id, limit: 20 }),
        listVehiclesByOwner(found.id),
        found.id === userId ? Promise.resolve(false) : isFollowing(userId, found.id),
      ]);
      setStats(profileStats);
      setPosts(feed);
      setVehicles(garage);
      setFollowing(followed);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [username, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleFollow() {
    if (!profile) return;
    setBusy(true);
    try {
      if (following) {
        await unfollow(userId, profile.id);
      } else {
        await follow(userId, profile.id);
      }
      setFollowing(!following);
      setStats((prev) => ({ ...prev, followers: Math.max(0, prev.followers + (following ? -1 : 1)) }));
    } catch (err) {
      Alert.alert('Abonnement', friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function openChat() {
    if (!profile) return;
    try {
      const conversationId = await getOrCreateConversation(profile.id);
      router.push(`/messages/${conversationId}`);
    } catch (err) {
      Alert.alert('Messagerie', friendlyError(err));
    }
  }

  if (loading) {
    return (
      <Screen>
        <LoadingView label="Chargement du profil…" />
      </Screen>
    );
  }

  if (error || !profile) {
    return (
      <Screen>
        <ErrorView message={error ?? 'Profil introuvable.'} onRetry={() => void load()} />
      </Screen>
    );
  }

  const isMe = profile.id === userId;

  return (
    <Screen refreshing={false} onRefresh={() => void load()}>
      <Card style={styles.hero}>
        <Avatar uri={profile.avatar_url} name={displayName(profile)} size={88} ring />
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
        <Text style={styles.bio}>{profile.bio?.trim() ? profile.bio : 'Aucune bio pour le moment.'}</Text>
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={13} color={colors.redBright} />
          <Text style={styles.metaText}>{profile.city || 'Montréal'}</Text>
          <Ionicons name="calendar-outline" size={13} color={colors.redBright} style={{ marginLeft: spacing.sm }} />
          <Text style={styles.metaText}>Membre depuis {formatDate(profile.created_at)}</Text>
        </View>
        <View style={styles.statsRow}>
          <Stat label="Publications" value={stats.posts} />
          <Stat label="Abonnés" value={stats.followers} />
          <Stat label="Abonnements" value={stats.following} />
          <Stat label="Véhicules" value={stats.vehicles} />
        </View>
        {!isMe ? (
          <View style={styles.actions}>
            <Button
              label={following ? 'Se désabonner' : "S'abonner"}
              icon={following ? 'person-remove-outline' : 'person-add-outline'}
              variant={following ? 'secondary' : 'primary'}
              small
              loading={busy}
              onPress={() => void toggleFollow()}
            />
            <Button label="Message" icon="chatbubble-outline" variant="secondary" small onPress={() => void openChat()} />
          </View>
        ) : (
          <Button
            label="Modifier mon profil"
            icon="create-outline"
            small
            onPress={() => router.push('/parametres')}
            style={{ marginTop: spacing.sm }}
          />
        )}
      </Card>

      <SectionHeader title="Garage" subtitle={`${vehicles.length} véhicule${vehicles.length > 1 ? 's' : ''}`} />
      {vehicles.length === 0 ? (
        <EmptyState icon="construct-outline" title="Garage vide" message="Ce rider n’a pas encore ajouté de véhicule." />
      ) : (
        <View style={styles.vehicles}>
          {vehicles.map((vehicle) => (
            <Card key={vehicle.id} style={styles.vehicleCard} onPress={() => router.push(`/garage/${vehicle.id}`)}>
              {vehicle.photos[0] ? (
                <Image source={{ uri: vehicle.photos[0] }} style={styles.vehiclePhoto} contentFit="cover" />
              ) : (
                <View style={[styles.vehiclePhoto, styles.vehicleFallback]}>
                  <Ionicons name="bicycle" size={20} color={colors.redBright} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.vehicleName}>{vehicle.brand} {vehicle.model}</Text>
                <Text style={styles.metaText}>
                  {vehicle.year ?? '—'} · {vehicle.max_speed_kmh != null ? `${vehicle.max_speed_kmh} km/h` : 'Vitesse n/d'}
                </Text>
              </View>
            </Card>
          ))}
        </View>
      )}

      <SectionHeader title="Publications" />
      {posts.length === 0 ? (
        <EmptyState icon="images-outline" title="Aucune publication" message="Ce rider n’a rien publié pour l’instant." />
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

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: spacing.lg, gap: 2 },
  name: { fontFamily: fonts.display, fontSize: 19, color: colors.text, letterSpacing: 0.5, marginTop: spacing.sm },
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
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' },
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
  actions: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.md, flexWrap: 'wrap', justifyContent: 'center' },
  vehicles: { gap: spacing.sm },
  vehicleCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  vehiclePhoto: { width: 50, height: 50, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
  vehicleFallback: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  vehicleName: { fontFamily: fonts.display, fontSize: 13, color: colors.text, letterSpacing: 0.3 },
});
