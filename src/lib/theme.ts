// Design tokens from docs/DESIGN_SYSTEM.md.
//
// One palette for the whole app: obsidian surfaces, one ember accent for
// "do this" and "this is progress", and gold kept strictly for things that
// were earned (records, levels, badges).

export const brand = {
  // Ember: the only primary accent.
  red: '#FF6B2C',
  redDeep: '#D9501A',
  redBright: '#FF9144',
  black: '#0B0B0F',
} as const;

export const functionalDark = {
  background: '#0B0B0F',
  elevated: '#15151C',
  // A step above a card: chips, wells and secondary buttons inside one.
  raised: '#1D1D26',
  border: '#2A2A36',
  text: '#F2EFE9',
  textDim: '#A3A3B4',
  textFaint: '#85859A',
} as const;

// The app is dark only.
export const functional = functionalDark;

export const accent = {
  ember: brand.red,
  emberBright: brand.redBright,
  // Text and icons on an ember fill (8.0:1).
  onEmber: '#160A03',
  // Quiet ember surface: selected cards, the active set.
  emberWash: '#1E1410',
  emberLine: '#4A2C1C',
  gold: '#E0A93B',
  goldWash: '#1A1510',
  goldLine: '#4A3A18',
} as const;

// Button fill and progress fill, light to dark.
export const emberGradient = [accent.emberBright, accent.ember] as const;
export const progressGradient = ['#C4302B', accent.emberBright] as const;

// The three rings on Home. Each has its own colour because all three are read at
// once; nothing else in the app uses green or blue.
export interface RingColors {
  from: string; // where the ring starts
  to: string; // its moving end
  track: string; // the part still open
  on: string; // the icon on its start
}

export const ringColors = {
  routine: { from: '#E0301E', to: '#FF9A3D', track: '#33140F', on: '#1A0503' },
  protein: { from: '#3FA32B', to: '#C6F24E', track: '#16290F', on: '#061403' },
  water: { from: '#1C7FE0', to: '#5FE3FF', track: '#0C2338', on: '#020D18' },
} as const satisfies Record<string, RingColors>;

// Cinzel is for screen titles, day and exercise names. Everything you read or
// tap at speed stays in the system font. Never add fontWeight next to it: iOS
// would look for a face that isn't loaded.
export const DISPLAY_FONT = 'Cinzel_700Bold';

// Shared by every stack header.
export const headerOptions = {
  headerShown: true,
  headerShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal',
  headerStyle: { backgroundColor: functionalDark.background },
  headerTintColor: functionalDark.text,
  headerTitleStyle: { fontFamily: DISPLAY_FONT, fontSize: 18 },
} as const;

// Inline error text on the dark background (form validation, auth errors).
export const dangerText = '#F87171';

export type Phase =
  | 'warmup'
  | 'dynamicStretch'
  | 'activation'
  | 'compound'
  | 'accessory'
  | 'isolation'
  | 'cardioFinisher'
  | 'postStretch';

// Rest duration by phase, in seconds. Only activation/compound/accessory/
// isolation trigger an auto rest timer (warm-up, stretch, and cardio are
// themselves duration items, not sets).
export const restSecondsByPhase: Partial<Record<Phase, number>> = {
  activation: 30,
  compound: 120,
  accessory: 90,
  isolation: 60,
};

// Layout scales, taken from the values the screens already use so new
// components stop adding literals. Not on a strict 4pt grid: 6/10/12 are the
// app's real rhythm.
export const spacing = { xxs: 2, xs: 6, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;
export const radius = { sm: 8, md: 12, lg: 14, xl: 20, pill: 999 } as const;

export const REST_EXTEND_SECONDS = 15;

// Neutral while there is time, amber 15 minutes before your session budget,
// red once you pass it.
export const stopwatchColor = (elapsedSeconds: number, budgetMinutes: number): string => {
  const minutes = elapsedSeconds / 60;
  if (minutes >= budgetMinutes) return dangerText;
  if (minutes >= budgetMinutes - 15) return accent.gold;
  return functionalDark.textDim;
};
