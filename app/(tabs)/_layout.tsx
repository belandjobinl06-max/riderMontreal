import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/lib/auth';
import { totalUnread } from '../../src/lib/api/messages';
import { countUnreadNotifications } from '../../src/lib/api/notifications';
import { colors, fonts } from '../../src/lib/theme';

type IconName = keyof typeof Ionicons.glyphMap;

function TabIcon({ name, focused }: { name: IconName; focused: boolean }) {
  return (
    <View style={styles.tabIcon}>
      <Ionicons name={name} size={22} color={focused ? colors.redBright : colors.textFaint} />
      {focused ? <View style={styles.activeBar} /> : null}
    </View>
  );
}

export default function TabsLayout() {
  const { session, profile, ready } = useAuth();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!session?.user.id) return;
    let alive = true;
    async function load() {
      try {
        const [messages, notifications] = await Promise.all([
          totalUnread(session!.user.id),
          countUnreadNotifications(session!.user.id),
        ]);
        if (alive) setUnread(messages + notifications);
      } catch {
        /* le badge reste inchangé si le réseau flanche */
      }
    }
    void load();
    const timer = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [session]);

  if (ready && !session) return <Redirect href="/" />;

  if (profile?.is_suspended) {
    return (
      <View style={styles.suspended}>
        <Ionicons name="lock-closed-outline" size={34} color={colors.redBright} />
        <Text style={styles.suspendedTitle}>Compte suspendu</Text>
        <Text style={styles.suspendedText}>
          {profile.suspended_reason || 'Ton compte est suspendu. Contacte la modération de RIDER MONTRÉAL.'}
        </Text>
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: colors.redBright,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          backgroundColor: colors.bgElevated,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 84 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.display,
          fontSize: 9.5,
          letterSpacing: 0.9,
          textTransform: 'uppercase',
        },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Accueil',
          tabBarIcon: ({ focused }) => <TabIcon name="home" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="carte"
        options={{
          title: 'Carte',
          tabBarIcon: ({ focused }) => <TabIcon name="map" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="communaute"
        options={{
          title: 'Communauté',
          tabBarIcon: ({ focused }) => <TabIcon name="people" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Messages',
          tabBarBadge: unread > 0 ? (unread > 9 ? '9+' : unread) : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.red,
            color: '#fff',
            fontFamily: fonts.body,
            fontSize: 10,
          },
          tabBarIcon: ({ focused }) => <TabIcon name="chatbubbles" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profil"
        options={{
          title: 'Profil',
          tabBarIcon: ({ focused }) => <TabIcon name="person" focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabIcon: { alignItems: 'center', justifyContent: 'center', gap: 3 },
  activeBar: {
    width: 16,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.red,
    shadowColor: colors.red,
    shadowOpacity: 0.9,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  suspended: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  suspendedTitle: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.text,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  suspendedText: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
