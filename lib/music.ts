import { createAudioPlayer, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { AppState } from 'react-native';

import { useSettingsStore } from '@/stores/settings.store';

/**
 * Looping background music. The player can be stopped behind our back (another app, the media
 * service restarting, a phone call, coming back from the background), so instead of trusting a
 * single `play()` a watchdog keeps checking that music which should be playing really is, and
 * builds a fresh player when the old one is dead.
 */

const TRACK = require('../assets/sounds/music.wav');
const CHECK_MS = 2000;
/** Checks in a row without progress before the player is replaced. */
const MAX_STALLS = 3;

let player: AudioPlayer | null = null;
let statusSub: { remove: () => void } | null = null;
let started = false;
let broken = false;
let held = false;
let ducked = false;
let duckTimer: ReturnType<typeof setTimeout> | null = null;
let lastTime = -1;
let stalls = 0;

function wanted(): boolean {
  const state = AppState.currentState;
  if (state === 'background' || state === 'inactive') return false;
  return started && !held && useSettingsStore.getState().musicEnabled;
}

function dispose() {
  const old = player;
  player = null;
  broken = false;
  stalls = 0;
  lastTime = -1;
  try {
    statusSub?.remove();
    old?.pause();
    old?.remove();
  } catch {
    // Already released by the native side.
  }
  statusSub = null;
}

function create(): AudioPlayer {
  const next = createAudioPlayer(TRACK);
  next.loop = true;
  statusSub = next.addListener('playbackStatusUpdate', (status: AudioStatus) => {
    if (status.error || status.mediaServicesDidReset) broken = true;
  });
  player = next;
  return next;
}

/** Makes the player match what should be happening right now. */
function sync() {
  try {
    if (!wanted()) {
      player?.pause();
      stalls = 0;
      return;
    }
    if (broken) dispose();
    const current = player ?? create();
    const volume = useSettingsStore.getState().musicVolume / 100;
    current.volume = ducked ? volume * 0.25 : volume;
    if (!current.playing) current.play();
  } catch {
    // Music is a nicety; drop the player and try again on the next check.
    dispose();
  }
}

function watch() {
  if (wanted() && player) {
    const stuck = !player.playing || player.currentTime === lastTime;
    lastTime = player.currentTime;
    stalls = stuck ? stalls + 1 : 0;
    if (stalls >= MAX_STALLS) dispose();
  }
  sync();
}

/** Starts the music (if the setting allows it) and keeps it alive. Safe to call more than once. */
export function startMusic() {
  if (started) return;
  started = true;
  useSettingsStore.subscribe(sync);
  AppState.addEventListener('change', sync);
  setInterval(watch, CHECK_MS);
  sync();
}

/** Silences the music while the microphone is recording. */
export function holdMusic(on: boolean) {
  held = on;
  sync();
}

/** Lowers the music while the voice speaks; restores itself even if the voice never reports back. */
export function duckMusic(on: boolean) {
  if (duckTimer) clearTimeout(duckTimer);
  duckTimer = on ? setTimeout(() => duckMusic(false), 8000) : null;
  ducked = on;
  sync();
}
