import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { todayKey, useAddWater, useRemoveWater, useWaterLogs } from '../lib/data';
import { success } from '../lib/haptics';
import { useMotion } from '../lib/motion';
import { useProfile } from '../lib/profile';
import { useToday } from '../lib/useToday';
import { accent, dangerText, functional, radius, spacing } from '../lib/theme';
import { Display } from './Display';
import { PrimaryButton } from './onboarding/PrimaryButton';
import { ProgressBar } from './ProgressBar';

const WATER_ML = [250, 500, 750];

const SHORTCUTS: { label: string; icon: keyof typeof Ionicons.glyphMap; href: Href }[] = [
  { label: 'Meal', icon: 'restaurant-outline', href: '/meals' },
  { label: 'Supplements', icon: 'medkit-outline', href: '/supplements' },
  { label: 'Weight', icon: 'scale-outline', href: '/weight' },
  { label: 'Sleep', icon: 'moon-outline', href: '/sleep' },
];

interface Props {
  open: boolean;
  onClose: () => void;
}

// Everything you log in a day, one thumb-reach away. Drawn inside the tab
// layout rather than as a native modal: iOS drops a screen that is pushed while
// a modal is still closing.
export function QuickLog({ open, onClose }: Props) {
  const [mounted, setMounted] = useState(open);
  const [slide] = useState(() => new Animated.Value(0));
  const { reduced } = useMotion();

  if (open && !mounted) setMounted(true);

  useEffect(() => {
    const animation = Animated.timing(slide, {
      toValue: open ? 1 : 0,
      duration: reduced ? 0 : open ? 240 : 160,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && !open) setMounted(false);
    });
    return () => animation.stop();
  }, [open, reduced, slide]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  if (!mounted) return null;
  return (
    <View style={styles.overlay} accessibilityViewIsModal pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[styles.backdrop, { opacity: slide }]}>
        <Pressable style={styles.fill} accessibilityRole="button" accessibilityLabel="Close quick log" onPress={onClose} />
      </Animated.View>
      <Animated.View
        style={{ transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [520, 0] }) }] }}
      >
        <Sheet onClose={onClose} />
      </Animated.View>
    </View>
  );
}

function Sheet({ onClose }: { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const targetMl = useProfile().data?.water_target_ml ?? 3000;
  const logs = useWaterLogs(todayKey()).data ?? [];
  const add = useAddWater();
  const remove = useRemoveWater();
  const today = useToday();
  const [addedHere, setAddedHere] = useState(false);

  const totalMl = logs.reduce((sum, l) => sum + l.amount_ml, 0);
  const problem = add.error ?? remove.error;

  function go(href: Href) {
    onClose();
    router.push(href);
  }

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
      <View style={styles.titleRow}>
        <Display size={20} accessibilityRole="header">
          Quick log
        </Display>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
          <Ionicons name="close" size={22} color={functional.textDim} />
        </Pressable>
      </View>

      <View style={styles.water}>
        <View style={styles.waterRow}>
          <Text style={styles.waterLabel}>Water</Text>
          {addedHere && logs[0] ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={14}
              disabled={remove.isPending}
              onPress={() => remove.mutate(logs[0].id, { onSuccess: () => setAddedHere(false) })}
            >
              <Text style={styles.undo}>Undo {logs[0].amount_ml} ml</Text>
            </Pressable>
          ) : null}
          <Text style={styles.waterValue} accessibilityLiveRegion="polite">
            {(totalMl / 1000).toFixed(2)} <Text style={styles.waterOf}>of {(targetMl / 1000).toFixed(1)} L</Text>
          </Text>
        </View>
        <ProgressBar fraction={totalMl / targetMl} label="Water today" />
        <View style={styles.row}>
          {WATER_ML.map((ml) => (
            <Pressable
              key={ml}
              accessibilityRole="button"
              accessibilityLabel={`Add ${ml} millilitres of water`}
              disabled={add.isPending}
              onPress={() =>
                add.mutate(ml, {
                  onSuccess: () => {
                    success();
                    setAddedHere(true);
                  },
                })
              }
              style={({ pressed }) => [styles.amount, pressed && styles.pressed]}
            >
              <Text style={styles.amountText}>+{ml}</Text>
              <Text style={styles.amountUnit}>ml</Text>
            </Pressable>
          ))}
        </View>
        {problem ? <Text style={styles.error}>{problem.message}</Text> : null}
      </View>

      <View style={styles.row}>
        {SHORTCUTS.map((s) => (
          <Pressable
            key={s.label}
            accessibilityRole="button"
            accessibilityLabel={`Log ${s.label.toLowerCase()}`}
            onPress={() => go(s.href)}
            style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}
          >
            <Ionicons name={s.icon} size={24} color={accent.emberBright} />
            <Text style={styles.shortcutText} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>
              {s.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <PrimaryButton label={today.actionLabel} onPress={() => go(today.href)} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', zIndex: 10 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.65)' },
  fill: { flex: 1 },
  sheet: {
    backgroundColor: functional.elevated,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: functional.border,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: functional.raised,
  },
  water: { gap: spacing.md },
  waterRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  waterLabel: { flex: 1, color: functional.text, fontSize: 16, fontWeight: '700' },
  waterValue: { color: functional.text, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  waterOf: { color: functional.textDim, fontSize: 14, fontWeight: '600' },
  undo: { color: accent.emberBright, fontSize: 14, fontWeight: '600' },
  row: { flexDirection: 'row', gap: spacing.sm },
  amount: {
    flex: 1,
    minHeight: 60,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: accent.emberWash,
    borderWidth: 1,
    borderColor: accent.emberLine,
  },
  amountText: { color: functional.text, fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'] },
  amountUnit: { color: functional.textDim, fontSize: 12, fontWeight: '600' },
  shortcut: {
    flex: 1,
    minHeight: 76,
    paddingHorizontal: 2,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  shortcutText: { color: functional.text, fontSize: 12, fontWeight: '600' },
  pressed: { opacity: 0.6 },
  error: { color: dangerText, fontSize: 14 },
});
