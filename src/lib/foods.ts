import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import catalog from '../data/food-catalog.json';
import { todayKey } from './data';
import { groupFor, nutrients, type Food, type FoodGroup } from './foodSearch';
import { cleanLog, repeatsFor, slotOfLog, type FoodLog, type MealSlot } from './meals';
import { daysAgo } from './stats';
import { supabase } from './supabase';

// Foods, and logging them to a meal. The built-in list is bundled with the app
// (docs/FOODS.md says where its numbers come from) and never saved with your
// data; only the foods you make yourself are.

export const BUILT_IN: Food[] = (catalog as (Omit<Food, 'own' | 'basic' | 'estimate'> & { basic?: boolean; estimate?: boolean })[]).map((f) => ({
  ...f,
  own: false,
  basic: f.basic ?? false,
  estimate: f.estimate ?? false,
}));

const FOOD_COLUMNS =
  'id, name, serving_g, serving_label, protein_g_per_100g, kcal_per_100g, carbs_g_per_100g, fat_g_per_100g, food_group';

// Foods made before carbs, fat and groups existed don't have those columns.
function toFood(row: {
  id: string;
  name: string;
  serving_g: number | null;
  serving_label: string | null;
  protein_g_per_100g: number;
  kcal_per_100g: number | null;
  carbs_g_per_100g?: number | null;
  fat_g_per_100g?: number | null;
  food_group?: string | null;
}): Food {
  const macros = {
    kcal: row.kcal_per_100g ?? null,
    protein: row.protein_g_per_100g,
    carbs: row.carbs_g_per_100g ?? null,
    fat: row.fat_g_per_100g ?? null,
  };
  return {
    ...macros,
    id: row.id,
    name: row.name,
    search: '',
    group: (row.food_group as FoodGroup | null | undefined) ?? groupFor(macros),
    serving_g: row.serving_g,
    serving_label: row.serving_label,
    own: true,
    basic: false,
    estimate: false,
  };
}

export async function fetchOwnFoods(): Promise<Food[]> {
  const { data, error } = await supabase.from('foods').select(FOOD_COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return data.map(toFood);
}

// Your own foods and the built-in list together.
export function useFoods() {
  const query = useQuery({
    queryKey: ['foods'],
    queryFn: fetchOwnFoods,
  });
  const own = query.data;
  const foods = useMemo(() => (own ? [...own, ...BUILT_IN] : []), [own]);
  return { foods, isPending: query.isPending, error: query.error };
}

export interface FoodInput extends Pick<Food, 'name' | 'group' | 'serving_g' | 'serving_label' | 'kcal' | 'protein' | 'carbs' | 'fat'> {
  id?: string; // a new food has none yet
}

export function useSaveFood() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: FoodInput): Promise<string> => {
      const fields = {
        name: input.name.trim(),
        food_group: input.group,
        serving_g: input.serving_g,
        serving_label: input.serving_label,
        protein_g_per_100g: input.protein,
        kcal_per_100g: input.kcal,
        carbs_g_per_100g: input.carbs,
        fat_g_per_100g: input.fat,
      };
      const { data, error } = await (
        input.id
          ? supabase.from('foods').update(fields).eq('id', input.id)
          : supabase.from('foods').insert({ source: 'custom', ...fields })
      )
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['foods'] }),
  });
}

// What you already logged keeps its numbers.
export function useDeleteFood() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('foods').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['foods'] }),
  });
}

// ------------------------------------------------------------ logging food
export type NewFoodLog = Pick<FoodLog, 'label' | 'quantity_g' | 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g' | 'food_id'>;

export function logOf(food: Food, grams: number): NewFoodLog {
  const n = nutrients(food, grams);
  return {
    label: food.name,
    quantity_g: grams,
    kcal: n.kcal,
    protein_g: n.protein,
    carbs_g: n.carbs,
    fat_g: n.fat,
    food_id: food.id,
  };
}

const copyOf = (l: NewFoodLog): NewFoodLog => ({
  label: l.label,
  quantity_g: l.quantity_g,
  kcal: l.kcal,
  protein_g: l.protein_g,
  carbs_g: l.carbs_g,
  fat_g: l.fat_g,
  food_id: l.food_id,
});

