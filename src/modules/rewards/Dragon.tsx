import { useId } from 'react'

/**
 * Caraxes' companion: an original rampant dragon in polished crimson metal.
 * It gains wings, horns, spines, fire and a golden crown as it grows. Stage 0
 * is an egg whose cracks glow brighter as hatching gets close.
 */

interface Metal {
  hi: string
  mid: string
  deep: string
  dark: string
  accent: string
}

const METALS: Metal[] = [
  { hi: '#b0706a', mid: '#6d2329', deep: '#330c11', dark: '#140405', accent: '#9a7458' },
  { hi: '#d4766c', mid: '#8f1c2c', deep: '#3e0710', dark: '#150306', accent: '#c6a57c' },
  { hi: '#e2786b', mid: '#a8182e', deep: '#470711', dark: '#170306', accent: '#d4b385' },
  { hi: '#ec7e6e', mid: '#bb1a31', deep: '#4f0612', dark: '#180306', accent: '#ddbd8a' },
  { hi: '#f58a76', mid: '#cc1d35', deep: '#560613', dark: '#190306', accent: '#e8c991' },
  { hi: '#ff9a82', mid: '#d82238', deep: '#5e0714', dark: '#1a0306', accent: '#f0d398' },
  { hi: '#ffb08f', mid: '#e42a3f', deep: '#660716', dark: '#1b0306', accent: '#f2c16a' },
]

