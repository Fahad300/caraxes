import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { Photo } from '../../components/journey/Photo';
import { PrimaryButton } from '../../components/onboarding/PrimaryButton';
import { TextField } from '../../components/TextField';
import { WeightField } from '../../components/WeightField';
import { todayKey } from '../../lib/data';
import { longDate } from '../../lib/dates';
import { success } from '../../lib/haptics';
import { MAX_PHOTOS, journeyProblem, type JourneyEntry } from '../../lib/journey';
import { LIMITS, parseNumber } from '../../lib/onboarding';
import { pickPhotos, type PhotoSource } from '../../lib/photoPicker';
import { dangerText, functional, spacing } from '../../lib/theme';
import { useCoverFlame } from '../../lib/trainer/flame';
import { useUnit } from '../../lib/useUnit';
import { useDeleteJourney, useJourney, useSaveJourney, type FormPhoto } from '../../lib/useJourney';

// One day of the journey, new or being changed.
export default function JourneyEntryScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { entries, weights, isPending } = useJourney();
  // The Flame would sit on the fields and the save button.
  useCoverFlame(true);
  if (isPending) return <View style={styles.screen} />;
  const entry = entries.find((e) => e.id === id) ?? null;
  return <EntryForm entry={entry} entries={entries} weights={weights} />;
}

interface FormProps {
  entry: JourneyEntry | null;
  entries: JourneyEntry[];
  weights: { dateKey: string; kg: number }[];
}

const round1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);

function EntryForm({ entry, entries, weights }: FormProps) {
  const today = todayKey();
  const unit = useUnit();
  const save = useSaveJourney();
  const remove = useDeleteJourney();

  const [photos, setPhotos] = useState<FormPhoto[]>(() => (entry?.photos ?? []).map((name) => ({ name })));
  const [day, setDay] = useState(entry?.day ?? today);
  // Set when a photo supplied the date, to say so and refill the date boxes.
  const [dayFromPhoto, setDayFromPhoto] = useState<string | null>(null);
  const [dayTouched, setDayTouched] = useState(entry !== null);
  const [typedWeight, setTypedWeight] = useState<string | null>(null);
  const [waist, setWaist] = useState(entry?.waist_cm != null ? String(entry.waist_cm) : '');
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState<string | null>(null);

  // Until you type a weight, the box shows what the weight log has. A weigh-in
  // this entry added follows it to a new date.
  const logged = weights.find((w) => w.dateKey === day)?.kg ?? null;
  const own = entry?.weight_id ? entry.kg : null;
  const known = logged ?? own;
  const weight = typedWeight ?? (known === null ? '' : String(known));
  const fromLog = logged !== null && !(entry?.weight_id && day === entry.day);

  async function add(source: PhotoSource) {
    setError(null);
    try {
      const picked = await pickPhotos(source, { limit: MAX_PHOTOS - photos.length });
      if (picked.length === 0) return;
      setPhotos((prev) => [...prev, ...picked.map((p) => ({ uri: p.uri }))].slice(0, MAX_PHOTOS));
      const taken = picked.find((p) => p.day !== null && p.day <= today)?.day;
      if (source === 'library' && taken && !dayTouched) {
        setDay(taken);
        setDayFromPhoto(taken);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That photo couldn’t be opened.');
    }
  }

  function submit() {
    const input = {
      id: entry?.id ?? null,
      day,
      kg: parseNumber(weight),
      waistCm: round1(parseNumber(waist)),
      note,
      photos,
    };
    const problem = journeyProblem({ ...input, photoCount: photos.length }, { weight, waist }, entries, today, LIMITS.weightKg, unit);
    setError(problem);
    if (problem) return;
    save.mutate(input, {
      onSuccess: () => {
        success();
        router.back();
      },
      onError: (e) => setError(e.message),
    });
  }

  function confirmRemove(e: JourneyEntry) {
    const what = e.photos.length > 0 ? 'Its photos, waist and note go for good.' : 'Its waist and note go for good.';
    Alert.alert('Delete this entry?', `${what}${e.kg !== null ? ' The weight stays in your weight log.' : ''}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => remove.mutate(e, { onSuccess: () => router.back(), onError: (err) => setError(err.message) }),
      },
    ]);
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <View style={styles.field}>
          <Text style={styles.label}>
            Photos{photos.length > 1 ? '. The first one is shown in your journey' : ''}
          </Text>
          {photos.length > 0 ? (
            <View style={styles.photos}>
              {photos.map((p, i) => (
                <View key={'name' in p ? p.name : p.uri} style={styles.photoWrap}>
                  <Photo {...p} style={styles.photo} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove photo ${i + 1}`}
                    onPress={() => setPhotos((prev) => prev.filter((other) => other !== p))}
                    style={styles.removePhoto}
                  >
                    <View style={styles.removeDot}>
                      <Ionicons name="close" size={16} color={functional.text} />
                    </View>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
          {photos.length < MAX_PHOTOS ? (
            <View style={styles.sources}>
              <View style={styles.half}>
                <Button label="Library" variant="secondary" onPress={() => add('library')} />
              </View>
              <View style={styles.half}>
                <Button label="Camera" variant="secondary" onPress={() => add('camera')} />
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.field}>
          <DateField
            key={dayFromPhoto ?? 'typed'}
            label="Date"
            value={day}
            onChange={(iso) => {
              setDay(iso);
              setDayTouched(true);
            }}
          />
          <Text style={styles.hint}>
            {day && day === dayFromPhoto ? 'Taken from your photo. ' : ''}
            {day ? longDate(day) : 'Any day in the past works.'}
          </Text>
        </View>

        <View style={styles.sources}>
          <View style={styles.half}>
            <WeightField label="Weight" kg={weight} unit={unit} onChange={setTypedWeight} placeholder="Optional" />
          </View>
          <View style={styles.half}>
            <TextField label="Waist (cm)" value={waist} onChangeText={setWaist} placeholder="Optional" keyboardType="decimal-pad" />
          </View>
        </View>
        <Text style={[styles.hint, styles.tight]}>
          {fromLog
            ? 'This weight is already in your weight log. Changing it here changes it there too.'
            : 'The weight also goes into your weight log.'}
        </Text>

        <TextField
          label="Note"
          value={note}
          onChangeText={setNote}
          placeholder="How you felt, what you changed"
          multiline
          style={styles.note}
        />

        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <PrimaryButton label={entry ? 'Save changes' : 'Add to your journey'} onPress={submit} loading={save.isPending} />
        {entry ? (
          <Pressable accessibilityRole="button" onPress={() => confirmRemove(entry)} disabled={remove.isPending} style={styles.remove}>
            <Text style={styles.removeText}>Delete entry</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.xl },
  field: { gap: spacing.sm },
  label: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
  hint: { color: functional.textDim, fontSize: 14, lineHeight: 20 },
  tight: { marginTop: -spacing.md },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photoWrap: { width: '48%' },
  photo: { width: '100%', aspectRatio: 3 / 4 },
  removePhoto: { position: 'absolute', top: 0, right: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  removeDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,11,15,0.75)',
  },
  sources: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  note: { minHeight: 96, paddingTop: spacing.md, paddingBottom: spacing.md, textAlignVertical: 'top' },
  error: { color: dangerText, fontSize: 15, lineHeight: 21 },
  remove: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: dangerText, fontSize: 15, fontWeight: '600' },
});
