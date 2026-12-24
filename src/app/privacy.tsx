import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PRIVACY } from '../lib/privacyText';
import { functional, spacing } from '../lib/theme';

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, gap: spacing.xl },
  part: { gap: spacing.xs },
  title: { color: functional.text, fontSize: 18, fontWeight: '800' },
  text: { color: functional.textDim, fontSize: 16, lineHeight: 24 },
});
