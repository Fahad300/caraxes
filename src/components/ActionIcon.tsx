import { Ionicons } from '@expo/vector-icons';

import { functional } from '../lib/theme';

const GLYPHS = {
  edit: 'create-outline',
  save: 'checkmark-outline',
  delete: 'trash-outline',
  add: 'add-outline',
  ask: 'sparkles-outline',
} as const;

export type ActionIconName = keyof typeof GLYPHS;

interface Props {
  name: ActionIconName;
  size?: number;
  color?: string;
}

// Small inline actions. Line icons, because detailed artwork turns to mush at
// 16-20pt.
export function ActionIcon({ name, size = 20, color = functional.textFaint }: Props) {
  return <Ionicons name={GLYPHS[name]} size={size} color={color} />;
}
