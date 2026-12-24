import { PACK_FORMAT, writeRef } from '@open-tabletop/oracle-engine'
import {
  DEFAULT_SYSTEM,
  definitionId,
  localize,
  NO_TRAVEL,
  type LocalizedText,
  type TravelSystem,
} from '@open-tabletop/session'
import {
  FACTION_SHEET,
  LAND_STARTS,
  MANIFEST_FILE,
  manifestOf,
  PARTY_SHEET,
  MAP_SHEET,
  PLACE_SHEET,
  SYSTEM_TEMPLATES,
  type LandStart,
  type PackFile,
} from '@open-tabletop/pack-ui'
import { appendDefinition, freeId, readDefinition, setIn } from '@open-tabletop/pack-ui/yaml'
import { parseDocument, stringify } from 'yaml'
import { getLocale } from './i18n'
import { library } from './packs.svelte'
import type { PartSource } from './partDoc.svelte'
import type { DocSource } from './systemDoc.svelte'

/** "My Rules!" → "my-rules" (a pack id). */
export const slugify = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'my-system'

/**
 * The Generic rules' travel rules as Core writes them (`core/travel.yaml`), without kind
 * and id: what a new system starts from, to see and change. Their day is named by parts of
 * Core's calendar, so a system that takes them names that calendar too.
 */
function coreRules(): Record<string, unknown> {
  const root = library.rootOf(DEFAULT_SYSTEM)
  const text = root ? library.readFile(root, 'travel.yaml') : undefined
  const raw = (text && readDefinition(text, '@travel-rules/default')) || { ...NO_TRAVEL }
  const rest: Record<string, unknown> = { ...raw }
  delete rest.kind
  delete rest.id
  return rest
}

/**
 * The Generic rules' party sheet as Core writes it (`core/sheet.yaml`): the party's food the
 * rules eat is one of its values, so a new system that starts from them has it too.
 */
function coreParty(): Record<string, unknown> | undefined {
  const root = library.rootOf(DEFAULT_SYSTEM)
  const text = root ? library.readFile(root, 'sheet.yaml') : undefined
  return (text && readDefinition(text, '@sheet/party')) || undefined
}

/** A reference written in Core, as another pack names it (`weather.default` → `core/weather.default`). */
const fromCore = (ref: unknown): string | undefined =>
  typeof ref === 'string' ? (ref.includes('/') ? ref : `${DEFAULT_SYSTEM}/${ref}`) : undefined

/**
 * What resolves the Generic rules' checks (Core's bindings, `on`), named from another
 * pack, and the weather models they roll (Core's system's `weather`) and the places its
 * exploring makes (`places`): a copy of the rules keeps its checks bound to Core's tables,
 * weather and places.
 */
function coreChecks(): {
  on: Record<string, unknown>
  weather: string[]
  places: string[]
  encounter?: Record<string, unknown>
  scenes?: Record<string, unknown>
} {
  const root = library.rootOf(DEFAULT_SYSTEM)
  const read = (file: string, at: string) => {
    const text = root ? library.readFile(root, file) : undefined
    return (text && readDefinition(text, at)) || {}
  }
  const on: Record<string, unknown> = {}
  const bound = read('travel.yaml', '@bindings/default').on
  for (const [event, value] of Object.entries((bound ?? {}) as Record<string, object>)) {
    const v = value as { resolve?: unknown; weather?: unknown }
    on[event] = {
      ...value,
      ...(v.resolve !== undefined && { resolve: fromCore(v.resolve) }),
      ...(v.weather !== undefined && { weather: fromCore(v.weather) }),
    }
  }
  const declared = read('system.yaml', '@system/default')
  const list = (listed: unknown) =>
    (Array.isArray(listed) ? listed : [listed]).flatMap((r) => fromCore(r) ?? [])
  // How its fights go in turns (the rules' Fight, Strike and Victory hear them), what a foe
  // does on its turn named from Core.
  const fights = declared.encounter as Record<string, unknown> | undefined
  const encounter = fights && {
    ...fights,
    ...(fights.foes !== undefined && { foes: fromCore(fights.foes) }),
  }
  // Its other kinds of scene (a contest), each foe's turn named from Core as the fight's.
  const kinds = declared.scenes as Record<string, Record<string, unknown>> | undefined
  const scenes =
    kinds &&
    Object.fromEntries(
      Object.entries(kinds).map(([id, k]) => [
        id,
        { ...k, ...(k.foes !== undefined && { foes: fromCore(k.foes) }) },
      ]),
    )
  // The places its exploring may make (`place.pois.landmark`), Core's own.
  return {
    on,
    weather: list(declared.weather),
    places: list(declared.places),
    ...(encounter && { encounter }),
    ...(scenes && { scenes }),
  }
}

