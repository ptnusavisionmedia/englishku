import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LessonCard } from '@/components/learning/LessonCard';
import { PinnedBadges } from '@/components/learning/PinnedBadges';
import { MascotBuddy } from '@/components/mascot/MascotBuddy';
import { Hero } from '@/components/layout/Hero';
import { Screen } from '@/components/layout/Screen';
import { Avatar } from '@/components/ui/Avatar';
import { Brutal } from '@/components/ui/Brutal';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { FadeInUp, Pulse } from '@/components/ui/Motion';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Text } from '@/components/ui/Text';
import { useLessons } from '@/hooks/useLessons';
import { useStudyGuard } from '@/hooks/useStudy';
import { useTheme } from '@/hooks/useTheme';
import { STARS_PER_LEVEL } from '@/constants/content';
import { levelFromStars, levelProgress } from '@/lib/learning';
import { homeLine } from '@/lib/mascot';
import { useLearningStore } from '@/stores/learning.store';

export default function HomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const profile = useLearningStore((s) => s.profile);
  const syncError = useLearningStore((s) => s.syncError);
  const { recommended } = useLessons();
  const { guard, limited, todaySeconds } = useStudyGuard();

  if (!profile) return null;
  const goal = profile.daily_goal_minutes ?? 10;
  const minutes = Math.floor(todaySeconds / 60);

  const now = new Date();
  const hour = now.getHours();
  const dayLabel = now.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const level = levelFromStars(profile.total_stars);
  const starsToNext = STARS_PER_LEVEL - (profile.total_stars % STARS_PER_LEVEL);

  const buddy = homeLine({
    name: profile.display_name ?? 'teman',
    minutes,
    goal,
    streak: profile.current_streak,
    limited,
    hour,
  });

  const start = () =>
    guard(
      () =>
        recommended &&
        router.push({ pathname: '/lesson/[id]', params: { id: recommended.lesson.id } }),
    );

  const stats = [
    { icon: 'flame', value: profile.current_streak, label: 'hari', bg: colors.red },
    { icon: 'star', value: profile.total_stars, label: 'bintang', bg: colors.orange },
    { icon: 'medal', value: level, label: 'level', bg: colors.green },
  ];

  return (
    <Screen edges={['left', 'right']}>
      <Hero color="blue">
        <View style={styles.top}>
          <Avatar avatarKey={profile.avatar_url} size={64} />
          <View style={styles.flex}>
            <Text style={[styles.hello, { color: colors.onBright }]}>Hello,</Text>
            <Text style={[styles.name, { color: colors.onBright }]} numberOfLines={1}>
              {profile.display_name}!
            </Text>
            {/* The up-to-three badges the child chose in Profil. */}
            <PinnedBadges size={38} />
          </View>
          {/* Day chip fills the right side and tells the child what part of the day it is. */}
          <View style={styles.dayChip}>
            <Icon name={hour >= 18 || hour < 5 ? 'moon' : 'sparkle'} size={26} />
            <Text style={[styles.dayText, { color: colors.onBright }]}>{dayLabel}</Text>
          </View>
        </View>
        <View style={styles.pills}>
          {stats.map((s) => (
            <Brutal
              key={s.icon}
              bg={s.bg}
              radius={18}
              offset={4}
              accessibilityLabel={`${s.value} ${s.label}`}
              containerStyle={styles.flex}
              style={styles.pill}
            >
              <Icon name={s.icon} size={30} />
              <View>
                <Text style={[styles.pillValue, { color: colors.onBright }]}>{s.value}</Text>
                <Text style={[styles.pillLabel, { color: colors.onBright }]}>{s.label}</Text>
              </View>
            </Brutal>
          ))}
        </View>
        {/* Level strip: how close the child is to the next level. */}
        <View style={styles.levelStrip}>
          <View style={styles.levelHead}>
            <Text style={[styles.levelTitle, { color: colors.onBright }]}>
              Level {level} → {level + 1}
            </Text>
            <Text style={[styles.levelHint, { color: colors.onBright }]}>
              {starsToNext} bintang lagi
            </Text>
          </View>
          <ProgressBar
            value={levelProgress(profile.total_stars)}
            color={colors.orange}
            height={14}
            label="Menuju level berikutnya"
          />
        </View>
      </Hero>

      {/* Parrot keeps the child company with a greeting and today's goal. */}
      <FadeInUp delay={40}>
        <MascotBuddy line={buddy} size={68} />
      </FadeInUp>

      <FadeInUp delay={80}>
        <Card style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Belajar hari ini</Text>
            <Text style={[styles.minutes, { color: colors.textMuted }]}>
              {minutes >= goal ? 'Target tercapai!' : `${minutes} / ${goal} menit`}
            </Text>
          </View>
          <ProgressBar
            value={todaySeconds / (goal * 60)}
            color={colors.green}
            height={20}
            label="Progress belajar hari ini"
          />
        </Card>
      </FadeInUp>

      {limited ? (
        <View style={[styles.rest, { backgroundColor: colors.tintPurple }]}>
          <Icon name="moon" size={44} />
          <View style={styles.flex}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Waktunya istirahat</Text>
            <Text style={[styles.minutes, { color: colors.textMuted }]}>Sampai jumpa besok!</Text>
          </View>
        </View>
      ) : null}

      <FadeInUp delay={150}>
        <Pulse>
          <Button title="Mulai Belajar" icon="rocket" onPress={start} />
        </Pulse>
      </FadeInUp>

      {recommended ? (
        <FadeInUp delay={220}>
          <View>
            <Text style={[styles.sectionTitle, styles.sectionGap, { color: colors.text }]}>
              Pelajaran untukmu
            </Text>
            <LessonCard
              lesson={recommended.lesson}
              category={recommended.category}
              status={recommended.status}
              index={recommended.index}
              recommended
              standalone
              last
              onPress={start}
            />
          </View>
        </FadeInUp>
      ) : null}

      <FadeInUp delay={290}>
        <View style={styles.row}>
          <Button
            title="Bermain"
            icon="gamepad"
            variant="secondary"
            size="md"
            style={styles.flex}
            onPress={() => router.navigate('/games')}
          />
          <Button
            title="Koleksi"
            icon="chest"
            variant="secondary"
            size="md"
            style={styles.flex}
            onPress={() => router.navigate('/collection')}
          />
        </View>
      </FadeInUp>

      {syncError ? (
        <Text accessibilityRole="alert" style={{ color: colors.textMuted, textAlign: 'center' }}>
          {syncError}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dayChip: {
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  dayText: { fontSize: 12, fontWeight: '800' },
  levelStrip: {
    gap: 8,
    padding: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  levelHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  levelTitle: { fontSize: 15, fontWeight: '800' },
  levelHint: { fontSize: 13, fontWeight: '700' },
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  hello: { fontSize: 16, fontWeight: '600', opacity: 0.9 },
  name: { fontSize: 30, fontWeight: '800' },
  pills: { flexDirection: 'row', gap: 10 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  pillValue: { fontSize: 18, fontWeight: '800', lineHeight: 21 },
  pillLabel: { fontSize: 12, fontWeight: '600', opacity: 0.9, lineHeight: 15 },
  section: { gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 19, fontWeight: '800' },
  sectionGap: { marginBottom: 10 },
  minutes: { fontSize: 14, fontWeight: '600' },
  rest: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18 },
  row: { flexDirection: 'row', gap: 12 },
});
