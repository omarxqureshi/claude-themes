import { n } from '../../hooks/drawing'

// The two shapes Galaxy is made of, which the scene and the strip both draw.

/** A star folded from paper, around 0 0: its outline, and the half of each point that is in shade. */
export function foldedStar(radius: number): { outline: string; shade: string } {
  const corner = (i: number) => {
    const turn = (i * Math.PI) / 5 - Math.PI / 2
    const out = i % 2 === 0 ? radius : radius * 0.5

    return `${n(out * Math.cos(turn))} ${n(out * Math.sin(turn))}`
  }
  const points = [0, 2, 4, 6, 8]

  return {
    outline: `M${Array.from({ length: 10 }, (_, i) => corner(i)).join('L')}Z`,
    shade: points.map(i => `M0 0L${corner(i)}L${corner(i + 1)}Z`).join(''),
  }
}

/** A sparkle with four thin points. */
export function sparkle(x: number, y: number, radius: number): string {
  const waist = radius * 0.14
  const arm = (dx: number, dy: number, toX: number, toY: number) => `Q${n(x + dx)} ${n(y + dy)} ${n(x + toX)} ${n(y + toY)}`

  return `M${n(x)} ${n(y - radius)}${arm(waist, -waist, radius, 0)}${arm(waist, waist, 0, radius)}${arm(-waist, waist, -radius, 0)}${arm(-waist, -waist, 0, -radius)}Z`
}
