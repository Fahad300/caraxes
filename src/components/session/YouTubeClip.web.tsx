import { StyleSheet, Text, View } from 'react-native';

import { functional, radius, spacing } from '../../lib/theme';
import { playerPage, type YouTubeVideo } from '../../lib/youtube';

// The browser preview: the same page in a plain frame.
export function YouTubeClip({ video, name }: { video: YouTubeVideo; name: string; onFailed: () => void }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.frame}>
        <iframe title={`Video of ${name}`} srcDoc={playerPage(video.id, true)} allow="autoplay" style={{ flex: 1, border: 0 }} />
      </View>
      <Text style={styles.note}>Video by {video.by}, from YouTube. It needs a signal.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  frame: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: functional.elevated },
  note: { color: functional.textFaint, fontSize: 13, lineHeight: 18 },
});
