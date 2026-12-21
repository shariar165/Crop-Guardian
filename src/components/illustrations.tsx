import type { CropId } from '@/lib/crops'
import type { AnswerArtKind } from '@/lib/diagnosis/questions'
import type { RiskView } from '@/lib/data'

/* Weather scene in the home header; layer opacities come from the risk state. */
// HomeHeader's text column ends 202px from the left, so on narrow phones the drawing shrinks to
// start right of it (6px gap) and never sits under the risk text.
export function SkyScene({ view }: { view: RiskView }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 170 130" className="absolute top-[70px] right-1.5 h-auto w-[min(170px,calc(100%-214px))]">
      <circle cx="112" cy="44" r="26" fill="#E8B931" opacity={view.sunOp} className="transition-opacity duration-500" />
      <g opacity={view.cloudOp} className="transition-opacity duration-500">
        <path d="M38 86h86a20 20 0 0 0 2-40 30 30 0 0 0-56-4 22 22 0 0 0-32 44z" fill="#F3EFE6" />
        <path d="M70 92h70a15 15 0 0 0 0-30 22 22 0 0 0-40-2 16 16 0 0 0-30 32z" fill="#E4E2DA" />
      </g>
      <g opacity={view.rainOp} stroke="#A9CDD3" strokeWidth="3" strokeLinecap="round" className="transition-opacity duration-500">
        <path d="M60 100l-6 14" /><path d="M80 100l-6 14" /><path d="M100 100l-6 14" /><path d="M120 100l-6 14" />
        <path d="M70 116l-4 9" /><path d="M110 116l-4 9" />
      </g>
      <g opacity={view.fogOp} fill="#FFFFFF" className="transition-opacity duration-500">
        <rect x="10" y="96" width="120" height="7" rx="3.5" opacity="0.7" />
        <rect x="40" y="108" width="128" height="7" rx="3.5" opacity="0.55" />
        <rect x="0" y="120" width="96" height="7" rx="3.5" opacity="0.45" />
      </g>
    </svg>
  )
}

// [cx, cy, r] for the leafy potato plants on the ridge
const CROP_PLANTS: [number, number, number][] = [
  [14, 22, 7], [22, 18, 6], [64, 20, 7], [72, 17, 5], [114, 21, 7], [122, 17, 6], [164, 20, 7], [172, 16, 5],
  [214, 21, 7], [222, 18, 6], [264, 20, 7], [272, 16, 5], [314, 21, 7], [322, 17, 6], [364, 20, 7], [372, 16, 5],
]

/* Soil ridges with potato plants along the bottom of the home header. */
export function FieldStrip() {
  return (
    <svg aria-hidden="true" viewBox="0 0 390 44" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-11 w-full">
      <path d="M0 26 Q 30 18 60 26 T 120 26 T 180 26 T 240 26 T 300 26 T 360 26 T 420 26 V44 H0z" fill="#7A5434" />
      <path d="M0 34 Q 30 27 60 34 T 120 34 T 180 34 T 240 34 T 300 34 T 360 34 T 420 34 V44 H0z" fill="#5E3F27" />
      <g fill="#2F6B3A">
        {CROP_PLANTS.map(([cx, cy, r]) => (
          <circle key={cx} cx={cx} cy={cy} r={r} />
        ))}
      </g>
    </svg>
  )
}

export function LogoMark({ className = 'size-[34px]' }: { className?: string }) {
  return (
    // Same artwork as src/app/icon.svg (the favicon): a seedling under the sun, on a furrow.
    <svg aria-hidden="true" viewBox="0 0 32 32" className={className}>
      <rect width="32" height="32" rx="9" fill="#2F6B3A" />
      <circle cx="22.5" cy="9.5" r="4.5" fill="#E8B931" />
      <path d="M6.5 26.5c3-1.6 6.2-2.4 9.5-2.4s6.5.8 9.5 2.4" stroke="#E8B931" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M16 24V15.5" stroke="#FBF6EC" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M16 18.5c-5.2 0-8.5-2.9-8.5-7.4 5.2 0 8.5 2.9 8.5 7.4z" fill="#DCEBDD" />
      <path d="M16 16c0-5.3 3.1-8.7 8.2-8.7 0 5.3-3.1 8.7-8.2 8.7z" fill="#FBF6EC" />
    </svg>
  )
}

