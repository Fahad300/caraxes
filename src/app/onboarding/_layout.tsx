import { Stack } from 'expo-router';

import { OnboardingProvider } from '../../lib/onboarding';
import { useSavedDraft, useSetupOpen } from '../../lib/setup';
import { brand } from '../../lib/theme';

// The draft lives here so it survives moving between the steps.
export default function OnboardingLayout() {
  const again = useSetupOpen();
  const saved = useSavedDraft();
  if (again && !saved) return null;

  return (
    <OnboardingProvider saved={again ? saved : null}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: brand.black },
          gestureEnabled: false,
        }}
      />
    </OnboardingProvider>
  );
}
