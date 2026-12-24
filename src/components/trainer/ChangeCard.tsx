import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { success } from '../../lib/haptics';
import { accent, dangerText, functional, radius, spacing } from '../../lib/theme';
import { describeChange, startsOnly, type ChangeLook, type ChangeSet } from '../../lib/trainer/commands';
import { useAnswerChanges } from '../../lib/trainer/trainer';
import { useUnit } from '../../lib/useUnit';
import { localDateKey } from '../../lib/week';
import { Button } from '../Button';

const ICON: Record<ChangeLook, keyof typeof Ionicons.glyphMap> = {
  add: 'add-circle-outline',
  change: 'create-outline',
  remove: 'trash-outline',
  done: 'checkmark-circle-outline',
  go: 'play-circle-outline',
};

interface Props {
  set: ChangeSet;
  messageId: string;
  busy: boolean; // while your spoken or typed answer to it is on its way
}

// What The Flame is about to do. Nothing is saved until you confirm.
export function ChangeCard({ set, messageId, busy }: Props) {
  const answer = useAnswerChanges(messageId);
  const today = localDateKey(new Date());
  const unit = useUnit();
  const open = set.status === 'open';

  function respond(accept: boolean) {
    answer.mutate(
      { set, accept },
      {
        onSuccess: (dayId) => {
          if (accept) success();
          if (dayId) router.push({ pathname: '/workout-session', params: { dayId } });
        },
        onError: (e) => Alert.alert("Couldn't save", e.message),
      }
    );
  }

  return (
    <View style={[styles.card, open && styles.cardOpen]}>
      {set.changes.map((change, i) => {
        const { title, detail, look } = describeChange(change, today, unit);
        return (
          <View key={i} style={[styles.row, set.status === 'dismissed' && styles.off]}>
            <Ionicons name={ICON[look]} size={22} color={look === 'remove' ? dangerText : accent.emberBright} style={styles.icon} />
            <View style={styles.text}>
              <Text style={styles.title}>{title}</Text>
              {detail ? <Text style={styles.detail}>{detail}</Text> : null}
            </View>
          </View>
        );
      })}
      {set.problems.map((p) => (
        <Text key={p} style={styles.detail}>
          {p}
        </Text>
      ))}
      {open ? (
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button label="Not now" variant="secondary" disabled={answer.isPending || busy} onPress={() => respond(false)} />
          </View>
          <View style={styles.action}>
            <Button label={startsOnly(set) ? 'Start' : 'Confirm'} loading={answer.isPending} disabled={busy} onPress={() => respond(true)} />
          </View>
        </View>
      ) : (
        <View style={styles.done}>
          {set.status === 'accepted' ? <Ionicons name="checkmark-circle" size={20} color={accent.ember} /> : null}
          <Text style={[styles.doneText, set.status === 'dismissed' && styles.dismissed]}>
            {set.status === 'dismissed' ? 'Not saved' : startsOnly(set) ? 'Started' : 'Saved'}
          </Text>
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
  cardOpen: { borderColor: accent.emberLine },
  row: { flexDirection: 'row', gap: spacing.md },
  off: { opacity: 0.55 },
  icon: { marginTop: 1 },
  text: { flex: 1, gap: 2 },
  title: { color: functional.text, fontSize: 16, fontWeight: '700' },
  detail: { color: functional.textDim, fontSize: 15, lineHeight: 21 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  done: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 28 },
  doneText: { color: functional.text, fontSize: 15, fontWeight: '700' },
  dismissed: { color: functional.textDim },
});
