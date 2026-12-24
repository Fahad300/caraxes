const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const parse = (dateKey: string) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// "22 Dec"
export function shortDate(dateKey: string): string {
  const d = parse(dateKey);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export const daysBetween = (from: string, to: string) =>
  Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);

// "22 December 2026"
export function longDate(dateKey: string): string {
  const d = parse(dateKey);
  return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

// "Today", "Yesterday", then "Tue 15 Dec".
export function friendlyDate(dateKey: string, today: string): string {
  const days = daysBetween(dateKey, today);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${WEEKDAYS[parse(dateKey).getDay()]} ${shortDate(dateKey)}`;
}

// The same, for the middle of a sentence: "today", "yesterday", "Tue 15 Dec".
export function inlineDate(dateKey: string, today: string): string {
  const text = friendlyDate(dateKey, today);
  return text.endsWith('day') ? text.toLowerCase() : text;
}

// Local calendar date (YYYY-MM-DD), not the UTC date from toISOString(): days
// (and the week strip) have to roll over at the user's midnight.
export function localDateKey(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}