// Adds one or more foods to one of today's meals.
export function useLogFoods() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ slot, foods }: { slot: MealSlot; foods: NewFoodLog[] }) => {
      const { error } = await supabase
        .from('food_logs')
        .insert(foods.map((f) => ({ ...copyOf(f), meal_slot: slot, logged_on: todayKey() })));
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['foodLogs'] }),
  });
}

// Another amount, or another meal.
export async function changeFoodLog({ log, slot, grams }: { log: FoodLog; slot: MealSlot; grams: number | null }) {
  const by = grams !== null && log.quantity_g ? grams / log.quantity_g : 1;
  const scale = (n: number) => Math.round(n * by * 10) / 10;
  const { error } = await supabase
    .from('food_logs')
    .update({
      meal_slot: slot,
      quantity_g: grams ?? log.quantity_g,
      protein_g: scale(log.protein_g),
      carbs_g: log.carbs_g === null ? null : scale(log.carbs_g),
      fat_g: log.fat_g === null ? null : scale(log.fat_g),
      kcal: log.kcal === null ? null : Math.round(log.kcal * by),
    })
    .eq('id', log.id);
  if (error) throw error;
}

export function useChangeFoodLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: changeFoodLog,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['foodLogs'] }),
  });
}

// ---------------------------------------------------- what you ate before
const LOG_COLUMNS = 'id, label, logged_at, meal_slot, quantity_g, protein_g, carbs_g, fat_g, kcal, food_id';

// The last few different foods of each meal, newest first.
export function useRecentFoods(limit = 6): Record<MealSlot, NewFoodLog[]> | undefined {
  return useQuery({
    queryKey: ['foodLogs', 'recent'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('food_logs')
        .select(LOG_COLUMNS)
        .order('logged_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return data.map(cleanLog);
    },
    select: (rows) => {
      const recent: Record<MealSlot, NewFoodLog[]> = { breakfast: [], lunch: [], snacks: [], dinner: [] };
      for (const row of rows) {
        const list = recent[slotOfLog(row)];
        const known = list.some((l) => l.label.toLowerCase() === row.label.toLowerCase());
        if (!known && list.length < limit) list.push(copyOf(row));
      }
      return recent;
    },
  }).data;
}

// Yesterday's version of a meal and your usual one, to log again in one tap.
export function useRepeats(slot: MealSlot) {
  const today = todayKey();
  return useQuery({
    queryKey: ['foodLogs', 'repeats', today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('food_logs')
        .select(`${LOG_COLUMNS}, logged_on`)
        .gte('logged_on', daysAgo(today, 30))
        .order('logged_at', { ascending: true });
      if (error) throw error;
      return data.map((row) => ({ ...cleanLog(row), logged_on: row.logged_on }));
    },
    select: (rows) => repeatsFor(rows, slot, today).map((r) => ({ kind: r.kind, foods: r.foods.map(copyOf) })),
  }).data;
}

// ------------------------------------------- saved meals, logged in one tap
export interface SavedMeal {
  id: string;
  name: string;
  slot: MealSlot;
  foods: NewFoodLog[];
}

export async function fetchSavedMeals(): Promise<SavedMeal[]> {
  const [meals, items] = await Promise.all([
    supabase.from('meal_templates').select('id, name, meal_slot, sort_order'),
    supabase
      .from('meal_template_items')
      .select('template_id, label, quantity_g, kcal, protein_g, carbs_g, fat_g, food_id, sort_order')
      .order('sort_order', { ascending: true }),
  ]);
  const error = meals.error ?? items.error;
  if (error) throw error;
  return (meals.data ?? []).map((m) => ({
    id: m.id,
    name: m.name,
    slot: m.meal_slot as MealSlot,
    foods: (items.data ?? []).filter((i) => i.template_id === m.id).map(copyOf),
  }));
}

export function useSavedMeals() {
  return useQuery({
    queryKey: ['savedMeals'],
    queryFn: fetchSavedMeals,
  });
}

export function useSaveMeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; slot: MealSlot; foods: NewFoodLog[] }) => {
      const { data, error } = await supabase
        .from('meal_templates')
        .insert({ name: input.name, meal_slot: input.slot })
        .select('id')
        .single();
      if (error) throw error;
      const items = await supabase
        .from('meal_template_items')
        .insert(input.foods.map((f, i) => ({ ...copyOf(f), template_id: data.id, sort_order: i })));
      if (items.error) throw items.error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['savedMeals'] }),
  });
}

export function useDeleteSavedMeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('meal_templates').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['savedMeals'] }),
  });
}
