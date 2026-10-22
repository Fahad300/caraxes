import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { DateField } from '../components/DateField';
import { Stepper } from '../components/Stepper';
import { TextField } from '../components/TextField';
import { useAuth } from '../lib/auth';
import { LIMITS, inRange, parseNumber } from '../lib/onboarding';
import { useLatestWeight, useProfile, useUpdateProfile, type Profile } from '../lib/profile';
import { supabase } from '../lib/supabase';
import { targetNotes } from '../lib/targetNotes';
import {
  ageOn,
  calculateTargets,
  type ActivityLevel,
  type GoalType,
  type Sex,
} from '../lib/targets';
import { dangerText, functional, radius, spacing } from '../lib/theme';
import { localDateKey } from '../lib/week';

const SEXES: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];
const GOALS: { value: GoalType; label: string }[] = [
  { value: 'fat_loss', label: 'Lose fat' },
  { value: 'bulk', label: 'Build muscle' },
  { value: 'recomp', label: 'Recomposition' },
  { value: 'maintain', label: 'Maintain' },
];
const ACTIVITY: { value: ActivityLevel; label: string }[] = [
  { value: 'sedentary', label: 'Mostly sitting' },
  { value: 'light', label: 'Lightly active' },
  { value: 'moderate', label: 'Active' },
  { value: 'very_active', label: 'Very active' },
];
const WEEK_STARTS = [
  { value: 1, label: 'Monday' },
  { value: 6, label: 'Saturday' },
  { value: 7, label: 'Sunday' },
];

interface Form {
  displayName: string;
  sex: Sex | null;
  dateOfBirth: string;
  heightCm: string;
  goalType: GoalType | null;
  targetWeightKg: string;
  targetDate: string;
  activityLevel: ActivityLevel | null;
  sessionMinutes: number;
  calories: string;
  proteinLowG: string;
  proteinHighG: string;
  waterMl: string;
  weekStart: number;
  restSeconds: number;
}

const str = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));

function fromProfile(p: Profile | null | undefined): Form {
  return {
    displayName: p?.display_name ?? '',
    sex: (p?.sex as Sex | null) ?? null,
    dateOfBirth: p?.date_of_birth ?? '',
    heightCm: str(p?.height_cm),
    goalType: (p?.goal_type as GoalType | null) ?? null,
    targetWeightKg: str(p?.target_weight_kg),
    targetDate: p?.target_date ?? '',
    activityLevel: (p?.activity_level as ActivityLevel | null) ?? null,
    sessionMinutes: p?.session_minutes ?? 90,
    calories: str(p?.calorie_target),
    proteinLowG: str(p?.protein_target_low_g),
    proteinHighG: str(p?.protein_target_high_g),
    waterMl: str(p?.water_target_ml),
    weekStart: p?.week_start ?? 1,
    restSeconds: p?.default_rest_seconds ?? 90,
  };
}

// "178.0" and "178" are the same value; compare forms on parsed numbers so a
// saved form doesn't look unsaved.
function canonical(form: Form): string {
  const num = (s: string) => {
    const n = parseNumber(s);
    return n === null ? '' : String(n);
  };
  return JSON.stringify({
    ...form,
    displayName: form.displayName.trim(),
    heightCm: num(form.heightCm),
    targetWeightKg: num(form.targetWeightKg),
    calories: num(form.calories),
    proteinLowG: num(form.proteinLowG),
    proteinHighG: num(form.proteinHighG),
    waterMl: num(form.waterMl),
  });
}

const needsTarget = (goal: GoalType | null) => goal === 'fat_loss' || goal === 'bulk';

