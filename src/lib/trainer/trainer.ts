// The trainer as the screens see it: your logs in, notes and answers out.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import type { Json } from '../database.types';
import { daysBetween } from '../dates';
import { CATALOG_EXERCISES } from '../local/catalog';
import { uuid } from '../local/store';
import { readDayTotals, readFoods, readKept, readLeanDays, readSupplementLogs, readSupplements, readWeights, readWorkouts } from '../logs';
import { useProfile } from '../profile';
import { useActiveRoutine } from '../routine';
import type { DayScore } from '../score';
import { supabase } from '../supabase';
import { formatTime, minuteOfDay } from '../time';
import { count } from '../measures';
import { asUnit } from '../units';
import { localDateKey } from '../week';
import { applyChange, checkStillThere, loadAppState, must } from './actions';
import { changeNote, checkChanges, isNo, isYes, type ChangeSet } from './commands';
import { daysWithLogs, plainBasis, scoreFor, type TrainerData } from './days';
import { gemini } from './gemini';
import { readKey, saveKey } from './key';
import { chatAsk, readReview, reviewAsk, workoutAsk, type Ask, type Recording, type ReviewText } from './prompt';
import { TrainerError } from './provider';
import { useConsent, useFlameAllowed } from './access';
import { reviewKey } from './reviewTime';
import { MEDICAL_ANSWER, isMedical } from './safety';
import { SUPPLEMENTS, checkSuggestions, type Action, type CatalogName, type Suggestion } from './suggestions';

// Swap this line to change who answers.
export const provider = gemini;

// -------------------------------------------------------------------- data
type Logs = Omit<TrainerData, 'routine' | 'profile'>;

// Every log the score and the trainer read. Under 'history', so any write in
// the app refreshes it (see queryClient.ts).
function useLogs() {
  return useQuery({
    queryKey: ['history', 'trainer'],
    queryFn: async (): Promise<Logs> => {
      const [workouts, foods, totals, weights, supplements, supplementLogs, kept, leanDays] = await Promise.all([
        readWorkouts(),
        readFoods(),
        readDayTotals(),
        readWeights(),
        readSupplements(),
        readSupplementLogs(),
        readKept(),
        readLeanDays(),
      ]);
      const days = Object.keys(totals);
      return {
        sessions: workouts.sessions.map((s) => ({ id: s.id, routineDayId: s.routineDayId, name: s.name, day: s.dateKey })),
        sets: workouts.sets.map((s) => ({
          sessionId: s.sessionId,
          exerciseId: s.exerciseKey,
          name: s.exerciseName,
          weight: s.weight,
          reps: s.reps,
          loggedAt: s.loggedAt,
        })),
        foods,
        water: days.map((day) => ({ day, ml: totals[day].waterMl ?? 0 })).filter((w) => w.ml > 0),
        sleep: days.map((day) => ({ day, minutes: totals[day].sleepMinutes ?? 0 })).filter((w) => w.minutes > 0),
        weights: weights.map((w) => ({ day: w.dateKey, kg: w.kg })),
        supplements,
        supplementLogs,
        kept,
        leanDays,
      };
    },
  });
}

// `fresh` is false while a just-logged set may still be missing.
export function useTrainerData(): { data: TrainerData | undefined; fresh: boolean } {
  const logs = useLogs();
  const routine = useActiveRoutine();
  const profile = useProfile().data;
  const data = useMemo(() => {
    if (!logs.data || !profile || routine.isPending) return undefined;
    return {
      ...logs.data,
      routine: (routine.data?.days ?? []).map((d) => ({
        id: d.id,
        name: d.focus ?? d.name,
        weekday: d.weekday,
        entries: d.exercises.map((e) => ({
          id: e.id,
          exerciseId: e.exerciseId,
          name: e.name,
          sets: e.sets,
          repLow: e.repRangeLow,
          repHigh: e.repRangeHigh,
        })),
      })),
      profile: {
        goal: profile.goal_type,
        targetWeightKg: profile.target_weight_kg,
        targetDate: profile.target_date,
        sessionMinutes: profile.session_minutes,
        kcal: profile.calorie_target,
        proteinLowG: profile.protein_target_low_g,
        proteinHighG: profile.protein_target_high_g,
        waterMl: profile.water_target_ml,
        unit: asUnit(profile.weight_unit),
      },
    };
  }, [logs.data, profile, routine.data, routine.isPending]);
  return { data, fresh: !logs.isFetching && !routine.isFetching };
}