/** Core as a dependency (`core: '>=<its version>'`), for a pack that takes its calendar. */
function coreDependency(): Record<string, string> {
  const version = library.registry.packs.get(DEFAULT_SYSTEM)?.manifest.version
  return version ? { [DEFAULT_SYSTEM]: `>=${version}` } : {}
}

/**
 * A new pack of the user's that is a travel system: a `kind: system` naming a copy of the
 * Generic rules to start from, with a copy of their party sheet (the food they eat), Core's
 * calendar (their day is named by its parts), bindings that roll their checks as Core does
 * (its weather model), and its fights in turns (the rules' Fight and Strike play them). Returns its id (also its folder), or null if that id is taken.
 */
export function createSystem(
  name: string,
  /** More parts its `kind: system` names (Core's, for a copy of the Generic rules). */
  parts: Record<string, unknown> = {},
): string | null {
  const id = slugify(name)
  if (library.pack(id) || library.rootOf(id)) return null
  const manifest = stringify({
    id,
    name: name.trim() || id,
    version: '0.1.0',
    format: PACK_FORMAT,
    locale: getLocale(),
    license: 'CC-BY-4.0',
    ...(Object.keys(coreDependency()).length && { dependencies: coreDependency() }),
  })
  const withCore = Object.keys(coreDependency()).length > 0
  const checks = withCore ? coreChecks() : { on: {}, weather: [], places: [] }
  const party = coreParty()
  const system = stringify({
    kind: 'system',
    id: 'default',
    travel: 'travel-rules.default',
    bindings: 'bindings.default',
    ...(party && { partySheet: 'sheet.party' }),
    ...(withCore && { calendar: CORE_CALENDAR }),
    ...(checks.weather.length && { weather: checks.weather }),
    ...(checks.places.length && { places: checks.places }),
    ...(checks.encounter && { encounter: checks.encounter }),
    ...(checks.scenes && { scenes: checks.scenes }),
    ...parts,
  })
  const rules = stringify({ kind: 'travel-rules', id: 'default', ...coreRules() })
  const bindings = stringify({ kind: 'bindings', id: 'default', on: checks.on, stats: {} })
  library.addPack({
    root: id,
    origin: 'user',
    files: [
      { path: 'pack.yaml', content: manifest },
      { path: 'system.yaml', content: system },
      { path: 'travel.yaml', content: `${rules}---\n${bindings}` },
      ...(party ? [{ path: 'sheet.yaml', content: stringify({ ...party, id: 'party' }) }] : []),
    ],
  })
  return id
}

/**
 * An example map of a duplicated pack, made the duplicate's: what named the original pack
 * (its system, its campaign: both by the pack's id) names the new one, its campaign is
 * called as the duplicate, and its maps get ids of their own (so Map keeps them
 * apart from the original's examples). Unreadable files are kept as they are.
 */
