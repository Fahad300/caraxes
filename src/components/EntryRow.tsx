import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { functional, radius, spacing } from '../lib/theme';

interface Props {
  title: string;
  detail?: string;
  value: string;
  deleteLabel: string;
  onDelete: () => void;
}

// One thing you logged, with a way to take it back.
export function EntryRow({ title, detail, value, deleteLabel, onDelete }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      <Text style={styles.value}>{value}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={deleteLabel} onPress={onDelete} style={styles.delete}>
        <Ionicons name="trash-outline" size={18} color={functional.textFaint} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  text: { flex: 1, gap: 1 },
  title: { color: functional.text, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  detail: { color: functional.textDim, fontSize: 14, fontVariant: ['tabular-nums'] },
  value: { color: functional.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  delete: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
