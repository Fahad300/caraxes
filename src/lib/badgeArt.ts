import type { ImageSourcePropType } from 'react-native';

import type { BadgeGroup } from './badges';

// Whatever is in assets/badges is picked up by name, so artwork can arrive one
// picture at a time without touching code.
const files = require.context('../../assets/badges', false, /\.png$/);

const ART: Record<string, ImageSourcePropType> = {};
for (const path of files.keys()) ART[path.replace(/^\.\/|\.png$/g, '')] = files(path) as ImageSourcePropType;

export const badgeArt = (id: string): ImageSourcePropType | undefined => ART[id];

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
