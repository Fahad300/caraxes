import { Stack } from 'expo-router';

import { functional, headerOptions } from '../../lib/theme';

export default function MealsLayout() {
  return (
    <Stack
      screenOptions={{
        ...headerOptions,
        contentStyle: { backgroundColor: functional.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Meals' }} />
      <Stack.Screen name="foods" options={{ title: 'Saved foods' }} />
    </Stack>
  );
}
