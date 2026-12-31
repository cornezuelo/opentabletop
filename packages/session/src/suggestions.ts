import { isDiceTerm } from '@open-tabletop/dice'
import type { Compiled, Registry } from '@open-tabletop/oracle-engine'
import {
  availableActions,
  CHECK_MOMENTS,
  ENCOUNTER_MOMENTS,
  PRESENT_LEAVE,
  declaredValues,
  FACT_PATHS,
  choiceIds,
  ref,
} from '@open-tabletop/travel-engine'
import { travelSystems } from './trip'

const CONDITION_OPERATORS = new Set(['all', 'any', 'not'])
const COMPARISONS = new Set(['eq', 'not', 'in', 'gt', 'gte', 'lt', 'lte', 'exists'])

/**
 * Every name a table or a travel check can read, with the values it's known to take, for
 * suggestions while typing conditions, values and context. It gathers what the map and
 * trips provide (terrains, seasons, weather, modes, roads, the party) and what the loaded
 * packs use in their conditions, `set` values and bindings. `extra` adds the host's own
 * (a map's field keys and values, its tags…).
 */
export function contextSuggestions(
  registry: Registry,
  extra: Record<string, readonly string[]> = {},
  /**
   * `reads`: leave out what entries set (only what tables read). `packs`: only what these
   * packs' systems and definitions name (e.g. a map's system and the packs it adds);
   * absent: every pack's. `roller`: also whoever rolls (a roll mode's conditions).
   */
  {
    reads = false,
    packs,
    roller = false,
  }: { reads?: boolean; packs?: readonly string[]; roller?: boolean } = {},
): Record<string, string[]> {
  const ours = (pack: string | undefined) => !packs || (pack !== undefined && packs.includes(pack))
  const out = new Map<string, Set<string>>()
  const add = (key: string, ...values: unknown[]) => {
    if (!key) return
    if (!out.has(key)) out.set(key, new Set())
    for (const v of values)
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')
        out.get(key)!.add(String(v))
  }

  // A roll mode's conditions: what's rolled, by its kind and id and its tags.
  if (roller)
    for (const def of registry.definitions.values())
      if (def.kind !== 'deck' && ours(def.pack)) {
        add('rolled.id', `${def.kind}.${def.localId}`)
        add('rolled.pack', def.pack)
        add('rolled.tags', ...(def.tags ?? []))
      }
  // What a table's own roll gives its entries: its dice, and how it did against a number.
  add('dice.doubles', true, false)
  add('dice.faces')
  add('against.success', true, false)
  add('against.margin')
  add('against.target')
  // What the map and a trip always give.
  add('place.id')
  add('name')
  add('place.name')
  // Where in it the party stands, in a room (a cell of it): its own values.
  add('place.at.id')
  add('region')
  add('icon.id')
  add('token.name')
  add('token.kind', 'pc', 'npc', 'enemy', 'party')
  add('water', true, false)
  add('season', 'spring', 'summer', 'autumn', 'winter')
  add('day')
  // The moment: the hour (14.5 is 14:30), the calendar's watch, and the system's
  // marching hours as a number.
  add('hour')
  add('watch', 1, 2, 3, 4, 5, 6)
  add('monthDay')
  add('hoursPerDay')
  // The trip: hours marched today, actions taken, the way left, its days, visits here.
  add('marched')
  add('doneToday')
  add('routeLeft')
  add('arrived', true, false)
  add('tripDay')
  add('visits', 1)
  // What the trip has done so far (only by their full names).
  add('trip.places')
  // What a table naming the next piece sees.
  add('exit.kind')
  add('exit.tags')
  add('pieces.total', 1)
  add('trip.km')
  add('trip.hours')
  add('trip.checks')
  // The hex left when entering one, and the neighbours of where the party is.
  add('from.terrain')
  add('from.tags')
  add('from.region')
  add('around.terrain')
  add('around.tags')
  add('around.region')
  add('around.water', true, false)
  // The world clock's: each clock by its name as an id, and today's events.
  add('events')
  // What hit its minimum or maximum today (by full name), and the action under way.
  add('below')
  add('above')
  add('doing')
  add('connections', 'road', 'trail', 'river')
  // What the step crosses without following it (a river waded).
  add('trip.crossing', 'river')
  // The connection of the step: a drawn one (its id, tags, values and state in play) or the
  // road followed.
  add('connection.kind', 'road', 'trail', 'river')
  add('connection.tags')
  add('connection.id')
  add('connection.state')
  // The connections leaving the party's place, by kind (`place.connections: door`).
  add('place.connections', 'road', 'trail', 'river')
  // The terrains are the systems' (below) and the map's (the host's `extra`).
  add('terrain')
  add('tags')
  add('weather')
  add('mode')

  add('party.mode')

  const { systems } = travelSystems(registry)
  for (const {
    pack,
    rules,
    bindings,
    calendar,
    sheet,
    partySheet,
    mapSheet,
    placeSheet,
    factions,
    clocks,
    items,
    bestiary,
    templateSheets,
    encounter,
    scenes,
  } of systems) {
    // A system that isn't loaded names nothing.
    if (pack !== undefined && !ours(pack)) continue
    // The divisions of its calendar's day: the part it is (`time.meal: elevenses`), the
    // parts' tags (`time.tags: dark`) and when each starts (`system.meal.dinner`).
    for (const d of calendar?.divisions ?? []) {
      const parts = d.parts.map((p) => (d.numbered ? Number(p.id) : p.id))
      add(`time.${d.id}`, ...parts)
      if (!(d.id in FACT_PATHS)) add(d.id, ...parts)
      add('time.tags', ...d.parts.flatMap((p) => p.tags))
      for (const p of d.parts) add(`system.${d.id}.${p.id}`)
    }
    // Its fights in turns (and its other kinds of scene): which one it is, the round, whose
    // turn it is, that one's side and whom a foe aims at.
    if (encounter || scenes) {
      add('encounter.scene', ...(encounter ? ['fight'] : []), ...Object.keys(scenes ?? {}))
      add('encounter.round', 1, 2, 3)
      add('encounter.turn')
      add('encounter.side', 'party', 'foes')
      add('encounter.order')
      // Whom the foe whose turn it is aims at (`aim`), and that one's sheet.
      add('encounter.target')
      if (sheet)
        for (const value of Object.keys(sheet.def.values))
          add(`characters[encounter.target].values.${value}`)
    }
    // Every progress clock of the world, declared or made by hand (`from: world.clocks.ids`).
    add('world.clocks.ids', ...Object.keys(clocks?.def.clocks ?? {}))
    add('world.clocks.count')
    // Its progress clocks, by their declared ids: how many segments are filled.
    for (const [id, c] of Object.entries(clocks?.def.clocks ?? {}))
      add(`world.clocks.${id}`, ...Array.from({ length: c.segments + 1 }, (_, i) => i))
    // Its factions: each one's values and conditions, and who holds a hex.
    if (factions) {
      const ids = Object.keys(factions.def.factions)
      add('place.faction', ...ids)
      for (const who of ['faction', ...ids.map((id) => `factions.${id}`)]) {
        for (const value of Object.keys(factions.sheet.def.values)) add(`${who}.values.${value}`)
        add(`${who}.conditions`, ...Object.keys(factions.sheet.def.conditions))
        add(`${who}.territory`)
      }
    }
    // Its characters, by the values and conditions of their sheet.
    if (sheet) {
      add('party.members')
      const values = Object.keys(sheet.def.values)
      const conditions = Object.keys(sheet.def.conditions)
      const roles = Object.keys(bindings?.roles ?? {}).map((r) => `roles.${r}`)
      // The most and the least of each value among them.
      for (const value of values) {
        add(`party.highest.values.${value}`)
        add(`party.lowest.values.${value}`)
      }
      for (const who of ['acting', 'characters.<id>', ...roles, ...(roller ? ['roller'] : [])]) {
        for (const value of values) add(`${who}.values.${value}`)
        add(`${who}.conditions`, ...conditions)
        add(`${who}.tags`)
        for (const kind of Object.keys(sheet.def.relations)) add(`${who}.relations.${kind}`)
        // Its items: how many of each, their fields, every tag; its places.
        const fields = Object.keys(sheet.def.items?.fields ?? {})
        for (const c of items ?? [])
          for (const [id, item] of Object.entries(c.def.items)) {
            add(`${who}.items.${id}.count`)
            // Held unknown, and known: an entry that may be held unknown.
            if (item.unknown) {
              add(`${who}.items.${id}.unknown`)
              add(`${who}.items.${id}.known`)
            }
            for (const field of fields) add(`${who}.items.${id}.${field}`)
            add(`${who}.items.tags`, ...(item.tags ?? []))
          }
        // The item a Use took (`params.item`, its key): what it is, among those with a Use.
        const used = (items ?? []).flatMap((c) =>
          Object.entries(c.def.items).flatMap(([id, item]) => (item.use ? [id] : [])),
        )
        if (used.length) add(`${who}.items[params.item].id`, ...used)
        for (const place of Object.keys(sheet.def.items?.places ?? {})) {
          add(`${who}.places.${place}.used`)
          add(`${who}.places.${place}.room`)
          add(`${who}.places.${place}.keys`)
        }
        if (sheet.def.items !== undefined) {
          add(`${who}.carried.used`)
          add(`${who}.carried.keys`)
          if (sheet.def.items.room !== undefined) add(`${who}.carried.room`)
        }
      }
      // A catalogue's entries, by id: their numbers and tags (`items.gear.sword.price`).
      for (const c of items ?? []) {
        const cat = c.id.split('/').pop()!
        for (const [id, entry] of Object.entries(c.def.items)) {
          for (const [field, n] of Object.entries(entry))
            if (typeof n === 'number') add(`items.${cat}.${id}.${field}`)
          if (entry.tags?.length) add(`items.${cat}.${id}.tags`, ...entry.tags)
        }
      }
      // Where the characters are tied to the hex (it, its region, a place in it).
      add('place.related')
      for (const kind of Object.keys(sheet.def.relations)) add(`place.relations.${kind}`)
    }
    // Those present: copies of its templates here, how many of each, their tags.
    if (bestiary?.length) {
      const templates = bestiary.flatMap((b) => Object.entries(b.def.templates))
      add('present.ids')
      add('present.count')
      add('present.fighters.count')
      add('present.fighters.ids')
      add('present.tags', ...new Set(templates.flatMap(([, t]) => t.tags ?? [])))
      add(
        'present.conditions',
        ...new Set(Object.values(templateSheets ?? {}).flatMap((s) => Object.keys(s.conditions))),
      )
      for (const [id] of templates) {
        add(`present.${id}.count`)
        add(`present.${id}.ids`)
      }
      // The party's allies (templates on its side), and a copy's side.
      if (
        bestiary.some(
          (b) => b.def.side === 'party' || templates.some(([, t]) => t.side === 'party'),
        )
      ) {
        add('party.allies.count')
        add('party.allies.ids')
        add('party.allies.fighters.count')
        add('party.allies.fighters.ids')
        add('party.fighters.ids')
        add('party.allies.tags')
        add('party.allies.conditions')
        for (const sheet of Object.values(templateSheets ?? {}))
          for (const value of Object.keys(sheet.values)) {
            add(`party.allies.highest.values.${value}`)
            add(`party.allies.lowest.values.${value}`)
          }
      }
      add('acting.side', 'foes', 'party')
      add('characters.<id>.side', 'foes', 'party')
      // Each copy by its id, with its sheet's values and conditions; the most and the least
      // of each value among them.
      for (const sheet of Object.values(templateSheets ?? {})) {
        for (const value of Object.keys(sheet.values)) {
          add(`characters.<id>.values.${value}`)
          add(`present.highest.values.${value}`)
          add(`present.lowest.values.${value}`)
        }
        add('characters.<id>.conditions', ...Object.keys(sheet.conditions))
      }
    }
    if (calendar) {
      const def = calendar.def
      add('month', ...def.months.map((m) => m.id))
      add('year')
      add('weekday', ...(def.weekdays ?? []).map((w) => w.id))
      for (const moon of def.moons ?? []) add(`moons.${moon.id}`, 'new', 'waxing', 'full', 'waning')
      add('holidays', ...(def.holidays ?? []).map((h) => h.id))
      add('season', ...def.months.flatMap((m) => (m.season ? [m.season] : [])))
    }
    add('terrain', ...Object.keys(rules.terrains))
    add('from.terrain', ...Object.keys(rules.terrains))
    add('around.terrain', ...Object.keys(rules.terrains))
    add('weather', ...Object.keys(rules.weather ?? {}))
    add('mode', ...Object.keys(rules.modes))
    add('party.mode', ...Object.keys(rules.modes))
    add('connections', ...Object.keys(rules.connections ?? {}))
    add('connection.kind', ...Object.keys(rules.connections ?? {}))
    add(
      'trip.crossing',
      ...Object.entries(rules.connections ?? {}).flatMap(([k, c]) => (c.crossing ? [k] : [])),
    )
    add('place.connections', ...Object.keys(rules.connections ?? {}))
    for (const kind of Object.keys(rules.connections ?? {})) {
      add(`place.connections.${kind}.state`)
      // Those of the kind, by id: all of them, and those at hand (touching the party's cell).
      add(`place.connections.${kind}.ids`)
      add(`place.connections.${kind}.near`)
    }
    // The party's own sheet, and its items with its members': what they spent and gained,
    // and what hit a bound, by full name.
    const numbers = [
      ...Object.keys(partySheet?.def.values ?? {}).map((v) => `party.values.${v}`),
      ...Object.keys(mapSheet?.def.values ?? {}).map((v) => `map.values.${v}`),
      ...Object.keys(placeSheet?.def.values ?? {}).map((v) => `place.values.${v}`),
      ...[...new Set((items ?? []).flatMap((c) => Object.keys(c.def.items)))].map(
        (id) => `party.items.${id}`,
      ),
    ]
    for (const value of Object.keys(partySheet?.def.values ?? {})) add(`party.values.${value}`)
    if (partySheet) add('party.conditions', ...Object.keys(partySheet.def.conditions))
    // The map the party is on: its own sheet.
    for (const value of Object.keys(mapSheet?.def.values ?? {})) add(`map.values.${value}`)
    if (mapSheet) add('map.conditions', ...Object.keys(mapSheet.def.conditions))
    if (mapSheet) add('map.tags')
    // The place the party is on: its own sheet.
    for (const value of Object.keys(placeSheet?.def.values ?? {})) add(`place.values.${value}`)
    if (placeSheet) add('place.conditions', ...Object.keys(placeSheet.def.conditions))
    // Every one the party holds by its key (`from: party.carried.keys`).
    if (items?.length) add('party.carried.keys')
    for (const c of items ?? [])
      for (const [id, item] of Object.entries(c.def.items)) {
        add(`party.items.${id}.count`)
        if (item.unknown) {
          add(`party.items.${id}.unknown`)
          add(`party.items.${id}.known`)
        }
        add('party.items.tags', ...(item.tags ?? []))
      }
    for (const path of numbers) {
      add(`trip.spent.${path}`)
      add(`trip.gained.${path}`)
    }
    const stats = Object.keys(bindings?.stats ?? {}).map((s) => `party.stats.${s}`)
    add('below', ...numbers, ...stats)
    add('above', ...numbers, ...stats)
    for (const check of rules.checks ?? []) {
      condition(check.when, add)
      condition(check.unless, add)
    }
    // The values of the day it declares (lost…), today and the day after.
    for (const value of Object.keys(declaredValues(rules))) {
      add(value, true, false)
      add(`today.${value}`, true, false)
      add(`yesterday.${value}`, true, false)
    }
    const taken = Object.keys(availableActions(rules).all)
    add('doing', ...taken)
    add('doneToday', ...taken)
    add('moment', ...CHECK_MOMENTS, ...taken.map((a) => ref('actions', a)))
    if (encounter) add('moment', ...ENCOUNTER_MOMENTS)
    if (bestiary?.length) add('moment', PRESENT_LEAVE)
    for (const id of taken) add(`trip.taken.${id}`)
    for (const action of Object.values(availableActions(rules).all)) {
      condition(action.when, add)
      condition(action.unless, add)
      // Its parameters, with their choices (`params.until: place`).
      for (const [id, param] of Object.entries(action.params ?? {}))
        add(`params.${id}`, ...choiceIds(param))
    }
    for (const stat of Object.keys(bindings?.stats ?? {})) {
      add(stat)
      add(`party.stats.${stat}`)
    }
    for (const binding of Object.values(bindings?.on ?? {}))
      for (const [key, value] of Object.entries(binding.context ?? {})) add(key, value)
  }

  for (const [id, def] of registry.definitions)
    if (ours(id.split('/')[0])) definition(def, add, reads ? () => {} : add)
  for (const [key, values] of Object.entries(extra)) add(key, ...values)
  // Every short name by its full name too (`terrain` → `place.terrain`, `moons.pale` →
  // `time.moons.pale`), with the same values.
  for (const [key, values] of [...out]) {
    const [head, ...rest] = key.split('.')
    const full = FACT_PATHS[head]
    if (full) add([full, ...rest].join('.'), ...values)
  }
  return Object.fromEntries([...out].map(([key, values]) => [key, [...values].sort()]))
}

