import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { recordError } from '../lib/errorLog';
import { flush, onSaveState, saveState } from '../lib/local/store';
import { accent, functional, radius, spacing } from '../lib/theme';

// The screens that show it in a place of their own.
const OWN = ['/workout-session', '/your-data'];
// Under the title bar, so the way back stays in reach.
const TITLE_BAR = 52;

export const useSaveState = () => useSyncExternalStore(onSaveState, saveState, saveState);

// Says so while something couldn't be written to the phone. The app keeps
// trying by itself and this goes away once it worked.
export function SaveNotice({ floating = false }: { floating?: boolean }) {
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const failing = useSaveState() === 'failing';
  useEffect(() => {
    if (failing && floating) recordError('save', 'A change could not be written');
  }, [failing, floating]);

  if (!failing || (floating && OWN.includes(path))) return null;
  return (
    <View
      pointerEvents="box-none"
      style={floating ? [styles.floating, { top: insets.top + TITLE_BAR }] : styles.inline}
      accessibilityLiveRegion="assertive"
    >
      <View style={styles.pill}>
        <Ionicons name="cloud-offline-outline" size={18} color={accent.emberBright} />
        <Text style={styles.text}>Not saved yet. Keep the app open.</Text>
        <Text accessibilityRole="button" onPress={() => void flush()} style={styles.action}>
          Try now
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  floating: { position: 'absolute', left: spacing.lg, right: spacing.lg, zIndex: 50 },
  inline: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: accent.emberLine,
    backgroundColor: accent.emberWash,
  },
  text: { flex: 1, color: functional.text, fontSize: 15, fontWeight: '600' },
  action: { color: accent.emberBright, fontSize: 15, fontWeight: '700', paddingVertical: spacing.md },
});
