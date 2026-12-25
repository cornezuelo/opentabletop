import { copySession } from './copy'
import {
  findRef,
  isDynamicRef,
  refProblem,
  refScope,
  ROLLABLE_KINDS,
  type Diagnostic,
  type OracleEngine,
  type RefScope,
  type Registry,
} from '@open-tabletop/oracle-engine'
import { mathRandom, type RandomSource } from '@open-tabletop/random'
import { validateWeather, type WeatherModel } from '@open-tabletop/weather-engine'
import { landTerrains, validateLand, type LandModel } from '@open-tabletop/land-engine'
import {
  calendarFrom,
  defaultCalendar,
  seasonsOf,
  seasonStartDay,
  validateCalendar,
  type Calendar,
  type CalendarDef,
  type DataCalendar,
} from '@open-tabletop/time'
import {
  actionSteps,
  createTravelEngine,
  isHostMoment,
  WORLD_DO_TURN,
  PRESENT_LEAVE,
  momentsOf,
  movingActions,
  type Moments,
  refId,
  tripStart,
  partRefsOf,
  findPartRef,
  initialTravelState,
  parseTravelRules,
  rerollOf,
  type TravelAction,
  type TravelRules,
  type TravelWorld,
  type Unavailable,
} from '@open-tabletop/travel-engine'
import {
  applyCharacter,
  choiceEntries,
  endsAt,
  entryFacts,
  ITEM_KEYS,
  lookupItems,
  lookupTemplates,
  parseBestiary,
  parseCatalogue,
  parseSheet,
  resolveTemplate,
  type Bestiary,
  type Catalogue,
  type CharacterState,
  type ItemChoice,
  type ItemState,
  type Sheet,
} from '@open-tabletop/character-engine'
import { parseFactions } from '@open-tabletop/faction-engine'
import { matches, type Condition } from '@open-tabletop/conditions'
import {
  clockFullMoment,
  fullClockOf,
  parseClocks,
  parseWorldRules,
} from '@open-tabletop/world-engine'
import type { SystemFactions } from './factions'
import { samePlace, type Roster, type RosterEntry, type RosterPlace } from './roster'
import type { SystemClocks } from './clocks'
import type { SystemWorld } from './world'
import {
  changeEncounter,
  driveEncounter,
  ENCOUNTER_EFFECT,
  encounterAvailability,
  freeAction,
  parseEncounter,
  parseScenes,
  participantName,
  sceneRules,
  standoffStops,
  takingTurn,
  type EncounterRules,
  type EncounterUnavailable,
  type SceneKind,
  type FollowsUnavailable,
} from './encounter'
import { definitionId } from './refs'
import { handOf, totalOf, Wanted, type Given } from './hand'
import { rollFacts, type StepRoll, type StepRolls } from './again'
import { markBeats } from './journal'
import {
  MEMBER_PATH,
  partyBlocks,
  refreshParty,
  editPartySheet,
  relatedWorld,
  keptNumbers,
  newMapSheet,
  type PartyRules,
  actingOf,
  PARTY_ID,
} from './party'
import { addPresent, SIDE_EFFECT } from './present'
import { createDiscovery, type DiscoveredHex, type RevealMode } from './discovery'
import { lookupPieces, parsePieces, type LaidPiece, type PiecesCatalogue } from './pieces'
import {
  lookupPlaces,
  parsePlaces,
  PLACE_PATH,
  AHEAD_EFFECT,
  WAY_PATH,
  type MadePlace,
  type PlacesCatalogue,
} from './places'
import {
  createSession,
  initialSessionState,
  parseBindings,
  type Bindings,
  localize,
  type JournalEntry,
  type LocalizedText,
  type SessionState,
  tripContext,
} from './index'

/** A bestiary of a system: the catalogue, and the full id of each template's sheet. */
export interface SystemBestiary {
  id: string
  def: Bestiary
  /** Each template's sheet (`pack/id`), for the templates whose sheet was found. */
  sheets: Record<string, string>
  /** What each template's `names` rolls, by full id (`pack/generator.id`). */
  names: Record<string, string>
}

/**
 * A game system: what a pack declares it brings (`kind: system`), or, for older packs,
 * its travel rules and bindings.
 */
export interface TravelSystem {
  /**
   * The pack id for a pack's `default` system (and an older pack's implicit one);
   * `pack/id` for any other system a pack declares.
   */
  id: string
  /** The pack that declares it (absent for a system that isn't loaded: `missingSystem`). */
  pack?: string
  /** Its name; texts by language when translated. */
  name: LocalizedText
  description?: LocalizedText
  /** The base language of its pack, the fallback for its texts. */
  locale?: string
  /** Its travel rules (`NO_TRAVEL` when it names none: see `travels`). */
  rules: TravelRules
  bindings?: Bindings
  /**
   * Where its parts are written: travel rules (absent: it doesn't travel), bindings, and
   * the `kind: system` naming them (absent for an older pack's implicit system).
   */
  sources?: { rules?: SystemSource; bindings?: SystemSource; system?: SystemSource }
  /** The calendar its trips and world clock use (`kind: calendar`), if it has one. */
  calendar?: DataCalendar
  /** Weather models its bindings may name, by pack/id. */
  weather?: Record<string, WeatherModel>
  /** Land models its discovery and Map's Generate may use, by pack/id. */
  land?: Record<string, LandModel>
  /** Packs whose tables, oracles and decks it brings: its own first. */
  packs: string[]
  /** The sheet its party's members are made with (`sheet` in `kind: system`), by `pack/id`. */
  sheet?: { id: string; def: Sheet }
  /** The party's own sheet (`partySheet` in `kind: system`): the party itself, beside its members. */
  partySheet?: { id: string; def: Sheet }
  /** The sheet of a map (`mapSheet` in `kind: system`): each map's own values, `map.values.*`. */
  mapSheet?: { id: string; def: Sheet }
  /**
   * The sheet of a place (`placeSheet` in `kind: system`): what each place remembers of its own
   * (a ruin delved, a room's trap), `place.values.*` and `place.conditions`.
   */
  placeSheet?: { id: string; def: Sheet }
  /** Its factions (`factions` in `kind: system`): who they are and the sheet they're made with. */
  factions?: SystemFactions
  /** Its progress clocks (`clocks` in `kind: system`): the ones its world clock starts with. */
  clocks?: SystemClocks
  /** Its world's rules (`world` in `kind: system`): what the world does by itself. */
  world?: SystemWorld
  /** How its fights go in turns (`encounter` in `kind: system`); absent: played as a whole. */
  encounter?: EncounterRules
  /**
   * The kinds of scene it declares besides its fight (`scenes` in `kind: system`: a chase, a
   * contest), by id, each going as a fight does; one starts with `encounter: <id>`.
   */
  scenes?: Record<string, SceneKind>
  /** Its item catalogues (`items` in `kind: system`), by `pack/id`, in the order it lists them. */
  items?: { id: string; def: Catalogue }[]
  /**
   * Its bestiaries (`bestiary` in `kind: system`, then those of the packs a map or campaign
   * adds: `withAddedPacks`), by `pack/id`, in order; each template's sheet by its id.
   */
  bestiary?: SystemBestiary[]
  /** The sheets its templates are made with, by `pack/id`. */
  templateSheets?: Record<string, Sheet>
  /**
   * Its catalogues of places (`places` in `kind: system`, then those of the packs a map or
   * campaign adds: `withAddedPacks`), by `pack/id`, in order: what `place.pois.<id>` makes.
   */
  places?: { id: string; def: PlacesCatalogue }[]
  /** Its catalogues of pieces (`pieces` in `kind: system`), by `pack/id`, in order. */
  pieces?: { id: string; def: PiecesCatalogue }[]
  /**
   * Its example maps: OTD bundles (`*.otd.json`) in its own pack, by path in the pack
   * (`maps/frontier.otd.json`), in the order it lists them.
   */
  maps?: string[]
  /**
   * The maps it's played on, to start new ones from (`startMaps`): bundles of its own pack as
   * `maps` are, each a prepared map (its grid, scale, palette, how it's discovered), copied
   * afresh for every new map. The first is the one offered by itself.
   */
  startMaps?: string[]
  /** The map style its new maps start in (`pack/id`), if it names one. */
  style?: string
}

/** Where a system's part is defined: a definition of a pack. */
export interface SystemSource {
  pack: string
  id: string
  file: string
}

/** The calendar a system's trips use: its own, or the default one. */
export const calendarOf = (system: TravelSystem): Calendar => system.calendar ?? defaultCalendar

/** A system's name in a language. */
export const systemName = (system: TravelSystem, locale: string): string =>
  localize(system.name, locale, system.locale) ?? system.id

/**
 * Every pack a system needs, to take it elsewhere as a whole: its own first, then the
 * packs it brings and those its parts are written in (a declared system's weather models
 * included), and every dependency of each, as far as they go. Packs that aren't loaded are
 * left out.
 */
export function systemPackIds(system: TravelSystem, registry: Registry): string[] {
  const out: string[] = []
  const add = (id: string | undefined) => {
    if (!id || out.includes(id) || !registry.packs.has(id)) return
    out.push(id)
    for (const dependency of registry.packs.get(id)!.dependencies) add(dependency)
  }
  if (!system.pack) return out
  add(system.pack)
  for (const id of system.packs) add(id)
  for (const source of Object.values(system.sources ?? {})) add(source?.pack)
  // An older pack's implicit system sees every pack's weather: only a declared one names its own.
  if (system.sources?.system)
    for (const key of Object.keys(system.weather ?? {})) add(key.split('/')[0])
  return out
}

/**
 * The system a map or a trip plays when it names none: Core's (the Generic rules,
 * `packs/core/system.yaml`). Older maps and trips that named `generic` read as it.
 */
export const DEFAULT_SYSTEM = 'core'

/** A system id as saved: `generic` (the built-in rules before they were Core's) is Core's. */
export const systemIdOf = (id: string | undefined): string =>
  !id || id === 'generic' ? DEFAULT_SYSTEM : id

/**
 * The travel rules of a system that names none (`travel:` absent in its `kind: system`):
 * nothing to travel with. Such a system doesn't travel (`travels`); its world, oracle and
 * factions still play.
 */
export const NO_TRAVEL: TravelRules = {
  id: 'none',
  travel: { hoursPerDay: 0, cellKm: 10 },
  terrains: {},
  water: { passable: false },
  connections: {},
  modes: {},
  checks: [],
  values: {},
  actions: {},
}

/** Whether a system has travel rules to play trips with (`travel:` in its `kind: system`). */
export const travels = (system: TravelSystem): boolean => !!system.sources?.rules

/**
 * In place of a system that isn't loaded (its pack missing, or a copy of it without it):
 * one that doesn't travel, so the host says so instead of playing another.
 */
export const missingSystem = (id: string): TravelSystem => ({
  id,
  name: id,
  rules: NO_TRAVEL,
  packs: [],
})

/**
 * A trip's characters made with the built-in sheets before they were Core's
 * (`generic/character`, `generic/party`) now have Core's (in place-free copies).
 */
export function migrateGenericSheets<
  S extends { party?: CharacterState; members?: CharacterState[] },
>(session: S): S {
  const sheet = (c: CharacterState): CharacterState =>
    c.sheet.startsWith('generic/') ? { ...c, sheet: `core/${c.sheet.slice(8)}` } : c
  if (
    !session.party?.sheet.startsWith('generic/') &&
    !session.members?.some((m) => m.sheet.startsWith('generic/'))
  )
    return session
  return {
    ...session,
    ...(session.party && { party: sheet(session.party) }),
    ...(session.members && { members: session.members.map(sheet) }),
  }
}

/**
 * The system a pack belongs to, for an app that shows packs (the Oracle) to follow the
 * system last chosen elsewhere: `last` when that pack declares it, else the pack's default
 * system, else the first it declares; undefined for a pack with no system.
 */
export function systemOfPack(
  systems: TravelSystem[],
  pack: string,
  last?: string,
): TravelSystem | undefined {
  const own = systems.filter((s) => s.pack === pack)
  return own.find((s) => s.id === last) ?? own.find((s) => s.id === pack) ?? own[0]
}

/**
 * "checks.2.event: Expected …" → a diagnostic pointing at that path of the definition,
 * found by its kind and id (`@travel-rules/default.checks.2.event`).
 */
function problem(
  pack: string,
  file: string,
  kind: string,
  error: string,
  id = 'default',
  severity: Diagnostic['severity'] = 'error',
): Diagnostic {
  const cut = error.indexOf(': ')
  const path = cut > 0 ? error.slice(0, cut).replace(/^(rules|bindings)\.?/, '') : ''
  const message = cut > 0 ? error.slice(cut + 2) : error
  return {
    severity,
    message,
    pack,
    file,
    // `@kind/id` locates the definition (rules and bindings often share an id).
    at: `@${kind}/${id}${path ? `.${path}` : ''}`,
  }
}

type Extra = Registry['extras'] extends Map<string, (infer E)[]> ? E : never
const isText = (v: unknown): v is LocalizedText =>
  typeof v === 'string' ||
  (typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    Object.values(v).every((x) => typeof x === 'string'))
/** How a system's parts are named in its problems. */
const PART_NAMES: Record<string, string> = {
  sheet: 'sheet',
  partySheet: 'sheet',
  mapSheet: 'sheet',
  placeSheet: 'sheet',
  factions: 'factions',
  clocks: 'clocks',
  world: 'world rules',
  'travel-rules': 'travel rules',
  bindings: 'bindings',
  calendar: 'calendar',
  weather: 'weather model',
  land: 'land model',
  items: 'item catalogue',
  bestiary: 'bestiary',
  places: 'catalogue of places',
  pieces: 'catalogue of pieces',
}
const SYSTEM_KEYS = new Set([
  'kind',
  'id',
  'name',
  'description',
  'travel',
  'bindings',
  'calendar',
  'weather',
  'land',
  'packs',
  'maps',
  'startMaps',
  'style',
  'sheet',
  'partySheet',
  'mapSheet',
  'placeSheet',
  'factions',
  'clocks',
  'world',
  'encounter',
  'scenes',
  'items',
  'bestiary',
  'places',
  'pieces',
])

