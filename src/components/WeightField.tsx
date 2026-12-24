import { useState } from 'react';

import { parseNumber } from '../lib/onboarding';
import { fromKg, toKg, type Unit } from '../lib/units';
import { TextField } from './TextField';

interface Props {
  label: string;
  kg: string; // as forms keep it: a number in kilograms, or what was typed
  unit: Unit;
  onChange: (kg: string) => void;
  placeholderKg?: number;
  placeholder?: string;
}

const shown = (kg: string, unit: Unit) => {
  const n = parseNumber(kg);
  return n === null ? kg : String(fromKg(n, unit));
};
const stored = (text: string, unit: Unit) => {
  const n = parseNumber(text);
  return n === null ? text.trim() : String(toKg(n, unit));
};

// A weight typed in your own unit, handed on in kilograms.
export function WeightField({ label, kg, unit, onChange, placeholderKg, placeholder }: Props) {
  const [text, setText] = useState(() => shown(kg, unit));
  const [seen, setSeen] = useState({ kg, unit });
  // Filled in from outside, or shown in the other unit.
  if (seen.kg !== kg || seen.unit !== unit) {
    setSeen({ kg, unit });
    if (seen.unit !== unit || stored(text, unit) !== kg) setText(shown(kg, unit));
  }
  return (
    <TextField
      label={`${label} (${unit})`}
      value={text}
      onChangeText={(next) => {
        setText(next);
        onChange(stored(next, unit));
      }}
      placeholder={placeholder ?? (placeholderKg === undefined ? undefined : `e.g. ${Math.round(fromKg(placeholderKg, unit))}`)}
      keyboardType="decimal-pad"
      returnKeyType="done"
    />
  );
}
