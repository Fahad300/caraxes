import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { localMedia } from '../lib/mediaFiles';
import { functional, radius } from '../lib/theme';

// Small exercise picture, with a barbell where there is none (or no signal).
export function ExerciseThumb({ uri, size = 88 }: { uri: string | null | undefined; size?: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={[styles.frame, { width: size, height: size }]}>
      {uri && !failed ? (
        <Image
          source={{ uri: localMedia(uri) }}
          onError={() => setFailed(true)}
          style={{ width: size, height: size }}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Ionicons name="barbell-outline" size={size * 0.42} color={functional.textFaint} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: functional.raised,
  },
});
