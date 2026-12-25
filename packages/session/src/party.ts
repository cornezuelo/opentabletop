import {
  applyCharacter,
  characterFacts,
  createCharacter,
  membersBlock,
  partyValue,
  settleCharacter,
  shareItems,
  waitsForRoom,
  boundsOf,
  countOf,
  fieldBounds,
  itemsFacts,
  entryFacts,
  handOver,
  lapseConditions,
  type CharacterEvent,
  type CharacterState,
  type ItemLookup,
  type LapseUnit,
  type Sheet,
  type RollStartTable,
  makeCharacter,
  type MakeOptions,
  type MadeStep,
} from '@open-tabletop/character-engine'
import {
  placeIdOf,
  changeConnection,
  changePlaceConnections,
  changeValue,
  CONNECTION_EFFECT,
  PLACE_CONNECTION_EFFECT,
  type ConnectionChange,
  momentRolls,
  resolveChange,
  tallyChange,
  type KeptBounds,
  type TravelState,
  type TravelWorld,
} from '@open-tabletop/travel-engine'
import type { Bindings } from './index'
import type { Effects, LimitReached } from './effects'
import {
  AHEAD_EFFECT,
  makePlace,
  PLACE_PATH,
  WAY_PATH,
  type MadePlace,
  type PlaceLookup,
} from './places'
import { evaluate, lookupIn } from '@open-tabletop/variables'
import { changeEncounter, ENCOUNTER_EFFECT, type Encounter } from './encounter'
import {
  changePresent,
  copyFacts,
  copySheet,
  presentFacts,
  presentHere,
  metHere,
  alliesHere,
  PRESENT_PATH,
  SIDE_EFFECT,
  changeSide,
  type Present,
  type PresentEvent,
  type PresentRules,
} from './present'

/**
 * The party as its members: the sheet they're made with (the system's `sheet`), and what
 * the system's bindings say the party takes from them (stats `from` their values). A system without a sheet plays the party as a whole, as before. Beside
 * them, the party's own sheet (`partySheet`): the party itself as one character (`party`),
 * whatever its members, whose values stats may be (`from: { party: morale }`).
 */
export interface PartyRules extends PresentRules {
  sheet?: { id: string; def: Sheet }
  partySheet?: { id: string; def: Sheet }
  /** The sheet of the map the party is on (`mapSheet`): its own values, kept per map. */
  mapSheet?: { id: string; def: Sheet }
  /** The sheet of each place (`placeSheet`): what a place remembers of its own, kept per place. */
  placeSheet?: { id: string; def: Sheet }
  bindings?: Bindings
  /** The system's item catalogues: what an effect gives when a character has none yet. */
  items?: ItemLookup
  /** Those catalogues as conditions read them (`items.gear.sword.price`), by their ids. */
  catalogues?: Record<string, Record<string, unknown>>
  /** The ids of the items in those catalogues. */
  itemIds?: string[]
  /** The system's catalogues of places: what `place.pois.<id>` makes. */
  places?: PlaceLookup
}

/** The id of the party's own character (made with the party sheet). */
export const PARTY_ID = 'party'

/**
 * Who acts (`acting.*`), by id: whoever was chosen (or whose turn it is in a fight), else the
 * first member. Nobody (undefined) only acts in a party without characters.
 */
export const actingOf = (s: {
  acting?: string
  members?: readonly CharacterState[]
}): string | undefined => s.acting ?? s.members?.[0]?.id

/** The id of a trip's map sheet when no host names the map (a trip without one, in Travel). */
export const MAP_ID = 'map'

/**
 * The sheets of the places of the map the party is on (the system's `placeSheet`), by place
 * id: only those something changed, the others as their sheet's defaults. A host with maps
 * keeps them per map and hands the trip those of the map it's on.
 */
export interface PlaceSheets {
  /** The map they're of (`MAP_ID` for a trip without one): what their rolled defaults roll with. */
  map: string
  sheets: Record<string, CharacterState>
}

/** What the session keeps of the members (a trip's state has more). */
export interface PartyTarget {
  /** The party itself, a character of the system's party sheet (none without one). */
  party?: CharacterState
  /**
   * The map the party is on, a character of the system's map sheet (`map.values.*`), its id
   * the map's: the host keeps one per map and hands the trip the one it's on. None without one.
   */
  map?: CharacterState
  /** The sheets of the places of the map the party is on (`place.values.*`). None without one. */
  placeSheets?: PlaceSheets
  members?: CharacterState[]
  /** The copies of templates the trip made, where each was made (docs/bestiary.md). */
  present?: Present[]
  /**
   * Those present that left (fallen, taken away, left behind) whose moment (`present.leave`)
   * is still to be played, the first first: read as characters (`acting`) until then.
   */
  leaving?: Present[]
  acting?: string
  /** The encounter going on, which effects start, end or order (`encounter: start`). */
  encounter?: Encounter
  /** Who holds each of the system's journey roles (`roles.<id>.*`), by role id. */
  roles?: Record<string, string>
  /** Who rolls for the stats made of one character (`from: { pick }`); absent: the best. */
  rolls?: string
  /** What the party spends or gains of its items waits for the player to say who (**Ask who gives**). */
  askShare?: boolean
  /** What was shared out by the system's rule and waits for that answer, the first first. */
  sharing?: Sharing[]
  stats: Record<string, number>
  travel: Partial<
    Pick<TravelState, 'seed' | 'day' | 'location' | 'totals' | 'reached' | 'connections'>
  >
}

/**
 * What the party spent or gained of an item among its members, shared out by the system's
 * rule (`items.share`) and waiting for the player to confirm it or say who gives (or takes)
 * it instead: **Ask who gives**.
 */
export interface Sharing {
  item: string
  /** What the members gave (negative) or took, all together. */
  delta: number
  /** How the rule shared it out: what each member gave or took, by id. */
  moved: Record<string, number>
  time?: number
}

/** The sheet a member (the party itself, a copy of a template) is made with, when it's the system's. */
export const sheetOf =
  (rules: PartyRules) =>
  (member: CharacterState): Sheet | undefined =>
    rules.sheet && member.sheet === rules.sheet.id
      ? rules.sheet.def
      : rules.partySheet && member.sheet === rules.partySheet.id
        ? rules.partySheet.def
        : rules.mapSheet && member.sheet === rules.mapSheet.id
          ? rules.mapSheet.def
          : rules.placeSheet && member.sheet === rules.placeSheet.id
            ? rules.placeSheet.def
            : rules.sheets?.[member.sheet]

/** Whether the system has stats made of one character the player chooses (`from: { pick }`). */
export const picksWho = (rules: PartyRules): boolean =>
  Object.values(rules.bindings?.stats ?? {}).some((stat) => stat.from?.pick !== undefined)

