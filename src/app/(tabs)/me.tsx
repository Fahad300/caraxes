import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BadgeTile } from '../../components/BadgeTile';
import { Button } from '../../components/Button';
import { Display } from '../../components/Display';
import { JourneyCard } from '../../components/journey/JourneyCard';
import { MuscleMap } from '../../components/MuscleMap';
import { Panel } from '../../components/Panel';
import { ProfilePhoto } from '../../components/ProfilePhoto';
import { ProgressBar } from '../../components/ProgressBar';
import { SectionTitle } from '../../components/SectionTitle';
import { todayKey } from '../../lib/data';
import { useHistory } from '../../lib/history';
import { useProfile } from '../../lib/profile';
import { setSetupOpen } from '../../lib/setup';
import { badgeProgress, isEarned } from '../../lib/badges';
import { currentStreak, levelFor, streakDays, muscleLoad, totalXp } from '../../lib/stats';
import { accent, functional, spacing } from '../../lib/theme';
import { useFlameAllowed } from '../../lib/trainer/access';
import { FLAME_ROOM_TABS } from '../../lib/trainer/flame';
import { useBadges, useTargets } from '../../lib/useBadges';

const open = (href: Href) => () => router.push(href);

const LINKS: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }[] = [
  { label: 'Details and targets', icon: 'options-outline', onPress: open('/profile') },
  { label: 'The Flame, your AI trainer', icon: 'flame-outline', onPress: open('/trainer/setup') },
  { label: 'Go through setup again', icon: 'refresh-outline', onPress: () => setSetupOpen(true) },
  { label: 'Supplements', icon: 'medkit-outline', onPress: open('/supplements') },
  { label: 'Before bed', icon: 'bed-outline', onPress: open('/bedtime') },
  { label: 'Apple Health', icon: 'heart-outline', onPress: open('/health') },
  { label: 'Your data and backup', icon: 'download-outline', onPress: open('/your-data') },
  { label: 'Privacy and lock', icon: 'lock-closed-outline', onPress: open('/privacy') },
  { label: 'Erase data', icon: 'trash-outline', onPress: open('/delete-account') },
];

// You: level and streak, what you've trained lately, and what you've earned.
export default function MeTab() {
  const insets = useSafeAreaInsets();
  const profile = useProfile().data;
  const { history } = useHistory();
  const today = todayKey();

  const targets = useTargets();
  const allowed = useFlameAllowed();
  const level = useMemo(() => levelFor(totalXp(history, targets)), [history, targets]);
  const streak = useMemo(() => currentStreak(streakDays(history, targets), today), [history, targets, today]);
  const load = useMemo(() => muscleLoad(history.sets, today), [history.sets, today]);
  const allBadges = useBadges();
  const earned = allBadges.filter(isEarned);
  // A couple you have, then the ones you are nearest to.
  const closest = allBadges.filter((b) => !isEarned(b)).sort((a, b) => badgeProgress(b) - badgeProgress(a));
  const shown = [...earned.slice(-2), ...closest].slice(0, 6);
  const workouts = useMemo(() => new Set(history.sets.map((s) => s.sessionId)).size, [history.sets]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={[styles.hero, { paddingTop: insets.top + spacing.sm }]}>
        <Image
          source={
            profile?.sex === 'female'
              ? require('../../../assets/art/warrior-female.png')
              : require('../../../assets/art/warrior-male.png')
          }
          style={styles.warrior}
          accessibilityIgnoresInvertColors
        />
        <LinearGradient
          colors={['rgba(11,11,15,0)', functional.background]}
          locations={[0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.heroText}>
          <View style={styles.photo}>
            <ProfilePhoto />
          </View>
          <Display size={28} numberOfLines={2} accessibilityRole="header">
            {profile?.display_name?.trim() || 'Your profile'}
          </Display>
          <Text style={styles.rank}>
            Level {level.level}, {level.rank}
          </Text>
          <View style={styles.facts}>
            <Fact value={streak} label="day streak" />
            <Fact value={workouts} label={workouts === 1 ? 'workout' : 'workouts'} />
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.xp}>
          <ProgressBar fraction={level.into / level.needed} label="Progress to the next level" />
          <View style={styles.xpRow}>
            <Text style={styles.xpText}>
              {level.into.toLocaleString()} of {level.needed.toLocaleString()} XP
            </Text>
            <Text style={styles.xpText}>Level {level.level + 1}</Text>
          </View>
        </View>

        <JourneyCard />

        <Panel style={styles.card}>
          <SectionTitle>Muscles this week</SectionTitle>
          <Text style={styles.note}>Sets in the last seven days.</Text>
          <MuscleMap load={load} sex={profile?.sex === 'female' ? 'female' : 'male'} />
        </Panel>

        <Panel style={styles.card}>
          <SectionTitle right={<Text style={styles.earned}>{earned.length} of {allBadges.length}</Text>}>Badges</SectionTitle>
          <View style={styles.badges}>
            {shown.map((b) => (
              <BadgeTile key={b.id} badge={b} />
            ))}
          </View>
          <Button label={`See all ${allBadges.length} badges`} variant="secondary" onPress={() => router.push('/badges')} />
        </Panel>

        <Panel style={styles.links}>
          {LINKS.filter((l) => allowed || l.icon !== 'flame-outline').map((l, i) => (
            <Pressable
              key={l.label}
              accessibilityRole="button"
              onPress={l.onPress}
              style={({ pressed }) => [styles.link, i > 0 && styles.linkLine, pressed && styles.pressed]}
            >
              <Ionicons name={l.icon} size={21} color={functional.textDim} />
              <Text style={styles.linkText}>{l.label}</Text>
              <Ionicons name="chevron-forward" size={18} color={functional.textFaint} />
            </Pressable>
          ))}
        </Panel>
      </View>
    </ScrollView>
  );
}

function Fact({ value, label }: { value: number; label: string }) {
  return (
    <View accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={styles.factValue}>{value}</Text>
      <Text style={styles.factLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  content: { paddingBottom: FLAME_ROOM_TABS },
  hero: { height: 350, justifyContent: 'flex-end', overflow: 'hidden' },
  warrior: { position: 'absolute', right: 0, top: 30, width: 230, height: 488, resizeMode: 'contain' },
  heroText: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, width: '64%', gap: spacing.xs },
  photo: { marginBottom: spacing.sm },
  rank: { color: accent.gold, fontSize: 16, fontWeight: '700' },
  facts: { flexDirection: 'row', gap: spacing.xxl, marginTop: spacing.sm },
  factValue: { color: functional.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  factLabel: { color: functional.textDim, fontSize: 14 },
  body: { paddingHorizontal: spacing.lg, gap: spacing.md },
  xp: { gap: spacing.xs, marginBottom: spacing.xs },
  xpRow: { flexDirection: 'row', justifyContent: 'space-between' },
  xpText: { color: functional.textDim, fontSize: 14, fontVariant: ['tabular-nums'] },
  card: { gap: spacing.md },
  note: { color: functional.textDim, fontSize: 14, marginTop: -spacing.sm },
  earned: { color: functional.textDim, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  links: { paddingVertical: 0 },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56 },
  linkLine: { borderTopWidth: 1, borderTopColor: functional.border },
  linkText: { flex: 1, color: functional.text, fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
