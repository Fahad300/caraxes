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
      <Stack.Screen name="meal" options={{ title: 'Meal' }} />
      <Stack.Screen name="foods" options={{ title: 'Add food' }} />
      <Stack.Screen name="food" options={{ title: 'New food' }} />
    </Stack>
  );
}
