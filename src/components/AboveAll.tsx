import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';

// Above everything, sheets and full screen workouts included.
export const AboveAll = ({ children }: { children: ReactNode }) =>
  Platform.OS === 'ios' ? (
    <FullWindowOverlay>{children}</FullWindowOverlay>
  ) : (
    <View style={[StyleSheet.absoluteFill, styles.top]}>{children}</View>
  );

const styles = StyleSheet.create({ top: { zIndex: 1000 } });
