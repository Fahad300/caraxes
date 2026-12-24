import { SPLITS, type SplitDay } from './splits';
import { restSecondsByPhase } from './theme';
import type { Json } from './database.types';

const DEFAULT_SPLIT = { name: SPLITS[0].title, days: SPLITS[0].build() };

// Your chosen split, in the shape the
// seed_default_data() function expects.
export function buildSeedPayload(split: { name: string; days: SplitDay[] } = DEFAULT_SPLIT): Json {
  return {
    routine: {
      name: split.name,
      days: split.days.map((day) => ({
        id: day.key,
        name: day.name.trim(),
        weekday: day.weekday,
        focus: day.focus,
        cardio_finisher: day.cardioFinisher,
        exercises: day.exercises.map((e) => ({
          name: e.name,
          phase: e.phase,
          sets: e.sets,
          rep_low: e.repLow,
          rep_high: e.repHigh,
          rest_seconds: e.restSeconds === undefined ? (restSecondsByPhase[e.phase] ?? null) : e.restSeconds,
          per_side: e.perSide,
        })),
      })),
    },
    // Yours to add: what someone takes is personal.
    supplements: [],
  };
}
