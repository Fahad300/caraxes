import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DayPlan } from '../components/DayPlan';

// Your day on its own, for a tapped reminder.
export default function DayScreen() {
  const insets = useSafeAreaInsets();
  return <DayPlan bottomInset={insets.bottom} />;
}