/**
 * Travel systems of the loaded packs, the default one (Core's) first. A pack declares its own with
 * `kind: system` (which travel rules, bindings, calendar, weather models and packs each
 * brings); an older pack without one has an implicit system from its travel rules, its
 * bindings, its calendar and every pack's weather models. Broken parts are reported, and
 * a system whose travel rules are broken isn't loaded. Worked out once for each registry
 * (a reader that isn't cached, outside a component, asks on every step).
 */
export function travelSystems(registry: Registry): {
  systems: TravelSystem[]
  problems: Diagnostic[]
} {
  const made = systemsMade.get(registry) ?? systemsOf(registry)
  systemsMade.set(registry, made)
  return { systems: [...made.systems], problems: [...made.problems] }
}

/** The systems read of each registry, which never changes once loaded. */
const systemsMade = new WeakMap<Registry, ReturnType<typeof systemsOf>>()

function systemsOf(registry: Registry): { systems: TravelSystem[]; problems: Diagnostic[] } {
  const systems: TravelSystem[] = []
  const problems: Diagnostic[] = []
  const extrasOf = (pack: string) => registry.extras.get(pack) ?? []
  // Weather models of every pack (`kind: weather`), by pack/id.
  const weather: Record<string, WeatherModel> = {}
  for (const [id] of registry.packs)
    for (const extra of extrasOf(id)) {
      if (extra.kind !== 'weather') continue
      const errors = extra.id ? validateWeather(extra.data) : ['id: a weather model needs one']
      problems.push(...errors.map((e) => problem(id, extra.file, 'weather', e, extra.id)))
      if (!errors.length) weather[`${id}/${extra.id}`] = extra.data as unknown as WeatherModel
    }
  // Land models of every pack (`kind: land`), by pack/id.
  const land: Record<string, LandModel> = {}
  for (const [id] of registry.packs)
    for (const extra of extrasOf(id)) {
      if (extra.kind !== 'land') continue
      const errors = extra.id ? validateLand(extra.data) : ['id: a land model needs one']
      problems.push(...errors.map((e) => problem(id, extra.file, 'land', e, extra.id)))
      if (!errors.length) land[`${id}/${extra.id}`] = extra.data as unknown as LandModel
    }
  // Every pack's bindings, parsed once; their tables checked.
  const bindingsOf = new Map<Extra, ReturnType<typeof parseBindings>>()
  for (const [id] of registry.packs)
    for (const extra of extrasOf(id)) {
      if (extra.kind !== 'bindings') continue
      const parsed = parseBindings(extra.data, id)
      bindingsOf.set(extra, parsed)
      problems.push(...parsed.errors.map((e) => problem(id, extra.file, 'bindings', e, extra.id)))
      // What they roll, as written: something the Oracle rolls (`table.encounter`).
      const raw = extra.data as {
        on?: Record<string, { resolve?: unknown }>
        discover?: Record<string, { resolve?: unknown }>
      }
      const rolled: [string, unknown][] = [
        ...(['terrain', 'contents'] as const).map((key): [string, unknown] => [
          `discover.${key}.resolve`,
          raw.discover?.[key]?.resolve,
        ]),
        ...Object.entries(raw.on ?? {}).map(([event, b]): [string, unknown] => [
          `on.${event}.resolve`,
          b?.resolve,
        ]),
      ]
      for (const [path, ref] of rolled) {
        const message = typeof ref === 'string' && rollableProblem(id, ref)
        if (message)
          problems.push(problem(id, extra.file, 'bindings', `${path}: ${message}`, extra.id))
      }
    }

  /** Where a pack's references to other engines' definitions are looked for (`sheet.companion`). */
  function extrasScope(pack: string, kind: string): RefScope {
    const scope = refScope(registry, pack, (k, full) => {
      const [owner, id] = full.split('/', 2)
      return extrasOf(owner).some((e) => e.kind === k && (e.id ?? 'default') === id)
    })
    return { ...scope, kinds: [kind] }
  }
  /** Why a reference to something the Oracle rolls names nothing (none: it's fine, or built when rolled). */
  function rollableProblem(pack: string, ref: string): string | undefined {
    if (isDynamicRef(ref)) return undefined
    const scope = refScope(registry, pack)
    return findRef(scope, ref) ? undefined : refProblem(scope, ref, 'table', ROLLABLE_KINDS)
  }

  /** A system made of these parts; undefined (and reported) when its rules are broken. */
  function build(
    pack: string,
    base: Omit<TravelSystem, 'rules' | 'bindings' | 'calendar' | 'weather' | 'land' | 'sources'>,
    parts: {
      rules?: Extra
      bindings?: Extra
      calendar?: Extra
      weather: Record<string, WeatherModel>
      land: Record<string, LandModel>
      /** The `kind: system` naming these parts (absent for an implicit system). */
      system?: Extra
      sheet?: Extra
      partySheet?: Extra
      mapSheet?: Extra
      placeSheet?: Extra
      factions?: Extra
      clocks?: Extra
      world?: Extra
      items?: Extra[]
      bestiary?: Extra[]
      places?: Extra[]
      pieces?: Extra[]
    },
  ): TravelSystem | undefined {
    let rules = NO_TRAVEL
    if (parts.rules) {
      const parsed = parseTravelRules(parts.rules.data)
      if (!parsed.rules) {
        problems.push(
          ...parsed.errors.map((e) =>
            problem(
              ownerOf(parts.rules!) ?? pack,
              parts.rules!.file,
              'travel-rules',
              e,
              parts.rules!.id,
            ),
          ),
        )
        return undefined
      }
      rules = parsed.rules
    }
    const bindings = parts.bindings ? bindingsOf.get(parts.bindings)?.bindings : undefined
    for (const [event, binding] of Object.entries(bindings?.on ?? {})) {
      if (!binding.weather || parts.weather[binding.weather]) continue
      const owner = ownerOf(parts.bindings!) ?? pack
      const written = (parts.bindings!.data as { on?: Record<string, { weather?: string }> }).on?.[
        event
      ]?.weather
      const scope = extrasScope(owner, 'weather')
      const known = written !== undefined && findRef(scope, written)
      problems.push(
        problem(
          owner,
          parts.bindings!.file,
          'bindings',
          `on.${event}.weather: ${
            known
              ? `The system doesn't bring the weather model "${written}" (weather: in kind: system)`
              : refProblem(scope, written ?? binding.weather, 'weather model', ['weather'])
          }`,
          parts.bindings!.id,
        ),
      )
    }
    // Discovery's land model: one the system brings.
    const byLand = bindings?.discover?.terrain?.land
    if (byLand && !parts.land[byLand]) {
      const owner = ownerOf(parts.bindings!) ?? pack
      const written = (parts.bindings!.data as { discover?: { terrain?: { land?: string } } })
        .discover?.terrain?.land
      const scope = extrasScope(owner, 'land')
      const known = written !== undefined && findRef(scope, written)
      problems.push(
        problem(
          owner,
          parts.bindings!.file,
          'bindings',
          `discover.terrain.land: ${
            known
              ? `The system doesn't bring the land model "${written}" (land: in kind: system)`
              : refProblem(scope, written ?? byLand, 'land model', ['land'])
          }`,
          parts.bindings!.id,
        ),
      )
    }
    // Terrains its land models name that its rules don't know: a hex would get a terrain
    // nothing reads.
    const terrains = Object.keys(rules.terrains ?? {})
    if (parts.system && parts.rules && terrains.length)
      for (const [key, model] of Object.entries(parts.land)) {
        const unknown = landTerrains(model).filter((t) => !terrains.includes(t))
        if (!unknown.length) continue
        const [owner, modelId] = key.split('/', 2)
        const file = extrasOf(owner).find((e) => e.kind === 'land' && e.id === modelId)?.file ?? ''
        problems.push(
          problem(
            owner,
            file,
            'land',
            `next: the travel rules know no terrain ${unknown.map((t) => `"${t}"`).join(', ')}`,
            modelId,
            'warning',
          ),
        )
      }
    let calendar: DataCalendar | undefined
    if (parts.calendar) {
      const errors = validateCalendar(parts.calendar.data)
      problems.push(
        ...errors.map((e) =>
          problem(
            ownerOf(parts.calendar!) ?? pack,
            parts.calendar!.file,
            'calendar',
            e,
            parts.calendar!.id,
          ),
        ),
      )
      if (!errors.length) calendar = calendarFrom(parts.calendar.data as unknown as CalendarDef)
    }
    // Parts of the day the rules name (`day.start: meal.breakfast`, `at: watch.middle`): the
    // calendar's own.
    if (parts.rules)
      for (const [path, ref] of partRefsOf(rules))
        if (!findPartRef((calendar ?? defaultCalendar).divisions ?? [], ref))
          problems.push(
            problem(
              ownerOf(parts.rules) ?? pack,
              parts.rules.file,
              'travel-rules',
              `${path}: the calendar has no part of the day "${ref}"`,
              parts.rules.id,
            ),
          )
    let sheet: TravelSystem['sheet']
    if (parts.sheet) {
      const owner = ownerOf(parts.sheet) ?? pack
      const parsed = parseSheet(parts.sheet.data)
      problems.push(
        ...parsed.errors.map((e) => problem(owner, parts.sheet!.file, 'sheet', e, parts.sheet!.id)),
      )
      if (parsed.sheet) sheet = { id: `${owner}/${parts.sheet.id ?? 'default'}`, def: parsed.sheet }
      // The tables it rolls as a character is made, and those suggesting what it writes:
      // ones that can be rolled.
      const rolledRefs: [string, string][] = [
        ...Object.entries(parsed.sheet?.tables ?? {}).map(([id, t]): [string, string] => [
          `tables.${id}.table`,
          t.table,
        ]),
        ...Object.entries(parsed.sheet?.texts ?? {}).flatMap(([id, t]): [string, string][] =>
          t.suggest ? [[`texts.${id}.suggest`, t.suggest]] : [],
        ),
      ]
      for (const [at, ref] of rolledRefs) {
        if (isDynamicRef(ref)) continue
        const rolls = refScope(registry, owner)
        if (!findRef(rolls, ref))
          problems.push(
            problem(
              owner,
              parts.sheet.file,
              'sheet',
              `${at}: ${refProblem(rolls, ref, 'table', ROLLABLE_KINDS)}`,
              parts.sheet.id,
            ),
          )
      }
    }
    let partySheet: TravelSystem['partySheet']
    if (parts.partySheet) {
      const owner = ownerOf(parts.partySheet) ?? pack
      const parsed = parseSheet(parts.partySheet.data)
      problems.push(
        ...parsed.errors.map((e) =>
          problem(owner, parts.partySheet!.file, 'sheet', e, parts.partySheet!.id),
        ),
      )
      if (parsed.sheet)
        partySheet = { id: `${owner}/${parts.partySheet.id ?? 'default'}`, def: parsed.sheet }
    }
    let mapSheet: TravelSystem['mapSheet']
    if (parts.mapSheet) {
      const owner = ownerOf(parts.mapSheet) ?? pack
      const parsed = parseSheet(parts.mapSheet.data)
      problems.push(
        ...parsed.errors.map((e) =>
          problem(owner, parts.mapSheet!.file, 'sheet', e, parts.mapSheet!.id),
        ),
      )
      if (parsed.sheet)
        mapSheet = { id: `${owner}/${parts.mapSheet.id ?? 'default'}`, def: parsed.sheet }
    }
    let placeSheet: TravelSystem['placeSheet']
    if (parts.placeSheet) {
      const owner = ownerOf(parts.placeSheet) ?? pack
      const parsed = parseSheet(parts.placeSheet.data)
      problems.push(
        ...parsed.errors.map((e) =>
          problem(owner, parts.placeSheet!.file, 'sheet', e, parts.placeSheet!.id),
        ),
      )
      if (parsed.sheet)
        placeSheet = { id: `${owner}/${parts.placeSheet.id ?? 'default'}`, def: parsed.sheet }
    }
    let factions: SystemFactions | undefined
    if (parts.factions) {
      const owner = ownerOf(parts.factions) ?? pack
      const report = (e: string) =>
        problems.push(problem(owner, parts.factions!.file, 'factions', e, parts.factions!.id))
      const parsed = parseFactions(parts.factions.data)
      parsed.errors.forEach(report)
      if (parsed.factions) {
        const ref = parsed.factions.sheet
        const scope = extrasScope(owner, 'sheet')
        const [sheetPack, sheetId] = (findRef(scope, ref) ?? definitionId(ref, owner)).split('/', 2)
        const extra = extrasOf(sheetPack).find(
          (e) => e.kind === 'sheet' && (e.id ?? 'default') === sheetId,
        )
        const read = extra && parseSheet(extra.data)
        if (!extra) report(`sheet: ${refProblem(scope, ref, 'sheet', ['sheet'])}`)
        else
          read!.errors.forEach((e) =>
            problems.push(problem(sheetPack, extra.file, 'sheet', e, extra.id)),
          )
        // What each faction rolls on its turn must be something to roll.
        const tables = [
          ['turn', parsed.factions.turn],
          ...Object.entries(parsed.factions.factions).map(([id, f]) => [
            `factions.${id}.turn`,
            f.turn,
          ]),
        ] as const
        for (const [at, table] of tables) {
          if (!table) continue
          const full = definitionId(table, owner)
          // Another pack's that isn't loaded: the missing dependency is reported already.
          if (full.includes('/') && !registry.packs.has(full.split('/')[0])) continue
          const message = rollableProblem(owner, table)
          if (!message) continue
          const other = full.split('/')[0]
          // Another pack loaded without it: most likely an older version, or a copy of it.
          const older =
            full.includes('/') && other !== owner && !registry.definitions.has(full)
              ? ` (the loaded pack "${other}" has none: an older version of it, or your own copy made before it had one?)`
              : ''
          report(`${at}: ${message}${older}`)
        }
        if (read?.sheet)
          factions = {
            id: `${owner}/${parts.factions.id ?? 'default'}`,
            pack: owner,
            def: parsed.factions,
            sheet: { id: `${sheetPack}/${sheetId}`, def: read.sheet },
          }
      }
    }
    let clocks: SystemClocks | undefined
    if (parts.clocks) {
      const owner = ownerOf(parts.clocks) ?? pack
      const report = (e: string) =>
        problems.push(problem(owner, parts.clocks!.file, 'clocks', e, parts.clocks!.id))
      const parsed = parseClocks(parts.clocks.data)
      parsed.errors.forEach(report)
      if (parsed.clocks) {
        clocks = { id: `${owner}/${parts.clocks.id ?? 'default'}`, pack: owner, def: parsed.clocks }
      }
    }
    let world: SystemWorld | undefined
    if (parts.world) {
      const owner = ownerOf(parts.world) ?? pack
      const report = (e: string, severity?: Diagnostic['severity']) =>
        problems.push(problem(owner, parts.world!.file, 'world', e, parts.world!.id, severity))
      const parsed = parseWorldRules(parts.world.data)
      parsed.errors.forEach((e) => report(e))
      if (parsed.rules) {
        const declared = Object.keys(clocks?.def.clocks ?? {})
        for (const [id, r] of Object.entries(parsed.rules.reactions)) {
          // What a step rolls must be something to roll.
          r.do.forEach((st, i) => {
            if (st.roll === undefined) return
            const full = definitionId(st.roll, owner)
            if (full.includes('/') && !registry.packs.has(full.split('/')[0])) return
            const message = rollableProblem(owner, st.roll)
            if (message) report(`reactions.${id}.do.${i}.roll: ${message}`)
          })
          // A clock the system doesn't declare may be made by hand (named by its name as an id).
          const list = Array.isArray(r.on) ? r.on : [r.on]
          list.forEach((m, j) => {
            const clock = typeof m === 'string' ? fullClockOf(m) : undefined
            if (clock && !declared.includes(clock))
              report(
                `reactions.${id}.on${Array.isArray(r.on) ? `.${j}` : ''}: the system declares no clock "${clock}": heard only if a clock made by hand has this name${declared.length ? ` (it declares ${declared.map(clockFullMoment).join(', ')})` : ''}`,
                'warning',
              )
          })
        }
        world = { id: `${owner}/${parts.world.id ?? 'default'}`, pack: owner, def: parsed.rules }
      }
    }
    if (parts.rules) {
      const owner = ownerOf(parts.rules) ?? pack
      const report = (path: string, e: string, severity?: Diagnostic['severity']) =>
        problems.push(
          problem(
            owner,
            parts.rules!.file,
            'travel-rules',
            `${path}: ${e}`,
            parts.rules!.id,
            severity,
          ),
        )
      // What a step rolls besides the system's checks must be something to roll.
      for (const [id, a] of Object.entries(rules.actions ?? {}))
        actionSteps(a).forEach((st, i) => {
          if (st.roll === undefined || refId('checks', st.roll)) return
          const full = definitionId(st.roll, owner)
          if (full.includes('/') && !registry.packs.has(full.split('/')[0])) return
          const message = rollableProblem(owner, st.roll)
          if (message) report(`actions.${id}.do.${i}.roll`, message)
        })
      // The moments of the world a trip hears: a world turn, a clock filling. One the system
      // doesn't declare may be made by hand (named by its name as an id): only a warning; so
      // is a world turn in a system without factions to take one.
      const declared = Object.keys(clocks?.def.clocks ?? {})
      const worldMoments = (value: Moments | undefined, path: string) =>
        momentsOf(value).forEach((m, j) => {
          if (!isHostMoment(m)) return
          const at = Array.isArray(value) ? `${path}.${j}` : path
          // An encounter's moments come only in a system whose fights go in turns; rules of
          // another pack (Core's, shared) may hear them for the systems that have them.
          if (m.startsWith('encounter.')) {
            // Another kind of scene's (`encounter.chase.end`): one the system declares.
            const scene = /^encounter\.([^.]+)\.[^.]+$/.exec(m)?.[1]
            const declaredScenes = parts.system?.data.scenes
            if (scene !== undefined) {
              if (
                owner === pack &&
                !(
                  typeof declaredScenes === 'object' &&
                  declaredScenes !== null &&
                  scene in declaredScenes
                )
              )
                report(at, `the system declares no scene "${scene}" (scenes.${scene})`, 'warning')
            } else if (parts.system?.data.encounter === undefined && owner === pack)
              report(at, 'the system declares no encounter: its fights have no turns', 'warning')
            return
          }
          // One of those present leaving: heard whatever brings them (a map's pack may).
          if (m === PRESENT_LEAVE) return
          const id = /^world\.clocks\.(.+)\.full$/.exec(m)?.[1]
          if (m === WORLD_DO_TURN) {
            if (!factions)
              report(at, 'the system declares no factions: no world turn comes', 'warning')
          } else if (!id)
            report(
              at,
              `expected ${WORLD_DO_TURN} or world.clocks.<id>.full (the moments of the world a trip hears)`,
            )
          else if (!declared.includes(id))
            report(
              at,
              `the system declares no clock "${id}": heard only if a clock made by hand has this name${declared.length ? ` (it declares ${declared.map((d) => `world.clocks.${d}.full`).join(', ')})` : ''}`,
              'warning',
            )
        })
      for (const [id, a] of Object.entries(rules.actions ?? {}))
        worldMoments(a.on, `actions.${id}.on`)
      ;(rules.checks ?? []).forEach((c, i) => worldMoments(c.at, `checks.${i}.at`))
    }
    // How its fights go (`encounter:`), with the actions its rules have.
    let encounter: EncounterRules | undefined
    const encounterData = parts.system?.data.encounter
    if (parts.system && encounterData !== undefined) {
      const parsed = parseEncounter(encounterData, Object.keys(rules.actions ?? {}))
      problems.push(
        ...parsed.errors.map((e) =>
          problem(pack, parts.system!.file, 'system', e, parts.system!.id),
        ),
      )
      encounter = parsed.rules
      // A position is a condition of the sheet its characters are made with.
      for (const [i, p] of (encounter?.position ?? []).entries())
        if (sheet && !sheet.def.conditions[p.condition])
          problems.push(
            problem(
              pack,
              parts.system.file,
              'system',
              `encounter.position.${i}: the sheet has no condition "${p.condition}"`,
              parts.system.id,
            ),
          )
    }
    // Its other kinds of scene (`scenes:`), each as its fight is.
    let scenes: Record<string, SceneKind> | undefined
    const scenesData = parts.system?.data.scenes
    if (parts.system && scenesData !== undefined) {
      const parsed = parseScenes(scenesData, Object.keys(rules.actions ?? {}))
      problems.push(
        ...parsed.errors.map((e) =>
          problem(pack, parts.system!.file, 'system', e, parts.system!.id),
        ),
      )
      for (const [id, kind] of Object.entries(parsed.scenes))
        for (const [i, p] of (kind.position ?? []).entries())
          if (sheet && !sheet.def.conditions[p.condition])
            problems.push(
              problem(
                pack,
                parts.system.file,
                'system',
                `scenes.${id}.position.${i}: the sheet has no condition "${p.condition}"`,
                parts.system.id,
              ),
            )
      if (Object.keys(parsed.scenes).length) scenes = parsed.scenes
    }
    if (parts.bindings && bindings)
      problems.push(
        ...membersBindings(bindings, sheet?.def, partySheet?.def).map((e) =>
          problem(
            ownerOf(parts.bindings!) ?? pack,
            parts.bindings!.file,
            'bindings',
            e,
            parts.bindings!.id,
          ),
        ),
      )
    // Its item catalogues, each field one its sheet declares.
    const items: { id: string; def: Catalogue }[] = []
    for (const extra of parts.items ?? []) {
      const owner = ownerOf(extra) ?? pack
      const report = (e: string, severity?: Diagnostic['severity']) =>
        problems.push(problem(owner, extra.file, 'items', e, extra.id, severity))
      const parsed = parseCatalogue(extra.data)
      parsed.errors.forEach((e) => report(e))
      if (!parsed.catalogue) continue
      const fields = sheet?.def.items?.fields ?? {}
      for (const [id, item] of Object.entries(parsed.catalogue.items))
        for (const key of Object.keys(item))
          if (!(ITEM_KEYS as readonly string[]).includes(key) && !(key in fields))
            report(
              `items.${id}.${key}: the sheet declares no item field "${key}" (items.fields in the sheet)`,
              'warning',
            )
      // What an item's Use takes: one of the system's actions.
      for (const [id, item] of Object.entries(parsed.catalogue.items))
        if (item.use && !rules.actions?.[item.use.slice('actions.'.length)])
          report(`items.${id}.use: the system has no action "${item.use}"`, 'warning')
      items.push({ id: `${owner}/${extra.id ?? 'default'}`, def: parsed.catalogue })
    }
    // Its bestiaries, each template's sheet found.
    const read = readBestiaries(
      registry,
      (parts.bestiary ?? []).map((extra) => ({ extra, owner: ownerOf(extra) ?? pack })),
      items,
    )
    problems.push(...read.problems)
    // Effects on what nobody declares (the bestiaries' sheets known, for copies).
    if (parts.rules)
      problems.push(
        ...undeclaredEffects(
          registry,
          pack,
          rules,
          bindings,
          parts.rules.file,
          parts.rules.id,
          sheet?.def,
          factions,
          partySheet?.def,
          (parts.items ?? []).flatMap((e) =>
            typeof e.data.items === 'object' && e.data.items !== null
              ? Object.keys(e.data.items)
              : [],
          ),
          (parts.places ?? []).flatMap((e) =>
            typeof e.data.places === 'object' && e.data.places !== null
              ? Object.keys(e.data.places)
              : [],
          ),
          mapSheet?.def,
          Object.values(read.sheets),
          placeSheet?.def,
          Object.keys(scenes ?? {}),
        ),
      )
    // Its catalogues of places.
    const places = readPlaces(
      (parts.places ?? []).map((extra) => ({ extra, owner: ownerOf(extra) ?? pack })),
    )
    problems.push(...places.problems)
    // Its catalogues of pieces.
    const pieces = readPieces(
      (parts.pieces ?? []).map((extra) => ({ extra, owner: ownerOf(extra) ?? pack })),
    )
    problems.push(...pieces.problems)
    const source = (extra: Extra | undefined, owner: string): SystemSource | undefined =>
      extra && { pack: owner, id: extra.id ?? 'default', file: extra.file }
    return {
      ...base,
      rules,
      ...(bindings && { bindings: withPartyBounds(bindings, partySheet?.def) }),
      sources: {
        ...(parts.rules && { rules: source(parts.rules, ownerOf(parts.rules) ?? pack) }),
        ...(parts.bindings && {
          bindings: source(parts.bindings, ownerOf(parts.bindings) ?? pack),
        }),
        ...(parts.system && { system: source(parts.system, pack) }),
      },
      ...(calendar && { calendar }),
      ...(Object.keys(parts.weather).length && { weather: parts.weather }),
      ...(Object.keys(parts.land).length && { land: parts.land }),
      ...(sheet && { sheet }),
      ...(partySheet && { partySheet }),
      ...(mapSheet && { mapSheet }),
      ...(placeSheet && { placeSheet }),
      ...(factions && { factions }),
      ...(clocks && { clocks }),
      ...(world && { world }),
      ...(encounter && { encounter }),
      ...(scenes && { scenes }),
      ...(items.length && { items }),
      ...(read.bestiary.length && { bestiary: read.bestiary, templateSheets: read.sheets }),
      ...(places.places.length && { places: places.places }),
      ...(pieces.pieces.length && { pieces: pieces.pieces }),
    }
  }
  const owners = new Map<Extra, string>()
  for (const [id] of registry.packs) for (const extra of extrasOf(id)) owners.set(extra, id)
  const ownerOf = (extra: Extra) => owners.get(extra)

  for (const [id, pack] of registry.packs) {
    const extras = extrasOf(id)
    const packName = typeof pack.manifest.name === 'string' ? pack.manifest.name : id
    const locale = typeof pack.manifest.locale === 'string' ? pack.manifest.locale : undefined
    const declared = extras.filter((e) => e.kind === 'system')
    if (!declared.length) {
      // An older pack: its travel rules make a system, with every pack's weather.
      const rules = extras.find((e) => e.kind === 'travel-rules')
      if (!rules) continue
      const system = build(
        id,
        { id, pack: id, name: packName, ...(locale && { locale }), packs: [id] },
        {
          rules,
          bindings: extras.find((e) => e.kind === 'bindings'),
          calendar: extras.find((e) => e.kind === 'calendar'),
          weather,
          land,
          sheet: extras.find((e) => e.kind === 'sheet'),
          factions: extras.find((e) => e.kind === 'factions'),
          clocks: extras.find((e) => e.kind === 'clocks'),
          world: extras.find((e) => e.kind === 'world'),
          items: extras.filter((e) => e.kind === 'items'),
          bestiary: extras.filter((e) => e.kind === 'bestiary'),
          places: extras.filter((e) => e.kind === 'places'),
          pieces: extras.filter((e) => e.kind === 'pieces'),
        },
      )
      if (system) systems.push(system)
      continue
    }
    const dependencies = Object.keys(pack.manifest.dependencies ?? {})
    for (const def of declared) {
      const report = (path: string, message: string) =>
        problems.push(problem(id, def.file, 'system', `${path}: ${message}`, def.id))
      const data = def.data
      const localId = def.id ?? 'default'
      for (const key of Object.keys(data))
        if (!SYSTEM_KEYS.has(key)) report(key, `Unknown key "${key}" in a system`)
      /** A part named `kind.id` (this pack's) or `pack/kind.id` (a dependency's). */
      const part = (key: string, kind: string, ref: unknown): Extra | undefined => {
        if (ref === undefined) return undefined
        if (typeof ref !== 'string' || !ref)
          return void report(key, `Expected ${PART_NAMES[kind]} (${kind}.<id>)`)
        const scope = extrasScope(id, kind)
        const owner = definitionId(ref, id).split('/')[0]
        if (ref.includes('/') && owner !== id && !dependencies.includes(owner))
          return void report(key, `"${owner}" isn't a dependency of this pack`)
        const full = findRef(scope, ref)
        if (!full) return void report(key, refProblem(scope, ref, PART_NAMES[kind], [kind]))
        const [from, partId] = full.split('/', 2)
        return extrasOf(from).find((e) => e.kind === kind && (e.id ?? 'default') === partId)
      }
      const list = (key: string, value: unknown): string[] => {
        if (value === undefined) return []
        if (Array.isArray(value) && value.every((v) => typeof v === 'string')) return value
        report(key, 'Expected a list of ids')
        return []
      }
      const own: Record<string, WeatherModel> = {}
      list('weather', data.weather).forEach((ref, i) => {
        const model = part(`weather.${i}`, 'weather', ref)
        const key = definitionId(ref, id)
        if (model && weather[key]) own[key] = weather[key]
      })
      const ownLand: Record<string, LandModel> = {}
      list('land', data.land).forEach((ref, i) => {
        const model = part(`land.${i}`, 'land', ref)
        const key = definitionId(ref, id)
        if (model && land[key]) ownLand[key] = land[key]
      })
      const packs = [id]
      list('packs', data.packs).forEach((other, i) => {
        if (other !== id && !dependencies.includes(other))
          report(`packs.${i}`, `"${other}" isn't a dependency of this pack`)
        else if (!packs.includes(other)) packs.push(other)
      })
      const bundles = registry.packs.get(id)?.bundles ?? []
      const bundlesOf = (key: 'maps' | 'startMaps') =>
        list(key, data[key]).filter((path, i) => {
          if (bundles.includes(path)) return true
          report(
            `${key}.${i}`,
            /\.otd\.json$/.test(path)
              ? `No map "${path}" in this pack`
              : `Expected the path of an OTD bundle in this pack (…/name.otd.json)`,
          )
          return false
        })
      const maps = bundlesOf('maps')
      const startMaps = bundlesOf('startMaps')
      for (const key of ['name', 'description'] as const)
        if (data[key] !== undefined && !isText(data[key])) report(key, 'Expected a text')
      if (data.style !== undefined && typeof data.style !== 'string')
        report('style', 'Expected a map style (pack/id)')
      const rules = part('travel', 'travel-rules', data.travel)
      if (data.travel !== undefined && !rules) continue
      const system = build(
        id,
        {
          id: localId === 'default' ? id : `${id}/${localId}`,
          pack: id,
          name: isText(data.name) ? data.name : packName,
          ...(isText(data.description) && { description: data.description }),
          ...(locale && { locale }),
          packs,
          ...(maps.length && { maps }),
          ...(startMaps.length && { startMaps }),
          ...(typeof data.style === 'string' && data.style && { style: data.style }),
        },
        {
          rules,
          bindings: part('bindings', 'bindings', data.bindings),
          calendar: part('calendar', 'calendar', data.calendar),
          weather: own,
          land: ownLand,
          system: def,
          sheet: part('sheet', 'sheet', data.sheet),
          partySheet: part('partySheet', 'sheet', data.partySheet),
          mapSheet: part('mapSheet', 'sheet', data.mapSheet),
          placeSheet: part('placeSheet', 'sheet', data.placeSheet),
          factions: part('factions', 'factions', data.factions),
          clocks: part('clocks', 'clocks', data.clocks),
          world: part('world', 'world', data.world),
          items: list('items', data.items).flatMap(
            (ref, i) => part(`items.${i}`, 'items', ref) ?? [],
          ),
          bestiary: list('bestiary', data.bestiary).flatMap(
            (ref, i) => part(`bestiary.${i}`, 'bestiary', ref) ?? [],
          ),
          places: list('places', data.places).flatMap(
            (ref, i) => part(`places.${i}`, 'places', ref) ?? [],
          ),
          pieces: list('pieces', data.pieces).flatMap(
            (ref, i) => part(`pieces.${i}`, 'pieces', ref) ?? [],
          ),
        },
      )
      if (system) systems.push(system)
    }
  }
  // The default system first: lists show it before the others, as the one a map plays
  // when it chooses none.
  const first = systems.findIndex((s) => s.id === DEFAULT_SYSTEM)
  if (first > 0) systems.unshift(...systems.splice(first, 1))
  return { systems, problems }
}

