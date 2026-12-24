import * as LocalAuthentication from 'expo-local-authentication';

import type { Answer } from './lockRule';

export const LOCK_AVAILABLE = true;

// Face ID, with the iPhone's passcode behind it. Expo Go isn't allowed to use
// Face ID, so there it is the passcode alone.
export async function askPhone(reason: string): Promise<Answer> {
  if ((await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) return 'no-passcode';
  const answer = await LocalAuthentication.authenticateAsync({ promptMessage: reason });
  if (answer.success) return 'yes';
  return answer.error === 'passcode_not_set' ? 'no-passcode' : 'no';
}
