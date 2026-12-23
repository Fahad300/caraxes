import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DateField } from '../../components/DateField';
import { PhotoOptionCard } from '../../components/onboarding/PhotoOptionCard';
import { StepLayout } from '../../components/StepLayout';
import { TextField } from '../../components/TextField';
import { LIMITS, inRange, parseNumber, useOnboarding } from '../../lib/onboarding';
import { functional, spacing } from '../../lib/theme';
import { ageOn } from '../../lib/targets';
import { localDateKey } from '../../lib/week';

// Step 1 of 7. Everything asked here feeds the calorie formula, except the
// name, which is only used to greet you.
export default function AboutStep() {
  const { draft, update } = useOnboarding();
  const [error, setError] = useState<string | null>(null);

  function next() {
    if (!draft.sex) return setError('Choose the option used for your calorie calculation.');
    if (!draft.dateOfBirth) return setError('Enter your date of birth.');
    const age = ageOn(draft.dateOfBirth, localDateKey(new Date()));
    if (age < LIMITS.minAge || age > LIMITS.maxAge) {
      return setError(`Caraxes is built for ages ${LIMITS.minAge} to ${LIMITS.maxAge}.`);
    }
    if (!inRange(parseNumber(draft.heightCm), LIMITS.heightCm)) {
      return setError('Enter your height in cm, between 120 and 230.');
    }
    setError(null);
    router.push('/onboarding/goal');
  }

  return (
    <StepLayout
      step={1}
      total={7}
      title="About you"
      subtitle="This sets up your calorie and protein targets. It stays on this device and is never shared."
      error={error}
      onNext={next}
    >
      <TextField
        label="What should we call you? (optional)"
        value={draft.displayName}
        onChangeText={(displayName) => update({ displayName })}
        placeholder="Name"
        autoCapitalize="words"
        autoComplete="given-name"
        returnKeyType="done"
      />

      <View style={styles.sexGroup}>
        <View style={styles.sexRow}>
          <PhotoOptionCard
            title="Male"
            selected={draft.sex === 'male'}
            onPress={() => update({ sex: 'male' })}
            image={require('../../../assets/onboarding/male-figure.jpg')}
          />
          <PhotoOptionCard
            title="Female"
            selected={draft.sex === 'female'}
            onPress={() => update({ sex: 'female' })}
            image={require('../../../assets/onboarding/female-figure.jpg')}
          />
        </View>
        <Text style={styles.sexCaption}>Used only in the calorie formula.</Text>
      </View>

      <DateField
        label="Date of birth"
        value={draft.dateOfBirth}
        onChange={(dateOfBirth) => update({ dateOfBirth })}
      />

      <TextField
        label="Height (cm)"
        value={draft.heightCm}
        onChangeText={(heightCm) => update({ heightCm })}
        placeholder="e.g. 178"
        keyboardType="decimal-pad"
        returnKeyType="done"
      />
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  sexGroup: { gap: spacing.sm },
  sexRow: { flexDirection: 'row', gap: spacing.md },
  sexCaption: { color: functional.textFaint, fontSize: 13 },
});