/** The stats that are a value of the party sheet: `[stat, value]` pairs. */
export const partyStats = (rules: PartyRules): [string, string][] =>
  Object.entries(rules.bindings?.stats ?? {}).flatMap(([id, stat]) =>
    stat.from?.party ? [[id, stat.from.party] as [string, string]] : [],
  )

/**
 * Makes sure the party has its own character when the system has a party sheet (in place):
 * a new one with the sheet's defaults (and the stats it backs as they are), or none.
 */
function ensureParty(s: PartyTarget, rules: PartyRules): void {
  const own = rules.partySheet
  if (!own) {
    delete s.party
    return
  }
  if (s.party?.sheet === own.id) return
  const values = Object.fromEntries(
    partyStats(rules).flatMap(([stat, value]) =>
      s.stats[stat] !== undefined ? [[value, s.stats[stat]]] : [],
    ),
  )
  s.party = createCharacter(own.def, own.id, { id: PARTY_ID, values }, rules.items)
}

/**
 * A map's own sheet as it starts: the system's map sheet's defaults, rolled ones rolled for
 * that map (its id); undefined for a system without one.
 */
export function newMapSheet(rules: PartyRules, map: string): CharacterState | undefined {
  const own = rules.mapSheet
  return own && createCharacter(own.def, own.id, { id: map }, rules.items)
}

/** The places' sheets made as they start, by sheet, map and place: the same each time. */
const freshPlaces = new Map<string, CharacterState>()

/**
 * A place's own sheet as it starts: the system's place sheet's defaults, rolled ones rolled
 * for that place of that map (the same each time it's read); undefined for a system without one.
 */
export function newPlaceSheet(
  rules: PartyRules,
  place: string,
  map: string = MAP_ID,
): CharacterState | undefined {
  const own = rules.placeSheet
  if (!own) return undefined
  const key = `${own.id}|${map}|${place}`
  let made = freshPlaces.get(key)
  if (!made) {
    // Its rolls by the map and the place (a character's are by its id), then its id the place's.
    made = {
      ...createCharacter(own.def, own.id, { id: `${map}|${place}` }, rules.items),
      id: place,
    }
    if (freshPlaces.size > 2000) freshPlaces.clear()
    freshPlaces.set(key, made)
  }
  return structuredClone(made)
}

/** A place's sheet in the trip: the one kept for it, else a new one; none without a place sheet. */
export function placeSheetOf(
  s: Pick<PartyTarget, 'placeSheets'>,
  rules: PartyRules,
  place: string,
): CharacterState | undefined {
  const own = rules.placeSheet
  if (!own) return undefined
  const kept = s.placeSheets?.sheets[place]
  return kept?.sheet === own.id ? kept : newPlaceSheet(rules, place, s.placeSheets?.map)
}

/** A place as conditions read its sheet: `place.values.delved`, `place.conditions`. */
export function placeSheetFacts(sheet: CharacterState, def?: Sheet): Record<string, unknown> {
  const { values, conditions } = characterFacts(sheet, def)
  return { values, conditions }
}

/** Keeps a place's sheet in the trip (in place), as the one of the map it's on. */
export function keepPlaceSheet(s: Pick<PartyTarget, 'placeSheets'>, sheet: CharacterState): void {
  const places = s.placeSheets ?? { map: MAP_ID, sheets: {} }
  s.placeSheets = { ...places, sheets: { ...places.sheets, [sheet.id]: sheet } }
}

/** The trip's map sheet is the system's (in place): a new one if it had none, or none. */
function ensureMap(s: PartyTarget, rules: PartyRules): void {
  if (!rules.mapSheet) delete s.map
  else if (s.map?.sheet !== rules.mapSheet.id) s.map = newMapSheet(rules, MAP_ID)
}

/**
 * A new member of the system's sheet, with its defaults and `init`, and what was chosen for
 * its sheet's `items.choose` (by choice; a choice left out gives its `default`).
 */
export function newMember(
  rules: PartyRules,
  init: Partial<CharacterState> & { id: string },
  chosen?: Record<string, string[]>,
  /** Rolls the sheet's `tables` as it's made (`startTableRoller`; absent: none is rolled). */
  roll?: RollStartTable,
): CharacterState {
  if (!rules.sheet) throw new Error('This system has no sheet for its members')
  return createCharacter(rules.sheet.def, rules.sheet.id, init, rules.items, chosen, roll)
}

/**
 * A new member made step by step (character-engine's `makeCharacter`, with the system's
 * catalogues): the character, and each step with whether it was asked and what it rolled.
 */
export function makeMemberSteps(
  rules: PartyRules,
  init: Partial<CharacterState> & { id: string },
  options: Omit<MakeOptions, 'items'> = {},
): { character: CharacterState; steps: MadeStep[] } {
  if (!rules.sheet) throw new Error('This system has no sheet for its members')
  return makeCharacter(rules.sheet.def, rules.sheet.id, init, { ...options, items: rules.items })
}

/**
 * A new party of the system's party sheet, with its defaults and `init` (`items: []` starts it
 * with nothing, instead of the sheet's `items.start`).
 */
export function newParty(
  rules: PartyRules,
  init: Partial<CharacterState> & { id: string },
): CharacterState {
  if (!rules.partySheet) throw new Error('This system has no party sheet')
  return createCharacter(rules.partySheet.def, rules.partySheet.id, init, rules.items)
}

const hasMembers = (s: PartyTarget): s is PartyTarget & { members: CharacterState[] } =>
  !!s.members?.length

/**
 * Brings the party up to date with its members (in place): the stats made of theirs.
 * Nothing changes for a party without members.
 */
export function refreshParty(s: PartyTarget, rules: PartyRules): void {
  ensureParty(s, rules)
  ensureMap(s, rules)
  syncPartySheet(s, rules)
  if (!hasMembers(s)) return
  for (const [id, stat] of Object.entries(rules.bindings?.stats ?? {}))
    if (stat.from && !stat.from.party) s.stats[id] = partyValue(s.members, stat.from, s.rolls)
}

/**
 * The party sheet's values the stats are made of, as the stats are (in place), within the
 * sheet's bounds: whatever changed a stat (effects, the engine, a hand edit) is the value.
 * A hand edit of the party's sheet writes the stat too (`editPartySheet`).
 */
