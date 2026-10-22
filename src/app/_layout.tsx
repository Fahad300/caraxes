import { QueryClientProvider } from '@tanstack/react-query';
import { SplashScreen, Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button } from '../components/Button';
import { AuthProvider, useAuth } from '../lib/auth';
import { useProfile } from '../lib/profile';
import { queryClient } from '../lib/queryClient';
import { supabase } from '../lib/supabase';
import { brand, dangerText, functional, spacing } from '../lib/theme';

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
  const { session, isLoading } = useAuth();
  const profile = useProfile();

  const signedIn = !!session;
  const profileLoading = signedIn && profile.isPending;
  const ready = !isLoading && !profileLoading;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  // Until the session (and profile) are known, render nothing under the splash.
  if (!ready) return null;

  // Signed in but the profile couldn't be read (offline, project paused).
  // Without it we can't tell onboarding from home, so say so and let them retry.
  if (signedIn && profile.isError && !profile.data) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Couldn&apos;t load your profile</Text>
        <Text style={styles.error}>{profile.error.message}</Text>
        <View style={styles.actions}>
          <Button label="Try again" onPress={() => profile.refetch()} loading={profile.isFetching} />
          <Button label="Sign out" variant="secondary" onPress={() => supabase.auth.signOut()} />
        </View>
      </View>
    );
  }

  // A missing profile row counts as not onboarded; finishing onboarding
  // creates it.
  const onboarded = !!profile.data?.onboarded_at;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: brand.black } }}>
      <Stack.Protected guard={signedIn && onboarded}>
        <Stack.Screen
          name="index"
          options={{
            headerShown: true,
            title: 'Home',
            headerShadowVisible: false,
            headerStyle: { backgroundColor: brand.black },
            headerTintColor: functional.text,
            headerTitleStyle: { fontWeight: '700' },
            headerRight: () => (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => router.push('/profile')}
                style={{ paddingHorizontal: spacing.lg }}
              >
                <Text style={{ color: functional.textDim, fontSize: 15 }}>Profile</Text>
              </Pressable>
            ),
          }}
        />
        <Stack.Screen
          name="profile"
          options={{
            headerShown: true,
            title: 'Profile',
            headerShadowVisible: false,
            headerStyle: { backgroundColor: brand.black },
            headerTintColor: functional.text,
            headerTitleStyle: { fontWeight: '700' },
          }}
        />
        <Stack.Screen name="meals" />
        <Stack.Screen
          name="workout"
          options={{
            headerShown: true,
            title: 'Workout',
            headerShadowVisible: false,
            headerStyle: { backgroundColor: brand.black },
            headerTintColor: functional.text,
            headerTitleStyle: { fontWeight: '700' },
          }}
        />
        <Stack.Screen
          name="supplements"
          options={{
            headerShown: true,
            title: 'Supplements',
            headerShadowVisible: false,
            headerStyle: { backgroundColor: brand.black },
            headerTintColor: functional.text,
            headerTitleStyle: { fontWeight: '700' },
          }}
        />
        <Stack.Screen
          name="water"
          options={{
            headerShown: true,
            title: 'Water',
            headerShadowVisible: false,
            headerStyle: { backgroundColor: brand.black },
            headerTintColor: functional.text,
            headerTitleStyle: { fontWeight: '700' },
          }}
        />
        <Stack.Screen
          name="weight"
          options={{
            headerShown: true,
            title: 'Weight',
            headerShadowVisible: false,
            headerStyle: { backgroundColor: brand.black },
            headerTintColor: functional.text,
            headerTitleStyle: { fontWeight: '700' },
          }}
        />
        <Stack.Screen
          name="delete-account"
          options={{
            headerShown: true,
            title: 'Delete account',
            headerShadowVisible: false,
            headerStyle: { backgroundColor: brand.black },
            headerTintColor: functional.text,
            headerTitleStyle: { fontWeight: '700' },
          }}
        />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && !onboarded}>
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
      </Stack.Protected>

      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="welcome" />
        <Stack.Screen
          name="sign-in"
          options={{
            headerShown: true,
            title: '',
            headerShadowVisible: false,
            headerStyle: { backgroundColor: brand.black },
            headerTintColor: functional.text,
          }}
        />
      </Stack.Protected>
    </Stack>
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
  title: { color: functional.text, fontSize: 20, fontWeight: '800' },
  error: { color: dangerText, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.md, marginTop: spacing.md },
});
