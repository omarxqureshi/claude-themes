import { makeColors } from '../../hooks/make-colors.js'

// Rainy City: a dark room at night, looking across the water at New York.
//
// This is the still picture: the room, the city, the lamp and the cat. The app draws
// it once and keeps it, so it can afford soft blurs and a lot of windows. All that
// moves is drawn over it by `motion.ts`, which uses the same measurements, so a
// change to the window, the lamp, the cat or the mug here may need one there too.
//
// Behind the words everything stays dim: muted text needs 4.5:1.
// `node tools/contrast.mjs rainy-city` measures it.

const WIDTH = 1600
const HEIGHT = 1000

/** The window, lined up on the chat column with the sidebar open. */
const VIEW = { top: 92, sill: 797, shore: 690 }
/** The panes of glass. The first is behind the sidebar, the third behind the chat. */
const PANES = [[36, 284], [306, 452], [474, 1425], [1446, 1577]] as const
/** Where the words are. */
const CHAT = { left: 474, right: 1425 }

/** The same picture every time, from a seed. */
function random(seed: number): () => number {
  let state = seed

  return () => {
    state = (state * 1103515245 + 12345) % 2147483648

    return state / 2147483648
  }
}

const n = (value: number) => String(Math.round(value * 10) / 10)
const box = (x: number, y: number, width: number, height: number, fill: string, more = '') =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" fill="${fill}"${more}/>`
const stop = (at: number, color: string, opacity = 1) =>
  `<stop offset="${at}" stop-color="${color}"${opacity === 1 ? '' : ` stop-opacity="${opacity}"`}/>`
const down = (id: string, from: number, to: number, stops: string) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${from}" x2="0" y2="${to}">${stops}</linearGradient>`
const across = (id: string, from: number, to: number, stops: string) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${from}" y1="0" x2="${to}" y2="0">${stops}</linearGradient>`
const glow = (id: string, color: string, core: number) =>
  `<radialGradient id="${id}">${stop(0, color, core)}${stop(0.25, color, core * 0.5)}${stop(0.6, color, core * 0.12)}${stop(1, color, 0)}</radialGradient>`

/** Many small marks of one color in one path, each written from the last to keep it short. */
class Marks {
  private d = ''
  private x = 0
  private y = 0

  add(x: number, y: number, length: number): void {
    const right = Math.round(x) - this.x
    const drop = Math.round(y) - this.y
    this.d += this.d === '' ? `M${right} ${drop}h${length}` : `m${right}${drop < 0 ? '' : ' '}${drop}h${length}`
    this.x += right + length
    this.y += drop
  }

  path(color: string, size: number, more = ''): string {
    return this.d === '' ? '' : `<path d="${this.d}" stroke="${color}" stroke-width="${size}"${more}/>`
  }
}

/** Part of a building: a plain block, by its edges and its top. */
type Block = readonly [left: number, right: number, top: number]
type Panes = { across: number; down: number; width: number; height: number; lit: number }

/** The windows of a few blocks, sorted by how they are lit. Some floors are lit from end to end. */
function windows(blocks: readonly Block[], foot: number, look: Panes, seed: number, colors: readonly [string, string, string]): string {
  const next = random(seed)
  const marks = colors.map(() => new Marks())
  for (const [left, right, top] of blocks) {
    const count = Math.floor((right - left - 6) / look.across)
    const inset = (right - left - count * look.across + look.across - look.width) / 2
    // No two buildings are equally awake.
    const awake = look.lit * (0.55 + next() * 0.9)
    for (let y = top + look.down; y < foot - 4; y += look.down) {
      const floor = next() < 0.1 ? 0.85 : awake
      for (let i = 0; i < count; i += 1) {
        const isLit = next() < floor
        const tone = next()
        if (isLit) {
          marks[tone < 0.44 ? 0 : tone < 0.84 ? 1 : 2]?.add(left + inset + i * look.across, y, look.width)
        }
      }
    }
  }

  return `<g fill="none">${marks.map((one, i) => one.path(colors[i] ?? '', look.height)).join('')}</g>`
}

