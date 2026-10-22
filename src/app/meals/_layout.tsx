import { Stack } from 'expo-router';

import { brand, functional } from '../../lib/theme';

export default function MealsLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: brand.black },
        headerTintColor: functional.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: functional.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Meals' }} />
      <Stack.Screen name="foods" options={{ title: 'Log a saved food' }} />
    </Stack>
  );
}