// Fixes what a day is measured against, unless that was already done.
async function keepBasis(data: TrainerData, day: string) {
  if (data.kept[day]) return;
  const { data: found, error } = await supabase.from('day_basis').select('day').eq('day', day).maybeSingle();
  if (error) throw error;
  if (found) return;
  await supabase.from('day_basis').insert({ day, basis: plainBasis(data, day) as unknown as Json });
}

// Closes the days that are over, so changing your plan or targets today can't
// move an old score, badge or level. Mounted once.
export function DayKeeper() {
  const queryClient = useQueryClient();
  const { data } = useTrainerData();
  const today = localDateKey(new Date());
  useEffect(() => {
    if (!data) return;
    const open = daysWithLogs(data).filter((d) => d < today && !data.kept[d]);
    if (!open.length) return;
    // One write for all of them: after an upgrade that can be a year of days.
    Promise.resolve(
      supabase.from('day_basis').upsert(
        open.map((day) => ({ day, basis: plainBasis(data, day) as unknown as Json })),
        { onConflict: 'day' }
      )
    )
      .then(() => queryClient.invalidateQueries({ queryKey: ['history'] }))
      .catch(() => {
        // Tried again the next time the logs change.
      });
  }, [data, today, queryClient]);
  return null;
}

// --------------------------------------------------------------------- key
// Ready to answer: you are old enough, you agreed, and there is a key.
export function useTrainerConnected(): { data: boolean | undefined; isPending: boolean } {
  const allowed = useFlameAllowed();
  const { given } = useConsent();
  const key = useQuery({
    queryKey: ['trainerKey'],
    queryFn: async () => (await readKey()) !== null,
    staleTime: Infinity,
  });
  return { data: key.data === undefined ? undefined : key.data && given && allowed, isPending: key.isPending };
}

// Tries the key with one tiny question before keeping it.
export function useConnectTrainer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (key: string) => {
      await provider.ask(
        key,
        {
          system: 'Answer in the requested shape.',
          turns: [{ role: 'user', text: 'Reply with ok set to true.' }],
          schema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] },
        },
        { light: true }
      );
      await saveKey(key);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['trainerKey'] }),
  });
}

// ------------------------------------------------------------------ asking
const CATALOG: CatalogName[] = CATALOG_EXERCISES.filter(
  (e) => e.category !== 'stretching' && e.category !== 'cardio'
).map((e) => ({ id: e.id as string, name: e.name as string }));

async function ask(request: Ask, data: TrainerData) {
  const key = await readKey();
  if (!key) throw new TrainerError('key');
  let raw: Record<string, unknown> | null;
  try {
    raw = (await provider.ask(key, request)) as Record<string, unknown> | null;
    count('flame:answered');
  } catch (e) {
    count(`flame:${e instanceof TrainerError ? e.kind : 'failed'}`);
    throw e;
  }
  return { raw, suggestions: checkSuggestions(raw?.suggestions, data, CATALOG, uuid) };
}

const clockNow = () => formatTime(minuteOfDay(new Date()));

export interface Review extends ReviewText {
  kind: 'day';
  score: DayScore;
  suggestions: Suggestion[];
}

export interface WorkoutNote {
  kind: 'workout';
  text: string;
  sets: number; // how many were logged when it was written
  suggestions: Suggestion[];
}

function useNote<T>(key: string) {
  return useQuery({
    queryKey: ['trainerNotes', key],
    queryFn: async () => {
      const { data, error } = await supabase.from('trainer_notes').select('content').eq('key', key).maybeSingle();
      if (error) throw error;
      return (data?.content ?? null) as unknown as T | null;
    },
  });
}

async function saveNote(key: string, content: Review | WorkoutNote) {
  const { error } = await supabase
    .from('trainer_notes')
    .upsert({ key, content: content as unknown as Json, created_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
}

export const useReview = (day: string) => useNote<Review>(reviewKey(day));

export function useWriteReview(day: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['trainer', reviewKey(day)],
    mutationFn: async (data: TrainerData) => {
      const today = localDateKey(new Date());
      const { raw, suggestions } = await ask(reviewAsk(data, day, day === today ? clockNow() : null), data);
      const text = readReview(raw);
      if (!text) throw new TrainerError('unclear');
      await keepBasis(data, day);
      await saveNote(reviewKey(day), { kind: 'day', ...text, score: scoreFor(data, day), suggestions });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['trainerNotes'] }),
  });
}

