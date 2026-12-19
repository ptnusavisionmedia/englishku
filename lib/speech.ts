import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import { duckMusic } from '@/lib/music';
import { useSettingsStore } from '@/stores/settings.store';

/**
 * Text-to-speech for words and short phrases. Instead of the device's default voice (often a
 * low-quality or non-English one), it picks the clearest natural English voice installed and
 * falls back to the default if that voice ever fails.
 */

// Novelty and robotic voices on iOS and macOS that are hard for children to understand.
const NOVELTY =
  /albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|pipe|ralph|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|princess|eloquence|grandma|grandpa|reed|rocko|sandy|shelley|eddy|flo/i;
// Voices known to sound warm and clear for children.
const PREFERRED = /samantha|ava|allison|nicky|susan|zoe|evan|joelle|siri|google us english/i;

/**
 * Android only accepts a bare language code here: "en-US" is rejected and silently replaced by the
 * phone's own language, which made the engine reload a voice on every word (a long delay).
 */
const LANGUAGE = Platform.OS === 'android' ? 'en' : 'en-US';

let chosen: string | undefined;
let loading: Promise<void> | null = null;
let seq = 0;
/** True while something is being spoken; stop() is only needed then, and costs time when idle. */
let busy = false;

function score(v: Speech.Voice): number {
  const lang = v.language.replace('_', '-').toLowerCase();
  if (!lang.startsWith('en')) return -1;
  const id = `${v.identifier} ${v.name}`.toLowerCase();
  if (NOVELTY.test(id)) return -1;
  let s = 0;
  if (lang === 'en-us') s += 40;
  else if (lang === 'en-gb' || lang === 'en-au') s += 25;
  else s += 10;
  if (v.quality === Speech.VoiceQuality.Enhanced) s += 30;
  if (/premium/.test(id)) s += 25;
  else if (/enhanced|neural|natural/.test(id)) s += 20;
  if (/compact/.test(id)) s -= 15;
  if (PREFERRED.test(id)) s += 10;
  // Android: network voices are synthesised online and start seconds late (or not at all without
  // internet), so only offline voices are ever chosen.
  if (Platform.OS === 'android') {
    if (/-network|network/.test(id)) return -1;
    if (/-local/.test(id)) s += 8;
  }
  return s;
}

/** Finds the best English voice once. Safe to call many times; call early so it is ready. */
export function prepareSpeech(): Promise<void> {
  loading ??= Speech.getAvailableVoicesAsync()
    .then((voices) => {
      let best: Speech.Voice | undefined;
      let bestScore = 0;
      for (const v of voices) {
        const s = score(v);
        if (s > bestScore) {
          best = v;
          bestScore = s;
        }
      }
      chosen = best?.identifier;
      // Wake the speech engine now, silently, so the first real word does not wait for it.
      Speech.speak('.', { language: LANGUAGE, volume: 0 });
    })
    .catch(() => {
      chosen = undefined;
    });
  return loading;
}

/**
 * Splits after commas and sentence ends ("Try again, you can do it!") so each part is spoken on
 * its own with a short natural pause, which sounds livelier than one flat run of words.
 */
function chunks(text: string): string[] {
  // Each part keeps its own punctuation, so the voice still lifts on "!" and "?".
  return (text.match(/[^,.!?]+[,.!?]*/g) ?? [text]).map((c) => c.trim()).filter(Boolean);
}

function finished() {
  busy = false;
  duckMusic(false);
}

function say(text: string, rate: number, pitch: number) {
  // Speech.speak queues, so the parts play one after another.
  const parts = chunks(text);
  busy = true;
  duckMusic(true);
  parts.forEach((part, i) => sayPart(part, rate, pitch, i === parts.length - 1));
}

function sayPart(text: string, rate: number, pitch: number, last: boolean) {
  // Android: changing the voice per utterance makes the engine reload it (a noticeable lag), so the
  // engine's own English voice is used there and stays loaded between words.
  const voice = Platform.OS === 'android' ? undefined : chosen;
  Speech.speak(text, {
    language: LANGUAGE,
    voice,
    rate,
    pitch,
    volume: useSettingsStore.getState().soundVolume / 100,
    // iOS: own audio session so other sounds duck under the voice instead of covering it.
    useApplicationAudioSession: false,
    onDone: last ? finished : undefined,
    onStopped: last ? finished : undefined,
    onError: () => {
      // The chosen voice failed (for example not downloaded): use the default voice from now on.
      if (last) finished();
      if (voice && chosen === voice) {
        chosen = undefined;
        const volume = useSettingsStore.getState().soundVolume / 100;
        Speech.speak(text, { language: LANGUAGE, rate, pitch, volume });
      }
    },
  });
}

/**
 * How the voice sounds. A bright, slightly raised pitch keeps it friendly and lively like a
 * teacher talking to children, while words stay slow enough to hear every sound.
 * - word: one vocabulary word, clear and unhurried.
 * - phrase: an example sentence, natural pace.
 * - cheer: praise and encouragement ("Great job!"), upbeat and energetic.
 */
export type Tone = 'word' | 'phrase' | 'cheer';

const TONES: Record<Tone, { rate: number; pitch: number }> = {
  word: { rate: 0.72, pitch: 1.18 },
  phrase: { rate: 0.78, pitch: 1.15 },
  cheer: { rate: 0.82, pitch: 1.32 },
};

function toneOf(text: string): Tone {
  const t = text.trim();
  if (t.endsWith('!')) return 'cheer';
  return t.includes(' ') ? 'phrase' : 'word';
}

/** Speak English clearly and cheerfully. Respects the parent's sound setting. */
export function speak(text: string, options: { rate?: number; tone?: Tone } = {}): boolean {
  if (!useSettingsStore.getState().soundEnabled) return false;
  const tone = TONES[options.tone ?? toneOf(text)];
  const rate = options.rate ?? tone.rate;
  const pitch = tone.pitch;
  // Speak at once: never wait for the voice list (the default voice is used until it is ready).
  if (busy) void Speech.stop();
  const id = ++seq;
  if (!loading) void prepareSpeech();
  if (id === seq) say(text, rate, pitch);
  return true;
}

export function stopSpeaking() {
  seq++;
  finished();
  void Speech.stop();
}
