import { useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import { useReduceMotion } from '@/components/ui/Motion';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/hooks/useTheme';
import { darken } from '@/lib/color';
import { playSound, preloadSounds } from '@/lib/sounds';
import { prepareSpeech } from '@/lib/speech';

type Props = {
  /** True once fonts, the database and the session are ready. */
  ready: boolean;
  /** True once the bundled fonts are loaded (the texts need them). */
  fontsReady: boolean;
  /** Called once the native splash may be hidden (our animated screen is on screen). */
  onShown: () => void;
  /** Called after the fade-out, when this overlay can be removed. */
  onDone: () => void;
};

/** Shortest time the intro plays, so it never flashes by. */
const MIN_MS = 2800;
const STAGE = 300;
/** Height needed under the stage for the wordmark, tagline and progress bar. */
const BELOW = 210;
/** Candy letter tiles that circle the mascot, evenly spaced. */
const TILES = [
  { letter: 'A', color: 'red' },
  { letter: 'B', color: 'orange' },
  { letter: 'C', color: 'green' },
] as const;
const ORBIT = 138;
const CLOUDS = [
  { top: 0.09, left: -0.04, scale: 1, drift: 26 },
  { top: 0.17, left: 0.68, scale: 0.7, drift: -20 },
  { top: 0.73, left: 0.74, scale: 0.55, drift: -28 },
];
const STATUS = [
  { from: 0, text: 'Menyiapkan pelajaran…' },
  { from: 40, text: 'Memanggil Parrot…' },
  { from: 75, text: 'Hampir siap…' },
  { from: 100, text: 'Ayo belajar!' },
];

/** A soft cloud built from overlapping circles. */
function Cloud({ style }: { style: ComponentProps<typeof Animated.View>['style'] }) {
  return (
    <Animated.View pointerEvents="none" style={[styles.cloud, style]}>
      <View style={[styles.puff, { width: 120, height: 36, borderRadius: 18, bottom: 0 }]} />
      <View
        style={[styles.puff, { width: 56, height: 56, borderRadius: 28, left: 18, bottom: 8 }]}
      />
      <View
        style={[styles.puff, { width: 42, height: 42, borderRadius: 21, left: 60, bottom: 10 }]}
      />
    </Animated.View>
  );
}

/** Repeats a value from 0 to 1 and back forever. */
function breathe(value: Animated.Value, duration: number) {
  const to = (toValue: number) =>
    Animated.timing(value, {
      toValue,
      duration,
      easing: Easing.inOut(Easing.sin),
      useNativeDriver: true,
    });
  return Animated.loop(Animated.sequence([to(1), to(0)]));
}

/** Repeats a value from 0 to 1, restarting from 0 each time. */
function cycle(value: Animated.Value, duration: number) {
  return Animated.loop(
    Animated.timing(value, {
      toValue: 1,
      duration,
      easing: Easing.linear,
      // The web has no native driver, and a loop that asks for it there stops after one turn.
      useNativeDriver: Platform.OS !== 'web',
    }),
  );
}

/**
 * Loading screen: the mascot stays where the native splash left it and comes to life on a white
 * medallion, with soft ripples and A-B-C tiles circling it while clouds drift over rolling hills.
 * The wordmark springs up and a progress bar shows what is happening, then the screen fades out
 * once the app is ready and the intro has played long enough.
 */
export function AnimatedSplash({ ready, fontsReady, onShown, onDone }: Props) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const [startedAt] = useState(() => Date.now());
  const [enter] = useState(() => new Animated.Value(0));
  const [title] = useState(() => new Animated.Value(0));
  const [float] = useState(() => new Animated.Value(0));
  const [orbit] = useState(() => new Animated.Value(0));
  const [drift] = useState(() => new Animated.Value(0));
  const [ripples] = useState(() => [new Animated.Value(0), new Animated.Value(0)]);
  const [progress] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));
  const [percent, setPercent] = useState(0);
  const leaving = useRef(false);

  useEffect(() => {
    preloadSounds();
    void prepareSpeech();
    const sound = setTimeout(() => playSound('intro'), 120);
    const listener = progress.addListener(({ value }) => setPercent(Math.round(value * 100)));
    // Stops short of the end; the last part runs only when the app really is ready.
    Animated.timing(progress, {
      toValue: 0.9,
      duration: MIN_MS - 500,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
    return () => {
      clearTimeout(sound);
      progress.removeListener(listener);
    };
  }, [progress]);

  useEffect(() => {
    if (reduce) {
      enter.setValue(1);
      title.setValue(1);
      return;
    }
    Animated.spring(enter, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }).start();
    Animated.spring(title, {
      toValue: 1,
      delay: 450,
      friction: 6,
      tension: 80,
      useNativeDriver: true,
    }).start();
    const loops = [
      breathe(float, 1100),
      breathe(drift, 4200),
      cycle(orbit, 9000),
      cycle(ripples[0]!, 2200),
    ];
    loops.forEach((l) => l.start());
    // The second ripple starts half a beat later so the two take turns.
    const second = cycle(ripples[1]!, 2200);
    const offbeat = setTimeout(() => second.start(), 1100);
    return () => {
      clearTimeout(offbeat);
      second.stop();
      loops.forEach((l) => l.stop());
    };
  }, [reduce, enter, title, float, drift, orbit, ripples]);

  // Fill the bar and fade out once the app is ready and the intro has played for its minimum time.
  useEffect(() => {
    if (!ready || leaving.current) return;
    const wait = Math.max(0, MIN_MS - 450 - (Date.now() - startedAt));
    const t = setTimeout(() => {
      leaving.current = true;
      Animated.sequence([
        Animated.timing(progress, { toValue: 1, duration: 300, useNativeDriver: false }),
        Animated.delay(150),
        Animated.timing(fade, {
          toValue: 0,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => onDone());
    }, wait);
    return () => clearTimeout(t);
  }, [ready, startedAt, progress, fade, onDone]);

  // Centre the mascot like the native splash does; on short screens shrink and move it up.
  const scale = Math.min(1, height / 720);
  const centerY = Math.min(height / 2, height - (STAGE / 2) * scale - BELOW);
  const status = [...STATUS].reverse().find((s) => percent >= s.from)!.text;
  const spin = orbit.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const unspin = orbit.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-360deg'] });

  return (
    <Animated.View
      pointerEvents="auto"
      accessibilityLabel="EnglishKu sedang dimuat"
      onLayout={onShown}
      style={[
        StyleSheet.absoluteFill,
        styles.root,
        { backgroundColor: colors.background, opacity: fade },
      ]}
    >
      {CLOUDS.map((c, i) => (
        <Cloud
          key={i}
          style={{
            top: height * c.top,
            left: width * c.left,
            transform: [
              { translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, c.drift] }) },
              { scale: c.scale },
            ],
          }}
        />
      ))}

      {/* Rolling candy hills along the bottom edge. */}
      <View
        pointerEvents="none"
        style={[
          styles.hill,
          { width: width * 1.5, height: width, left: -width * 0.7, bottom: -width * 0.86 },
          { backgroundColor: colors.tintGreen },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.hill,
          { width: width * 1.6, height: width, right: -width * 0.8, bottom: -width * 0.9 },
          { backgroundColor: colors.green, opacity: 0.55 },
        ]}
      />

      <View
        style={[
          styles.stage,
          { top: centerY - STAGE / 2, left: (width - STAGE) / 2, transform: [{ scale }] },
        ]}
      >
        {ripples.map((r, i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={[
              styles.ripple,
              {
                borderColor: colors.blue,
                opacity: r.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.35, 0] }),
                transform: [
                  { scale: r.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) },
                ],
              },
            ]}
          />
        ))}

        <Animated.View
          pointerEvents="none"
          style={[
            styles.medallion,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: enter,
              transform: [
                { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
              ],
            },
          ]}
        />

        {/* Already visible on the first frame, so the hand-over from the native splash is seamless. */}
        <Animated.View
          style={{
            transform: [
              { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -9] }) },
              { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) },
            ],
          }}
        >
          <Image
            source={require('../../assets/mascot-parrot.webp')}
            accessibilityLabel="Parrot, maskot EnglishKu"
            style={styles.mascot}
            resizeMode="contain"
          />
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[styles.orbit, { opacity: enter, transform: [{ rotate: spin }] }]}
        >
          {TILES.map((t, i) => {
            const angle = (i / TILES.length) * Math.PI * 2 - Math.PI / 2;
            return (
              <Animated.View
                key={t.letter}
                style={[
                  styles.tile,
                  {
                    left: STAGE / 2 - 22 + Math.cos(angle) * ORBIT,
                    top: STAGE / 2 - 22 + Math.sin(angle) * ORBIT,
                    backgroundColor: colors[t.color],
                    borderBottomColor: darken(colors[t.color], 0.22),
                    // Counter-turn so the letters stay upright while they circle.
                    transform: [{ rotate: unspin }],
                  },
                ]}
              >
                <Text display style={[styles.letter, { color: colors.onBright }]}>
                  {t.letter}
                </Text>
              </Animated.View>
            );
          })}
        </Animated.View>
      </View>

      <View style={[styles.below, { top: centerY + (STAGE / 2) * scale + 6 }]}>
        <Animated.View
          style={[
            styles.titles,
            {
              opacity: title,
              transform: [
                { translateY: title.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) },
                { scale: title.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
              ],
            },
          ]}
        >
          <Image
            source={require('../../assets/brand/englishku-wordmark.webp')}
            accessibilityLabel="EnglishKu"
            style={styles.wordmark}
            resizeMode="contain"
          />
          {fontsReady ? (
            <Text display style={[styles.tagline, { color: colors.text }]}>
              Belajar English itu seru!
            </Text>
          ) : null}
        </Animated.View>

        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
          style={[styles.track, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <Animated.View
            style={[
              styles.fill,
              {
                backgroundColor: colors.orange,
                borderBottomColor: darken(colors.orange, 0.2),
                width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
              },
            ]}
          >
            <View style={styles.shine} />
          </Animated.View>
        </View>
        {fontsReady ? (
          <Text style={[styles.status, { color: colors.textMuted }]}>
            {status} {percent}%
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, overflow: 'hidden' },
  cloud: { position: 'absolute', width: 120, height: 66 },
  puff: { position: 'absolute', backgroundColor: '#FFFFFF' },
  hill: { position: 'absolute', borderRadius: 9999 },
  stage: {
    position: 'absolute',
    width: STAGE,
    height: STAGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ripple: { position: 'absolute', width: 220, height: 220, borderRadius: 110, borderWidth: 3 },
  medallion: {
    position: 'absolute',
    width: 228,
    height: 228,
    borderRadius: 114,
    borderWidth: 6,
  },
  mascot: { width: 220, height: 220 },
  orbit: { position: 'absolute', width: STAGE, height: STAGE },
  tile: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 14,
    borderBottomWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: { fontSize: 24, lineHeight: 30 },
  below: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  titles: { alignItems: 'center', minHeight: 110 },
  wordmark: { width: 270, height: 66 },
  tagline: { fontSize: 20, textAlign: 'center', marginTop: 4 },
  track: {
    width: 236,
    height: 20,
    borderRadius: 10,
    borderWidth: 2.5,
    marginTop: 18,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 10, borderBottomWidth: 3 },
  shine: {
    position: 'absolute',
    top: 2,
    left: 8,
    right: 8,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  status: { fontSize: 14, fontWeight: '700', marginTop: 8 },
});