const blocksPath = (blocks: readonly Block[], foot: number) =>
  blocks.map(([left, right, top]) => `M${n(left)} ${foot}V${n(top)}H${n(right)}V${foot}Z`).join('')

/** A row of buildings along the shore, taller toward the middle of town. */
function row(look: { seed: number; low: number; high: number; narrow: number; wide: number; overlap: number }): Block[] {
  const next = random(look.seed)
  const blocks: Block[] = []
  for (let x = 20; x < WIDTH; ) {
    const width = look.narrow + next() * (look.wide - look.narrow)
    const town = Math.exp(-(((x - 930) / 420) ** 2))
    const height = look.low + (look.high - look.low) * (0.25 + 0.75 * next()) * (0.45 + 0.55 * town)
    blocks.push([Math.round(x), Math.round(x + width), Math.round(VIEW.shore - height)])
    // Some step in near the top, as old ones do.
    if (next() < 0.4 && width > 34) {
      blocks.push([Math.round(x + width * 0.22), Math.round(x + width * 0.74), Math.round(VIEW.shore - height * 1.14)])
    }
    x += width * (1 - look.overlap * next())
  }

  return blocks
}

const FAR = row({ seed: 5, low: 50, high: 205, narrow: 26, wide: 66, overlap: 0.1 })
const MID = row({ seed: 23, low: 40, high: 165, narrow: 38, wide: 84, overlap: -0.35 })
const NEAR = row({ seed: 77, low: 22, high: 92, narrow: 46, wide: 100, overlap: -0.2 })

/** Tanks, masts and spires on the roofs, so it reads as New York. */
const ROOFS = [
  // A slim spire with stepped arches, and a tapered glass tower.
  'M1068 690V505L1074 480L1080 462L1085 400L1090 462L1096 480L1102 505V690Z',
  'M716 690V452L726 418H758L768 452V690ZM741 418V352H743V418Z',
  // Water tanks on legs.
  ...[[596, 588], [868, 566], [1216, 578], [1330, 596], [176, 602]].map(([x = 0, y = 0]) =>
    `M${x} ${y}L${x + 9} ${y - 8}L${x + 18} ${y}V${y + 15}H${x + 16}V${y + 28}H${x + 14}V${y + 15}H${x + 4}V${y + 28}H${x + 2}V${y + 15}H${x}Z`),
].join('')

/** The tall one in the right gap: setbacks, a crown and a mast with a red light. */
const DECO: Block[] = [[1452, 1572, 566], [1463, 1560, 462], [1473, 1550, 398], [1485, 1538, 352], [1496, 1527, 326]]
const DECO_AXIS = 1511.5

/** The near one in the left gap, on this side of the water. */
const TOWER: Block = [300, 408, 158]

/** How the windows are spaced in each layer of the city, from the back to the front. */
const LOOKS = {
  slim: { across: 8, down: 10, width: 3, height: 4, lit: 0.36 },
  mid: { across: 9, down: 11, width: 4, height: 5, lit: 0.3 },
  near: { across: 10, down: 12, width: 5, height: 5, lit: 0.34 },
  deco: { across: 8, down: 11, width: 4, height: 6, lit: 0.34 },
  tower: { across: 15, down: 18, width: 9, height: 7, lit: 0.46 },
}
const SLIM: Block[] = [[716, 768, 456], [1070, 1100, 505]]

/**
 * Every building with windows, for the wave of lights in `motion.ts`: its edges,
 * its top and its first window. A shader file can't import, so it keeps a copy, and
 * the build stops if the two differ.
 */
const BUILDINGS = ([[SLIM, LOOKS.slim], [MID, LOOKS.mid], [NEAR, LOOKS.near], [DECO.slice(0, 4), LOOKS.deco], [[TOWER], LOOKS.tower]] as const)
  .flatMap(([blocks, look]) => blocks.map(([left, right, top]) => {
    const count = Math.floor((right - left - 6) / look.across)

    return [left, right, top, Math.round(left + (right - left - count * look.across + look.across - look.width) / 2)]
  }))