type Add = (key: string, ...values: unknown[]) => void

const TEMPLATE = /\{\{\s*([\w.]+)\s*\}\}/g

/**
 * Names read in `{{…}}` templates (dice, `result`: what was rolled next, and `roll`: the
 * table's own roll, left out).
 */
function templates(text: string | undefined, add: Add): void {
  for (const m of (text ?? '').matchAll(TEMPLATE))
    if (!isDiceTerm(m[1]) && m[1] !== 'result' && m[1] !== 'roll' && !m[1].startsWith('result.'))
      add(m[1])
}

/** What a definition reads (conditions, templates) and, through `set`, what it gives. */
function definition(def: Compiled, add: Add, addSet: Add): void {
  const lists =
    def.kind === 'table' ? [def] : def.kind === 'oracle' ? Object.values(def.variants) : []
  for (const list of lists) {
    templates(list.roll, add)
    for (const entry of list.entries) {
      condition(entry.when, add)
      templates(entry.result, add)
      values(entry.set, addSet)
    }
  }
  if (def.kind === 'oracle')
    for (const [input, spec] of Object.entries(def.inputs)) addSet(input, ...spec.options)
  if (def.kind === 'generator')
    for (const field of def.fields) {
      condition(field.when, add)
      templates(field.roll, add)
      if (typeof field.value === 'string') templates(field.value, add)
      values(field.context, addSet)
    }
  if (def.kind === 'deck') for (const card of def.cards) values(card.set, addSet)
}

