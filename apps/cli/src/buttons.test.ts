import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const root = fileURLToPath(new URL('../../..', import.meta.url))
/** The theme's looks (theme.css). */
const LOOKS = ['button', 'primary', 'link', 'icon']

const components = ['apps', 'packages'].flatMap((top) =>
  readdirSync(join(root, top)).flatMap((name) => {
    const src = join(root, top, name, 'src')
    try {
      return readdirSync(src, { recursive: true, encoding: 'utf8' })
        .filter((f) => f.endsWith('.svelte'))
        .map((f) => join(src, f))
    } catch {
      return []
    }
  }),
)

/**
 * The buttons a component leaves in the browser's grey: styled by it (which scopes it with a
 * class, so the theme's `button:not([class])` misses it), with none of the theme's looks nor a
 * background of its own. Those in a ⋯ menu take the menu's look.
 */
function grey(source: string): string[] {
  const css = (/<style[^>]*>([\s\S]*)<\/style>/.exec(source)?.[1] ?? '').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  )
  const body = source
    .replace(/<style[\s\S]*<\/style>/, '')
    .replace(/<MoreMenu[\s\S]*?<\/MoreMenu>/g, '')
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ on: m[1], does: m[2] }))
  const bare = /(^|[\s>,+~(])button(?![\w.\-[])/
  const styled = rules.some((r) => bare.test(r.on))
  const filled = rules.some(
    (r) => /(^|[\s>,+~(])button(?![\w.\-[:])/.test(r.on) && r.does.includes('background'),
  )
  return [...body.matchAll(/<button\b([\s\S]*?)(?<!=)>/g)].flatMap(([, at]) => {
    const classes = [
      ...(/\bclass="([^"]*)"/.exec(at)?.[1].match(/[\w-]+/g) ?? []),
      ...[...at.matchAll(/class:([\w-]+)/g)].map((m) => m[1]),
    ]
    if (filled || at.includes('style:background') || (!classes.length && !styled)) return []
    if (classes.some((c) => LOOKS.includes(c))) return []
    const own = rules.some(
      (r) =>
        r.does.includes('background') &&
        !r.on.includes(':hover') &&
        classes.some((c) => new RegExp(`\\.${c}(?![\\w-])`).test(r.on)),
    )
    return own ? [] : [at.trim().replace(/\s+/g, ' ').slice(0, 80)]
  })
}

it('no button is left in the browser’s grey: the theme’s look (class="button"…) or its own', () => {
  expect(components.length).toBeGreaterThan(100)
  const left = components.flatMap((file) =>
    grey(readFileSync(file, 'utf8')).map((b) => `${file.slice(root.length)}: ${b}`),
  )
  expect(left).toEqual([])
  // It does find one.
  expect(grey('<button class="add">x</button><style>.add { margin: 0 }</style>')).toHaveLength(1)
})
