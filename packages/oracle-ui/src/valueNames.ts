import type { LocalizedText, Registry } from '@open-tabletop/oracle-engine'
import { FACT_PATHS } from '@open-tabletop/session'

/** What a value a table reads is called, and what it is, for people. */
export interface ValueInfo {
  name?: string
  description?: string
}

/**
 * The facts maps and trips give tables (see the manual's "What tables see"), keyed for the
 * dictionary (`values.<key>`, dots as `_`); prefixes cover families (`moons.pale`…).
 */
export const BUILT_IN_VALUES = [
  'place',
  'terrain',
  'water',
  'tags',
  'region',
  'name',
  'icon.id',
  'token.name',
  'token.kind',
  'season',
  'weather',
  'mode',
  'day',
  'month',
  'year',
  'weekday',
  'holidays',
  'connections',
  'party.mode',
  'below',
  'above',
  'doing',
  'from',
  'aroundCount',
  'common',
  'commonCount',
] as const
const BUILT_IN_FAMILIES = ['moons', 'party.stats', 'yesterday', 'around', 'icon', 'token']

/** Each full name (`place.terrain`, `time.moons`) and the short one the dictionary knows. */
const SHORT_OF = new Map(Object.entries(FACT_PATHS).map(([short, full]) => [full, short]))

/**
 * The names a key is also known by, to look it up: itself, its short name (`time.season` →
 * `season`, `time.moons.ember` → `moons.ember`), and a place's own value by its id
 * (`place.danger` → `danger`, as a system declares what it reads).
 */
export function lookupKeys(key: string): string[] {
  const keys = [key]
  for (const [full, short] of SHORT_OF)
    if (key === full || key.startsWith(`${full}.`)) keys.push(short + key.slice(full.length))
  const place = /^place\.([\w-]+)$/.exec(key)
  if (place && keys.length === 1) keys.push(place[1])
  return keys
}

type Text = LocalizedText | undefined
/** A name as a label: its first letter upper case (_the Ember Moon_ → _The Ember Moon_). */
const capital = (text: string | undefined) => text && text[0].toUpperCase() + text.slice(1)
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Names for the values tables read, from three places: the facts the apps give (named by
 * the app's dictionary), each system's stats and values of the day, and the values its bindings
 * declare it reads (`reads: { icon.guards: { name, description } }`), translated like the
 * rest of the pack. Undefined when nobody names it: the key is shown as it is.
 */
export function valueNames(
  registry: () => Registry,
  locale: () => string,
  dictionary: (key: string) => string | undefined,
): (key: string) => ValueInfo {
  const local = (text: Text) =>
    text === undefined || typeof text === 'string'
      ? text
      : (text[locale()] ?? text.en ?? Object.values(text)[0])
  const declared = () => {
    const out = new Map<string, { name?: Text; description?: Text }>()
    for (const extras of registry().extras.values())
      for (const extra of extras) {
        const data = extra.data
        if (extra.kind === 'bindings') {
          for (const [id, stat] of Object.entries(isRecord(data.stats) ? data.stats : {}))
            if (isRecord(stat)) {
              const info = { name: stat.name as Text, description: stat.description as Text }
              out.set(id, info)
              out.set(`party.stats.${id}`, info)
            }
          for (const [key, info] of Object.entries(isRecord(data.reads) ? data.reads : {}))
            if (isRecord(info))
              out.set(key, { name: info.name as Text, description: info.description as Text })
        }
        // A sheet's values, read wherever a sheet is (`map.values.finds`, `acting.values.stealth`):
        // by the value's id, under `values.<id>`.
        if (extra.kind === 'sheet')
          for (const [id, v] of Object.entries(isRecord(data.values) ? data.values : {}))
            if (isRecord(v) && v.name !== undefined && !out.has(`values.${id}`))
              out.set(`values.${id}`, { name: v.name as Text, description: v.description as Text })
        if (extra.kind === 'travel-rules') {
          // The values of the day a system declares (lost…): also read as yesterday.<id>.
          for (const [id, v] of Object.entries(isRecord(data.values) ? data.values : {}))
            if (isRecord(v) && v.name !== undefined)
              out.set(id, { name: v.name as Text, description: v.description as Text })
          // What its rules read that nobody else names (a place's danger, an icon's guards).
          for (const [key, info] of Object.entries(isRecord(data.reads) ? data.reads : {}))
            if (isRecord(info) && !out.has(key))
              out.set(key, { name: info.name as Text, description: info.description as Text })
        }
        // A calendar's moon, read as `time.moons.<id>` (its phase): the moon's name.
        if (extra.kind === 'calendar' && Array.isArray(data.moons))
          for (const moon of data.moons)
            if (isRecord(moon) && typeof moon.id === 'string' && moon.name !== undefined)
              out.set(`moons.${moon.id}`, { name: moon.name as Text })
        // A progress clock, read as `world.clocks.<id>`: its name.
        if (extra.kind === 'clocks')
          for (const [id, c] of Object.entries(isRecord(data.clocks) ? data.clocks : {}))
            if (isRecord(c) && c.name !== undefined)
              out.set(`world.clocks.${id}`, {
                name: c.name as Text,
                description: c.description as Text,
              })
      }
    return out
  }
  const named = (key: string): ValueInfo => {
    const fromPack = declared().get(key)
    if (fromPack?.name !== undefined)
      return { name: capital(local(fromPack.name)), description: local(fromPack.description) }
    // A value of a sheet, wherever it's read from (`map.values.finds`: _Finds die_).
    const sheetValue = /(?:^|\.)values\.([\w-]+)$/.exec(key)
    const ofSheet = sheetValue && declared().get(`values.${sheetValue[1]}`)
    if (ofSheet?.name !== undefined)
      return { name: local(ofSheet.name), description: local(ofSheet.description) }
    const word = key.replaceAll('.', '_')
    const name = dictionary(`values.${word}`)
    if (name) return { name, description: dictionary(`valueHelp.${word}`) }
    // A family: "Moon: pale", "Yesterday: fordModifier"…
    const family = BUILT_IN_FAMILIES.find((f) => key.startsWith(`${f}.`))
    const familyName = family && dictionary(`values.${family.replaceAll('.', '_')}`)
    if (family && familyName) {
      const rest = key.slice(family.length + 1)
      const inner = rest && declared().get(rest)
      return {
        name: `${familyName}: ${(inner && local(inner.name)) || rest}`,
        description: dictionary(`valueHelp.${family.replaceAll('.', '_')}`),
      }
    }
    return {}
  }
  return (key) => {
    for (const k of lookupKeys(key)) {
      const info = named(k)
      if (info.name !== undefined) return info
    }
    return {}
  }
}
