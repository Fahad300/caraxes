// The exercise catalog: a static, bundled copy of free-exercise-db
// (public domain / Unlicense - https://github.com/yuhonas/free-exercise-db),
// reshaped to match the exercises table. It never changes at runtime, so it
// is kept out of the persisted store entirely and just merged in at query
// time (see lib/local/client.ts) - that keeps every save small regardless of
// catalog size.
import raw from '../../data/exercise-catalog.json';
import type { Row } from './store';

interface CatalogEntry {
  id: string;
  external_id: string;
  name: string;
  force: string | null;
  level: string | null;
  mechanic: string | null;
  equipment: string | null;
  category: string | null;
  primary_muscles: string[];
  secondary_muscles: string[];
  instructions: string[];
  images: string[];
}

const CATALOG_CREATED_AT = '2024-01-01T00:00:00.000Z';

export const CATALOG_EXERCISES: Row[] = (raw as CatalogEntry[]).map((e) => ({
  ...e,
  user_id: null,
  source: 'catalog',
  created_at: CATALOG_CREATED_AT,
}));
