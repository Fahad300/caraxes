import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { setSetupOpen, useSetupOpen } from '../lib/setup';
import { brand, dangerText, functional, spacing } from '../lib/theme';
import { Display } from './Display';
import { FaceHeader } from './onboarding/FaceArt';
import { PrimaryButton } from './onboarding/PrimaryButton';
import { StepProgress } from './onboarding/StepProgress';

// The eye shows between the progress bar and the title.
const EYE_ROOM = 92;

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
// and Back / Next. Errors sit by the button so a long step can't hide them. The first step shows Start over instead of Back.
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
  const { width } = useWindowDimensions();
  const eyeAt = insets.top + spacing.lg + 124;
  const again = useSetupOpen();

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <FaceHeader width={width} height={eyeAt + 190} eyeAt={eyeAt} />
        <View style={styles.topRow}>
          {step > 1 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={12}
              onPress={() => router.back()}
              style={styles.back}
            >
              <Text style={styles.backText}>Back</Text>
            </Pressable>
          ) : (
            // Onboarding is mandatory, so the first step's only way out is
            // back to the welcome screen, or to the app when changing a
            // setup that is already finished.
            <Pressable
              accessibilityRole="button"
              hitSlop={12}
              onPress={() => (again ? setSetupOpen(false) : router.replace('/welcome'))}
              style={styles.back}
            >
              <Text style={styles.backText}>{again ? 'Cancel' : 'Start over'}</Text>
            </Pressable>
          )}
          <Text style={styles.stepText}>
            Step {step} of {total}
          </Text>
        </View>

        <StepProgress total={total} current={step} />

        <View style={styles.header}>
          <Display size={30} accessibilityRole="header">
            {title}
          </Display>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        <View style={styles.form}>{children}</View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <PrimaryButton label={nextLabel} onPress={onNext} loading={nextLoading} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brand.black },
  content: { paddingHorizontal: spacing.xxl, paddingBottom: spacing.xxl, gap: spacing.xl },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { minWidth: 72, minHeight: 44, justifyContent: 'center' },
  backText: { color: functional.text, fontSize: 16 },
  stepText: { color: functional.text, fontSize: 14, fontWeight: '600' },
  header: { gap: spacing.sm, marginTop: EYE_ROOM },
  subtitle: { color: functional.textDim, fontSize: 16, lineHeight: 23 },
  form: { gap: spacing.lg },
  error: { color: dangerText, fontSize: 14, lineHeight: 20 },
  footer: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: functional.border,
    backgroundColor: brand.black,
  },
});
