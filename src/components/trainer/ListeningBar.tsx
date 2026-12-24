import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { accent, functional, spacing } from '../../lib/theme';
import { loudness } from '../../lib/trainer/listening';

interface Props {
  ready: boolean; // false while the microphone is still opening
  levels: number[];
  onCancel: () => void;
  onSend: () => void;
}

// Takes the place of the text box while you talk. The bars move only with your
// voice.
export function ListeningBar({ ready, levels, onCancel, onSend }: Props) {
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onCancel} style={({ pressed }) => [styles.round, pressed && styles.pressed]}>
        <Ionicons name="close" size={24} color={functional.text} />
      </Pressable>
      <View style={styles.middle} accessibilityLiveRegion="polite">
        <View style={styles.bars}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={[styles.level, { height: 6 + loudness(levels[i] ?? -160) * 24 }]} />
          ))}
        </View>
        <Text style={styles.text}>{ready ? 'Listening' : 'One moment'}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send what you said"
        accessibilityState={{ disabled: !ready }}
        disabled={!ready}
        onPress={onSend}
        style={({ pressed }) => [styles.round, styles.send, pressed && styles.pressed]}
      >
        <Ionicons name="arrow-up" size={24} color={accent.onEmber} />
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: functional.raised },
  send: { backgroundColor: accent.ember },
  pressed: { opacity: 0.6 },
  middle: { flex: 1, height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  bars: { height: 30, flexDirection: 'row', alignItems: 'center', gap: 4 },
  level: { width: 4, borderRadius: 2, backgroundColor: accent.ember },
  text: { color: functional.text, fontSize: 16, fontWeight: '600' },
});
