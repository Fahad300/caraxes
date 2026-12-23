import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { selection, tap } from '../lib/haptics';
import { accent, emberGradient, functional } from '../lib/theme';

type Glyph = keyof typeof Ionicons.glyphMap;

const ICONS: Record<string, [idle: Glyph, active: Glyph]> = {
  index: ['home-outline', 'home'],
  plan: ['calendar-outline', 'calendar'],
  progress: ['trending-up-outline', 'trending-up'],
  me: ['person-outline', 'person'],
};

interface Props extends BottomTabBarProps {
  onQuickLog: () => void;
}

// Four tabs around the quick-log button, which sits where a thumb rests.
export function TabBar({ state, descriptors, navigateToTab, emitter, insets, onQuickLog }: Props) {
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom - 6, 10) }]}>
      {state.routes.filter((route) => route.name in ICONS).map((route, index) => {
        const focused = state.routes[state.index].key === route.key;
        const label = descriptors[route.key].options.title ?? route.name;
        const [idle, active] = ICONS[route.name];
        return (
          <Fragment key={route.key}>
            {index === 2 ? (
              <View style={styles.slot}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Quick log"
                  onPress={() => {
                    tap();
                    onQuickLog();
                  }}
                  style={({ pressed }) => [styles.quick, pressed && styles.pressed]}
                >
                  <LinearGradient colors={emberGradient} style={styles.quickFill}>
                    <Ionicons name="add" size={32} color={accent.onEmber} />
                  </LinearGradient>
                </Pressable>
              </View>
            ) : null}
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (focused || event.defaultPrevented) return;
                selection();
                navigateToTab(route.key);
              }}
              style={styles.slot}
            >
              <Ionicons name={focused ? active : idle} size={24} color={focused ? accent.ember : functional.textDim} />
              <Text maxFontSizeMultiplier={1.2} style={[styles.label, focused && styles.labelFocused]}>
                {label}
              </Text>
            </Pressable>
          </Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    paddingTop: 8,
    paddingHorizontal: 8,
    backgroundColor: functional.background,
    borderTopWidth: 1,
    borderTopColor: functional.border,
  },
  slot: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { color: functional.textDim, fontSize: 11, fontWeight: '600' },
  labelFocused: { color: accent.ember, fontWeight: '700' },
  quick: {
    width: 60,
    height: 60,
    marginTop: -26,
    borderRadius: 30,
    shadowColor: accent.ember,
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
  },
  quickFill: { flex: 1, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.94 }] },
});