const city = [
  `<path d="${blocksPath(FAR, 690)}" fill="url(#far)"/>`,
  `<path d="${ROOFS}" fill="#14284a"/>`,
  windows(SLIM, 690, LOOKS.slim, 9, ['#c99a55', '#7a6242', '#6f90bd']),
  `<path d="${blocksPath(MID, 690)}" fill="url(#mid)"/>`,
  windows(MID, 690, LOOKS.mid, 41, ['#d9a352', '#83643a', '#6d92c4']),
  `<path d="${blocksPath(NEAR, 690)}" fill="#0a1529"/>`,
  windows(NEAR, 690, LOOKS.near, 87, ['#e0a94f', '#8c683a', '#7298cc']),
].join('')

const deco = [
  `<circle cx="${DECO_AXIS}" cy="306" r="40" fill="url(#red)"/>`,
  `<path d="${blocksPath(DECO, 690)}M1506 326V300H1517V326Z" fill="url(#deco)"/>`,
  // Stone piers up the middle, catching a little light.
  `<path d="M1501 356V690M1511.5 330V690M1522 356V690" stroke="#335a87" stroke-opacity="0.35" stroke-width="1.5"/>`,
  `<path d="M1452 566H1572M1463 462H1560M1473 398H1550M1485 352H1538M1496 326H1527" stroke="#5b86b8" stroke-opacity="0.35"/>`,
  // Each tier's windows stop where the wider one below it begins.
  ...DECO.slice(0, 4).map((tier, i) =>
    windows([tier], DECO[i - 1]?.[2] ?? 690, { ...LOOKS.deco, lit: LOOKS.deco.lit + i * 0.05 }, 15 + i * 10, ['#ffc766', '#b08442', '#9cc2f2'])),
  `<path d="M1500 340H1524" stroke="#ff9d8c" stroke-width="5" stroke-dasharray="4 4"/>`,
  `<path d="M${DECO_AXIS} 300V262" stroke="#2b4a72" stroke-width="2.5"/>`,
  '<rect x="1504" y="308" width="15" height="9" rx="2" fill="#f2465a"/><rect x="1507.5" y="298" width="8" height="9" rx="2" fill="#ffb3a8"/>',
  `<circle cx="${DECO_AXIS}" cy="262" r="2.6" fill="#ff5a68"/>`,
].join('')

const tower = [
  `<path d="${blocksPath([TOWER], 760)}M322 158V140H372V158Z" fill="url(#tower)"/>`,
  '<path d="M408 158V760" stroke="#3a5a86" stroke-opacity="0.45" stroke-width="1.5"/>',
  `<g id="tower-lit">${windows([TOWER], 690, LOOKS.tower, 12, ['#f0b454', '#a3783c', '#83abdf'])}</g>`,
  // Their light, spread by the wet glass.
  '<use href="#tower-lit" filter="url(#bloom)" opacity="0.7"/>',
].join('')

/** Street lights along the far shore, out of focus, and what the water makes of them. */
const SHORE = (() => {
  const next = random(63)
  const colors = ['gold', 'gold', 'white', 'rose', 'gold', 'amber']
  let lights = ''
  const streaks = new Map<string, Marks>()
  const shine: Record<string, string> = { gold: '#f2c063', white: '#cfe0f5', rose: '#d0587f', amber: '#e08d4a' }
  for (let x = 50; x < 1580; x += 26 + next() * 44) {
    const isBehindWords = x > CHAT.left && x < CHAT.right
    const color = colors[Math.floor(next() * colors.length)] ?? 'gold'
    const size = (isBehindWords ? 11 : 17) + next() * 9
    lights += `<circle cx="${n(x)}" cy="${n(687 + next() * 5)}" r="${n(size)}" fill="url(#${color})"/>`
    const marks = streaks.get(color) ?? new Marks()
    streaks.set(color, marks)
    let wide = 9
    for (let y = 700; y < 700 + 34 + next() * 50; y += 6) {
      marks.add(x - wide / 2 + (next() - 0.5) * 6, y, Math.max(3, Math.round(wide * (0.6 + next() * 0.7))))
      wide = Math.max(4, wide - 0.5)
    }
  }

  return `<g fill="none" stroke-opacity="0.34">${[...streaks].map(([color, marks]) => marks.path(shine[color] ?? '', 2.4)).join('')}</g>${lights}`
})()