function duplicateMap(json: string, from: string, to: string, name: string): string {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return json
  }
  const maps = (data as { maps?: { id?: unknown }[] }).maps ?? []
  const renamed = new Map<string, string>([[from, to]])
  for (const m of maps) if (typeof m.id === 'string') renamed.set(m.id, `${m.id}-${to}`)
  const walk = (value: unknown): unknown =>
    typeof value === 'string'
      ? (renamed.get(value) ?? value)
      : Array.isArray(value)
        ? value.map(walk)
        : value && typeof value === 'object'
          ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v)]))
          : value
  const out = walk(data) as { campaign?: { name?: string } }
  if (out.campaign) out.campaign.name = name
  return `${JSON.stringify(out, null, 2)}\n`
}

/**
 * An independent duplicate of a system, to change as you like (the Generic rules, the Grey
 * Marches, one of yours): a new pack of yours with everything its pack has (the system and
 * every part it names, its tables, its translations, its example maps), under a new id; the
 * original is never touched. Its pack's dependencies stay (what it brings from them is
 * shared, not copied); its example maps play the duplicate, in a campaign of their own
 * (`duplicateMap`). A personal-use pack's
 * duplicate stays personal use. Named `name`, or `name 2`, `name 3`… when taken; returns the
 * duplicate system's id.
 */
