import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Fire-and-forget feedback. Never awaited, never throws: haptics are a nicety
// (they can also be unavailable, e.g. Low Power Mode), so a failure must not
// reach the user. No-op on web.
function run(feedback: () => Promise<void>) {
  if (Platform.OS === 'web') return;
  try {
    feedback().catch(() => {});
  } catch {
    // ignore
  }
}

// A choice changed (card selected, stepper moved, bound reached).
export const selection = () => run(() => Haptics.selectionAsync());

// A button was pressed.
export const tap = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));

export const success = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));

export const error = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
