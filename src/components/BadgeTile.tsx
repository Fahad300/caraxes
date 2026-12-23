import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { badgeProgress, isEarned, type Badge } from '../lib/badges';
import { selection } from '../lib/haptics';
import { accent, functional, radius } from '../lib/theme';
import { BadgeArt, badgeCount } from './BadgeArt';
import { BadgeModal } from './BadgeModal';
import { ProgressBar } from './ProgressBar';

// One badge in a list: its picture and how to get it, or how far along you
// are. Tapping it opens the badge.
export function BadgeTile({ badge }: { badge: Badge }) {
  const [open, setOpen] = useState(false);
  const got = isEarned(badge);
  const progress = badgeCount(badge);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${badge.title}. ${badge.detail}. ${got ? 'Earned' : progress}`}
        onPress={() => {
          selection();
          setOpen(true);
        }}
        style={({ pressed }) => [styles.tile, got && styles.earned, pressed && styles.pressed]}
      >
        <BadgeArt badge={badge} size={84} />
        <Text style={[styles.title, got && styles.titleEarned]}>{badge.title}</Text>
        <Text style={styles.detail}>{badge.detail}</Text>
        <View style={styles.foot}>
          {got ? (
            <View style={styles.done}>
              <Ionicons name="checkmark" size={16} color={accent.gold} />
              <Text style={styles.doneText}>Earned</Text>
            </View>
          ) : (
            <>
              <ProgressBar height={4} fraction={badgeProgress(badge)} />
              <Text style={styles.count}>{progress}</Text>
            </>
          )}
        </View>
      </Pressable>
      {open ? <BadgeModal badge={badge} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  tile: {
    // Two to a row at any width; the odd one out keeps its size.
    width: '48.5%',
    alignItems: 'center',
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  earned: { backgroundColor: accent.goldWash, borderColor: accent.goldLine },
  pressed: { opacity: 0.6 },
  title: { color: functional.text, fontSize: 15, fontWeight: '700', textAlign: 'center', marginTop: 10 },
  titleEarned: { color: accent.gold },
  detail: { color: functional.textDim, fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 2 },
  foot: { alignSelf: 'stretch', marginTop: 'auto', paddingTop: 10, gap: 5 },
  count: { color: functional.textDim, fontSize: 12, fontWeight: '600', textAlign: 'center', fontVariant: ['tabular-nums'] },
  done: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  doneText: { color: accent.gold, fontSize: 13, fontWeight: '700' },
});