const workoutKey = (sessionId: string) => `workout:${sessionId}`;
export const useWorkoutNote = (sessionId: string) => useNote<WorkoutNote>(workoutKey(sessionId));

export function useWriteWorkoutNote(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['trainer', workoutKey(sessionId)],
    mutationFn: async (data: TrainerData) => {
      const day = data.sessions.find((s) => s.id === sessionId)?.day ?? localDateKey(new Date());
      const { raw, suggestions } = await ask(workoutAsk(data, day), data);
      const text = typeof raw?.note === 'string' ? raw.note.trim() : '';
      if (!text) throw new TrainerError('unclear');
      const sets = data.sets.filter((s) => s.sessionId === sessionId).length;
      await saveNote(workoutKey(sessionId), { kind: 'workout', text, sets, suggestions });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['trainerNotes', workoutKey(sessionId)] }),
  });
}

// -------------------------------------------------------------------- chat
export interface Message {
  id: string;
  role: 'user' | 'trainer';
  text: string;
  suggestions: Suggestion[];
  changes: ChangeSet | null; // what you asked to have done
}

const MESSAGES = ['trainerMessages'];

// Both kinds of card are kept in one list on the message.
type Card = Suggestion | ChangeSet;
const isChangeSet = (card: Card): card is ChangeSet => 'kind' in card;

async function fetchMessages(): Promise<Message[]> {
  const { data, error } = await supabase
    .from('trainer_messages')
    .select('id, role, text, suggestions')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data.map((m) => {
    const cards = (m.suggestions ?? []) as unknown as Card[];
    return {
      id: m.id,
      role: m.role as Message['role'],
      text: m.text,
      suggestions: cards.filter((c): c is Suggestion => !isChangeSet(c)),
      changes: cards.find(isChangeSet) ?? null,
    };
  });
}

export function useMessages() {
  return useQuery({ queryKey: MESSAGES, queryFn: fetchMessages });
}

// Typed, or recorded with the microphone.
export type Question = { text: string } | { audio: Recording };

export interface Answered {
  reply: string;
  changes: ChangeSet | null;
  opens: string | null; // the workout to go to, once you confirmed it
}

// A "yes" to anything but the last message could confirm the wrong thing.
function waitingCard(messages: Message[]) {
  const last = messages.at(-1);
  return last?.changes?.status === 'open' ? { messageId: last.id, set: last.changes } : null;
}

// Your question is saved only with its answer, so a failed one can simply be
// sent again.
export function useSendMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['trainer', 'chat'],
    mutationFn: async ({ question, data }: { question: Question; data: TrainerData }): Promise<Answered> => {
      const askedAt = new Date().toISOString();
      const [before, state] = await Promise.all([fetchMessages(), loadAppState()]);
      const card = waitingCard(before);

      const keep = async (text: string, reply: string, cards: Card[] = []) => {
        const { error } = await supabase.from('trainer_messages').insert([
          { role: 'user', text, created_at: askedAt },
          { role: 'trainer', text: reply, suggestions: cards as unknown as Json },
        ]);
        if (error) throw error;
      };
      // Yes or no to the card on screen. Undefined when it was neither.
      const answerCard = async (text: string): Promise<Answered | undefined> => {
        const accept = isYes(text);
        if (!card || !(accept || isNo(text))) return undefined;
        const opens = await answerChanges(card.messageId, card.set, accept, data);
        const reply = !accept ? 'Okay, I left it as it was.' : opens ? 'Opening your workout.' : 'Saved.';
        await keep(text, reply);
        return { reply, changes: null, opens };
      };

      // Written by the app, and what was typed never leaves the phone.
      const answerMedical = async (text: string, flagged = false): Promise<Answered | undefined> => {
        if (!flagged && !isMedical(text)) return undefined;
        await keep(text, MEDICAL_ANSWER);
        return { reply: MEDICAL_ANSWER, changes: null, opens: null };
      };

      if ('text' in question) {
        const answered = (await answerCard(question.text)) ?? (await answerMedical(question.text));
        if (answered) return answered;
      }

      const turns: Ask['turns'] = before.map((m) => ({
        role: m.role,
        text: m.changes ? `${m.text} ${changeNote(m.changes, state.today, state.unit)}` : m.text,
      }));
      turns.push('text' in question ? { role: 'user', text: question.text } : { role: 'user', text: '', audio: question.audio });
      const { raw, suggestions } = await ask(chatAsk(data, state.today, clockNow(), turns, state), data);

      let text = 'text' in question ? question.text : '';
      if ('audio' in question) {
        text = typeof raw?.heard === 'string' ? raw.heard.trim() : '';
        if (!text) throw new TrainerError('unheard');
        const answered = await answerCard(text);
        if (answered) return answered;
      }
      const medical = await answerMedical(text, raw?.medical === true);
      if (medical) return medical;

      const found = checkChanges(raw?.changes, state, data, CATALOG, uuid);
      const changes = found?.changes.length ? found : null;
      // With nothing left to confirm, the app says why instead of the AI, which
      // thinks there is a card.
      const reply = found && !changes ? found.problems.join(' ') : typeof raw?.reply === 'string' ? raw.reply.trim() : '';
      if (!reply) throw new TrainerError('unclear');
      // A new card takes the place of the ones still waiting.
      if (changes) {
        for (const m of before) {
          if (m.changes?.status === 'open') await setStatus({ message: m.id }, m.changes.id, 'dismissed');
        }
      }
      await keep(text, reply, changes ? [changes, ...suggestions] : suggestions);
      return { reply, changes, opens: null };
    },
    // A "yes" can have written anywhere in the app.
    onSettled: () => queryClient.invalidateQueries(),
  });
}

