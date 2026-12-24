import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { Callout } from '../../components/Callout';
import { StepLayout } from '../../components/StepLayout';
import { TextField } from '../../components/TextField';
import { LIMITS, inRange, parseNumber, targetInputs, useOnboarding } from '../../lib/onboarding';
import { calorieWarning, targetNotes } from '../../lib/targetNotes';
import { calculateTargets } from '../../lib/targets';
import { functional, spacing } from '../../lib/theme';
import { localDateKey } from '../../lib/week';

// Step 6 of 7. These numbers are suggestions: every one is editable, and the
// saved values are whatever is in the fields when you continue.
export default function TargetsStep() {
  const { draft, update } = useOnboarding();
  const today = localDateKey(new Date());

  const inputs = useMemo(() => targetInputs(draft, today), [draft, today]);
  const suggestion = useMemo(() => (inputs ? calculateTargets(inputs) : null), [inputs]);

  // Recalculate only when the answers behind the numbers changed; otherwise
  // keep what the user already typed here.
  const key = inputs ? JSON.stringify(inputs) : '';
  const reuse = draft.targetsKey === key && draft.calories !== '';

  const [calories, setCalories] = useState(
    reuse ? draft.calories : suggestion ? String(suggestion.calories) : ''
  );
  const [proteinLow, setProteinLow] = useState(
    reuse ? draft.proteinLowG : suggestion ? String(suggestion.proteinLowG) : ''
  );
  const [proteinHigh, setProteinHigh] = useState(
    reuse ? draft.proteinHighG : suggestion ? String(suggestion.proteinHighG) : ''
  );
  const [water, setWater] = useState(reuse ? draft.waterMl : suggestion ? String(suggestion.waterMl) : '');
  const [error, setError] = useState<string | null>(null);

  if (!inputs || !suggestion) {
    return (
      <StepLayout
        step={6}
        total={7}
        title="Your targets"
        subtitle="We need your earlier answers first."
        nextLabel="Go back"
        onNext={() => router.back()}
      >
        <Text style={styles.note}>Some details from the previous steps are missing.</Text>
      </StepLayout>
    );
  }

  function recalculate() {
    if (!suggestion) return;
    setCalories(String(suggestion.calories));
    setProteinLow(String(suggestion.proteinLowG));
    setProteinHigh(String(suggestion.proteinHighG));
    setWater(String(suggestion.waterMl));
    setError(null);
  }

  function next() {
    const cal = parseNumber(calories);
    const low = parseNumber(proteinLow);
    const high = parseNumber(proteinHigh);
    const ml = parseNumber(water);

    if (!inRange(cal, LIMITS.calories)) return setError('Calories should be between 800 and 10,000.');
    if (low === null || low <= 0 || high === null || high <= 0) return setError('Enter your protein range in grams.');
    if (high < low) return setError('The top of your protein range should be at least the bottom.');
    if (ml === null || ml < 500 || ml > 10000) return setError('Water should be between 500 and 10,000 ml.');

    update({
      calories: String(Math.round(cal)),
      proteinLowG: String(Math.round(low)),
      proteinHighG: String(Math.round(high)),
      waterMl: String(Math.round(ml)),
      targetsKey: key,
    });
    setError(null);
    router.push('/onboarding/preferences');
  }

  const adjustment = Math.round(suggestion.calorieAdjustment);
  const lines = targetNotes(suggestion, inputs.goalType, draft.unit);
  const warning = calorieWarning(parseNumber(calories), inputs.sex);

  return (
    <StepLayout
      step={6}
      total={7}
      title="Your targets"
      subtitle="Calculated from your answers. Adjust anything that doesn't fit."
      error={error}
      onNext={next}
    >
      <View style={styles.group}>
        <TextField
          label="Calories per day"
          value={calories}
          onChangeText={setCalories}
          keyboardType="number-pad"
          returnKeyType="done"
        />
        <Text style={styles.why}>
          Maintenance is about {Math.round(suggestion.tdee)} kcal
          {adjustment === 0 ? '.' : `, ${adjustment > 0 ? 'plus' : 'minus'} ${Math.abs(adjustment)} for your goal.`}
        </Text>
        {warning ? <Callout icon="warning-outline">{warning}</Callout> : null}
      </View>

      <View style={styles.group}>
        <View style={styles.row}>
          <View style={styles.half}>
            <TextField
              label="Protein from (g)"
              value={proteinLow}
              onChangeText={setProteinLow}
              keyboardType="number-pad"
              returnKeyType="done"
            />
          </View>
          <View style={styles.half}>
            <TextField
              label="Protein to (g)"
              value={proteinHigh}
              onChangeText={setProteinHigh}
              keyboardType="number-pad"
              returnKeyType="done"
            />
          </View>
        </View>
        <Text style={styles.why}>
          About {(suggestion.proteinLowG / inputs.weightKg).toFixed(1)} to{' '}
          {(suggestion.proteinHighG / inputs.weightKg).toFixed(1)} g per kg of your body weight.
        </Text>
      </View>

      <View style={styles.group}>
        <TextField
          label="Water per day (ml)"
          value={water}
          onChangeText={setWater}
          keyboardType="number-pad"
          returnKeyType="done"
        />
        <Text style={styles.why}>About 35 ml per kg of body weight.</Text>
      </View>

      {lines.map((line) => (
        <Callout key={line}>{line}</Callout>
      ))}

      <Button label="Recalculate from my answers" variant="secondary" onPress={recalculate} />
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  why: { color: functional.textFaint, fontSize: 13, lineHeight: 18 },
  note: { color: functional.textDim, fontSize: 15 },
});