const water = [
  box(0, VIEW.shore, WIDTH, 110, 'url(#water)'),
  // The skyline upside down, squashed and faint.
  `<use href="#city" transform="translate(0 1000) scale(1 -.45)" opacity="0.3"/>`,
  `<path d="${(() => {
    const next = random(19)

    return Array.from({ length: 74 }, () => `M${Math.round(next() * WIDTH)} ${Math.round(698 + next() ** 1.4 * 96)}h${Math.round(18 + next() * 60)}`).join('')
  })()}" stroke="#4b6d9b" stroke-opacity="0.22" stroke-width="1.2"/>`,
].join('')

/** Water standing on the glass: a dark bead with a glint at the top. More of it beside the chat than behind it. */
const BEADS = (() => {
  const next = random(101)
  const sizes = [2.2, 3.4, 5]
  const marks = sizes.map(() => new Marks())
  for (const [left, right] of PANES) {
    const isBehindWords = left === CHAT.left
    const count = Math.round(((right - left) * (isBehindWords ? 0.11 : 0.34)))
    for (let i = 0; i < count; i += 1) {
      const pick = next()
      const size = pick < 0.62 ? 0 : pick < 0.92 ? 1 : 2
      marks[size]?.add(left + 6 + next() * (right - left - 12), VIEW.top + 8 + next() * (VIEW.sill - VIEW.top - 20), 0)
    }
  }
  const dots = marks.map((one, i) => one.path('inherit', sizes[i] ?? 2).replace(' stroke="inherit"', '')).join('')

  return [
    `<g fill="none" stroke-linecap="round"><g id="beads" stroke="#050b16" stroke-opacity="0.6">${dots}</g></g>`,
    // The same beads, smaller and up a little, as their glint.
    '<g fill="none" stroke-linecap="round" stroke="#b9d3f2" stroke-opacity="0.42">',
    ...marks.map((one, i) => one.path('inherit', (sizes[i] ?? 2) * 0.42, ` transform="translate(${n(-0.12 * (sizes[i] ?? 2))} ${n(-0.24 * (sizes[i] ?? 2))})"`).replace(' stroke="inherit"', '')),
    '</g>',
  ].join('')
})()

const glassPath = PANES.map(([left, right]) => `M${left} ${VIEW.top}H${right}V${VIEW.sill}H${left}Z`).join('')

/** The wall and the bars of the window, in front of the city. */
const frame = [
  `<path fill-rule="evenodd" d="M0 0H${WIDTH}V${VIEW.sill}H0Z${glassPath}" fill="url(#wall)"/>`,
  `<path d="${glassPath}" fill="none" stroke="#35567f" stroke-opacity="0.6" stroke-width="1.5"/>`,
  // The lamp warms the bars beside it.
  '<path d="M306 600V797H452V600M474 600V797" fill="none" stroke="url(#warm-edge)" stroke-width="1.8"/>',
].join('')