// The same rules onboarding enforces, in one place, because the database only
// guards value ranges, not age or "date in the future".
function validate(form: Form, currentWeightKg: number | null, today: string): string | null {
  if (!form.sex) return 'Choose sex (used in the calorie formula).';
  if (!form.dateOfBirth) return 'Enter a valid date of birth.';
  const age = ageOn(form.dateOfBirth, today);
  if (age < LIMITS.minAge || age > LIMITS.maxAge) {
    return `Caraxes is built for ages ${LIMITS.minAge} to ${LIMITS.maxAge}.`;
  }
  if (!inRange(parseNumber(form.heightCm), LIMITS.heightCm)) return 'Height should be between 120 and 230 cm.';
  if (!form.goalType) return 'Choose a goal.';

  if (needsTarget(form.goalType)) {
    const target = parseNumber(form.targetWeightKg);
    if (!inRange(target, LIMITS.weightKg)) return 'Target weight should be between 30 and 300 kg.';
    if (currentWeightKg !== null) {
      if (form.goalType === 'fat_loss' && target >= currentWeightKg) {
        return 'For fat loss, the target weight should be below your current weight.';
      }
      if (form.goalType === 'bulk' && target <= currentWeightKg) {
        return 'For building muscle, the target weight should be above your current weight.';
      }
    }
    if (form.targetDate && form.targetDate <= today) {
      return 'Pick a target date in the future, or clear it.';
    }
  }

  if (!form.activityLevel) return 'Choose your activity level.';

  const calories = parseNumber(form.calories);
  const low = parseNumber(form.proteinLowG);
  const high = parseNumber(form.proteinHighG);
  const water = parseNumber(form.waterMl);
  if (!inRange(calories, LIMITS.calories)) return 'Calories should be between 800 and 10,000.';
  if (low === null || low <= 0 || high === null || high <= 0) return 'Enter your protein range in grams.';
  if (high < low) return 'The top of your protein range should be at least the bottom.';
  if (water === null || water < 500 || water > 10000) return 'Water should be between 500 and 10,000 ml.';
  return null;
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const profile = useProfile().data;
  const latestWeight = useLatestWeight().data;
  const save = useUpdateProfile();

  const [form, setForm] = useState<Form>(() => fromProfile(profile));
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  const today = localDateKey(new Date());
  const dirty = useMemo(() => canonical(form) !== canonical(fromProfile(profile)), [form, profile]);

  function set(patch: Partial<Form>) {
    setForm((prev) => ({ ...prev, ...patch }));
    setSaved(false);
  }

  function recalculate() {
    const heightCm = parseNumber(form.heightCm);
    if (!latestWeight) return setError('Log a weight first; targets are calculated from your current weight.');
    if (!form.sex || !form.dateOfBirth || heightCm === null || !form.goalType || !form.activityLevel) {
      return setError('Fill in your details and goal above first.');
    }
    const withTarget = needsTarget(form.goalType);
    const result = calculateTargets({
      sex: form.sex,
      dateOfBirth: form.dateOfBirth,
      heightCm,
      weightKg: latestWeight.weight_kg,
      goalType: form.goalType,
      targetWeightKg: withTarget ? parseNumber(form.targetWeightKg) : null,
      targetDate: withTarget && form.targetDate ? form.targetDate : null,
      activityLevel: form.activityLevel,
      today,
    });
    set({
      calories: String(result.calories),
      proteinLowG: String(result.proteinLowG),
      proteinHighG: String(result.proteinHighG),
      waterMl: String(result.waterMl),
    });
    setNotes(targetNotes(result, form.goalType));
    setError(null);
  }

  function submit() {
    const problem = validate(form, latestWeight?.weight_kg ?? null, today);
    if (problem) return setError(problem);
    setError(null);

    const withTarget = needsTarget(form.goalType);
    save.mutate(
      {
        display_name: form.displayName.trim() || null,
        sex: form.sex,
        date_of_birth: form.dateOfBirth,
        height_cm: parseNumber(form.heightCm),
        goal_type: form.goalType,
        target_weight_kg: withTarget ? parseNumber(form.targetWeightKg) : null,
        target_date: withTarget && form.targetDate ? form.targetDate : null,
        activity_level: form.activityLevel,
        session_minutes: form.sessionMinutes,
        calorie_target: Math.round(parseNumber(form.calories) as number),
        protein_target_low_g: Math.round(parseNumber(form.proteinLowG) as number),
        protein_target_high_g: Math.round(parseNumber(form.proteinHighG) as number),
        water_target_ml: Math.round(parseNumber(form.waterMl) as number),
        week_start: form.weekStart,
        default_rest_seconds: form.restSeconds,
      },
      {
        onSuccess: () => setSaved(true),
        onError: (e) => setError(e.message),
      }
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <Section title="About you">
          <TextField
            label="Name"
            value={form.displayName}
            onChangeText={(displayName) => set({ displayName })}
            placeholder="Optional"
            autoCapitalize="words"
          />
          <Field label="Sex">
            {SEXES.map((o) => (
              <Chip key={o.value} label={o.label} selected={form.sex === o.value} onPress={() => set({ sex: o.value })} />
            ))}
          </Field>
          <DateField
            label="Date of birth"
            value={form.dateOfBirth}
            onChange={(dateOfBirth) => set({ dateOfBirth })}
          />
          <TextField
            label="Height (cm)"
            value={form.heightCm}
            onChangeText={(heightCm) => set({ heightCm })}
            keyboardType="decimal-pad"
          />
        </Section>

        <Section title="Goal">
          <Field label="Goal">
            {GOALS.map((o) => (
              <Chip
                key={o.value}
                label={o.label}
                selected={form.goalType === o.value}
                onPress={() => set({ goalType: o.value })}
              />
            ))}
          </Field>
          <View style={styles.readonly}>
            <Text style={styles.readonlyLabel}>Current weight</Text>
            <Text style={styles.readonlyValue}>
              {latestWeight ? `${latestWeight.weight_kg} kg` : 'Not logged yet'}
            </Text>
            <Text style={styles.readonlyHint}>
              {latestWeight ? `Last logged ${latestWeight.logged_on}. ` : ''}It comes from your weight log, not your
              profile.
            </Text>
          </View>
          {needsTarget(form.goalType) ? (
            <>
              <TextField
                label="Target weight (kg)"
                value={form.targetWeightKg}
                onChangeText={(targetWeightKg) => set({ targetWeightKg })}
                keyboardType="decimal-pad"
              />
              <DateField
                label="Target date (optional)"
                value={form.targetDate}
                onChange={(targetDate) => set({ targetDate })}
              />
            </>
          ) : null}
        </Section>

        <Section title="Training">
          <Field label="Activity outside training">
            {ACTIVITY.map((o) => (
              <Chip
                key={o.value}
                label={o.label}
                selected={form.activityLevel === o.value}
                onPress={() => set({ activityLevel: o.value })}
              />
            ))}
          </Field>
          <View style={styles.box}>
            <Stepper
              label="Session length"
              value={form.sessionMinutes}
              min={LIMITS.sessionMinutes[0]}
              max={LIMITS.sessionMinutes[1]}
              step={15}
              format={(v) => `${v} min`}
              onChange={(sessionMinutes) => set({ sessionMinutes })}
            />
          </View>
        </Section>

        <Section title="Daily targets">
          <TextField
            label="Calories per day"
            value={form.calories}
            onChangeText={(calories) => set({ calories })}
            keyboardType="number-pad"
          />
          <View style={styles.row}>
            <View style={styles.half}>
              <TextField
                label="Protein from (g)"
                value={form.proteinLowG}
                onChangeText={(proteinLowG) => set({ proteinLowG })}
                keyboardType="number-pad"
              />
            </View>
            <View style={styles.half}>
              <TextField
                label="Protein to (g)"
                value={form.proteinHighG}
                onChangeText={(proteinHighG) => set({ proteinHighG })}
                keyboardType="number-pad"
              />
            </View>
          </View>
          <TextField
            label="Water per day (ml)"
            value={form.waterMl}
            onChangeText={(waterMl) => set({ waterMl })}
            keyboardType="number-pad"
          />
          {notes.map((line) => (
            <View key={line} style={styles.callout}>
              <Text style={styles.calloutText}>{line}</Text>
            </View>
          ))}
          <Button label="Recalculate from my details" variant="secondary" onPress={recalculate} />
        </Section>

        <Section title="Preferences">
          <Field label="Week starts on">
            {WEEK_STARTS.map((o) => (
              <Chip
                key={o.value}
                label={o.label}
                selected={form.weekStart === o.value}
                onPress={() => set({ weekStart: o.value })}
              />
            ))}
          </Field>
          <View style={styles.box}>
            <Stepper
              label="Default rest timer"
              value={form.restSeconds}
              min={LIMITS.restSeconds[0]}
              max={LIMITS.restSeconds[1]}
              step={15}
              format={(v) => `${v} s`}
              onChange={(restSeconds) => set({ restSeconds })}
            />
          </View>
        </Section>

        <Section title="Account">
          <Text style={styles.email}>{session?.user.email}</Text>
          <Button label="Sign out" variant="secondary" onPress={() => supabase.auth.signOut()} />
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/delete-account')}
            style={styles.deleteLink}
          >
            <Text style={styles.deleteLinkText}>Delete account</Text>
          </Pressable>
        </Section>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : saved ? (
          <Text style={styles.saved} accessibilityLiveRegion="polite">
            Saved
          </Text>
        ) : dirty ? (
          <Text style={styles.hint}>You have unsaved changes.</Text>
        ) : null}
        <Button label="Save changes" onPress={submit} loading={save.isPending} disabled={!dirty} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, gap: spacing.xxl },
  section: { gap: spacing.lg },
  sectionTitle: { color: functional.text, fontSize: 18, fontWeight: '800' },
  field: { gap: spacing.xs },
  fieldLabel: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  box: {
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  readonly: {
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: functional.elevated,
    gap: 2,
  },
  readonlyLabel: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  readonlyValue: { color: functional.text, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  readonlyHint: { color: functional.textFaint, fontSize: 12, lineHeight: 17 },
  callout: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    borderLeftColor: '#D97706',
    backgroundColor: functional.elevated,
  },
  calloutText: { color: functional.text, fontSize: 14, lineHeight: 20 },
  email: { color: functional.textDim, fontSize: 15 },
  deleteLink: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  deleteLinkText: { color: dangerText, fontSize: 15, fontWeight: '700' },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: functional.border,
    backgroundColor: functional.background,
  },
  error: { color: dangerText, fontSize: 14, lineHeight: 20 },
  saved: { color: functional.text, fontSize: 14, fontWeight: '600' },
  hint: { color: functional.textDim, fontSize: 13 },
});
