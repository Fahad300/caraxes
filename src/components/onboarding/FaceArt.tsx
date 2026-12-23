import { LinearGradient } from 'expo-linear-gradient';
import { Image, StyleSheet, View } from 'react-native';

import { brand } from '../../lib/theme';

const face = require('../../../assets/onboarding/face.jpg');
const FACE_RATIO = 2; // height over width
// Where the eye is, down the picture.
const EYE = 0.335;

const CLEAR = 'rgba(11,11,15,0)';

// The painted face, full screen, sinking into black where the words are.
export function FaceBackdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image source={face} style={styles.full} accessibilityIgnoresInvertColors />
      <LinearGradient
        colors={['rgba(11,11,15,0.55)', CLEAR, CLEAR, 'rgba(11,11,15,0.86)', brand.black]}
        locations={[0, 0.16, 0.42, 0.7, 0.86]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

// The eye across the top of a step, with `eyeAt` points above it. Dark enough
// at both ends for the words over it.
export function FaceHeader({ width, height, eyeAt }: { width: number; height: number; eyeAt: number }) {
  const tall = width * FACE_RATIO;
  return (
    <View style={[styles.header, { height }]} pointerEvents="none">
      <Image
        source={face}
        style={{ width, height: tall, marginTop: eyeAt - tall * EYE }}
        accessibilityIgnoresInvertColors
      />
      <LinearGradient
        colors={['rgba(11,11,15,0.82)', 'rgba(11,11,15,0.1)', 'rgba(11,11,15,0.12)', 'rgba(11,11,15,0.88)', brand.black]}
        locations={[0, 0.36, 0.5, 0.74, 0.96]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  full: { width: '100%', height: '100%', resizeMode: 'cover' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
});
