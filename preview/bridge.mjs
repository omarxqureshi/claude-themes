// Draws the Rainy City strip at each point it can rest at, to preview/bridge.html.
// Usage: node preview/bridge.mjs
import { writeFileSync } from 'node:fs'

const { drawBridge } = await import('../scenes/hooks/bridge.ts')

const names = ['Read the schedule loader', 'Skip byes in the record', 'Add a test for a season with a bye', 'Run the tests']
const steps = done => names.map((name, i) => ({ name, status: i < done ? 'completed' : i === done ? 'in_progress' : 'pending' }))
const rests = [
  ['Just started', { steps: steps(0) }],
  ['Step 3 of 4', { steps: steps(2) }],
  ['Step 4 of 4', { steps: steps(3) }],
  ['Finished: everything lit, the tower glows, the water brightens', { steps: steps(4) }],
  ['Failed during step 3: half light and a red bulb', { steps: steps(2), failedAt: 0.5 }],
]

writeFileSync(new URL('./bridge.html', import.meta.url), `<!doctype html><meta charset="utf-8"><title>Rainy City strip</title><style>
body{margin:0;padding:32px;background:#080f1c;color:#eef3fb;font:16px/24px system-ui}p{margin:0 0 10px}
iframe{border:0;width:816px;height:52px;display:block;margin:0 0 28px}
</style>${rests.map(([name, bridge]) => `<p>${name}</p><iframe title="${name}" srcdoc="${`<style>body{margin:0;overflow:hidden}</style>${drawBridge(bridge)}`.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"></iframe>`).join('')}`)
console.log('preview/bridge.html')
