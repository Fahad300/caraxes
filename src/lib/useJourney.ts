import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { invalidateWeight } from './data';
import { useHistory } from './history';
import { weightChange, withWeights, type JourneyRow } from './journey';
import { keepPhoto, removePhotos } from './photoFiles';
import { supabase } from './supabase';

const COLUMNS = 'id, day, waist_cm, note, photos, weight_id';

// Every entry, newest first, with that day's weight from the weight log.
export function useJourney() {
  const rows = useQuery({
    queryKey: ['journey'],
    queryFn: async (): Promise<JourneyRow[]> => {
      const { data, error } = await supabase.from('journey_entries').select(COLUMNS);
      if (error) throw error;
      return data;
    },
  });
  const { history, isPending } = useHistory();
  const entries = useMemo(() => withWeights(rows.data ?? [], history.weights), [rows.data, history.weights]);
  return { entries, weights: history.weights, isPending: rows.isPending || isPending };
}

// A photo in the form: one already kept, or one just picked.
export type FormPhoto = { name: string } | { uri: string };

export interface JourneyInput {
  id: string | null;
  day: string;
  kg: number | null;
  waistCm: number | null;
  note: string;
  photos: FormPhoto[];
}

export function useSaveJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: JourneyInput) => {
      const [stored, log] = await Promise.all([
        supabase.from('journey_entries').select(COLUMNS),
        supabase.from('weight_entries').select('id, logged_on, weight_kg'),
      ]);
      if (stored.error) throw stored.error;
      if (log.error) throw log.error;
      const before = stored.data.find((r) => r.id === input.id) ?? null;

      const added: string[] = [];
      try {
        // Photos first: if one can't be copied, nothing else has changed yet.
        const photos: string[] = [];
        for (const photo of input.photos) {
          if ('name' in photo) {
            photos.push(photo.name);
          } else {
            const name = await keepPhoto(photo.uri);
            added.push(name);
            photos.push(name);
          }
        }

        const change = weightChange(before, input, log.data);
        if (change.remove) {
          const { error } = await supabase.from('weight_entries').delete().eq('id', change.remove);
          if (error) throw error;
        }
        let weightId = change.owned === 'new' ? null : change.owned;
        if (change.set) {
          const existing = log.data.find((w) => w.logged_on === change.set?.day);
          if (existing) {
            const { error } = await supabase.from('weight_entries').update({ weight_kg: change.set.kg }).eq('id', existing.id);
            if (error) throw error;
          } else {
            const { data, error } = await supabase
              .from('weight_entries')
              .insert({ logged_on: change.set.day, weight_kg: change.set.kg })
              .select('id')
              .single();
            if (error) throw error;
            weightId = data.id;
          }
        }

        const row = { day: input.day, waist_cm: input.waistCm, note: input.note.trim() || null, photos, weight_id: weightId };
        const { error } = before
          ? await supabase.from('journey_entries').update(row).eq('id', before.id)
          : await supabase.from('journey_entries').insert(row);
        if (error) throw error;

        removePhotos((before?.photos ?? []).filter((name) => !photos.includes(name)));
      } catch (e) {
        removePhotos(added);
        throw e;
      }
    },
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['journey'] }), invalidateWeight(queryClient)]),
  });
}

// The entry and its photos go. Its weight stays in the weight log.
export function useDeleteJourney() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entry: Pick<JourneyRow, 'id' | 'photos'>) => {
      const { error } = await supabase.from('journey_entries').delete().eq('id', entry.id);
      if (error) throw error;
      removePhotos(entry.photos);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['journey'] }),
  });
}
