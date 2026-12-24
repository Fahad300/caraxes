import { Ionicons } from '@expo/vector-icons';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { success } from '../../lib/haptics';
import { describe, type Action, type Suggestion } from '../../lib/trainer/suggestions';
import { supplementCaution, useAnswerSuggestion, type SuggestionHome } from '../../lib/trainer/trainer';
import { accent, functional, radius, spacing } from '../../lib/theme';
import { useUnit } from '../../lib/useUnit';
import { Button } from '../Button';

const ICON: Record<Action['type'], keyof typeof Ionicons.glyphMap> = {
  lift: 'trending-up',
  edit: 'options-outline',
  swap: 'swap-horizontal',
  add: 'add-circle-outline',
  remove: 'remove-circle-outline',
  target: 'flag-outline',
  supplement: 'medkit-outline',
  idea: 'bulb-outline',
};

// One idea from the trainer. Anything that would change your plan waits here
// until you accept it.
export function SuggestionCard({ suggestion, home }: { suggestion: Suggestion; home: SuggestionHome }) {
  const answer = useAnswerSuggestion(home);
  const unit = useUnit();
  const { action, reason, status } = suggestion;
  if (status === 'dismissed') return null;

  const idea = action.type === 'idea';
  const { title, detail } = describe(action, unit);
  const caution = supplementCaution(suggestion);

  function respond(accept: boolean) {
    answer.mutate(
      { suggestion, accept },
      { onSuccess: () => accept && success(), onError: (e) => Alert.alert("Couldn't change your plan", e.message) }
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Ionicons name={ICON[action.type]} size={22} color={accent.emberBright} style={styles.icon} />
        <View style={styles.text}>
          {idea ? null : <Text style={styles.title}>{title}</Text>}
          {detail ? <Text style={styles.detail}>{detail}</Text> : null}
          <Text style={idea ? styles.idea : styles.reason}>{reason}</Text>
          {caution ? <Text style={styles.reason}>{caution}</Text> : null}
        </View>
      </View>
      {idea ? null : status === 'accepted' ? (
        <View style={styles.done}>
          <Ionicons name="checkmark-circle" size={20} color={accent.ember} />
          <Text style={styles.doneText}>Accepted</Text>
        </View>
      ) : (
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button label="No thanks" variant="secondary" disabled={answer.isPending} onPress={() => respond(false)} />
          </View>
          <View style={styles.action}>
            <Button label="Accept" loading={answer.isPending} onPress={() => respond(true)} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  row: { flexDirection: 'row', gap: spacing.md },
  icon: { marginTop: 1 },
  text: { flex: 1, gap: 3 },
  title: { color: functional.text, fontSize: 16, fontWeight: '700' },
  detail: { color: functional.text, fontSize: 16, lineHeight: 22 },
  reason: { color: functional.textDim, fontSize: 15, lineHeight: 21, marginTop: 2 },
  idea: { color: functional.text, fontSize: 16, lineHeight: 23 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  done: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 28 },
  doneText: { color: functional.text, fontSize: 15, fontWeight: '700' },
});
