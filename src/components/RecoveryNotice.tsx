import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { takeRecovery } from '../lib/local/store';
import { functional, radius, spacing } from '../lib/theme';
import { Button } from './Button';
import { madeAtText } from './DataProblem';

// Once, after damaged data was replaced by a copy.
export function RecoveryNotice() {
  const [found, setFound] = useState(takeRecovery);
  if (!found) return null;
  const { from, lost } = found;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setFound(null)}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">
            Some saved data was damaged
          </Text>
          <Text style={styles.text}>
            {from ? `It was repaired from the copy made ${madeAtText(from)}. ` : ''}
            {lost > 0
              ? `${lost} ${lost === 1 ? 'entry' : 'entries'} couldn’t be read back. Everything else is here.`
              : from
                ? 'Check your latest logs: anything newer than that may be missing.'
                : ''}
          </Text>
          <Button label="OK" onPress={() => setFound(null)} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(0,0,0,0.7)' },
  card: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  title: { color: functional.text, fontSize: 19, fontWeight: '800' },
  text: { color: functional.textDim, fontSize: 16, lineHeight: 23 },
});