function syncPartySheet(s: PartyTarget, rules: PartyRules): void {
  const sheet = rules.partySheet?.def
  if (!s.party || !sheet) return
  for (const [stat, value] of partyStats(rules)) {
    if (!sheet.values[value]) continue
    // A value made of others: the stat is what it's made of, never the other way round.
    if (sheet.values[value].from !== undefined) {
      s.stats[stat] = s.party.values[value] ?? 0
      continue
    }
    const at: number | undefined = s.stats[stat] ?? s.party.values[value]
    if (at === undefined) continue
    const to: number = changeValue(at, 0, boundsOf(sheet, s.party, value)).to
    s.stats[stat] = to
    if (s.party.values[value] !== to)
      s.party = { ...s.party, values: { ...s.party.values, [value]: to } }
  }
}

/**
 * The party's own sheet changed by hand (in place): the stats made of its values follow,
 * and the party is brought up to date.
 */
export function editPartySheet(s: PartyTarget, rules: PartyRules, next: CharacterState): void {
  s.party = next
  for (const [stat, value] of partyStats(rules))
    if (next.values[value] !== undefined) s.stats[stat] = next.values[value]
  refreshParty(s, rules)
}

/**
 * What conditions and tables read of the party's items: its own and its members' together
 * (`party.items.ration.count`, `party.items.tags`).
 */
export function partyItems(
  s: Pick<PartyTarget, 'party' | 'members'>,
  /** The system's catalogues: each of their items is there, at a count of 0 when nobody has it. */
  rules: PartyRules = {},
): Record<string, unknown> {
  const all = [...(s.party?.items ?? []), ...(s.members ?? []).flatMap((m) => m.items ?? [])]
  const held = itemsFacts(undefined, { values: {}, items: all }).items
  return { ...unheld(rules), ...held }
}

/**
 * Every item the party holds, its own and its members', by its key, once each
 * (`party.carried.keys`): what a parameter offers to choose among all of them
 * (`from: party.carried.keys`), as `acting.carried.keys` does among one character's.
 */
export function partyCarried(s: Pick<PartyTarget, 'party' | 'members'>): { keys: string[] } {
  const all = [...(s.party?.items ?? []), ...(s.members ?? []).flatMap((m) => m.items ?? [])]
  return { keys: [...new Set(all.map((i) => i.key))] }
}

/** The system's items as nobody holds them, made once for each list of ids. */
const unheldCache = new WeakMap<string[], Record<string, unknown>>()

/** Each item of the catalogues read as its entry: its tags and numbers (`nivel`), at 0. */
function unheld(rules: PartyRules): Record<string, unknown> {
  const ids = rules.itemIds
  if (!ids) return {}
  const known = unheldCache.get(ids)
  if (known) return known
  const none = Object.fromEntries(
    ids.map((id) => {
      const entry = rules.items?.(id)?.item
      const facts: Record<string, unknown> = entry ? { ...entryFacts(id, entry) } : { tags: [] }
      delete facts.fields
      return [id, { ...facts, count: 0, unknown: 0, known: 0 }]
    }),
  )
  unheldCache.set(ids, none)
  return none
}

/**
 * The party's numbers a trip's totals count (`trip.spent.party.items.ration`), by full name:
 * its own sheet's values and its items (its own and its members' together).
 */
export function partyNumbers(
  s: Pick<PartyTarget, 'party' | 'members'>,
  rules: PartyRules,
): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [id, n] of Object.entries(s.party?.values ?? {})) out[`party.values.${id}`] = n
  const ids = new Set([
    ...(rules.itemIds ?? []),
    ...[s.party, ...(s.members ?? [])].flatMap((c) => (c?.items ?? []).map((i) => i.id)),
  ])
  for (const id of ids)
    out[`party.items.${id}`] = [s.party, ...(s.members ?? [])].reduce(
      (n, c) => n + (c ? countOf(c, id) : 0),
      0,
    )
  return out
}

/**
 * The numbers the session keeps that an action's steps change, for the travel engine
 * (`kept`): the party sheet's values (those not made of others) with their bounds now, and
 * the party's items by id (read as their `count`, never under 0).
 */
export function keptNumbers(
  s: Pick<PartyTarget, 'party' | 'members' | 'map' | 'placeSheets'> & {
    travel?: Pick<TravelState, 'location'>
    /** The member acting now (`acting.*`). */
    acting?: string
  },
  rules: PartyRules,
): Record<string, KeptBounds> {
  const out: Record<string, KeptBounds> = {}
  /**
   * A value's bounds now, and those written as its own sheet's values (`max:
   * '{{self.values.fellowship-max}}'`) as the trip reads them (`party.values.…`), so a step
   * after one that changes that value stops at the new bound.
   */
  const bounded = (def: Sheet, state: CharacterState, id: string, as: string): KeptBounds => {
    const v = def.values[id]
    const written = (b: unknown) =>
      typeof b === 'string' && /\bself\./.test(b) ? b.replace(/\bself\./g, as) : undefined
    const min = written(v?.min)
    const max = written(v?.max)
    return {
      ...boundsOf(def, state, id),
      ...(min !== undefined && { minRead: min }),
      ...(max !== undefined && { maxRead: max }),
    }
  }
  const sheet = rules.partySheet?.def
  if (s.party && sheet)
    for (const [id, value] of Object.entries(sheet.values))
      if (value.from === undefined)
        out[`party.values.${id}`] = bounded(sheet, s.party, id, 'party.')
  const mapSheet = rules.mapSheet?.def
  if (s.map && mapSheet)
    for (const [id, value] of Object.entries(mapSheet.values))
      if (value.from === undefined) out[`map.values.${id}`] = bounded(mapSheet, s.map, id, 'map.')
  // The place the party is on (wherever it goes, its own: the engine reads it there).
  const placeSheet = rules.placeSheet?.def
  const place =
    placeSheet && s.travel?.location !== undefined
      ? placeSheetOf(s, rules, s.travel.location)
      : undefined
  if (place && placeSheet)
    for (const [id, value] of Object.entries(placeSheet.values))
      if (value.from === undefined)
        out[`place.values.${id}`] = bounded(placeSheet, place, id, 'place.')
  for (const path of Object.keys(partyNumbers(s, rules)))
    if (path.startsWith('party.items.')) out[path] = { min: 0, read: `${path}.count` }
  // The member acting: its values and its things' fields, so a step reads what one before it
  // changed (a clock filled, then read full), within their bounds.
  const acting = s.acting === undefined ? undefined : s.members?.find((m) => m.id === s.acting)
  const actingSheet = acting && sheetOf(rules)(acting)
  if (acting && actingSheet) {
    for (const [id, value] of Object.entries(actingSheet.values))
      if (value.from === undefined)
        out[`acting.values.${id}`] = bounded(actingSheet, acting, id, 'acting.')
    for (const item of acting.items ?? [])
      for (const field of Object.keys(actingSheet.items?.fields ?? {}))
        if (item.fields[field] !== undefined)
          out[`acting.items.${item.key}.${field}`] = fieldBounds(
            actingSheet.items,
            field,
            acting.values,
            item,
          )
  }
  // Every member's values by id too, for an action one takes for another (`by:`), whose
  // steps change them as `characters.<id>.values.…` and read them so.
  for (const member of s.members ?? []) {
    const sheet = sheetOf(rules)(member)
    for (const [id, value] of Object.entries(sheet?.values ?? {}))
      if (value.from === undefined)
        out[`characters.${member.id}.values.${id}`] = bounded(
          sheet!,
          member,
          id,
          `characters.${member.id}.`,
        )
  }
  return out
}

