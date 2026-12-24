import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { useDeleteAccount } from '../lib/profile';
import { dangerText, functional, radius, spacing } from '../lib/theme';

const CONFIRM_WORD = 'DELETE';

const WILL_DELETE = [
  'Your profile, goals and daily targets',
  'Your workout routine, sessions and every logged set',
  'Your weight and sleep history',
  'Your profile photo, and your journey with its photos',
  'Your meals, water and supplement logs',
  'Any custom exercises and foods you created',
  'The Flame’s reviews and chat, and your AI key',
  'The copies the app keeps in case data gets damaged',
];

// Deliberately a separate screen with a typed confirmation, not an alert:
// this cannot be undone.
export default function DeleteAccountScreen() {
  const deleteAccount = useDeleteAccount();
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);

  const confirmed = typed.trim() === CONFIRM_WORD;

  function submit() {
    if (!confirmed) return;
    setError(null);
    // On success the profile refetch finds nothing onboarded, so the route
    // gate sends us back to onboarding; there is nothing to navigate to here.
    deleteAccount.mutate(undefined, { onError: (e) => setError(e.message) });
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title} accessibilityRole="header">
          Erase all data?
        </Text>
        <Text style={styles.body}>
          This permanently deletes everything stored on this device for this app. It can&apos;t be undone.
          Backup files you saved elsewhere stay where they are.
        </Text>

        <View style={styles.box}>
          <Text style={styles.boxTitle}>This will delete</Text>
          {WILL_DELETE.map((item) => (
            <Text key={item} style={styles.item}>
              {item}
            </Text>
          ))}
        </View>

        <Button label="Make a backup first" variant="secondary" onPress={() => router.push('/your-data')} />

        <TextField
          label={`Type ${CONFIRM_WORD} to confirm`}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="done"
          editable={!deleteAccount.isPending}
        />

        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}

        <Button
          label="Erase all data"
          icon="delete"
          variant="danger"
          onPress={submit}
          disabled={!confirmed}
          loading={deleteAccount.isPending}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.lg, gap: spacing.xl },
  title: { color: functional.text, fontSize: 24, fontWeight: '800' },
  body: { color: functional.textDim, fontSize: 15, lineHeight: 22 },
  box: {
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
    gap: spacing.xs,
  },
  boxTitle: { color: functional.text, fontSize: 14, fontWeight: '700', marginBottom: spacing.xs },
  item: { color: functional.textDim, fontSize: 15, lineHeight: 22 },
  error: { color: dangerText, fontSize: 14, lineHeight: 20 },
});
