import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Panel } from '../components/Panel';
import { setLock, useLockOn } from '../lib/appLock';
import { LOCK_AVAILABLE } from '../lib/phoneLock';
import { PRIVACY } from '../lib/privacyText';
import { accent, dangerText, functional, spacing } from '../lib/theme';

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
      {LOCK_AVAILABLE ? <LockSetting /> : null}
      {PRIVACY.map(({ title, text }) => (
        <View key={title} style={styles.part}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.text}>{text}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

function LockSetting() {
  const on = useLockOn();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function change(next: boolean) {
    setBusy(true);
    try {
      setProblem(await setLock(next));
    } catch {
      setProblem('Your iPhone couldn’t check it was you. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel style={styles.lock}>
      <View style={styles.row}>
        <Text style={[styles.title, styles.flex]}>Lock with Face ID</Text>
        <Switch
          accessibilityLabel="Lock with Face ID"
          value={on}
          disabled={busy}
          onValueChange={(next) => void change(next)}
          trackColor={{ true: accent.ember, false: functional.border }}
          thumbColor={functional.text}
        />
      </View>
      <Text style={styles.note}>
        Asks when you open the app, or come back after a minute. Never in the middle of a workout. Your iPhone’s passcode always works too,
        and in Expo Go it is the passcode only.
      </Text>
      {problem ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {problem}
        </Text>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, gap: spacing.xl },
  part: { gap: spacing.xs },
  title: { color: functional.text, fontSize: 18, fontWeight: '800' },
  lock: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  flex: { flex: 1 },
  note: { color: functional.textDim, fontSize: 14, lineHeight: 20 },
  error: { color: dangerText, fontSize: 15, lineHeight: 21 },
  text: { color: functional.textDim, fontSize: 16, lineHeight: 24 },
});