const desk = [
  box(0, VIEW.sill, WIDTH, 203, 'url(#wood)'),
  // The sill, a step above the desk.
  box(0, VIEW.sill, WIDTH, 24, 'url(#ledge)'),
  `<path d="M0 ${VIEW.sill}H${WIDTH}" stroke="url(#ledge-edge)" stroke-width="1.6"/>`,
  `<path d="${(() => {
    const next = random(47)

    return Array.from({ length: 34 }, () => {
      const y = Math.round(828 + next() * 168)
      const x = Math.round(next() * 1500)

      return `M${x} ${y}q${Math.round(90 + next() * 120)} ${n((next() - 0.5) * 3)} ${Math.round(220 + next() * 260)} 0`
    }).join('')
  })()}" fill="none" stroke="#7a4c2a" stroke-opacity="0.2"/>`,
].join('')

/**
 * The lamp: a round base, a slim stem, and a neck that bends over into a bell of a
 * shade. The shade is drawn upright from its top, then tilted to point at the pool.
 */
const LAMP = { x: 343, foot: 902, neck: 772, tilt: -20, shadeX: 384, shadeY: 706 }
const NECK = `M${LAMP.x} ${LAMP.neck}C${LAMP.x} 726 ${LAMP.x + 8} 676 ${LAMP.x + 25} 676C${LAMP.x + 36} 676 ${LAMP.x + 38} 692 ${LAMP.shadeX} ${LAMP.shadeY + 3}`
const BELL = '<path id="bell" d="M-12 7Q-12 0 -5 0H5Q12 0 12 7L14 25C17 44 44 55 46 85A46 12.5 0 0 1 -46 85C-44 55 -17 44 -14 25Z"/>'
const lamp = [
  '<g id="lamp">',
  `<path d="${NECK}" fill="none" stroke="#6f6655" stroke-width="7.5"/>`,
  // The rings of the gooseneck.
  `<path d="${NECK}" fill="none" stroke="#e6dcc4" stroke-width="7" stroke-dasharray="2 1.5"/>`,
  `<path d="M${LAMP.x - 39} ${LAMP.foot}V${LAMP.foot + 12}A39 9.5 0 0 0 ${LAMP.x + 39} ${LAMP.foot + 12}V${LAMP.foot}Z" fill="url(#base)"/>`,
  `<ellipse cx="${LAMP.x}" cy="${LAMP.foot}" rx="39" ry="9.5" fill="#e2d8c1"/><ellipse cx="${LAMP.x + 6}" cy="${LAMP.foot + 1}" rx="30" ry="6.5" fill="#f3e9d0" fill-opacity="0.5"/>`,
  `<path d="M${LAMP.x - 4.5} ${LAMP.neck - 4}Q${LAMP.x} ${LAMP.neck - 7} ${LAMP.x + 4.5} ${LAMP.neck - 4}V${LAMP.foot}Q${LAMP.x} ${LAMP.foot + 3} ${LAMP.x - 4.5} ${LAMP.foot}Z" fill="url(#stem)"/>`,
  `<g transform="translate(${LAMP.shadeX} ${LAMP.shadeY}) rotate(${LAMP.tilt})">`,
  '<use href="#bell" fill="url(#shade)"/><use href="#bell" fill="url(#shade-warm)"/>',
  '<path d="M-13.5 24Q0 28 13.5 24" fill="none" stroke="#8d8370" stroke-opacity="0.7"/>',
  // Inside the shade, facing us a little.
  '<ellipse cy="85" rx="45" ry="12" fill="url(#bulb)"/>',
  '</g></g>',
].join('')

const lampLight = [
  // The beam leaves the mouth of the shade along the way it points.
  `<g transform="translate(${LAMP.shadeX} ${LAMP.shadeY}) rotate(${LAMP.tilt})"><g fill="url(#beam)" filter="url(#haze)"><path d="M-26 78H26L104 262H-104Z" fill-opacity="0.62"/><path d="M-20 78H20L52 262H-52Z" fill-opacity="0.62"/></g></g>`,
  '<ellipse cx="446" cy="922" rx="230" ry="74" fill="url(#pool)"/>',
  '<ellipse cx="446" cy="922" rx="110" ry="30" fill="url(#pool)"/>',
].join('')

