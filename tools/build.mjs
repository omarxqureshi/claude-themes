// Checks each scenes/themes/<name>/scene.ts and writes it to theme.json beside it.
// One that fails is reported and leaves the others, and its own last good file, alone.
// Usage: node tools/build.mjs
import './resolve.mjs'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

import { checkColors } from '../scenes/hooks/make-colors.js'
import { writeDropIns } from './drop-ins.mjs'

/** The app takes 131,072 characters. Staying well under it keeps a scene light enough to move. */
const LONGEST_SCENE = 55_000

function problemsWith(name, { colors, scene }) {
  const svg = scene?.svg ?? ''

  return [
    !/^[a-z0-9-]+$/.test(name) && 'its folder name needs small letters, digits and hyphens only',
    /^(off|preview|\d+)$/.test(name) && `/scene already uses "${name}" for something else`,
    colors === undefined ? 'it has no colors' : checkColors(colors).find(line => line.startsWith("Desktop won't paint")),
    svg.length >= LONGEST_SCENE && `its scene is ${svg.length} characters, and the limit is ${LONGEST_SCENE}`,
    svg.includes('NaN') && 'its scene has a NaN, so a sum in it went wrong',
    /<image(?! href="data:image\/png;base64,)|<script|https?:\/\/(?!www\.w3\.org\/)/.test(svg) && 'its scene has a picture, a script or a web address in it',
    scene && !(svg.startsWith('<svg') && scene.alt && scene.glass) && 'its scene needs svg, alt and glass',
  ].filter(Boolean)
}

const themes = new URL('../scenes/themes/', import.meta.url)

/** A motion file can't import, so it keeps its own copy of what it needs from the scene. */
const hasCopy = (folder, rows) => readFileSync(new URL('motion.ts', folder), 'utf8').replace(/\s/g, '').replaceAll(',])', '])').includes(JSON.stringify(rows).slice(1, -1))

/** Copies it there again, for a motion file that marks the place. */
function fillCopy(folder, rows) {
  const file = new URL('motion.ts', folder)
  const text = readFileSync(file, 'utf8')
  const filled = text.replace(/(\/\/ Filled in by the build\.\n.*table\(\[\n)[\s\S]*?(\n\]\))/, (_, before, after) => `${before}${rows.map(row => `  [${row.join(', ')}],`).join('\n')}${after}`)
  if (filled !== text) {
    writeFileSync(file, filled)
  }
}

for (const { name } of readdirSync(themes, { withFileTypes: true }).filter(entry => entry.isDirectory())) {
  const folder = new URL(`${name}/`, themes)
  try {
    const art = writeDropIns(folder)
    const { default: theme, MOTION_TABLE } = await import(new URL('scene.ts', folder).href)
    const problems = problemsWith(name, theme)
    if (MOTION_TABLE) {
      fillCopy(folder, MOTION_TABLE)
    }
    if (MOTION_TABLE && !hasCopy(folder, MOTION_TABLE)) {
      problems.push('motion.ts has an old copy of MOTION_TABLE, so copy it there again')
    }
    if (problems.length > 0) {
      throw new Error(problems.join('; '))
    }
    if (art.length > 0) {
      console.log(`${name} uses your own ${art.join(', ')}`)
    }
    writeFileSync(new URL('theme.json', folder), `${JSON.stringify(theme)}\n`)
    console.log(`built ${name}${theme.scene ? `, scene ${theme.scene.svg.length} of ${LONGEST_SCENE} characters` : ''}`)
  } catch (error) {
    process.exitCode = 1
    console.error(`skipped ${name}: ${error.message}`)
  }
}
