import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Input, Muted, Screen, Title } from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import { colors, fonts, spacing } from '../../src/lib/theme';

export default function NouveauMotDePasseScreen() {
  const { updatePassword, session } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit() {
    setError(null);
    if (password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.');
    if (password !== confirm) return setError('Les deux mots de passe ne sont pas identiques.');
    setLoading(true);
    try {
      await updatePassword(password);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Changement impossible.');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <Screen>
        <View style={styles.wrap}>
          <View style={styles.icon}>
            <Ionicons name="shield-checkmark-outline" size={30} color={colors.success} />
          </View>
          <Title>Mot de passe mis à jour</Title>
          <Muted style={{ textAlign: 'center' }}>
            Ton nouveau mot de passe est actif. Tu peux continuer dans l’application.
          </Muted>
          <Button
            label={session ? 'Continuer' : 'Se connecter'}
            onPress={() => router.replace(session ? '/(tabs)' : '/(auth)/connexion')}
            style={{ marginTop: spacing.lg }}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Title>Nouveau mot de passe</Title>
        <Muted>Choisis un mot de passe solide, au moins 8 caractères.</Muted>
      </View>

      <Input
        label="Nouveau mot de passe"
        icon="lock-closed-outline"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        textContentType="newPassword"
      />
      <Input
        label="Confirmer"
        icon="shield-checkmark-outline"
        value={confirm}
        onChangeText={setConfirm}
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

      <Button label="Enregistrer" icon="checkmark" onPress={onSubmit} loading={loading} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs, marginTop: spacing.xxl, marginBottom: spacing.xl },
  wrap: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxxl },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(47,208,123,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(47,208,123,0.35)',
    marginBottom: spacing.sm,
  },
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
});