/**
 * What the bindings take from the members that their sheet doesn't have: a stat `from` a
 * value the sheet doesn't declare. Paths as `bindings.<…>: message`.
 */
function membersBindings(bindings: Bindings, sheet?: Sheet, partySheet?: Sheet): string[] {
  const out: string[] = []
  for (const [id, stat] of Object.entries(bindings.stats ?? {})) {
    const value = stat.from?.party
    if (value === undefined) continue
    if (!partySheet)
      out.push(
        `stats.${id}.from.party: the system has no party sheet (partySheet: in kind: system)`,
      )
    else if (!partySheet.values[value])
      out.push(`stats.${id}.from.party: The party sheet has no value "${value}"`)
  }
  const usesMembers =
    Object.values(bindings.stats ?? {}).some((s) => s.from && !s.from.party) ||
    Object.keys(bindings.roles ?? {}).length > 0
  if (usesMembers && !sheet)
    out.push(
      `bindings: Members' values are named, but the system has no sheet (sheet: in kind: system)`,
    )
  for (const [id, stat] of Object.entries(bindings.stats ?? {})) {
    const value = stat.from?.max ?? stat.from?.min ?? stat.from?.sum
    if (sheet && value !== undefined && !sheet.values[value])
      out.push(`stats.${id}.from: The members' sheet has no value "${value}"`)
  }
  return out
}

