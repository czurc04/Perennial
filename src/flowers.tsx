import { BLOOM, BUD } from './goals'
import type { Area } from './types'

export const KINDS = { Health: 'lily', School: 'lupine', Money: 'poppy', Mind: 'daisy', People: 'tulip', Fun: 'cosmos' } as const satisfies Record<Area, string>

/** Back petals, front petals, centre. */
const COLORS: Record<Area, [string, string, string]> = {
  Health: ['#d9849a', '#f3bcc6', '#6d1a44'],
  School: ['#7d4f92', '#b07cbd', '#e2bfe4'],
  Money: ['#d95f3f', '#f19272', '#3f1029'],
  Mind: ['#f0dfc0', '#fffaf0', '#cf9a1c'],
  People: ['#8d1f4c', '#bd3f6e', '#df7f9f'],
  Fun: ['#c9508a', '#e681ac', '#e9c23f'],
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
  if (p > 0.3) leaf += petal(59, 194 - height * 0.4, 52, 30, 7) + petal(59, 194 - height * 0.52, -52, 28, 7)

  const kind = KINDS[area]
  const k = 0.75 + (p - BLOOM) * 0.8
  if (p < BUD) {
    leaf += petal(x, y + 2, 0, 12, 4)
  } else if (kind === 'lupine') {
    const rows = Math.round(4 + 10 * p)
    for (let r = 0; r < rows; r++) {
      const yy = y + 44 - r * 6.4
      const w = 13 * (1 - r / (rows + 2))
      back += dot(x - w, yy, 4.6) + dot(x + w, yy, 4.6)
      front += dot(x - w / 2.4, yy - 2, 4.4) + dot(x + w / 2.4, yy - 2, 4.4)
      if (r % 2) centre += dot(x, yy - 3, 2)
    }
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
  } else if (kind === 'cosmos') {
    back = ring(4, (i) => petal(x, y, i * 90 + 45, 44 * k, 17 * k))
    front = ring(4, (i) => petal(x, y, i * 90, 44 * k, 17 * k))
    centre = dot(x, y, 6)
  } else {
    back = petal(x, y + 10, -22, 56 * k, 18 * k) + petal(x, y + 10, 22, 56 * k, 18 * k)
    front = petal(x, y + 10, 0, 54 * k, 19 * k)
  }
  return { stem: `M60 194Q${round(56 + p * 4)} ${round(194 - height / 2)} 60 ${round(y)}`, leaf, back, front, centre }
}

export function Flower({ area, p, label, ground }: { area: Area; p: number; label?: string; ground?: boolean }) {
  const s = shapes(area, p)
  const [back, front, centre] = COLORS[area]
  return (
    <svg className="flower" viewBox="0 0 120 200" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {ground && <path d="M-300 192Q60 180 420 192V240H-300Z" fill="#8a9150" />}
      <path d={s.stem} stroke="#4c5729" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d={s.leaf} fill="#59652f" />
      <path d={s.back} fill={back} />
      <path d={s.front} fill={front} />
      <path d={s.centre} fill={centre} />
    </svg>
  )
}