/** Keys and plain values of a condition, through all / any / not and comparisons. */
function condition(cond: unknown, add: Add): void {
  if (typeof cond !== 'object' || cond === null) return
  for (const [key, matcher] of Object.entries(cond as Record<string, unknown>)) {
    if (CONDITION_OPERATORS.has(key) && typeof matcher === 'object' && matcher !== null) {
      const isComparison = Object.keys(matcher).every((k) => COMPARISONS.has(k))
      if (key !== 'not' || !isComparison) {
        for (const sub of Array.isArray(matcher) ? matcher : [matcher]) condition(sub, add)
        continue
      }
    }
    if (Array.isArray(matcher)) add(key, ...matcher)
    else if (typeof matcher === 'object' && matcher !== null)
      for (const [op, v] of Object.entries(matcher))
        if (op !== 'exists') add(key, ...(Array.isArray(v) ? v : [v]))
        else add(key)
    else add(key, matcher)
  }
}

/** `set` and context values: their keys (nested ones dotted) and plain values. */
function values(record: Record<string, unknown> | undefined, add: Add, prefix = ''): void {
  for (const [key, value] of Object.entries(record ?? {})) {
    if (typeof value === 'object' && value !== null && !Array.isArray(value))
      values(value as Record<string, unknown>, add, `${prefix}${key}.`)
    else if (typeof value === 'string' && value.includes('{{')) add(`${prefix}${key}`)
    else add(`${prefix}${key}`, ...(Array.isArray(value) ? value : [value]))
  }
}

