import { useId } from 'react'

/**
 * The Caraxes sigil: an original wyrm with wings spread, coiled inside a forged
 * crimson ring. Used for the app icon, the splash and level-up moments.
 */
export function Emblem({ size = 120, glow = true, className = '' }: { size?: number; glow?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={className} role="img" aria-label="Caraxes">
      <defs>
        <radialGradient id={`field-${id}`} cx="50%" cy="38%" r="65%">
          <stop offset="0" stopColor="#d01c34" />
          <stop offset="0.55" stopColor="#6e0816" />
          <stop offset="1" stopColor="#1a0306" />
        </radialGradient>
        <linearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd9c8" />
          <stop offset="0.25" stopColor="#e0243c" />
          <stop offset="0.5" stopColor="#5a0612" />
          <stop offset="0.75" stopColor="#d41f38" />
          <stop offset="1" stopColor="#ffb4a0" />
        </linearGradient>
        <linearGradient id={`sil-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d0507" />
          <stop offset="1" stopColor="#070102" />
        </linearGradient>
        <filter id={`rim-${id}`} x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="0" stdDeviation="1.6" floodColor="#ff4a3a" floodOpacity="0.85" />
        </filter>
        <pattern id={`tex-${id}`} width="10" height="7" patternUnits="userSpaceOnUse">
          <path d="M0 7 Q5 0 10 7" fill="none" stroke="#000" strokeOpacity="0.22" strokeWidth="0.8" />
        </pattern>
      </defs>

      {glow && <circle cx="100" cy="100" r="98" fill="#e0243c" opacity="0.18" />}
      <circle cx="100" cy="100" r="92" fill={`url(#ring-${id})`} />
      <circle cx="100" cy="100" r="84" fill="#120204" />
      <circle cx="100" cy="100" r="81" fill={`url(#field-${id})`} />
      <circle cx="100" cy="100" r="81" fill={`url(#tex-${id})`} />
      {/* ring studs */}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        return <circle key={i} cx={100 + Math.cos(a) * 88} cy={100 + Math.sin(a) * 88} r="1.8" fill="#2a0408" opacity="0.8" />
      })}

      <g filter={`url(#rim-${id})`} fill={`url(#sil-${id})`} stroke="#070102" strokeLinejoin="round">
        {/* left wing */}
        <path d="M94 76 C76 58 52 44 26 40 C34 48 36 56 34 64 C40 64 44 68 44 74 C50 74 54 78 54 86 C60 84 66 88 66 96 C72 92 80 92 84 100 Z" />
        {/* right wing */}
        <path d="M106 76 C124 58 148 44 174 40 C166 48 164 56 166 64 C160 64 156 68 156 74 C150 74 146 78 146 86 C140 84 134 88 134 96 C128 92 120 92 116 100 Z" />
        {/* wing arms */}
        <path d="M94 76 C70 60 48 46 26 40 M106 76 C130 60 152 46 174 40" fill="none" stroke="#070102" strokeWidth="3" strokeLinecap="round" />
        {/* body: S-curve, tapering */}
        <path d="M104 56 C116 66 112 82 102 92 C90 104 88 118 100 128 C110 136 110 148 98 156" fill="none" stroke={`url(#sil-${id})`} strokeWidth="13" strokeLinecap="round" />
        <path d="M98 156 C88 164 74 166 68 158 C62 150 70 140 80 144" fill="none" stroke={`url(#sil-${id})`} strokeWidth="6" strokeLinecap="round" />
        <path d="M78 138 l8 2 l-6 7 Z" />
        {/* legs */}
        <path d="M96 100 l-14 6 l-4 -4 M84 106 l-6 4" fill="none" stroke="#070102" strokeWidth="4" strokeLinecap="round" />
        <path d="M104 124 l14 8 l2 6 M118 132 l6 2" fill="none" stroke="#070102" strokeWidth="4" strokeLinecap="round" />
        {/* spines */}
        <path d="M112 62 l7 -3 l-3 6 Z M114 74 l8 0 l-5 5 Z M108 88 l8 3 l-7 3 Z M92 112 l-8 2 l6 4 Z M96 124 l-7 5 l7 2 Z M108 140 l8 2 l-7 4 Z" />
        {/* head, facing right, horns swept back */}
        <path d="M100 58 C100 50 106 44 114 44 L132 48 C136 49 137 52 134 54 L124 55 L132 58 C130 62 124 62 118 62 C110 64 104 64 100 58 Z" />
        <path d="M106 48 C98 44 90 42 80 42 C90 46 96 50 102 54 Z M112 45 C106 38 100 34 90 31 C98 37 104 42 108 48 Z" />
      </g>
      {/* ember eye */}
      <circle cx="119" cy="49.5" r="1.8" fill="#ffcf6a" />
      <circle cx="119" cy="49.5" r="4" fill="#ff8a2a" opacity="0.35" />
    </svg>
  )
}
