import type { SVGProps } from 'react'

/**
 * Caraxes' own icon set: 24px grid, 1.8 stroke, round joins. Line icons with
 * a few forged, angular details so they sit with the dragon theme.
 */
const P: Record<string, string> = {
  // Navigation
  keep: 'M4 21V9l2-1V5h2v2h2V5h4v2h2V5h2v3l2 1v12M4 21h16M10 21v-4a2 2 0 0 1 4 0v4M8 12h.01M16 12h.01',
  blades: 'M5 3l8.5 8.5M5 3h3.5l8 8M5 3v3.5l8 8M14 14l-3 3m6-6l3-3M19 3l-8.5 8.5M19 3h-3.5M19 3v3.5M10 14l3 3M4 17l3 3M20 17l-3 3M5.5 18.5l-2 2M18.5 18.5l2 2',
  feast: 'M14.5 4.5a5 5 0 0 1 5 5c0 3-2.6 4.5-5 4.5l-4.3 4.3a2 2 0 1 1-2.6 2.6 2 2 0 1 1-2.6-2.6 2 2 0 1 1 2.6-2.6L12 11.5c0-2.4 1.5-7 2.5-7Z',
  racket: 'M14.5 3.5a6 6 0 0 1 0 8.5c-2.3 2.3-5.5 2.6-7.2.9s-1.4-4.9.9-7.2a6 6 0 0 1 6.3-2.2ZM8.2 12.6 3 17.8 6.2 21l5.2-5.2M10 6l5 5M8.5 8.5l5 5M13 4.5l-6 6',
  figure: 'M12 2.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM6 9l3-1h6l3 1M9 8l-.5 6L7 21M15 8l.5 6 1.5 7M8.5 14h7M12 8v6',
  wyrm: 'M3 13c2-1 4-4 7-4 2 0 3 1 5 1l4-3-1 4 3 1-4 2c-1 3-4 5-8 5-2 0-4-1-5-3M14 11.5h.01M7 9 5 4l4 3M11 9l1-5 1 5',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z',
  // Stats and actions
  flame: 'M12 22c4 0 7-2.7 7-6.8 0-3.4-2.2-5.6-3.6-7.2-.3 1.8-1.2 3-2.4 3.6.4-3.6-1.2-6.9-4.5-9.1.3 3.1-1.3 5.2-2.8 7.1C4.6 11.1 5 13 5 15.2 5 19.3 8 22 12 22Zm0 0c-1.7 0-3-1.2-3-3 0-1.9 1.5-3 2-4.5 1 1 1.5 1.5 2 1 .3 1 2 2 2 3.5 0 1.8-1.3 3-3 3Z',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 9v4l2.5 2.5M10 2h4M19 5l1.5 1.5',
  play: 'M7 4.5v15l12.5-7.5L7 4.5Z',
  stop: 'M6.5 6.5h11v11h-11z',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  chevronLeft: 'm14.5 5-7 7 7 7',
  chevronRight: 'm9.5 5 7 7-7 7',
  arrowRight: 'M5 12h14m-5-5 5 5-5 5',
  swap: 'M7 7h12l-3-3M17 17H5l3 3',
  trash: 'M4 7h16M10 11v6M14 11v6M5.5 7l1 13h11l1-13M9 7V4h6v3',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v3M8 21h8M9 17h6v4H9z',
  lock: 'M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',
  scale: 'M4 7h16M12 4v16M8 20h8M6 7l-3 7a3 3 0 0 0 6 0L6 7Zm12 0-3 7a3 3 0 0 0 6 0l-3-7Z',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  bolt: 'M13 2 4.5 13.5H12L11 22l8.5-11.5H12L13 2Z',
  sunrise: 'M12 3v4M5.6 8.6l1.5 1.5M18.4 8.6l-1.5 1.5M3 17h18M7 17a5 5 0 0 1 10 0M5 21h14M9 5l3-3 3 3',
  sync: 'M20 11a8 8 0 0 0-14.3-4.3L4 9M4 4v5h5M4 13a8 8 0 0 0 14.3 4.3L20 15M20 20v-5h-5',
  cloud: 'M7 18a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.6 1.6A4 4 0 0 1 17.5 18H7Z',
  star: 'm12 3 2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 3 1.1-6.2L3 9.7l6.2-.9L12 3Z',
  shield: 'M12 3 4.5 6v6c0 4.5 3.2 8 7.5 9 4.3-1 7.5-4.5 7.5-9V6L12 3Z',
  scroll: 'M8 3h10a2 2 0 0 1 2 2v1h-4M8 3a2 2 0 0 0-2 2v12a2 2 0 0 1-2 2h12a2 2 0 0 0 2-2V6M8 3a2 2 0 0 1 2 2v1M9 10h6M9 14h4',
  egg: 'M12 3c3.9 0 7 6.4 7 10.5S16 21 12 21s-7-3.4-7-7.5S8.1 3 12 3Z',
  claw: 'M5 20c2-4 3-9 1-15M10 20c1.5-4 2-9 .5-15M15 20c1-4 1-8-.5-13M19 20c.5-3 .3-6-1-9',
  wave: 'M2 15c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2M2 19c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2M14 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM6 11l4-4 3 3',
  walk: 'M13 3.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM9 21l2.5-6.5L14 17v4M7 12l2.5-3.5L13 8l2.5 3.5L18 12M11.5 14.5l1.5-6',
  pingpong: 'M14 4a6 6 0 0 1 0 8.5 6 6 0 0 1-8.5 0A6 6 0 0 1 14 4ZM7.5 14.5 3 19l2 2 4.5-4.5M19.5 17.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z',
  cue: 'M3 21 15 9M8.5 20a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7ZM18 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
  download: 'M12 4v11m-5-5 5 5 5-5M5 20h14',
  upload: 'M12 20V9m-5 5 5-5 5 5M5 4h14',
  phone: 'M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1ZM11 19h2',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
}

export type IconName = keyof typeof P

export function Icon({ name, size = 22, strokeWidth = 1.8, className = '', ...rest }: { name: IconName; size?: number; strokeWidth?: number } & SVGProps<SVGSVGElement>) {
  const filled = name === 'play' || name === 'stop'
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
      {...rest}
    >
      <path d={P[name]} />
    </svg>
  )
}
