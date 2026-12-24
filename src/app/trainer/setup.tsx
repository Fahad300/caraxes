import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { Panel } from '../../components/Panel';
import { RemindersPrompt } from '../../components/RemindersPrompt';
import { SectionTitle } from '../../components/SectionTitle';
import { TextField } from '../../components/TextField';
import { TimePicker } from '../../components/TimePicker';
import { success } from '../../lib/haptics';
import { useProfile, useUpdateProfile } from '../../lib/profile';
import { accent, dangerText, functional, spacing } from '../../lib/theme';
import { bedtimeWithReport, eveningOf } from '../../lib/plan';
import { formatTime } from '../../lib/time';
import { usePlan } from '../../lib/usePlan';
import { useConsent, useFlameAllowed, useWithdraw } from '../../lib/trainer/access';
import { useDayEnd } from '../../lib/trainer/reviewTime';
import { provider, useConnectTrainer, useTrainerConnected } from '../../lib/trainer/trainer';

const STEPS = [
  'Open Google AI Studio with the button below and sign in with any Google account.',
  'Tap Create API key. Don’t add a card or turn on billing, so it stays free.',
  'Copy the key, come back here and paste it.',
];

// Your consent, the AI key, and when your day ends.
export default function TrainerSetup() {
  const insets = useSafeAreaInsets();
  const connected = useTrainerConnected().data;
  const allowed = useFlameAllowed();
  const { given } = useConsent();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {!allowed ? (
        <Text style={styles.text}>The Flame is only for people of 18 and over.</Text>
      ) : connected === undefined ? null : !given ? (
        <Agree />
      ) : connected ? (
        <Connected />
      ) : (
        <Connect />
      )}

      <SectionTitle>End of your day</SectionTitle>
      <DayEnd />

      {allowed && given ? (
        <>
          <SectionTitle>What The Flame sees</SectionTitle>
          <Panel style={styles.card}>
            <WhatIsSent />
          </Panel>
        </>
      ) : null}
    </ScrollView>
  );
}

function WhatIsSent() {
  return (
    <>
      <Text style={styles.text}>
        With each question the app sends Google your training goal, target weight and date, your workout, food, water, sleep,
        supplement and weight logs, and your routine, bedtime list, foods and saved meals. It never sends your name, date of
        birth, height or photos.
      </Text>
      <Text style={styles.text}>
        When you talk to it, the recording goes to Google too. The app only listens after you tap the microphone, and doesn’t
        keep the recording.
      </Text>
      <Text style={styles.text}>
        On the free tier Google may use what is sent to improve its products, and people there may read it. So don’t type
        anything private in the chat, or say it.
      </Text>
      <Text style={styles.text}>
        The Flame is an AI and can be wrong. It isn’t a doctor, and doesn’t answer questions about pain, illness or medicine.
      </Text>
    </>
  );
}

// Before anything can be sent, and before a key is asked for.
function Agree() {
  const { give, saving } = useConsent();
  return (
    <>
      <SectionTitle>Before you start</SectionTitle>
      <Panel style={styles.card}>
        <WhatIsSent />
        <Button label="I’m 18 or over and I agree" onPress={give} loading={saving} />
        <Text style={styles.note}>You can take this back here at any time. The rest of the app works without The Flame.</Text>
      </Panel>
    </>
  );
}

function Connect() {
  const connect = useConnectTrainer();
  const [key, setKey] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const clean = key.replace(/\s/g, '');
    if (clean.length < 20) return setError('Paste the whole key from Google AI Studio.');
    setError(null);
    connect.mutate(clean, {
      onSuccess: () => {
        success();
        setKey('');
      },
      onError: (e) => setError(e.message),
    });
  }

  return (
    <>
      <SectionTitle>Get your free key</SectionTitle>
      <Panel style={styles.card}>
        {STEPS.map((step, i) => (
          <View key={step} style={styles.step}>
            <Text style={styles.number}>{i + 1}</Text>
            <Text style={[styles.text, styles.flex]}>{step}</Text>
          </View>
        ))}
        <Button
          label="Open Google AI Studio"
          variant="secondary"
          onPress={() =>
            Linking.openURL(provider.keyPage).catch(() => Alert.alert("Couldn't open the page", `Go to ${provider.keyPage} in Safari.`))
          }
        />
        <TextField
          label="Your key"
          value={key}
          onChangeText={(t) => {
            setKey(t);
            setError(null);
          }}
          placeholder="Paste it here"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          textContentType="none"
          returnKeyType="done"
          editable={!connect.isPending}
          onSubmitEditing={submit}
        />
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button label="Connect" onPress={submit} loading={connect.isPending} disabled={!key.trim()} />
        <Text style={styles.note}>The key is kept in your iPhone’s secure storage and only ever sent to Google.</Text>
      </Panel>
    </>
  );
}

