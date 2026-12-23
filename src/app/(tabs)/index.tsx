import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Sparkline } from '../../components/Charts';
import { DayCard } from '../../components/DayCard';
import { Display } from '../../components/Display';
import { EmberGlow } from '../../components/EmberGlow';
import { Panel } from '../../components/Panel';
import { ProgressBar } from '../../components/ProgressBar';
import { ProgressRing } from '../../components/ProgressRing';
import { StatCard } from '../../components/StatCard';
import { ScoreCard } from '../../components/trainer/ScoreCard';
import {
  todayKey,
  useAddWater,
  useFoodLogs,
  useSupplementLogs,
  useSupplements,
  useWaterLogs,
} from '../../lib/data';
import { friendlyDate, inlineDate } from '../../lib/dates';
import { success } from '../../lib/haptics';
import { useHistory } from '../../lib/history';
import { useProfile } from '../../lib/profile';
import { WEEKDAY_LONG } from '../../lib/routine';
import { useLatestSleep } from '../../lib/sleep';
import { currentStreak, loggedDays } from '../../lib/stats';
import { accent, emberGradient, functional, radius, spacing } from '../../lib/theme';
import { useToday } from '../../lib/useToday';
import { todayWeekday } from '../../lib/week';

const sum = (values: (number | null | undefined)[]) => values.reduce<number>((a, v) => a + (v ?? 0), 0);

