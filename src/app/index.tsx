import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ProgressBar } from '../components/ProgressBar';
import { StatCard } from '../components/StatCard';
import { useAuth } from '../lib/auth';
import {
  todayKey,
  useFoodLogs,
  useSupplementLogs,
  useSupplements,
  useWaterLogs,
} from '../lib/data';
import { useLatestWeight, useProfile } from '../lib/profile';
import { useActiveRoutine } from '../lib/routine';
import { functional, spacing } from '../lib/theme';
import { useWeekProgress } from '../lib/useWeekProgress';
import { todayWeekday } from '../lib/week';

const sum = (values: (number | null | undefined)[]) => values.reduce<number>((a, v) => a + (v ?? 0), 0);

// Home dashboard. Targets come from your profile; the amounts logged today
// come from the logs. Cards become tappable as the screens they open are
// rebuilt, one step at a time.
export default function Home() {
  const { isDemo } = useAuth();
  const dateKey = todayKey();
  const profile = useProfile().data;
  const routine = useActiveRoutine().data;
  const week = useWeekProgress();
  const meals = useFoodLogs(dateKey).data ?? [];
  const water = useWaterLogs(dateKey).data ?? [];
  const supplementCount = useSupplements().data?.length ?? 0;
  const supplementsTaken = useSupplementLogs(dateKey).data?.size ?? 0;
  const latestWeight = useLatestWeight().data;

  const todayDay = routine?.days.find((d) => d.weekday === todayWeekday());
  const todayProgress = week.days.find((d) => d.key === todayDay?.id);

  const proteinG = Math.round(sum(meals.map((m) => m.protein_g)));
  const kcal = Math.round(sum(meals.map((m) => m.kcal)));
  const waterL = sum(water.map((w) => w.amount_ml)) / 1000;

  const proteinLow = profile?.protein_target_low_g;
  const proteinHigh = profile?.protein_target_high_g;
  const targetWeight = profile?.target_weight_kg;
  const toGo =
    latestWeight && targetWeight ? Math.abs(latestWeight.weight_kg - targetWeight) : null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {isDemo ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            Test mode: nothing here is saved. Signing out or restarting the app wipes it.
          </Text>
        </View>
      ) : null}

      <StatCard
        title={todayDay ? `Today - ${todayDay.name}` : 'Today'}
        value={
          todayProgress
            ? `${todayProgress.loggedSets}/${todayProgress.plannedSets} sets`
            : todayDay
              ? 'Scheduled'
              : 'Rest day'
        }
        caption={todayDay?.focus ?? 'No program scheduled'}
        onPress={() => router.push('/workout')}
      />

      <StatCard
        title="This week"
        value={`${week.loggedSets}/${week.plannedSets} sets`}
        onPress={() => router.push('/workout')}
      >
        <View style={styles.bar}>
          <ProgressBar fraction={week.fraction} />
        </View>
      </StatCard>

      <View style={styles.grid}>
        <StatCard
          style={styles.half}
          title="Calories"
          value={`${kcal.toLocaleString()}`}
          caption={profile?.calorie_target ? `Target ${profile.calorie_target.toLocaleString()} kcal` : undefined}
          onPress={() => router.push('/meals')}
        />
        <StatCard
          style={styles.half}
          title="Protein"
          value={`${proteinG} g`}
          caption={proteinLow && proteinHigh ? `Target ${proteinLow}-${proteinHigh} g` : undefined}
          onPress={() => router.push('/meals')}
        />
      </View>

      <View style={styles.grid}>
        <StatCard
          style={styles.half}
          title="Water"
          value={`${waterL.toFixed(1)} L`}
          caption={profile ? `Target ${(profile.water_target_ml / 1000).toFixed(1)} L` : undefined}
          onPress={() => router.push('/water')}
        />
        <StatCard
          style={styles.half}
          title="Supplements"
          value={`${supplementsTaken}/${supplementCount}`}
          caption="taken today"
          onPress={() => router.push('/supplements')}
        />
      </View>

      <StatCard
        title="Body weight"
        value={latestWeight ? `${latestWeight.weight_kg.toFixed(1)} kg` : '-'}
        caption={
          latestWeight
            ? toGo !== null
              ? `Target ${targetWeight} kg - ${toGo.toFixed(1)} kg to go`
              : `Logged ${latestWeight.logged_on}`
            : 'No entries yet'
        }
        onPress={() => router.push('/weight')}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: functional.background },
  content: { padding: spacing.md, gap: spacing.md },
  bar: { marginTop: spacing.sm },
  banner: {
    padding: spacing.md,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#D97706',
    backgroundColor: functional.elevated,
  },
  bannerText: { color: functional.text, fontSize: 13, lineHeight: 18 },
  grid: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
});
