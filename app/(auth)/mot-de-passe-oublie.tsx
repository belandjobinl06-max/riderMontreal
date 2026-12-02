import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Input, Muted, Screen, Title } from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import { colors, fonts, spacing } from '../../src/lib/theme';

export default function MotDePasseOublieScreen() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit() {
    setError(null);
    if (!email.trim()) {
      setError('Entre l’adresse courriel de ton compte.');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Envoi impossible.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Retour">
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.header}>
        <Title>Mot de passe oublié</Title>
        <Muted>
          Entre ton courriel : on t’envoie un lien sécurisé pour choisir un nouveau mot de passe.
        </Muted>
      </View>

      {sent ? (
        <View style={styles.successBox}>
          <Ionicons name="checkmark-circle-outline" size={20} color={colors.success} />
          <Text style={styles.successText}>
            Si un compte existe pour {email.trim()}, un courriel de réinitialisation vient d’être
            envoyé. Vérifie aussi tes courriels indésirables.
          </Text>
        </View>
      ) : (
        <>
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
            onSubmitEditing={onSubmit}
            returnKeyType="send"
          />
          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
          <Button label="Envoyer le lien" icon="send-outline" onPress={onSubmit} loading={loading} />
        </>
      )}

      <Button
        label="Retour à la connexion"
        variant="ghost"
        onPress={() => router.replace('/(auth)/connexion')}
        style={{ marginTop: spacing.lg }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingVertical: spacing.md },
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
  successBox: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    padding: spacing.lg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(47,208,123,0.35)',
    backgroundColor: 'rgba(47,208,123,0.08)',
    marginBottom: spacing.lg,
  },
  successText: { flex: 1, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.text },
});
