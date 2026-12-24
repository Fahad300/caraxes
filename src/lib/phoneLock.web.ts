import type { Answer } from './lockRule';

// A browser has no Face ID to ask.
export const LOCK_AVAILABLE = false;
export const askPhone = async (_reason: string): Promise<Answer> => 'no-passcode';
