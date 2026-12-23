import { Redirect } from 'expo-router';

// The library lives in the Routine tab. This address still leads there.
export default function ExercisesTab() {
  return <Redirect href={{ pathname: '/plan', params: { show: 'exercises' } }} />;
}
