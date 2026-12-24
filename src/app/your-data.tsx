import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../components/Button';
import { madeAtText } from '../components/DataProblem';
import { Panel } from '../components/Panel';
import { SaveNotice, useSaveState } from '../components/SaveNotice';
import { SectionTitle } from '../components/SectionTitle';
import { exportBackup, exportErrors, importBackup, lastBackup } from '../lib/backup/backup';
import { success } from '../lib/haptics';
import { useHistory } from '../lib/history';
import { readUsage, summaryOf } from '../lib/usage';
import { todayKey } from '../lib/data';
import { dangerText, functional, spacing } from '../lib/theme';

// Everything you logged as one file you keep, and back again.
export default function YourDataScreen() {
  const insets = useSafeAreaInsets();
  const failing = useSaveState() === 'failing';
  const [last, setLast] = useState(lastBackup);
  const [sure, setSure] = useState(false);
  const make = useMutation({
    mutationFn: exportBackup,
    onSuccess: () => setLast(lastBackup()),
  });
  const restore = useMutation({
    mutationFn: importBackup,
    onSuccess: (done) => {
      setSure(false);
      if (done) success();
    },
  });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
      {failing ? <SaveNotice /> : null}

      <SectionTitle>Backup</SectionTitle>
      <Panel style={styles.card}>
        <Text style={styles.text}>
          One file with every workout, meal, weigh-in, badge and photo. Save it to Files, iCloud Drive or a computer. If you lose
          this phone or delete the app, the file brings everything back.
        </Text>
        <Text style={styles.note}>
          {last ? `Last made ${madeAtText(last)}.` : 'You haven’t made one yet.'} Anyone who has the file can read it. Your key for The
          Flame isn’t in it.
        </Text>
        {make.isError ? <Text style={styles.error}>{make.error.message}</Text> : null}
        <Button label="Make a backup" onPress={() => make.mutate()} loading={make.isPending} disabled={restore.isPending} />
      </Panel>

      <SectionTitle>Restore</SectionTitle>
      <Panel style={styles.card}>
        <Text style={styles.text}>
          A backup replaces everything in the app now. What is here is copied first, so you can’t end up with nothing.
        </Text>
        {restore.isError ? <Text style={styles.error}>{restore.error.message}</Text> : null}
        {restore.data ? (
          <Text style={styles.text} accessibilityLiveRegion="polite">
            Restored the backup from {madeAtText(restore.data.madeAt)}: {restore.data.rows.toLocaleString()} entries and{' '}
            {restore.data.photos.toLocaleString()} {restore.data.photos === 1 ? 'photo' : 'photos'}.
          </Text>
        ) : null}
        {sure ? (
          <>
            <Button label="Replace with a backup" variant="danger" onPress={() => restore.mutate()} loading={restore.isPending} />
            <Button label="Cancel" variant="secondary" onPress={() => setSure(false)} disabled={restore.isPending} />
          </>
        ) : (
          <Button label="Restore a backup" variant="secondary" onPress={() => setSure(true)} disabled={make.isPending} />
        )}
      </Panel>

      <Usage />
      <Button label="Erase data" variant="secondary" onPress={() => router.push('/delete-account')} />
    </ScrollView>
  );
}

// What the app counts about itself, in full, so there is nothing to wonder about.
function Usage() {
  const { history } = useHistory();
  const usage = useQuery({ queryKey: ['usage'], queryFn: readUsage, staleTime: 0 }).data;
  const share = useMutation({ mutationFn: exportErrors });
  if (!usage) return null;
  const rows = summaryOf(usage.counts, history.sessions, todayKey());
  return (
    <>
      <SectionTitle>How you use it</SectionTitle>
      <Panel style={styles.card}>
        <Text style={styles.note}>The last four weeks, counted on this phone only and sent nowhere.</Text>
        {rows.map((r) => (
          <View key={r.label} style={styles.row} accessible>
            <Text style={styles.rowLabel}>{r.label}</Text>
            <Text style={styles.rowValue}>{r.value}</Text>
          </View>
        ))}
      </Panel>
      <SectionTitle>Problems</SectionTitle>
      <Panel style={styles.card}>
        <Text style={styles.text}>
          {usage.errors === 0 ? 'Nothing has gone wrong.' : `${usage.errors} ${usage.errors === 1 ? 'problem' : 'problems'} kept in the list.`}
        </Text>
        {usage.errors > 0 ? (
          <>
            {share.isError ? <Text style={styles.error}>{share.error.message}</Text> : null}
            <Button label="Share the list" variant="secondary" onPress={() => share.mutate()} loading={share.isPending} />
          </>
        ) : null}
      </Panel>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, gap: spacing.md },
  card: { gap: spacing.md },
  text: { color: functional.text, fontSize: 16, lineHeight: 23 },
  note: { color: functional.textDim, fontSize: 14, lineHeight: 20 },
  error: { color: dangerText, fontSize: 15, lineHeight: 21 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  rowLabel: { flexGrow: 1, flexShrink: 1, flexBasis: '45%', color: functional.textDim, fontSize: 15 },
  rowValue: { flexShrink: 1, maxWidth: '55%', color: functional.text, fontSize: 15, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'] },
});
