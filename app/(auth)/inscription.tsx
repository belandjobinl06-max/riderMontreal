import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Input, Muted, Screen, Title } from '../../src/components/ui';
import { LogoMark } from '../../src/components/Logo';
import { useAuth } from '../../src/lib/auth';
import { colors, fonts, spacing } from '../../src/lib/theme';

export default function InscriptionScreen() {
  const { signUp } = useAuth();
  const [form, setForm] = useState({
    displayName: '',
    username: '',
    city: 'Montréal',
    email: '',
    password: '',
    confirm: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  function update(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit() {
    setError(null);
    if (!form.displayName.trim()) return setError('Indique ton nom de rider.');
    if (form.username.trim().length < 3) return setError('Le nom d’utilisateur doit contenir au moins 3 caractères.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError('Le courriel n’est pas valide.');
    if (form.password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.');
    if (form.password !== form.confirm) return setError('Les deux mots de passe ne sont pas identiques.');

    setLoading(true);
    try {
      const result = await signUp({
        email: form.email,
        password: form.password,
        username: form.username,
        displayName: form.displayName,
        city: form.city,
      });
      if (result.needsEmailConfirmation) {
        setSent(true);
      } else {
        router.replace('/(tabs)');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inscription impossible.');
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <Screen>
        <View style={styles.sentWrap}>
          <View style={styles.sentIcon}>
            <Ionicons name="mail-unread-outline" size={30} color={colors.redBright} />
          </View>
          <Title>Vérifie ton courriel</Title>
          <Muted style={{ textAlign: 'center' }}>
            Un lien de confirmation a été envoyé à {form.email.trim()}. Confirme ton adresse, puis
            reviens te connecter.
          </Muted>
          <Button
            label="Aller à la connexion"
            icon="log-in-outline"
            onPress={() => router.replace('/(auth)/connexion')}
            style={{ marginTop: spacing.lg }}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Retour">
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <LogoMark size={17} />
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.header}>
          <Title>Créer un compte</Title>
          <Muted>Rejoins la communauté de riders de Montréal.</Muted>
        </View>

        <Input
          label="Nom de rider"
          icon="person-outline"
          placeholder="Ex. Alex Tremblay"
          value={form.displayName}
          onChangeText={(v) => update('displayName', v)}
          autoComplete="name"
          textContentType="name"
        />
        <Input
          label="Nom d’utilisateur"
          icon="at-outline"
          placeholder="ex. alex_mtl"
          value={form.username}
          onChangeText={(v) => update('username', v.toLowerCase().replace(/\s/g, ''))}
          autoCapitalize="none"
          autoComplete="username-new"
          textContentType="username"
          hint="Lettres, chiffres, points et tirets bas. Il sera visible par les autres membres."
        />
        <Input
          label="Ville"
          icon="location-outline"
          placeholder="Montréal"
          value={form.city}
          onChangeText={(v) => update('city', v)}
        />
        <Input
          label="Courriel"
          icon="mail-outline"
          placeholder="toncourriel@exemple.com"
          value={form.email}
          onChangeText={(v) => update('email', v)}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
        <Input
          label="Mot de passe"
          icon="lock-closed-outline"
          placeholder="8 caractères minimum"
          value={form.password}
          onChangeText={(v) => update('password', v)}
          secureTextEntry
          autoCapitalize="none"
          textContentType="newPassword"
        />
        <Input
          label="Confirmer le mot de passe"
          icon="shield-checkmark-outline"
          placeholder="Répète le mot de passe"
          value={form.confirm}
          onChangeText={(v) => update('confirm', v)}
          secureTextEntry
          autoCapitalize="none"
          textContentType="newPassword"
        />

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Button
          label="Créer mon compte"
          icon="person-add-outline"
          onPress={onSubmit}
          loading={loading}
          style={{ marginTop: spacing.sm }}
        />

        <View style={styles.footer}>
          <Text style={styles.footerText}>Déjà membre ?</Text>
          <Pressable onPress={() => router.replace('/(auth)/connexion')}>
            <Text style={styles.linkStrong}>Se connecter</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  header: { gap: spacing.xs, marginTop: spacing.lg, marginBottom: spacing.xl },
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
  footer: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: spacing.xl,
    paddingBottom: spacing.xl,
  },
  footerText: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  linkStrong: { fontFamily: fonts.body, fontSize: 13, color: colors.redBright, fontWeight: '600' },
  sentWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxxl },
  sentIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.redSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,30,39,0.35)',
    marginBottom: spacing.sm,
  },
});
