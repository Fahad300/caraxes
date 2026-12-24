import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import * as ScreenCapture from 'expo-screen-capture';
import { SplashScreen, Stack, router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppLock } from '../components/AppLock';
import { BadgeParty } from '../components/BadgeParty';
import { Button } from '../components/Button';
import { DataProblem } from '../components/DataProblem';
import { RecoveryNotice } from '../components/RecoveryNotice';
import { SaveNotice } from '../components/SaveNotice';
import { FloatingFlame } from '../components/trainer/FloatingFlame';
import { AuthProvider, useAuth } from '../lib/auth';
import { recordError, watchErrors } from '../lib/errorLog';
import { count } from '../lib/measures';
import { useProfile } from '../lib/profile';
import { queryClient } from '../lib/queryClient';
import { PlanReminders } from '../lib/reminders';
import { useSetupOpen } from '../lib/setup';
import { TechniqueKeeper } from '../lib/TechniqueKeeper';
import { DayKeeper } from '../lib/trainer/trainer';
import { BadgeKeeper } from '../lib/useBadges';
import { DISPLAY_FONT, accent, brand, dangerText, functional, headerOptions, spacing } from '../lib/theme';

// Keep the splash up until we know where to send the user: the stored session
// first, then (if signed in) the profile, so nobody flashes the wrong screen.
SplashScreen.preventAutoHideAsync();
watchErrors();
// Your photos and numbers are blurred among the open apps on an iPhone.
if (Platform.OS === 'ios') ScreenCapture.enableAppSwitcherProtectionAsync(1).catch(() => {});

// When a screen can't be drawn. What you logged is safe: it is written as you go.
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  useEffect(() => {
    SplashScreen.hide();
    recordError('screen', error);
  }, [error]);
  return (
    <View style={styles.center}>
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.note}>Everything you logged is still saved.</Text>
      <View style={styles.actions}>
        <Button label="Try again" onPress={() => void retry()} />
      </View>
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SafeAreaProvider>
            <StatusBar style="light" />
            <RootNavigator />
            <AppLock />
          </SafeAreaProvider>
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { isLoading, problem, retry } = useAuth();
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

  // Which screens are used, not what is on them (see measures.ts).
  const path = usePathname();
  useEffect(() => {
    if (onboarded) count(`open:${path}`);
  }, [path, onboarded]);

  useEffect(() => {
    if (ready || problem) SplashScreen.hide();
  }, [ready, problem]);

  // The data didn't open: say so and offer the way out, never an empty app.
  if (problem) return <DataProblem problem={problem} onSettled={retry} />;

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
          <Stack.Screen name="health" options={{ title: 'Apple Health' }} />
          <Stack.Screen name="profile" options={{ title: 'Details and targets' }} />
          <Stack.Screen name="your-data" options={{ title: 'Your data' }} />
          <Stack.Screen name="privacy" options={{ title: 'Privacy and lock' }} />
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
      {onboarded ? <BadgeKeeper /> : null}
      {onboarded ? <TechniqueKeeper /> : null}
      {onboarded ? <FloatingFlame /> : null}
      {onboarded ? <BadgeParty /> : null}
      <SaveNotice floating />
      <RecoveryNotice />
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
  note: { color: functional.textDim, fontSize: 16, textAlign: 'center' },
  error: { color: dangerText, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.md, marginTop: spacing.md },
});