/** Up the chest and face, over the ears, and down the back to where the tail starts. */
const BACK = [
  'M1464 797C1456 797 1456 789 1464 788C1470 786 1472 780 1472 770C1472 754 1467 742 1467 728C1467 718 1470 711 1469 704',
  'C1464 703 1460 701 1458 697C1456 694 1456 690 1458 688C1461 684 1463 679 1467 674',
  'C1468 666 1470 657 1473 650C1479 655 1483 660 1486 666C1489 665 1492 665 1494 667C1496 660 1499 654 1504 650C1508 658 1509 667 1509 676',
  'C1512 684 1511 692 1508 699C1512 707 1521 713 1529 723C1543 740 1553 758 1553.5 790',
].join('')
const CAT = `${BACK}C1555 788 1552 794 1546 797Z`
const TAIL = 'M1543 790C1556 791 1561 804 1561 820C1561 836 1563 849 1571 855'

const cat = [
  `<ellipse cx="1508" cy="799" rx="62" ry="5" fill="#000" fill-opacity="0.45" filter="url(#soft)"/>`,
  // The tail comes out from behind. The lamp lights its left side and the city its right:
  // two colored strokes, one nudged each way, under a narrower dark one.
  `<g fill="none" stroke-linecap="round" filter="url(#fuzz)"><path d="${TAIL}" transform="translate(-.7)" stroke="#d98f4e" stroke-width="9.5"/><path d="${TAIL}" transform="translate(.9)" stroke="#6a8ab2" stroke-width="9.5"/><path d="${TAIL}" transform="translate(-.1)" stroke="#080d17" stroke-width="7.6"/></g>`,
  `<path d="${CAT}" fill="url(#fur)" filter="url(#fuzz)"/>`,
  '<g clip-path="url(#cat)">',
  // Light on the fur itself, from the lamp on one side and the city on the other.
  `<path d="${BACK}" fill="none" stroke="url(#cat-warm)" stroke-width="7" filter="url(#soft)"/>`,
  `<path d="${BACK}" fill="none" stroke="url(#cat-cool)" stroke-width="7" filter="url(#soft)"/>`,
  // A bright, narrow line of each at the very edge.
  `<g fill="none" stroke-width="4.4" filter="url(#fuzz)"><path d="${BACK}" stroke="url(#cat-warm)"/><path d="${BACK}" stroke="url(#cat-cool)"/></g>`,
  // The haunch and the foreleg, only just there.
  '<path d="M1504 797C1496 774 1508 752 1532 753M1484 793C1486 772 1486 756 1482 742" fill="none" stroke="#6f93c4" stroke-opacity="0.16" stroke-width="4" filter="url(#soft)"/>',
  '</g>',
  // Whiskers and the eye, which is what you notice first.
  '<path d="M1459 692Q1450 689 1441 689.5M1458.5 694Q1449 694 1440 695.5M1459 696Q1451 699 1443 702" fill="none" stroke="#dbe5f2" stroke-opacity="0.42" stroke-width="0.8" stroke-linecap="round"/>',
  '<ellipse cx="1467.6" cy="683.6" rx="3.9" ry="4.2" fill="#ffd52a"/><ellipse cx="1467" cy="683.6" rx="1.5" ry="2.7" fill="#0a0d14"/><circle cx="1468.6" cy="682" r="0.8" fill="#fffbe0"/>',
].join('')

/** Coffee on the desk, clear of the message box and below the cat. */
const mug = [
  '<ellipse cx="1514" cy="915" rx="56" ry="9" fill="#000" fill-opacity="0.5" filter="url(#soft)"/>',
  '<ellipse cx="1510" cy="909" rx="45" ry="8.5" fill="#4a3f38"/><ellipse cx="1508" cy="907" rx="43" ry="7" fill="url(#saucer)"/>',
  '<path d="M1537 868C1556 864 1558 890 1534 892" fill="none" stroke="#5f5148" stroke-width="6"/>',
  '<path d="M1478 859C1478 884 1484 906 1494 908Q1508 911 1522 908C1532 906 1539 884 1539 859Z" fill="url(#cup)"/>',
  '<ellipse cx="1508.5" cy="859" rx="30.5" ry="6.5" fill="#a48c76"/><ellipse cx="1508.5" cy="860" rx="27" ry="4.8" fill="#1c100b"/>',
].join('')

