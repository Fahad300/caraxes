// Your AI key lives in the iPhone's Keychain and nowhere else: not in the
// code, the app's database or the project. The web preview only remembers it
// until the page is reloaded.
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const NAME = 'trainer.gemini.key';
let onWeb: string | null = null;

export async function readKey(): Promise<string | null> {
  if (Platform.OS === 'web') return onWeb;
  return SecureStore.getItemAsync(NAME);
}

export async function saveKey(key: string): Promise<void> {
  if (Platform.OS === 'web') onWeb = key;
  else await SecureStore.setItemAsync(NAME, key);
}

export async function removeKey(): Promise<void> {
  if (Platform.OS === 'web') onWeb = null;
  else await SecureStore.deleteItemAsync(NAME);
}
