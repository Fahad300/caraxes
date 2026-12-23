import { PROGRAM, type ExercisePhase, type ProgramExercise } from './program';

// The training weeks you can start from. Choosing one copies it into your
// setup, where every day and exercise can be changed before it is saved.

export interface SplitExercise {
  key: string;
  name: string; // matched to the exercise library by name when saved
  phase: ExercisePhase;
  sets: number;
  repLow: number;
  repHigh: number;
  perSide: boolean;
  restSeconds?: number | null; // only kept from a routine you already have
}

export interface SplitDay {
  key: string;
  name: string;
  weekday: number | null; // 1 = Monday ... 7 = Sunday, null = no fixed day
  focus: string | null;
  cardioFinisher: string | null;
  exercises: SplitExercise[];
}

// 'current' is the routine you already have, when going through setup again.
export type SplitId = 'current' | 'upper-lower-5' | 'upper-lower-4' | 'ppl-3' | 'ppl-6' | 'full-body-3' | 'body-part-5' | 'custom';

export interface SplitTemplate {
  id: Exclude<SplitId, 'current'>;
  title: string;
  description: string;
  build: () => SplitDay[];
}

const byWeekday = (a: SplitDay, b: SplitDay) => (a.weekday ?? 99) - (b.weekday ?? 99);

let lastKey = 0;
export const newKey = () => `${Date.now().toString(36)}-${(lastKey += 1)}`;

const fromProgram = (e: ProgramExercise): SplitExercise => ({
  key: newKey(),
  name: e.name,
  phase: e.phase,
  sets: e.sets,
  repLow: e.repRangeLow,
  repHigh: e.repRangeHigh,
  perSide: e.perSide ?? false,
});

const exercise = (phase: ExercisePhase, sets: number, repLow: number, repHigh: number) => (name: string) =>
  ({ name, phase, sets, repLow, repHigh, perSide: false }) as const;

const heavy = exercise('compound', 4, 6, 10);
const medium = exercise('accessory', 3, 8, 12);
const light = exercise('isolation', 3, 12, 15);

type Plan = Omit<SplitExercise, 'key'>[];

const PUSH: Plan = [
  heavy('Bench press'),
  medium('Incline DB press'),
  medium('Standing shoulder press (straight bar)'),
  light('Machine/DB lateral raise'),
  light('Rope pushdown'),
];
const PULL: Plan = [
  heavy('Lat pulldown'),
  medium('Seated row'),
  light('Face pull'),
  light('DB reverse fly'),
  medium('EZ bar curl'),
];
const LEGS: Plan = [
  heavy('Leg press'),
  medium('Machine/Smith RDL or hip thrust'),
  light('Leg extension (isolation)'),
  medium('Seated leg curl'),
  light('Calf raise'),
];
const UPPER_A: Plan = [
  heavy('Bench press'),
  heavy('Seated row'),
  medium('Standing shoulder press (straight bar)'),
  medium('Lat pulldown'),
  light('EZ bar curl'),
  light('Rope pushdown'),
];
const UPPER_B: Plan = [
  heavy('Lat pulldown'),
  heavy('Incline DB press'),
  light('Machine/DB lateral raise'),
  light('Face pull'),
  light('DB incline curl'),
  light('Cable overhead tricep extension'),
];
const LOWER_A: Plan = [
  heavy('Leg press'),
  medium('Hack/Smith squat'),
  light('Leg extension (isolation)'),
  light('Calf raise'),
  light('Cable/machine crunch'),
];
const LOWER_B: Plan = [
  heavy('Machine/Smith RDL or hip thrust'),
  medium('Seated leg curl'),
  medium('DB sumo squat'),
  light('Calf raise'),
  light('Hanging leg raise'),
];
const FULL_A: Plan = [
  heavy('Hack/Smith squat'),
  heavy('Bench press'),
  medium('Seated row'),
  light('Machine/DB lateral raise'),
  light('Cable/machine crunch'),
];
const FULL_B: Plan = [
  heavy('Machine/Smith RDL or hip thrust'),
  heavy('Lat pulldown'),
  medium('Standing shoulder press (straight bar)'),
  light('EZ bar curl'),
  light('Rope pushdown'),
];
const FULL_C: Plan = [
  heavy('Leg press'),
  medium('Incline DB press'),
  medium('Lat pulldown'),
  medium('Seated leg curl'),
  light('Hanging leg raise'),
];
const CHEST: Plan = [heavy('Bench press'), medium('Incline DB press'), light('Pec fly (isolation)'), light('Cable/machine crunch')];
const BACK: Plan = [heavy('Lat pulldown'), heavy('Seated row'), light('Face pull'), light('Hanging leg raise')];
const SHOULDERS: Plan = [
  heavy('Standing shoulder press (straight bar)'),
  light('Machine/DB lateral raise'),
  light('DB reverse fly'),
  light('Face pull'),
];
const ARMS: Plan = [
  medium('EZ bar curl'),
  medium('Cable overhead tricep extension'),
  medium('DB incline curl'),
  light('Rope pushdown'),
];

