import { useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { BrutalPressable } from '@/components/ui/Brutal';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/hooks/useTheme';

const STEP = 5;
const THUMB = 28;
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v / STEP) * STEP));

type Props = {
  title: string;
  icon: string;
  enabled: boolean;
  /** 0 to 100. */
  volume: number;
  onToggle: (enabled: boolean) => void;
  onChange: (volume: number) => void;
  /** Called when the finger lets go, e.g. to play a preview at the new volume. */
  onDone?: () => void;
};

/** One sound channel: an ON/OFF button and a percentage the user can drag or step. */
export function VolumeControl({ title, icon, enabled, volume, onToggle, onChange, onDone }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const drag = useRef({ x: 0, pageX: 0 });
  const shown = enabled ? volume : 0;

  const move = (x: number) => {
    if (width > 0) onChange(clamp((x / width) * 100));
  };
  const grant = (e: GestureResponderEvent) => {
    const { locationX, pageX } = e.nativeEvent;
    drag.current = { x: locationX, pageX };
    move(locationX);
  };
  const step = (delta: number) => {
    onChange(clamp(volume + delta));
    onDone?.();
  };

  const stepButton = (label: string, delta: number) => (
    <BrutalPressable
      bg={colors.tintBlue}
      radius={12}
      offset={3}
      disabled={!enabled}
      accessibilityLabel={`${delta > 0 ? 'Naikkan' : 'Turunkan'} volume ${title}`}
      onPress={() => step(delta)}
      style={styles.step}
    >
      <Text style={[styles.stepText, { color: colors.text }]}>{label}</Text>
    </BrutalPressable>
  );

  return (
    <View style={styles.block}>
      <View style={styles.head}>
        <Icon name={icon} size={36} />
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        <BrutalPressable
          bg={enabled ? colors.green : colors.textMuted}
          radius={999}
          offset={3}
          sound="toggle"
          accessibilityRole="switch"
          accessibilityLabel={title}
          accessibilityState={{ checked: enabled }}
          onPress={() => onToggle(!enabled)}
          style={styles.toggle}
        >
          <Text style={[styles.toggleText, { color: colors.onBright }]}>
            {enabled ? 'ON' : 'OFF'}
          </Text>
        </BrutalPressable>
      </View>

      <View style={[styles.row, !enabled && styles.off]}>
        {stepButton('−', -10)}
        <View
          style={styles.touch}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => enabled}
          onMoveShouldSetResponder={() => enabled}
          onResponderTerminationRequest={() => false}
          onResponderGrant={grant}
          onResponderMove={(e) => move(drag.current.x + e.nativeEvent.pageX - drag.current.pageX)}
          onResponderRelease={onDone}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`Volume ${title}`}
          accessibilityValue={{ min: 0, max: 100, now: shown }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 10 : -10)}
        >
          {/* Children ignore touches, so locationX is always measured on the track itself. */}
          <View pointerEvents="none">
            <View style={[styles.track, { backgroundColor: colors.tintBlue }]}>
              <View style={[styles.fill, { width: `${shown}%`, backgroundColor: colors.blue }]} />
            </View>
            <View
              style={[
                styles.thumb,
                {
                  left: (Math.max(0, width - THUMB) * shown) / 100,
                  backgroundColor: colors.orange,
                },
              ]}
            />
          </View>
        </View>
        {stepButton('+', 10)}
        <Text style={[styles.percent, { color: colors.text }]}>{shown}%</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 17, fontWeight: '800' },
  toggle: { width: 74, height: 38, alignItems: 'center', justifyContent: 'center' },
  toggleText: { fontSize: 16, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  off: { opacity: 0.45 },
  step: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 20, fontWeight: '800', lineHeight: 24 },
  touch: { flex: 1, height: 44, justifyContent: 'center' },
  track: { height: 14, borderRadius: 7, overflow: 'hidden' },
  fill: { height: 14 },
  thumb: {
    position: 'absolute',
    top: (14 - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 4,
    borderColor: '#fff',
  },
  percent: { width: 48, textAlign: 'right', fontSize: 15, fontWeight: '800' },
});
