import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TrainingWeek } from '../components/TrainingWeek';

export default function WorkoutScreen() {
  const insets = useSafeAreaInsets();
  return <TrainingWeek bottomInset={insets.bottom} />;
}
