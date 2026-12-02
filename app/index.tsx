import { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Logo } from '../src/components/Logo';
import { Button } from '../src/components/ui';
import { useAuth } from '../src/lib/auth';
import { isSupabaseConfigured } from '../src/lib/supabase';
import { colors, fonts, gradients, layout, spacing } from '../src/lib/theme';

const PILLARS = [
  {
    icon: 'people-outline' as const,
    title: 'Communauté',
    text: 'Partage tes rides, tes photos et tes spots avec les riders du Grand Montréal.',
  },
  {
    icon: 'construct-outline' as const,
    title: 'Garage',
    text: 'Trottinettes, motos, vélos électriques : ton garage, tes specs, tes photos.',
  },
  {
    icon: 'navigate-outline' as const,
    title: 'Carte live',
    text: 'Vois qui roule autour de toi — seulement si chacun choisit de partager sa position.',
  },
];

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { session, ready } = useAuth();

  useEffect(() => {
    if (ready && session) router.replace('/(tabs)');
  }, [ready, session]);

  return (
    <LinearGradient colors={gradients.hero} style={styles.container}>
      <View style={[styles.inner, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]}>
        <View style={styles.badgeRow}>
          <View style={styles.dot} />
          <Text style={styles.badgeText}>Communauté de riders · Montréal</Text>
        </View>

        <View style={styles.logoBlock}>
          <Logo size={56} tagline="Ride. Partage. Roule." />
        </View>

        <View style={styles.pitch}>
          <Text style={styles.headline}>
            Le QG des riders{'\n'}du Grand Montréal
          </Text>
          <Text style={styles.paragraph}>
            RIDER MONTRÉAL rassemble les passionnés de trottinettes électriques, de motos et de vélos
            électriques. Publie tes rides, monte ton garage, organise des sorties et retrouve la
            communauté sur la carte en direct.
          </Text>
        </View>

        <View style={styles.pillars}>
          {PILLARS.map((pillar) => (
            <View key={pillar.title} style={styles.pillar}>
              <View style={styles.pillarIcon}>
                <Ionicons name={pillar.icon} size={17} color={colors.redBright} />
              </View>
              <View style={styles.pillarText}>
                <Text style={styles.pillarTitle}>{pillar.title}</Text>
                <Text style={styles.pillarBody}>{pillar.text}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          {!isSupabaseConfigured ? (
            <View style={styles.warning}>
              <Ionicons name="warning-outline" size={16} color={colors.warning} />
              <Text style={styles.warningText}>
                Base de données non configurée : ajoute EXPO_PUBLIC_SUPABASE_URL et
                EXPO_PUBLIC_SUPABASE_ANON_KEY dans les variables d’environnement.
              </Text>
            </View>
          ) : null}

          <Button label="Connexion" icon="log-in-outline" onPress={() => router.push('/(auth)/connexion')} />
          <Button
            label="Créer un compte"
            icon="person-add-outline"
            variant="secondary"
            onPress={() => router.push('/(auth)/inscription')}
          />

          <Text style={styles.footnote}>
            En créant un compte, tu acceptes de respecter la communauté : respect, sécurité et
            consentement pour le partage de position.
          </Text>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,30,39,0.35)',
    backgroundColor: 'rgba(255,30,39,0.07)',
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.red },
  badgeText: {
    fontFamily: fonts.body,
    fontSize: 10.5,
    letterSpacing: 1.4,
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  logoBlock: { alignItems: 'center', marginVertical: spacing.xl },
  pitch: { gap: spacing.sm },
  headline: {
    fontFamily: fonts.display,
    fontSize: Platform.OS === 'web' ? 40 : 34,
    lineHeight: Platform.OS === 'web' ? 44 : 39,
    letterSpacing: 0.4,
    color: colors.text,
    textTransform: 'uppercase',
  },
  paragraph: {
    fontFamily: fonts.body,
    fontSize: 14.5,
    lineHeight: 22,
    color: colors.textMuted,
  },
  pillars: { gap: spacing.md, marginVertical: spacing.xl },
  pillar: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  pillarIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.redSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,30,39,0.3)',
  },
  pillarText: { flex: 1, gap: 2 },
  pillarTitle: {
    fontFamily: fonts.display,
    fontSize: 13.5,
    letterSpacing: 0.9,
    color: colors.text,
    textTransform: 'uppercase',
  },
  pillarBody: { fontFamily: fonts.body, fontSize: 12.8, lineHeight: 18, color: colors.textMuted },
  actions: { gap: spacing.md },
  warning: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,176,32,0.4)',
    backgroundColor: 'rgba(255,176,32,0.08)',
  },
  warningText: { flex: 1, fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.warning },
  footnote: {
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 16,
    color: colors.textFaint,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
});
