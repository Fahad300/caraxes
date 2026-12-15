/**
 * Caraxes' companion: an original dragon drawn in SVG that gains features as
 * it grows. Stage 0 is an egg whose cracks glow as the next stage gets close.
 */
const PALETTE = [
  { body: '#5a1a1f', belly: '#8c3b2e', wing: '#3a1014' },
  { body: '#8a2430', belly: '#c4643a', wing: '#4e1219' },
  { body: '#a3202f', belly: '#d9783e', wing: '#5c111b' },
  { body: '#b81d2e', belly: '#e58a3f', wing: '#6a0f1c' },
  { body: '#c8102e', belly: '#ee9a45', wing: '#740d1d' },
  { body: '#d4142a', belly: '#f2b155', wing: '#7f0c1d' },
  { body: '#e0303a', belly: '#f6c768', wing: '#8a0f22' },
]

export function Dragon({ stage, progress = 0, size = 220 }: { stage: number; progress?: number; size?: number }) {
  const c = PALETTE[Math.min(stage, PALETTE.length - 1)]
  if (stage === 0) return <Egg progress={progress} size={size} />
  const wingScale = [0, 0.25, 0.55, 0.75, 1, 1.1, 1.2][stage]
  return (
    <svg viewBox="0 0 280 200" width={size} height={(size * 200) / 280} role="img" aria-label={`Your dragon`}>
      <defs>
        <radialGradient id="aura" cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor="#ff6a2b" stopOpacity={stage >= 6 ? 0.45 : 0.18} />
          <stop offset="100%" stopColor="#ff6a2b" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="fire" x1="0" x2="1">
          <stop offset="0%" stopColor="#fff2a8" />
          <stop offset="45%" stopColor="#ff9a3c" />
          <stop offset="100%" stopColor="#c41e3a" stopOpacity={0} />
        </linearGradient>
      </defs>
      <ellipse cx="140" cy="100" rx="135" ry="95" fill="url(#aura)" />
      <ellipse cx="120" cy="186" rx="85" ry="7" fill="#000" opacity={0.35} />

      {/* far wing */}
      <g transform={`translate(132 112) scale(${wingScale * 0.85}) translate(-132 -112)`} opacity={0.75}>
        <path d="M132 112 L112 30 L126 52 L138 26 L150 56 L170 40 L160 104 Z" fill={c.wing} />
      </g>

      {/* tail and body */}
      <path d="M40 158 C70 182 100 172 115 152 C132 130 150 136 162 122" stroke={c.body} strokeWidth={26} fill="none" strokeLinecap="round" />
      <path d="M40 158 C70 182 100 172 115 152 C132 130 150 136 162 122" stroke={c.belly} strokeWidth={8} fill="none" strokeLinecap="round" transform="translate(2 8)" opacity={0.85} />
      <path d="M44 160 L18 146 L26 164 L12 178 Z" fill={c.body} />

      {/* back legs */}
      <path d="M92 166 L86 184 L100 184" stroke={c.body} strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* front legs */}
      <path d="M150 136 L156 170 L170 172" stroke={c.body} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />

      {/* spines */}
      {stage >= 3 &&
        [
          [70, 160],
          [92, 156],
          [112, 142],
          [130, 128],
          [150, 120],
        ].map(([x, y], i) => <path key={i} d={`M${x - 6} ${y - 8} L${x} ${y - 22} L${x + 6} ${y - 8} Z`} fill={stage >= 6 ? '#e8b45a' : c.wing} />)}

      {/* neck */}
      <path d="M158 128 C176 110 176 92 190 76" stroke={c.body} strokeWidth={18} fill="none" strokeLinecap="round" />

      {/* near wing */}
      {wingScale > 0 && (
        <g transform={`translate(140 116) scale(${wingScale}) translate(-140 -116)`}>
          <path d="M140 116 L104 24 L122 50 L136 16 L150 52 L178 30 L166 108 Z" fill={c.wing} stroke={c.body} strokeWidth={2} strokeLinejoin="round" />
          <path d="M140 116 L122 50 M140 116 L136 16 M140 116 L150 52 M140 116 L178 30" stroke={c.body} strokeWidth={2} opacity={0.6} />
        </g>
      )}

      {/* head */}
      <g transform="translate(192 72)">
        {stage >= 2 && <path d="M-8 -9 L-26 -30 L-1 -13 Z" fill={stage >= 6 ? '#e8b45a' : '#d9c6a5'} />}
        {stage >= 3 && <path d="M2 -12 L-10 -36 L10 -13 Z" fill={stage >= 6 ? '#e8b45a' : '#d9c6a5'} />}
        <path d="M-14 -6 Q-2 -17 14 -11 L38 -3 Q43 2 38 7 L16 11 Q0 15 -12 8 Z" fill={c.body} />
        <path d="M6 7 L36 4" stroke={c.wing} strokeWidth={2} strokeLinecap="round" />
        <circle cx="34" cy="-1" r="1.6" fill={c.wing} />
        <circle cx="6" cy="-4" r="3.2" fill="#ffd36b" className="animate-flicker" />
        <circle cx="6.8" cy="-4" r="1.2" fill="#1a0a05" />
      </g>

      {/* fire breath */}
      {stage >= 5 && <path className="animate-flicker" d="M232 74 Q258 58 278 70 Q262 76 278 88 Q256 90 232 80 Z" fill="url(#fire)" />}
    </svg>
  )
}

function Egg({ progress, size }: { progress: number; size: number }) {
  const glow = 0.25 + progress * 0.75
  return (
    <svg viewBox="0 0 280 200" width={size} height={(size * 200) / 280} role="img" aria-label="Your dragon egg">
      <defs>
        <radialGradient id="egg-glow" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#ff6a2b" stopOpacity={0.35 * glow} />
          <stop offset="100%" stopColor="#ff6a2b" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="egg-shell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7a2430" />
          <stop offset="100%" stopColor="#2a0c10" />
        </linearGradient>
        <pattern id="scales" width="14" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 10 Q7 0 14 10" fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={1.2} />
        </pattern>
      </defs>
      <ellipse cx="140" cy="105" rx="120" ry="95" fill="url(#egg-glow)" />
      <ellipse cx="140" cy="186" rx="50" ry="6" fill="#000" opacity={0.4} />
      <path d="M140 22 C178 22 200 92 200 124 C200 160 174 184 140 184 C106 184 80 160 80 124 C80 92 102 22 140 22 Z" fill="url(#egg-shell)" />
      <path d="M140 22 C178 22 200 92 200 124 C200 160 174 184 140 184 C106 184 80 160 80 124 C80 92 102 22 140 22 Z" fill="url(#scales)" />
      <path
        d="M118 60 L130 78 L122 92 L138 108 L130 124"
        stroke="#ffb35c"
        strokeWidth={2.5}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="120"
        strokeDashoffset={120 - 120 * progress}
        className="animate-flicker"
      />
      {progress > 0.5 && (
        <path d="M160 100 L152 116 L164 130 L156 146" stroke="#ffb35c" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={(progress - 0.5) * 2} />
      )}
      <ellipse cx="118" cy="70" rx="10" ry="22" fill="#fff" opacity={0.06} transform="rotate(-18 118 70)" />
    </svg>
  )
}
