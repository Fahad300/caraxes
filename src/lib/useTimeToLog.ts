import { useCallback, useEffect, useRef } from 'react';

import { count } from './measures';

const LONGEST_S = 15 * 60; // longer than this, the phone was put down

// How long logging a meal takes, from opening the screen, and by which way:
// 'repeat', 'saved', 'recent', 'search' or 'typed'. See measures.ts.
export function useTimeToLog() {
  const since = useRef(0);
  useEffect(() => {
    since.current = Date.now();
  }, []);
  return useCallback((how: string) => {
    const seconds = Math.round((Date.now() - since.current) / 1000);
    since.current = Date.now();
    if (seconds <= LONGEST_S) count(`meal:${how}`, seconds);
  }, []);
}
