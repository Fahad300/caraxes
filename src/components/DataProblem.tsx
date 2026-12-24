import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { importBackup } from '../lib/backup/backup';
import { inlineDate } from '../lib/dates';
import { openLatestCopy, startEmpty, type StoreError } from '../lib/local/store';
import { brand, dangerText, functional, spacing } from '../lib/theme';
import { clockTime } from '../lib/time';
import { localDateKey } from '../lib/week';
import { Button } from './Button';

const WHY = {
  damaged: 'The saved data on this phone is damaged and can’t be read. It hasn’t been deleted.',
  newer: 'This data was saved by a newer version of Caraxes. Update the app and it opens again.',
  unreadable: 'Your saved data couldn’t be opened just now. That can happen when the phone is out of space. Nothing has been deleted.',
};

// Reads on in a sentence: "today, 9:41 AM".
export const madeAtText = (iso: string) =>
  `${inlineDate(localDateKey(new Date(iso)), localDateKey(new Date()))}, ${clockTime(iso)}`;

// Instead of the app, when its data won't open. Nothing here deletes what is
// there: a damaged file is only moved aside.
export function DataProblem({ problem, onSettled }: { problem: StoreError; onSettled: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const run = (name: string, work: () => Promise<unknown>) => async () => {
    setBusy(name);
    setError(null);
    try {
      if ((await work()) !== null) onSettled();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Your data didn’t open
      </Text>
      <Text style={styles.text}>{WHY[problem.damage]}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Try again" onPress={onSettled} disabled={!!busy} />
      {problem.copy ? (
        <Button
          label={`Open the copy from ${madeAtText(problem.copy.madeAt)}`}
          variant="secondary"
          loading={busy === 'copy'}
          onPress={run('copy', () => openLatestCopy(problem.damage))}
        />
      ) : null}
      {problem.damage === 'newer' ? null : (
        <>
          <Button label="Import a backup" variant="secondary" loading={busy === 'import'} onPress={run('import', importBackup)} />
          {starting ? (
            <View style={styles.sure}>
              <Text style={styles.text}>You would start with an empty app. The old data stays on the phone, but the app won’t show it.</Text>
              <Button label="Yes, start empty" variant="danger" loading={busy === 'empty'} onPress={run('empty', () => startEmpty(problem.damage))} />
            </View>
          ) : (
            <Button label="Start empty" variant="secondary" onPress={() => setStarting(true)} />
          )}
        </>
      )}
      <Text style={styles.detail} selectable>
        {problem.message}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brand.black },
  content: { flexGrow: 1, justifyContent: 'center', padding: spacing.xxl, gap: spacing.md },
  title: { color: functional.text, fontSize: 24, fontWeight: '800' },
  text: { color: functional.text, fontSize: 16, lineHeight: 23 },
  sure: { gap: spacing.md, marginTop: spacing.md },
  detail: { color: functional.textFaint, fontSize: 13, marginTop: spacing.lg },
  error: { color: dangerText, fontSize: 15, lineHeight: 21 },
});