// Carries out a card, or turns it down. Returns the workout to open, if any.
const answering = new Set<string>();
async function answerChanges(messageId: string, set: ChangeSet, accept: boolean, data: TrainerData): Promise<string | null> {
  if (answering.has(set.id)) throw new Error('This is already being saved.');
  answering.add(set.id);
  try {
    // A spoken yes and a tap can both arrive, and food must not be logged twice.
    const now = (await fetchMessages()).find((m) => m.id === messageId)?.changes;
    if (now?.status !== 'open') throw new Error('You already answered this one.');
    if (accept) {
      const today = localDateKey(new Date());
      await checkStillThere(set.changes);
      // Today keeps being scored against the plan it started with.
      await keepBasis(data, today);
      for (const change of set.changes) {
        if (change.type === 'routine') await apply(change.action, data);
        else await applyChange(change, today);
      }
    }
    await setStatus({ message: messageId }, set.id, accept ? 'accepted' : 'dismissed');
    const start = accept ? set.changes.find((c) => c.type === 'start') : undefined;
    return start?.dayId ?? null;
  } finally {
    answering.delete(set.id);
  }
}

export function useAnswerChanges(messageId: string) {
  const queryClient = useQueryClient();
  const { data } = useTrainerData();
  return useMutation({
    mutationFn: async ({ set, accept }: { set: ChangeSet; accept: boolean }) => {
      if (!data) throw new Error('Still loading. Try again.');
      return answerChanges(messageId, set, accept, data);
    },
    onSettled: () => queryClient.invalidateQueries(),
  });
}

export function useClearMessages() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('trainer_messages').delete();
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MESSAGES }),
  });
}

// ------------------------------------------------------------- suggestions
export type SuggestionHome = { note: string } | { message: string };
export const reviewHome = (day: string): SuggestionHome => ({ note: reviewKey(day) });
export const workoutHome = (sessionId: string): SuggestionHome => ({ note: workoutKey(sessionId) });

const GONE = 'Your routine has changed since, so this no longer fits.';

async function entryExists(id: string) {
  const { data } = await supabase.from('routine_day_exercises').select('id').eq('id', id).maybeSingle();
  if (!data) throw new Error(GONE);
}