/**
 * Conditions given for a while counted down (in place), as a fight goes: a new round's
 * (`rounds`, everyone in it), one's own turn (`turns`, only `who`), or the fight over (`end`,
 * everyone); or a place entered (`places`), or the trip's time passing (`minutes`). The party's, its members' and (but for places,
 * which they don't travel) those present here.
 */
export function lapseStates(
  s: PartyTarget,
  rules: PartyRules,
  unit: LapseUnit,
  who?: string,
  /** How many pass at once: the minutes of the trip's time gone by. */
  by = 1,
): CharacterEvent[] {
  const events: CharacterEvent[] = []
  const lapse = (sheet: Sheet | undefined, c: CharacterState) => {
    if (!sheet || (who !== undefined && c.id !== who)) return c
    const done = lapseConditions(sheet, c, unit, by)
    events.push(...done.events)
    return done.state
  }
  if (s.party && rules.partySheet?.def) {
    const next = lapse(rules.partySheet.def, s.party)
    if (next !== s.party) {
      s.party = next
      syncPartySheet(s, rules)
    }
  }
  if (s.members?.length) s.members = s.members.map((m) => lapse(sheetOf(rules)(m), m))
  if (s.present?.length && unit !== 'places') {
    const here = new Set(presentHere(s).map((p) => p.character.id))
    s.present = s.present.map((p) =>
      here.has(p.character.id)
        ? { ...p, character: lapse(copySheet(rules)(p.character), p.character) }
        : p,
    )
  }
  return events
}

/** What the members' conditions block for the party (`party.blocked` for the travel engine). */
export function partyBlocks(
  s: PartyTarget,
  rules: PartyRules,
): Record<string, { value: string; who: string }> {
  // The party's own conditions block for it, then its members'.
  return membersBlock(sheetOf(rules), [...(s.party ? [s.party] : []), ...(s.members ?? [])])
}

/**
 * What conditions and tables read of the members: `characters.<id>.*` (each one's facts:
 * `characters.kael.values.health`, `characters.kael.conditions`…) and `acting.*` (the one
 * acting now, if any).
 */
export function memberFacts(
  s: Pick<PartyTarget, 'members' | 'acting' | 'roles' | 'present' | 'leaving'> & {
    travel?: PartyTarget['travel']
  },
  /** Their sheets, for their items' places. */
  rules: PartyRules = {},
): Record<string, unknown> {
  // Those present (copies of templates here), read beside the members; and those that just
  // left, until their moment (`present.leave`) is played, read as characters only.
  const here =
    s.present?.length || s.leaving?.length || rules.templateIds?.length
      ? presentFacts({ present: s.present, travel: s.travel ?? {} }, rules)
      : undefined
  const copies =
    here && s.leaving?.length
      ? {
          ...here,
          characters: {
            ...Object.fromEntries(s.leaving.map((p) => [p.character.id, copyFacts(p, rules)])),
            ...here.characters,
          },
        }
      : here
  if (!s.members?.length) {
    // A copy acting (a foe's turn) is `acting` too.
    const copy = s.acting !== undefined ? copies?.characters[s.acting] : undefined
    return copies
      ? {
          present: copies.present,
          ...(Object.keys(copies.characters).length && { characters: copies.characters }),
          ...(copy !== undefined && { acting: copy }),
        }
      : {}
  }
  const characters = {
    ...copies?.characters,
    ...Object.fromEntries(s.members.map((m) => [m.id, characterFacts(m, sheetOf(rules)(m))])),
  }
  const who = actingOf(s)
  const acting = who !== undefined ? characters[who] : undefined
  // Each journey role held, as its holder (`roles.guide.values.pathfinding`).
  const roles = Object.fromEntries(
    Object.entries(s.roles ?? {}).flatMap(([role, id]) =>
      characters[id] ? [[role, characters[id]]] : [],
    ),
  )
  return {
    ...(Object.keys(characters).length && { characters }),
    ...(copies && { present: copies.present }),
    ...(acting && { acting }),
    ...(Object.keys(roles).length && { roles }),
  }
}

/**
 * Who an effect's or a fact's path is about, and the rest: `party.members` (every member),
 * `party.allies` (every ally of the party here), `characters.<id>`, `acting`, `roles.<id>`
 * (whoever holds the role).
 */
export const MEMBER_PATH =
  /^(party\.members|party\.allies|party|map|place|characters\.[^.]+|acting|roles\.[^.]+)\.(values|conditions|items)\.(.+)$/

/** Whether an effect's path is about members (`party.members.…`, `characters.<id>.…`, `acting.…`). */
export const isMemberPath = (path: string): boolean =>
  !['party', 'map', 'place', undefined].includes(MEMBER_PATH.exec(path)?.[1])

/** Whether an effect's path is about the party's own sheet (`party.values.…`, `party.conditions.…`). */
export const isPartySheetPath = (path: string): boolean => MEMBER_PATH.exec(path)?.[1] === 'party'

/**
 * Applies the effects on members: `party.members.values.health: -1` (every member),
 * `characters.<id>.…` (one), `acting.…` (the one acting) or `roles.<id>.…` (whoever holds
 * the role; nobody: `nobody`), and on the party's own sheet (`party.values.…`,
 * `party.conditions.…`). The party's items (`party.items.ration`) are its own and its
 * members' together: taken from its own first, then from the members as their sheet shares
 * them out (`items.share`); given to the members so, or to its own sheet without members.
 * Within each one's sheet; what hits a bound is in `limits` (by full name) and noted as the
 * trip's `below` / `above`, and what the party's values and items moved counts in the
 * trip's totals. Other paths are left alone, and so is everything for a party without
 * members or a sheet of its own.
 */
