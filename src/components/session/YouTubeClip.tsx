import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { useMotion } from '../../lib/motion';
import { functional, radius, spacing } from '../../lib/theme';
import { PLAYER_ORIGIN, playerPage, type YouTubeVideo } from '../../lib/youtube';

// Longer than this without a player means there is no signal worth waiting for.
const PATIENCE_MS = 12_000;

interface Props {
  video: YouTubeVideo;
  name: string;
  onFailed: () => void; // no signal, or the video is gone
}

export function YouTubeClip({ video, name, onFailed }: Props) {
  const { reduced } = useMotion();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(onFailed, PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [ready, onFailed]);

  return (
    <View style={styles.wrap}>
      <View style={styles.frame}>
        <WebView
          accessibilityLabel={`Video of ${name}`}
          source={{ html: playerPage(video.id, !reduced), baseUrl: PLAYER_ORIGIN }}
          originWhitelist={['https://*', 'about:*']}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          scrollEnabled={false}
          style={styles.web}
          onMessage={({ nativeEvent }) => (nativeEvent.data === 'ready' ? setReady(true) : onFailed())}
          onError={onFailed}
          // The YouTube logo and links open YouTube, not a website inside the clip.
          onShouldStartLoadWithRequest={({ url, isTopFrame }) => {
            if (!isTopFrame || url.startsWith(PLAYER_ORIGIN) || url.startsWith('about:')) return true;
            Linking.openURL(url).catch(() => {});
            return false;
          }}
          onOpenWindow={({ nativeEvent }) => void Linking.openURL(nativeEvent.targetUrl).catch(() => {})}
        />
      </View>
      <Text style={styles.note}>Video by {video.by}, from YouTube. It needs a signal.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  frame: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: functional.elevated },
  web: { flex: 1, backgroundColor: functional.elevated },
  note: { color: functional.textFaint, fontSize: 13, lineHeight: 18 },
});
