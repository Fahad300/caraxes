import { Ionicons } from '@expo/vector-icons';
import { useEvent } from 'expo';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import type { ExerciseMeta } from '../../lib/exerciseMeta';
import { selection } from '../../lib/haptics';
import { localMedia } from '../../lib/mediaFiles';
import { useMotion } from '../../lib/motion';
import { functional, radius, spacing } from '../../lib/theme';
import { searchUrl, type YouTubeVideo } from '../../lib/youtube';
import { Button } from '../Button';
import { ExerciseHero } from './ExerciseHero';
import { YouTubeClip } from './YouTubeClip';

interface Props {
  meta: Pick<ExerciseMeta, 'clip' | 'youtube' | 'images'>;
  name: string;
}

// How the movement looks: a short silent loop where there is one, otherwise a
// video on YouTube, otherwise the start and finish pictures.
export function ExerciseClip({ meta: { clip, youtube, images }, name }: Props) {
  if (clip) return <Loop key={clip} uri={clip} images={images} name={name} />;
  if (youtube) return <FromYouTube key={youtube.id} video={youtube} images={images} name={name} />;
  return <Pictures key={name} images={images} name={name} />;
}

function FromYouTube({ video, images, name }: { video: YouTubeVideo; images: string[]; name: string }) {
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  return failed ? <Pictures images={images} name={name} /> : <YouTubeClip video={video} name={name} onFailed={fail} />;
}

function Pictures({ images, name }: { images: string[]; name: string }) {
  return (
    <View style={styles.pictures}>
      <ExerciseHero images={images} name={name} playing />
      <Button label="Find a video on YouTube" variant="secondary" onPress={() => void Linking.openURL(searchUrl(name)).catch(() => {})} />
    </View>
  );
}

function Loop({ uri, images, name }: { uri: string; images: string[]; name: string }) {
  const { reduced } = useMotion();
  const [started, setStarted] = useState(false);
  // Your plan's clips are on the phone already. The rest are kept once watched,
  // so they play again without a signal.
  const source = localMedia(uri);
  const player = useVideoPlayer({ uri: source, useCaching: source === uri }, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers'; // never stops your music
  });
  // Here and not above: on web nothing can play until the view is there.
  useEffect(() => {
    if (!reduced) player.play();
  }, [player, reduced]);
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });

  // No signal and never watched: the pictures, or their own fallback.
  if (status === 'error') return <ExerciseHero images={images} name={name} playing />;

  function toggle() {
    selection();
    if (player.playing) player.pause();
    else player.play();
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Video of ${name}`}
        accessibilityHint={isPlaying ? 'Pauses it' : 'Plays it'}
        onPress={toggle}
        style={styles.frame}
      >
        {/* Shown until the first frame is ready. */}
        {!started && images[0] ? (
          <Image source={{ uri: localMedia(images[0]) }} style={styles.fill} resizeMode="cover" accessibilityIgnoresInvertColors />
        ) : null}
        <VideoView
          player={player}
          style={[styles.fill, !started && styles.hidden]}
          contentFit="cover"
          nativeControls={false}
          onFirstFrameRender={() => setStarted(true)}
          pointerEvents="none"
        />
        {isPlaying || (!started && !reduced) ? null : (
          <View style={styles.play} pointerEvents="none">
            <Ionicons name="play" size={26} color={functional.text} style={styles.playIcon} />
          </View>
        )}
      </Pressable>
      <Text style={styles.note}>AI-made video. If it ever differs from the steps below, follow the steps.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pictures: { gap: spacing.sm },
  wrap: { gap: spacing.xs },
  frame: {
    width: '100%',
    aspectRatio: 16 / 9, // the clips' own shape
    borderRadius: radius.xl,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: functional.elevated,
  },
  fill: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  hidden: { opacity: 0 },
  play: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,11,15,0.82)',
  },
  playIcon: { marginLeft: 3 }, // centres the triangle by eye
  note: { color: functional.textFaint, fontSize: 13, lineHeight: 18 },
});