export function Dragon({ stage, progress = 0, size = 220, animate = true }: { stage: number; progress?: number; size?: number; animate?: boolean }) {
  const uid = useId().replace(/:/g, '')
  if (stage <= 0) return <Egg progress={progress} size={size} uid={uid} animate={animate} />
  const m = METALS[Math.min(stage, METALS.length - 1)]
  const wing = [0, 0.32, 0.58, 0.8, 1, 1.04, 1.08][stage]
  const metal = `url(#metal-${uid})`
  const membrane = `url(#membrane-${uid})`
  const outline = m.dark
  const a = (cls: string) => (animate ? cls : '')

  /** A limb or body segment: dark outline, metal body, light edge highlight. */
  const Tube = ({ d, w, dim = false }: { d: string; w: number; dim?: boolean }) => (
    <g opacity={dim ? 0.72 : 1}>
      <path d={d} stroke={outline} strokeWidth={w + 4} fill="none" strokeLinecap="round" />
      <path d={d} stroke={metal} strokeWidth={w} fill="none" strokeLinecap="round" />
      <path d={d} stroke={m.hi} strokeOpacity={0.45} strokeWidth={Math.max(1, w * 0.08)} fill="none" strokeLinecap="round" transform={`translate(${-w * 0.22} ${-w * 0.24})`} />
    </g>
  )

  const spines: [number, number, number][] = [
    [128, 84, -40],
    [139, 99, -30],
    [148, 116, -22],
    [160, 140, -14],
    [167, 162, -8],
    [172, 186, -2],
    [172, 214, 10],
  ]

  return (
    <svg viewBox="-50 0 350 290" width={size} height={(size * 290) / 350} role="img" aria-label="Your dragon">
      <defs>
        <linearGradient id={`metal-${uid}`} gradientUnits="userSpaceOnUse" x1="40" y1="20" x2="230" y2="280">
          <stop offset="0" stopColor={m.hi} />
          <stop offset="0.22" stopColor={m.mid} />
          <stop offset="0.48" stopColor={m.deep} />
          <stop offset="0.66" stopColor={m.mid} />
          <stop offset="0.82" stopColor={m.mid} />
          <stop offset="1" stopColor={m.deep} />
        </linearGradient>
        <linearGradient id={`membrane-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={m.mid} stopOpacity={0.95} />
          <stop offset="0.6" stopColor={m.deep} stopOpacity={0.92} />
          <stop offset="1" stopColor={m.dark} stopOpacity={0.9} />
        </linearGradient>
        <radialGradient id={`aura-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ff4a2a" stopOpacity={stage >= 6 ? 0.5 : 0.28} />
          <stop offset="0.6" stopColor="#b0102a" stopOpacity={0.12} />
          <stop offset="1" stopColor="#b0102a" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`fire-${uid}`} x1="1" x2="0">
          <stop offset="0" stopColor="#fff6c8" />
          <stop offset="0.3" stopColor="#ffb347" />
          <stop offset="0.7" stopColor="#ff4a2a" stopOpacity={0.8} />
          <stop offset="1" stopColor="#b0102a" stopOpacity={0} />
        </linearGradient>
        <radialGradient id={`eye-${uid}`}>
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset="0.6" stopColor="#f2a33a" />
          <stop offset="1" stopColor="#a1520f" />
        </radialGradient>
      </defs>

      <ellipse cx="150" cy="150" rx="175" ry="150" fill={`url(#aura-${uid})`} />
      {stage >= 6 &&
        Array.from({ length: 14 }, (_, i) => {
          const ang = (i / 14) * Math.PI * 2
          return <line key={i} x1={150 + Math.cos(ang) * 120} y1={150 + Math.sin(ang) * 120} x2={150 + Math.cos(ang) * 142} y2={150 + Math.sin(ang) * 142} stroke="#f2c16a" strokeOpacity={0.35} strokeWidth={2} />
        })}
      <ellipse cx="150" cy="276" rx="90" ry="8" fill="#000" opacity={0.45} />

      <g className={a('animate-breathe')}>
        {/* far wing */}
        {wing > 0 && (
          <g transform={`translate(150 124) scale(${wing}) translate(-150 -124)`}>
            <g className={a('animate-flap')}>
              <path d="M150 124 C160 90 176 56 198 26 Q212 40 216 12 Q232 36 252 24 Q250 52 266 60 Q236 70 214 96 Q190 116 166 136 Z" fill={membrane} stroke={outline} strokeWidth={2.5} strokeLinejoin="round" opacity={0.8} />
              <path d="M150 124 C160 90 176 56 198 26 M198 26 L216 12 M198 26 L252 24 M198 26 L266 60" stroke={m.deep} strokeWidth={3} fill="none" strokeLinecap="round" />
            </g>
          </g>
        )}

        {/* tail, tapering, curling round to a spade */}
        <Tube d="M172 205 C176 240 152 262 112 262" w={20} />
        <Tube d="M112 262 C78 262 52 250 48 226" w={13} />
        <Tube d="M48 226 C44 204 60 190 78 196" w={7} />
        <path d="M76 188 L100 184 L90 196 L98 210 L76 200 Z" fill={metal} stroke={outline} strokeWidth={2.5} strokeLinejoin="round" />

        {/* far legs */}
        <Tube d="M160 214 C150 232 138 244 126 248" w={11} dim />
        <path d="M128 248 l-10 -2 M127 249 l-9 6 M128 250 l-3 9" stroke={m.accent} strokeWidth={2.4} strokeLinecap="round" opacity={0.8} />
        <Tube d="M142 132 C128 138 118 134 108 126" w={7} dim />

        {/* body */}
        <Tube d="M150 132 C162 160 170 182 172 208" w={40} />
        {/* belly plates */}
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M${140 + i * 4} ${146 + i * 14} q8 4 16 2`} stroke={m.accent} strokeOpacity={0.55} strokeWidth={2} fill="none" strokeLinecap="round" />
        ))}

        {/* near hind leg with claws */}
        <Tube d="M170 212 C190 222 194 242 180 254" w={17} />
        <path d="M180 256 l-14 -1 M180 257 l-12 8 M182 258 l-4 12 M184 256 l6 10" stroke={m.accent} strokeWidth={3} strokeLinecap="round" />

        {/* near wing */}
        {wing > 0 && (
          <g transform={`translate(164 128) scale(${wing}) translate(-164 -128)`}>
            <g className={a('animate-flap')}>
              <path
                d="M164 128 C182 98 204 68 238 44 Q256 64 284 70 Q268 88 278 112 Q256 118 260 152 Q238 150 226 178 Q206 168 180 184 Z"
                fill={membrane}
                stroke={outline}
                strokeWidth={3}
                strokeLinejoin="round"
              />
              <path d="M238 44 L284 70 M238 44 L278 112 M238 44 L260 152 M238 44 L226 178" stroke={m.mid} strokeWidth={3.2} strokeLinecap="round" opacity={0.95} />
              <path d="M238 44 L284 70 M238 44 L278 112 M238 44 L260 152 M238 44 L226 178" stroke={m.hi} strokeOpacity={0.4} strokeWidth={1} strokeLinecap="round" transform="translate(-1 -1)" />
              <Tube d="M164 128 C182 98 204 68 238 44" w={8} />
              <path d="M238 44 l8 -12 l-1 12 Z" fill={m.accent} stroke={outline} strokeWidth={1.5} />
            </g>
          </g>
        )}

        {/* spines */}
        {stage >= 2 &&
          spines.slice(0, stage >= 3 ? spines.length : 3).map(([x, y, r], i) => (
            <path key={i} d="M-6 0 L0 -15 L6 0 Z" transform={`translate(${x + 10} ${y}) rotate(${r + 70})`} fill={stage >= 6 ? '#f2c16a' : m.mid} stroke={outline} strokeWidth={1.5} strokeLinejoin="round" />
          ))}

        {/* neck */}
        <Tube d="M112 78 C130 92 142 112 152 136" w={22} />

        {/* near foreleg, raised with claws */}
        <Tube d="M150 142 C136 154 124 152 110 146" w={11} />
        <path d="M110 146 q-10 -6 -12 -16 M109 147 q-12 0 -18 -8 M110 149 q-10 6 -18 4" stroke={m.accent} strokeWidth={2.6} fill="none" strokeLinecap="round" />

        {/* head */}
        <g>
          {stage >= 2 && <path d="M116 60 C124 46 132 38 146 30 C138 42 132 54 124 66 Z" fill={stage >= 6 ? '#f2c16a' : m.accent} stroke={outline} strokeWidth={2} strokeLinejoin="round" />}
          {stage >= 3 && <path d="M122 68 C134 60 146 56 160 54 C148 62 138 68 128 76 Z" fill={stage >= 6 ? '#f2c16a' : m.accent} stroke={outline} strokeWidth={2} strokeLinejoin="round" />}
          {stage === 1 && <path d="M114 60 l8 -10 l2 12 Z" fill={m.accent} stroke={outline} strokeWidth={1.5} />}
          <path
            d="M124 72 C120 62 112 56 102 56 C92 56 82 62 70 66 C64 68 60 72 60 76 C62 80 68 80 74 80 L96 81 L76 86 C70 88 70 92 76 94 C88 96 102 96 114 92 C122 89 128 82 124 72 Z"
            fill={metal}
            stroke={outline}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <path d="M70 66 C82 60 94 57 104 58" stroke={m.hi} strokeOpacity={0.7} strokeWidth={1.5} fill="none" strokeLinecap="round" />
          {/* teeth */}
          <path d="M78 80 l2 4 l2 -4 M86 80.5 l2 4 l2 -4" stroke="#f4ece4" strokeWidth={1.2} fill="none" strokeLinejoin="round" />
          <circle cx="64" cy="72" r="1.6" fill={outline} />
          {/* brow ridge and eye */}
          <path d="M92 63 q8 -6 16 -2" stroke={outline} strokeWidth={2.5} fill="none" strokeLinecap="round" />
          <g className={a('animate-blink')}>
            <ellipse cx="100" cy="68" rx="5" ry="3.6" fill={`url(#eye-${uid})`} stroke={outline} strokeWidth={1.2} />
            <ellipse cx="100" cy="68" rx="1" ry="3" fill="#1a0505" />
          </g>
          {/* jaw frill */}
          <path d="M114 92 l8 8 l-2 -10 l10 4 l-6 -10" fill={m.deep} stroke={outline} strokeWidth={1.5} strokeLinejoin="round" />
        </g>
      </g>

      {/* fire breath */}
      {stage >= 5 && (
        <g className={a('animate-flicker')}>
          <path d="M62 78 C40 66 10 62 -46 70 C-20 78 -38 86 -48 98 C-6 92 30 94 64 84 Z" fill={`url(#fire-${uid})`} />
          <path d="M62 79 C40 74 20 74 -10 78 C14 82 34 84 62 82 Z" fill="#fff6c8" opacity={0.85} />
        </g>
      )}
    </svg>
  )
}

function Egg({ progress, size, uid, animate }: { progress: number; size: number; uid: string; animate: boolean }) {
  const glow = 0.3 + progress * 0.7
  return (
    <svg viewBox="-50 0 350 290" width={size} height={(size * 290) / 350} role="img" aria-label="Your dragon egg">
      <defs>
        <radialGradient id={`eglow-${uid}`} cx="50%" cy="55%" r="50%">
          <stop offset="0" stopColor="#ff5a2a" stopOpacity={0.45 * glow} />
          <stop offset="1" stopColor="#b0102a" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`eshell-${uid}`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#e7928a" />
          <stop offset="0.25" stopColor="#a32436" />
          <stop offset="0.6" stopColor="#3d0a12" />
          <stop offset="1" stopColor="#14030a" />
        </linearGradient>
        <pattern id={`escales-${uid}`} width="16" height="11" patternUnits="userSpaceOnUse">
          <path d="M0 11 Q8 0 16 11" fill="none" stroke="#000" strokeOpacity={0.4} strokeWidth={1.4} />
          <path d="M1 10 Q8 2 15 10" fill="none" stroke="#ffb0a0" strokeOpacity={0.12} strokeWidth={0.8} />
        </pattern>
        <clipPath id={`eclip-${uid}`}>
          <path d="M125 30 C170 30 196 110 196 150 C196 196 166 222 125 222 C84 222 54 196 54 150 C54 110 80 30 125 30 Z" />
        </clipPath>
      </defs>
      <ellipse cx="125" cy="140" rx="160" ry="130" fill={`url(#eglow-${uid})`} />
      <ellipse cx="125" cy="232" rx="66" ry="8" fill="#000" opacity={0.5} />
      <g className={animate && progress > 0.7 ? 'animate-breathe' : ''}>
        <path d="M125 30 C170 30 196 110 196 150 C196 196 166 222 125 222 C84 222 54 196 54 150 C54 110 80 30 125 30 Z" fill={`url(#eshell-${uid})`} stroke="#1a0408" strokeWidth={3} />
        <g clipPath={`url(#eclip-${uid})`}>
          <rect x="40" y="20" width="170" height="210" fill={`url(#escales-${uid})`} />
          <ellipse cx="98" cy="86" rx="14" ry="34" fill="#fff" opacity={0.1} transform="rotate(-16 98 86)" />
        </g>
        <path
          d="M104 70 L118 94 L106 112 L126 132 L116 152 L130 170"
          stroke="#ffcf7a"
          strokeWidth={3}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={1 - Math.max(0.08, progress)}
          className={animate ? 'animate-flicker' : ''}
          style={{ filter: 'drop-shadow(0 0 6px #ff6a2b)' }}
        />
        {progress > 0.5 && (
          <path d="M156 118 L146 138 L160 154 L150 176" stroke="#ffcf7a" strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={(progress - 0.5) * 2} style={{ filter: 'drop-shadow(0 0 5px #ff6a2b)' }} />
        )}
      </g>
    </svg>
  )
}
