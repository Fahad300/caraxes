// Talking to The Flame: one recording at a time, only after you tap the
// microphone, and its answer read aloud.
import { AudioQuality, IOSOutputFormat, requestRecordingPermissionsAsync, setAudioModeAsync, setIsAudioActiveAsync, useAudioRecorder, type RecordingOptions } from 'expo-audio';
import { File } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';

import { tap } from '../haptics';
import { LISTEN_EVERY, LONGEST_RECORDING, hear } from './listening';
import type { Recording } from './prompt';
import { voiceInUse } from './voiceInUse';

// Small files that are still clear: speech needs no more than this.
const SPEECH: RecordingOptions = {
  isMeteringEnabled: true,
  extension: '.m4a',
  sampleRate: 16_000,
  numberOfChannels: 1,
  bitRate: 32_000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.HIGH },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32_000 },
};

async function readRecording(uri: string): Promise<Recording> {
  if (Platform.OS !== 'web') {
    const file = new File(uri);
    const base64 = await file.base64();
    file.delete(); // what you said isn't kept on the phone
    return { mimeType: 'audio/m4a', base64 };
  }
  const blob = await (await fetch(uri)).blob();
  URL.revokeObjectURL(uri);
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return { mimeType: 'audio/webm', base64: url.slice(url.indexOf(',') + 1) };
}

// Lets music that was playing carry on.
const giveBackSound = () => setIsAudioActiveAsync(false).catch(() => {});

export type VoiceState = 'off' | 'starting' | 'listening' | 'speaking';

export function useVoice(onHeard: (recording: Recording) => void) {
  const recorder = useAudioRecorder(SPEECH);
  const [state, setState] = useState<VoiceState>('off');
  const [levels, setLevels] = useState<number[]>([]);
  const [quiet, setQuiet] = useState(false); // nothing was said last time
  const now = useRef<VoiceState>('off');
  const at = useCallback((which: VoiceState) => now.current === which, []);
  const mounted = useRef(true);
  const heard = useRef(onHeard);
  useEffect(() => {
    heard.current = onHeard;
  }, [onHeard]);

  const move = useCallback((next: VoiceState) => {
    now.current = next;
    voiceInUse.now = next !== 'off';
    if (mounted.current) setState(next);
  }, []);

  const hush = useCallback(() => {
    if (now.current !== 'speaking') return;
    move('off');
    Speech.stop();
    giveBackSound();
  }, [move]);

  const start = useCallback(async () => {
    if (now.current === 'speaking') hush();
    if (now.current !== 'off') return;
    move('starting');
    setQuiet(false);
    setLevels([]);
    try {
      const { granted, canAskAgain } = await requestRecordingPermissionsAsync();
      if (!granted) {
        move('off');
        Alert.alert(
          'The microphone is off',
          'Allow the microphone in Settings to talk to The Flame. You can always type instead.',
          canAskAgain || Platform.OS === 'web'
            ? [{ text: 'OK' }]
            : [{ text: 'Not now', style: 'cancel' }, { text: 'Open Settings', onPress: () => Linking.openSettings() }]
        );
        return;
      }
      await setIsAudioActiveAsync(true);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, interruptionMode: 'doNotMix' });
      await recorder.prepareToRecordAsync();
      // You may have left, or cancelled, in the meantime.
      if (!mounted.current || !at('starting')) {
        giveBackSound();
        return;
      }
      recorder.record();
      tap();
      move('listening');
    } catch {
      move('off');
      Alert.alert('Couldn’t use the microphone', 'Another app may be using it. Try again, or type instead.');
    }
  }, [at, hush, move, recorder]);

  // Ends the recording, and sends it unless you cancelled.
  const finish = useCallback(
    async (send: boolean) => {
      if (now.current === 'starting') return move('off');
      if (now.current !== 'listening') return;
      move('off');
      try {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        const recording = recorder.uri ? await readRecording(recorder.uri) : null;
        giveBackSound();
        if (send && recording && mounted.current) heard.current(recording);
      } catch {
        if (send) Alert.alert('Couldn’t read the recording', 'Try again, or type instead.');
      }
    },
    [move, recorder]
  );

  useEffect(() => {
    if (state !== 'listening') return;
    const all: number[] = [];
    const timer = setInterval(() => {
      const status = recorder.getStatus();
      all.push(status.metering ?? -160);
      setLevels(all.slice(-5));
      const result = hear(all);
      if (result === 'nothing') {
        setQuiet(true);
        finish(false);
      } else if (result === 'finished' || all.length * LISTEN_EVERY >= LONGEST_RECORDING) {
        finish(true);
      }
    }, LISTEN_EVERY);
    return () => clearInterval(timer);
  }, [state, recorder, finish]);

  const say = useCallback(
    async (text: string) => {
      if (!mounted.current || now.current !== 'off') return;
      move('speaking');
      const over = () => {
        if (now.current !== 'speaking') return;
        move('off');
        giveBackSound();
      };
      try {
        await setIsAudioActiveAsync(true);
        // Out loud even when the phone is on silent: you asked by voice.
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: 'doNotMix' });
        if (!at('speaking')) return;
        Speech.speak(text, { language: 'en-US', onDone: over, onStopped: over, onError: over });
      } catch {
        over(); // the answer is on the screen as well
      }
    },
    [at, move]
  );

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (now.current === 'speaking') hush();
      else finish(false);
    };
  }, [finish, hush]);

  return { state, levels, quiet, start, send: () => finish(true), cancel: () => finish(false), say, hush };
}
