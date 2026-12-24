import type { ImageSourcePropType } from 'react-native';

import type { BadgeGroup } from './badges';

// Whatever is in assets/badges is picked up by name, so artwork can arrive one
// picture at a time without touching code. The same pictures at 252 pixels are
// in small/: the grid shows dozens at once, and full size there costs memory.
type Files = ReturnType<typeof require.context>;
const byName = (files: Files): Record<string, ImageSourcePropType> =>
  Object.fromEntries(files.keys().map((path) => [path.replace(/^\.\/|\.png$/g, ''), files(path) as ImageSourcePropType]));
const LARGE = byName(require.context('../../assets/badges', false, /\.png$/));
const SMALL = byName(require.context('../../assets/badges/small', false, /\.png$/));

const SMALL_UP_TO = 84; // points, at three pixels each

export const badgeArt = (id: string, size: number): ImageSourcePropType | undefined =>
  (size <= SMALL_UP_TO ? SMALL[id] : undefined) ?? LARGE[id];

// Stands in until a badge has its picture.
export const GROUP_ICON = {
  Training: 'barbell',
  Strength: 'trophy',
  Protein: 'restaurant',
  Water: 'water',
  Streaks: 'flame',
  Sleep: 'moon',
  'Body weight': 'scale',
  Supplements: 'medkit',
  'Perfect days': 'sunny',
  Ranks: 'shield',
} as const satisfies Record<BadgeGroup, string>;
