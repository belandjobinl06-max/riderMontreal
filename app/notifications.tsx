import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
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
import { useAuth } from '../../src/lib/auth';
import {
  countUnreadNotifications,
  deleteNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotifications,
} from '../../src/lib/api/notifications';
import { friendlyError } from '../../src/lib/errors';
import { displayName, formatTimeAgo } from '../../src/lib/format';
import { colors, fonts, spacing } from '../../src/lib/theme';
import type { NotificationRow } from '../../src/lib/types';

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  message: 'chatbubble-ellipses',
  commentaire: 'chatbox',
  abonne: 'person-add',
  invitation_groupe: 'people',
  nouvelle_sortie: 'flag',
  participation_sortie: 'checkmark-circle',
  moderation: 'shield',
  systeme: 'information-circle',
};

export default function NotificationsScreen() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setError(null);
    try {
      const [list, count] = await Promise.all([
        listNotifications(userId),
        countUnreadNotifications(userId),
      ]);
      setItems(list);
      setUnread(count);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!userId) return undefined;
    return subscribeToNotifications(userId, () => {
      void load();
    });
  }, [userId, load]);

  function open(notification: NotificationRow) {
    if (!notification.is_read) {
      void markNotificationRead(notification.id).catch(() => undefined);
    }
    const id = notification.entity_id;
    const type = notification.entity_type ?? '';
    if (!id) return;
    if (type === 'conversation' || type === 'message') router.push(`/messages/${id}`);
    else if (type === 'post' || type === 'publication') router.push(`/publication/${id}`);
    else if (type === 'group' || type === 'groupe') router.push(`/groupes/${id}`);
    else if (type === 'ride' || type === 'sortie') router.push(`/sorties/${id}`);
    else if (type === 'profile' || type === 'profil') {
      if (notification.actor?.username) router.push(`/profil/${notification.actor.username}`);
    }
  }

  async function readAll() {
    try {
      await markAllNotificationsRead();
      await load();
    } catch (err) {
      Alert.alert('Notifications', friendlyError(err));
    }
  }

  async function remove(notification: NotificationRow) {
    try {
      await deleteNotification(notification.id);
      setItems((current) => current.filter((item) => item.id !== notification.id));
      if (!notification.is_read) setUnread((count) => Math.max(0, count - 1));
    } catch (err) {
      Alert.alert('Notifications', friendlyError(err));
    }
  }

  if (loading) {
    return (
      <Screen>
        <LoadingView label="Chargement des notifications…" />
      </Screen>
    );
  }

  return (
    <Screen refreshing={false} onRefresh={() => void load()}>
      <View style={styles.header}>
        <Button label="Retour" variant="ghost" icon="chevron-back" small fullWidth={false} onPress={() => router.back()} />
      </View>

      <SectionHeader
        title="NOTIFICATIONS"
        subtitle={unread > 0 ? `${unread} non lue${unread > 1 ? 's' : ''}` : 'Tout est à jour'}
        actionLabel={unread > 0 ? 'Tout lire' : undefined}
        onAction={() => void readAll()}
      />

      {error ? <ErrorView message={error} onRetry={() => void load()} /> : null}

      {items.length === 0 ? (
        <EmptyState
          icon="notifications-off-outline"
          title="Aucune notification"
          message="Les nouveaux messages, commentaires, abonnés et sorties apparaîtront ici."
        />
      ) : (
        items.map((notification) => (
          <Card
            key={notification.id}
            onPress={() => open(notification)}
            style={[styles.row, !notification.is_read && styles.unread]}
          >
            <View style={styles.iconWrap}>
              <Ionicons name={ICONS[notification.type] ?? 'notifications'} size={16} color={colors.redBright} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {notification.title}
              </Text>
              <Text style={styles.body} numberOfLines={2}>
                {notification.body}
              </Text>
              <Text style={styles.time}>{formatTimeAgo(notification.created_at)}</Text>
            </View>
            {notification.actor ? (
              <Avatar uri={notification.actor.avatar_url} name={displayName(notification.actor)} size={30} />
            ) : null}
            <Pressable onPress={() => void remove(notification)} hitSlop={8} accessibilityLabel="Supprimer la notification">
              <Ionicons name="close" size={16} color={colors.textFaint} />
            </Pressable>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  unread: { borderColor: colors.red, backgroundColor: 'rgba(227,6,19,0.07)' },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(227,6,19,0.14)',
  },
  title: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted, marginTop: 1 },
  time: { fontFamily: fonts.body, fontSize: 10, color: colors.textFaint, marginTop: 2 },
});
