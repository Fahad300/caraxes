import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { SectionTitle } from '../components/SectionTitle';
import { friendlyDate } from '../lib/dates';
import { success } from '../lib/haptics';
import { TEMPLATE, type FromHealth } from '../lib/health';
import { todayKey } from '../lib/sleep';
import { accent, dangerText, functional, spacing } from '../lib/theme';
import { clockTime } from '../lib/time';
import { bodyWeight } from '../lib/units';
import { useAddHealth, useReadHealth } from '../lib/useHealth';
import { useUnit } from '../lib/useUnit';

const NAME = 'Caraxes';
const RUN = `shortcuts://run-shortcut?name=${NAME}`;
const NEW = 'shortcuts://create-shortcut';

const STEPS = [
  'Tap Copy the headings below, then Open Shortcuts. Name the new Shortcut Caraxes.',
  'Add the action Find Health Samples. Set its type to Sleep, and add a filter: Start Date is in the last 7 days.',
  'Add Find Health Samples again, with the type Weight and the same filter.',
  'Add the action Text and paste the headings into it.',
  'Under each Sleep heading insert the first Health Samples, then tap it and choose the detail: Start Date, End Date and Value.',
  'Under each Weight heading insert the second Health Samples, and choose Start Date, Value and Unit.',
  'For the three dates, set the date format to ISO 8601, with the time.',
  'Add the action Copy to Clipboard as the last one. Run it once and allow it to read Sleep and Weight.',
];

const counted = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
function whatIsNew({ nights, weighIns }: FromHealth): string {
  const parts = [
    nights.length ? counted(nights.length, 'night', 'nights') : '',
    weighIns.length ? counted(weighIns.length, 'weigh-in', 'weigh-ins') : '',
  ];
  return parts.filter(Boolean).join(' and ');
}

// Sleep and weight from Apple Health. Shortcuts may read Health when this app
// can't, so it does the reading and hands the numbers over.
export default function HealthScreen() {
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = useState(false);
  const [noShortcuts, setNoShortcuts] = useState(false);
  const read = useReadHealth();
  const add = useAddHealth();
  const { mutate: readNow } = read;
  const { reset: forgetAdded } = add;

  const look = useCallback(() => {
    forgetAdded();
    readNow();
  }, [forgetAdded, readNow]);

  // Back from the Shortcut you started here: read what it copied by itself.
  const waiting = useRef(false);
  useEffect(() => {
    const listening = AppState.addEventListener('change', (next) => {
      if (next !== 'active' || !waiting.current) return;
      waiting.current = false;
      look();
    });
    return () => listening.remove();
  }, [look]);

  function open(url: string) {
    setNoShortcuts(false);
    return Linking.openURL(url).catch(() => {
      waiting.current = false;
      setNoShortcuts(true);
    });
  }

  const fresh = add.isSuccess ? undefined : read.data?.fresh;
  const newText = fresh ? whatIsNew(fresh) : '';
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
      <Panel style={styles.card}>
        <Text style={styles.text}>
          Brings in your sleep and weight from the last 7 days. It only fills days you haven’t logged, and shows you everything before it is
          saved.
        </Text>
        {noShortcuts ? <Text style={styles.error}>The Shortcuts app didn’t open. Open it yourself and run {NAME} there.</Text> : null}
        {read.isError ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {read.error.message}
          </Text>
        ) : null}
        {add.isError ? <Text style={styles.error}>{add.error.message}</Text> : null}
        {add.isSuccess ? (
          <Text style={styles.text} accessibilityLiveRegion="polite">
            Added. You’ll find it under Sleep and Body weight.
          </Text>
        ) : null}
        {fresh && !newText ? (
          <Text style={styles.text} accessibilityLiveRegion="polite">
            {read.data?.found ? 'Nothing new. Every day it found is logged already.' : 'The Shortcut found no nights or weigh-ins in the last 7 days.'}
          </Text>
        ) : null}
        {fresh && newText ? (
          <>
            <Found found={fresh} />
            <Button label={`Add ${newText}`} loading={add.isPending} onPress={() => add.mutate(fresh, { onSuccess: success })} />
          </>
        ) : (
          <Button
            label="Run the Shortcut"
            onPress={() => {
              waiting.current = true;
              void open(RUN);
            }}
          />
        )}
        <Button label="Read what it copied" variant="secondary" onPress={look} loading={read.isPending} disabled={add.isPending} />
      </Panel>

      <SectionTitle>Set it up once</SectionTitle>
      <Panel style={styles.card}>
        <Text style={styles.note}>
          Apple doesn’t let an app installed this way read Health, but your own Shortcut can. It takes about five minutes.
        </Text>
        {STEPS.map((step, i) => (
          <View key={step} style={styles.step}>
            <Text style={styles.number}>{i + 1}</Text>
            <Text style={[styles.text, styles.flex]}>{step}</Text>
          </View>
        ))}
        <Button
          label={copied ? 'Headings copied' : 'Copy the headings'}
          variant="secondary"
          onPress={() => void Clipboard.setStringAsync(TEMPLATE).then(() => setCopied(true))}
        />
        <Button label="Open Shortcuts" variant="secondary" onPress={() => void open(NEW)} />
      </Panel>
    </ScrollView>
  );
}

function Found({ found }: { found: FromHealth }) {
  const today = todayKey();
  const unit = useUnit();
  const rows = [
    ...found.nights.map((n) => ({
      key: `night ${n.logged_on}`,
      label: `${friendlyDate(n.logged_on, today)}, sleep`,
      value: `${clockTime(n.bed_time)} to ${clockTime(n.wake_time)}`,
    })),
    ...found.weighIns.map((w) => ({
      key: `weight ${w.logged_on}`,
      label: `${friendlyDate(w.logged_on, today)}, weight`,
      value: `${bodyWeight(w.weight_kg, unit)} ${unit}`,
    })),
  ];
  return (
    <View>
      {rows.map((r) => (
        <View key={r.key} style={styles.row} accessible>
          <Text style={styles.rowLabel}>{r.label}</Text>
          <Text style={styles.rowValue}>{r.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, gap: spacing.md },
  flex: { flex: 1 },
  card: { gap: spacing.md },
  text: { color: functional.text, fontSize: 16, lineHeight: 23 },
  note: { color: functional.textDim, fontSize: 14, lineHeight: 20 },
  error: { color: dangerText, fontSize: 15, lineHeight: 21 },
  step: { flexDirection: 'row', gap: spacing.md },
  number: { width: 20, color: accent.emberBright, fontSize: 16, lineHeight: 23, fontWeight: '800', textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, minHeight: 40, alignItems: 'center' },
  rowLabel: { flexShrink: 1, color: functional.textDim, fontSize: 15 },
  rowValue: { color: functional.text, fontSize: 15, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'] },
});
