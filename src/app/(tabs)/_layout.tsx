import { Tabs } from 'expo-router/js-tabs';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { QuickLog } from '../../components/QuickLog';
import { TabBar } from '../../components/TabBar';
import { functional } from '../../lib/theme';
import { useCoverFlame } from '../../lib/trainer/flame';

export default function TabsLayout() {
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const closeQuickLog = useCallback(() => setQuickLogOpen(false), []);
  useCoverFlame(quickLogOpen);

  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: functional.background } }}
        tabBar={(props) => <TabBar {...props} onQuickLog={() => setQuickLogOpen(true)} />}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="plan" options={{ title: 'Routine' }} />
        <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
        <Tabs.Screen name="me" options={{ title: 'Profile' }} />
        {/* Leads into the Routine tab; it has no button of its own. */}
        <Tabs.Screen name="exercises" options={{ href: null }} />
      </Tabs>
      <QuickLog open={quickLogOpen} onClose={closeQuickLog} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: functional.background } });
