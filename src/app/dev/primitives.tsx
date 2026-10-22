import { Redirect } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChipGroup } from '../../components/onboarding/ChipGroup';
import { NumberStepper } from '../../components/onboarding/NumberStepper';
import { OptionCard, OptionGroup } from '../../components/onboarding/OptionCard';
import { PrimaryButton } from '../../components/onboarding/PrimaryButton';
import { StepProgress } from '../../components/onboarding/StepProgress';
import { useMotion } from '../../lib/motion';
import { brand, functionalDark, spacing } from '../../lib/theme';

// DEV-ONLY gallery of the onboarding primitives in every state. Open it with
// the deep link  exp://<your-ip>:8081/--/dev/primitives  (Expo Go). Redirects
// away in a production build. Removed in C-6.
export default function PrimitivesPreview() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Gallery />;
}

function Gallery() {
  const insets = useSafeAreaInsets();
  const { reduced } = useMotion();

  const [loading, setLoading] = useState(false);
  const [sex, setSex] = useState<'male' | 'female' | null>('male');
  const [activity, setActivity] = useState<string | null>(null);
  const [weight, setWeight] = useState(84.5);
  const [session, setSession] = useState(90);
  const [atMin, setAtMin] = useState(30);
  const [atMax, setAtMax] = useState(180);
  const [weekStart, setWeekStart] = useState<number | null>(1);
  const [weeks, setWeeks] = useState<number | null>(12);
  const [step, setStep] = useState(2);

  function fakeSubmit() {
    setLoading(true);
    setTimeout(() => setLoading(false), 1500);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xxl }]}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Onboarding primitives</Text>
      <Text style={styles.note}>
        Reduce Motion: {reduced ? 'ON (no scale, instant colors)' : 'off'}. Toggle it in iOS Settings → Accessibility →
        Motion and reopen this screen.
      </Text>

      <Section title="PrimaryButton">
        <PrimaryButton label="Continue" onPress={() => {}} />
        <PrimaryButton label="Disabled" onPress={() => {}} disabled />
        <PrimaryButton label={loading ? 'Saving' : 'Tap to load for 1.5 s'} onPress={fakeSubmit} loading={loading} />
        <PrimaryButton label="Loading (static)" onPress={() => {}} loading />
      </Section>

      <Section title="OptionCard / OptionGroup">
        <OptionGroup label="Sex">
          <OptionCard
            title="Male"
            description="Selected state, with icon"
            icon="man-outline"
            selected={sex === 'male'}
            onPress={() => setSex('male')}
          />
          <OptionCard
            title="Female"
            description="Default state, with icon"
            icon="woman-outline"
            selected={sex === 'female'}
            onPress={() => setSex('female')}
          />
        </OptionGroup>
        <OptionGroup label="Activity">
          <OptionCard
            title="Mostly sitting"
            description="No icon, nothing selected yet"
            selected={activity === 'sedentary'}
            onPress={() => setActivity('sedentary')}
          />
          <OptionCard title="Title only" selected={activity === 'title'} onPress={() => setActivity('title')} />
        </OptionGroup>
      </Section>

      <Section title="NumberStepper">
        <NumberStepper label="Weight" value={weight} min={30} max={300} step={0.1} decimals={1} unit="kg" onChange={setWeight} />
        <NumberStepper label="Session length" value={session} min={30} max={180} step={15} unit="min" onChange={setSession} />
        <NumberStepper label="At minimum" value={atMin} min={30} max={180} step={15} unit="min" onChange={setAtMin} />
        <NumberStepper label="At maximum" value={atMax} min={30} max={180} step={15} unit="min" onChange={setAtMax} />
        <NumberStepper label="Forced error" value={120} min={30} max={180} step={15} unit="min" onChange={() => {}} error="Example validation message." />
        <Text style={styles.note}>Try: hold − or +, tap a value and type 999, then tap elsewhere.</Text>
      </Section>

      <Section title="ChipGroup">
        <Text style={styles.caption}>Week start</Text>
        <ChipGroup
          label="Week start"
          options={[
            { value: 1, label: 'Monday' },
            { value: 6, label: 'Saturday' },
            { value: 7, label: 'Sunday' },
          ]}
          value={weekStart}
          onChange={setWeekStart}
        />
        <Text style={styles.caption}>Target date presets</Text>
        <ChipGroup
          label="Target date"
          options={[8, 12, 16, 24].map((w) => ({ value: w, label: `${w} weeks` }))}
          value={weeks}
          onChange={setWeeks}
        />
      </Section>

      <Section title="StepProgress">
        {[1, 2, 3, 4, 5].map((n) => (
          <View key={n} style={styles.progressRow}>
            <Text style={styles.caption}>Step {n} of 5</Text>
            <StepProgress total={5} current={n} />
          </View>
        ))}
        <Text style={styles.caption}>Live (tap to advance)</Text>
        <StepProgress total={5} current={step} />
        <PrimaryButton label="Next step" onPress={() => setStep((s) => (s % 5) + 1)} />
      </Section>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brand.black },
  content: { paddingHorizontal: spacing.xxl, gap: spacing.xxl },
  title: { color: functionalDark.text, fontSize: 28, fontWeight: '800' },
  note: { color: functionalDark.textDim, fontSize: 13, lineHeight: 18 },
  section: { gap: spacing.md },
  sectionTitle: { color: functionalDark.text, fontSize: 18, fontWeight: '700' },
  caption: { color: functionalDark.textFaint, fontSize: 12, fontWeight: '600' },
  progressRow: { gap: spacing.xs },
});
