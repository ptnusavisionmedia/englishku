import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useReduceMotion } from '@/components/ui/Motion';
import { useTheme } from '@/hooks/useTheme';
import type { MascotLine, MascotMood } from '@/lib/mascot';
import { speak } from '@/lib/speech';
import { useSettingsStore } from '@/stores/settings.store';

type Props = {
  /** What Parrot says. Without a line only the mascot is shown. */
  line?: MascotLine | null;
  /** Mood when there is no line (e.g. a big celebrating Parrot on result screens). */
  mood?: MascotMood;
  size?: number;
  /** "row": Parrot left, bubble right. "stack": Parrot on top, bubble below (centered). */
  layout?: 'row' | 'stack';
  /** English phrase spoken on tap when there is no line. */
  say?: string;
  style?: ViewStyle;
};

const MASCOT = require('../../assets/mascot-parrot.webp');

/**
 * Parrot, the companion who keeps the child company. Always placed inline (it never covers
 * content), never makes a sound by itself, and moves only a little: a slow idle float, a hop when
 * happy, a hop and wiggle when cheering, and a small tilt when thinking. Tapping Parrot reads a
 * short English phrase aloud. Honours the OS "reduce motion" setting.
 */
export function MascotBuddy({ line, mood, size = 64, layout = 'row', say, style }: Props) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const enabled = useSettingsStore((st) => st.mascotEnabled);
  const current: MascotMood = line?.mood ?? mood ?? 'idle';
  const [idle] = useState(() => new Animated.Value(0));
  const [react] = useState(() => new Animated.Value(0));
  const [bubble] = useState(() => new Animated.Value(line ? 1 : 0));
  const first = useRef(true);

  // Slow idle float, paused while reduce motion is on.
  useEffect(() => {
    if (reduce) return void idle.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(idle, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(idle, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [idle, reduce]);

  const playReaction = (m: MascotMood) => {
    if (reduce || m === 'idle') return;
    react.setValue(0);
    Animated.sequence([
      Animated.timing(react, {
        toValue: 1,
        duration: 160,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(react, { toValue: 0, friction: 4, tension: 140, useNativeDriver: true }),
    ]).start();
  };

  // React (and pop the bubble in) whenever Parrot gets something new to say.
  const text = line?.text;
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (text || current !== 'idle') playReaction(current);
      return;
    }
    if (!text) return void bubble.setValue(0);
    bubble.setValue(reduce ? 1 : 0);
    if (!reduce)
      Animated.spring(bubble, {
        toValue: 1,
        friction: 6,
        tension: 140,
        useNativeDriver: true,
      }).start();
    playReaction(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const hop = current === 'think' ? 0 : current === 'cheer' ? -size * 0.22 : -size * 0.14;
  const tilt = current === 'think' ? '-8deg' : current === 'cheer' ? '8deg' : '0deg';

  const onTap = () => {
    playReaction(current === 'idle' ? 'happy' : current);
    const phrase = line?.say ?? say;
    if (phrase) speak(phrase, { rate: 0.85 });
  };

  const parrot = (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={
        (line?.say ?? say) ? `Parrot berkata ${line?.say ?? say}` : 'Parrot, maskot EnglishKu'
      }
      hitSlop={8}
      onPress={onTap}
    >
      <Animated.View
        style={{
          transform: [
            { translateY: idle.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) },
            { translateY: react.interpolate({ inputRange: [0, 1], outputRange: [0, hop] }) },
            { rotate: react.interpolate({ inputRange: [0, 1], outputRange: ['0deg', tilt] }) },
          ],
        }}
      >
        <Image source={MASCOT} style={{ width: size, height: size }} resizeMode="contain" />
      </Animated.View>
    </Pressable>
  );

  // Turned off by a parent: keep the message (feedback still matters), drop Parrot and motion.
  if (!enabled) {
    if (!text) return null;
    return (
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.plain, { color: colors.text }, style as object]}
      >
        {text}
      </Text>
    );
  }

  if (!text) return <View style={[styles.alone, style]}>{parrot}</View>;

  const stack = layout === 'stack';
  return (
    <View style={[stack ? styles.stack : styles.row, style]}>
      {parrot}
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          styles.bubble,
          stack ? styles.bubbleStack : styles.flex,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            opacity: bubble,
            transform: [
              { scale: bubble.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
            ],
          },
        ]}
      >
        {/* Little tail pointing at Parrot. */}
        <View
          style={[
            styles.tail,
            stack ? styles.tailUp : styles.tailLeft,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        />
        <Text style={[styles.text, { color: colors.text }, stack && styles.center]}>{text}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  alone: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stack: { alignItems: 'center', gap: 12 },
  bubble: {
    borderWidth: 2,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleStack: { alignSelf: 'stretch' },
  tail: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
  },
  tailLeft: { left: -8, top: '50%', marginTop: -7, transform: [{ rotate: '45deg' }] },
  tailUp: { top: -8, left: '50%', marginLeft: -7, transform: [{ rotate: '135deg' }] },
  text: { fontSize: 15, fontWeight: '700' },
  center: { textAlign: 'center' },
  plain: { fontSize: 17, fontWeight: '800', textAlign: 'center' },
});