function Connected() {
  const withdraw = useWithdraw();
  const { auto, setAuto, saving } = useConsent();
  const [sure, setSure] = useState(false);
  return (
    <Panel style={styles.card}>
      <View style={styles.status}>
        <Ionicons name="checkmark-circle" size={24} color={accent.ember} />
        <View style={styles.flex}>
          <Text style={styles.title}>The Flame is ready</Text>
          <Text style={styles.note}>Connected to {provider.name}</Text>
        </View>
      </View>
      <Text style={styles.text}>
        {auto
          ? 'It writes a note after each workout and a review at the end of each day, by itself.'
          : 'It only writes when you ask it to.'}
      </Text>
      <View style={styles.chips}>
        <Chip label="By itself" selected={auto} onPress={() => !saving && setAuto(true)} />
        <Chip label="Only when I ask" selected={!auto} onPress={() => !saving && setAuto(false)} />
      </View>
      {sure ? (
        <>
          <Text style={styles.text}>
            This removes your key and takes back your consent, so nothing is sent any more. Your score and past reviews stay.
          </Text>
          <Button
            label="Yes, stop using The Flame"
            variant="danger"
            loading={withdraw.isPending}
            onPress={() => withdraw.mutate(undefined, { onError: (e) => Alert.alert("Couldn't stop it", e.message) })}
          />
          <Button label="Keep it" variant="secondary" onPress={() => setSure(false)} />
        </>
      ) : (
        <Button label="Stop using The Flame" variant="secondary" onPress={() => setSure(true)} />
      )}
    </Panel>
  );
}

function DayEnd() {
  const profile = useProfile().data;
  const update = useUpdateProfile();
  const { minute } = useDayEnd();
  const plan = usePlan();
  if (!profile || minute === null) return null;

  const on = profile.review_remind ?? true;
  const own = profile.review_minute ?? null;
  // The Before bed reminder already brings the report, so there is only one.
  const { day, weekday } = eveningOf(new Date());
  const bedtime = own === null && plan ? bedtimeWithReport(plan, day, weekday) : undefined;
  const save = (patch: { review_remind?: boolean; review_minute?: number | null }) =>
    update.mutate(patch, { onError: (e) => Alert.alert("Couldn't save", e.message) });

  return (
    <Panel style={styles.card}>
      <Text style={styles.text}>
        {on
          ? bedtime
            ? `Your ${bedtime.item.title} reminder at ${formatTime(bedtime.minute)} includes checking your daily progress.`
            : `At ${formatTime(minute % 1440)} you’re reminded to check your daily progress.`
          : `Your day is reviewed after ${formatTime(minute % 1440)}, without a reminder.`}
      </Text>
      <View style={styles.chips}>
        <Chip label="30 min before bed" selected={own === null} onPress={() => save({ review_minute: null })} />
        <Chip label="At a set time" selected={own !== null} onPress={() => own === null && save({ review_minute: minute % 1440 })} />
      </View>
      {own !== null ? <TimePicker value={own} onChange={(m) => save({ review_minute: m })} /> : null}
      <Button
        label={on ? 'Turn the reminder off' : 'Turn the reminder on'}
        variant="secondary"
        onPress={() => save({ review_remind: !on })}
      />
      {on ? <RemindersPrompt /> : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, gap: spacing.md },
  flex: { flex: 1 },
  card: { gap: spacing.md },
  title: { color: functional.text, fontSize: 17, fontWeight: '700' },
  text: { color: functional.text, fontSize: 16, lineHeight: 23 },
  note: { color: functional.textDim, fontSize: 14, lineHeight: 20 },
  step: { flexDirection: 'row', gap: spacing.md },
  number: { width: 20, color: accent.emberBright, fontSize: 16, lineHeight: 23, fontWeight: '800', textAlign: 'center' },
  error: { color: dangerText, fontSize: 15, lineHeight: 21 },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