export function applyMemberEffects(
  s: PartyTarget,
  effects: Effects,
  rules: PartyRules,
  context: Record<string, unknown> = {},
  time?: number,
  /**
   * Whether what hits a bound is noted as the trip's `below` / `above`; not for an action's
   * steps, which the travel engine noted as they happened (its day may be over by now).
   */
  noteReached = true,
): {
  limits: LimitReached[]
  events: CharacterEvent[]
  nobody: string[]
  unknown: string[]
  /** Copies of templates that came or left (`present.<template>`). */
  present: PresentEvent[]
  /** Places made on the party's place (`place.pois.<template>`), and the templates nobody has. */
  places: { at: string; place: MadePlace }[]
  unknownPlaces: string[]
  /** Ways into new maps made from the party's place (`place.ways.<kind>`), by kind. */
  ways: { at: string; kind: string }[]
  /** How many places ahead were seen without going (`place.ahead`). */
  ahead: number
  /** What changed of the step's connection (`connection.state: open`), by its id. */
  connections: ConnectionChange[]
} {
  const limits: LimitReached[] = []
  const events: CharacterEvent[] = []
  const nobody: string[] = []
  const unknown: string[] = []
  const present: PresentEvent[] = []
  const places: { at: string; place: MadePlace }[] = []
  const unknownPlaces: string[] = []
  const ways: { at: string; kind: string }[] = []
  let ahead = 0
  const connections: ConnectionChange[] = []
  // A party played as a whole, without a sheet of its own: only those present (and the map) are changed.
  const whole = !s.members?.length && !s.party
  const mapPath = (path: string) =>
    (!!s.map && MEMBER_PATH.exec(path)?.[1] === 'map') ||
    (!!rules.placeSheet && MEMBER_PATH.exec(path)?.[1] === 'place')
  /** The place an effect on `place.*` changes: the one it's about, else the party's. */
  const placeAt = placeIdOf(context) ?? s.travel.location
  /** One copy by its id (`characters.wolf-2.…`), which a party played as a whole may change. */
  const copyPath = (path: string) => {
    const who = MEMBER_PATH.exec(path)?.[1]
    return (
      who === 'party.allies' ||
      (!!who?.startsWith('characters.') &&
        !!s.present?.some((p) => `characters.${p.character.id}` === who))
    )
  }
  if (
    whole &&
    !Object.keys(effects).some(
      (p) =>
        PRESENT_PATH.test(p) ||
        PLACE_PATH.test(p) ||
        WAY_PATH.test(p) ||
        p === AHEAD_EFFECT ||
        ENCOUNTER_EFFECT.test(p) ||
        SIDE_EFFECT.test(p) ||
        CONNECTION_EFFECT.test(p) ||
        copyPath(p) ||
        mapPath(p),
    )
  )
    return {
      limits,
      events,
      nobody,
      unknown,
      present,
      places,
      unknownPlaces,
      ways,
      ahead,
      connections,
    }
  const { travel } = s
  const roller =
    travel.day !== undefined
      ? momentRolls(
          { seed: travel.seed, day: travel.day, location: travel.location ?? '' },
          placeIdOf(context),
          typeof context.moment === 'string' ? context.moment : undefined,
        )
      : undefined
  const before = partyNumbers(s, rules)
  /** The place's sheet an effect on `place.*` is changing now. */
  let placeTarget: CharacterState | undefined
  /** Applies `rest` (`values.health`, `items.torch`) to one character, keeping what it did. */
  const applyTo = (target: CharacterState, rest: string, change: number | string): void => {
    const sheet = sheetOf(rules)(target)
    if (!sheet) return
    const done = applyCharacter(
      sheet,
      target,
      { type: 'change', effects: { [rest]: change }, ...(time !== undefined && { time }) },
      { roller, context, items: rules.items },
    )
    keep(target, done.state, done.events)
  }
  /** A character's new state in the party, with what happened to it. */
  const keep = (target: CharacterState, next: CharacterState, happened: CharacterEvent[]) => {
    const own = target.id === PARTY_ID && target === s.party
    const map = target === s.map
    const place = target === placeTarget
    if (place) {
      placeTarget = next
      keepPlaceSheet(s, next)
    } else if (map) s.map = next
    else if (own) {
      s.party = next
      // The values changed (the one written, and those made of it): the stats follow them.
      const moved = new Set(happened.flatMap((e) => (e.type === 'VALUE_CHANGED' ? [e.value] : [])))
      for (const [stat, value] of partyStats(rules))
        if (moved.has(value) && next.values[value] !== undefined) s.stats[stat] = next.values[value]
    } else if (s.present?.some((p) => p.character.id === target.id))
      s.present = s.present.map((p) =>
        p.character.id === target.id ? { ...p, character: next } : p,
      )
    else s.members = (s.members ?? []).map((m) => (m.id === target.id ? next : m))
    for (const e of happened) {
      events.push(e)
      if (e.type === 'LIMIT_REACHED')
        limits.push({
          path: own
            ? `party.values.${e.value}`
            : map
              ? `map.values.${e.value}`
              : place
                ? `place.values.${e.value}`
                : `characters.${target.id}.values.${e.value}`,
          limit: e.limit,
          value: next.values[e.value],
        })
    }
  }
  /**
   * One item handed by `giver` to whoever `change` names (`acting.items.rope.to: '{{params.who}}'`):
   * a member, one of those present, `acting`, or the party's own sheet (`party`).
   */
  const handTo = (path: string, giver: CharacterState, ref: string, change: number | string) => {
    const named = String(typeof change === 'string' ? evaluate(change, lookupIn(context)) : change)
    const wanted = named === 'acting' ? actingOf(s) : named
    const receiver =
      wanted === PARTY_ID && s.party
        ? s.party
        : ((s.members ?? []).find((m) => m.id === wanted) ??
          s.present?.find((p) => p.character.id === wanted)?.character ??
          (wanted === s.party?.id ? s.party : undefined))
    const from = sheetOf(rules)(giver)
    const to = receiver && sheetOf(rules)(receiver)
    if (!receiver || !from || !to?.items || receiver.id === giver.id) {
      unknown.push(path)
      return
    }
    const gave = structuredClone(giver)
    const got = structuredClone(receiver)
    const happened: CharacterEvent[] = []
    if (
      !handOver({ items: from.items, state: gave }, ref, { items: to.items, state: got }, happened)
    )
      return
    keep(
      giver,
      gave,
      happened.filter((e) => e.character === giver.id),
    )
    keep(
      receiver,
      got,
      happened.filter((e) => e.character === receiver.id),
    )
  }
  /** Who was last given each item in these effects, for its `newest` one. */
  const receivedBy = new Map<string, string>()
  /** The party's items, its own and its members' together (`party.items.ration`). */
  const partyItem = (path: string, id: string, change: number | string): void => {
    const [item, field] = id.split('.', 2)
    const holders = [...(s.party ? [s.party] : []), ...(s.members ?? [])]
    // Who has one: by its id, or one thing by its key (`party.items[params.ware]`, chosen
    // from `party.carried.keys`: `rope-2`, the second pile).
    const holds = (c: CharacterState) =>
      countOf(c, item) > 0 || !!c.items?.some((i) => i.key === item)
    // Held unknown, or known: whoever holds some unknown already, else (given) the first
    // who carries items.
    if (field === 'unknown' || field === 'known') {
      const holding = holders.find((c) => c.items?.some((i) => i.id === item && i.unknown))
      const carrier =
        (s.members ?? []).find((m) => sheetOf(rules)(m)?.items !== undefined) ?? s.party
      const target = holding ?? (field === 'unknown' ? carrier : undefined)
      if (target) applyTo(target, `items.${id}`, change)
      return
    }
    // The newest one's field: whoever was just given one, else the last who holds one.
    if (field === 'newest') {
      const target =
        holders.find((c) => c.id === receivedBy.get(item)) ??
        holders.filter((c) => countOf(c, item) > 0).at(-1)
      if (target) applyTo(target, `items.${id}`, change)
      return
    }
    // Handed to someone: by the first who holds one, the party's own first.
    if (field === 'to' && id === `${item}.to`) {
      const first = holders.find(holds)
      if (first) handTo(path, first, item, change)
      return
    }
    // A field: the first one's, the party's own first.
    if (field !== undefined) {
      const first = holders.find(holds)
      if (first) applyTo(first, `items.${id}`, change)
      return
    }
    const have = holders.reduce((n, c) => n + countOf(c, item), 0)
    const { to, limit } = changeValue(have, resolveChange(change, context, roller), { min: 0 })
    if (limit) limits.push({ path, limit, value: to })
    let delta = to - have
    const carriers = (s.members ?? []).filter((m) => sheetOf(rules)(m)?.items !== undefined)
    // Spent: the party's own first.
    if (delta < 0 && s.party && countOf(s.party, item) > 0) {
      const taken = Math.min(countOf(s.party, item), -delta)
      applyTo(s.party, `items.${item}`, -taken)
      delta += taken
    }
    if (!delta) return
    if (!carriers.length) {
      if (s.party) applyTo(s.party, `items.${item}`, delta)
      if (s.party && delta > 0) receivedBy.set(item, s.party.id)
      return
    }
    const shared = shareItems(
      sheetOf(rules),
      s.members ?? [],
      item,
      delta,
      rules.sheet?.def.items?.share,
      { items: rules.items, ...(time !== undefined && { time }) },
    )
    s.members = shared.members
    events.push(...shared.events)
    if (delta > 0) {
      const to = Object.entries(shared.moved)
        .filter(([, n]) => n > 0)
        .at(-1)?.[0]
      if (to) receivedBy.set(item, to)
    }
    // A gain nobody had room for is left behind.
    if (delta > 0 && shared.left > 0)
      events.push({ type: 'ITEM_LEFT', character: PARTY_ID, item, count: shared.left })
    // Asking who gives: only when more than one could, and something was shared out.
    const given = Object.values(shared.moved).reduce((n, m) => n + m, 0)
    if (s.askShare && carriers.length > 1 && given)
      s.sharing = [
        ...(s.sharing ?? []),
        { item, delta: given, moved: shared.moved, ...(time !== undefined && { time }) },
      ]
  }
  // Those who come or go (`present.wolf: 3`) first, so what the same result does to those
  // present (a reaction's `present.all.conditions.hostile: false`) reaches the ones it made.
  const comes = (path: string) => {
    const m = PRESENT_PATH.exec(path)
    return !!m && !m[2]
  }
  const ordered = Object.entries(effects).sort(([a], [b]) => Number(comes(b)) - Number(comes(a)))
  for (const [path, change] of ordered) {
    // The step's connection (a door opened, a bridge burnt): its value in play changes.
    const connectionKey = CONNECTION_EFFECT.exec(path)?.[1]
    if (connectionKey !== undefined) {
      const done = changeConnection(
        s.travel,
        context.connection as Record<string, unknown> | undefined,
        connectionKey,
        typeof change === 'boolean' ? change : resolveChange(change, context, roller),
      )
      if (done) connections.push(done)
      continue
    }
    // Those of a kind leaving the party's place (a hidden path found).
    const [, placeKind, placeKey] = PLACE_CONNECTION_EFFECT.exec(path) ?? []
    if (placeKind !== undefined) {
      const around = (context.place as Record<string, unknown> | undefined)?.connections
      connections.push(
        ...changePlaceConnections(
          s.travel,
          around,
          placeKind,
          placeKey,
          typeof change === 'boolean' ? change : resolveChange(change, context, roller),
        ),
      )
      continue
    }
    // Places made on the party's place: as many as the change says (the host writes them).
    const placeId = PLACE_PATH.exec(path)?.[1]
    if (placeId !== undefined) {
      if (typeof change === 'boolean') continue
      const count = Math.max(
        0,
        Math.floor(changeValue(0, resolveChange(change, context, roller)).to),
      )
      if (!count) continue
      const read = { ...context, ...(time !== undefined && { time }) }
      const made = makePlace(placeId, rules.places, read, rules.locale ?? 'en', roller)
      if (!made) {
        unknownPlaces.push(placeId)
        continue
      }
      for (let i = 0; i < count; i++) places.push({ at: travel.location ?? '', place: made })
      continue
    }
    // Ways into new maps from the party's place: as many as the change says (the host makes them).
    const wayKind = WAY_PATH.exec(path)?.[1]
    if (wayKind !== undefined) {
      if (typeof change === 'boolean') continue
      const count = Math.max(
        0,
        Math.floor(changeValue(0, resolveChange(change, context, roller)).to),
      )
      for (let i = 0; i < count; i++) ways.push({ at: travel.location ?? '', kind: wayKind })
      continue
    }
    // What lies ahead, seen without going (the session decides it, on a discovering map).
    if (path === AHEAD_EFFECT) {
      if (typeof change !== 'boolean')
        ahead += Math.max(0, Math.floor(changeValue(0, resolveChange(change, context, roller)).to))
      continue
    }
    // The encounter: started or ended, or which side goes first (`encounter.first: foes`).
    if (ENCOUNTER_EFFECT.test(path)) {
      // Whom another turn goes to may be named by what's read (`encounter.next: '{{params.foe}}'`).
      const named = typeof change === 'string' ? evaluate(change, lookupIn(context)) : change
      changeEncounter(s, path, named)
      continue
    }
    // One of those present changes sides (`characters.<id>.side: party`), won over or turned.
    const sided = SIDE_EFFECT.exec(path)?.[1]
    if (sided !== undefined) {
      const id = sided === 'acting' ? actingOf(s) : sided.slice('characters.'.length)
      if (id !== undefined && (change === 'party' || change === 'foes'))
        present.push(...changeSide(s, id, change))
      continue
    }
    // Those present: a template's copies made or taken away, or each of them changed.
    const [, template, copyPart, copyRest] = PRESENT_PATH.exec(path) ?? []
    if (template !== undefined) {
      if (typeof change === 'boolean') continue
      if (!copyPart) {
        present.push(...changePresent(s, rules, template, change, context))
        continue
      }
      // Every one met (`present.all`, not the party's allies), or a template's copies.
      const copies = (template === 'all' ? metHere(s) : presentHere(s)).filter(
        (p) => template === 'all' || p.character.template?.id === template,
      )
      for (const p of copies) {
        const now = s.present!.find((c) => c.character.id === p.character.id)!.character
        applyTo(now, `${copyPart}.${copyRest}`, change)
      }
      continue
    }
    if (whole && !copyPath(path) && !mapPath(path)) continue
    const [, who, part, id] = MEMBER_PATH.exec(path) ?? []
    if (!who) continue
    if (who === 'party' && part === 'items') {
      if (typeof change === 'boolean') continue
      partyItem(path, id, change)
      continue
    }
    const rest = `${part}.${id}`
    const members: CharacterState[] = s.members ?? []
    /** A member by id, a copy of a template the trip made, or the party aimed at as a whole. */
    const characterById = (wanted: string): CharacterState[] => {
      const member = members.filter((m) => m.id === wanted)
      if (member.length) return member
      if (!members.length && s.party?.id === wanted) return [s.party]
      const copy = s.present?.find((p) => p.character.id === wanted)
      return copy ? [copy.character] : []
    }
    const holder = who.startsWith('roles.') ? s.roles?.[who.slice('roles.'.length)] : undefined
    if (who === 'place') {
      if (part === 'items' || placeAt === undefined) {
        unknown.push(path)
        continue
      }
      placeTarget = placeSheetOf(s, rules, placeAt)
      if (placeTarget) applyTo(placeTarget, rest, change)
      else unknown.push(path)
      placeTarget = undefined
      continue
    }
    const targets: CharacterState[] =
      who === 'party'
        ? s.party
          ? [s.party]
          : []
        : who === 'map'
          ? s.map
            ? [s.map]
            : []
          : who === 'party.members'
            ? members
            : who === 'party.allies'
              ? alliesHere(s).map((p) => p.character)
              : who === 'acting'
                ? characterById(actingOf(s) ?? '')
                : who.startsWith('roles.')
                  ? members.filter((m) => m.id === holder)
                  : characterById(who.slice('characters.'.length))
    if (!targets.length) {
      // Nobody acting, or nobody holding the role: nothing happens, and the journal says so.
      ;(who === 'acting' || who.startsWith('roles.') ? nobody : unknown).push(path)
      continue
    }
    for (const target of targets) {
      if (!sheetOf(rules)(target)) {
        unknown.push(path)
        continue
      }
      // Each one as it is now (an earlier effect may have changed it).
      const now =
        target.id === PARTY_ID && who === 'party'
          ? s.party!
          : who === 'map'
            ? s.map!
            : ((s.members ?? []).find((m) => m.id === target.id) ??
              s.present?.find((p) => p.character.id === target.id)?.character ??
              target)
      const handed = part === 'items' ? /^([^.]+)\.to$/.exec(id)?.[1] : undefined
      if (handed !== undefined && typeof change !== 'boolean') handTo(path, now, handed, change)
      else applyTo(now, rest, change)
    }
  }
  // What hit a bound today, by full name (`trip.below: party.values.food`).
  for (const { path, limit } of noteReached ? limits : []) {
    const key = limit === 'min' ? 'below' : 'above'
    const list = travel.reached?.[key] ?? []
    if (!list.includes(path)) travel.reached = { ...travel.reached, [key]: [...list, path] }
  }
  // What the party's values and items moved, in the trip's totals (`trip.spent.…`).
  const after = partyNumbers(s, rules)
  for (const path of new Set([...Object.keys(before), ...Object.keys(after)]))
    tallyChange(travel, path, before[path] ?? 0, after[path] ?? 0)
  return {
    limits,
    events,
    nobody,
    unknown,
    present,
    places,
    unknownPlaces,
    ways,
    ahead,
    connections,
  }
}

