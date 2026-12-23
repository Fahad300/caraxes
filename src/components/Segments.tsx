import { Pressable, StyleSheet, Text, View } from 'react-native';

import { selection } from '../lib/haptics';
import { functional, radius } from '../lib/theme';

interface Props<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

// Switches between a few views of one screen.
export function Segments<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.track} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, checked: on }}
            onPress={() => {
              if (on) return;
              selection();
              onChange(o.value);
            }}
            style={[styles.segment, on && styles.segmentOn]}
          >
            <Text style={[styles.text, on && styles.textOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.lg,
    backgroundColor: functional.elevated,
    borderWidth: 1,
    borderColor: functional.border,
  },
  segment: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  segmentOn: { backgroundColor: '#33333F' },
  text: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  textOn: { color: functional.text, fontWeight: '700' },
});
