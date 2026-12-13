import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { Float } from '@/components/ui/Motion';
import { Text } from '@/components/ui/Text';
import { Wobble } from '@/components/ui/Wobble';
import { useTheme } from '@/hooks/useTheme';
import { darken } from '@/lib/color';

type Props = {
  color: 'blue' | 'orange' | 'green' | 'red';
  title?: string;
  subtitle?: string;
  /** Large illustration floating at the right of the title. */
  icon?: string;
  /** Small translucent info chips under the title (e.g. counts). */
  chips?: { icon: string; label: string }[];
  children?: ReactNode;
};

/**
 * Full-width glossy header at the top of a tab. It breaks out of the Screen padding, covers the
 * status bar area, has soft shine bubbles, rounded bottom corners and a darker candy bevel.
 * Use `<Screen edges={['left','right']}>`.
 */
export function Hero({ color, title, subtitle, icon, chips, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const fill = colors[color];
  return (
    <View
      style={[
        styles.hero,
        {
          backgroundColor: fill,
          borderBottomColor: darken(fill, 0.22),
          paddingTop: insets.top + 16,
        },
      ]}
    >
      <View pointerEvents="none" style={[styles.blob, styles.blobA]} />
      <View pointerEvents="none" style={[styles.blob, styles.blobB]} />
      <View pointerEvents="none" style={styles.shine} />
      <HeroDecor />
      {title ? (
        <View style={styles.titleRow}>
          <View style={styles.flex}>
            <Text style={[styles.title, { color: colors.onBright }]} accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? (
              <Text style={[styles.subtitle, { color: colors.onBright }]}>{subtitle}</Text>
            ) : null}
          </View>
          {icon ? (
            <View style={styles.halo}>
              <View pointerEvents="none" style={styles.haloRing} />
              <Float distance={6}>
                <Wobble label="Gambar tema">
                  <Icon name={icon} size={80} />
                </Wobble>
              </Float>
            </View>
          ) : null}
        </View>
      ) : null}
      {chips?.length ? (
        <View style={styles.chips}>
          {chips.map((c) => (
            <View key={c.label} style={styles.chip}>
              <Icon name={c.icon} size={22} />
              <Text style={[styles.chipText, { color: colors.onBright }]}>{c.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** A four-point twinkle made from two rounded bars. */
function Sparkle({ size, style }: { size: number; style: ViewStyle }) {
  const bar = {
    position: 'absolute' as const,
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderRadius: size,
  };
  return (
    <View pointerEvents="none" style={[{ width: size, height: size }, style]}>
      <View style={[bar, { width: size * 0.26, height: size, left: size * 0.37 }]} />
      <View style={[bar, { height: size * 0.26, width: size, top: size * 0.37 }]} />
    </View>
  );
}

/**
 * Quiet background pattern: a few twinkles, dots and a ring in translucent white. It sits behind
 * the content, never takes touches and keeps the header's own colour.
 */
function HeroDecor() {
  return (
    <>
      <View
        pointerEvents="none"
        style={[styles.ring, { width: 70, height: 70, right: 96, top: -26 }]}
      />
      <View
        pointerEvents="none"
        style={[styles.ring, { width: 46, height: 46, left: '46%', bottom: -14 }]}
      />
      <Sparkle size={16} style={{ position: 'absolute', top: 54, right: 34 }} />
      <Sparkle size={11} style={{ position: 'absolute', top: 30, left: '52%' }} />
      <Sparkle size={9} style={{ position: 'absolute', bottom: 34, right: 22 }} />
      <Sparkle size={12} style={{ position: 'absolute', bottom: 22, left: 30 }} />
      <View
        pointerEvents="none"
        style={[styles.dot, { width: 7, height: 7, top: 22, right: 140 }]}
      />
      <View pointerEvents="none" style={[styles.dot, { width: 5, height: 5, top: 86, left: 14 }]} />
      <View
        pointerEvents="none"
        style={[styles.dot, { width: 6, height: 6, bottom: 52, right: 70 }]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginHorizontal: -20,
    marginTop: -20,
    paddingHorizontal: 20,
    paddingBottom: 26,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    borderBottomWidth: 7,
    gap: 16,
    overflow: 'hidden',
  },
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 32, fontWeight: '800' },
  subtitle: { fontSize: 15, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  chipText: { fontSize: 13, fontWeight: '800' },
  halo: { width: 104, height: 104, alignItems: 'center', justifyContent: 'center' },
  haloRing: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  ring: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  dot: { position: 'absolute', borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.45)' },
  blob: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 999 },
  blobA: { width: 190, height: 190, right: -60, top: -70 },
  blobB: { width: 120, height: 120, left: -40, bottom: -56 },
  shine: {
    position: 'absolute',
    top: 10,
    left: 28,
    width: 110,
    height: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.4)',
    transform: [{ rotate: '-8deg' }],
  },
});
