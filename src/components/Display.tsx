import { StyleSheet, Text, type TextProps } from 'react-native';

import { DISPLAY_FONT, functional } from '../lib/theme';

interface Props extends TextProps {
  size?: number;
}

// Carved-stone titles: screen, day and exercise names.
export function Display({ size = 26, style, ...rest }: Props) {
  return (
    <Text
      maxFontSizeMultiplier={1.3}
      {...rest}
      style={[styles.text, { fontSize: size, lineHeight: Math.round(size * 1.25) }, style]}
    />
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: DISPLAY_FONT, color: functional.text },
});