/**
 * Bestiaries (`kind: bestiary`) as a system uses them: each parsed, each template's sheet
 * found from its pack (a sheet of its own or a dependency's) and checked against what the
 * template writes; what it carries checked against the system's catalogues.
 */
function readBestiaries(
  registry: Registry,
  extras: { extra: Extra; owner: string }[],
  catalogues: { id: string; def: Catalogue }[],
): { bestiary: SystemBestiary[]; sheets: Record<string, Sheet>; problems: Diagnostic[] } {
  const bestiary: SystemBestiary[] = []
  const sheets: Record<string, Sheet> = {}
  const problems: Diagnostic[] = []
  const itemIds = new Set(catalogues.flatMap((c) => Object.keys(c.def.items)))
  for (const { extra, owner } of extras) {
    const report = (e: string, severity?: Diagnostic['severity']) =>
      problems.push(problem(owner, extra.file, 'bestiary', e, extra.id, severity))
    const parsed = parseBestiary(extra.data)
    parsed.errors.forEach((e) => report(e))
    if (!parsed.bestiary) continue
    const def = parsed.bestiary
    const scope: RefScope = {
      ...refScope(registry, owner, (k, full) => {
        const [pack, id] = full.split('/', 2)
        return (registry.extras.get(pack) ?? []).some(
          (e) => e.kind === k && (e.id ?? 'default') === id,
        )
      }),
      kinds: ['sheet'],
    }
    const own: Record<string, string> = {}
    const names: Record<string, string> = {}
    for (const id of Object.keys(def.templates)) {
      const template = resolveTemplate(def, id)
      if (!template?.sheet) continue
      const at = `templates.${id}`
      const full = findRef(scope, template.sheet)
      if (!full) {
        report(`${at}.sheet: ${refProblem(scope, template.sheet, 'sheet', ['sheet'])}`)
        continue
      }
      if (!sheets[full]) {
        const [pack, sheetId] = full.split('/', 2)
        const found = (registry.extras.get(pack) ?? []).find(
          (e) => e.kind === 'sheet' && (e.id ?? 'default') === sheetId,
        )
        const sheet = found && parseSheet(found.data).sheet
        if (!sheet) continue
        sheets[full] = sheet
      }
      own[id] = full
      const sheet = sheets[full]
      for (const value of Object.keys(template.values))
        if (!sheet.values[value])
          report(`${at}.values.${value}: the sheet "${full}" declares no such value`, 'warning')
      for (const c of template.conditions)
        if (!sheet.conditions[c])
          report(`${at}.conditions: the sheet "${full}" declares no condition "${c}"`, 'warning')
      for (const item of Object.keys(template.items ?? {}))
        if (!itemIds.has(item))
          report(`${at}.items.${item}: no catalogue of the system has this item`, 'warning')
      if (template.names && !isDynamicRef(template.names)) {
        const rolls = refScope(registry, owner)
        const found = findRef(rolls, template.names)
        if (!found)
          report(`${at}.names: ${refProblem(rolls, template.names, 'table', ROLLABLE_KINDS)}`)
        else names[id] = found
      }
    }
    bestiary.push({ id: `${owner}/${extra.id ?? 'default'}`, def, sheets: own, names })
  }
  return { bestiary, sheets, problems }
}

/** Catalogues of places (`kind: places`) as a system uses them: each parsed, its problems reported. */
function readPlaces(extras: { extra: Extra; owner: string }[]): {
  places: { id: string; def: PlacesCatalogue }[]
  problems: Diagnostic[]
} {
  const places: { id: string; def: PlacesCatalogue }[] = []
  const problems: Diagnostic[] = []
  for (const { extra, owner } of extras) {
    const parsed = parsePlaces(extra.data)
    for (const e of parsed.errors) problems.push(problem(owner, extra.file, 'places', e, extra.id))
    if (parsed.places) places.push({ id: `${owner}/${extra.id ?? 'default'}`, def: parsed.places })
  }
  return { places, problems }
}

/** Catalogues of pieces (`kind: pieces`) as a system uses them: each parsed, its problems reported. */
function readPieces(extras: { extra: Extra; owner: string }[]): {
  pieces: { id: string; def: PiecesCatalogue }[]
  problems: Diagnostic[]
} {
  const pieces: { id: string; def: PiecesCatalogue }[] = []
  const problems: Diagnostic[] = []
  for (const { extra, owner } of extras) {
    const parsed = parsePieces(extra.data, owner)
    for (const e of parsed.errors) problems.push(problem(owner, extra.file, 'pieces', e, extra.id))
    if (parsed.pieces) pieces.push({ id: `${owner}/${extra.id ?? 'default'}`, def: parsed.pieces })
  }
  return { pieces, problems }
}

/**
 * A system with the bestiaries and catalogues of places of the packs a map or campaign adds
 * (`packs`), after its own: their templates are offered and made like the system's
 * (docs/bestiary.md §5).
 */
export function withAddedPacks(
  system: TravelSystem,
  registry: Registry,
  packs: readonly string[],
): { system: TravelSystem; problems: Diagnostic[] } {
  const added = (kind: string, known: { id: string }[] = []) => {
    const ids = new Set(known.map((k) => k.id))
    return packs.flatMap((owner) =>
      (registry.extras.get(owner) ?? [])
        .filter((e) => e.kind === kind && !ids.has(`${owner}/${e.id ?? 'default'}`))
        .map((extra) => ({ extra, owner })),
    )
  }
  const bestiaries = added('bestiary', system.bestiary)
  const catalogues = added('places', system.places)
  if (!bestiaries.length && !catalogues.length) return { system, problems: [] }
  const read = readBestiaries(registry, bestiaries, system.items ?? [])
  const places = readPlaces(catalogues)
  return {
    system: {
      ...system,
      ...(read.bestiary.length && {
        bestiary: [...(system.bestiary ?? []), ...read.bestiary],
        templateSheets: { ...system.templateSheets, ...read.sheets },
      }),
      ...(places.places.length && { places: [...(system.places ?? []), ...places.places] }),
    },
    problems: [...read.problems, ...places.problems],
  }
}

/**
 * Effects of a system (its actions, rests and checks, and its pack's tables, oracles and
 * decks) on values it doesn't declare: a stat missing from its bindings, a value or item
 * its sheets or catalogues don't have. Warnings: the effect still applies, but nobody names the value.
 */
