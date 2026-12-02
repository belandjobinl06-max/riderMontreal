import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Screen, SectionHeader } from '../../src/components/ui';
import { VehicleForm, initialValues, validate, type VehicleFormValues } from '../../src/components/VehicleForm';
import { useAuth } from '../../src/lib/auth';
import { createVehicle } from '../../src/lib/api/vehicles';
import { friendlyError } from '../../src/lib/errors';
import { colors, fonts, spacing } from '../../src/lib/theme';

export default function AjouterVehiculeScreen() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [values, setValues] = useState<VehicleFormValues>(initialValues());
  const [saving, setSaving] = useState(false);

  async function submit() {
    const problem = validate(values);
    if (problem) {
      Alert.alert('Vérification', problem);
      return;
    }
    setSaving(true);
    try {
      const vehicle = await createVehicle(userId, {
        type: values.type,
        brand: values.brand.trim(),
        model: values.model.trim(),
        year: values.year ? Number(values.year) : null,
        power: values.power.trim(),
        max_speed_kmh: values.maxSpeed ? Number(values.maxSpeed) : null,
        range_km: values.range ? Number(values.range) : null,
        description: values.description.trim(),
        photoUris: values.photoUris,
      });
      router.replace(`/vehicule/${vehicle.id}`);
    } catch (err) {
      Alert.alert('Garage', friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Button label="Retour" variant="ghost" icon="chevron-back" small fullWidth={false} onPress={() => router.back()} />
      </View>
      <SectionHeader title="NOUVEAU VÉHICULE" subtitle="Enregistre les specs de ta machine" />

      <VehicleForm values={values} onChange={setValues} />

      <Button
        label="Enregistrer dans mon garage"
        icon="checkmark"
        loading={saving}
        onPress={() => void submit()}
        style={{ marginTop: spacing.md }}
      />
      <Text style={styles.note}>
        Les photos sont stockées dans un espace sécurisé. Seuls les membres connectés peuvent voir ton garage.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', marginBottom: spacing.sm },
  note: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textFaint,
    lineHeight: 16,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
});