/**
 * Names an entry can set (`set: { … }`), with known values: what trips understand (lost,
 * weather, fatigue, stats), what discovery reads (terrain, tags, name, poi) and
 * what the loaded packs already set. Nested ones are dotted (party.morale).
 */
export function setSuggestions(registry: Registry): Record<string, string[]> {
  const out = new Map<string, Set<string>>()
  const add: Add = (key, ...values) => {
    if (!key) return
    if (!out.has(key)) out.set(key, new Set())
    for (const v of values)
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')
        out.get(key)!.add(String(v))
  }
  add('weather')
  add('terrain')
  add('tags')
  add('name')
  add('poi', false)
  const { systems } = travelSystems(registry)
  for (const { rules, bindings } of systems) {
    add('weather', ...Object.keys(rules.weather ?? {}))
    add('terrain', ...Object.keys(rules.terrains))
    for (const value of Object.keys(declaredValues(rules))) add(value, true)
    for (const stat of Object.keys(bindings?.stats ?? {})) add(`stats.${stat}`)
  }
  for (const def of registry.definitions.values()) {
    const entries =
      def.kind === 'table'
        ? def.entries
        : def.kind === 'oracle'
          ? Object.values(def.variants).flatMap((v) => v.entries)
          : def.kind === 'deck'
            ? def.cards
            : []
    for (const entry of entries) values(entry.set, add)
  }
  return Object.fromEntries([...out].map(([key, values]) => [key, [...values].sort()]))
}

