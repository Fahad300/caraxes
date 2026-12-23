import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { todayKey } from './data';
import { supabase } from './supabase';

// Saved foods: create a food once (protein per 100 g, optional calories and
// serving), then log it by weight and have protein and calories calculated.
// Same conventions as data.ts: user_id is defaulted by the database and
// row-level security enforces ownership.

export interface Food {
  id: string;
  name: string;
  serving_g: number | null;
  serving_label: string | null;
  protein_g_per_100g: number;
  kcal_per_100g: number | null;
  user_id: string | null;
}

const FOOD_COLUMNS = 'id, name, serving_g, serving_label, protein_g_per_100g, kcal_per_100g, user_id';

const round1 = (n: number) => Math.round(n * 10) / 10;

export function foodNutrients(food: Food, grams: number) {
  return {
    proteinG: round1((food.protein_g_per_100g * grams) / 100),
    kcal: food.kcal_per_100g === null ? null : Math.round((food.kcal_per_100g * grams) / 100),
  };
}

// ilike treats % and _ as wildcards; escape them so searches are literal.
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

// With no query: your most recently added foods. With 2+ letters: name search.
export function useFoods(query: string) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: ['foods', trimmed.toLowerCase()],
    queryFn: async (): Promise<Food[]> => {
      let request = supabase.from('foods').select(FOOD_COLUMNS).limit(40);
      if (trimmed.length >= 2) {
        request = request.ilike('name', `%${escapeLike(trimmed)}%`).order('name', { ascending: true });
      } else {
        request = request.order('created_at', { ascending: false });
      }
      const { data, error } = await request;
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateFood() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      name: string;
      proteinPer100g: number;
      kcalPer100g: number | null;
      servingG: number | null;
      servingLabel: string | null;
    }) => {
      const { data, error } = await supabase
        .from('foods')
        .insert({
          source: 'custom',
          name: input.name.trim(),
          protein_g_per_100g: input.proteinPer100g,
          kcal_per_100g: input.kcalPer100g,
          serving_g: input.servingG,
          serving_label: input.servingLabel,
        })
        .select(FOOD_COLUMNS)
        .single();
      if (error) throw error;
      return data as Food;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['foods'] }),
  });
}

export function useLogFood() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { food: Food; grams: number }) => {
      const { proteinG, kcal } = foodNutrients(input.food, input.grams);
      const { error } = await supabase.from('food_logs').insert({
        logged_on: todayKey(),
        label: input.food.name,
        quantity_g: input.grams,
        protein_g: proteinG,
        kcal,
        food_id: input.food.id,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['foodLogs'] }),
  });
}

export interface RecentMeal {
  label: string;
  protein_g: number;
  kcal: number | null;
}

// The last few different things you ate, newest first, for logging again.
export function useRecentMeals(limit = 8) {
  return useQuery({
    queryKey: ['foodLogs', 'recent'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('food_logs')
        .select('label, protein_g, kcal, logged_at')
        .order('logged_at', { ascending: false })
        .limit(80);
      if (error) throw error;
      return data;
    },
    select: (rows): RecentMeal[] => {
      const seen = new Map<string, RecentMeal>();
      for (const r of rows) {
        const key = `${r.label.toLowerCase()}|${r.protein_g}|${r.kcal}`;
        if (!seen.has(key)) seen.set(key, { label: r.label, protein_g: r.protein_g, kcal: r.kcal });
      }
      return [...seen.values()].slice(0, limit);
    },
  });
}
