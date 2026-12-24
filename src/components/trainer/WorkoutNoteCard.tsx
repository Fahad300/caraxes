import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { functional, spacing } from '../../lib/theme';
import { useConsent } from '../../lib/trainer/access';
import {
  useTrainerConnected,
  useTrainerData,
  useWorkoutNote,
  useWriteWorkoutNote,
  workoutHome,
} from '../../lib/trainer/trainer';
import { Button } from '../Button';
import { Panel } from '../Panel';
import { SectionTitle } from '../SectionTitle';
import { SuggestionCard } from './SuggestionCard';
import { Thinking } from './Thinking';

// The trainer's word on the workout you just finished. Written once by itself;
// nothing here ever holds up the summary around it.
export function WorkoutNoteCard({ sessionId }: { sessionId: string }) {
  const connected = useTrainerConnected().data;
  const { auto } = useConsent();
  const { data, fresh } = useTrainerData();
  const note = useWorkoutNote(sessionId);
  const write = useWriteWorkoutNote(sessionId);
  const asked = useRef(false);

  const sets = data?.sets.filter((s) => s.sessionId === sessionId).length ?? 0;
  // Finishing again with more sets logged deserves a new note.
  const due = !!connected && auto && !!data && fresh && sets > 0 && !note.isPending && note.data?.sets !== sets;
  const { mutate } = write;
  useEffect(() => {
    if (!due || !data || asked.current) return;
    asked.current = true;
    mutate(data);
  }, [due, data, mutate]);

  if (!connected || (!note.data && !write.isPending && !write.isError && (auto || !sets))) return null;
  return (
    <View style={styles.wrap}>
      <Panel style={styles.card}>
        <SectionTitle>From The Flame</SectionTitle>
        {write.isPending ? (
          <Thinking label="Looking at your lifts" />
        ) : write.isError ? (
          <>
            <Text style={styles.text}>{write.error.message}</Text>
            <Button label="Try again" variant="secondary" onPress={() => data && mutate(data)} />
          </>
        ) : note.data ? (
          <Text style={styles.text}>{note.data.text}</Text>
        ) : (
          <Button label="Ask about this workout" variant="secondary" onPress={() => data && mutate(data)} />
        )}
      </Panel>
      {write.isPending
        ? null
        : note.data?.suggestions.map((s) => <SuggestionCard key={s.id} suggestion={s} home={workoutHome(sessionId)} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  card: { gap: spacing.sm },
  text: { color: functional.text, fontSize: 16, lineHeight: 23 },
});
