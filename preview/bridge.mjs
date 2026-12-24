// Draws the Rainy City strip: every state at rest, and each change playing on a loop.
// Usage: node preview/bridge.mjs, then open preview/bridge.html.
import './resolve.mjs'
import { writeFileSync } from 'node:fs'

const { BRIDGE_HEIGHT, drawBridge, failBridge, NO_BRIDGE, runBridge, settleBridge } = await import('../scenes/hooks/bridge.ts')

const names = ['Read the schedule loader', 'Skip byes in the record', 'Add a test for a season with a bye', 'Run the tests']
const at = done => settleBridge(runBridge(NO_BRIDGE, { items: names.map((content, i) => ({ content, status: i < done ? 'completed' : i === done ? 'in_progress' : 'pending' })) }))
const failed = failBridge(at(2))
const rests = [
  ['Before any steps', NO_BRIDGE],
  ['Working: step 1 of 4', at(0)],
  ['Working: step 3 of 4', at(2)],
  ['Working: step 4 of 4', at(3)],
  ['Finished', at(4)],
  ['Failed at step 3', settleBridge(failed)],
]
const plays = [
  ['A step is finished, and the light moves on', runBridge(at(1), { advance: true })],
  ['Finished: everything lit, the middle tower glows, then it settles', runBridge(at(3), { advance: true })],
  ['Failed: the lights dim and a red bulb blinks', failed],
]
const frame = (name, svg, more = '') => `<p>${name}</p><iframe title="${name}"${more} srcdoc="${`<style>body{margin:0;overflow:hidden}</style>${svg}`.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"></iframe>`

writeFileSync(new URL('./bridge.html', import.meta.url), `<!doctype html><meta charset="utf-8"><title>Rainy City strip</title><style>
body{margin:0;padding:32px;background:#080f1c;color:#eef3fb;font:16px/24px system-ui}p{margin:0 0 10px}h2{font:600 20px/28px system-ui;margin:0 0 20px}
iframe{border:0;width:826px;height:${BRIDGE_HEIGHT}px;display:block;margin:0 0 28px}
</style><h2>At rest</h2>${rests.map(([name, bridge]) => frame(name, drawBridge(bridge, { isResting: true }))).join('')}
<h2>Playing, again every 5 seconds</h2>${plays.map(([name, bridge]) => frame(name, drawBridge(bridge), ' class="play"')).join('')}
<script>setInterval(()=>document.querySelectorAll('.play').forEach(one=>{one.srcdoc=one.srcdoc}),5000)</script>`)
console.log('preview/bridge.html')