function undeclaredEffects(
  registry: Registry,
  pack: string,
  rules: TravelRules,
  bindings: Bindings | undefined,
  file: string,
  rulesId = 'default',
  sheet?: Sheet,
  factions?: SystemFactions,
  partySheet?: Sheet,
  /** The ids of the items its catalogues have. */
  itemIds: string[] = [],
  /** The ids of the places its catalogues have. */
  placeIds: string[] = [],
  mapSheet?: Sheet,
  /** The sheets of its templates: a copy (`characters[params.foe]`, `acting`) has theirs. */
  templateSheets: Sheet[] = [],
  placeSheet?: Sheet,
  /** The ids of its other kinds of scene (`scenes`): what `encounter:` may start too. */
  sceneIds: string[] = [],
): Diagnostic[] {
  const out: Diagnostic[] = []
  const check = (effects: unknown, where: { file: string; at: string }) => {
    if (typeof effects !== 'object' || effects === null) return
    for (const written of Object.keys(effects)) {
      // A part named by brackets (`characters[target]`): whoever it is, checked as one of them;
      // brackets inside brackets (`items[acting.places.belt.slots[1]]`) from the innermost out.
      let path = written
      while (/\[[^[\]]*\]/.test(path)) path = path.replace(/\[[^[\]]*\]/g, '.named')
      // The character being made (a sheet's `tables`, `self.values.might`): the members' sheet's.
      if (path.startsWith('self.')) path = `acting.${path.slice('self.'.length)}`
      const statId = /^party\.stats\.(.+)$/.exec(path)?.[1]
      // A member's value or condition: its sheet's.
      const [, who, part, partId] = MEMBER_PATH.exec(path) ?? []
      // The party's own (`party.values.morale`): its party sheet's; the map's, its map sheet's.
      const own =
        who === 'party'
          ? partySheet
          : who === 'map'
            ? mapSheet
            : who === 'place'
              ? placeSheet
              : sheet
      // A faction's (on a world turn): its sheet's values and conditions, and its
      // territory, which every faction has (Core's turn table, in a system without factions).
      const [, factionPart, factionId] =
        /^(?:faction|factions\.[^.]+)\.(values|conditions|territory)(?:\.(.+))?$/.exec(path) ?? []
      if (/^world\.clocks\./.test(path)) continue
      // The encounter: started or ended (`encounter: start`), or which side goes first.
      const encounterPart = ENCOUNTER_EFFECT.exec(path)
      if (encounterPart) {
        const value = (effects as Record<string, unknown>)[written]
        // Whom another turn goes to (`encounter.next: acting`): an id, or what names one.
        if (encounterPart[1] === 'next') continue
        const allowed =
          encounterPart[1] === 'first' ? ['party', 'foes'] : ['start', 'end', ...sceneIds]
        if (!allowed.includes(String(value)))
          out.push({
            severity: 'warning',
            message: `Effect on "${path}": expected ${allowed.join(' or ')}`,
            pack,
            ...where,
          })
        continue
      }
      // One of those present changing sides (`characters[params.foe].side: party`).
      if (SIDE_EFFECT.test(path)) {
        const value = (effects as Record<string, unknown>)[written]
        if (value !== 'party' && value !== 'foes')
          out.push({
            severity: 'warning',
            message: `Effect on "${path}": expected party or foes`,
            pack,
            ...where,
          })
        continue
      }
      // The step's connection (`connection.state: open`): any value it may have.
      if (/^connection\./.test(path)) continue
      // Those leaving the place (`place.connections.gate.state: open`): any of their values.
      if (/^place\.connections\./.test(path)) continue
      // Copies of a template, those present: the bestiaries' (read with the trip's).
      if (/^present\./.test(path)) continue
      // A way into a new map: of a kind of connection the system declares.
      // What lies ahead, seen without going.
      if (path === AHEAD_EFFECT) continue
      const wayKind = WAY_PATH.exec(path)?.[1]
      if (wayKind !== undefined) {
        if (!rules.connections?.[wayKind])
          out.push({
            severity: 'warning',
            message: `Effect on "${path}": this system has no kind of connection "${wayKind}"`,
            pack,
            ...where,
          })
        continue
      }
      // Places made on the party's hex: its catalogues' (`placeIds`).
      const placeId = PLACE_PATH.exec(path)?.[1]
      if (placeId !== undefined) {
        if (!placeIds.includes(placeId))
          out.push({
            severity: 'warning',
            message: `Effect on "${path}": no catalogue of places of this system has "${placeId}"`,
            pack,
            ...where,
          })
        continue
      }
      const factionKnown =
        factionPart === 'territory' ||
        (factions &&
          !!factionPart &&
          !!factions.sheet.def[factionPart as 'values' | 'conditions'][factionId ?? ''])
      if (factionKnown) continue
      // An item: one of its catalogues', or a field of it the sheet declares (the party's
      // items are its own and its members': either sheet's).
      // `newest.<field>`: a field of the newest one (a piece found worn down).
      const [itemId, second] = part === 'items' ? partId.split('.', 2) : []
      const field = second === 'newest' ? partId.split('.')[2] : second
      // `count`: how many of that one (a piece by its key, `items[params.piece].count: -1`).
      // One named by brackets (`items[params.item][slot]`): whichever the table names.
      const fieldKnown = (f: string) =>
        f === 'named' ||
        f === 'count' ||
        f === 'place' ||
        f === 'about' ||
        f === 'tags' ||
        f === 'unknown' ||
        f === 'known' ||
        !!own?.items?.fields?.[f] ||
        (who === 'party' && !!sheet?.items?.fields?.[f])
      const known = part
        ? part === 'items'
          ? // One named by brackets (`acting.items[params.piece]`): whichever it is, by its key.
            (itemId === 'named' || itemIds.includes(itemId)) &&
            (field === undefined || fieldKnown(field))
          : // One named by brackets (`conditions[rider]`): whichever it is.
            partId === 'named' ||
            !!own?.[part as 'values' | 'conditions'][partId] ||
            // One that may be a copy of a template (by id, by brackets, the one acting).
            (who !== 'party' &&
              who !== 'map' &&
              who !== 'place' &&
              who !== 'party.members' &&
              !who.startsWith('roles.') &&
              templateSheets.some((t) => !!t[part as 'values' | 'conditions'][partId]))
        : statId !== undefined
          ? !!bindings?.stats?.[statId]
          : false
      if (!known)
        out.push({
          severity: 'warning',
          message: part
            ? who === 'party'
              ? `Effect on "${path}", which the party sheet doesn't declare`
              : who === 'map'
                ? `Effect on "${path}", which the map sheet doesn't declare (mapSheet: in kind: system)`
                : who === 'place'
                  ? `Effect on "${path}", which the place sheet doesn't declare (placeSheet: in kind: system)`
                  : `Effect on "${path}", which the members' sheet doesn't declare`
            : `Effect on "${path}", which this system doesn't declare (stats in its bindings)`,
          pack,
          ...where,
        })
    }
  }
  for (const [action, own] of Object.entries(rules.actions ?? {}))
    if (own && typeof own === 'object' && 'effects' in own)
      check(own.effects, { file, at: `@travel-rules/${rulesId}.actions.${action}.effects` })
  ;(rules.checks ?? []).forEach((c, i) =>
    check(c.effects, { file, at: `@travel-rules/${rulesId}.checks.${i}.effects` }),
  )
  for (const def of registry.definitions.values()) {
    if (def.pack !== pack) continue
    const lists =
      def.kind === 'table'
        ? [def.entries]
        : def.kind === 'oracle'
          ? Object.values(def.variants).map((v) => v.entries)
          : def.kind === 'deck'
            ? [def.cards]
            : []
    for (const items of lists)
      for (const item of items)
        check(item.effects, { file: def.file, at: `${def.localId}.${item.key}.effects` })
  }
  return out
}

/** First day of each season in the default calendar. */
export const SEASON_START_DAYS = { spring: 1, summer: 91, autumn: 181, winter: 271 } as const
/** A season id: spring… in the default calendar; a system's calendar may have others. */
export type Season = string

/** The seasons trips of a system can start in, in order. */
export const seasonsFor = (system: TravelSystem): string[] =>
  system.calendar ? seasonsOf(system.calendar) : Object.keys(SEASON_START_DAYS)

/** The first day of a season in a system's calendar. */
export function seasonStart(system: TravelSystem, season: Season): number {
  if (system.calendar) return seasonStartDay(system.calendar, season)
  return SEASON_START_DAYS[season as keyof typeof SEASON_START_DAYS] ?? 1
}

/**
 * A new trip at `location`: first travel mode of the rules, dawn of the season's first
 * day, and the system's declared stats (values in `stats` win; any
 * stat the system doesn't declare, e.g. kept from a trip with another system, is dropped).
 */
export function startTrip(options: {
  system: TravelSystem
  location: string
  season?: Season
  stats?: Record<string, number>
  /** Start at this moment instead (e.g. the world clock's), whatever the season. */
  time?: number
  /** Seeds the trip's rolls in conditions and effects (`'{{1d20}}'`); the host picks one. */
  seed?: string
  /** The party's characters (of the system's sheet), in order. */
  members?: CharacterState[]
  /** The party's own sheet, and the roster party it is (the last trip's: the same party goes on). */
  party?: CharacterState
  partyRef?: string
}): { startDay: number; session: SessionState } {
  const { rules, bindings } = options.system
  const calendar = calendarOf(options.system)
  const startDay =
    options.time !== undefined
      ? calendar.describe(options.time).day
      : seasonStart(options.system, options.season ?? seasonsFor(options.system)[0])
  const travel = initialTravelState({
    location: options.location,
    mode: Object.keys(rules.modes)[0],
    calendar,
    // When the system's trips start (`travel.start`; older rules: their dawn), else midnight.
    time: options.time ?? calendar.at(startDay, tripStart(rules, calendar)),
    ...(options.seed !== undefined && { seed: options.seed }),
  })
  const stats = Object.fromEntries(
    Object.entries(bindings?.stats ?? {}).map(([k, v]) => [
      k,
      options.stats?.[k] ?? v.default ?? 0,
    ]),
  )
  const session = initialSessionState(travel, stats)
  if (options.members?.length) session.members = structuredClone(options.members)
  // Its members, and the party's own sheet when the system has one (the stats made of it following).
  const party = partyOf(options.system)
  if (options.party && options.party.sheet === party.partySheet?.id) {
    if (options.partyRef) session.partyRef = options.partyRef
    editPartySheet(session, party, structuredClone(options.party))
  } else refreshParty(session, party)
  return { startDay, session }
}

/**
 * The trip on a map, with that map's own sheet (the system's `mapSheet`): the one the host
 * keeps for it (`kept`), else a new one rolled for that map (its id); and its places' sheets
 * (the system's `placeSheet`), those the host keeps for it (`places`, by place id). A system
 * without either leaves the trip as it is.
 */
export function withMapSheet(
  session: SessionState,
  system: TravelSystem,
  map: string,
  kept?: CharacterState,
  places?: Record<string, CharacterState>,
): SessionState {
  let out = session
  const own = system.mapSheet
  if (own) {
    const sheet = kept?.sheet === own.id ? kept : newMapSheet(partyOf(system), map)
    if (sheet) out = { ...out, map: structuredClone(sheet) }
  }
  if (system.placeSheet)
    out = { ...out, placeSheets: { map, sheets: structuredClone(places ?? {}) } }
  return out
}

/**
 * What a system says of its party's members: their sheet and its bindings; with `locale`,
 * the language copies of its templates are named in.
 */
/**
 * A parameter listing a catalogue's entries (`from: items.<catalogue>`, docs/advancement.md):
 * those its `where` holds for, each read as `item.*` (and `candidate`, its id), whose own
 * `needs` hold for the one acting as the trip sees them (`self`; the party, played as a
 * whole). Undefined for any other list: the trip's own.
 */
/** Whether a parameter's `from:` lists a catalogue's entries (`items.knacks`), not the trip's. */
export const fromCatalogue = (from: string | undefined): boolean =>
  /^(?:[a-z0-9][a-z0-9-]*\/)?items\./.test(from ?? '')

export function catalogueChoices(system: TravelSystem) {
  return (
    from: string,
    where: Condition | undefined,
    seen: Record<string, unknown>,
  ): string[] | undefined => {
    if (!fromCatalogue(from)) return undefined
    const full = definitionId(from, system.pack)
    const catalogue = system.items?.find((c) => c.id === full)
    if (!catalogue) return []
    const self = seen.acting ?? seen.party
    return Object.entries(catalogue.def.items).flatMap(([id, entry]) => {
      const item = entryFacts(id, entry)
      if (where && !matches(where, { ...seen, item, candidate: id })) return []
      if (entry.needs !== undefined && !matches(entry.needs as Condition, { ...seen, self, item }))
        return []
      return [id]
    })
  }
}

/** A choice of the members' sheet's `items.choose`, with the entries it offers. */
export interface StartChoice {
  id: string
  choice: ItemChoice
  /** The entries it offers, in their catalogue's order (none when no catalogue has its id). */
  entries: string[]
}

/**
 * What a new member of the system chooses as it's made (its sheet's `items.choose`): each
 * choice with the entries of its catalogue its `where` keeps.
 */
export function startChoices(
  system: TravelSystem,
  /** The sheet whose choices (absent: the members'). */
  sheet: Sheet | undefined = system.sheet?.def,
): StartChoice[] {
  return Object.entries(sheet?.items?.choose ?? {}).map(([id, choice]) => {
    const full = fromCatalogue(choice.from) ? definitionId(choice.from, system.pack) : undefined
    const catalogue = system.items?.find((c) => c.id === full)
    return { id, choice, entries: catalogue ? choiceEntries(choice, catalogue.def) : [] }
  })
}

/** Each system's catalogues as facts, worked out once (`items.<catalogue>.<entry>`). */
const catalogueFactsOf = new WeakMap<object, Record<string, Record<string, unknown>>>()

/**
 * A system's catalogues as conditions and variables read them (`items.gear.sword.price`,
 * `items.gear[params.ware].price`): each by its id within its pack, its entries' ids, tags
 * and numbers (`item.*` of a parameter listed from it). The system's own pack's first, when
 * two packs name a catalogue alike.
 */
export function catalogueFacts(system: TravelSystem): Record<string, Record<string, unknown>> {
  const all = system.items ?? []
  const kept = catalogueFactsOf.get(all)
  if (kept) return kept
  const own = (id: string) => id.split('/')[0] === system.pack
  const out: Record<string, Record<string, unknown>> = {}
  for (const c of [...all].sort((a, b) => Number(own(b.id)) - Number(own(a.id)))) {
    const id = c.id.split('/').pop()!
    out[id] ??= Object.fromEntries(
      Object.entries(c.def.items).map(([entry, item]) => [entry, entryFacts(entry, item)]),
    )
  }
  catalogueFactsOf.set(all, out)
  return out
}

/**
 * The ids of a system's catalogues' items, made once for each list of catalogues: kept the
 * same, so what's worked out from them once (the items nobody holds) is found again.
 */
const itemIdsKept = new WeakMap<object, string[]>()
function itemIdsOf(items: NonNullable<TravelSystem['items']>): string[] {
  let ids = itemIdsKept.get(items)
  if (!ids) {
    ids = [...new Set(items.flatMap((c) => Object.keys(c.def.items)))]
    itemIdsKept.set(items, ids)
  }
  return ids
}

