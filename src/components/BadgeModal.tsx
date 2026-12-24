import { Ionicons } from '@expo/vector-icons';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { todayKey } from '../lib/data';
import { badgeProgress, isEarned, type Badge } from '../lib/badges';
import { celebrate } from '../lib/badgeParty';
import { daysBetween, longDate } from '../lib/dates';
import { accent, functional, radius, spacing } from '../lib/theme';
import { useBadges } from '../lib/useBadges';
import { BadgeArt, badgeCount } from './BadgeArt';
import { Button } from './Button';
import { Display } from './Display';
import { ProgressBar } from './ProgressBar';

const ART = 220;

const daysAgoText = (days: number) => (days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days.toLocaleString()} days ago`);

// One badge, large: when you earned it, or how far you are, and which badge
// of its group comes next.
export function BadgeModal({ badge, onClose }: { badge: Badge; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const got = isEarned(badge);
  const day = badge.earnedOn;
  const group = useBadges().filter((b) => b.group === badge.group);
  const next = got ? group.find((b) => !isEarned(b)) : undefined;

  function again() {
    onClose();
    celebrate([badge.id]);
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? spacing.lg : insets.top + spacing.md }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
          <Ionicons name="close" size={22} color={functional.text} />
        </Pressable>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
          <Animated.View entering={ZoomIn.duration(320)}>
            <BadgeArt badge={badge} size={ART} />
          </Animated.View>
          <View style={styles.heading}>
            <Display size={30} style={[styles.center, got && styles.gold]} accessibilityRole="header">
              {badge.title}
            </Display>
            <Text style={[styles.detail, styles.center]}>{badge.detail}</Text>
          </View>

          {got ? (
            <View style={[styles.panel, styles.panelEarned]}>
              {day ? (
                <>
                  <Fact label="Earned on" value={longDate(day)} />
                  <Fact label="How long ago" value={daysAgoText(daysBetween(day, todayKey()))} />
                </>
              ) : null}
              <Fact label={badge.unit === '%' ? 'Progress' : 'You are at'} value={reached(badge)} />
              <Button label="Celebrate again" variant="secondary" onPress={again} />
            </View>
          ) : (
            <View style={styles.panel}>
              <Fact label="So far" value={badgeCount(badge)} />
              <ProgressBar fraction={badgeProgress(badge)} label="Progress to this badge" />
              <Fact label="Still to go" value={withUnit(badge, Math.round((badge.need - badge.have) * 10) / 10)} />
            </View>
          )}

          <View style={styles.panel}>
            <Fact label={`${badge.group} badges`} value={`${group.filter(isEarned).length} of ${group.length}`} />
            {next ? <Fact label="Next one" value={`${next.title}, ${badgeCount(next)}`} /> : null}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const withUnit = ({ unit }: Badge, n: number) =>
  `${n.toLocaleString()}${unit ? (unit === '%' ? '%' : ` ${unit}`) : ''}`;

const reached = (badge: Badge) => withUnit(badge, badge.have);

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: functional.background, paddingHorizontal: spacing.lg },
  close: {
    alignSelf: 'flex-end',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: functional.raised,
  },
  content: { alignItems: 'center', gap: spacing.lg, paddingTop: spacing.sm },
  heading: { alignSelf: 'stretch', gap: spacing.xs, marginBottom: spacing.sm },
  center: { textAlign: 'center' },
  gold: { color: accent.gold },
  detail: { color: functional.textDim, fontSize: 17, lineHeight: 24 },
  panel: {
    alignSelf: 'stretch',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: functional.raised,
    borderWidth: 1,
    borderColor: functional.border,
  },
  panelEarned: { backgroundColor: accent.goldWash, borderColor: accent.goldLine },
  fact: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md },
  factLabel: { color: functional.textDim, fontSize: 15 },
  factValue: {
    flexShrink: 1,
    color: functional.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
