import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/lib/auth';
import { colors } from '../src/lib/theme';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { ready } = useAuth();

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: 'fade',
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="profil/[username]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="publication/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="messages/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="garage/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="garage/ajouter" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="vehicule/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="groupes/creer" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="groupes/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="sorties/creer" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="sorties/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="parametres" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="nouveau-mot-de-passe" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="admin" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