const DEFS = [
  '<defs>',
  BELL,
  // In sRGB, or the darkest colors would band.
  ...[['fuzz', 0.6], ['wet', 1.1], ['soft', 2], ['bloom', 6], ['haze', 20]].map(([id, size]) =>
    `<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${size}"/></filter>`),
  down('sky', VIEW.top, VIEW.shore, stop(0, '#0b1731') + stop(0.4, '#13264a') + stop(0.68, '#263f68') + stop(0.86, '#4a4870') + stop(1, '#8a5470')),
  down('far', 480, 690, stop(0, '#1f3a60') + stop(0.6, '#2b3a60') + stop(1, '#4d3c5c')),
  down('mid', 520, 690, stop(0, '#101f3c') + stop(1, '#1b2140')),
  down('water', VIEW.shore, VIEW.sill, stop(0, '#4b3b58') + stop(0.12, '#22304f') + stop(0.5, '#142240') + stop(1, '#0d1830')),
  across('deco', 1452, 1572, stop(0, '#13274a') + stop(0.5, '#1a3459') + stop(1, '#0f1f3b')),
  across('tower', 300, 408, stop(0, '#070f1f') + stop(1, '#0d1a33')),
  across('wall', 0, WIDTH, stop(0, '#080f1d') + stop(0.27, '#101c31') + stop(0.32, '#0c1729') + stop(1, '#0c1729')),
  down('warm-edge', 600, 797, stop(0, '#d9a266', 0) + stop(1, '#d9a266', 0.75)),
  down('wood', 797, 1000, stop(0, '#160f0d') + stop(0.4, '#22150f') + stop(1, '#130c0a')),
  down('ledge', 797, 821, stop(0, '#2a1e19') + stop(1, '#17100e')),
  across('ledge-edge', 0, WIDTH, stop(0, '#6d4b31', 0.5) + stop(0.27, '#d49a5c') + stop(0.42, '#7a5538', 0.6) + stop(1, '#6a5548', 0.55)),
  glow('gold', '#ffcf73', 0.85), glow('white', '#eaf3ff', 0.85), glow('rose', '#ee5a86', 0.75), glow('amber', '#ff9f57', 0.8), glow('red', '#ff4458', 0.42),
  `<radialGradient id="pool">${stop(0, '#ffbd68', 0.62)}${stop(0.35, '#e0914a', 0.34)}${stop(0.7, '#a8602e', 0.1)}${stop(1, '#a8602e', 0)}</radialGradient>`,
  down('beam', 84, 262, stop(0, '#ffb866', 0.66) + stop(0.4, '#ff9d45', 0.27) + stop(1, '#f58432', 0)),
  across('stem', LAMP.x - 4.5, LAMP.x + 4.5, stop(0, '#9c927d') + stop(0.45, '#f3ead3') + stop(1, '#a89c84')),
  across('base', LAMP.x - 39, LAMP.x + 39, stop(0, '#8e8471') + stop(0.4, '#d5cab2') + stop(0.75, '#ddcda9') + stop(1, '#948668')),
  across('shade', -46, 46, stop(0, '#a89c84') + stop(0.3, '#e9dfc8') + stop(0.62, '#cfc3aa') + stop(1, '#94876f')),
  down('shade-warm', 30, 92, stop(0, '#ffd088', 0) + stop(1, '#ffd088', 0.72)),
  // Warmer than they should look: the app lays its dark blue tint over the lamp, which
  // turns white gray and pale yellow green.
  `<radialGradient id="bulb">${stop(0, '#fff1cf')}${stop(0.6, '#ffebbf')}${stop(1, '#ffd48c')}</radialGradient>`,
  down('fur', 650, 797, stop(0, '#0d131f') + stop(1, '#070b13')),
  across('cat-warm', 1452, 1486, stop(0, '#f2a65a') + stop(0.55, '#f2a65a', 0.75) + stop(1, '#f2a65a', 0)),
  across('cat-cool', 1496, 1552, stop(0, '#8db9ee', 0) + stop(0.13, '#8db9ee', 0.5) + stop(1, '#8db9ee', 0.57)),
  across('cup', 1478, 1539, stop(0, '#b78f69') + stop(0.4, '#8f7360') + stop(1, '#4b403c')),
  across('saucer', 1465, 1551, stop(0, '#a07d5f') + stop(1, '#51463f')),
  // The dark behind the words, with no edge to it.
  across('hush', 452, 1447, stop(0, '#070d19', 0) + stop(0.07, '#070d19', 0.5) + stop(0.93, '#070d19', 0.5) + stop(1, '#070d19', 0)),
  // Behind the sidebar, which the app leaves a quarter see-through.
  across('aside', 0, 306, stop(0, '#070d19', 0.55) + stop(0.85, '#070d19', 0.4) + stop(1, '#070d19', 0)),
  `<clipPath id="glass"><path d="${glassPath}"/></clipPath><clipPath id="cat"><path d="${CAT}"/></clipPath>`,
  '</defs>',
].join('')

