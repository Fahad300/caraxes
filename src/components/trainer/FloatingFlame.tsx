import { useIsMutating } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tap } from '../../lib/haptics';
import { duration, useMotion } from '../../lib/motion';
import { spacing } from '../../lib/theme';
import { useFlameAllowed } from '../../lib/trainer/access';
import { FLAME_HEIGHT, FLAME_WIDTH, TAB_PATHS, flameBelongsOn, useFlameCovered } from '../../lib/trainer/flame';
import { FlameFace } from './FlameFace';

const PAD = 5; // touch area around the picture
const BOX = { width: FLAME_WIDTH + PAD * 2, height: FLAME_HEIGHT + PAD * 2 };
const EDGE = 8;
const HEADER = 60; // keeps clear of the back button and header actions

const clamp = (n: number, low: number, high: number) => Math.min(Math.max(n, low), high);

function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

// The Flame, following you around the app. Tap it to open the trainer, hold it
// to talk; drag it anywhere along either side if it is in the way.
export function FloatingFlame() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const { reduced, fade } = useMotion();
  const busy = useIsMutating({ mutationKey: ['trainer'] }) > 0;
  const covered = useFlameCovered();
  const typing = useKeyboardOpen();
  const allowed = useFlameAllowed();

  // Where it rests, as an offset from the bottom left corner. It starts on the
  // left because rows keep their buttons (Done, ticks, bins) on the right.
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const rest = useRef({ x: 0, y: 0 });
  const dragged = useRef(false);

  // The tab bar's height, from TabBar.
  const tabBar = 57 + Math.max(insets.bottom - 6, 10);
  const bottom = TAB_PATHS.includes(path) ? tabBar + spacing.xxs : insets.bottom + spacing.lg;
  const farRight = screen.width - BOX.width - EDGE * 2;
  const farUp = -(screen.height - bottom - BOX.height - insets.top - HEADER);

  const settle = (to: number) => (reduced ? to : withSpring(to, { duration: 380, dampingRatio: 0.8 }));
  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 8,
    onActivate: () => {
      dragged.current = true;
    },
    onUpdate: (e) => {
      x.set(clamp(rest.current.x + e.translationX, 0, farRight));
      y.set(clamp(rest.current.y + e.translationY, farUp, 0));
    },
    // It always comes to rest at a side, so never on the + button.
    onDeactivate: (e) => {
      const nextX = rest.current.x + e.translationX + e.velocityX * 0.1 > farRight / 2 ? farRight : 0;
      const nextY = clamp(rest.current.y + e.translationY, farUp, 0);
      rest.current = { x: nextX, y: nextY };
      x.set(settle(nextX));
      y.set(settle(nextY));
    },
    onFinalize: () => {
      setTimeout(() => {
        dragged.current = false;
      }, 50);
    },
  });

  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }] }));

  if (!allowed || !flameBelongsOn(path) || covered || typing) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.box, { bottom }, place]}>
          <Animated.View entering={FadeIn.duration(fade(duration.base))}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={busy ? 'The Flame is thinking' : 'The Flame, your AI trainer'}
              accessibilityHint="Opens your trainer. Hold to talk"
              onPress={() => {
                if (dragged.current) return;
                tap();
                router.push('/trainer');
              }}
              onLongPress={() => {
                if (dragged.current) return;
                tap();
                router.push({ pathname: '/trainer/chat', params: { talk: '1' } });
              }}
              style={({ pressed }) => [styles.press, pressed && !reduced && styles.pressed]}
            >
              <FlameFace width={FLAME_WIDTH} busy={busy} rig />
            </Pressable>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', left: EDGE, width: BOX.width, height: BOX.height },
  press: { padding: PAD },
  pressed: { transform: [{ scale: 0.92 }] },
});
