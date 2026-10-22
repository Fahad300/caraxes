import { Stack } from 'expo-router';

import { OnboardingProvider } from '../../lib/onboarding';
import { brand } from '../../lib/theme';

// The draft lives here so it survives moving between the five steps.
export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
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
