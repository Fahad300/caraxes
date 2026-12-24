import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button } from '../components/Button';
import { FloatingFlame } from '../components/trainer/FloatingFlame';
import { AuthProvider, useAuth } from '../lib/auth';
import { useProfile } from '../lib/profile';
import { queryClient } from '../lib/queryClient';
import { PlanReminders } from '../lib/reminders';
import { useSetupOpen } from '../lib/setup';
import { DayKeeper } from '../lib/trainer/trainer';
import { DISPLAY_FONT, accent, brand, dangerText, functional, headerOptions, spacing } from '../lib/theme';

// Keep the splash up until we know where to send the user: the stored session
// first, then (if signed in) the profile, so nobody flashes the wrong screen.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SafeAreaProvider>
            <StatusBar style="light" />
            <RootNavigator />
          </SafeAreaProvider>
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { isLoading } = useAuth();
  const profile = useProfile();

  const profileLoading = profile.isPending;
  // A font that fails to load falls back to the system one; never block on it.
  const [fontLoaded, fontError] = useFonts({ [DISPLAY_FONT]: require('../../assets/fonts/Cinzel_700Bold.ttf') });
  const ready = !isLoading && !profileLoading && (fontLoaded || !!fontError);
  const onboarded = !!profile.data?.onboarded_at;

  // Setup can be opened again from the profile tab, over the app.
  const setupOpen = useSetupOpen();
  useEffect(() => {
    if (setupOpen) router.push('/onboarding');
  }, [setupOpen]);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  // Until local data is loaded, render nothing under the splash.
  if (!ready) return null;

  // The profile couldn't be read even though the data is loaded locally —
  // something is wrong with on-device storage. Let them retry.
  if (profile.isError && !profile.data) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Couldn&apos;t load your profile</Text>
        <Text style={styles.error}>{profile.error.message}</Text>
        <View style={styles.actions}>
          <Button label="Try again" onPress={() => profile.refetch()} loading={profile.isFetching} />
        </View>
      </View>
    );
  }

  // A missing profile row counts as not onboarded; finishing onboarding
  // creates it (see `onboarded` above).
  return (
    <>
      <Stack screenOptions={{ ...headerOptions, contentStyle: { backgroundColor: brand.black } }}>
        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Home' }} />
          <Stack.Screen name="workout-session" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen
            name="workout"
            options={{
              title: 'Training week',
              headerRight: () => (
                <Pressable accessibilityRole="button" onPress={() => router.push('/routine')} style={styles.headerAction}>
                  <Text style={styles.headerActionText}>Edit</Text>
                </Pressable>
              ),
            }}
          />
          <Stack.Screen name="exercise" options={{ title: '' }} />
          <Stack.Screen name="day" options={{ title: 'Your day' }} />
          <Stack.Screen name="trainer/index" options={{ title: 'The Flame' }} />
          <Stack.Screen name="trainer/chat" options={{ title: 'Ask The Flame' }} />
          <Stack.Screen name="trainer/setup" options={{ title: 'The Flame' }} />
          <Stack.Screen name="badges" options={{ title: 'Badges' }} />
          <Stack.Screen name="routine" options={{ title: 'Routine' }} />
          <Stack.Screen name="meals" options={{ headerShown: false }} />
          <Stack.Screen name="water" options={{ title: 'Water' }} />
          <Stack.Screen name="supplements" options={{ title: 'Supplements' }} />
          <Stack.Screen name="bedtime" options={{ title: 'Before bed' }} />
          <Stack.Screen name="weight" options={{ title: 'Body weight' }} />
          <Stack.Screen name="journey/index" options={{ title: 'Your journey' }} />
          <Stack.Screen name="journey/entry" options={{ title: 'Journey entry' }} />
          <Stack.Screen name="sleep" options={{ title: 'Sleep' }} />
          <Stack.Screen name="profile" options={{ title: 'Details and targets' }} />
          <Stack.Screen name="delete-account" options={{ title: 'Erase data' }} />
        </Stack.Protected>

        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
        </Stack.Protected>

        <Stack.Protected guard={!onboarded || setupOpen}>
          <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        </Stack.Protected>
      </Stack>
      {/* After the Stack, so a tapped reminder has somewhere to go. */}
      <PlanReminders active={onboarded} />
      {onboarded ? <DayKeeper /> : null}
      {onboarded ? <FloatingFlame /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.black },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.black,
    padding: spacing.xxl,
    gap: spacing.md,
  },
  headerAction: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  headerActionText: { color: accent.emberBright, fontSize: 16, fontWeight: '700' },
  title: { color: functional.text, fontSize: 20, fontWeight: '800' },
  error: { color: dangerText, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.md, marginTop: spacing.md },
});
