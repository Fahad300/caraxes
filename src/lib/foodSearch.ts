// The food list you search: what a food holds, which group it is in and how
// well it matches. Pure functions, tested in scripts/meals.test.mjs.

export const FOOD_GROUPS = ['carbs', 'fat', 'protein'] as const;
export type FoodGroup = (typeof FOOD_GROUPS)[number];

export const GROUP_LABEL: Record<FoodGroup, string> = { carbs: 'Carbs', fat: 'Fat', protein: 'Protein' };

export interface Food {
  id: string;
  name: string;
  search: string; // other names it is known by
  group: FoodGroup | null;
  serving_label: string | null;
  serving_g: number | null;
  // Per 100 g.
  kcal: number | null;
  protein: number;
  carbs: number | null;
  fat: number | null;
  basic: boolean; // eaten most days, so shown first
  own: boolean; // you made it, so you can edit it
  estimate: boolean; // an average: home cooking and cafes differ
}

type Macros = Pick<Food, 'kcal' | 'protein' | 'carbs' | 'fat'>;

const round1 = (n: number) => Math.round(n * 10) / 10;

export function nutrients(food: Macros, grams: number): Macros {
  const part = (per100: number) => (per100 * grams) / 100;
  return {
    kcal: food.kcal === null ? null : Math.round(part(food.kcal)),
    protein: round1(part(food.protein)),
    carbs: food.carbs === null ? null : round1(part(food.carbs)),
    fat: food.fat === null ? null : round1(part(food.fat)),
  };
}

// Calories from the three groups, when all of them are known.
export const kcalFrom = ({ protein, carbs, fat }: { protein: number | null; carbs: number | null; fat: number | null }) =>
  protein === null || carbs === null || fat === null ? null : Math.round(4 * protein + 4 * carbs + 9 * fat);

// Where most of the calories come from. Protein needs only a third: chicken
// curry is a protein food although its oil holds more calories.
export function groupFor({ kcal, protein, carbs, fat }: Macros): FoodGroup | null {
  const energy = kcalFrom({ protein, carbs, fat }) ?? kcal;
  if (!energy) return null;
  if ((4 * protein) / energy >= 0.33) return 'protein';
  if (carbs === null || fat === null) return null;
  return 9 * fat > 4 * carbs ? 'fat' : 'carbs';
}

const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const wordsOf = (text: string) => plain(text).split(/[^a-z0-9]+/).filter(Boolean);

// Typing slips between two words: letters wrong, missing, extra or swapped.
function slips(a: string, b: string): number {
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last;
    last = row;
  }
  return last[b.length];
}

const slipsAllowed = (word: string) => (word.length < 4 ? 0 : word.length < 7 ? 1 : 2);

type Matches = (typed: string, word: string) => boolean;

const startsWith: Matches = (typed, word) => word.startsWith(typed);

// "chiken" and "cappachino". The first letter has to be right, or short words
// match far too much. The word may still be half typed.
const nearly: Matches = (typed, word) => {
  const allowed = slipsAllowed(typed);
  if (!allowed || typed[0] !== word[0]) return startsWith(typed, word);
  for (let cut = typed.length - allowed; cut <= typed.length + allowed; cut += 1) {
    if (slips(typed, word.slice(0, cut)) <= allowed) return true;
  }
  return false;
};

// Lower is better; null is no match. Every word typed must start a word of the
// food, so "chick br" finds chicken breast.
function rank(food: Food, words: string[], matches: Matches): number | null {
  const name = wordsOf(food.name);
  const all = [...name, ...wordsOf(food.search)];
  if (!words.every((w) => all.some((a) => matches(w, a)))) return null;
  const inName = words.every((w) => name.some((n) => matches(w, n)));
  const first = name[0] !== undefined && matches(words[0], name[0]);
  return (food.own ? 0 : 100) + (food.basic ? 0 : 10) + (first ? 0 : inName ? 1 : 2);
}

// Your own foods, then everyday ones, then the rest. Equal matches keep the
// list's own order, which starts with what is eaten most.
export function searchFoods(foods: Food[], query: string, group: FoodGroup | 'all'): Food[] {
  const words = wordsOf(query);
  const inGroup = foods.filter((f) => group === 'all' || f.group === group);
  if (!words.length) {
    const rest = inGroup.filter((f) => !f.own && !f.basic).sort((a, b) => a.name.localeCompare(b.name));
    return [...inGroup.filter((f) => f.own), ...inGroup.filter((f) => !f.own && f.basic), ...rest];
  }
  const find = (matches: Matches) =>
    inGroup
      .map((food) => ({ food, score: rank(food, words, matches) }))
      .filter((m): m is { food: Food; score: number } => m.score !== null)
      .sort((a, b) => a.score - b.score)
      .map((m) => m.food);
  const exact = find(startsWith);
  // Something you named with the same slip doesn't hide the rest.
  if (exact.some((f) => !f.own)) return exact;
  return [...exact, ...find(nearly).filter((f) => !exact.includes(f))];
}
