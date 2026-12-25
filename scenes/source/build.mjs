// Checks each source/<name>.ts and writes it to themes/<name>.json. One that
// fails is reported and leaves the others, and its own last good file, alone.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

import { checkColors } from '../hooks/make-colors.js'

/** The app takes 131,072 characters. Staying well under it keeps a scene light enough to move. */
const LONGEST_SCENE = 55_000
const STRIPS = ['football', 'bridge']

function problemsWith(name, { colors, scene, strip }) {
  const svg = scene?.svg ?? ''

  return [
    !/^[a-z0-9-]+$/.test(name) && 'its file name needs small letters, digits and hyphens only',
    /^(off|preview|\d+)$/.test(name) && `/scene already uses "${name}" for something else`,
    colors === undefined ? 'it has no colors' : checkColors(colors).find(line => line.startsWith("Desktop won't paint")),
    svg.length >= LONGEST_SCENE && `its scene is ${svg.length} characters, and the limit is ${LONGEST_SCENE}`,
    svg.includes('NaN') && 'its scene has a NaN, so a sum in it went wrong',
    /<image|<script|https?:\/\/(?!www\.w3\.org\/)/.test(svg) && 'its scene has a picture, a script or a web address in it',
    scene && !(svg.startsWith('<svg') && scene.alt && scene.glass) && 'its scene needs svg, alt and glass',
    strip !== undefined && !STRIPS.includes(strip) && `there is no strip called "${strip}"`,
  ].filter(Boolean)
}

const here = new URL('.', import.meta.url)

/** A shader file can't import, so each keeps its own copy of what it needs from the picture. */
const hasCopy = (shader, rows) => readFileSync(new URL(`../hooks/${shader}`, here), 'utf8').replace(/\s/g, '').includes(JSON.stringify(rows).slice(1, -1))

for (const file of readdirSync(here).filter(name => name.endsWith('.ts'))) {
  const name = file.slice(0, -'.ts'.length)
  try {
    const { default: theme, FLAKES, BUILDINGS } = await import(new URL(file, here).href)
    const problems = problemsWith(name, theme)
    if (FLAKES && !hasCopy('snow.ts', FLAKES)) {
      problems.push('hooks/snow.ts has other flakes than it does, so copy FLAKES there')
    }
    if (BUILDINGS && !hasCopy('rain.ts', BUILDINGS)) {
      problems.push('hooks/rain.ts has other buildings than it does, so copy BUILDINGS there')
    }
    if (problems.length > 0) {
      throw new Error(problems.join('; '))
    }
    writeFileSync(new URL(`../themes/${name}.json`, here), `${JSON.stringify(theme)}\n`)
    console.log(`built ${name}${theme.scene ? `, scene ${theme.scene.svg.length} of ${LONGEST_SCENE} characters` : ''}`)
  } catch (error) {
    process.exitCode = 1
    console.error(`skipped ${name}: ${error.message}`)
  }
}
