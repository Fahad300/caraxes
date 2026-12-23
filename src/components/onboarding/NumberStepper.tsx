import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { selection } from '../../lib/haptics';
import { dangerText, functionalDark, radius, spacing } from '../../lib/theme';
import { usePressScale } from './usePressScale';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  decimals?: number;
  onChange: (next: number) => void;
  // Forces a message under the control (e.g. a form-level validation error).
  error?: string;
}

// Long-press repeat: starts after 400 ms, then ticks every 160 ms speeding up
// by 15% each tick until it reaches 50 ms.
const REPEAT_AFTER_MS = 400;
const REPEAT_START_MS = 160;
const REPEAT_MIN_MS = 50;
const REPEAT_ACCELERATION = 0.85;

type StepResult = 'moved' | 'bound' | 'none';

// A large value with - / + buttons. Hold a button to repeat, tap the value to
// type it. Typing is validated and clamped when the field loses focus.
export function NumberStepper({ label, value, min, max, step, unit, decimals = 0, onChange, error }: Props) {
  const round = (n: number) => Number(n.toFixed(decimals));
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const format = (n: number) => n.toFixed(decimals);

  // The repeat timer outlives a render, so it reads the latest value from here
  // instead of from a stale closure.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);

  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [rangeError, setRangeError] = useState<string | null>(null);

  // Moves one step. 'bound' means this step landed on min or max.
  function applyStep(direction: 1 | -1): StepResult {
    const next = round(clamp(latest.current + direction * step));
    if (next === latest.current) return 'none';
    latest.current = next;
    setRangeError(null);
    onChange(next);
    return next === min || next === max ? 'bound' : 'moved';
  }

  // Haptic on the first step and when a bound is reached, never on every tick.
  function stepWithFeedback(direction: 1 | -1, first: boolean): StepResult {
    const result = applyStep(direction);
    if (result === 'bound' || (result === 'moved' && first)) selection();
    return result;
  }

  function commitTyped() {
    setEditing(false);
    const parsed = parseFloat(text.trim().replace(',', '.'));
    if (!Number.isFinite(parsed)) {
      setRangeError(null); // nothing usable typed: keep the current value
      return;
    }
    const clamped = round(clamp(parsed));
    setRangeError(
      parsed < min || parsed > max
        ? `Enter a value between ${format(min)} and ${format(max)}${unit ? ` ${unit}` : ''}.`
        : null
    );
    latest.current = clamped;
    onChange(clamped);
  }

  const valueText = `${format(value)}${unit ? ` ${unit}` : ''}`;
  const message = error ?? rangeError;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>

      <View style={styles.row}>
        <StepButton
          icon="remove-outline"
          label={`Decrease ${label}`}
          disabled={value <= min}
          onStep={(first) => stepWithFeedback(-1, first)}
        />

        {editing ? (
          <View style={styles.valueBox}>
            <TextInput
              autoFocus
              selectTextOnFocus
              value={text}
              onChangeText={setText}
              onBlur={commitTyped}
              onSubmitEditing={commitTyped}
              keyboardType={decimals > 0 ? 'decimal-pad' : 'number-pad'}
              returnKeyType="done"
              accessibilityLabel={unit ? `${label}, ${unit}` : label}
              selectionColor={functionalDark.text}
              style={styles.input}
            />
            {unit ? <Text style={styles.unit}>{unit}</Text> : null}
          </View>
        ) : (
          <Pressable
            accessibilityRole="adjustable"
            accessibilityLabel={label}
            accessibilityValue={{ text: valueText }}
            accessibilityHint="Swipe up or down to adjust, or double tap to type a value."
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(event) => {
              if (event.nativeEvent.actionName === 'increment') stepWithFeedback(1, true);
              if (event.nativeEvent.actionName === 'decrement') stepWithFeedback(-1, true);
            }}
            onPress={() => {
              setText(format(value));
              setEditing(true);
            }}
            style={styles.valueBox}
          >
            <Text style={styles.value}>{format(value)}</Text>
            {unit ? <Text style={styles.unit}>{unit}</Text> : null}
          </Pressable>
        )}

        <StepButton
          icon="add-outline"
          label={`Increase ${label}`}
          disabled={value >= max}
          onStep={(first) => stepWithFeedback(1, first)}
        />
      </View>

      {message ? (
        <Text style={styles.error} accessibilityLiveRegion="polite" accessibilityRole="alert">
          {message}
        </Text>
      ) : null}
    </View>
  );
}

interface StepButtonProps {
  icon: 'remove-outline' | 'add-outline';
  label: string;
  disabled: boolean;
  onStep: (first: boolean) => StepResult;
}

function StepButton({ icon, label, disabled, onStep }: StepButtonProps) {
  const { style, onPressIn, onPressOut } = usePressScale();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const delay = useRef(REPEAT_START_MS);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);

  // Keep ticking until released, or until a bound is reached.
  const tick = () => {
    const result = onStep(false);
    if (result !== 'moved') {
      stop();
      return;
    }
    delay.current = Math.max(REPEAT_MIN_MS, delay.current * REPEAT_ACCELERATION);
    timer.current = setTimeout(tick, delay.current);
  };

  return (
    <Animated.View style={style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        delayLongPress={REPEAT_AFTER_MS}
        onPressIn={onPressIn}
        onPressOut={() => {
          stop();
          onPressOut();
        }}
        onPress={() => onStep(true)}
        onLongPress={() => {
          delay.current = REPEAT_START_MS;
          if (onStep(true) === 'moved') timer.current = setTimeout(tick, delay.current);
        }}
        style={[styles.button, disabled && styles.buttonDisabled]}
      >
        <Ionicons name={icon} size={26} color={functionalDark.text} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { color: functionalDark.textDim, fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  button: {
    width: 52,
    height: 52,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: functionalDark.elevated,
    borderWidth: 1.5,
    borderColor: functionalDark.border,
  },
  buttonDisabled: { opacity: 0.35 },
  valueBox: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  value: {
    color: functionalDark.text,
    fontSize: 40,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  input: {
    minWidth: 96,
    color: functionalDark.text,
    fontSize: 40,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    padding: 0,
  },
  unit: { color: functionalDark.textDim, fontSize: 16, fontWeight: '600' },
  error: { color: dangerText, fontSize: 13, lineHeight: 18 },
});
