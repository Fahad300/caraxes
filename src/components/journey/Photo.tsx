import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { photoUri } from '../../lib/photoFiles';
import { functional, radius } from '../../lib/theme';

interface Props {
  name?: string; // a photo the app keeps
  uri?: string; // or one just picked
  contain?: boolean; // show all of it instead of filling the frame
  style?: StyleProp<ViewStyle>;
}

// One of your photos. A missing file shows a quiet placeholder, not a hole.
export function Photo({ name, uri, contain, style }: Props) {
  const source = uri ?? (name ? photoUri(name) : '');
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View style={[styles.frame, contain && styles.bare, style]}>
      {source && failed !== source ? (
        <Image
          source={{ uri: source }}
          style={styles.image}
          resizeMode={contain ? 'contain' : 'cover'}
          onError={() => setFailed(source)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Ionicons name="image-outline" size={26} color={functional.textFaint} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: functional.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bare: { borderRadius: 0, backgroundColor: 'transparent' },
  image: { width: '100%', height: '100%' },
});