export const partyOf = (system: TravelSystem, locale?: string): PartyRules => ({
  ...(locale && { locale }),
  sheet: system.sheet,
  partySheet: system.partySheet,
  mapSheet: system.mapSheet,
  placeSheet: system.placeSheet,
  bindings: system.bindings,
  ...(system.items && {
    items: lookupItems(system.items),
    catalogues: catalogueFacts(system),
    itemIds: itemIdsOf(system.items),
  }),
  ...(system.bestiary && {
    bestiary: lookupTemplates(system.bestiary),
    templateIds: [...new Set(system.bestiary.flatMap((b) => Object.keys(b.def.templates)))],
    templateSheet: (bestiary: string, template: string) =>
      system.bestiary?.find((b) => b.id === bestiary)?.sheets[template],
    templateNames: (bestiary: string, template: string) =>
      system.bestiary?.find((b) => b.id === bestiary)?.names[template],
    sheets: system.templateSheets ?? {},
  }),
  ...(system.places && { places: lookupPlaces(system.places) }),
})

/**
 * The host's facts with what the members' conditions block (`party.blocked`), for the
 * travel engine.
 */
function withBlocks(
  system: TravelSystem,
  session: SessionState,
  facts: Record<string, unknown>,
): Record<string, unknown> {
  const blocked = partyBlocks(session, partyOf(system))
  if (!Object.keys(blocked).length) return facts
  const party = facts.party
  return {
    ...facts,
    party: {
      ...(typeof party === 'object' && party !== null && !Array.isArray(party) ? party : {}),
      blocked,
    },
  }
}

/**
 * Runs one travel action through the session; bound checks are resolved by the Oracle.
 * With `discover` (and a system whose bindings have `discover`), empty hexes are decided
 * on the way: `discovered` is what the host should write on its map.
 */
export function stepTrip(
  options: {
    system: TravelSystem
    world: TravelWorld
    oracle?: OracleEngine
    locale?: string
    /** Turn discovery on, revealing the entered hex only or its neighbours too. */
    discover?: RevealMode
    /** For the weather (tables roll with the Oracle's own); seeded in tests and replays. */
    random?: RandomSource
    /**
     * The step's own randomness, from a host that keeps its steps (to roll one of their rolls
     * again): the same step played again with it comes out the same.
     */
    rolls?: StepRolls
    /** The host's facts for conditions and tables (the world clock's `clocks`, `events`). */
    facts?: Record<string, unknown>
    /**
     * The world with pieces laid during the step on it, so the rest of the step reads them
     * whole (a room as one place, its values, its exits). Absent, their terrain and tags alone.
     */
    withLaid?: (laid: LaidPiece[]) => TravelWorld
  },
  session: SessionState,
  action: TripAction,
): {
  state: SessionState
  entries: JournalEntry[]
  discovered: Record<string, DiscoveredHex>
  /** Pieces laid on the way, for the host to write on its map. */
  laid: LaidPiece[]
} {
  const { system } = options
  // A roll of the player's in an action's own steps: given (or rolled for them, `resolveCheck`),
  // the action is played again from where it began, with every total given so far; until
  // then, nothing else goes on.
  const inSteps = session.yours?.find((y) => y.action)
  if (inSteps) {
    const answers =
      (action.type === 'rolled' || action.type === 'resolveCheck') && action.id === inSteps.id
    if (!answers) return { state: session, entries: [], discovered: {}, laid: [] }
    const given: Given[] = [
      ...(inSteps.given ?? []),
      action.type !== 'rolled' ? null : 'dice' in action ? { dice: action.dice } : action.total,
    ]
    const rest = session.yours!.filter((y) => y !== inSteps)
    const s: SessionState = { ...session, yours: rest }
    if (!rest.length) delete s.yours
    return playStep(options, s, inSteps.action!, given)
  }
  // An encounter started or ended by hand (a **Fight** button, or the player calling it off),
  // as the effects `encounter: start` / `encounter: end` would, played on as far as it goes
  // with a moment that names nothing; nothing changes in a system whose fights have no turns.
  if (action.type === 'encounter') {
    if (!system.encounter && !system.scenes)
      return { state: session, entries: [], discovered: {}, laid: [] }
    const s = copySession(session)
    s.lastStep = s.nextEntry
    delete s.followed
    // A foe's turn read: on to the next one.
    if (action.what === 'next') {
      if (s.encounter?.stage !== 'shown')
        return { state: session, entries: [], discovered: {}, laid: [] }
      s.encounter.stage = 'onward'
      return stepTrip(options, s, { type: 'moment', at: 'encounter.none' })
    }
    changeEncounter(s, 'encounter', action.what)
    return stepTrip(options, s, { type: 'moment', at: 'encounter.none' })
  }
  // A roll of the player's, its total given: its table rolled with it (once).
  if (action.type === 'rolled') {
    if (!session.yours?.some((y) => y.id === action.id))
      return { state: session, entries: [], discovered: {}, laid: [] }
    const s = copySession(session)
    s.handTotal = 'dice' in action ? { dice: action.dice } : action.total
    return stepTrip(options, s, { type: 'resolveCheck', id: action.id })
  }
  // A draw of the player's, its card given: its deck drawn with it (once).
  if (action.type === 'drawn') {
    if (!session.yours?.some((y) => y.id === action.id && y.draw))
      return { state: session, entries: [], discovered: {}, laid: [] }
    const s = copySession(session)
    s.handCard = {
      card: action.card,
      ...(action.reversed !== undefined && { reversed: action.reversed }),
    }
    return stepTrip(options, s, { type: 'resolveCheck', id: action.id })
  }
  // A choice of the player's, its row given: its check rolled again with it (once).
  if (action.type === 'chosen') {
    if (!session.yours?.some((y) => y.id === action.id && y.choice))
      return { state: session, entries: [], discovered: {}, laid: [] }
    const s = copySession(session)
    s.handChoice = action.choice
    return stepTrip(options, s, { type: 'resolveCheck', id: action.id })
  }
  if (action.type === 'met') return meet(options, session, action.character)
  if (action.type === 'use') return useItem(options, session, action.who, action.item)
  if (action.type === 'rolledAgain') return payRollAgain(options, session, action)
  return playStep(options, session, action as TravelAction)
}

/**
 * Someone brought by the player (`met`): one of those present at the party's place, with the
 * journal's line that says so; in a fight in no turns, at its table at once. When a step asks
 * whom and someone new may be (`meet:`), they're the answer, and the action goes on, all one
 * step.
 */
function meet(
  options: Parameters<typeof stepTrip>[0],
  session: SessionState,
  character: CharacterState,
): ReturnType<typeof stepTrip> {
  const s = copySession(session)
  s.lastStep = s.nextEntry
  delete s.followed
  const events = addPresent(s, character, partyOf(options.system, options.locale))
  const lines: JournalEntry[] = events.map(({ type, ...data }) => ({
    id: `j${s.nextEntry++}`,
    at: new Date().toISOString(),
    time: s.travel.time,
    source: 'user',
    code: type,
    data,
  }))
  s.journal.push(...lines)
  const came = s.present?.find((p) => p.character.id === character.id)
  if (
    s.encounter?.turnless &&
    came &&
    came.fights !== false &&
    !s.encounter.order.includes(character.id)
  )
    s.encounter.order = [...s.encounter.order, character.id]
  const waiting = s.travel.waiting
  if (!waiting?.meet || !waiting.ask) return { state: s, entries: lines, discovered: {}, laid: [] }
  s.travel = {
    ...s.travel,
    waiting: { ...waiting, choices: [...(waiting.choices ?? []), character.id] },
  }
  const out = playStep(options, s, { type: 'resume', choice: character.id })
  out.state.lastStep = session.nextEntry
  markBeats(out.state.journal, session.nextEntry)
  const said = lines.map((l) => out.state.journal.find((e) => e.id === l.id) ?? l)
  return { ...out, entries: [...said, ...out.entries] }
}

/**
 * The action an item's **Use** takes (its catalogue entry's `use:`, without `actions.`),
 * if it has one.
 */
export function itemUse(
  system: Pick<TravelSystem, 'items'>,
  item: Pick<ItemState, 'id' | 'from'>,
): string | undefined {
  const catalogue =
    system.items?.find((c) => c.id === item.from) ??
    system.items?.find((c) => item.id in c.def.items)
  return catalogue?.def.items[item.id]?.use?.slice('actions.'.length)
}

/** The actions items' **Use** takes (their entries' `use:`): no buttons of their own. */
export function itemActions(system: Pick<TravelSystem, 'items'>): Set<string> {
  return new Set(
    (system.items ?? []).flatMap((c) =>
      Object.values(c.def.items).flatMap((i) => (i.use ? [i.use.slice('actions.'.length)] : [])),
    ),
  )
}

/**
 * Why a member can't use one of their items now (its action unavailable to them acting),
 * `false` when they can; undefined when it has no use.
 */
export function useUnavailable(
  options: { system: TravelSystem; world?: TravelWorld; facts?: Record<string, unknown> },
  session: SessionState,
  who: string,
  key: string,
): Unavailable | EncounterUnavailable | FollowsUnavailable | false | undefined {
  const item = session.members?.find((m) => m.id === who)?.items?.find((i) => i.key === key)
  const use = item && itemUse(options.system, item)
  if (!use) return undefined
  return tripAvailability(options, { ...session, acting: who })[use] ?? false
}

/**
 * A member uses one of their items (`{ type: 'use', who, item }`): held unknown, it's
 * identified first (`ITEM_IDENTIFIED`), then its action is taken with them acting and the
 * item's key as `params.item`.
 */
function useItem(
  options: Parameters<typeof stepTrip>[0],
  session: SessionState,
  who: string,
  key: string,
): ReturnType<typeof stepTrip> {
  const nothing = { state: session, entries: [], discovered: {}, laid: [] }
  const member = session.members?.find((m) => m.id === who)
  const item = member?.items?.find((i) => i.key === key)
  const use = item && itemUse(options.system, item)
  const sheet = options.system.sheet?.def
  if (!member || !item || !use || !sheet) return nothing
  if (useUnavailable(options, session, who, key) !== false) return nothing
  const s = copySession(session)
  s.acting = who
  let line: JournalEntry | undefined
  if (item.unknown) {
    const done = applyCharacter(sheet, member, { type: 'editItem', key, known: true })
    const known = done.events.find((e) => e.type === 'ITEM_IDENTIFIED')
    if (known?.type === 'ITEM_IDENTIFIED') key = known.key
    s.members = s.members!.map((m) => (m.id === who ? done.state : m))
    s.lastStep = s.nextEntry
    line = {
      id: `j${s.nextEntry++}`,
      at: new Date().toISOString(),
      time: s.travel.time,
      source: 'travel',
      code: 'ITEM_IDENTIFIED',
      data: { path: `characters.${who}.items.${item.id}`, count: item.count },
    }
    s.journal.push(line)
  }
  const out = playStep(options, s, { type: 'action', id: use, with: { item: key } })
  if (!line) return out
  // The line that said what it was begins the step.
  out.state.lastStep = Number(line.id.slice(1))
  markBeats(out.state.journal, session.nextEntry)
  const said = out.state.journal.find((e) => e.id === line.id) ?? line
  return { ...out, entries: [said, ...out.entries] }
}

/** The moments that end a condition of one of the system's sheets (`until`). */
const endingMoments = (system: TravelSystem): string[] => [
  ...new Set(
    [system.sheet?.def, system.partySheet?.def, ...Object.values(system.templateSheets ?? {})]
      .flatMap((sheet) => Object.values(sheet?.conditions ?? {}))
      .flatMap(endsAt),
  ),
]

/**
 * One travel action played (`stepTrip`'s, past what it answers itself), with the totals the
 * player gave for the dice of its own steps so far (`given`): with **I roll everything**, the
 * next one stops it, nothing of it done, until the player rolls it (a `YourRoll` with `action`).
 */