// The day on one screen: train, eat, drink, recover. Targets come from your
// profile, amounts from today's logs; every card opens the screen that owns it.
export default function Home() {
  const insets = useSafeAreaInsets();
  const dateKey = todayKey();
  const profile = useProfile().data;
  const today = useToday();
  const { history } = useHistory();
  const meals = useFoodLogs(dateKey).data ?? [];
  const water = useWaterLogs(dateKey).data ?? [];
  const addWater = useAddWater();
  const supplementCount = useSupplements().data?.length ?? 0;
  const supplementsTaken = useSupplementLogs(dateKey).data?.size ?? 0;
  const latestSleep = useLatestSleep().data;

  const proteinG = Math.round(sum(meals.map((m) => m.protein_g)));
  const kcal = Math.round(sum(meals.map((m) => m.kcal)));
  const waterMl = sum(water.map((w) => w.amount_ml));

  const kcalTarget = profile?.calorie_target;
  const proteinLow = profile?.protein_target_low_g;
  const proteinHigh = profile?.protein_target_high_g;
  const waterTarget = profile?.water_target_ml ?? 3000;

  const latestWeight = history.weights.at(-1);
  const targetWeight = profile?.target_weight_kg;
  const weightPoints = useMemo(
    () => history.weights.slice(-30).map((w) => ({ dateKey: w.dateKey, value: w.kg })),
    [history.weights]
  );
  const streak = useMemo(() => currentStreak(loggedDays(history), dateKey), [history, dateKey]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const name = profile?.display_name?.trim();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.sm }]}
      showsVerticalScrollIndicator={false}
    >
      <EmberGlow id="homeGlow" height={340} />

      <View style={styles.header}>
        <Image source={require('../../../assets/art/emblem.png')} style={styles.emblem} accessibilityIgnoresInvertColors />
        <View style={styles.greetingWrap}>
          <Text style={styles.greeting}>{name ? `${greeting},` : WEEKDAY_LONG[todayWeekday() - 1]}</Text>
          <Display size={24} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">
            {name || greeting}
          </Display>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${streak} day streak. Opens your profile`}
          onPress={() => router.navigate('/me')}
          style={styles.streak}
        >
          <Ionicons name="flame" size={18} color={streak > 0 ? accent.ember : functional.textFaint} />
          <Text style={styles.streakValue}>{streak}</Text>
        </Pressable>
      </View>

      <TodayCard today={today} />

      <DayCard />

      <ScoreCard />

      <View style={styles.grid}>
        <StatCard
          style={styles.half}
          title="Calories"
          icon="flame-outline"
          value={kcal.toLocaleString()}
          caption={kcalTarget ? `of ${kcalTarget.toLocaleString()} kcal` : 'kcal'}
          onPress={() => router.push('/meals')}
        >
          <View style={styles.bar}>
            <ProgressBar height={5} fraction={kcalTarget ? kcal / kcalTarget : 0} />
          </View>
        </StatCard>
        <StatCard
          style={styles.half}
          title="Protein"
          icon="restaurant-outline"
          value={`${proteinG}`}
          unit="g"
          caption={proteinLow && proteinHigh ? `of ${proteinLow}-${proteinHigh} g` : undefined}
          onPress={() => router.push('/meals')}
        >
          <View style={styles.bar}>
            <ProgressBar height={5} fraction={proteinLow ? proteinG / proteinLow : 0} />
          </View>
        </StatCard>
      </View>

      <View style={styles.grid}>
        <View style={styles.half}>
          <StatCard
            style={styles.fill}
            title="Water"
            value={(waterMl / 1000).toFixed(waterMl % 100 === 0 ? 1 : 2)}
            unit="L"
            caption={`of ${(waterTarget / 1000).toFixed(1)} L`}
            onPress={() => router.push('/water')}
          >
            <View style={styles.bar}>
              <ProgressBar height={5} fraction={waterMl / waterTarget} />
            </View>
          </StatCard>
          {/* Beside the card, not inside it, so VoiceOver can reach both. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add 250 millilitres of water"
            disabled={addWater.isPending}
            onPress={() =>
              addWater.mutate(250, {
                onSuccess: success,
                onError: (e) => Alert.alert("Couldn't add water", e.message),
              })
            }
            style={({ pressed }) => [styles.addWater, pressed && styles.pressed]}
          >
            <Text style={styles.addWaterText}>+250 ml</Text>
          </Pressable>
        </View>
        <StatCard
          style={styles.half}
          title="Supplements"
          icon="medkit-outline"
          value={`${supplementsTaken}`}
          unit={`of ${supplementCount}`}
          caption={supplementCount > 0 && supplementsTaken >= supplementCount ? 'all taken' : 'taken today'}
          onPress={() => router.push('/supplements')}
        >
          <View style={styles.bar}>
            <ProgressBar height={5} fraction={supplementCount ? supplementsTaken / supplementCount : 0} />
          </View>
        </StatCard>
      </View>

      <Panel
        onPress={() => router.push('/weight')}
        accessibilityLabel={latestWeight ? `Body weight: ${latestWeight.kg.toFixed(1)} kilograms` : 'Log your body weight'}
        style={styles.wide}
      >
        <View style={styles.flex}>
          <Text style={styles.label}>Body weight</Text>
          <Text style={styles.wideValue}>
            {latestWeight ? latestWeight.kg.toFixed(1) : 'Not logged'}
            {latestWeight ? <Text style={styles.unit}> kg</Text> : null}
          </Text>
          <Text style={styles.caption}>
            {!latestWeight
              ? 'Add your first weigh-in'
              : targetWeight
                ? `${Math.abs(latestWeight.kg - targetWeight).toFixed(1)} kg to ${targetWeight} kg`
                : `Logged ${inlineDate(latestWeight.dateKey, dateKey)}`}
          </Text>
        </View>
        <Sparkline points={weightPoints} />
        <Ionicons name="chevron-forward" size={18} color={functional.textFaint} />
      </Panel>

      <Panel
        onPress={() => router.push('/sleep')}
        accessibilityLabel={latestSleep ? undefined : 'Log your sleep'}
        style={[styles.wide, styles.sleep]}
      >
        <Image
          source={require('../../../assets/art/sleeping-dragon.png')}
          style={styles.sleepArt}
          accessibilityIgnoresInvertColors
        />
        <LinearGradient
          colors={[functional.elevated, functional.elevated, 'rgba(21,21,28,0)']}
          locations={[0, 0.3, 0.75]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        <View>
          <Text style={styles.label}>Sleep</Text>
          <Text style={styles.wideValue}>
            {latestSleep
              ? `${Math.floor(latestSleep.duration_minutes / 60)}h ${latestSleep.duration_minutes % 60}m`
              : 'Not logged'}
          </Text>
          <Text style={styles.caption}>
            {latestSleep?.logged_on === dateKey
              ? 'Last night'
              : latestSleep
                ? `${friendlyDate(latestSleep.logged_on, dateKey)}. Add last night`
                : 'Add last night'}
          </Text>
        </View>
      </Panel>
    </ScrollView>
  );
}

function TodayCard({ today }: { today: ReturnType<typeof useToday> }) {
  const { day, progress, started, done } = today;
  const restDay = !day;

  return (
    <Panel
      onPress={() => router.push(today.href)}
      accessibilityLabel={`${day?.focus ?? day?.name ?? 'Rest day'}. ${today.actionLabel}`}
      style={styles.today}
    >
      {restDay ? (
        <>
          <Image
            source={require('../../../assets/art/sleeping-dragon.png')}
            style={styles.restArt}
            accessibilityIgnoresInvertColors
          />
          <LinearGradient
            colors={['rgba(21,21,28,0)', functional.elevated]}
            locations={[0.25, 0.8]}
            style={StyleSheet.absoluteFill}
          />
        </>
      ) : (
        <Image
          source={require('../../../assets/art/dragon-mark.png')}
          style={styles.watermark}
          accessibilityIgnoresInvertColors
        />
      )}

      <View style={[styles.todayRow, restDay && styles.restRow]}>
        <View style={styles.flex}>
          <Text style={styles.label}>
            {WEEKDAY_LONG[todayWeekday() - 1]}
            {day ? `, ${day.exercises.length} exercises` : ''}
          </Text>
          <Display size={21} style={styles.focus} numberOfLines={3}>
            {day?.focus ?? day?.name ?? 'Rest day'}
          </Display>
        </View>
        {progress && day ? (
          <ProgressRing
            fraction={progress.plannedSets > 0 ? progress.loggedSets / progress.plannedSets : 0}
            value={`${progress.loggedSets}/${progress.plannedSets}`}
            label="sets"
          />
        ) : null}
      </View>

      {done || restDay ? (
        <View style={[styles.action, styles.actionQuiet]}>
          {done ? <Ionicons name="checkmark-circle" size={20} color={accent.ember} /> : null}
          <Text style={styles.actionQuietText}>{done ? 'Workout finished' : 'Train anyway'}</Text>
        </View>
      ) : (
        <LinearGradient colors={emberGradient} style={styles.action}>
          <Ionicons name="play" size={18} color={accent.onEmber} />
          <Text style={styles.actionText}>{started ? 'Resume workout' : 'Start workout'}</Text>
        </LinearGradient>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl + 12, gap: 10 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  emblem: { width: 50, height: 46, resizeMode: 'contain' },
  greetingWrap: { flex: 1 },
  greeting: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  streakValue: { color: functional.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  today: { gap: spacing.lg },
  watermark: { position: 'absolute', right: -34, bottom: -70, width: 230, height: 274, opacity: 0.1, resizeMode: 'contain' },
  restArt: { position: 'absolute', top: 0, left: 0, right: 0, width: undefined, height: 150, resizeMode: 'cover' },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  restRow: { paddingTop: 96 },
  focus: { marginTop: 4 },
  action: {
    minHeight: 50,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    overflow: 'hidden',
  },
  actionText: { color: accent.onEmber, fontSize: 16, fontWeight: '800' },
  actionQuiet: { backgroundColor: functional.raised, borderWidth: 1, borderColor: functional.border },
  actionQuietText: { color: functional.text, fontSize: 15, fontWeight: '700' },
  label: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  grid: { flexDirection: 'row', gap: 10 },
  // The same basis for all, or the card's own padding makes halves uneven.
  half: { flexGrow: 1, flexShrink: 1, flexBasis: '45%' },
  fill: { flexGrow: 1 },
  bar: { marginTop: spacing.sm },
  addWater: {
    position: 'absolute',
    top: 0,
    right: 0,
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 13,
    justifyContent: 'center',
  },
  addWaterText: { color: accent.emberBright, fontSize: 14, fontWeight: '800' },
  pressed: { opacity: 0.5 },
  wide: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 14 },
  wideValue: { color: functional.text, fontSize: 25, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  unit: { color: functional.textDim, fontSize: 16, fontWeight: '700' },
  caption: { color: functional.textFaint, fontSize: 13, marginTop: 1 },
  sleep: { minHeight: 98 },
  sleepArt: { position: 'absolute', right: -14, bottom: -8, width: 232, height: 106, resizeMode: 'contain' },
});