// Makes one accepted change, the same way the matching screen would.
async function apply(action: Action, data: TrainerData) {
  switch (action.type) {
    case 'idea':
      return;
    case 'lift':
      return must(
        supabase.from('lift_targets').upsert(
          { exercise_id: action.exerciseId, weight: action.weight, reps: action.reps, created_at: new Date().toISOString() },
          { onConflict: 'exercise_id' }
        )
      );
    case 'edit':
      await entryExists(action.entryId);
      return must(
        supabase
          .from('routine_day_exercises')
          .update({ target_sets: action.to.sets, rep_low: action.to.low, rep_high: action.to.high })
          .eq('id', action.entryId)
      );
    case 'swap':
      await entryExists(action.entryId);
      return must(supabase.from('routine_day_exercises').update({ exercise_id: action.toId }).eq('id', action.entryId));
    case 'remove':
      await entryExists(action.entryId);
      return must(supabase.from('routine_day_exercises').delete().eq('id', action.entryId));
    case 'add': {
      const day = data.routine.find((d) => d.id === action.dayId);
      if (!day) throw new Error(GONE);
      return must(
        supabase.from('routine_day_exercises').insert({
          day_id: action.dayId,
          exercise_id: action.exerciseId,
          sort_order: day.entries.length + 1,
          phase: 'accessory',
          target_sets: action.to.sets,
          rep_low: action.to.low,
          rep_high: action.to.high,
          rest_seconds: 90,
        })
      );
    }
    case 'target': {
      const { proteinLowG, proteinHighG } = data.profile;
      const patch =
        action.target === 'calories'
          ? { calorie_target: action.to }
          : action.target === 'water'
            ? { water_target_ml: action.to }
            : {
                protein_target_low_g: action.to,
                // The range keeps its width.
                protein_target_high_g: action.to + Math.max(0, (proteinHighG ?? action.to) - (proteinLowG ?? action.to)),
              };
      const { data: profile } = await supabase.from('profiles').select('id').maybeSingle();
      return must(supabase.from('profiles').update(patch).eq('id', profile?.id ?? ''));
    }
    case 'supplement':
      return must(
        supabase
          .from('supplements')
          .insert({ name: action.name, dose: action.dose, timing: null, sort_order: data.supplements.length + 1 })
      );
  }
}

async function setStatus(home: SuggestionHome, id: string, status: Suggestion['status']) {
  const mark = (list: Card[]) => list.map((s) => (s.id === id ? { ...s, status } : s)) as unknown as Json;
  if ('note' in home) {
    const { data } = await supabase.from('trainer_notes').select('content').eq('key', home.note).maybeSingle();
    if (!data) return;
    const content = data.content as unknown as Review | WorkoutNote;
    await must(
      supabase
        .from('trainer_notes')
        .update({ content: { ...content, suggestions: mark(content.suggestions) } as unknown as Json })
        .eq('key', home.note)
    );
  } else {
    const { data } = await supabase.from('trainer_messages').select('suggestions').eq('id', home.message).maybeSingle();
    if (!data) return;
    await must(
      supabase
        .from('trainer_messages')
        .update({ suggestions: mark(data.suggestions as unknown as Card[]) })
        .eq('id', home.message)
    );
  }
}

export function useAnswerSuggestion(home: SuggestionHome) {
  const queryClient = useQueryClient();
  const { data } = useTrainerData();
  return useMutation({
    mutationFn: async ({ suggestion, accept }: { suggestion: Suggestion; accept: boolean }) => {
      if (accept) {
        if (!data) throw new Error('Still loading. Try again.');
        // Today keeps being scored against the plan it started with.
        await keepBasis(data, localDateKey(new Date()));
        await apply(suggestion.action, data);
      }
      await setStatus(home, suggestion.id, accept ? 'accepted' : 'dismissed');
    },
    // Even after a failure, since part of it may have been written.
    onSettled: () =>
      Promise.all(
        ['trainerNotes', 'trainerMessages', 'routine', 'weekProgress', 'profile', 'supplements', 'liftTarget'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] })
        )
      ),
  });
}

// The weight and reps you accepted for a lift, until you train it again.
export function useLiftTarget(exerciseId: string | undefined, lastLoggedAt: string | undefined) {
  const { data } = useQuery({
    queryKey: ['liftTarget', exerciseId],
    enabled: !!exerciseId,
    queryFn: async () => {
      const { data: row, error } = await supabase
        .from('lift_targets')
        .select('weight, reps, created_at')
        .eq('exercise_id', exerciseId as string)
        .maybeSingle();
      if (error) throw error;
      return row;
    },
  });
  return data && (!lastLoggedAt || data.created_at > lastLoggedAt) ? { weight: data.weight, reps: data.reps } : null;
}

export const supplementCaution = (s: Suggestion) =>
  s.action.type === 'supplement' && s.action.name in SUPPLEMENTS
    ? 'Check with a doctor first if you have a condition or take medicine.'
    : null;

export const isPast = (day: string) => daysBetween(day, localDateKey(new Date())) > 0;
