import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { selection } from '../../lib/haptics';
import { localMedia } from '../../lib/mediaFiles';
import { useMotion } from '../../lib/motion';
import { functional, radius } from '../../lib/theme';

interface Props {
  images: string[];
  name: string;
  playing?: boolean; // moves between the positions on its own until tapped
  onPress?: () => void; // replaces "tap to flip", e.g. to open the technique
}

const POSITIONS = ['Start', 'Finish'];
const FLIP_MS = 1200;

// Start and finish position of the lift, uncropped. Give it a key per exercise
// so a new one always opens on the start position.
export function ExerciseHero({ images, name, playing = false, onPress }: Props) {
  const [frame, setFrame] = useState(0);
  const [held, setHeld] = useState(false);
  const [failed, setFailed] = useState(false);
  const { reduced } = useMotion();

  const canFlip = images.length > 1;
  const moving = playing && canFlip && !held && !reduced;
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => setFrame((f) => 1 - f), FLIP_MS);
    return () => clearInterval(timer);
  }, [moving]);

  // No picture, or no signal in the gym basement.
  if (images.length === 0 || failed) {
    return (
      <Pressable
        accessibilityRole={onPress ? 'button' : 'image'}
        accessibilityLabel={onPress ? `Show technique for ${name}` : name}
        disabled={!onPress}
        onPress={onPress}
        style={[styles.hero, styles.empty]}
      >
        <Image
          source={require('../../../assets/art/dragon-mark.png')}
          style={styles.mark}
          accessibilityIgnoresInvertColors
        />
      </Pressable>
    );
  }

  function flip() {
    selection();
    setHeld(true);
    setFrame((f) => 1 - f);
  }

  const flipLabel = `${name}, ${POSITIONS[frame].toLowerCase()} position. Double tap to flip`;
  return (
    <Pressable
      accessibilityRole={onPress || canFlip ? 'button' : 'image'}
      accessibilityLabel={onPress ? `Show technique for ${name}` : canFlip ? flipLabel : name}
      disabled={!onPress && !canFlip}
      onPress={onPress ?? flip}
      style={[styles.hero, styles.picture]}
    >
      {/* Both stay mounted so the flip is instant. */}
      {images.slice(0, 2).map((uri, i) => (
        <Image
          key={uri}
          source={{ uri: localMedia(uri) }}
          onError={() => setFailed(true)}
          style={[styles.image, i !== frame && styles.hidden]}
          accessibilityIgnoresInvertColors
        />
      ))}
      {onPress ? (
        <View style={[styles.pill, styles.technique]} pointerEvents="none">
          <Ionicons name="expand" size={15} color={functional.text} />
          <Text style={styles.positionText}>Technique</Text>
        </View>
      ) : canFlip ? (
        <View style={styles.pill} pointerEvents="none">
          {POSITIONS.map((p, i) => (
            <View key={p} style={[styles.position, i === frame && styles.positionOn]}>
              <Text style={[styles.positionText, i === frame && styles.positionTextOn]}>{p}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, overflow: 'hidden', backgroundColor: functional.elevated },
  picture: { width: '100%', aspectRatio: 3 / 2 }, // the pictures' own shape
  empty: { height: 120, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: functional.border },
  mark: { width: 84, height: 100, resizeMode: 'contain', opacity: 0.5 },
  image: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', resizeMode: 'cover' },
  hidden: { opacity: 0 },
  pill: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(11,11,15,0.82)',
  },
  technique: { alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
  position: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  positionOn: { backgroundColor: functional.text },
  positionText: { color: functional.text, fontSize: 13, fontWeight: '700' },
  positionTextOn: { color: functional.background },
});
