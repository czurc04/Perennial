import { BLOOM, BUD } from './goals'
import type { Area } from './types'

export const KINDS = { Health: 'lily', School: 'lily of the valley', Money: 'poppy', Mind: 'daisy', People: 'tulip', Fun: 'lavender' } as const satisfies Record<Area, string>

/** Back petals, front petals, centre. */
const COLORS: Record<Area, [string, string, string]> = {
  Health: ['#d9849a', '#f3bcc6', '#6d1a44'],
  School: ['#e6e6cf', '#fffdf6', '#c3c795'],
  Money: ['#d95f3f', '#f19272', '#3f1029'],
  Mind: ['#f0dfc0', '#fffaf0', '#cf9a1c'],
  People: ['#8d1f4c', '#bd3f6e', '#df7f9f'],
  Fun: ['#6f569c', '#957cc4', '#c6b3e6'],
}

const round = (n: number) => Math.round(n * 10) / 10

/** One petal from a base point. The angle is in degrees, with 0 pointing up. */
export function petal(x: number, y: number, degrees: number, length: number, width: number): string {
  const a = (degrees * Math.PI) / 180
  const s = Math.sin(a)
  const c = Math.cos(a)
  const at = (l: number, o: number) => `${round(x + s * l + c * o)} ${round(y - c * l + s * o)}`
  return `M${at(0, 0)}C${at(length * 0.3, -width)} ${at(length * 0.75, -width)} ${at(length, 0)}C${at(length * 0.75, width)} ${at(length * 0.3, width)} ${at(0, 0)}Z`
}

const dot = (x: number, y: number, r: number) =>
  `M${round(x - r)} ${round(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`

/** A small hanging bell with a scalloped rim. */
const bell = (x: number, y: number, r: number) =>
  `M${round(x - r)} ${round(y + r * 1.6)}C${round(x - r * 0.9)} ${round(y + r * 0.6)} ${round(x - r * 0.9)} ${round(y)} ${round(x)} ${round(y)}` +
  `C${round(x + r * 0.9)} ${round(y)} ${round(x + r * 0.9)} ${round(y + r * 0.6)} ${round(x + r)} ${round(y + r * 1.6)}` +
  `Q${round(x + r * 0.6)} ${round(y + r * 2)} ${round(x + r * 0.33)} ${round(y + r * 1.6)}Q${round(x)} ${round(y + r * 2.1)} ${round(x - r * 0.33)} ${round(y + r * 1.6)}Q${round(x - r * 0.6)} ${round(y + r * 2)} ${round(x - r)} ${round(y + r * 1.6)}Z`

const ring = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('')