/**
 * The party's sheet and its members with what holds by itself settled in the `world` (the
 * trip's facts now): conditions that read it (`when: { trip.mode: boat }`) set or cleared,
 * as of `time`. In place; the stats made of the party's values follow. What changed, in order.
 */
export function settleStates(
  s: PartyTarget,
  rules: PartyRules,
  world: Record<string, unknown>,
  time?: number,
): CharacterEvent[] {
  const events: CharacterEvent[] = []
  const options = { world, ...(time !== undefined && { time }) }
  if (s.party && rules.partySheet?.def) {
    const done = settleCharacter(rules.partySheet.def, s.party, options)
    if (done.events.length) {
      s.party = done.state
      events.push(...done.events)
      syncPartySheet(s, rules)
    }
  }
  if (s.map && rules.mapSheet?.def) {
    const done = settleCharacter(rules.mapSheet.def, s.map, options)
    if (done.events.length) {
      s.map = done.state
      events.push(...done.events)
    }
  }
  // The place the party is on: kept once something holds or stops holding there.
  const place =
    rules.placeSheet?.def && s.travel.location !== undefined
      ? placeSheetOf(s, rules, s.travel.location)
      : undefined
  if (place && rules.placeSheet?.def) {
    const done = settleCharacter(rules.placeSheet.def, place, options)
    if (done.events.length) {
      keepPlaceSheet(s, done.state)
      events.push(...done.events)
    }
  }
  if (s.members?.length)
    s.members = s.members.map((m) => {
      const sheet = sheetOf(rules)(m)
      if (!sheet) return m
      const done = settleCharacter(sheet, m, options)
      events.push(...done.events)
      return done.events.length ? done.state : m
    })
  return events
}

