// Measures how well text reads over a theme's scene, on every pixel the words
// can cross, with the app's veil in place and nothing typed.
// Usage: node tools/contrast.mjs [theme] [layout] [--map]. Layouts: 0 sidebar
// open (usual), 1 both bars closed, 2 side panel open, 3 both open.
// Needs Google Chrome and macOS.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const theme = process.argv[2] ?? 'packers'
const layout = Number(process.argv[3]) || 0
const [name, LEFT, RIGHT] = [
  ['usual', 451, 1256],
  ['both bars closed', 317, 1123],
  ['side panel open', 90, 896],
  ['both bars open', 325, 1013],
][layout]
const output = `bare-${theme}-${layout}`
const here = fileURLToPath(new URL('.', import.meta.url))
const temp = mkdtempSync(join(tmpdir(), 'scene-'))
const run = (command, args) => execFileSync(command, args, { stdio: ['ignore', 'ignore', 'ignore'] })

run('node', [join(here, 'preview.mjs'), theme, String(7 + layout), output])
run('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(temp, 'chrome')}`,
  '--window-size=1440,960', `--screenshot=${join(temp, 'a.png')}`, `file://${join(here, `../preview/${output}.html`)}`,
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
const { dark } = JSON.parse(readFileSync(new URL(`../scenes/themes/${theme}/theme.json`, import.meta.url), 'utf8')).colors.inputs
const shade = name => light([1, 3, 5].map(at => parseInt(dark[name].slice(at, at + 2), 16)))
const TEXT = { main: shade('gray-50'), muted: shade('gray-400') }

// In points, below the mock's 56 point heading.
const HEADING = 56
const [top, bottom] = [49, 730]
function report(name, from, to) {
  const seen = []
  for (let y = from; y < to; y += 1) {
    for (let x = LEFT; x < RIGHT; x += 1) {
      seen.push(light(pixel(x, y + HEADING)))
    }
  }
  seen.sort((a, b) => b - a)
  const contrast = (text, behind) => ((text + 0.05) / (behind + 0.05)).toFixed(1)
  const under = text => ((100 * seen.filter(one => (text + 0.05) / (one + 0.05) < 4.495).length) / seen.length).toFixed(1)
  console.log(`  ${name}: main at worst ${contrast(TEXT.main, seen[0])}, under 4.5 on ${under(TEXT.main)}%. Muted at worst ${contrast(TEXT.muted, seen[0])}, under 4.5 on ${under(TEXT.muted)}%`)
}

// Where muted text falls short, as a grid of the text column, for `--map`.
if (process.argv.includes('--map')) {
  for (let y = top; y < bottom; y += 10) {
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

console.log(`${theme}, ${name}`)
report('whole page', top, bottom)
report('above the bottom fifth', top, 605)