const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`

const SCENE = [
  open,
  DEFS,
  box(0, 0, WIDTH, HEIGHT, '#080f1d'),
  '<g clip-path="url(#glass)">',
  box(0, VIEW.top, WIDTH, 600, 'url(#sky)'),
  // A touch out of focus, as buildings are through wet glass.
  `<g id="city" filter="url(#wet)">${city}</g>`,
  `<g filter="url(#wet)">${deco}</g>`,
  water,
  `<g filter="url(#wet)">${tower}</g>`,
  SHORE,
  box(452, VIEW.top, 995, 705, 'url(#hush)'),
  // The lamp again, faint in the glass, turned around as a mirror does.
  '<use href="#lamp" transform="translate(842 78) scale(-.86 .86)" opacity="0.09"/>',
  BEADS,
  '</g>',
  frame,
  desk,
  lampLight,
  `<ellipse cx="${LAMP.x + 5}" cy="${LAMP.foot + 17}" rx="47" ry="9" fill="#000" fill-opacity="0.55" filter="url(#soft)"/>`,
  lamp,
  cat,
  mug,
  box(0, 0, 306, HEIGHT, 'url(#aside)'),
  '</svg>',
].join('')

// The right panel is `surface-1`, and the glass tint below brings the sidebar to
// the same very dark blue.
const { theme: colors } = makeColors({
  label: 'Rainy City',
  only: 'dark',
  dark: {
    gray: {
      anchors: {
        'surface-0': '#080f1c',
        'surface-1': '#0a1221',
        'surface-2': '#0f1a2d',
        'surface-3': '#15233a',
        'text-primary': '#eef3fb',
        'text-secondary': '#ccd6e6',
        'text-muted': '#a3b2ca',
      },
    },
    roles: {
      accent: { seed: '#84b4ee', fillShade: 400 },
      danger: { seed: '#f07a8c', fillShade: 400 },
      success: '#8ccfa6',
      warning: '#e9ad62',
      pro: { seed: '#c6a0dc', fillShade: 400 },
    },
  },
})

export default {
  colors,
  scene: {
    svg: SCENE,
    motion: 'rain',
    alt: 'A dark room on a rainy night, with a desk lamp and a cat at a window that looks across the water at New York',
    glass: { tint: '#070d19', blur: 0, opacity: 0.3 },
  },
  strip: 'bridge',
}

/** What `motion.ts` keeps a copy of, as it can't import. The build stops if the two differ. */
export const MOTION_TABLE = BUILDINGS
