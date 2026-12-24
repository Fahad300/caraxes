import { StyleSheet, Text, View } from 'react-native';

import { functional } from '../../lib/theme';

interface Props {
  kcal: number | null;
  carbs: number | null;
  fat: number | null;
  protein: number | null;
}

const show = (n: number | null, unit: string) => (n === null ? '-' : `${Math.round(n).toLocaleString()}${unit}`);

// Calories, carbs, fat and protein side by side. A dash means it isn't known.
export function Macros({ kcal, carbs, fat, protein }: Props) {
  const cells = [
    { label: 'Calories', value: show(kcal, '') },
    { label: 'Carbs', value: show(carbs, ' g') },
    { label: 'Fat', value: show(fat, ' g') },
    { label: 'Protein', value: show(protein, ' g') },
  ];
  return (
    <View style={styles.row}>
      {cells.map((c) => (
        <View key={c.label} style={styles.cell} accessible accessibilityLabel={`${c.label}: ${c.value === '-' ? 'not known' : c.value}`}>
          <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
            {c.value}
          </Text>
          <Text style={styles.label}>{c.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1, gap: 1 },
  value: { color: functional.text, fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'] },
  label: { color: functional.textDim, fontSize: 13, fontWeight: '600' },
});
