export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export const DAY_MINUTES = 24 * 60;

// Minutes since midnight as a clock time: 1110 is "6:30 PM".
export function formatTime(minuteOfDay: number): string {
  const hour = Math.floor(minuteOfDay / 60);
  const minute = String(minuteOfDay % 60).padStart(2, '0');
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`;
}

// Without the minutes on the hour, for tight spots: "3 PM", "6:30 PM".
export const formatShortTime = (minuteOfDay: number) => formatTime(minuteOfDay).replace(':00', '');

export const minuteOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes();

// The clock time of a moment, in the device's time zone.
export const clockTime = (iso: string) => formatTime(minuteOfDay(new Date(iso)));
