// Draws the touchdown and the flag, to preview/strip.html, playing on a loop.
// Usage: node preview/strip.mjs
import { writeFileSync } from 'node:fs'

const { drawField, throwFlag, run } = await import('../scenes/hooks/football.ts')

const steps = done => Array.from({ length: 4 }, (_, i) => (i < done ? 'completed' : i === done ? 'in_progress' : 'pending'))
const plays = [
  ['Touchdown, when every step is done', run({ steps: steps(3), from: 0.5 }, { advance: true })],
  ['Flag, when something fails', throwFlag({ steps: steps(2), from: 0.25 })],
]
const frames = plays.map(([name, drive]) => [name, drawField(drive, 'football-gold')])

writeFileSync(new URL('./strip.html', import.meta.url), `<!doctype html><meta charset="utf-8"><title>Strip plays</title><style>
body{margin:0;padding:32px;background:#07130e;color:#f1efe6;font:16px/24px system-ui}p{margin:0 0 10px}
.strip{width:760px;max-width:100%;padding:17px 45px;box-sizing:content-box;background:#10231a;border-radius:14px;margin:0 0 32px}
iframe{border:0;width:760px;height:40px;display:block}
</style>${frames.map(([name], i) => `<p>${name}</p><div class="strip"><iframe title="${name}" id="f${i}"></iframe></div>`).join('')}
<script>const frames=${JSON.stringify(frames.map(([, svg]) => svg)).replaceAll('</', '<\\/')}
const play=()=>frames.forEach((svg,i)=>{document.getElementById('f'+i).srcdoc='<style>body{margin:0;overflow:hidden}</style>'+svg})
play();setInterval(play,5000)</script>`)
console.log('preview/strip.html')
