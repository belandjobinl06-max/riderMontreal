import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Input, Muted, Screen, Title } from '../../src/components/ui';
import { LogoMark } from '../../src/components/Logo';
import { useAuth } from '../../src/lib/auth';
import { colors, fonts, spacing } from '../../src/lib/theme';

export default function ConnexionScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    setError(null);
    if (!email.trim() || !password) {
      setError('Entre ton courriel et ton mot de passe.');
      return;
    }
    setLoading(true);
    try {
      await signIn(email, password);
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Retour">
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <LogoMark size={17} />
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.header}>
          <Title>Connexion</Title>
          <Muted>Content de te revoir dans le crew.</Muted>
        </View>

        <Input
          label="Courriel"
          icon="mail-outline"
          placeholder="toncourriel@exemple.com"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />

        <View>
          <Input
            label="Mot de passe"
            icon="lock-closed-outline"
            placeholder="Ton mot de passe"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="password"
            textContentType="password"
            onSubmitEditing={onSubmit}
            returnKeyType="go"
          />
          <Pressable
            onPress={() => setShowPassword((v) => !v)}
            style={styles.eye}
            accessibilityLabel={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          >
            <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textMuted} />
          </Pressable>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Button label="Se connecter" icon="log-in-outline" onPress={onSubmit} loading={loading} style={{ marginTop: spacing.sm }} />

        <Pressable onPress={() => router.push('/(auth)/mot-de-passe-oublie')} style={styles.linkRow}>
          <Text style={styles.link}>Mot de passe oublié ?</Text>
        </Pressable>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Pas encore de compte ?</Text>
          <Pressable onPress={() => router.replace('/(auth)/inscription')}>
            <Text style={styles.linkStrong}>Créer un compte</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  header: { gap: spacing.xs, marginTop: spacing.xl, marginBottom: spacing.xl },
  eye: { position: 'absolute', right: 14, top: 36 },
  errorBox: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,71,71,0.4)',
    backgroundColor: 'rgba(255,71,71,0.08)',
    marginBottom: spacing.md,
  },
  errorText: { flex: 1, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.danger },
  linkRow: { alignSelf: 'center', paddingVertical: spacing.lg },
  link: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  linkStrong: { fontFamily: fonts.body, fontSize: 13, color: colors.redBright, fontWeight: '600' },
  footer: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: spacing.xl,
    paddingBottom: spacing.xl,
  },
  footerText: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
});