/**
 * A character as an OTD `character` entity: its values as `stats`, its tags, and what only
 * the character engine reads (its sheet, conditions, relations) in `ext.character`.
 * `kind` says what it is in play (`pc` for the party's members).
 */
export function characterToOtd(
  member: CharacterState,
  kind = 'pc',
): {
  id: string
  type: 'character'
  name?: string
  kind: string
  tags?: string[]
  stats: Record<string, number>
  ext: { character: Record<string, unknown> }
} {
  return {
    id: member.id,
    type: 'character',
    ...(member.name !== undefined && { name: member.name }),
    kind,
    ...(member.tags.length && { tags: [...member.tags] }),
    stats: { ...member.values },
    ext: {
      character: {
        sheet: member.sheet,
        ...(Object.keys(member.conditions).length && { conditions: member.conditions }),
        ...(member.relations.length && { relations: member.relations }),
        ...(member.items?.length && { items: member.items }),
        ...(member.texts && { texts: member.texts }),
        ...(member.places && { places: member.places }),
        ...(member.template && { template: member.template }),
        ...(member.token && { token: member.token }),
        ...(member.picture && { picture: member.picture }),
        ...(member.rolled && { rolled: member.rolled }),
      },
    },
  }
}

/** An OTD character back as a character (undefined when it isn't one this engine made). */
export function characterFromOtd(raw: {
  id: string
  name?: string
  tags?: string[]
  stats?: Record<string, unknown>
  ext?: Record<string, unknown>
}): CharacterState | undefined {
  const own = raw.ext?.character as Record<string, unknown> | undefined
  if (!own || typeof own.sheet !== 'string') return undefined
  const values = Object.fromEntries(
    Object.entries(raw.stats ?? {}).flatMap(([k, v]) => {
      const n = typeof v === 'number' ? v : Number(v)
      return Number.isFinite(n) ? [[k, n]] : []
    }),
  )
  const record = (v: unknown) =>
    typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, never>) : {}
  return {
    id: raw.id,
    sheet: own.sheet,
    ...(raw.name !== undefined && { name: raw.name }),
    values,
    conditions: record(own.conditions),
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === 'string') : [],
    relations: Array.isArray(own.relations) ? (own.relations as CharacterState['relations']) : [],
    ...(Array.isArray(own.items) && { items: own.items as CharacterState['items'] }),
    ...(typeof own.texts === 'object' &&
      own.texts !== null &&
      !Array.isArray(own.texts) && {
        texts: Object.fromEntries(
          Object.entries(own.texts).filter((e): e is [string, string] => typeof e[1] === 'string'),
        ),
      }),
    ...(typeof own.places === 'object' &&
      own.places !== null &&
      !Array.isArray(own.places) && { places: own.places as CharacterState['places'] }),
    ...(isTemplateRef(own.template) && { template: own.template }),
    ...(typeof (own.token as { icon?: unknown } | undefined)?.icon === 'string' && {
      token: { icon: (own.token as { icon: string }).icon },
    }),
    ...(typeof own.picture === 'string' && { picture: own.picture }),
    ...(typeof own.rolled === 'object' &&
      own.rolled !== null &&
      !Array.isArray(own.rolled) && {
        rolled: Object.fromEntries(
          Object.entries(own.rolled).filter((e): e is [string, number] => typeof e[1] === 'number'),
        ),
      }),
  }
}

