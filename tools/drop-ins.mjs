// Turns a theme's own local art, in themes/<name>/assets/, into drop-ins.ts beside
// scene.ts, which the scene and the strip read. A file that isn't there leaves the
// drawing the theme comes with. The build runs this first.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

/** An SVG as shapes to put inside another: its box, and its insides with ids of their own. */
function fromSvg(text, key) {
  const bad = /<(script|style|foreignObject|image|animate\w*|set)\b|\son\w+\s*=|href\s*=\s*["'](?!#)|url\(\s*["']?(?!["']?#)/i.exec(text)
  if (bad) {
    throw new Error(`it has "${bad[0].trim()}" in it, and only plain shapes work. Export it with styles as attributes`)
  }
  const clean = text
    .replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<(metadata|title|desc)\b[\s\S]*?<\/\1>/gi, '')
    .replaceAll('xlink:href', 'href')
    // What drawing programs leave for themselves, which means nothing here.
    .replace(/<(\w+:[\w-]+)\b[^>]*?(\/>|>[\s\S]*?<\/\1>)/g, '')
    .replace(/\s[\w-]+:[\w-]+="[^"]*"/g, '')
  const [, head, inside] = /<svg\b([^>]*)>([\s\S]*)<\/svg>/i.exec(clean) ?? []
  if (inside === undefined) {
    throw new Error('it is not an SVG')
  }
  const size = name => parseFloat(new RegExp(`\\s${name}="([^"]+)"`).exec(head)?.[1] ?? '')
  const box = /viewBox="([^"]+)"/.exec(head)?.[1] ?? `0 0 ${size('width')} ${size('height')}`
  if (box.includes('NaN')) {
    throw new Error('it needs a viewBox, or a width and a height')
  }
  const own = `${key.replace(/\W/g, '-')}-`
  // Colors set on the outside still have to reach the shapes.
  const looks = (head.match(/\s(fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|fill-rule)="[^"]*"/g) ?? []).join('')

  return {
    box: box.trim(),
    body: `<g${looks}>${inside
      .replace(/\sid="([^"]+)"/g, ` id="${own}$1"`)
      .replace(/url\(\s*["']?#([^"')]+)["']?\s*\)/g, `url(#${own}$1)`)
      .replace(/href="#([^"]+)"/g, `href="#${own}$1"`)
      .replace(/\s+/g, ' ')
      .replaceAll('> <', '><')
      .trim()}</g>`,
  }
}

/**
 * Reads `assets/` and writes `drop-ins.ts`. A planet goes by the number its file
 * starts with. Gives back what it found.
 *
 * Only SVGs are used. The app refuses a whole scene that has a picture in it, so a
 * PNG with no SVG of the same name stops the build. One beside its SVG is left alone.
 */
export function writeDropIns(folder) {
  const output = new URL('drop-ins.ts', folder)
  if (!existsSync(output)) {
    return []
  }
  const assets = new URL('assets/', folder)
  const found = {}
  const pictures = {}
  const files = existsSync(assets) ? readdirSync(assets, { recursive: true }).map(String).sort() : []
  for (const file of files) {
    const [, name, kind] = /^(.+)\.(svg|png)$/i.exec(file) ?? []
    const key = name?.replace(/^(planets\/\d+).*/, '$1')
    if (key === undefined || found[key]) {
      continue
    }
    if (kind.toLowerCase() === 'png') {
      pictures[key] = file
      continue
    }
    const at = new URL(file.split('/').map(encodeURIComponent).join('/'), assets)
    try {
      found[key] = { file, ...fromSvg(readFileSync(at, 'utf8'), key) }
    } catch (error) {
      throw new Error(`assets/${file} can't be used: ${error.message}`)
    }
  }
  const alone = Object.keys(pictures).filter(key => !found[key]).map(key => `assets/${pictures[key]}`)
  if (alone.length > 0) {
    throw new Error(`${alone.join(', ')} can't be used without an SVG of the same name, as the app won't show a scene with a PNG in it. Trace it into an SVG, or take it away`)
  }
  const art = Object.fromEntries(Object.entries(found).map(([key, { box, body }]) => [key, { box, body }]))
  writeFileSync(
    output,
    `// Written by the build from assets/, so don't edit it. Empty means the theme's own drawings show.\nexport const DROP_INS: Record<string, { box: string; body: string } | undefined> = ${JSON.stringify(art, null, 2)}\n`,
  )

  return Object.values(found).map(({ file, body }) => `${file} (${body.length} characters)`)
}
