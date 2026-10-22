import { StyleSheet, Text, View } from 'react-native';

import { enterDemo } from '../lib/demo/state';
import { functional, spacing } from '../lib/theme';
import { Button } from './Button';

// TEMPORARY admin back gate: skips login and runs the app against an
// in-memory fake backend. Data lives only until the app restarts or you sign
// out. Rendered only in development builds (__DEV__), so it can't appear in a
// release. Delete this component, lib/demo/, and the proxy in lib/supabase.ts
// when testing is done.
export function TestModeButton() {
  if (!__DEV__) return null;

  return (
    <View style={styles.wrap}>
      <Button label="Skip login (test mode)" variant="secondary" onPress={enterDemo} />
      <Text style={styles.note}>Dev only. Nothing is saved; a restart wipes it.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, alignItems: 'center' },
  note: { color: functional.textFaint, fontSize: 12 },
});
