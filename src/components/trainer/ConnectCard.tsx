import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { accent, functional, spacing } from '../../lib/theme';
import { Button } from '../Button';
import { Panel } from '../Panel';
import { FlameFace } from './FlameFace';

// Shown where the trainer would speak, until it has a key.
export function ConnectCard() {
  return (
    <Panel style={styles.card}>
      <View style={styles.face}>
        <FlameFace width={84} rig />
      </View>
      <Text style={styles.title}>Meet The Flame</Text>
      <Text style={styles.text}>
        Your AI trainer. It reads your logs, reviews your day and answers your questions. It needs a free key from Google,
        which takes about two minutes to get.
      </Text>
      <Button label="Set up The Flame" onPress={() => router.push('/trainer/setup')} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, borderColor: accent.emberLine, backgroundColor: accent.emberWash },
  face: { alignItems: 'center', paddingTop: spacing.sm, paddingBottom: spacing.lg },
  title: { color: functional.text, fontSize: 18, fontWeight: '800' },
  text: { color: functional.textDim, fontSize: 15, lineHeight: 22 },
});
