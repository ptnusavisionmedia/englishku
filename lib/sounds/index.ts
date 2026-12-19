import {
  createAudioPlayer,
  setAudioModeAsync,
  setIsAudioActiveAsync,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import { AppState, type AppStateStatus } from 'react-native';

import { SOUND_FILES, type SoundName } from '@/lib/sounds/sound-files';
import { useSettingsStore } from '@/stores/settings.store';

type Entry = { player: AudioPlayer; broken: boolean; sub: { remove: () => void } };

const players = new Map<SoundName, Entry>();
let appStateSub: { remove: () => void } | null = null;

/**
 * Audio mode for playing sound effects. Applied at start-up, after every recording and whenever the
 * app returns to the foreground, because recording (iOS) and the OS can leave the session in a mode
 * where effects are silent or routed to the earpiece.
 */
export async function resetPlaybackAudioMode() {
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: false,
      shouldRouteThroughEarpiece: false,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    });
    await setIsAudioActiveAsync(true);
  } catch {
    // Audio is a nicety; the app works without it.
  }
}

function disposeEntry(name: SoundName) {
  const entry = players.get(name);
  if (!entry) return;
  players.delete(name);
  try {
    entry.sub.remove();
    entry.player.pause();
    entry.player.remove();
  } catch {
    // Already released by the native side.
  }
}

function playerFor(name: SoundName): AudioPlayer {
  const existing = players.get(name);
  if (existing && !existing.broken) return existing.player;
  if (existing) disposeEntry(name);

  const player = createAudioPlayer(SOUND_FILES[name]);
  const entry: Entry = { player, broken: false, sub: { remove: () => {} } };
  // A player whose native media service died or hit an error stays silent forever; mark it so the
  // next play builds a fresh one instead of reusing the dead player.
  entry.sub = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
    if (status.error || status.mediaServicesDidReset) entry.broken = true;
    // Rewind as soon as the effect ends, so the next tap plays at once instead of waiting for a seek.
    else if (status.didJustFinish) player.seekTo(0).catch(() => {});
  });
  players.set(name, entry);
  return player;
}

function onAppStateChange(state: AppStateStatus) {
  if (state === 'active') void resetPlaybackAudioMode();
}

/** Configures audio and creates every player up front so the first tap does not lag. Safe to call more than once. */
export function preloadSounds() {
  void resetPlaybackAudioMode();
  if (!appStateSub) appStateSub = AppState.addEventListener('change', onAppStateChange);
  for (const name of Object.keys(SOUND_FILES) as SoundName[]) {
    try {
      playerFor(name);
    } catch {
      // Audio is a nicety; the app works without it.
    }
  }
}

/** Each effect's own level, scaled by the volume the user picked. */
function volumeFor(name: SoundName) {
  const base = name === 'intro' || name === 'win' ? 0.9 : 0.75;
  return (base * useSettingsStore.getState().soundVolume) / 100;
}

/** Rewinds and starts a player. The seek must finish before `play`, or a sound that already
 * played once starts at its end and finishes instantly without any audible output. */
async function restart(name: SoundName) {
  const player = playerFor(name);
  player.volume = volumeFor(name);
  if (player.playing) player.pause();
  if (player.currentTime > 0) await player.seekTo(0);
  player.play();
}

/** Plays a short sound effect. Does nothing when the parent turned sound off. */
export function playSound(name: SoundName) {
  if (!useSettingsStore.getState().soundEnabled) return;
  void (async () => {
    try {
      await restart(name);
    } catch {
      // The player broke (e.g. the media service restarted): rebuild it once and try again.
      try {
        disposeEntry(name);
        await restart(name);
      } catch {
        // Never let a sound problem interrupt learning.
      }
    }
  })();
}
