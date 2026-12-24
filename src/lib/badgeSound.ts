import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync, type AudioPlayer } from 'expo-audio';

import { voiceInUse } from './trainer/voiceInUse';

let player: AudioPlayer | null = null;

// Plays over your music without stopping it, and stays quiet while the iPhone is
// on silent. A sound that fails is no reason to bother anyone.
export async function playBadgeSound() {
  if (voiceInUse.now) return; // The Flame is listening or talking
  try {
    await setIsAudioActiveAsync(true); // off after a talk with The Flame
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
    player ??= createAudioPlayer(require('../../assets/sounds/badge.m4a'));
    await player.seekTo(0);
    player.play();
  } catch {
    // The badge itself is still there.
  }
}