export function duplicateSystem(system: TravelSystem, name: string): string | null {
  const root = systemRoot(system)
  const pack = root ? library.pack(root) : undefined
  if (!root || !pack) return null
  let id = ''
  let shown = name.trim()
  for (let n = 1; n < 100 && !id; n++) {
    shown = n === 1 ? name.trim() : `${name.trim()} ${n}`
    const candidate = slugify(shown)
    if (!library.pack(candidate) && !library.rootOf(candidate)) id = candidate
  }
  if (!id) return null
  const manifest = parseDocument(library.readFile(root, MANIFEST_FILE) ?? '')
  manifest.set('id', id)
  manifest.set('name', shown)
  manifest.set('version', '0.1.0')
  // The system duplicated: named as given (its translations of the old name dropped), with
  // no description of the original's.
  const declared = systemFile(system)?.system
  const localId = declared?.id ?? 'default'
  const files = pack.files.flatMap((f): PackFile[] => {
    if (f.path === MANIFEST_FILE) return []
    if (/\.otd\.json$/.test(f.path))
      return [{ path: f.path, content: duplicateMap(f.content, root, id, shown) }]
    if (declared && f.path === declared.path) {
      let content = setIn(f.content, `@system/${localId}`, ['name'], shown)
      content = setIn(content, `@system/${localId}`, ['description'], undefined)
      return [{ path: f.path, content }]
    }
    if (
      declared &&
      f.path.replace(/^locales\/[^/]+\//, '') === declared.path &&
      f.path !== declared.path
    ) {
      const overlay = parseDocument(f.content)
      overlay.deleteIn([`system/${localId}`, 'name'])
      overlay.deleteIn([`system/${localId}`, 'description'])
      return [{ path: f.path, content: overlay.toString() }]
    }
    return [{ path: f.path, content: f.content }]
  })
  library.addPack({
    root: id,
    origin: 'user',
    ...(pack.personal && { personal: true }),
    files: [{ path: MANIFEST_FILE, content: manifest.toString() }, ...files],
  })
  return localId === 'default' ? id : `${id}/${localId}`
}

/**
 * Whether a system can be deleted here: one of your own packs (made or imported here), not
 * your copy of a bundled one (that's reverted instead).
 */
export function canDelete(system: TravelSystem): boolean {
  const root = systemRoot(system)
  return !!root && library.pack(root)?.origin === 'user' && !library.bundledPack(root)
}

/** Deletes a system of yours: its whole pack, with every other definition in it. Undoable. */
export function deleteSystem(system: TravelSystem): boolean {
  const root = systemRoot(system)
  if (!root || !canDelete(system)) return false
  library.removePack(root)
  return true
}

/**
 * Where a system's travel rules (and its bindings, when they're in the same pack) are
 * written, to edit them; null for a system without travel rules (or another pack's).
 */
export function rulesFile(system: TravelSystem): DocSource | null {
  const rules = system.sources?.rules
  const root = rules && library.rootOf(rules.pack)
  if (!rules || !root) return null
  const local = (file: string) => file.slice(root.length + 1)
  const bindings = system.sources?.bindings
  const declared = system.sources?.system
  return {
    root,
    path: local(rules.file),
    rulesId: rules.id,
    ...(bindings &&
      bindings.pack === rules.pack && {
        bindings: { path: local(bindings.file), id: bindings.id },
      }),
    ...(declared &&
      declared.pack === rules.pack && { system: { path: local(declared.file), id: declared.id } }),
  }
}

/** The pack a system is declared in, by its root (undefined for one that isn't loaded). */
export const systemRoot = (system: TravelSystem): string | undefined =>
  system.pack ? library.rootOf(system.pack) : undefined

/**
 * Where a system's `kind: system` is written, to edit it on its page, with its travel rules
 * and bindings when they're in its own pack; null for an older pack's implicit one (which
 * has none: see `declareSystem`).
 */
export function systemFile(system: TravelSystem): DocSource | null {
  const declared = system.sources?.system
  const root = systemRoot(system)
  if (!declared || !root) return null
  const local = (file: string) => file.slice(root.length + 1)
  const own = rulesFile(system)
  return {
    ...(own?.root === root ? own : { root, path: local(declared.file) }),
    system: { path: local(declared.file), id: declared.id },
  }
}

/** Core's calendar, as a system names it: the Generic rules' day is named by its parts. */
const CORE_CALENDAR = writeRef('calendar', 'default', DEFAULT_SYSTEM)

/**
 * The parts a system can name, by kind, as it names them: its pack's as `kind.id`, its
 * dependencies' as `pack/kind.id`.
 */
export type PartKind =
  | 'travel-rules'
  | 'bindings'
  | 'calendar'
  | 'weather'
  | 'land'
  | 'sheet'
  | 'items'
  | 'bestiary'
  | 'places'
  | 'pieces'
  | 'factions'
  | 'clocks'
  | 'world'

export function partChoices(system: TravelSystem, kind: PartKind): string[] {
  const pack = system.pack
  if (!pack) return []
  return [pack, ...dependencies(system)].flatMap((owner) =>
    (library.registry.extras.get(owner) ?? [])
      .filter((e) => e.kind === kind)
      .map((e) => writeRef(kind, e.id ?? 'default', owner === pack ? undefined : owner)),
  )
}

/**
 * The name of one of `partChoices` (a calendar's, a weather model's…) in the UI's
 * language, or undefined when the definition has none.
 */
export function partName(system: TravelSystem, kind: PartKind, choice: string): string | undefined {
  const [owner, id] = definitionId(choice, system.pack).split('/', 2)
  const extra = (library.registry.extras.get(owner) ?? []).find(
    (e) => e.kind === kind && (e.id ?? 'default') === id,
  )
  const locale = library.registry.packs.get(owner)?.manifest.locale
  return localize(extra?.data.name as LocalizedText | undefined, getLocale(), locale) || undefined
}

/** The packs a system's pack depends on (the only ones it can bring or take parts from). */
export function dependencies(system: TravelSystem): string[] {
  const manifest = system.pack ? library.registry.packs.get(system.pack)?.manifest : undefined
  return Object.keys(manifest?.dependencies ?? {})
}

/**
 * New parts for a system: a copy of the Generic rules to start from, or empty bindings,
 * appended to its pack's `travel.yaml` (created if missing) under a free id, and named in
 * the system. Returns the id, or null when the system has no `kind: system` to name it.
 */
export function createPart(system: TravelSystem, kind: 'travel-rules' | 'bindings'): string | null {
  const source = systemFile(system)
  if (!source?.system) return null
  const { root } = source
  const taken = partChoices(system, kind)
    .filter((ref) => !ref.includes('/'))
    .map((ref) => ref.slice(kind.length + 1))
  const id = freeId('default', taken)
  const definition =
    kind === 'travel-rules' ? { kind, id, ...coreRules() } : { kind, id, on: {}, stats: {} }
  const file = 'travel.yaml'
  const named = source.system
  // One step for ↶: the new part and its name in the system.
  library.batch(() => {
    library.writeFile(root, file, appendDefinition(library.readFile(root, file) ?? '', definition))
    const declared = library.readFile(root, named.path) ?? ''
    let next = setIn(
      declared,
      `@system/${named.id}`,
      [kind === 'travel-rules' ? 'travel' : 'bindings'],
      writeRef(kind, id),
    )
    // The Generic rules' day is named by parts of Core's calendar: a system with no
    // calendar that can take Core's names it.
    if (
      kind === 'travel-rules' &&
      !system.calendar &&
      dependencies(system).includes(DEFAULT_SYSTEM)
    )
      next = setIn(next, `@system/${named.id}`, ['calendar'], CORE_CALENDAR)
    library.writeFile(root, named.path, next)
  })
  return id
}

/**
 * Writes an older pack's implicit system as a `kind: system` (in `system.yaml`), naming
 * what it uses today: its travel rules, bindings and calendar, and the weather models its
 * bindings resolve checks with (its own or its dependencies'). Plays the same afterwards.
 */
export function declareSystem(system: TravelSystem): boolean {
  const root = systemRoot(system)
  const pack = system.pack
  if (!root || !pack || system.sources?.system) return false
  const extras = library.registry.extras.get(pack) ?? []
  const idOf = (kind: string) => {
    const found = extras.find((e) => e.kind === kind)
    return found && (found.id ?? 'default')
  }
  const deps = dependencies(system)
  const weather = [
    ...new Set(
      Object.values(system.bindings?.on ?? {}).flatMap((b) => {
        const ref = b.weather
        if (!ref) return []
        const [owner, id] = ref.includes('/') ? ref.split('/', 2) : [pack, ref]
        const written = writeRef('weather', id, owner === pack ? undefined : owner)
        return owner === pack || deps.includes(owner) ? [written] : []
      }),
    ),
  ]
  const definition: Record<string, unknown> = { kind: 'system', id: 'default' }
  const travel = idOf('travel-rules')
  const bindings = idOf('bindings')
  const calendar = idOf('calendar')
  if (travel) definition.travel = writeRef('travel-rules', travel)
  if (bindings) definition.bindings = writeRef('bindings', bindings)
  if (calendar) definition.calendar = writeRef('calendar', calendar)
  if (weather.length) definition.weather = weather
  const file = 'system.yaml'
  library.writeFile(root, file, appendDefinition(library.readFile(root, file) ?? '', definition))
  return true
}

/** The kinds of definition a system's tabs edit besides its rules and bindings. */
export type PartTabKind =
  | 'calendar'
  | 'weather'
  | 'land'
  | 'roll-modes'
  | 'dice'
  | 'sheet'
  | 'items'
  | 'bestiary'
  | 'places'
  | 'pieces'
  | 'factions'
  | 'clocks'
  | 'world'

/** Where a part named `ref` (`kind.id` of the system's pack, or `pack/kind.id`) is written. */
function partSource(pack: string, kind: string, ref: string): PartSource | null {
  const [owner, id] = definitionId(ref, pack).split('/', 2)
  const extra = (library.registry.extras.get(owner) ?? []).find(
    (e) => e.kind === kind && (e.id ?? 'default') === id,
  )
  const root = library.rootOf(owner)
  if (!extra || !root || !extra.file.startsWith(`${root}/`)) return null
  return { root, path: extra.file.slice(root.length + 1), kind, id }
}

/** The raw `kind: system` of a declared system, as loaded. */
function systemData(system: TravelSystem): Record<string, unknown> | undefined {
  const declared = system.sources?.system
  if (!declared) return undefined
  return (library.registry.extras.get(declared.pack) ?? []).find(
    (e) => e.kind === 'system' && (e.id ?? 'default') === declared.id,
  )?.data
}

/**
 * The definitions of a kind a system uses, to edit in its tabs: its calendar and weather
 * models (named by its `kind: system`; an older pack's implicit system uses its pack's),
 * and the roll modes of the packs it brings.
 */
export function systemParts(system: TravelSystem, kind: PartTabKind): PartSource[] {
  const pack = system.pack
  if (!pack) return []
  const ownOfKind = (owner: string) =>
    (library.registry.extras.get(owner) ?? [])
      .filter((e) => e.kind === kind)
      .map((e) => writeRef(kind, e.id ?? 'default', owner))
  const data = systemData(system)
  let refs: string[]
  if (kind === 'roll-modes' || kind === 'dice') refs = system.packs.flatMap(ownOfKind)
  else if (kind === 'sheet') {
    // Its characters' sheet, the party's own, the map's, a place's, then its factions' (unless
    // it's one of those).
    refs = data
      ? (['sheet', 'partySheet', 'mapSheet', 'placeSheet'] as const).flatMap((key) =>
          typeof data[key] === 'string' ? [data[key] as string] : [],
        )
      : ownOfKind(pack).slice(0, 1)
    const factions = system.factions?.sheet.id
    const taken = [
      system.sheet?.id,
      system.partySheet?.id,
      system.mapSheet?.id,
      system.placeSheet?.id,
    ]
    if (factions && !taken.includes(factions)) {
      const [owner, id] = factions.split('/', 2)
      refs.push(writeRef('sheet', id, owner === pack ? undefined : owner))
    }
  } else if (kind === 'calendar' || kind === 'factions' || kind === 'clocks' || kind === 'world')
    refs = data
      ? typeof data[kind] === 'string'
        ? [data[kind] as string]
        : []
      : ownOfKind(pack).slice(0, 1)
  else {
    // Weather models, land models, item catalogues, bestiaries, places and pieces: a list in the system.
    const listed = data?.[kind]
    refs = data ? (Array.isArray(listed) ? (listed as string[]) : []) : ownOfKind(pack)
  }
  return refs.flatMap((ref) => partSource(pack, kind, ref) ?? [])
}

/**
 * A new definition of a kind for a system, from its template (calendar, weather model,
 * roll modes or sheet), in its pack's file for that kind (`calendar.yaml`, `weather.yaml`,
 * `roll-modes.yaml`, `sheet.yaml`); a calendar, weather model or sheet is named by its
 * system. One undo step.
 */
export function createSystemPart(
  system: TravelSystem,
  kind: PartTabKind,
  /**
   * A sheet for the party itself (`partySheet`), for each map (`mapSheet`) or for each place
   * (`placeSheet`), not for its characters.
   */
  whose?: 'party' | 'map' | 'place',
  /** What a land model starts from. */
  land: LandStart = 'open',
): string | null {
  const root = systemRoot(system)
  if (!root || !library.isEditable(root)) return null
  const pack = system.pack!
  const taken = (library.registry.extras.get(pack) ?? [])
    .filter((e) => e.kind === kind)
    .map((e) => e.id ?? 'default')
  const base = whose
    ? whose
    : kind === 'calendar' || kind === 'weather' || kind === 'sheet' || kind === 'land'
      ? kind
      : kind === 'items'
        ? 'gear'
        : kind === 'bestiary'
          ? 'creatures'
          : kind === 'dice'
            ? 'die'
            : 'default'
  const id = freeId(base, taken)
  const file = `${kind}.yaml`
  const declared = systemFile(system)?.system
  const locale = manifestOf(library.pack(root)!).locale
  library.batch(() => {
    library.writeFile(
      root,
      file,
      appendDefinition(
        library.readFile(root, file) ?? '',
        whose === 'party'
          ? PARTY_SHEET(id, locale)
          : whose === 'map'
            ? MAP_SHEET(id, locale)
            : whose === 'place'
              ? PLACE_SHEET(id, locale)
              : kind === 'bestiary'
                ? bestiaryTemplate(id, system, locale)
                : kind === 'land'
                  ? LAND_STARTS[land](id, locale)
                  : SYSTEM_TEMPLATES[kind](id, locale),
      ),
    )
    // New factions name a sheet `faction`: written beside them when the pack has none.
    if (
      kind === 'factions' &&
      !(library.registry.extras.get(pack) ?? []).some(
        (e) => e.kind === 'sheet' && e.id === 'faction',
      )
    )
      library.writeFile(
        root,
        file,
        appendDefinition(library.readFile(root, file) ?? '', FACTION_SHEET(locale)),
      )
    if (!declared || kind === 'roll-modes' || kind === 'dice') return
    const text = library.readFile(root, declared.path) ?? ''
    const selector = `@system/${declared.id}`
    const current = readDefinition(text, selector) ?? {}
    const value =
      kind === 'calendar' ||
      kind === 'sheet' ||
      kind === 'factions' ||
      kind === 'clocks' ||
      kind === 'world'
        ? writeRef(kind, id)
        : [...(Array.isArray(current[kind]) ? (current[kind] as string[]) : []), writeRef(kind, id)]
    library.writeFile(
      root,
      declared.path,
      setIn(text, selector, [whose ? `${whose}Sheet` : kind], value),
    )
  })
  return id
}

/** A new bestiary on the system's characters' sheet, whichever pack it is from. */
function bestiaryTemplate(
  id: string,
  system: TravelSystem,
  locale?: string,
): Record<string, unknown> {
  const template = SYSTEM_TEMPLATES.bestiary(id, locale)
  const [owner, sheet] = system.sheet?.id.split('/', 2) ?? []
  return sheet
    ? { ...template, sheet: writeRef('sheet', sheet, owner === system.pack ? undefined : owner) }
    : template
}

/** The pack format a pack was written for (`format` in its pack.yaml; absent: today's). */
export function packFormat(root: string): number {
  const pack = library.pack(root)
  return (pack && manifestOf(pack).format) ?? PACK_FORMAT
}

/**
 * What happens when a clock fills, started: a reaction of the world on it
 * (`on: world.clocks.<id>.full`) with one step to rename, in the system's world rules (made
 * and named by the system first when it has none). Its id, or null where it can't be
 * written. One undo step.
 */
export function addClockReaction(system: TravelSystem, clock: string): string | null {
  const root = systemRoot(system)
  if (!root || !library.isEditable(root)) return null
  let part = systemParts(system, 'world')[0]
  if (part && part.root !== root) return null
  let made: string | null = null
  library.batch(() => {
    if (!part) {
      const declared = systemFile(system)?.system
      if (!declared) return
      const taken = (library.registry.extras.get(system.pack!) ?? [])
        .filter((e) => e.kind === 'world')
        .map((e) => e.id ?? 'default')
      const id = freeId('default', taken)
      const file = 'world.yaml'
      library.writeFile(
        root,
        file,
        appendDefinition(library.readFile(root, file) ?? '', {
          kind: 'world',
          id,
          reactions: {},
        }),
      )
      const text = library.readFile(root, declared.path) ?? ''
      library.writeFile(
        root,
        declared.path,
        setIn(text, `@system/${declared.id}`, ['world'], writeRef('world', id)),
      )
      part = { root, path: file, kind: 'world', id }
    }
    const selector = `@world/${part.id}`
    const text = library.readFile(root, part.path) ?? ''
    const current = (readDefinition(text, selector)?.reactions ?? {}) as Record<string, unknown>
    made = freeId(`${clock}-fills`, Object.keys(current))
    library.writeFile(
      root,
      part.path,
      setIn(text, selector, ['reactions', made], {
        on: `world.clocks.${clock}.full`,
        do: [{ say: '…' }],
      }),
    )
  })
  return made
}
