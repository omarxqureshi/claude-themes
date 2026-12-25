// Takes the picture of a theme that its page and the front page show: the app with an
// empty chat, to scenes/themes/<name>/picture.jpg.
// Usage: node tools/picture.mjs <theme> [frame]. `frame` is an image, 1600 by 1000 in shape,
// to use in place of the still scene, for one with the motion in it.
// Needs Google Chrome and macOS.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [theme = 'packers', frame] = process.argv.slice(2)
const here = fileURLToPath(new URL('.', import.meta.url))
const temp = mkdtempSync(join(tmpdir(), 'scene-'))
const run = (command, args) => execFileSync(command, args, { stdio: ['ignore', 'ignore', 'ignore'], timeout: 60_000 })

// The seventh setup is the usual layout with an empty chat.
run('node', [join(here, 'preview.mjs'), theme, '6', `${theme}-picture`])
const page = join(here, `../preview/${theme}-picture.html`)
let html = readFileSync(page, 'utf8').replace(/<h2>.*?<\/h2>/, '')
if (frame !== undefined) {
  html = html.replace(/<div class="scene">[\s\S]*?<\/svg><\/div>/, `<div class="scene"><img src="${pathToFileURL(resolve(frame))}" style="width:100%;height:100%;object-fit:cover"></div>`)
}
writeFileSync(page, html)
run('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', `--user-data-dir=${join(temp, 'chrome')}`,
  '--window-size=1440,1000', `--screenshot=${join(temp, 'a.png')}`, pathToFileURL(page).href,
])
const output = join(here, `../scenes/themes/${theme}/picture.jpg`)
// The window's own height, from the top. An offset of 0 would crop from the middle.
run('sips', ['-c', '1808', '2880', '--cropOffset', '1', '0', join(temp, 'a.png')])
run('sips', ['-Z', '1920', '-s', 'format', 'jpeg', '-s', 'formatOptions', '85', join(temp, 'a.png'), '--out', output])
console.log(`scenes/themes/${theme}/picture.jpg`)
