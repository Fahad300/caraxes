import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, View } from 'react-native';

import { GROUP_ICON, badgeArt } from '../lib/badgeArt';
import { isEarned, type Badge } from '../lib/badges';
import { accent, functional } from '../lib/theme';

// "12 of 30", "72.5 of 200 kg", "40 of 100%".
export function badgeCount({ have, need, unit }: Badge): string {
  const suffix = unit ? (unit === '%' ? '%' : ` ${unit}`) : '';
  return `${Math.min(have, need).toLocaleString()} of ${need.toLocaleString()}${suffix}`;
}

// The badge itself: dimmed until earned, and an icon if it has no picture.
export function BadgeArt({ badge, size }: { badge: Badge; size: number }) {
  const got = isEarned(badge);
  const art = badgeArt(badge.id, size);
  const icon = GROUP_ICON[badge.group];
  const box = { width: size, height: size };
  if (art) {
    return <Image source={art} style={[box, styles.art, !got && styles.locked]} accessibilityIgnoresInvertColors />;
  }
  return (
    <View style={[box, styles.disc, { borderRadius: size / 2 }, got && styles.discEarned]}>
      <Ionicons
        name={got ? icon : `${icon}-outline`}
        size={size * 0.43}
        color={got ? accent.gold : functional.textFaint}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  art: { resizeMode: 'contain' },
  locked: { opacity: 0.4 },
  disc: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: functional.border,
    backgroundColor: functional.elevated,
  },
  discEarned: { borderColor: accent.gold, backgroundColor: accent.goldWash },
});