/** Draws a flower at a point in its life, from 0 (just planted) to 1 (full bloom). */
export function shapes(area: Area, p: number) {
  const height = 14 + 126 * Math.min(1, p)
  const x = 60
  const y = 194 - height
  let leaf = petal(60, 192, -42, 18 + 34 * p, 6 + 4 * p) + petal(60, 192, 42, 16 + 32 * p, 6 + 4 * p)
  let back = ''
  let front = ''
  let centre = ''
  let arc = ''
  if (p > 0.3) leaf += petal(59, 194 - height * 0.4, 52, 30, 7) + petal(59, 194 - height * 0.52, -52, 28, 7)

  const kind = KINDS[area]
  const k = 0.75 + (p - BLOOM) * 0.8
  if (p < BUD) {
    leaf += petal(x, y + 2, 0, 12, 4)
  } else if (kind === 'lavender') {
    // Little buds in separate rings up the stem, more of them as it grows.
    const rings = Math.round(3 + 4 * p)
    for (let r = 0; r < rings; r++) {
      const yy = y + 52 - r * 11
      const size = 1 - r / (rings + 4)
      back += [-62, 62, -20, 20].map((d) => petal(x, yy + 3, d, 17 * size, 4.6 * size)).join('')
      front += [-40, 40, 0].map((d) => petal(x, yy, d, 16 * size, 4.4 * size)).join('')
      centre += dot(x - 6 * size, yy - 6 * size, 1.5) + dot(x + 6 * size, yy - 6 * size, 1.5)
    }
  } else if (kind === 'lily of the valley') {
    // White bells hanging from an arching stem, with two broad leaves.
    const bells = Math.round(3 + 3 * p)
    // A curve that climbs from the stem, then bends over to the right.
    const [y0, y1, y2, y3] = [y + 66, y + 8, y - 12, y + 18]
    const arch = (t: number): [number, number] => {
      const u = 1 - t
      const mix = (a: number, b: number, c: number, d: number) =>
        u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
      return [mix(60, 58, 74, 102), mix(y0, y1, y2, y3)]
    }
    arc = `M60 ${round(y0)}C58 ${round(y1)} 74 ${round(y2)} 102 ${round(y3)}`
    for (let i = 0; i < bells; i++) {
      const t = 1 - (0.82 * i) / (bells - 1)
      const [bx, by] = arch(t)
      const side = i === 0 ? 0 : i % 2 ? 1 : -1
      const cx = bx + side * 8
      const size = 5 + (2.4 * i) / (bells - 1)
      arc += `M${round(bx)} ${round(by)}Q${round(cx)} ${round(by - 2)} ${round(cx)} ${round(by + 5)}`
      back += bell(cx, by + 4, size)
      front += bell(cx - 0.8, by + 4, size * 0.82)
    }
    leaf = petal(60, 193, -24, 62 + 44 * p, 13) + petal(60, 193, 26, 52 + 34 * p, 12)
  } else if (p < BLOOM) {
    back = petal(x, y + 6, -12, 34, 10) + petal(x, y + 6, 12, 34, 10)
    front = petal(x, y + 6, 0, 36, 9)
    leaf += petal(x, y + 8, -24, 15, 4) + petal(x, y + 8, 24, 15, 4)
  } else if (kind === 'lily') {
    back = ring(3, (i) => petal(x, y, i * 120 + 60, 48 * k, 13 * k))
    front = ring(3, (i) => petal(x, y, i * 120, 50 * k, 15 * k))
    centre = ring(6, (i) => {
      const a = ((i * 60 + 30) * Math.PI) / 180
      return dot(x + Math.sin(a) * 15 * k, y - Math.cos(a) * 15 * k, 2.2)
    })
  } else if (kind === 'poppy') {
    back = ring(4, (i) => petal(x, y, i * 90 + 45, 42 * k, 32 * k))
    front = ring(4, (i) => petal(x, y, i * 90, 36 * k, 26 * k))
    centre = dot(x, y, 7) + ring(10, (i) => dot(x + Math.sin(i * 0.628) * 12, y - Math.cos(i * 0.628) * 12, 1.4))
  } else if (kind === 'daisy') {
    back = ring(12, (i) => petal(x, y, i * 30 + 15, 40 * k, 7 * k))
    front = ring(12, (i) => petal(x, y, i * 30, 40 * k, 7 * k))
    centre = dot(x, y, 9)
  } else {
    back = petal(x, y + 10, -22, 56 * k, 18 * k) + petal(x, y + 10, 22, 56 * k, 18 * k)
    front = petal(x, y + 10, 0, 54 * k, 19 * k)
  }
  const top = arc ? y + 66 : y
  return { stem: `M60 194Q${round(56 + p * 4)} ${round(194 - height / 2)} 60 ${round(top)}`, arc, leaf, back, front, centre }
}

export function Flower({ area, p, label, ground }: { area: Area; p: number; label?: string; ground?: boolean }) {
  const s = shapes(area, p)
  const [back, front, centre] = COLORS[area]
  return (
    <svg className="flower" viewBox="0 0 120 200" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {ground && <path d="M-300 192Q60 180 420 192V240H-300Z" fill="#8a9150" />}
      <path d={s.stem} stroke="#4c5729" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d={s.leaf} fill="#59652f" />
      <path d={s.arc} stroke="#4c5729" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d={s.back} fill={back} />
      <path d={s.front} fill={front} />
      <path d={s.centre} fill={centre} />
    </svg>
  )
}

/** The flower for a part of life, as a title. */
export const flowerName = (area: Area) => KINDS[area][0].toUpperCase() + KINDS[area].slice(1)
