import { useEffect } from 'react';

import { exerciseMeta } from './exerciseMeta';
import { keepMedia } from './mediaFiles';
import { useActiveRoutine } from './routine';

const SETTLE_MS = 5000;

// Keeps your plan's pictures and clips on the phone, whenever the plan changes
// and each time the app starts. Mounted once.
export function TechniqueKeeper() {
  const routine = useActiveRoutine().data;
  useEffect(() => {
    if (!routine) return;
    const timer = setTimeout(() => {
      const urls = routine.days.flatMap((d) =>
        d.exercises.flatMap((e) => {
          const { images, clip } = exerciseMeta(e.exerciseId, e.name);
          return clip ? [...images, clip] : images;
        })
      );
      keepMedia(urls).catch(() => {
        // No signal or no space; tried again the next time the app opens.
      });
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [routine]);
  return null;
}