function playStep(
  options: Parameters<typeof stepTrip>[0],
  session: SessionState,
  action: TravelAction,
  given: readonly Given[] = [],
): ReturnType<typeof stepTrip> {
  const { system } = options
  const hand = handOf(given, session.rollWay === 'all')
  const stepDice =
    session.rollWay === 'all' || given.length
      ? (dice: string, id: string) => totalOf(hand.next({ dice, source: `actions.${id}` }))
      : undefined
  // The members' relations to the places they come to (`place.related`).
  const world = relatedWorld(options.world, session.members)
  const discover = system.bindings?.discover
  const discovery =
    options.discover && discover && options.oracle
      ? createDiscovery({
          world,
          oracle: options.oracle,
          discover,
          reveal: options.discover,
          locale: options.locale,
          land: system.land,
          random: options.random ?? mathRandom(),
          places: partyOf(system).places,
          ...(system.pieces && { pieces: lookupPieces(system.pieces) }),
          ...(options.withLaid && {
            withLaid: (laid) => relatedWorld(options.withLaid!(laid), session.members),
          }),
        })
      : undefined
  const played = createSession({
    travel: createTravelEngine({
      world: discovery?.world ?? world,
      rules: system.rules,
      calendar: calendarOf(system),
      stats: system.bindings?.stats,
      // The party's values and items, so an action's later steps see what earlier ones did.
      kept: keptNumbers(session, partyOf(system)),
      // What ends its characters' conditions (`until`).
      moments: endingMoments(system),
      listChoices: catalogueChoices(system),
      ...(stepDice && { stepDice }),
    }),
    oracle: options.oracle,
    bindings: system.bindings,
    pack: system.sources?.rules?.pack ?? system.pack,
    rules: system.rules,
    listChoices: catalogueChoices(system),
    locale: options.locale,
    discovery,
    weather: system.weather,
    random: options.random,
    rolls: options.rolls,
    facts: options.facts,
    sheet: system.sheet,
    partySheet: system.partySheet,
    mapSheet: system.mapSheet,
    placeSheet: system.placeSheet,
    items: partyOf(system).items,
    catalogues: system.items && catalogueFacts(system),
    itemIds: partyOf(system).itemIds,
    templates: partyOf(system, options.locale),
    places: partyOf(system).places,
    ...((system.encounter || system.scenes) && { turnActions: sceneActions(system) }),
  })
  // In a fight, only what it allows (a member's turn, going on from what waits).
  const reads = (s: SessionState) => tripContext(s, options.facts ?? {}, {}, partyOf(system))
  // An action that follows the one just taken (`follows`): as whoever took it, with its
  // parameters, taking no turn.
  const following = action.type === 'action' && followsNow(system.rules, session, action.id)
  // What rolling again costs (`rolledAgain`): no fight closes it, and it takes no turn.
  const paying = action.type === 'action' && !!rerollOf(system.rules.actions?.[action.id])
  if (!following && !paying && encounterCloses(system, session, action, () => reads(session)))
    return { state: session, entries: [], discovered: {}, laid: [] }
  const input =
    (sceneRules(system, session.encounter) && session.encounter) || session.followed
      ? copySession(session)
      : session
  // Anything else going on forgets the action just taken; answering it and its rolls go on with it.
  if (action.type !== 'action' && !GOES_ON.has(action.type)) delete input.followed
  if (following && action.type === 'action') {
    const { who, with: given } = session.followed!
    if (who !== undefined) input.acting = who
    action = withFollowed(system.rules, action, given)
  } else if (!paying) {
    // In no turns, what the player does is a moment of the fight of its own (its stage tells
    // each one apart, as a turn): said before it's played.
    if (
      action.type === 'action' &&
      input.encounter?.turnless &&
      input.encounter.stage === 'acting' &&
      action.on === undefined
    ) {
      const who = actingOf(input)
      input.journal = [
        ...input.journal,
        {
          id: `j${input.nextEntry++}`,
          time: input.travel.time,
          at: new Date().toISOString(),
          source: 'travel',
          code: 'ENCOUNTER_MOVE',
          data: {
            id: who ?? PARTY_ID,
            name: participantName(input, who ?? PARTY_ID),
            side: 'party',
            action: action.id,
          },
        },
      ]
    }
    takingTurn(input, sceneRules(system, input.encounter), action)
  }
  let first: ReturnType<typeof played.step>
  let result: ReturnType<typeof driveEncounter>
  try {
    first = played.step(input, action)
    // What the player took is what actions that follow it follow, until something else goes on.
    if (action.type === 'action' && action.on === undefined && !paying) {
      const who = actingOf(input)
      first = {
        ...first,
        state: {
          ...first.state,
          followed: {
            action: action.id,
            ...(who !== undefined && { who }),
            ...(action.with && { with: { ...action.with } }),
          },
        },
      }
    }
    // Taken as whoever took the one it follows: who was acting acts again.
    if (following && session.acting !== first.state.acting) {
      const back = { ...first.state }
      if (session.acting === undefined) delete back.acting
      else back.acting = session.acting
      first = { ...first, state: back }
    }
    result = driveEncounter(
      (e) => sceneRules(system, e),
      first,
      (s, a) => played.step(s, a),
      reads,
      (s, id) => foeTable(system, s, id),
      (s, unit, who) => played.lapse(s, unit, who),
      !!system.sheet,
    )
  } catch (error) {
    // A die of the action's own steps the player rolls: it waits, nothing of the step done.
    if (!(error instanceof Wanted) || !error.roll.source?.startsWith('actions.')) throw error
    return waitForStepRoll(session, action, given, error.roll.dice, error.roll.source)
  }
  // What the step did, the encounter's lines with it, from its first line on.
  if (result.state !== first.state) result.state.lastStep = first.state.lastStep
  return {
    ...beaten(result, session.nextEntry),
    discovered: withPlacesMade(Object.fromEntries(discovery?.found ?? []), result.entries),
    laid: discovery?.laid ?? [],
  }
}

/**
 * What a trip's step plays: a travel action, an encounter started or ended by hand
 * (`{ type: 'encounter', what: 'start' }`) or on from a foe's turn read (`what: 'next'`), or
 * a roll of the player's (`rollWay`) with the total they rolled (`{ type: 'rolled', id,
 * total }`; a `resolveCheck` of it rolls it for them), or a draw of theirs with the card they
 * drew (`{ type: 'drawn', id, card, reversed }`).
 */
export type TripAction =
  | TravelAction
  | { type: 'encounter'; what: 'start' | 'end' | 'next' }
  /** A member uses one of their items (its catalogue entry's `use:`), by its key. */
  | { type: 'use'; who: string; item: string }
  /** A roll of the player's waiting: its total, or its dice one by one (`GivenDice`). */
  | { type: 'rolled'; id: string; total: number }
  | { type: 'rolled'; id: string; dice: number[][] }
  /** A draw of the player's waiting, the card they drew (and which way up). */
  | { type: 'drawn'; id: string; card: string; reversed?: boolean }
  | { type: 'chosen'; id: string; choice: string }
  /**
   * Someone the player brings here (made in place from a template, `meetDraft`, or taken from
   * the roster): one of those present at the party's place, and the answer to whom a step
   * asks when someone new may be (its parameter's `meet:`).
   */
  | { type: 'met'; character: CharacterState }
  /**
   * A roll of the last step rolled again (`reroll:`), the step played again by the host: what
   * the action that did it costs (its steps after `reroll:`), paid by `who`, taking no turn; the
   * journal says what the roll was (`was`) and is now (`now`).
   */
  | {
      type: 'rolledAgain'
      id: string
      who?: string
      was?: number
      now?: number
      what?: string
      /** Which roll it was (session's `StepRoll`: its check's seed and its number), counted as `roll.again`. */
      check?: string
      roll?: number
      /** The check's other rolls rolled again with it, by their numbers (`dice: chosen`). */
      also?: number[]
      /**
       * What it gives the roll instead (its steps before `reroll:`), played by the host before
       * the step is played again: no line of its own.
       */
      before?: boolean
    }

/**
 * What rolling again costs (`rolledAgain`): the action's steps after its `reroll:`, as `who`,
 * after a line that says so; with `before`, what it gives the roll (its steps before it). It's part of the step it rolled again (its beat): nobody's turn
 * goes, nobody else acts, and what follows the action played before still does.
 */
function payRollAgain(
  options: Parameters<typeof stepTrip>[0],
  session: SessionState,
  action: Extract<TripAction, { type: 'rolledAgain' }>,
): ReturnType<typeof stepTrip> {
  const how = rerollOf(options.system.rules.actions?.[action.id])
  if (!how || (action.before && !how.before))
    return { state: session, entries: [], discovered: {}, laid: [] }
  const s = copySession(session)
  if (action.who !== undefined) s.acting = action.who
  if (action.before) {
    // What it gives the roll played again, as who pays for it: nothing else changes. Told
    // before the step played again only if it says something (`say:`); a value set alone is
    // told with the roll (`ROLLED_AGAIN`), after it.
    const out = playStep(options, s, { type: 'action', id: action.id, part: 'before' })
    const says = out.entries.some((e) => e.code === 'SAID')
    const state: SessionState = {
      ...out.state,
      ...(!says && { journal: session.journal, nextEntry: session.nextEntry }),
    }
    if (session.acting === undefined) delete state.acting
    else state.acting = session.acting
    if (session.followed) state.followed = session.followed
    else delete state.followed
    if (session.lastStep === undefined) delete state.lastStep
    else state.lastStep = session.lastStep
    return { ...out, state, entries: says ? out.entries : [] }
  }
  const out = playStep(options, s, { type: 'action', id: action.id })
  // Told inside the action's moment: what was rolled again, and what it came to.
  const line: JournalEntry = {
    id: `j${out.state.nextEntry}`,
    at: new Date().toISOString(),
    time: out.state.travel.time,
    source: 'travel',
    code: 'ROLLED_AGAIN',
    // The action's moment (its lines were marked from the first on).
    beat: session.nextEntry,
    data: {
      action: action.id,
      ...(action.who !== undefined && { who: action.who, name: participantName(s, action.who) }),
      ...(action.was !== undefined && { was: action.was }),
      ...(action.now !== undefined && { now: action.now }),
      ...(action.what !== undefined && { what: action.what }),
      ...(action.check !== undefined && { check: action.check }),
      ...(action.roll !== undefined && { roll: action.roll }),
      ...(action.also?.length && { also: action.also }),
    },
  }
  const state: SessionState = {
    ...out.state,
    journal: [...out.state.journal, line],
    nextEntry: out.state.nextEntry + 1,
    lastStep: session.lastStep,
  }
  if (session.acting === undefined) delete state.acting
  else state.acting = session.acting
  if (session.followed) state.followed = session.followed
  else delete state.followed
  if (state.lastStep === undefined) delete state.lastStep
  return { ...out, state, entries: [...out.entries, line] }
}

/** A roll of the last step an action rolls again now (`reroll:`), and who pays for it. */
export interface RollOffer {
  /** The action, by id. */
  action: string
  /** Who pays (the member it was rolled for, if it holds for them; else whoever acts). */
  who?: string
  /** Whether the player picks which of its dice are rolled again (`reroll: { dice: chosen }`). */
  chooses: boolean
  roll: StepRoll
}

/**
 * What the player may roll again of the last step (`rolls`, session's `stepRolls`): for each
 * roll, each action whose `reroll:` step holds for it (its `when` / `unless` reading `roll.*`)
 * and that whoever pays can take (its own `when`, `unless`, `needs`, once a day…). A fight
 * doesn't close them: rolling again takes no turn.
 */
export function rollsAgain(
  options: { system: TravelSystem; world?: TravelWorld; facts?: Record<string, unknown> },
  session: SessionState,
  rolls: readonly StepRoll[],
): RollOffer[] {
  const { system } = options
  const ways = Object.entries(system.rules.actions ?? {}).flatMap(([id, def]) => {
    const how = rerollOf(def)
    return how ? [{ id, how }] : []
  })
  if (!ways.length || !rolls.length) return []
  const engine = createTravelEngine({
    world: relatedWorld(options.world ?? NO_WORLD, session.members),
    rules: system.rules,
    calendar: calendarOf(system),
    stats: system.bindings?.stats,
    kept: keptNumbers(session, partyOf(system)),
    listChoices: catalogueChoices(system),
  })
  const current = copyOf(session)
  refreshParty(current, partyOf(system))
  const out: RollOffer[] = []
  for (const roll of rolls) {
    const facts = { ...options.facts, roll: rollFacts(roll) }
    // Whom it was rolled for, else whoever acts: one of the party's, never a foe (whose sheet
    // may have the same value); a party without characters pays as a whole.
    const members = new Set((current.members ?? []).map((m) => m.id))
    const found = [...new Set([roll.who, actingOf(current)])].filter(
      (w): w is string => w !== undefined && members.has(w),
    )
    const payers: (string | undefined)[] = found.length ? found : members.size ? [] : [undefined]
    for (const { id, how } of ways) {
      const holds = (one: string | undefined) => {
        const s = one === undefined ? current : { ...current, acting: one }
        const seen = tripContext(s, withBlocks(system, s, facts), {}, partyOf(system))
        if (how.when !== undefined && !matches(how.when, seen)) return false
        if (how.unless !== undefined && matches(how.unless, seen)) return false
        return !engine.availability(s.travel, seen)[id]
      }
      const at = payers.findIndex(holds)
      if (at < 0) continue
      const who = payers[at]
      out.push({
        action: id,
        ...(who !== undefined && { who }),
        // A roll the player gave has no dice to pick: rolled again whole.
        chooses: how.dice === 'chosen' && !roll.byHand,
        roll,
      })
    }
  }
  return out
}

/** The trip waiting for the player's roll of a die in an action's own steps, with its line. */
function waitForStepRoll(
  session: SessionState,
  action: TravelAction,
  given: readonly Given[],
  dice: string,
  source: string,
): ReturnType<typeof stepTrip> {
  const s = copySession(session)
  const id = `step-${s.nextEntry}`
  const who = actingOf(s)
  s.yours = [
    ...(s.yours ?? []),
    {
      id,
      table: source,
      dice,
      ...(who !== undefined && { who }),
      ...(given.length && { given: [...given] }),
      action,
    },
  ]
  s.lastStep = s.nextEntry
  const line: JournalEntry = {
    id: `j${s.nextEntry++}`,
    at: new Date().toISOString(),
    time: s.travel.time,
    source: 'travel',
    code: 'ACTION_YOURS',
    data: {
      id,
      action: source.slice('actions.'.length),
      dice,
      ...(who !== undefined && { who, name: participantName(s, who) }),
    },
  }
  s.journal.push(line)
  return { ...beaten({ state: s, entries: [line] }, session.nextEntry), discovered: {}, laid: [] }
}

/** The actions of a system's fight and of every other kind of scene, kept once per system. */
const SCENE_ACTIONS = new WeakMap<TravelSystem, string[]>()
function sceneActions(system: TravelSystem): string[] {
  let found = SCENE_ACTIONS.get(system)
  if (!found) {
    found = [system.encounter, ...Object.values(system.scenes ?? {})].flatMap(
      (r) => r?.actions ?? [],
    )
    SCENE_ACTIONS.set(system, found)
  }
  return found
}

/**
 * What a foe rolls on its turn, as a full id: its template's `actions` (from its bestiary's
 * pack), else the system's `encounter.foes` (an ally's, `encounter.allies`); in another kind
 * of scene, that scene's `foes` (`allies`) first; none, and it only hears the moment.
 */
function foeTable(system: TravelSystem, s: SessionState, id: string): string | undefined {
  const copy = s.present?.find((p) => p.character.id === id)
  const rules = sceneRules(system, s.encounter)
  const foes = copy?.side === 'party' ? rules?.allies : rules?.foes
  const scenes = foes && definitionId(foes, system.sources?.rules?.pack ?? system.pack)
  // In another kind of scene (a chase), its own table first: a template's actions are fights'.
  if (s.encounter?.scene !== undefined && scenes) return scenes
  const made = copy?.character.template
  const found = made && partyOf(system).bestiary?.(made.id)
  const own = found?.template.actions
  if (found && own) return definitionId(own, found.bestiary.split('/')[0])
  return scenes
}