/* 5-day strip glyphs */
export function DayGlyph({ risk }: { risk: 'safe' | 'watch' | 'danger' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[26px]">
      {risk === 'safe' && <circle cx="12" cy="12" r="6" fill="#E8B931" />}
      {risk === 'watch' && (
        <>
          <circle cx="15" cy="9" r="4.5" fill="#E8B931" />
          <path d="M5 16h11a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.5 1.5A2.8 2.8 0 0 0 5 16z" fill="#9AA9A5" />
          <rect x="4" y="18.5" width="14" height="2" rx="1" fill="#9AA9A5" />
        </>
      )}
      {risk === 'danger' && (
        <>
          <path d="M5 13h12a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.5 1.5A2.8 2.8 0 0 0 5 13z" fill="#4D666B" />
          <path d="M8 16l-1.5 4M12 16l-1.5 4M16 16l-1.5 4" stroke="#1F5F6B" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

/* Camera viewfinder: blurred field background + framed potato leaf with lesions. */
export function ViewfinderBackdrop() {
  return (
    <svg aria-hidden="true" viewBox="0 0 366 540" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <ellipse cx="40" cy="80" rx="90" ry="60" fill="#26341C" />
      <ellipse cx="320" cy="140" rx="110" ry="70" fill="#2A3A1F" />
      <ellipse cx="60" cy="420" rx="120" ry="80" fill="#2B2219" />
      <ellipse cx="330" cy="470" rx="120" ry="90" fill="#33271C" />
      <rect x="0" y="500" width="366" height="40" fill="#2B2219" />
    </svg>
  )
}

/* Just the dashed leaf frame from ViewfinderLeaf, drawn over the live camera. */
export function ViewfinderOutline({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 300 380" className={className}>
      <path d="M150 0 C 262 40 302 205 262 330 C 222 382 78 382 38 330 C -2 205 38 40 150 0 Z" fill="none" stroke="#E8B931" strokeWidth="3" strokeDasharray="11 8" strokeLinecap="round" />
    </svg>
  )
}

export function ViewfinderLeaf({ className = '' }: { className?: string }) {
  return (
    <svg role="img" aria-label="ক্যামেরায় একটি আলুর পাতা, পাতায় বাদামি দাগ" viewBox="0 0 300 380" className={className}>
      <path d="M150 0 C 262 40 302 205 262 330 C 222 382 78 382 38 330 C -2 205 38 40 150 0 Z" fill="none" stroke="#E8B931" strokeWidth="3" strokeDasharray="11 8" strokeLinecap="round" />
      <path d="M150 372 C 150 300 148 200 150 92" stroke="#3B6E2F" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M150 18 C 194 36 200 112 150 142 C 100 112 106 36 150 18 Z" fill="#4E8A3E" />
      <path d="M150 30 V 136" stroke="#3B6E2F" strokeWidth="2" />
      <path d="M148 160 C 120 120 52 122 34 150 C 56 184 120 190 148 160 Z" fill="#558F43" />
      <path d="M152 160 C 180 120 248 122 266 150 C 244 184 180 190 152 160 Z" fill="#4E8A3E" />
      <path d="M148 240 C 122 206 64 206 46 232 C 66 262 122 266 148 240 Z" fill="#4E8A3E" />
      <path d="M152 240 C 178 206 236 206 254 232 C 234 262 178 266 152 240 Z" fill="#558F43" />
      <path d="M148 312 C 130 288 92 288 80 306 C 94 326 130 330 148 312 Z" fill="#558F43" />
      <path d="M152 312 C 170 288 208 288 220 306 C 206 326 170 330 152 312 Z" fill="#4E8A3E" />
      <path d="M146 160 L 40 151 M154 160 L 260 151 M146 240 L 52 232 M154 240 L 248 232" stroke="#3B6E2F" strokeWidth="1.6" />
      <ellipse cx="168" cy="72" rx="20" ry="16" fill="#A3B25A" />
      <path d="M156 66 C 162 56 180 58 182 70 C 186 82 170 88 162 84 C 154 80 152 72 156 66 Z" fill="#5B3A21" />
      <ellipse cx="84" cy="150" rx="17" ry="13" fill="#A3B25A" />
      <path d="M74 146 C 80 138 94 140 95 150 C 96 158 84 162 78 158 C 72 155 71 150 74 146 Z" fill="#5B3A21" />
      <ellipse cx="214" cy="234" rx="15" ry="12" fill="#A3B25A" />
      <path d="M206 230 C 210 223 222 225 223 234 C 224 241 214 244 209 241 C 204 238 203 234 206 230 Z" fill="#5B3A21" />
    </svg>
  )
}

/* The farmer's photo thumbnail on the uncertain-result screen. */
export function PhotoLeaf() {
  return (
    <svg role="img" aria-label="আপনার তোলা পাতার ছবি" viewBox="0 0 60 70" className="h-[70px] w-[60px]">
      <path d="M30 4 C 50 14 52 46 30 62 C 8 46 10 14 30 4 Z" fill="#4E8A3E" />
      <path d="M30 10 V 60" stroke="#3B6E2F" strokeWidth="1.5" />
      <ellipse cx="36" cy="26" rx="9" ry="7" fill="#A3B25A" />
      <path d="M31 24 C 33 19 41 20 42 26 C 43 31 36 33 33 31 C 30 29 30 26 31 24 Z" fill="#5B3A21" />
      <ellipse cx="22" cy="44" rx="6" ry="5" fill="#A3B25A" />
      <path d="M19 43 C 20 40 25 40 26 44 C 26 47 22 48 20 47 C 18 46 18 44 19 43 Z" fill="#5B3A21" />
    </svg>
  )
}

/* Reference thumbnails for each class the model can name (by crop and class id); other ids get a plain leaf. */
export function CandidateThumb({ crop, id, className = 'size-14' }: { crop: CropId; id: string; className?: string }) {
  if (crop === 'paddy') {
    return (
      <svg aria-hidden="true" viewBox="0 -15 150 150" className={`${className} shrink-0 rounded-[14px] bg-[#EEF3E6]`}>
        <RiceArt kind={PADDY_THUMB[id] ?? 'riceClean'} />
      </svg>
    )
  }
  if (crop === 'brinjal') {
    return (
      <svg aria-hidden="true" viewBox="0 -15 150 150" className={`${className} shrink-0 rounded-[14px] bg-[#EEF3E6]`}>
        <BrinjalArt kind={BRINJAL_THUMB[id] ?? 'brinjalClean'} />
      </svg>
    )
  }
  if (crop === 'mango') {
    return (
      <svg aria-hidden="true" viewBox="0 -15 150 150" className={`${className} shrink-0 rounded-[14px] bg-[#EEF3E6]`}>
        <MangoArt kind={MANGO_THUMB[id] ?? 'mangoClean'} />
      </svg>
    )
  }
  if (crop === 'maize') {
    return (
      <svg aria-hidden="true" viewBox="0 -15 150 150" className={`${className} shrink-0 rounded-[14px] bg-[#EEF3E6]`}>
        <MaizeArt kind={MAIZE_THUMB[id] ?? 'maizeClean'} />
      </svg>
    )
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 56 56" className={`${className} shrink-0 rounded-[14px] bg-[#EEF3E6]`}>
      {id === 'late_blight' && (
        <>
          <path d="M6 44 C 10 16 38 6 50 8 C 50 32 36 50 6 44 Z" fill="#4E8A3E" />
          <ellipse cx="30" cy="27" rx="11" ry="9" fill="#A3B25A" />
          <path d="M23 25 C 26 18 36 19 37 27 C 38 33 30 35 26 33 C 22 31 21 28 23 25 Z" fill="#4A2E1A" />
        </>
      )}
      {id === 'early_blight' && (
        <>
          <path d="M6 44 C 10 16 38 6 50 8 C 50 32 36 50 6 44 Z" fill="#4E8A3E" />
          <circle cx="29" cy="28" r="10" fill="#7A5434" />
          <circle cx="29" cy="28" r="7" fill="none" stroke="#3E2817" strokeWidth="1.6" />
          <circle cx="29" cy="28" r="3.5" fill="none" stroke="#3E2817" strokeWidth="1.6" />
        </>
      )}
      {id !== 'late_blight' && id !== 'early_blight' && (
        <>
          <path d="M6 44 C 10 16 38 6 50 8 C 50 32 36 50 6 44 Z" fill="#4E8A3E" />
          <path d="M8 43 L 46 11" stroke="#3B6E2F" strokeWidth="1.5" />
        </>
      )}
    </svg>
  )
}

type RiceKind = Extract<AnswerArtKind, `rice${string}`>

const PADDY_THUMB: Record<string, RiceKind> = {
  blast: 'riceEye',
  brown_spot: 'riceRound',
  bacterial_leaf_blight: 'riceTipDry',
  tungro: 'riceStunted',
  sheath_blight: 'riceSheath',
  healthy: 'riceClean',
}

// A rice blade running from the bottom left to its tip at the top right of a 150 × 120 box.
const RICE_BLADE = 'M6 106 Q 70 58 146 6 Q 88 72 22 118 Z'
// A point `t` of the way along the blade's midrib, and the blade's angle there.
const along = (t: number): [number, number] => [14 + 132 * t, 112 - 106 * t]
const BLADE_ANGLE = -39

function RiceArt({ kind }: { kind: RiceKind }) {
  switch (kind) {
    case 'riceClean':
      return <path d={RICE_BLADE} fill="#4E8A3E" />
    case 'riceSpots':
      return (
        <>
          <path d={RICE_BLADE} fill="#4E8A3E" />
          <path d="M146 6 Q 128 22 112 36 Q 124 20 146 6 Z" fill="#E3C873" />
          {[0.3, 0.45, 0.6].map((t) => {
            const [x, y] = along(t)
            return <circle key={t} cx={x} cy={y} r="4" fill="#7A4A22" />
          })}
        </>
      )
    case 'riceEye':
      return (
        <>
          <path d={RICE_BLADE} fill="#4E8A3E" />
          {[0.32, 0.6].map((t) => {
            const [x, y] = along(t)
            return (
              <ellipse
                key={t}
                cx={x}
                cy={y}
                rx="15"
                ry="5"
                transform={`rotate(${BLADE_ANGLE} ${x} ${y})`}
                fill="#C9C3B3"
                stroke="#6B3E1E"
                strokeWidth="2"
              />
            )
          })}
        </>
      )
    case 'riceRound':
      return (
        <>
          <path d={RICE_BLADE} fill="#4E8A3E" />
          {[0.22, 0.34, 0.47, 0.58, 0.7].map((t, i) => {
            const [x, y] = along(t)
            return (
              <g key={t}>
                <circle cx={x + (i % 2 ? 2 : -2)} cy={y} r="4.5" fill="#8A4B23" />
                <circle cx={x + (i % 2 ? 2 : -2)} cy={y} r="1.8" fill="#C7A27A" />
              </g>
            )
          })}
        </>
      )
    case 'riceTipDry':
      return (
        <>
          <path d={RICE_BLADE} fill="#4E8A3E" />
          {/* Straw-coloured from the tip down along the edge, with a wavy front. */}
          <path d="M146 6 Q 110 30 84 50 Q 92 54 86 60 Q 108 44 146 6 Z" fill="#E6D9A2" />
          <path d="M146 6 Q 104 34 70 60 Q 82 52 98 44 Q 120 26 146 6 Z" fill="#D9C37A" />
        </>
      )
    case 'riceStunted':
    case 'riceTall': {
      const short = kind === 'riceStunted'
      const top = short ? 62 : 14
      const fill = short ? '#E0A23B' : '#4E8A3E'
      return (
        <>
          <rect x="0" y="104" width="150" height="16" fill="#9BB7C4" />
          {[-26, -12, 0, 12, 26].map((dx) => (
            <path key={dx} d={`M75 108 Q ${75 + dx * 0.6} ${(108 + top) / 2} ${75 + dx * 1.6} ${top}`} stroke={fill} strokeWidth="5" fill="none" strokeLinecap="round" />
          ))}
          {short && <path d="M20 22 H 130" stroke="#6E8E5A" strokeWidth="2" strokeDasharray="5 5" />}
        </>
      )
    }
    case 'riceSheath':
    case 'riceSheathClean':
      return (
        <>
          <rect x="0" y="92" width="150" height="28" fill="#9BB7C4" />
          {[56, 75, 94].map((x) => (
            <rect key={x} x={x - 6} y="6" width="12" height="108" rx="6" fill="#5F9548" />
          ))}
          {kind === 'riceSheath' &&
            [
              [56, 74],
              [75, 60],
              [94, 78],
            ].map(([x, y]) => (
              <ellipse key={x} cx={x} cy={y} rx="7" ry="13" fill="#A9B39A" stroke="#6B3E1E" strokeWidth="2" />
            ))}
        </>
      )
  }
}

type BrinjalKind = Extract<AnswerArtKind, `brinjal${string}`>

const BRINJAL_THUMB: Record<string, BrinjalKind> = {
  phomopsis_blight: 'brinjalDots',
  shoot_fruit_borer: 'brinjalBored',
  alternaria_leaf_spot: 'brinjalRings',
  cercospora_leaf_spot: 'brinjalGrey',
  powdery_mildew: 'brinjalPowder',
  mosaic_virus: 'brinjalMosaic',
  healthy: 'brinjalClean',
}

// A broad brinjal leaf with a wavy edge, stalk at the bottom left, in a 150 × 120 box.
const BRINJAL_LEAF =
  'M16 108 C 10 84 22 58 42 44 C 50 30 70 24 84 24 C 96 14 118 12 140 12 C 140 30 134 44 124 54 C 126 70 114 86 98 92 C 88 104 62 112 16 108 Z'
const BRINJAL_RIB = 'M16 108 Q 70 70 138 14'
const BRINJAL_SPOTS: [number, number, number][] = [
  [58, 66, 11], [92, 46, 9], [86, 80, 8],
]

function BrinjalLeaf({ fill = '#4E8A3E' }: { fill?: string }) {
  return (
    <>
      <path d={BRINJAL_LEAF} fill={fill} />
      <path d={BRINJAL_RIB} stroke="#3B6E2F" strokeWidth="2" fill="none" />
    </>
  )
}

// A shoot (upright, or its tip wilted and drooping) beside a purple fruit hanging from its green cap,
// whole or with a bore hole and droppings.
function BrinjalFruit({ bored }: { bored: boolean }) {
  const shoot = bored ? '#B9A46A' : '#4E8A3E'
  return (
    <>
      <path d="M36 116 V 40" stroke="#4E8A3E" strokeWidth="5" strokeLinecap="round" />
      <path d="M36 70 C 20 64 12 54 14 46 C 26 48 34 58 36 70 Z" fill="#4E8A3E" />
      <path d="M36 86 C 52 80 60 70 58 62 C 46 64 38 74 36 86 Z" fill="#4E8A3E" />
      {bored ? (
        <path d="M36 42 Q 38 22 26 16 Q 16 14 14 26" stroke={shoot} strokeWidth="5" fill="none" strokeLinecap="round" />
      ) : (
        <>
          <path d="M36 42 Q 36 22 38 10" stroke={shoot} strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M38 22 C 48 16 54 8 52 2 C 44 6 38 14 38 22 Z" fill={shoot} />
        </>
      )}
      <path d="M104 2 V 26" stroke="#4E8A3E" strokeWidth="5" strokeLinecap="round" />
      <path d="M104 26 C 128 28 134 60 130 86 C 126 112 82 112 78 86 C 74 60 80 28 104 26 Z" fill="#5B2A6E" />
      <path d="M86 32 L 104 22 L 122 32 L 116 44 L 104 38 L 92 44 Z" fill="#4E8A3E" />
      {bored && (
        <>
          <circle cx="112" cy="70" r="5" fill="#1E1208" />
          <circle cx="118" cy="82" r="2.2" fill="#9A6A3A" />
          <circle cx="110" cy="84" r="2" fill="#9A6A3A" />
          <circle cx="104" cy="78" r="1.8" fill="#9A6A3A" />
        </>
      )}
    </>
  )
}

function BrinjalArt({ kind }: { kind: BrinjalKind }) {
  switch (kind) {
    case 'brinjalClean':
      return <BrinjalLeaf />
    case 'brinjalSpots':
      return (
        <>
          <BrinjalLeaf />
          {BRINJAL_SPOTS.map(([cx, cy, r]) => (
            <circle key={cx} cx={cx} cy={cy} r={r * 0.8} fill="#7A4A22" />
          ))}
          <circle cx="112" cy="30" r="5" fill="#F4F4EE" />
        </>
      )
    case 'brinjalPlainSpot':
    case 'brinjalDots':
      return (
        <>
          <BrinjalLeaf />
          {BRINJAL_SPOTS.map(([cx, cy, r]) => (
            <g key={cx}>
              <circle cx={cx} cy={cy} r={r} fill="#8A5A32" />
              {kind === 'brinjalDots' &&
                [-0.45, 0, 0.45].flatMap((dx) =>
                  [-0.4, 0.35].map((dy) => <circle key={`${dx}${dy}`} cx={cx + dx * r} cy={cy + dy * r} r="1.6" fill="#140C06" />),
                )}
            </g>
          ))}
        </>
      )
    case 'brinjalRings':
      return (
        <>
          <BrinjalLeaf />
          <circle cx="72" cy="62" r="20" fill="#7A5434" />
          {[14, 8, 3].map((r) => (
            <circle key={r} cx="72" cy="62" r={r} fill="none" stroke="#3E2817" strokeWidth="1.8" />
          ))}
        </>
      )
    case 'brinjalGrey':
      return (
        <>
          <BrinjalLeaf />
          {[
            'M44 60 L 58 52 L 66 62 L 60 74 L 46 72 Z',
            'M86 40 L 100 36 L 104 48 L 92 54 Z',
            'M82 74 L 96 70 L 100 82 L 86 86 Z',
          ].map((d) => (
            <g key={d}>
              <path d={d} fill="#B08A4A" />
              <path d={d} fill="#8F8F8A" opacity="0.65" transform="translate(1 1) scale(0.98)" />
            </g>
          ))}
        </>
      )
    case 'brinjalPowder':
      return (
        <>
          <BrinjalLeaf />
          <g fill="#F4F4EE" opacity="0.9">
            {[[52, 70, 14], [80, 50, 12], [104, 34, 9], [90, 78, 10], [66, 88, 8]].map(([cx, cy, r]) => (
              <circle key={cx} cx={cx} cy={cy} r={r} />
            ))}
          </g>
        </>
      )
    case 'brinjalMosaic':
      return (
        <>
          <BrinjalLeaf fill="#3F7A32" />
          <g fill="#A9CB6E">
            <path d="M40 74 C 48 60 64 62 66 74 C 62 86 46 88 40 74 Z" />
            <path d="M78 40 C 88 30 104 34 102 46 C 98 56 82 54 78 40 Z" />
            <path d="M84 78 C 92 70 106 72 104 82 C 98 90 86 90 84 78 Z" />
            <path d="M112 22 C 120 18 130 22 126 30 C 120 36 112 32 112 22 Z" />
          </g>
        </>
      )
    case 'brinjalBored':
    case 'brinjalSound':
      return <BrinjalFruit bored={kind === 'brinjalBored'} />
  }
}

type MaizeKind = Extract<AnswerArtKind, `maize${string}`>

const MAIZE_THUMB: Record<string, MaizeKind> = {
  fall_armyworm: 'maizeEaten',
  leaf_blight: 'maizeCigar',
  gray_leaf_spot: 'maizeBoxes',
  common_rust: 'maizePustules',
  bacterial_leaf_streak: 'maizeStreak',
  healthy: 'maizeClean',
}

// A broad maize blade lying across a 150 × 120 box, base at the left, tip at the right, with the
// midrib and parallel veins: grey leaf spot and the streaks sit between them.
const MAIZE_BLADE = 'M4 46 C 40 30 100 32 146 58 C 100 82 40 92 4 76 Z'
const MAIZE_VEINS = ['M4 61 C 50 61 100 59 146 58', 'M6 53 C 50 46 100 47 140 56', 'M6 69 C 50 76 100 72 140 60']
const BG = '#EEF3E6'

function MaizeLeaf() {
  return (
    <>
      <path d={MAIZE_BLADE} fill="#4E8A3E" />
      {MAIZE_VEINS.map((d, i) => (
        <path key={d} d={d} stroke="#3B6E2F" strokeWidth={i === 0 ? 2.2 : 1.2} fill="none" />
      ))}
    </>
  )
}

function MaizeArt({ kind }: { kind: MaizeKind }) {
  switch (kind) {
    case 'maizeClean':
      return <MaizeLeaf />
    case 'maizeSpots':
      return (
        <>
          <MaizeLeaf />
          <ellipse cx="48" cy="52" rx="16" ry="4.5" fill="#A88A5A" />
          {[[86, 68], [100, 50], [112, 64]].map(([cx, cy]) => (
            <circle key={cx} cx={cx} cy={cy} r="3" fill="#8A4A22" />
          ))}
          <path d="M66 66 C 70 62 76 64 76 69 C 74 73 68 72 66 66 Z" fill={BG} />
        </>
      )
    case 'maizeEaten':
      // Windowpanes (the papery skin left by young larvae), ragged holes, and droppings.
      return (
        <>
          <MaizeLeaf />
          <g fill="#DCE6B8">
            <ellipse cx="36" cy="56" rx="9" ry="4" />
            <ellipse cx="62" cy="68" rx="7" ry="3.5" />
            <ellipse cx="100" cy="52" rx="8" ry="3.5" />
          </g>
          <g fill={BG}>
            <path d="M74 46 C 80 40 90 44 88 50 C 92 54 82 58 78 54 C 72 54 70 50 74 46 Z" />
            <path d="M40 70 C 44 66 52 68 50 73 C 48 78 40 76 40 70 Z" />
            <path d="M108 66 C 112 62 120 64 118 68 C 116 72 108 71 108 66 Z" />
          </g>
          <g fill="#B08850">
            {[[82, 60], [86, 63], [79, 64], [56, 50], [60, 47]].map(([cx, cy]) => (
              <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="1.8" />
            ))}
          </g>
        </>
      )
    case 'maizePlain':
      return (
        <>
          <MaizeLeaf />
          {[[48, 56], [82, 66], [104, 54]].map(([cx, cy]) => (
            <circle key={cx} cx={cx} cy={cy} r="5" fill="#8A5A32" />
          ))}
        </>
      )
    case 'maizeCigar':
      return (
        <>
          <MaizeLeaf />
          {[[54, 52, 24, 5.5], [98, 66, 20, 5]].map(([cx, cy, rx, ry]) => (
            <g key={cx}>
              <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#B89A6A" />
              <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="#6E4E2A" strokeWidth="1.4" />
            </g>
          ))}
        </>
      )
    case 'maizeBoxes':
      return (
        <>
          <MaizeLeaf />
          <g fill="#8C7A5E">
            {[[34, 55, 14], [58, 63, 16], [80, 54, 12], [96, 63, 14], [46, 64, 12], [110, 55, 10]].map(([x, y, w]) => (
              <rect key={`${x}${y}`} x={x} y={y} width={w} height="4" />
            ))}
          </g>
        </>
      )
    case 'maizePustules':
      return (
        <>
          <MaizeLeaf />
          {[
            [30, 52], [40, 64], [48, 56], [58, 70], [64, 50], [72, 60], [80, 68], [86, 52], [94, 62], [104, 56],
            [112, 64], [52, 46], [36, 70],
          ].map(([cx, cy]) => (
            <g key={`${cx}${cy}`}>
              <ellipse cx={cx} cy={cy} rx="2.8" ry="2" fill="#9A4A1E" />
              <circle cx={cx - 0.8} cy={cy - 0.6} r="0.8" fill="#D08A4E" />
            </g>
          ))}
        </>
      )
    case 'maizeStreak':
      return (
        <>
          <MaizeLeaf />
          <g stroke="#D2B048" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.95">
            <path d="M18 57 Q 30 55 42 57 T 66 56 T 90 56" />
            <path d="M30 65 Q 42 67 54 65 T 78 66 T 102 64" />
            <path d="M60 50 Q 72 49 84 51 T 108 52" />
          </g>
        </>
      )
  }
}

type MangoKind = Extract<AnswerArtKind, `mango${string}`>

const MANGO_THUMB: Record<string, MangoKind> = {
  anthracnose: 'mangoBlotch',
  powdery_mildew: 'mangoPowder',
  bacterial_canker: 'mangoCanker',
  gall_midge: 'mangoGalls',
  die_back: 'mangoDieback',
  healthy: 'mangoClean',
}

// A long, pointed mango leaf from its stalk at the bottom left to its tip at the top right of a
// 150 × 120 box, with the midrib and a few side veins.
const MANGO_LEAF = 'M12 110 C 24 78 76 26 146 10 C 132 42 82 96 12 110 Z'
const MANGO_SIDE_VEINS = ['M40 86 L 34 70', 'M60 70 L 56 52', 'M82 54 L 80 38', 'M104 38 L 104 26', 'M48 84 L 62 88', 'M70 66 L 84 70', 'M94 48 L 106 52']

function MangoLeaf({ fill = '#3F7A32' }: { fill?: string }) {
  return (
    <>
      <path d={MANGO_LEAF} fill={fill} />
      <path d="M12 110 Q 80 62 146 10" stroke="#2F5E26" strokeWidth="2" fill="none" />
      <g stroke="#2F5E26" strokeWidth="1" fill="none">
        {MANGO_SIDE_VEINS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </>
  )
}

// A twig with leaves, its tip dried brown and the leaves there rolled (die-back), or all green.
function MangoTwig({ dry }: { dry: boolean }) {
  const leaf = (x: number, y: number, angle: number, color: string, rolled = false) => (
    <ellipse key={`${x}${y}`} cx={x} cy={y} rx={rolled ? 16 : 20} ry={rolled ? 3.5 : 6} fill={color} transform={`rotate(${angle} ${x} ${y})`} />
  )
  const top = dry ? '#8A5A32' : '#3F7A32'
  return (
    <>
      <path d="M74 118 Q 72 70 78 14" stroke={dry ? '#5B3A21' : '#6B5A3A'} strokeWidth="4" fill="none" strokeLinecap="round" />
      {dry && <path d="M78 14 Q 76 34 75 46" stroke="#2A1A10" strokeWidth="4.5" fill="none" strokeLinecap="round" />}
      {leaf(58, 96, -30, '#3F7A32')}
      {leaf(92, 88, 28, '#3F7A32')}
      {leaf(58, 66, -35, '#3F7A32')}
      {leaf(94, 58, 32, dry ? '#A07A3A' : '#3F7A32')}
      {leaf(62, 34, -40, top, dry)}
      {leaf(96, 26, 40, top, dry)}
    </>
  )
}

function MangoArt({ kind }: { kind: MangoKind }) {
  switch (kind) {
    case 'mangoClean':
      return <MangoLeaf />
    case 'mangoSpots':
      return (
        <>
          <MangoLeaf />
          {[[50, 80, 4], [84, 52, 5], [112, 32, 3.5]].map(([cx, cy, r]) => (
            <circle key={cx} cx={cx} cy={cy} r={r} fill="#4A2E1A" />
          ))}
          <ellipse cx="70" cy="66" rx="7" ry="4" fill="#F4F4EE" opacity="0.9" />
        </>
      )
    case 'mangoPlain':
      return (
        <>
          <MangoLeaf />
          {[[48, 82], [76, 60], [104, 40]].map(([cx, cy]) => (
            <circle key={cx} cx={cx} cy={cy} r="6" fill="#8A5A32" />
          ))}
        </>
      )
    case 'mangoPowder':
      return (
        <>
          <MangoLeaf fill="#5E8F48" />
          <g fill="#F4F4EE" opacity="0.92">
            {[[42, 88, 10], [66, 68, 12], [92, 48, 10], [116, 30, 8], [56, 80, 7], [80, 58, 6]].map(([cx, cy, r]) => (
              <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={r} />
            ))}
          </g>
        </>
      )
    case 'mangoCanker':
      // Small, angular black spots held between the veins, each in a yellow halo.
      return (
        <>
          <MangoLeaf />
          {[[44, 84], [58, 76], [70, 62], [88, 54], [96, 44], [112, 34], [76, 72]].map(([x, y]) => (
            <g key={`${x}${y}`}>
              <circle cx={x} cy={y} r="4.5" fill="#D8C24A" />
              <path d={`M${x - 2.5} ${y - 2} L ${x + 2} ${y - 2.5} L ${x + 2.5} ${y + 2} L ${x - 2} ${y + 2.5} Z`} fill="#140C06" />
            </g>
          ))}
        </>
      )
    case 'mangoBlotch':
      // Anthracnose: irregular brown-black patches from the tip and margin, the leaf torn there.
      return (
        <>
          <MangoLeaf />
          <path d="M146 10 C 140 24 132 34 124 40 C 118 32 114 24 120 18 C 128 14 138 10 146 10 Z" fill="#3A2414" />
          <path d="M70 90 C 64 82 70 74 80 76 C 88 80 86 90 78 92 Z" fill="#4A2E1A" />
          <path d="M96 66 C 92 60 98 54 104 58 C 108 62 104 68 98 68 Z" fill="#4A2E1A" />
          <path d="M126 30 L 132 36 L 128 40 Z" fill={BG} />
          <circle cx="76" cy="84" r="2.5" fill={BG} />
        </>
      )
    case 'mangoGalls':
      return (
        <>
          <MangoLeaf />
          {[
            [40, 88], [48, 80], [56, 84], [62, 72], [70, 76], [76, 64], [84, 58], [90, 62], [96, 50], [104, 44], [110, 38], [66, 82], [86, 48],
          ].map(([cx, cy]) => (
            <g key={`${cx}${cy}`}>
              <circle cx={cx} cy={cy} r="3" fill="#7A8A3A" />
              <circle cx={cx - 0.8} cy={cy - 0.8} r="1.2" fill="#B8C46A" />
            </g>
          ))}
        </>
      )
    case 'mangoDieback':
    case 'mangoTwig':
      return <MangoTwig dry={kind === 'mangoDieback'} />
  }
}

const ANSWER_LEAF = 'M10 104 C 20 34 100 12 142 14 C 142 72 100 114 10 104 Z'
const ANSWER_LESION = 'M52 60 C 56 40 90 36 102 52 C 112 66 96 82 78 80 C 62 82 48 74 52 60 Z'
const SPORE_DOTS: [number, number, number][] = [
  [50, 56, 5], [56, 44, 5.5], [68, 36, 5], [84, 34, 5.5], [98, 40, 5], [106, 54, 5.5],
  [104, 68, 5], [94, 80, 5.5], [78, 86, 5], [62, 82, 5.5], [50, 70, 5],
]

/* Picture answers for the narrowing questions. */
export function AnswerArt({ kind }: { kind: AnswerArtKind }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 150 120" className="h-[124px] w-full rounded-[14px] bg-[#EEF3E6]">
      {kind.startsWith('rice') && <RiceArt kind={kind as RiceKind} />}
      {kind.startsWith('brinjal') && <BrinjalArt kind={kind as BrinjalKind} />}
      {kind.startsWith('maize') && <MaizeArt kind={kind as MaizeKind} />}
      {kind.startsWith('mango') && <MangoArt kind={kind as MangoKind} />}
      {kind === 'rings' && (
        <>
          <path d={ANSWER_LEAF} fill="#4E8A3E" />
          <circle cx="78" cy="62" r="27" fill="#7A5434" />
          {[20, 13, 6].map((r) => (
            <circle key={r} cx="78" cy="62" r={r} fill="none" stroke="#3E2817" strokeWidth="2" />
          ))}
        </>
      )}
      {kind === 'plain' && (
        <>
          <path d={ANSWER_LEAF} fill="#4E8A3E" />
          <ellipse cx="80" cy="60" rx="34" ry="26" fill="#A3B25A" />
          <path d="M54 58 C 58 40 88 36 100 50 C 110 64 96 80 80 78 C 64 80 50 72 54 58 Z" fill="#4A2E1A" />
        </>
      )}
      {(kind === 'spores' || kind === 'noSpores') && (
        <>
          <path d={ANSWER_LEAF} fill="#8DB86E" />
          <path d={ANSWER_LESION} fill="#6B4A30" />
          {kind === 'spores' && (
            <g fill="#FFFFFF">
              {SPORE_DOTS.map(([cx, cy, r]) => (
                <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
              ))}
            </g>
          )}
        </>
      )}
    </svg>
  )
}

/* Magnifier over an unfamiliar leaf for the "can't identify" screen. */
export function UnknownArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 220 190" className="h-[190px] w-[220px]">
      <circle cx="110" cy="95" r="88" fill="#EFE6D4" />
      <circle cx="110" cy="95" r="78" fill="none" stroke="#C4A979" strokeWidth="2" strokeDasharray="7 6" />
      <path d="M96 30 C 140 46 146 116 96 150 C 46 116 52 46 96 30 Z" fill="#6E9A45" />
      <path d="M96 40 V 146" stroke="#4E7A35" strokeWidth="2" />
      <circle cx="84" cy="74" r="7" fill="#8B7FA6" />
      <circle cx="108" cy="96" r="5" fill="#8B7FA6" />
      <circle cx="86" cy="118" r="6" fill="#8B7FA6" />
      <circle cx="112" cy="66" r="4" fill="#8B7FA6" />
      <circle cx="148" cy="122" r="30" fill="#FBF6EC" stroke="#2B1E16" strokeWidth="7" />
      <path d="M170 144 L 192 166" stroke="#2B1E16" strokeWidth="10" strokeLinecap="round" />
      <path d="M139 113 a 9 9 0 0 1 17 3 c 0 6 -8 7 -8 13" fill="none" stroke="#C2412D" strokeWidth="5" strokeLinecap="round" />
      <circle cx="148" cy="137" r="3.2" fill="#C2412D" />
    </svg>
  )
}
