import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { accent, functional, spacing } from '../../lib/theme';

interface Props {
  title: string;
  detail: string;
  addLabel: string;
  disabled: boolean;
  onAdd: () => void;
  onDelete?: () => void;
}

// Something you ate before, logged again with one tap.
export function OptionRow({ title, detail, addLabel, disabled, onAdd, onDelete }: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${addLabel}, ${detail}`}
        disabled={disabled}
        onPress={onAdd}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        <View style={styles.plus}>
          <Ionicons name="add" size={20} color={accent.emberBright} />
        </View>
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.detail} numberOfLines={1}>
            {detail}
          </Text>
        </View>
      </Pressable>
      {onDelete ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${title}`} onPress={onDelete} style={styles.delete}>
          <Ionicons name="trash-outline" size={18} color={functional.textFaint} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pressed: { opacity: 0.6 },
  plus: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: accent.emberWash,
    borderWidth: 1,
    borderColor: accent.emberLine,
  },
  text: { flex: 1, gap: 1 },
  title: { color: functional.text, fontSize: 16, fontWeight: '600' },
  detail: { color: functional.textDim, fontSize: 14, fontVariant: ['tabular-nums'] },
  delete: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
