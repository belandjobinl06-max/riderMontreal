import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Screen } from '../src/components/ui';
import { Logo } from '../src/components/Logo';
import { colors, fonts, spacing } from '../src/lib/theme';

export default function NotFoundScreen() {
  return (
    <Screen>
      <View style={styles.wrap}>
        <Logo size={52} />
        <Ionicons name="warning-outline" size={42} color={colors.redBright} style={{ marginTop: spacing.md }} />
        <Text style={styles.title}>PAGE INTROUVABLE</Text>
        <Text style={styles.text}>
          Cette page n’existe pas ou a été déplacée. Retourne à l’accueil pour retrouver la communauté.
        </Text>
        <Button label="Retour à l’accueil" icon="home" onPress={() => router.replace('/')} style={{ marginTop: spacing.md }} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xl },
  title: { fontFamily: fonts.display, fontSize: 18, color: colors.text, letterSpacing: 1, marginTop: spacing.sm },
  text: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: spacing.xs,
    maxWidth: 300,
  },
});