/**
 * Whether an encounter going on closes this action: travelling, what isn't its turn's, or a
 * free action when no more can be taken this round; with none, what a standoff closes.
 */
function encounterCloses(
  system: TravelSystem,
  session: SessionState,
  action: TravelAction,
  context: () => Record<string, unknown>,
): boolean {
  const rules = sceneRules(system, session.encounter)
  if (!rules) return false
  if (!session.encounter)
    return action.type === 'action' && standoffStops(session, rules, action.id, context)
  // No turns: whatever isn't moving on may be done whenever the fight waits for nothing.
  if (action.type === 'action' && session.encounter.turnless)
    return session.encounter.stage !== 'acting' || movingActions(system.rules).includes(action.id)
  if (action.type === 'action')
    return (
      !rules.actions.includes(action.id) ||
      session.encounter.stage !== 'acting' ||
      freeAction(session, rules, action.id, context) === 'spent'
    )
  return ['setDestination', 'travel', 'wait', 'skip', 'waitForMarch'].includes(action.type)
}

/**
 * What a step found, by hex, with the places its results made (`PLACE_MADE` lines) added to
 * their hexes' places and tags: what a host with a map writes into it.
 */
export function withPlacesMade(
  found: Record<string, DiscoveredHex>,
  entries: JournalEntry[],
): Record<string, DiscoveredHex> {
  const out = { ...found }
  for (const e of entries) {
    if (e.code !== 'PLACE_MADE' || typeof e.data?.hex !== 'string' || !e.data.hex) continue
    const { hex, ...place } = e.data as unknown as { hex: string } & MadePlace
    const was = out[hex] ?? {}
    const tags = [...new Set([...(was.tags ?? []), ...(place.tags ?? [])])]
    out[hex] = { ...was, places: [...(was.places ?? []), place], ...(tags.length && { tags }) }
  }
  return out
}

/**
 * Settles what holds by itself in the trip's world as it is now, after a change by hand (a
 * member's card, the party's sheet): conditions that read the world (`trip.mode`, `time.*`,
 * `hex.*`) set or cleared, with their journal lines. The options are `stepTrip`'s.
 */
export function settleTrip(
  options: Omit<Parameters<typeof stepTrip>[0], 'discover' | 'oracle' | 'random'>,
  session: SessionState,
): { state: SessionState; entries: JournalEntry[] } {
  return beaten(handSession(options, session).settle(session), session.nextEntry)
}

/**
 * Answers the first share waiting (**Ask who gives**): what each member gives (negative)
 * or takes instead of the system's rule (absent: the rule's share stands), with its journal
 * line, then settled as after a change by hand. The options are `settleTrip`'s.
 */
export function shareTrip(
  options: Omit<Parameters<typeof stepTrip>[0], 'discover' | 'oracle' | 'random'>,
  session: SessionState,
  moved?: Record<string, number>,
): { state: SessionState; entries: JournalEntry[] } {
  return beaten(handSession(options, session).share(session, moved), session.nextEntry)
}

/**
 * A step's outcome with its lines marked with the moment each belongs to (`markBeats`), from
 * line number `from` on; its `entries` are the state's own lines.
 */
function beaten<T extends { state: SessionState; entries: JournalEntry[] }>(
  done: T,
  from: number,
): T {
  if (!done.entries.length) return done
  const journal = done.state.journal
  markBeats(journal, from)
  const lines = new Map(journal.slice(-done.entries.length - 1).map((e) => [e.id, e]))
  return { ...done, entries: done.entries.map((e) => lines.get(e.id) ?? e) }
}

/** A session for changes by hand: no Oracle, no discovery. */
function handSession(
  options: Omit<Parameters<typeof stepTrip>[0], 'discover' | 'oracle' | 'random'>,
  session: SessionState,
) {
  const { system } = options
  return createSession({
    travel: createTravelEngine({
      world: relatedWorld(options.world, session.members),
      rules: system.rules,
      calendar: calendarOf(system),
      stats: system.bindings?.stats,
      kept: keptNumbers(session, partyOf(system)),
      listChoices: catalogueChoices(system),
    }),
    bindings: system.bindings,
    pack: system.sources?.rules?.pack ?? system.pack,
    rules: system.rules,
    listChoices: catalogueChoices(system),
    locale: options.locale,
    weather: system.weather,
    facts: options.facts,
    sheet: system.sheet,
    partySheet: system.partySheet,
    mapSheet: system.mapSheet,
    placeSheet: system.placeSheet,
    items: partyOf(system).items,
    catalogues: system.items && catalogueFacts(system),
    itemIds: partyOf(system).itemIds,
    templates: partyOf(system, options.locale),
  })
}

/**
 * Bindings whose stats made of a party sheet's value have that value's bounds and default
 * (unless they give their own): so effects on `party.stats.<id>` keep within them.
 */
function withPartyBounds(bindings: Bindings, partySheet?: Sheet): Bindings {
  if (!partySheet || !bindings.stats) return bindings
  const stats = Object.fromEntries(
    Object.entries(bindings.stats).map(([id, stat]) => {
      const value = stat.from?.party ? partySheet.values[stat.from.party] : undefined
      if (!value) return [id, stat]
      const num = (v: unknown) => (typeof v === 'number' ? v : undefined)
      const min = stat.min ?? num(value.min)
      const max = stat.max ?? num(value.max)
      const fallback = stat.default ?? num(value.default)
      return [
        id,
        {
          ...stat,
          ...(min !== undefined && { min }),
          ...(max !== undefined && { max }),
          ...(fallback !== undefined && { default: fallback }),
        },
      ]
    }),
  )
  return { ...bindings, stats }
}

/** A world that knows nothing (for questions that don't need the map). */
const NO_WORLD: TravelWorld = {
  km: () => 1,
  place: () => null,
  neighbors: () => [],
  distance: () => 0,
  connections: () => [],
}

/**
 * A copy of a trip to work on. The UI may hand its reactive state (a proxy, which
 * `structuredClone` refuses); a trip is plain data, so JSON copies it whole.
 */
const copyOf = (session: SessionState): SessionState => JSON.parse(JSON.stringify(session))

/**
 * What the party can't do now and why, for the trip's buttons: `travel` and each action
 * by id (absent: available). A declared value blocks (`lost`), an action was done today,
 * or its `when` / `unless` (which see the map, the party and today's values).
 */
export function tripAvailability(
  options: { system: TravelSystem; world?: TravelWorld; facts?: Record<string, unknown> },
  session: SessionState,
): Record<string, Unavailable | EncounterUnavailable | FollowsUnavailable> {
  const engine = createTravelEngine({
    world: relatedWorld(options.world ?? NO_WORLD, session.members),
    rules: options.system.rules,
    calendar: calendarOf(options.system),
    stats: options.system.bindings?.stats,
    kept: keptNumbers(session, partyOf(options.system)),
    // A parameter listing a catalogue's entries is offered with them, as the trip asks it.
    listChoices: catalogueChoices(options.system),
  })
  const current = copyOf(session)
  refreshParty(current, partyOf(options.system))
  const out: Record<string, Unavailable | EncounterUnavailable | FollowsUnavailable> =
    engine.availability(
      current.travel,
      tripContext(
        current,
        withBlocks(options.system, current, options.facts ?? {}),
        {},
        partyOf(options.system),
      ),
    )
  // What the rules alone say, for those that follow another (a fight doesn't close them).
  const own = { ...out }
  // What a fight closes, or opens only in one.
  encounterAvailability(
    current,
    sceneRules(options.system, current.encounter),
    Object.keys(options.system.rules.actions ?? {}),
    out,
    () => tripContext(current, options.facts ?? {}, {}, partyOf(options.system)),
  )
  // Those that follow another (`follows`): only right after it, as whoever took it, in a
  // fight or out of one.
  const followers = Object.entries(options.system.rules.actions ?? {}).filter(
    ([, a]) => a.follows !== undefined,
  )
  if (!followers.length) return out
  const by = current.followed?.who
  const as =
    by !== undefined && by !== actingOf(current)
      ? engine.availability(
          current.travel,
          tripContext(
            { ...current, acting: by },
            withBlocks(options.system, { ...current, acting: by }, options.facts ?? {}),
            {},
            partyOf(options.system),
          ),
        )
      : undefined
  for (const [id, a] of followers) {
    if (!followsNow(options.system.rules, current, id)) {
      out[id] = { follows: [a.follows!].flat() }
      continue
    }
    const why = (as ?? own)[id]
    if (why) out[id] = why
    else delete out[id]
  }
  return out
}

/** Steps that go on with the action just taken: answering what it asks, rolling its dice. */
const GOES_ON = new Set(['resolveCheck', 'resume', 'choose', 'rolled', 'drawn', 'chosen'])

/** Whether an action follows the one the player just took (its `follows`), nothing since. */
function followsNow(rules: TravelSystem['rules'], s: SessionState, id: string): boolean {
  const follows = rules.actions?.[id]?.follows
  return (
    !!s.followed &&
    follows !== undefined &&
    [follows].flat().includes(`actions.${s.followed.action}`)
  )
}

/** An action that follows another, with that one's parameters it also has and wasn't given. */
function withFollowed(
  rules: TravelSystem['rules'],
  action: Extract<TravelAction, { type: 'action' }>,
  given: Record<string, unknown> | undefined,
): Extract<TravelAction, { type: 'action' }> {
  const params = Object.keys(rules.actions?.[action.id]?.params ?? {})
  const carried = Object.entries(given ?? {}).filter(
    ([key]) => params.includes(key) && action.with?.[key] === undefined,
  )
  return carried.length
    ? { ...action, with: { ...Object.fromEntries(carried), ...action.with } }
    : action
}

/**
 * The actions open now that follow the one the player just took (`follows`), by id: offered
 * beside what it did while play goes on, until the player does something else.
 */
export function followUps(
  options: { system: TravelSystem; world?: TravelWorld; facts?: Record<string, unknown> },
  session: SessionState,
): string[] {
  if (!session.followed) return []
  const ids = Object.keys(options.system.rules.actions ?? {}).filter((id) =>
    followsNow(options.system.rules, session, id),
  )
  if (!ids.length) return []
  const open = tripAvailability(options, session)
  return ids.filter((id) => !open[id])
}

/**
 * Whether each pair of places' connections can be crossed now in a trip (their kinds'
 * `passable`, seeing their state in it), for a host to show what's shut: one answer a pair.
 */
export function connectionsOpen(
  options: { system: TravelSystem; world: TravelWorld },
  session: SessionState,
  pairs: [string, string][],
): boolean[] {
  const engine = createTravelEngine({
    world: options.world,
    rules: options.system.rules,
    calendar: calendarOf(options.system),
  })
  return pairs.map(([a, b]) => engine.connectionOpen(session.travel, a, b))
}

/**
 * What conditions and tables see now in a trip, as its checks would: the hex, the moment
 * (season, hour, daylight, the calendar), the trip, the party, today's values and the
 * host's facts. For rolls by hand during a trip.
 */
export function tripFacts(
  options: { system: TravelSystem; world?: TravelWorld; facts?: Record<string, unknown> },
  session: SessionState,
): Record<string, unknown> {
  const engine = createTravelEngine({
    world: relatedWorld(options.world ?? NO_WORLD, session.members),
    rules: options.system.rules,
    calendar: calendarOf(options.system),
    stats: options.system.bindings?.stats,
    kept: keptNumbers(session, partyOf(options.system)),
  })
  const current = copyOf(session)
  refreshParty(current, partyOf(options.system))
  const party = partyOf(options.system)
  const context = tripContext(current, options.facts ?? {}, {}, party)
  return tripContext(current, engine.context(current.travel, context), {}, party)
}

/** Every sheet of a system, by `pack/id`: its characters', its party's, its factions', its templates'. */
export function systemSheets(system: TravelSystem): Record<string, Sheet> {
  return {
    ...system.templateSheets,
    ...(system.factions && { [system.factions.sheet.id]: system.factions.sheet.def }),
    ...(system.partySheet && { [system.partySheet.id]: system.partySheet.def }),
    ...(system.mapSheet && { [system.mapSheet.id]: system.mapSheet.def }),
    ...(system.placeSheet && { [system.placeSheet.id]: system.placeSheet.def }),
    ...(system.sheet && { [system.sheet.id]: system.sheet.def }),
  }
}

/**
 * The tags a system's characters already use, sorted, to suggest wherever one is given
 * tags: those of the roster's characters made with its sheets, of its templates (with
 * those of the templates they're like), and of `others` (a trip's members, those present).
 */
export function tagsInUse(
  system: TravelSystem,
  roster: Roster,
  others: readonly CharacterState[] = [],
): string[] {
  const sheets = systemSheets(system)
  const out = new Set<string>()
  for (const { character } of roster.characters)
    if (character.sheet in sheets) for (const tag of character.tags) out.add(tag)
  for (const b of system.bestiary ?? [])
    for (const id of Object.keys(b.def.templates))
      for (const tag of resolveTemplate(b.def, id)?.tags ?? []) out.add(tag)
  for (const c of others) for (const tag of c.tags) out.add(tag)
  return [...out].sort((a, b) => a.localeCompare(b))
}

/**
 * The roster's characters that can be met in a place of this system (one of those present
 * in a trip, a token's statblock): those made with the sheet of its characters or of its
 * templates (a creature made from its bestiary, a recurring NPC), not playing there already.
 */
export function rosterCreatures(
  system: TravelSystem,
  roster: Roster,
  place: RosterPlace,
): RosterEntry[] {
  const sheets = new Set([system.sheet?.id, ...Object.keys(system.templateSheets ?? {})])
  return roster.characters.filter(
    (e) => sheets.has(e.character.sheet) && !samePlace(e.playing, place),
  )
}
