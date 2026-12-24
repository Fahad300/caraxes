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
  own: boolean; // you made it, so you can edit it
  estimate: boolean; // a home-cooked dish, which differs from kitchen to kitchen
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

// Lower is better; null is no match. Every word typed must start a word of the
// food, so "chick br" finds chicken breast.
function rank(food: Food, words: string[]): number | null {
  const name = wordsOf(food.name);
  const all = [...name, ...wordsOf(food.search)];
  if (!words.every((w) => all.some((a) => a.startsWith(w)))) return null;
  const inName = words.every((w) => name.some((n) => n.startsWith(w)));
  const first = name[0]?.startsWith(words[0]);
  return (food.own ? 0 : 10) + (first ? 0 : inName ? 1 : 2);
}

export function searchFoods(foods: Food[], query: string, group: FoodGroup | 'all'): Food[] {
  const words = wordsOf(query);
  return foods
    .filter((f) => group === 'all' || f.group === group)
    .map((food) => ({ food, score: words.length ? rank(food, words) : food.own ? 0 : 1 }))
    .filter((m): m is { food: Food; score: number } => m.score !== null)
    // Equal matches keep the list's own order: plain foods before dishes.
    .sort((a, b) => a.score - b.score || (words.length ? 0 : a.food.name.localeCompare(b.food.name)))
    .map((m) => m.food);
}
