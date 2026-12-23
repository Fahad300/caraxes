import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { functional, radius } from '../lib/theme';
import { ExerciseThumb } from './ExerciseThumb';
import { TechniqueModal } from './TechniqueModal';

interface Props {
  exerciseId: string | null;
  name: string;
  uri: string | null | undefined;
  size?: number;
}

// An exercise picture you can tap to see how the movement is done. Place it
// beside a row's own button, not inside it, so both can be reached.
export function TechniqueThumb({ exerciseId, name, uri, size }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Show technique for ${name}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <ExerciseThumb uri={uri} size={size} />
        <View style={styles.badge} pointerEvents="none">
          <Ionicons name="expand" size={13} color={functional.text} />
        </View>
      </Pressable>
      {open ? <TechniqueModal exerciseId={exerciseId} name={name} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  badge: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    padding: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(11,11,15,0.82)',
  },
});
