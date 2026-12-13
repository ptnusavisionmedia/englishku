import { useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutRectangle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { VolumeControl } from '@/components/ui/VolumeControl';
import { useTheme } from '@/hooks/useTheme';
import { playSound } from '@/lib/sounds';
import { useSettingsStore } from '@/stores/settings.store';

/** A slim tab: narrow enough to sit in the page margin without covering content. */
const WIDTH = 28;
const HEIGHT = 46;
/** Keeps the button above the tab bar. */
const BOTTOM = 96;
/** Finger travel below this is a tap, above it a drag. */
const SLOP = 6;

/**
 * One speaker tab floating over every screen. It rests half see-through on a side edge, can be
 * dragged up, down or to the other side, and opens the sound controls when tapped.
 */
export function SoundButton() {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const musicEnabled = useSettingsStore((s) => s.musicEnabled);
  const soundVolume = useSettingsStore((s) => s.soundVolume);
  const musicVolume = useSettingsStore((s) => s.musicVolume);
  const set = useSettingsStore((s) => s.set);
  const muted = (!soundEnabled || soundVolume === 0) && (!musicEnabled || musicVolume === 0);
  const close = () => setOpen(false);

  const insets = useSafeAreaInsets();
  const spot = useSettingsStore((s) => s.soundButton);
  const [area, setArea] = useState<LayoutRectangle | null>(null);
  const [pressed, setPressed] = useState(false);
  const [offset] = useState(() => new Animated.ValueXY());
  const start = useRef({ x: 0, y: 0, dragged: false });

  const minY = insets.top + 6;
  const maxY = Math.max(minY, (area?.height ?? 0) - insets.bottom - BOTTOM - HEIGHT);
  const left = spot.right ? Math.max(0, (area?.width ?? 0) - WIDTH) : 0;
  const top = minY + (maxY - minY) * spot.y;

  const grant = (e: GestureResponderEvent) => {
    start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, dragged: false };
    setPressed(true);
  };
  const drag = (e: GestureResponderEvent) => {
    const dx = e.nativeEvent.pageX - start.current.x;
    const dy = e.nativeEvent.pageY - start.current.y;
    if (Math.hypot(dx, dy) > SLOP) start.current.dragged = true;
    if (start.current.dragged) offset.setValue({ x: dx, y: dy });
  };
  const release = (e: GestureResponderEvent) => {
    setPressed(false);
    if (!start.current.dragged) {
      playSound('pop');
      setOpen(true);
      return;
    }
    // Snap to the nearer side and remember the spot.
    const x = left + e.nativeEvent.pageX - start.current.x;
    const y = top + e.nativeEvent.pageY - start.current.y;
    const range = maxY - minY;
    offset.setValue({ x: 0, y: 0 });
    set({
      soundButton: {
        right: x + WIDTH / 2 > (area?.width ?? 0) / 2,
        y: range > 0 ? Math.max(0, Math.min(1, (y - minY) / range)) : 1,
      },
    });
  };

  return (
    <>
      {/* Covers the screen only to measure it; touches pass through everywhere but the button. */}
      <View
        pointerEvents="box-none"
        style={StyleSheet.absoluteFill}
        onLayout={(e) => setArea(e.nativeEvent.layout)}
      >
        {area ? (
          <Animated.View
            accessible
            accessibilityRole="button"
            accessibilityLabel={muted ? 'Atur suara, sekarang senyap' : 'Atur suara'}
            accessibilityHint="Geser untuk memindahkan tombol"
            onAccessibilityTap={() => setOpen(true)}
            hitSlop={12}
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={grant}
            onResponderMove={drag}
            onResponderRelease={release}
            style={[
              styles.button,
              pressed ? styles.lifted : spot.right ? styles.onRight : styles.onLeft,
              {
                left,
                top,
                opacity: pressed ? 1 : 0.75,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                transform: offset.getTranslateTransform(),
              },
            ]}
          >
            <View pointerEvents="none">
              <Icon name="speaker" size={22} />
            </View>
            {muted ? (
              <View pointerEvents="none" style={[styles.slash, { backgroundColor: colors.red }]} />
            ) : null}
          </Animated.View>
        ) : null}
      </View>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.backdrop}>
          <Pressable accessibilityLabel="Tutup" style={StyleSheet.absoluteFill} onPress={close} />
          <Card style={styles.card}>
            <Text style={[styles.title, { color: colors.text }]}>Atur Suara</Text>
            <VolumeControl
              title="Musik latar"
              icon="sparkle"
              enabled={musicEnabled}
              volume={musicVolume}
              onToggle={(v) => set({ musicEnabled: v })}
              onChange={(v) => set({ musicVolume: v })}
            />
            <VolumeControl
              title="Efek & suara"
              icon="speaker"
              enabled={soundEnabled}
              volume={soundVolume}
              onToggle={(v) => set({ soundEnabled: v })}
              onChange={(v) => set({ soundVolume: v })}
              onDone={() => playSound('pop')}
            />
            <Button title="Selesai" size="md" onPress={close} />
          </Card>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    width: WIDTH,
    height: HEIGHT,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onRight: { borderTopLeftRadius: 16, borderBottomLeftRadius: 16, borderRightWidth: 0 },
  onLeft: { borderTopRightRadius: 16, borderBottomRightRadius: 16, borderLeftWidth: 0 },
  lifted: { borderRadius: 16 },
  slash: {
    position: 'absolute',
    width: 26,
    height: 4,
    borderRadius: 3,
    transform: [{ rotate: '-45deg' }],
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  card: { gap: 18, width: '100%', maxWidth: 440, alignSelf: 'center' },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
});
