// Draws a theme's strip to preview/<theme>-strip.html: every preview it has, playing
// again every few seconds, and the same at rest.
// Usage: node tools/strip.mjs <theme>
import './resolve.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'

const theme = process.argv[2] ?? 'packers'
const { default: strip } = await import(`../scenes/themes/${theme}/strip.ts`)
const draw = (state, isResting) => strip.draw(state, { isWorking: true, isResting })
const [, width, height] = /viewBox="0 0 (\d+) (\d+)"/.exec(draw(strip.start, true))
const shots = Object.entries(strip.previews).flatMap(([name, { shots }]) => shots.map(({ state }, i) => [shots.length > 1 ? `${name}, ${i + 1} of ${shots.length}` : name, state]))
const frame = ([name, state], isResting) =>
  `<p>${name}</p><iframe title="${name}"${isResting ? '' : ' class="play"'} srcdoc="${`<style>body{margin:0;overflow:hidden}</style>${draw(state, isResting)}`.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"></iframe>`

mkdirSync(new URL('../preview/', import.meta.url), { recursive: true })
writeFileSync(new URL(`../preview/${theme}-strip.html`, import.meta.url), `<!doctype html><meta charset="utf-8"><title>${theme} strip</title><style>
body{margin:0;padding:32px;background:#0a0f16;color:#eef3fb;font:16px/24px system-ui}p{margin:0 0 10px}h2{font:600 20px/28px system-ui;margin:0 0 20px}
iframe{border:0;width:${width}px;height:${height}px;display:block;margin:0 0 28px}
</style><h2>Playing, again every 5 seconds</h2>${shots.map(shot => frame(shot, false)).join('')}
<h2>At rest</h2>${[['before any steps', strip.start], ...shots.map(([name, state]) => [name, strip.settle(state)])].map(shot => frame(shot, true)).join('')}
<script>setInterval(()=>document.querySelectorAll('.play').forEach(one=>{one.srcdoc=one.srcdoc}),5000)</script>`)
console.log(`preview/${theme}-strip.html`)
