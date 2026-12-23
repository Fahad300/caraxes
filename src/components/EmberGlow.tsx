import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { accent } from '../lib/theme';

interface Props {
  id: string; // gradient ids are global on web, so each glow needs its own
  height?: number;
  opacity?: number;
}

// Firelight from above, behind a screen's first card. Purely decorative.
export function EmberGlow({ id, height = 300, opacity = 0.16 }: Props) {
  return (
    <View style={[styles.wrap, { height }]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={accent.ember} stopOpacity={opacity} />
            <Stop offset="1" stopColor={accent.ember} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx="50" cy="0" rx="80" ry="100" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0 },
});
