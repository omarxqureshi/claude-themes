// Measures how well text reads over a theme's scene, on every pixel the words
// can cross in the usual layout, with the app's veil in place.
// Usage: node preview/contrast.mjs [theme]. Needs Google Chrome and macOS.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const theme = process.argv[2] ?? 'game-day-next'
const here = fileURLToPath(new URL('.', import.meta.url))
const temp = mkdtempSync(join(tmpdir(), 'scene-'))
const run = (command, args) => execFileSync(command, args, { stdio: ['ignore', 'ignore', 'ignore'] })

run('node', [join(here, 'make.mjs'), theme, '4'])
run('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(temp, 'chrome')}`,
  '--window-size=1440,961', `--screenshot=${join(temp, 'a.png')}`, `file://${join(here, `${theme}.html`)}`,
])
run('sips', ['-s', 'format', 'bmp', join(temp, 'a.png'), '--out', join(temp, 'a.bmp')])

const bmp = readFileSync(join(temp, 'a.bmp'))
const width = bmp.readInt32LE(18)
const rows = bmp.readInt32LE(22)
const bytes = bmp.readUInt16LE(28) / 8
const stride = Math.ceil((width * bytes) / 4) * 4
const pixel = (x, y) => {
  const at = bmp.readUInt32LE(10) + (rows > 0 ? rows - 1 - y : y) * stride + x * bytes

  return [bmp[at + 2], bmp[at + 1], bmp[at]]
}
const linear = value => (value / 255 <= 0.03928 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4)
const light = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
const TEXT = { main: light([0xf1, 0xef, 0xe6]), muted: light([0xa8, 0xb2, 0xa7]) }

// In points, below the mock's 56 point heading.
const HEADING = 56
const LEFT = 469
const RIGHT = 1147
function report(name, top, bottom) {
  const seen = []
  for (let y = top; y < bottom; y += 1) {
    for (let x = LEFT; x < RIGHT; x += 1) {
      seen.push(light(pixel(x, y + HEADING)))
    }
  }
  seen.sort((a, b) => b - a)
  const contrast = (text, behind) => ((text + 0.05) / (behind + 0.05)).toFixed(1)
  const under = (100 * seen.filter(one => (TEXT.muted + 0.05) / (one + 0.05) < 4.495).length) / seen.length
  console.log(`${name}: worst main ${contrast(TEXT.main, seen[0])}, worst muted ${contrast(TEXT.muted, seen[0])}, muted under 4.5 on ${under.toFixed(1)}% of it`)
}

// Where muted text falls short, as a grid of the text column, for `--map`.
if (process.argv.includes('--map')) {
  for (let y = 47; y < 742; y += 10) {
    let row = ''
    for (let x = LEFT; x < RIGHT; x += 8) {
      let worst = 0
      for (let j = 0; j < 10; j += 1) for (let i = 0; i < 8; i += 1) worst = Math.max(worst, light(pixel(x + i, y + j + HEADING)))
      const at = (TEXT.muted + 0.05) / (worst + 0.05)
      row += at < 3 ? '#' : at < 4 ? 'o' : at < 4.495 ? '.' : ' '
    }
    if (row.trim() !== '') console.log(String(y).padStart(4), row)
  }
}

console.log(theme)
report('above the lettering', 47, 655)
report('across the lettering', 655, 742)