const day = (weekday: number, name: string, plan: Plan = []): SplitDay => ({
  key: newKey(),
  name,
  weekday,
  focus: null,
  cardioFinisher: null,
  exercises: plan.map((e) => ({ ...e, key: newKey() })),
});

const WEEKDAY_BY_KEY = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5 } as const;

export const SPLITS: SplitTemplate[] = [
  {
    id: 'upper-lower-5',
    title: 'Upper / Lower plus full body',
    description: '5 days. Most muscles twice a week',
    build: () =>
      PROGRAM.map((d) => ({
        key: newKey(),
        name: d.label,
        weekday: WEEKDAY_BY_KEY[d.key],
        focus: d.focus,
        cardioFinisher: d.cardioFinisher,
        exercises: d.exercises.map(fromProgram),
      })),
  },
  {
    id: 'upper-lower-4',
    title: 'Upper / Lower',
    description: '4 days. Two upper, two lower',
    build: () => [day(1, 'Upper A', UPPER_A), day(2, 'Lower A', LOWER_A), day(4, 'Upper B', UPPER_B), day(5, 'Lower B', LOWER_B)],
  },
  {
    id: 'ppl-3',
    title: 'Push, pull, legs',
    description: '3 days. Each muscle once a week',
    build: () => [day(1, 'Push', PUSH), day(3, 'Pull', PULL), day(5, 'Legs', LEGS)],
  },
  {
    id: 'ppl-6',
    title: 'Push, pull, legs twice',
    description: '6 days. Each muscle twice a week',
    build: () => [
      day(1, 'Push A', PUSH),
      day(2, 'Pull A', PULL),
      day(3, 'Legs A', LEGS),
      day(4, 'Push B', PUSH),
      day(5, 'Pull B', PULL),
      day(6, 'Legs B', LEGS),
    ],
  },
  {
    id: 'full-body-3',
    title: 'Full body',
    description: '3 days. Everything, every session',
    build: () => [day(1, 'Full body A', FULL_A), day(3, 'Full body B', FULL_B), day(5, 'Full body C', FULL_C)],
  },
  {
    id: 'body-part-5',
    title: 'One muscle a day',
    description: '5 days. One main muscle each day',
    build: () => [day(1, 'Chest', CHEST), day(2, 'Back', BACK), day(3, 'Shoulders', SHOULDERS), day(4, 'Legs', LEGS), day(5, 'Arms', ARMS)],
  },
  {
    id: 'custom',
    title: 'Build my own',
    description: 'Empty days for you to fill',
    build: () => [day(1, 'Day 1'), day(3, 'Day 2'), day(5, 'Day 3')],
  },
];

export const splitTitle = (id: SplitId | null) =>
  id === 'custom' ? 'My split' : (SPLITS.find((s) => s.id === id)?.title ?? 'My split');

// Moves a day to a weekday. If another day is already there, the two trade
// places, so a weekday never holds two workouts.
export function moveDay(days: SplitDay[], key: string, weekday: number): SplitDay[] {
  const from = days.find((d) => d.key === key)?.weekday;
  if (from === undefined || from === weekday) return days;
  return days
    .map((d) => (d.key === key ? { ...d, weekday } : d.weekday === weekday ? { ...d, weekday: from } : d))
    .sort(byWeekday);
}

// Adds an empty workout on the first free weekday; a full week stays as it is.
export function addDay(days: SplitDay[]): SplitDay[] {
  const free = [1, 2, 3, 4, 5, 6, 7].find((w) => days.every((d) => d.weekday !== w));
  if (free === undefined) return days;
  return [...days, day(free, `Day ${days.length + 1}`)].sort(byWeekday);
}