/** A copy's template as kept (`{ id, from }`). */
const isTemplateRef = (v: unknown): v is NonNullable<CharacterState['template']> =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as { id?: unknown }).id === 'string' &&
  typeof (v as { from?: unknown }).from === 'string'

/**
 * The map as the trip sees it, with the members' relations to each hex: a relation to
 * `hex:<id>`, to the hex's region (`region:<name>`) or to a place in it (`poi:<id>`, when
 * the map lists its places as `pois`) is read there as `place.related` (who) and
 * `place.relations.<kind>` (who, by kind of relation).
 */
export function relatedWorld(
  world: TravelWorld,
  members: CharacterState[] | undefined,
): TravelWorld {
  const relations = (members ?? []).flatMap((m) => m.relations.map((r) => ({ who: m.id, ...r })))
  if (!relations.length) return world
  return {
    ...world,
    place(hex) {
      const cell = world.place(hex)
      if (!cell) return cell
      const pois = Array.isArray(cell.pois) ? (cell.pois as unknown[]) : []
      const here = relations.filter(
        (r) =>
          r.to === `hex:${hex}` ||
          [cell.region].flat().some((name) => r.to === `region:${name}`) ||
          (r.to.startsWith('poi:') && pois.includes(r.to.slice(4))),
      )
      if (!here.length) return cell
      const byKind: Record<string, string[]> = {}
      for (const r of here) if (!(byKind[r.kind] ??= []).includes(r.who)) byKind[r.kind].push(r.who)
      return { ...cell, related: [...new Set(here.map((r) => r.who))], relations: byKind }
    },
  }
}

/**
 * Who has items waiting for room (`full: ask`: given with none left): the party's own first,
 * then the members, by id. The trip waits until room is made for them on their cards.
 */
export function waitingForRoom(s: Pick<PartyTarget, 'party' | 'members'>): string[] {
  return [...(s.party ? [s.party] : []), ...(s.members ?? [])].filter(waitsForRoom).map((c) => c.id)
}

/**
 * What each member could give of the first share waiting (`sharing`), or take: what they
 * carry now plus what the rule took from them. Undefined when nothing waits.
 */
export function sharingRoom(
  s: Pick<PartyTarget, 'members' | 'sharing'>,
  rules: PartyRules,
): Record<string, number> | undefined {
  const first = s.sharing?.[0]
  if (!first) return undefined
  return Object.fromEntries(
    (s.members ?? [])
      .filter((m) => sheetOf(rules)(m)?.items !== undefined)
      .map((m) => [m.id, countOf(m, first.item) - (first.moved[m.id] ?? 0)]),
  )
}

/**
 * Answers the first share waiting (in place): `moved` is what each member gives (negative)
 * or takes instead of what the rule said (absent: the rule's stands). It must add up to
 * the same, each one giving no more than they could. Undefined when it can't be done.
 */
export function answerSharing(
  s: PartyTarget,
  rules: PartyRules,
  moved?: Record<string, number>,
  time?: number,
): { sharing: Sharing; moved: Record<string, number>; events: CharacterEvent[] } | undefined {
  const first = s.sharing?.[0]
  if (!first) return undefined
  const chosen = moved ?? first.moved
  const room = sharingRoom(s, rules) ?? {}
  const total = Object.values(chosen).reduce((n, m) => n + m, 0)
  const fits = Object.entries(chosen).every(
    ([id, n]) =>
      id in room && Number.isInteger(n) && (first.delta < 0 ? n <= 0 && -n <= room[id] : n >= 0),
  )
  if (total !== first.delta || !fits) return undefined
  const events: CharacterEvent[] = []
  s.members = (s.members ?? []).map((m) => {
    const change = (chosen[m.id] ?? 0) - (first.moved[m.id] ?? 0)
    const sheet = sheetOf(rules)(m)
    if (!change || !sheet) return m
    const done = applyCharacter(
      sheet,
      m,
      {
        type: 'change',
        effects: { [`items.${first.item}`]: change },
        ...(time !== undefined && { time }),
      },
      { items: rules.items },
    )
    events.push(...done.events)
    return done.state
  })
  s.sharing = s.sharing!.slice(1)
  if (!s.sharing.length) delete s.sharing
  const kept = Object.fromEntries(Object.entries(chosen).filter(([, n]) => n))
  return { sharing: first, moved: kept, events }
}
