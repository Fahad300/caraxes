import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { supabase } from '../lib/supabase';
import { brand, dangerText, functional, spacing } from '../lib/theme';
import { Button } from './Button';

interface Props {
  step: number; // 1-based
  total: number;
  title: string;
  subtitle?: string;
  error?: string | null;
  nextLabel?: string;
  nextLoading?: boolean;
  onNext: () => void;
  children: ReactNode;
}

// Shared frame for the onboarding steps: progress, title, scrollable form,
// error line, and Back / Next. The first step shows Sign out instead of Back.
export function StepLayout({
  step,
  total,
  title,
  subtitle,
  error,
  nextLabel = 'Continue',
  nextLoading,
  onNext,
  children,
}: Props) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <View style={styles.topRow}>
          {step > 1 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={12}
              onPress={() => router.back()}
              style={styles.back}
            >
              <Text style={styles.backText}>‹ Back</Text>
            </Pressable>
          ) : (
            // Onboarding is mandatory, so the first step's only way out is
            // signing out (wrong account, or someone else's phone).
            <Pressable
              accessibilityRole="button"
              hitSlop={12}
              onPress={() => supabase.auth.signOut()}
              style={styles.back}
            >
              <Text style={styles.backText}>Sign out</Text>
            </Pressable>
          )}
          <Text style={styles.stepText}>
            Step {step} of {total}
          </Text>
        </View>

        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 1, max: total, now: step }}
          style={styles.dots}
        >
          {Array.from({ length: total }, (_, i) => (
            <View key={i} style={[styles.dot, i < step && styles.dotActive]} />
          ))}
        </View>

        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        <View style={styles.form}>{children}</View>

        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Button label={nextLabel} onPress={onNext} loading={nextLoading} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brand.black },
  content: { paddingHorizontal: spacing.xxl, paddingBottom: spacing.xxl, gap: spacing.xl },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { minWidth: 72, minHeight: 32, justifyContent: 'center' },
  backText: { color: functional.textDim, fontSize: 16 },
  stepText: { color: functional.textFaint, fontSize: 13, fontWeight: '600' },
  dots: { flexDirection: 'row', gap: spacing.xs },
  dot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: functional.border },
  dotActive: { backgroundColor: brand.redBright },
  header: { gap: spacing.sm },
  title: { color: functional.text, fontSize: 28, fontWeight: '800' },
  subtitle: { color: functional.textDim, fontSize: 15, lineHeight: 21 },
  form: { gap: spacing.lg },
  error: { color: dangerText, fontSize: 14, lineHeight: 20 },
  footer: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: functional.border,
    backgroundColor: brand.black,
  },
});
