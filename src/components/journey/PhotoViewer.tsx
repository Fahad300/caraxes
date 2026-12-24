import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { functional, spacing } from '../../lib/theme';
import { Photo } from './Photo';

interface Props {
  photos: string[];
  title: string;
  onClose: () => void;
}

// A day's photos, full screen. Swipe for the next one, pinch to look closer.
export function PhotoViewer({ photos, title, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const photoHeight = height - insets.top - insets.bottom - 60;
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
            <Ionicons name="close" size={24} color={functional.text} />
          </Pressable>
        </View>
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={photos.length > 1} indicatorStyle="white">
          {photos.map((name, i) => (
            <ScrollView
              key={name}
              style={{ width, height: photoHeight }}
              maximumZoomScale={4}
              centerContent
              showsVerticalScrollIndicator={false}
              showsHorizontalScrollIndicator={false}
            >
              <View accessible accessibilityRole="image" accessibilityLabel={`Photo ${i + 1} of ${photos.length}, ${title}`}>
                <Photo name={name} contain style={{ width, height: photoHeight }} />
              </View>
            </ScrollView>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background },
  header: { flexDirection: 'row', alignItems: 'center', height: 60, paddingLeft: spacing.lg, paddingRight: spacing.sm },
  title: { flex: 1, color: functional.text, fontSize: 17, fontWeight: '700' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
