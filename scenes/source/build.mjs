// Writes each source/<name>.ts to themes/<name>.json. One that fails is
// reported and leaves the others, and its own last good file, alone.
import { readdirSync, writeFileSync } from 'node:fs'

const here = new URL('.', import.meta.url)

for (const file of readdirSync(here).filter(name => name.endsWith('.ts'))) {
  const name = file.slice(0, -'.ts'.length)
  try {
    const { default: theme } = await import(new URL(file, here).href)
    writeFileSync(new URL(`../themes/${name}.json`, here), `${JSON.stringify(theme)}\n`)
    console.log(`built ${name}`)
  } catch (error) {
    process.exitCode = 1
    console.error(`skipped ${name}: ${error.message}`)
  }
}
