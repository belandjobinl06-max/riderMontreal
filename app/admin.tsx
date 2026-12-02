import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorView,
  Input,
  LoadingView,
  Screen,
  SectionHeader,
} from '../src/components/ui';
import { useAuth } from '../src/lib/auth';
import {
  deleteGroupAsAdmin,
  deleteMemberAccount,
  deletePostAsModerator,
  getAdminStats,
  listGroupsForModeration,
  listMembers,
  listPostsForModeration,
  listReports,
  moderatePost,
  resolveReport,
  setMemberRole,
  setMemberSuspension,
  type AdminStats,
} from '../src/lib/api/admin';
import { friendlyError } from '../src/lib/errors';
import { displayName, formatDate, formatTimeAgo } from '../src/lib/format';
import { colors, fonts, spacing } from '../src/lib/theme';
import type { Profile, Report } from '../src/lib/types';

type Tab = 'membres' | 'signalements' | 'publications' | 'groupes';

type ModPost = { id: string; content: string; created_at: string; is_hidden: boolean; author: { username: string; display_name: string | null } | null };
type ModGroup = { id: string; name: string; member_count: number; created_at: string; is_private: boolean };

export default function AdminScreen() {
  const { profile, isAdmin, isModerator, ready } = useAuth();
  const [tab, setTab] = useState<Tab>('membres');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [members, setMembers] = useState<Profile[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [posts, setPosts] = useState<ModPost[]>([]);
  const [groups, setGroups] = useState<ModGroup[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [statsData, memberList, reportList, postList, groupList] = await Promise.all([
        getAdminStats(),
        listMembers(query),
        listReports(),
        listPostsForModeration(),
        listGroupsForModeration(),
      ]);
      setStats(statsData);
      setMembers(memberList);
      setReports(reportList);
      setPosts(postList);
      setGroups(groupList);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    if (!ready) return;
    if (!isModerator) {
      setLoading(false);
      return;
    }
    void load();
  }, [ready, isModerator, load]);

  async function toggleSuspend(member: Profile) {
    const action = member.is_suspended ? 'Réactiver' : 'Suspendre';
    Alert.alert(`${action} le compte`, `${displayName(member)} (@${member.username})`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: action,
        style: member.is_suspended ? 'default' : 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await setMemberSuspension(member.id, !member.is_suspended, member.is_suspended ? undefined : 'Suspension par la modération');
              await load();
            } catch (err) {
              Alert.alert('Modération', friendlyError(err));
            }
          })();
        },
      },
    ]);
  }

  function changeRole(member: Profile) {
    if (!isAdmin) {
      Alert.alert('Modération', 'Seuls les administrateurs peuvent changer les rôles.');
      return;
    }
    const next = member.role === 'admin' ? 'rider' : member.role === 'moderateur' ? 'admin' : 'moderateur';
    Alert.alert('Changer le rôle', `${displayName(member)} → ${next}`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Confirmer',
        onPress: () => {
          void (async () => {
            try {
              await setMemberRole(member.id, next);
              await load();
            } catch (err) {
              Alert.alert('Modération', friendlyError(err));
            }
          })();
        },
      },
    ]);
  }

  function removeMember(member: Profile) {
    if (!isAdmin) {
      Alert.alert('Modération', 'Seuls les administrateurs peuvent supprimer un compte.');
      return;
    }
    Alert.alert('Supprimer le compte', `Le profil de ${displayName(member)} sera définitivement supprimé.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteMemberAccount(member.id);
              await load();
            } catch (err) {
              Alert.alert('Modération', friendlyError(err));
            }
          })();
        },
      },
    ]);
  }

  async function setReportStatus(report: Report, status: Report['status']) {
    try {
      await resolveReport(report.id, status);
      await load();
    } catch (err) {
      Alert.alert('Signalements', friendlyError(err));
    }
  }

  async function toggleHidden(post: ModPost) {
    try {
      await moderatePost(post.id, !post.is_hidden);
      await load();
    } catch (err) {
      Alert.alert('Publications', friendlyError(err));
    }
  }

  function deletePost(post: ModPost) {
    Alert.alert('Supprimer la publication', 'Cette publication sera retirée du fil.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deletePostAsModerator(post.id);
              await load();
            } catch (err) {
              Alert.alert('Publications', friendlyError(err));
            }
          })();
        },
      },
    ]);
  }

  function deleteGroup(group: ModGroup) {
    Alert.alert('Supprimer le groupe', `Le groupe « ${group.name} » sera supprimé.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteGroupAsAdmin(group.id);
              await load();
            } catch (err) {
              Alert.alert('Groupes', friendlyError(err));
            }
          })();
        },
      },
    ]);
  }

  if (loading) {
    return (
      <Screen>
        <LoadingView label="Chargement du tableau de bord…" />
      </Screen>
    );
  }

  if (!isModerator) {
    return (
      <Screen>
        <View style={styles.header}>
          <Button label="Retour" variant="ghost" icon="chevron-back" small fullWidth={false} onPress={() => router.back()} />
        </View>
        <EmptyState
          icon="shield-outline"
          title="Accès réservé"
          message={`Le tableau de bord est réservé aux modérateurs et administrateurs. Ton rôle actuel : ${profile?.role ?? 'rider'}.`}
        />
      </Screen>
    );
  }

  return (
    <Screen refreshing={false} onRefresh={() => void load()}>
      <View style={styles.header}>
        <Button label="Retour" variant="ghost" icon="chevron-back" small fullWidth={false} onPress={() => router.back()} />
        <Badge label={profile?.role === 'admin' ? 'Administrateur' : 'Modérateur'} tone="red" icon="shield-checkmark" />
      </View>

      <SectionHeader title="ADMINISTRATION" subtitle="Modération de la communauté RIDER MONTRÉAL" />

      {error ? <ErrorView message={error} onRetry={() => void load()} /> : null}

      {stats ? (
        <View style={styles.stats}>
          <Stat label="Membres" value={stats.members ?? 0} icon="people" />
          <Stat label="Publications" value={stats.posts ?? 0} icon="images" />
          <Stat label="Groupes" value={stats.groups ?? 0} icon="chatbubbles" />
          <Stat label="En direct" value={stats.liveRiders ?? 0} icon="navigate" />
          <Stat label="Signalements" value={stats.openReports ?? 0} icon="warning" />
        </View>
      ) : null}

      <View style={styles.tabs}>
        <Chip label="Membres" active={tab === 'membres'} onPress={() => setTab('membres')} icon="people" />
        <Chip label="Signalements" active={tab === 'signalements'} onPress={() => setTab('signalements')} icon="warning" />
        <Chip label="Publications" active={tab === 'publications'} onPress={() => setTab('publications')} icon="images" />
        <Chip label="Groupes" active={tab === 'groupes'} onPress={() => setTab('groupes')} icon="chatbubbles" />
      </View>

      {tab === 'membres' ? (
        <View style={{ gap: spacing.xs }}>
          <Input icon="search" placeholder="Rechercher un membre" value={query} onChangeText={setQuery} autoCapitalize="none" />
          {members.length === 0 ? (
            <EmptyState icon="people-outline" title="Aucun membre" message="Aucun résultat pour cette recherche." />
          ) : (
            members.map((member) => (
              <Card key={member.id} style={{ gap: spacing.sm }}>
                <Pressable style={styles.memberTop} onPress={() => router.push(`/profil/${member.username}`)}>
                  <Avatar uri={member.avatar_url} name={displayName(member)} size={38} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{displayName(member)}</Text>
                    <Text style={styles.meta}>
                      @{member.username} · {member.city || 'Montréal'} · inscrit le {formatDate(member.created_at)}
                    </Text>
                  </View>
                  <View style={{ gap: 4, alignItems: 'flex-end' }}>
                    <Badge label={member.role} tone={member.role === 'admin' ? 'red' : member.role === 'moderateur' ? 'warning' : 'neutral'} />
                    {member.is_suspended ? <Badge label="Suspendu" tone="warning" /> : null}
                  </View>
                </Pressable>
                <View style={styles.actions}>
                  <Button
                    label={member.is_suspended ? 'Réactiver' : 'Suspendre'}
                    variant={member.is_suspended ? 'secondary' : 'danger'}
                    small
                    fullWidth={false}
                    onPress={() => void toggleSuspend(member)}
                  />
                  <Button label="Rôle" variant="secondary" small fullWidth={false} onPress={() => changeRole(member)} />
                  <Button label="Supprimer" variant="ghost" small fullWidth={false} onPress={() => removeMember(member)} />
                </View>
              </Card>
            ))
          )}
        </View>
      ) : tab === 'signalements' ? (
        <View style={{ gap: spacing.xs }}>
          {reports.length === 0 ? (
            <EmptyState icon="shield-checkmark-outline" title="Aucun signalement" message="La communauté est calme. Les signalements des membres apparaîtront ici." />
          ) : (
            reports.map((report) => (
              <Card key={report.id} style={{ gap: spacing.sm }}>
                <View style={styles.reportTop}>
                  <Badge label={report.target_type} tone="neutral" />
                  <Badge
                    label={report.status}
                    tone={report.status === 'ouvert' ? 'red' : report.status === 'resolu' ? 'success' : 'warning'}
                  />
                  <Text style={styles.meta}>{formatTimeAgo(report.created_at)}</Text>
                </View>
                <Text style={styles.name}>{report.reason}</Text>
                {report.details ? <Text style={styles.meta}>{report.details}</Text> : null}
                {report.reporter ? <Text style={styles.meta}>Signalé par @{report.reporter.username}</Text> : null}
                <View style={styles.actions}>
                  <Button label="En révision" variant="secondary" small fullWidth={false} onPress={() => void setReportStatus(report, 'en_revision')} />
                  <Button label="Résolu" variant="primary" small fullWidth={false} onPress={() => void setReportStatus(report, 'resolu')} />
                  <Button label="Rejeter" variant="ghost" small fullWidth={false} onPress={() => void setReportStatus(report, 'rejete')} />
                </View>
              </Card>
            ))
          )}
        </View>
      ) : tab === 'publications' ? (
        <View style={{ gap: spacing.xs }}>
          {posts.length === 0 ? (
            <EmptyState icon="images-outline" title="Aucune publication" message="Les publications récentes apparaîtront ici." />
          ) : (
            posts.map((post) => (
              <Card key={post.id} style={{ gap: spacing.xs }}>
                <View style={styles.reportTop}>
                  <Text style={styles.meta}>@{post.author?.username ?? 'inconnu'}</Text>
                  <Text style={styles.meta}>{formatTimeAgo(post.created_at)}</Text>
                  {post.is_hidden ? <Badge label="Masquée" tone="warning" /> : null}
                </View>
                <Text style={styles.postContent} numberOfLines={4}>
                  {post.content || '(média sans texte)'}
                </Text>
                <View style={styles.actions}>
                  <Button
                    label={post.is_hidden ? 'Rendre visible' : 'Masquer'}
                    variant="secondary"
                    small
                    fullWidth={false}
                    onPress={() => void toggleHidden(post)}
                  />
                  <Button label="Supprimer" variant="danger" small fullWidth={false} onPress={() => deletePost(post)} />
                  <Button label="Voir" variant="ghost" small fullWidth={false} onPress={() => router.push(`/publication/${post.id}`)} />
                </View>
              </Card>
            ))
          )}
        </View>
      ) : (
        <View style={{ gap: spacing.xs }}>
          {groups.length === 0 ? (
            <EmptyState icon="chatbubbles-outline" title="Aucun groupe" message="Les groupes créés apparaîtront ici." />
          ) : (
            groups.map((group) => (
              <Card key={group.id} style={{ gap: spacing.xs }}>
                <View style={styles.reportTop}>
                  <Text style={styles.name}>{group.name}</Text>
                  <Badge label={group.is_private ? 'Privé' : 'Public'} tone="neutral" />
                </View>
                <Text style={styles.meta}>
                  {group.member_count} membre{group.member_count > 1 ? 's' : ''} · créé le {formatDate(group.created_at)}
                </Text>
                <View style={styles.actions}>
                  <Button label="Ouvrir" variant="secondary" small fullWidth={false} onPress={() => router.push(`/groupes/${group.id}`)} />
                  <Button label="Supprimer" variant="danger" small fullWidth={false} onPress={() => deleteGroup(group)} />
                </View>
              </Card>
            ))
          )}
        </View>
      )}
    </Screen>
  );
}

function Stat({ label, value, icon }: { label: string; value: number; icon: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={16} color={colors.redBright} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  stats: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  statValue: { fontFamily: fonts.display, fontSize: 16, color: colors.text },
  statLabel: { fontFamily: fonts.body, fontSize: 9.5, color: colors.textFaint, textAlign: 'center' },
  tabs: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginBottom: spacing.sm },
  memberTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 10.5, color: colors.textFaint },
  actions: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  reportTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  postContent: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, lineHeight: 17 },
});