/**
 * Paths effects can change (`effects: { party.stats.morale: -1 }`): the party's declared
 * stats, its sheet and items, its characters' values and conditions, and places made on the
 * party's hex (`place.pois.<id>`), in every loaded system; and the values in play of the step's
 * connection (`connection.state`) and of those leaving the place (`place.connections.<kind>.state`).
 */
export function effectSuggestions(registry: Registry): Record<string, string[]> {
  // The connection of the step (a door opened): a value of it in play, any the system reads.
  const out: Record<string, string[]> = { 'connection.state': ['open', 'shut'] }
  for (const {
    bindings,
    sheet,
    partySheet,
    mapSheet,
    placeSheet,
    factions,
    clocks,
    items,
    bestiary,
    templateSheets,
    places,
    rules,
    encounter,
    scenes,
  } of travelSystems(registry).systems) {
    // What lies ahead, seen without going.
    out['place.ahead'] = ['1']
    // The connections of a kind leaving the party's place (a hidden path found).
    // and a way of a kind into a new map, made from it.
    for (const kind of Object.keys(rules.connections ?? {})) {
      out[`place.connections.${kind}.state`] = ['open', 'shut']
      out[`place.ways.${kind}`] = ['1']
    }
    // A fight in turns (or another kind of scene, by its id) started or ended, and which side
    // goes first.
    if (encounter || scenes) {
      out.encounter = [...(encounter ? ['start'] : []), ...Object.keys(scenes ?? {}), 'end']
      out['encounter.first'] = ['party', 'foes']
      out['encounter.next'] = ['acting']
    }
    // Places made on the party's hex from its catalogues.
    for (const c of places ?? [])
      for (const id of Object.keys(c.def.places)) out[`place.pois.${id}`] = ['1']
    // Those present: copies of its templates made or taken away, and every one of them (of a
    // template, or all) changed by its sheet's values and conditions.
    for (const b of bestiary ?? [])
      for (const id of Object.keys(b.def.templates)) out[`present.${id}`] = ['1', '-1', '=0']
    if (bestiary?.length) {
      // One of them changing sides: won over to the party, or turned on it.
      out['characters.<id>.side'] = ['party', 'foes']
      const whos = [
        'present.all',
        'party.allies',
        ...bestiary.flatMap((b) => Object.keys(b.def.templates).map((id) => `present.${id}`)),
      ]
      for (const sheet of Object.values(templateSheets ?? {}))
        for (const who of whos) {
          for (const value of Object.keys(sheet.values)) out[`${who}.values.${value}`] = ['-1']
          for (const c of Object.keys(sheet.conditions))
            out[`${who}.conditions.${c}`] = ['true', 'false']
        }
    }
    // Its progress clocks: segments filled (or emptied) by a result.
    for (const id of Object.keys(clocks?.def.clocks ?? {})) out[`world.clocks.${id}`] = ['1', '-1']
    // A faction's turn: its own values, another's, its territory, the world's clocks.
    if (factions)
      for (const who of [
        'faction',
        ...Object.keys(factions.def.factions).map((id) => `factions.${id}`),
      ]) {
        for (const value of Object.keys(factions.sheet.def.values))
          out[`${who}.values.${value}`] = []
        for (const c of Object.keys(factions.sheet.def.conditions))
          out[`${who}.conditions.${c}`] = ['true', 'false']
        out[`${who}.territory`] = ['1', '-1']
      }
    for (const stat of Object.keys(bindings?.stats ?? {})) out[`party.stats.${stat}`] = []
    // The party's own sheet, and its items with its members' (shared out among them).
    for (const value of Object.keys(partySheet?.def.values ?? {})) out[`party.values.${value}`] = []
    for (const c of Object.keys(partySheet?.def.conditions ?? {}))
      out[`party.conditions.${c}`] = ['true', 'false']
    // The map the party is on: its own sheet.
    for (const value of Object.keys(mapSheet?.def.values ?? {})) out[`map.values.${value}`] = []
    for (const c of Object.keys(mapSheet?.def.conditions ?? {}))
      out[`map.conditions.${c}`] = ['true', 'false']
    // The place the party is on: its own sheet.
    for (const value of Object.keys(placeSheet?.def.values ?? {})) out[`place.values.${value}`] = []
    for (const c of Object.keys(placeSheet?.def.conditions ?? {}))
      out[`place.conditions.${c}`] = ['true', 'false']
    for (const c of items ?? [])
      for (const [id, item] of Object.entries(c.def.items)) {
        out[`party.items.${id}`] = ['1', '-1']
        // Handed to someone: whoever holds one gives it.
        out[`party.items.${id}.to`] = ['acting', '{{params.who}}']
        // Given held unknown, or identified.
        if (item.unknown) {
          out[`party.items.${id}.unknown`] = ['1', '-1']
          out[`party.items.${id}.known`] = ['1']
        }
      }
    // Its characters: every member, the one acting, one by id.
    const roles = Object.keys(bindings?.roles ?? {}).map((r) => `roles.${r}`)
    for (const who of sheet ? ['party.members', 'acting', 'characters.<id>', ...roles] : []) {
      for (const value of Object.keys(sheet!.def.values)) out[`${who}.values.${value}`] = []
      for (const condition of Object.keys(sheet!.def.conditions))
        out[`${who}.conditions.${condition}`] = ['true', 'false']
      // Its items: given and taken (`-1`), and the first one's fields (a torch's uses).
      const fields = Object.keys(sheet!.def.items?.fields ?? {})
      // Where it's moved to: a place of the sheet's (a thing knocked out of a hand).
      const places = Object.keys(sheet!.def.items?.places ?? {})
      for (const c of items ?? [])
        for (const [id, item] of Object.entries(c.def.items)) {
          out[`${who}.items.${id}`] = ['1', '-1']
          if (places.length) out[`${who}.items.${id}.place`] = places
          // Handed to another: one here, the one acting, a parameter's choice.
          out[`${who}.items.${id}.to`] = ['acting', '{{params.who}}']
          if (item.unknown) {
            out[`${who}.items.${id}.unknown`] = ['1', '-1']
            out[`${who}.items.${id}.known`] = ['1']
          }
          for (const field of fields) out[`${who}.items.${id}.${field}`] = ['-1']
        }
    }
  }
  return out
}
