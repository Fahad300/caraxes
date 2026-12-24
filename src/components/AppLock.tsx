import { usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Image, Keyboard, Platform, StyleSheet, Text, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';

import { left, returned, unlock, useLockState } from '../lib/appLock';
import { recordError } from '../lib/errorLog';
import { functional, spacing } from '../lib/theme';
import { Button } from './Button';
import { Display } from './Display';

// Above everything, sheets and full screen workouts included.
const Above = ({ children }: { children: ReactNode }) =>
  Platform.OS === 'ios' ? <FullWindowOverlay>{children}</FullWindowOverlay> : <View style={StyleSheet.absoluteFill}>{children}</View>;

// Covers the app until the iPhone says it is you. Off unless you turn it on
// under Privacy.
export function AppLock() {
  const state = useLockState();
  const inWorkout = useRef(false);
  const path = usePathname();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    inWorkout.current = path === '/workout-session';
  }, [path]);

  useEffect(() => {
    const listening = AppState.addEventListener('change', (next) => {
      if (next === 'background') left();
      else if (next === 'active') returned(inWorkout.current);
    });
    return () => listening.remove();
  }, []);

  const ask = useCallback(() => {
    unlock().then(
      () => setFailed(false),
      (e) => {
        recordError('lock', e);
        setFailed(true);
      }
    );
  }, []);

  // Asks by itself, once. After Cancel the button asks again.
  useEffect(() => {
    if (state !== 'locked') return;
    Keyboard.dismiss();
    ask();
  }, [state, ask]);

  if (state === 'open') return null;
  return (
    <Above>
      <View style={styles.screen} accessibilityViewIsModal>
        <Image source={require('../../assets/art/dragon-mark.png')} style={styles.mark} accessibilityIgnoresInvertColors />
        {state === 'locked' ? (
          <>
            <Display size={28} accessibilityRole="header">
              Caraxes is locked
            </Display>
            {failed ? <Text style={styles.note}>Your iPhone couldn’t check it was you. Try again.</Text> : null}
            <View style={styles.action}>
              <Button label="Unlock" onPress={ask} />
            </View>
          </>
        ) : null}
      </View>
    </Above>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.lg,
    backgroundColor: functional.background,
  },
  mark: { width: 126, height: 150, resizeMode: 'contain' },
  note: { color: functional.textDim, fontSize: 16, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.md },
});
