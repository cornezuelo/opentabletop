import { mathRandom, seeded, type RandomSource } from '@open-tabletop/random'
import type { GivenDice } from '@open-tabletop/dice'
import { nextWeather, type WeatherModel } from '@open-tabletop/weather-engine'
import { matches, resolvePath, type Condition } from '@open-tabletop/conditions'
import {
  emptyState,
  mergeEffects,
  OracleError,
  type OracleEngine,
  type OracleState,
  type ResolveOutcome,
  type WantedRoll,
  type WantedDraw,
  type WantedChoice,
  type DrawnCard,
} from '@open-tabletop/oracle-engine'
import {
  characterFacts,
  validatePartyFrom,
  type CharacterEvent,
  type CharacterState,
  type PartyFrom,
  type Sheet,
} from '@open-tabletop/character-engine'
import {
  applyEffects,
  effectsOf,
  namedEffects,
  type AppliedEffect,
  type Effects,
  type LimitReached,
} from './effects'
import { rolledNodes } from './journal'
import {
  alliedFightersHere,
  alliesFacts,
  extremes,
  followParty,
  presentByPlace,
  settlePresent,
  type Follower,
  type Present,
  type PresentEvent,
} from './present'
import { copySession } from './copy'
import { encounterFacts, participantName, type Encounter } from './encounter'
import { definitionId } from './refs'
import { aimed, isTargetForm, targetsOf } from './target'
import { handOf, handRoller, Wanted, type Given, type Hand } from './hand'
import type { StepRolls } from './again'
import {
  pullFromRoster,
  rosterEntry,
  samePlace,
  settlePlace,
  setMembers,
  keepPartyInRoster,
  partyInCampaign,
  takeFromRoster,
  renameMember,
  characterId,
  type Roster,
  type RosterPlace,
} from './roster'
import {
  actingOf,
  applyMemberEffects,
  isMemberPath,
  lapseStates,
  memberFacts,
  sheetOf,
  PARTY_ID,
  partyBlocks,
  picksWho,
  partyItems,
  partyCarried,
  refreshParty,
  editPartySheet,
  settleStates,
  answerSharing,
  placeSheetFacts,
  placeSheetOf,
  type PlaceSheets,
  waitingForRoom,
  type PartyRules,
  type Sharing,
} from './party'
import {
  parseDiscover,
  type DiscoverBindings,
  type Discovery,
  type DiscoveryState,
} from './discovery'
import {
  declaredValues,
  placeIdOf,
  CONNECTION_EFFECT,
  momentRolls,
  qualify,
  reactionsOf,
  momentsOf,
  PRESENT_LEAVE,
  resolveChange,
  movingActions,
  upgradeTravelState,
  type CheckOutcome,
  type DayValue,
  type PendingCheck,
  type Reaction,
  type TravelAction,
  type SeeEffects,
  type TravelEngine,
  type TravelEvent,
  type TravelRules,
  type TravelState,
} from '@open-tabletop/travel-engine'

/** Text in one or several languages: "Presence" or { en: Presence, es: Presencia }. */
export type LocalizedText = string | Record<string, string>

/** A party stat the system's tables use (e.g. Kal-Arath's PRE in reaction rolls). */
export interface StatDefinition {
  name?: LocalizedText
  description?: LocalizedText
  default?: number
  /** Effects never take it below / above these. */
  min?: number
  max?: number
  /**
   * Made of the members' values while the party has members (`{ max: survival }`, `{ count:
   * true }`); kept like any other stat while it has none.
   */
  from?: PartyFrom
}

/**
 * `kind: bindings` in a pack: which Oracle definition resolves each travel check, and
 * which party stats the tables read from the context.
 */
export interface Bindings {
  /**
   * Per check event: the table or generator that resolves it (`resolve`), or a weather
   * model that does (`weather`: today's weather follows yesterday's), with extra context.
   */
  on: Record<string, { resolve?: string; weather?: string; context?: Record<string, unknown> }>
  stats?: Record<string, StatDefinition>
  /**
   * Journey roles (lead the way, keep watch…): jobs the player gives the characters, read
   * as `roles.<id>.*` (the holder's values and conditions), each with a name for players.
   */
  roles?: Record<string, { name?: LocalizedText; description?: LocalizedText }>
  /** Tables that decide empty hexes as the party travels (the host may turn it off). */
  discover?: DiscoverBindings
}

/** Picks the requested language, then the fallback, then any available text. */
export function localize(
  text: LocalizedText | undefined,
  locale: string,
  fallback?: string,
): string | undefined {
  if (text === undefined || typeof text === 'string') return text
  return text[locale] ?? (fallback ? text[fallback] : undefined) ?? Object.values(text)[0]
}

export function parseBindings(
  raw: unknown,
  pack?: string,
): { bindings?: Bindings; errors: string[] } {
  const on = (raw as { on?: unknown })?.on
  if (typeof on !== 'object' || on === null) return { errors: ['bindings: missing "on"'] }
  const out: Bindings = { on: {} }
  const errors: string[] = []
  for (const [event, value] of Object.entries(on)) {
    const target = (value as { resolve?: unknown })?.resolve
    const weather = (value as { weather?: unknown })?.weather
    const ok = (v: unknown): v is string => typeof v === 'string' && !!v
    if (ok(target) === ok(weather)) {
      errors.push(
        `bindings.on.${event}: needs "resolve" (a table: table.<id>) or "weather" (a model: weather.<id>)`,
      )
      continue
    }
    // References are resolved in the pack that declares the bindings.
    const context = (value as { context?: unknown }).context
    out.on[event] = {
      ...(ok(target)
        ? { resolve: definitionId(target, pack) }
        : { weather: definitionId(weather as string, pack) }),
      ...(typeof context === 'object' &&
        context !== null && { context: context as Record<string, unknown> }),
    }
  }
  const discover = parseDiscover((raw as { discover?: unknown })?.discover, pack, errors)
  if (discover) out.discover = discover
  const stats = (raw as { stats?: unknown })?.stats
  if (typeof stats === 'object' && stats !== null) {
    out.stats = {}
    for (const [key, value] of Object.entries(stats)) {
      const v = (typeof value === 'object' && value !== null ? value : {}) as Record<
        string,
        unknown
      >
      const text = (t: unknown) =>
        typeof t === 'string' || (typeof t === 'object' && t !== null)
          ? (t as LocalizedText)
          : undefined
      out.stats[key] = {
        name: text(v.name),
        description: text(v.description),
        // A stat made of a party sheet's value starts as that value does (unless it says).
        ...((typeof v.default === 'number' ||
          !(typeof v.from === 'object' && v.from !== null && 'party' in v.from)) && {
          default: typeof v.default === 'number' ? v.default : 0,
        }),
        ...(typeof v.min === 'number' && { min: v.min }),
        ...(typeof v.max === 'number' && { max: v.max }),
      }
      if (v.from !== undefined) {
        const problems = validatePartyFrom(v.from, `bindings.stats.${key}.from`)
        if (problems.length) errors.push(...problems)
        else out.stats[key].from = v.from as PartyFrom
      }
    }
  }
  const roles = (raw as { roles?: unknown })?.roles
  if (roles !== undefined) {
    if (typeof roles !== 'object' || roles === null || Array.isArray(roles))
      errors.push('bindings.roles: expected roles by id')
    else
      for (const [key, value] of Object.entries(roles)) {
        const v = (typeof value === 'object' && value !== null ? value : {}) as Record<
          string,
          unknown
        >
        for (const k of Object.keys(v))
          if (k !== 'name' && k !== 'description')
            errors.push(`bindings.roles.${key}: unknown key "${k}"`)
        const text = (t: unknown) =>
          typeof t === 'string' || (typeof t === 'object' && t !== null)
            ? (t as LocalizedText)
            : undefined
        ;(out.roles ??= {})[key] = {
          ...(text(v.name) && { name: text(v.name) }),
          ...(text(v.description) && { description: text(v.description) }),
        }
      }
  }
  return errors.length ? { errors } : { bindings: out, errors: [] }
}

export interface JournalEntry {
  id: string
  /** Game time (minutes). */
  time: number
  /** Real-world ISO timestamp. */
  at: string
  source: 'travel' | 'oracle' | 'user'
  /** Language-neutral code; the UI translates it (DAY_STARTED, PLACE_ENTERED, ORACLE_RESULT…). */
  code: string
  /** Free text (e.g. a rendered table result, already in the pack's language). */
  text?: string
  data?: Record<string, unknown>
  /**
   * The moment of play (beat) it belongs to: the number of that moment's first line, for the
   * lines a step wrote (`markBeats`); absent, a moment of its own (a note, older journals).
   */
  beat?: number
}

/**
 * Who rolls the trip's dice besides the computer (`SessionState.rollWay`): `mine`, the party's
 * own rolls that matter (its turns in a fight, a check that stops the trip, a table that can
 * give an important result); `foes`, those and the foes' turns too; `all`, every roll.
 */
export type RollWay = 'mine' | 'foes' | 'all'

/**
 * A check waiting for the player's roll: each roll its result makes (the table's, then those
 * inside what it fell on: a blow's damage) is asked in turn, the check rolled again with the
 * totals given so far until none is missing.
 */
export interface YourRoll {
  /** The pending check's id. */
  id: string
  /** The check's table (full id). */
  table: string
  /** The roll asked now, the values it reads filled in (`1d20`, `2d6 + 2`). */
  dice: string
  /** Its dice of a pack's own, by the names `dice` writes them with: their faces. */
  faces?: WantedRoll['faces']
  /** The roll mode it's rolled with (full id): the player rolls with it too. */
  mode?: string
  /** How that mode rolls, for rolling it on screen (`rollWith`). */
  how?: WantedRoll['how']
  /** The number it's rolled against (a table's `against:`), shown as it's rolled. */
  against?: WantedRoll['against']
  /** What the roll asked now is for (a generator's field's `label`): _Your attack_. */
  label?: string
  /** The definition the roll asked now belongs to, when it isn't the check's table (full id). */
  of?: string
  /** Who rolls it: whoever's turn it is in a fight (a member's or a foe's id). */
  who?: string
  /** Whom the roll asked now is for: one a result aims at (`target`), its effect rolled for each. */
  target?: string
  /** What the result says, once it's known (the rolls left are inside it). */
  said?: string
  /**
   * The totals (and cards) given so far, in order; `null`, one the computer rolled (**Roll it
   * for me**).
   */
  given?: Given[]
  /**
   * A draw from a deck waiting for the player (`dice` is then ''): the deck, the cards it may
   * give (each once, how many, its text and face) and whether they come either way up.
   */
  draw?: WantedDraw
  /**
   * A choice waiting for the player (`dice` is then ''): the table chosen from, who chooses,
   * the rows offered (each its text and score) and the computer's (**Choose for me**).
   */
  choice?: WantedChoice
  /** The randomness of the check's rolling, so rolling it again gives what was seen. */
  seed?: string
  /** The journal's number when it was first asked: whom a result aims at is chosen by it. */
  key?: number
  /**
   * A roll in an action's own steps (`effects: { …: '-{{1d3}}' }`, with **I roll everything**),
   * not a check's: the action, played again from where it began with the totals given.
   */
  action?: TravelAction
}

export interface SessionState {
  travel: TravelState
  oracle: OracleState
  /** Party stats available to tables (e.g. pre for Kal-Arath reactions). */
  stats: Record<string, number>
  /** Values from today's results that later checks use (weather modifiers…). */
  dayVars: Record<string, unknown>
  /** The day before's values, read by tables as `yesterday.*` (absent: none). */
  yesterday?: Record<string, unknown>
  journal: JournalEntry[]
  nextEntry: number
  /** The number of the last step's first journal entry: what it did is from `j<lastStep>` on. */
  lastStep?: number
  /**
   * What was foreseen of places seen ahead (`place.ahead`): by cell, what each check on
   * entering it came to, for when the party does.
   */
  foreseen?: Record<string, Record<string, Foreseen>>
  /** Discovery: hexes revealed whose contents are still to be rolled. */
  discovery?: DiscoveryState
  /** The party itself, a character of the system's party sheet (none without one). */
  party?: CharacterState
  /**
   * The map the party is on, a character of the system's map sheet (`mapSheet`), read and
   * changed as `map.values.*`: its id the map's. A host with maps keeps one per map and hands
   * the trip the one it's on (`withMapSheet`); without a host, the trip's own.
   */
  map?: CharacterState
  /**
   * The sheets of the places of the map the party is on (the system's `placeSheet`), read and
   * changed as `place.values.*` and `place.conditions`: only those something changed. A host
   * with maps keeps them per map and hands the trip those of the map it's on
   * (`withMapSheet`); without a host, the trip's own.
   */
  placeSheets?: PlaceSheets
  /**
   * The roster party the party is (its id there), while the roster says it plays here: its
   * sheet and members are kept in step with the roster's (docs/characters-app.md §8). Absent:
   * the trip's own.
   */
  partyRef?: string
  /** The party's characters, in order (none: the party is played as a whole). */
  members?: CharacterState[]
  /**
   * Those present: the copies of templates the trip made, each where it was made; those at
   * the party's place are what tables see (`present.*`, docs/bestiary.md). Absent: none.
   */
  present?: Present[]
  /**
   * Those present that left (fallen, taken away, left behind) whose moment (`present.leave`)
   * is still to be played, the first first: read as characters until then. Only kept when
   * the rules hear that moment.
   */
  leaving?: Present[]
  /**
   * Actions of a moment the system takes for each member (`for: party.members`), still to
   * be played, the first first: each with its member acting (none for a party played as a
   * whole).
   */
  dueForEach?: { action: string; at: string; who?: string }[]
  /** The member acting now (`acting.*`), chosen by the player, or whoever's turn it is in a fight. */
  acting?: string
  /**
   * The action the player took last, while nothing else has gone on since (answering what it
   * asks and rolling its dice go on with it): the actions that follow it (`follows`) are open,
   * taken as whoever took it (`who`) and with its parameters (`with`).
   */
  followed?: { action: string; who?: string; with?: Record<string, unknown> }
  /**
   * A reaction played for a member (or one of those present leaving) that waits for the
   * player (an `ask:`, a `pause:`): who was acting before, given back once it's done. Until
   * then that member keeps acting, so what's chosen goes to them.
   */
  reactingFor?: { acting?: string; leaving?: string }
  /** The encounter going on, a fight in turns (docs/conflicts.md); absent: none. */
  encounter?: Encounter
  /** Who holds each of the system's journey roles (`roles.<id>.*`), chosen by the player. */
  roles?: Record<string, string>
  /** Who rolls for the stats made of one character (`from: { pick }`); absent: the best. */
  rolls?: string
  /** Each check rolled on a table waits for the player to choose who rolls (**Ask at every roll**). */
  askRolls?: boolean
  /** The checks waiting for that choice: rolled when the player goes on. */
  asking?: string[]
  /** What the party spends or gains of its items waits for the player to say who (**Ask who gives**). */
  askShare?: boolean
  /** What was shared out by the system's rule and waits for that answer: no step until then. */
  sharing?: Sharing[]
  /**
   * The player's choice to play everything by itself (Options' **How much stops** at **Only what needs you**): a pause (a check's, a
   * result's, a step's) is written in the journal and the trip goes on. Questions still ask.
   */
  skipPauses?: boolean
  /**
   * Who rolls the trip's dice (**Rolls**, in Options): absent, the computer rolls everything;
   * `mine`, the player rolls their own rolls (the party's turns in a fight, a check that stops
   * the trip, a table that can give an important result); `foes`, the foes' turns too; `all`,
   * every table a step rolls with dice.
   */
  rollWay?: RollWay
  /**
   * The computer makes the player's choices too (**Always choose for me**): a table chosen
   * (`choose:`) never stops the trip. Absent, each choice of the party's waits for them.
   */
  choosesForMe?: true
  /** The checks waiting for the player's roll (`rollWay`): rolled when the total is given. */
  yours?: YourRoll[]
  /**
   * The player's choice to play the foes' turns in a fight one after another at once
   * (**Foes' turns at once**); absent, each foe's turn waits for **Next** before another's.
   */
  foesAtOnce?: boolean
  /**
   * The total the player just rolled for their roll waiting (`{ type: 'rolled' }`), taken by
   * the step that rolls its check again; never kept between steps.
   */
  handTotal?: number | GivenDice
  /** The card the player just drew for their draw waiting (`{ type: 'drawn' }`), as `handTotal`. */
  handCard?: DrawnCard
  /** The row the player just chose for their choice waiting (`{ type: 'chosen' }`), as `handTotal`. */
  handChoice?: string
  /** On a weather model's hex flower, the cell today's weather is on (`q,r`). */
  weatherAt?: string
  /**
   * The reactions (moments written as conditions) that held when last looked at, by key
   * (`key|<member>` for one checked for each member): one comes when it holds and isn't
   * here. Absent in trips saved before reactions: they take what holds when next played.
   */
  reactions?: string[]
  /**
   * The values watched by reactions that come as one is lost or gained (`lost:` / `gained:`),
   * as last seen, by the same keys: one comes when its value is lower (or higher) than here.
   */
  watched?: Record<string, number>
}

/** What a reaction that comes as a value changes watches: the value, and whether lost or gained. */
const changeOf = (r: Reaction): { value: string; lost: boolean } | undefined =>
  r.lost !== undefined
    ? { value: r.lost, lost: true }
    : r.gained !== undefined
      ? { value: r.gained, lost: false }
      : undefined

export function initialSessionState(
  travel: TravelState,
  stats: Record<string, number> = {},
): SessionState {
  return {
    travel,
    oracle: emptyState(),
    stats,
    dayVars: {},
    journal: [],
    nextEntry: 1,
    reactions: [],
  }
}

/**
 * The party as tables read it: `party.stats.survival`, `party.values.food`, its items with
 * its members' (`party.items.ration.count`, every one by its key in `party.carried.keys`)…,
 * and its members' ids (`party.members`) when it has them.
 */
export function partyValues(s: SessionState, rules: PartyRules = {}): Record<string, unknown> {
  // Its own sheet's: `party.values.morale`, `party.conditions`, `party.tags`, and what's
  // left of a condition given for a while (`party.left.hidden`).
  const own = s.party && characterFacts(s.party, rules.partySheet?.def)
  return {
    ...(own && {
      values: own.values,
      conditions: own.conditions,
      tags: own.tags,
      ...(own.left !== undefined && { left: own.left }),
    }),
    items: partyItems(s, rules),
    carried: partyCarried(s),
    stats: { ...s.stats },
    mode: s.travel.mode,
    ...(s.members?.length && { members: s.members.map((m) => m.id) }),
    // The most and least of each value among its members (`party.lowest.values.stealth`).
    ...(s.members?.length && extremes(s.members.map((m) => characterFacts(m, sheetOf(rules)(m))))),
  }
}

/** The map the party is on as tables read it: `map.values.lair`, `map.conditions`, `map.tags`. */
function mapFacts(map: CharacterState, sheet?: Sheet): Record<string, unknown> {
  const { values, conditions, tags } = characterFacts(map, sheet)
  return { values, conditions, tags }
}

/**
 * The places' sheets in a trip's context: the place it's about (the facts' place, else the
 * party's) with its own (`place.values.delved`), and every place's for the travel engine
 * (`placeSheets`, by id: those kept, and where the party is and is going as they start), which
 * reads them with each place it reaches.
 */
function placeContext(
  s: SessionState,
  facts: Record<string, unknown>,
  party: PartyRules,
): Record<string, unknown> {
  const here = placeIdOf(facts) ?? s.travel.location
  const ids = new Set([
    ...Object.keys(s.placeSheets?.sheets ?? {}),
    s.travel.location,
    ...(s.travel.route ?? []),
  ])
  const placeSheets: Record<string, Record<string, unknown>> = {}
  for (const id of ids) {
    const sheet = placeSheetOf(s, party, id)
    if (sheet) placeSheets[id] = placeSheetFacts(sheet, party.placeSheet?.def)
  }
  const place = isRecord(facts.place)
    ? facts.place
    : typeof facts.place === 'string'
      ? { id: facts.place }
      : {}
  return {
    placeSheets,
    ...(placeSheets[here] && { place: { ...place, ...placeSheets[here] } }),
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** The hex and moment a context is about (for its rolls). */
const hexOf = (seen: Record<string, unknown>) => placeIdOf(seen)
/** Where a check came up (`hex`: the hex it's about), for its journal lines. */
const whereOf = (check: { context: Record<string, unknown> }): { place?: string } => {
  const place = placeIdOf(check.context)
  return place ? { place } : {}
}
const momentOf = (seen: Record<string, unknown>) =>
  typeof seen.moment === 'string' ? seen.moment : undefined

/** What a check rolled ahead of time came to. */
export type Foreseen = Pick<ResolveOutcome, 'resolution' | 'record'>

/** Writes `value` at a path of nested objects (in place), making those missing. */
function writeAt(target: Record<string, unknown>, path: string[], value: unknown): void {
  const [head, ...rest] = path
  if (!rest.length) {
    target[head] = value
    return
  }
  const inner = isRecord(target[head]) ? target[head] : {}
  target[head] = inner
  writeAt(inner, rest, value)
}

/**
 * What a table rolled during a trip sees, later sources winning: the party stats by
 * name (`{{survival}}`) and today's values, then the facts of the map and the trip
 * (`terrain`, `weather`… so a stat can't hide them), then `party` and `yesterday` (the
 * day before's values and whether the party ended it lost), then `extra` (a binding's
 * context). `party.stats.x` always reaches a stat, whatever its name.
 */
export function tripContext(
  s: SessionState,
  facts: Record<string, unknown>,
  extra: Record<string, unknown> = {},
  /** The system's sheets, so members' items are read with their places. */
  party: PartyRules = {},
): Record<string, unknown> {
  // The day before's values: the session's, then the ones the system declares (lost…).
  const yesterday = { ...s.yesterday, ...upgradeTravelState(s.travel).yesterday }
  // Today's values: the session's (weather, modifiers…), then the ones the system declares.
  const today = { ...s.dayVars, ...upgradeTravelState(s.travel).today }
  // What the host says of the party (what its members block) goes with the party.
  const host = isRecord(facts.party) ? facts.party : {}
  return qualify({
    ...s.stats,
    ...s.dayVars,
    ...facts,
    ...memberFacts(s, party),
    party: {
      ...host,
      ...partyValues(s, party),
      allies: alliesFacts(s, party),
      fighters: {
        ids: [
          ...(s.members ?? []).map((m) => m.id),
          ...alliedFightersHere(s).map((p) => p.character.id),
        ],
      },
    },
    ...(party.catalogues && { items: party.catalogues }),
    ...(s.map && { map: mapFacts(s.map, party.mapSheet?.def) }),
    ...(party.placeSheet && placeContext(s, facts, party)),
    // Who is at the other places, for a step that enters one (none is in a fight).
    ...(s.present?.length && !s.encounter && { presents: presentByPlace(s, party) }),
    ...(encounterFacts(s) && { encounter: encounterFacts(s) }),
    today,
    yesterday,
    ...extra,
  })
}

/**
 * What a result would change in a trip, as `[path, change]` pairs: its effects
 * (`['party.items.ration', -1]`, `['party.stats.fatigue', '=0']`) and the weather.
 */
export function tripChanges(value: Record<string, unknown>): [string, number | string][] {
  const changes: [string, number | string][] = Object.entries(effectsOf(value))
  if (typeof value.weather === 'string') changes.push(['weather', value.weather])
  return changes
}

/**
 * Applies a result rolled by hand to the trip, as a check's would be: its effects, and
 * `weather` becomes today's. `stats` are the system's, for their bounds.
 */
export function applyResult(
  input: SessionState,
  value: Record<string, unknown>,
  stats: Record<string, StatDefinition> = {},
  /** The party's members' sheet and bindings, when the system has them. */
  party: PartyRules = {},
): SessionState {
  const s = copySession(input)
  refreshParty(s, party)
  const context = { ...tripContext(s, {}, {}, party), ...value }
  const effects = namedEffects(effectsOf(value), context)
  applyEffects(s, effects, stats, context)
  applyMemberEffects(s, effects, party, context, s.travel.time)
  refreshParty(s, party)
  if (typeof value.weather === 'string') s.travel.weather = value.weather
  return s
}

export interface Session {
  /** Applies a travel action, resolving checks with the Oracle when bound; returns new entries. */
  step(state: SessionState, action: TravelAction): { state: SessionState; entries: JournalEntry[] }
  /** Adds a user note to the journal. */
  note(state: SessionState, text: string): SessionState
  /**
   * Settles what holds by itself in the world as it is now (after a change by hand): the
   * party's and its members' conditions that read the world, with their journal lines.
   */
  settle(state: SessionState): { state: SessionState; entries: JournalEntry[] }
  /**
   * Conditions given for a while counted down, as a fight goes (`rounds`: a new round;
   * `turns`: `who`'s own turn; `end`: the fight over), with a line for each one gone.
   */
  lapse(
    state: SessionState,
    unit: 'rounds' | 'turns' | 'end',
    who?: string,
  ): { state: SessionState; entries: JournalEntry[] }
  /**
   * Answers the first share waiting (**Ask who gives**): `moved`, what each member gives
   * (negative) or takes instead of the rule's share (absent: the rule's stands), then
   * settles as after a change by hand. The same state when it can't be done.
   */
  share(
    state: SessionState,
    moved?: Record<string, number>,
  ): { state: SessionState; entries: JournalEntry[] }
}

const QUIET_STOPS = new Set(['check', 'destination', 'place', 'waited', 'held'])
/** The journal line of an action, which its steps' effects are added to. */
const isActionLine = (e: JournalEntry, action: string) =>
  e.code === 'ACTION_TAKEN' && e.data?.action === action
const JOURNALED: TravelEvent['type'][] = [
  'DAY_STARTED',
  'TIME_SKIPPED',
  'PLACE_ENTERED',
  'ACTION_TAKEN',
  'ACTION_NOBODY',
  'LIMIT_REACHED',
  'HALT_WITHOUT',
  'DESTINATION_REACHED',
  'ROUTE_BLOCKED',
  'NO_ROUTE',
  'TRAVEL_STOPPED',
  'SAID',
  'ACTION_TOLD',
  'WORLD_DO',
  'HELD',
  'RESUMED',
  'MODE_CHANGED',
  'CONNECTION_CHANGED',
  // What happened behind (the journal's detail).
  'MOMENT_REACHED',
  'CHECK_SKIPPED',
  'ROUTE_PLANNED',
]

export function createSession(options: {
  travel: TravelEngine
  oracle?: OracleEngine
  bindings?: Bindings
  /**
   * The choices of a parameter listed from what the host knows (a catalogue's entries), as
   * the travel engine's `listChoices`: read again when the trip asks, with what the steps
   * before it did (a level gained just before the choice of what it brings).
   */
  listChoices?: (
    from: string,
    where: Condition | undefined,
    seen: Record<string, unknown>,
  ) => string[] | undefined
  /**
   * The pack the travel rules are written in: what their steps roll (`roll: table.ruins`) is
   * found from there.
   */
  pack?: string
  /** Locale for oracle texts. */
  locale?: string
  now?: () => string
  /** Safety limit for automatic continue-after-check loops. */
  maxAutoSteps?: number
  /**
   * Discovery for this step (its world must be the one the travel engine uses): travel
   * goes hex by hex, deciding empty hexes on the way and re-planning the route.
   */
  discovery?: Discovery
  /** Weather models bindings may name (`weather: pack/id`). */
  weather?: Record<string, WeatherModel>
  /** For the weather (tables use the Oracle's own). */
  random?: RandomSource
  /**
   * The step's own randomness, from a host that keeps its steps to roll one of their rolls
   * again: each check rolls from it, so the step played again comes out the same.
   */
  rolls?: StepRolls
  /** The system's travel rules: the values it declares (lost…), set by results. */
  rules?: TravelRules
  /**
   * What the host knows besides the trip, for conditions and tables: the world clock's
   * `clocks` and today's `events` (`worldFacts` of the world engine).
   */
  facts?: Record<string, unknown>
  /** The sheet the party's members are made with (the system's), if it has one. */
  sheet?: PartyRules['sheet']
  /** The party's own sheet (the system's `partySheet`), if it has one. */
  partySheet?: PartyRules['partySheet']
  /** The sheet of the map the party is on (the system's `mapSheet`), if it has one. */
  mapSheet?: PartyRules['mapSheet']
  /** The sheet of each place (the system's `placeSheet`), if it has one. */
  placeSheet?: PartyRules['placeSheet']
  /** The system's item catalogues, for effects that give an item. */
  items?: PartyRules['items']
  /** The ids of those catalogues' items: each read by tables, at 0 while nobody has it. */
  itemIds?: PartyRules['itemIds']
  /** The system's templates (its bestiaries), for effects that make copies of them. */
  templates?: Pick<
    PartyRules,
    'bestiary' | 'templateIds' | 'templateSheet' | 'templateNames' | 'sheets'
  >
  /** The system's catalogues of places, for effects that make one (`place.pois.<id>`). */
  places?: PartyRules['places']
  /** The system's item catalogues as conditions read them (`items.gear.sword.price`). */
  catalogues?: PartyRules['catalogues']
  /**
   * The actions a member takes on its turn in a fight (the system's `encounter.actions`): with
   * the player rolling their own rolls, what such an action rolls is theirs, what it sets off
   * (an action a moment takes: spoils, someone falling) the computer's.
   */
  turnActions?: readonly string[]
}): Session {
  const random = options.random ?? mathRandom()
  const host = options.facts ?? {}
  const now = options.now ?? (() => new Date().toISOString())
  const discovery = options.discovery
  const declared = options.rules ? declaredValues(options.rules) : undefined
  /** The system's actions that move the party: taking one is setting off. */
  const movers = new Set(options.rules ? movingActions(options.rules) : [])
  const stats = options.bindings?.stats
  const party: PartyRules = {
    sheet: options.sheet,
    partySheet: options.partySheet,
    mapSheet: options.mapSheet,
    placeSheet: options.placeSheet,
    bindings: options.bindings,
    items: options.items,
    ...(options.catalogues && { catalogues: options.catalogues }),
    ...(options.itemIds && { itemIds: options.itemIds }),
    ...(options.places && { places: options.places }),
    ...(options.locale && { locale: options.locale }),
    ...(options.templates?.bestiary && {
      bestiary: options.templates.bestiary,
      templateIds: options.templates.templateIds,
      templateSheet: options.templates.templateSheet,
      templateNames: options.templates.templateNames,
      sheets: options.templates.sheets,
      ...(options.locale && { locale: options.locale }),
      // A copy's name rolled on what its template's `names` says (nothing kept of the roll).
      ...(options.oracle && {
        nameFrom: (ref: string, context: Record<string, unknown>) => {
          try {
            return options.oracle!.resolve(ref, context, undefined, { locale: options.locale })
              .resolution.text
          } catch (error) {
            if (error instanceof OracleError) return undefined
            throw error
          }
        },
      }),
    }),
  }
  /** The host's facts, with what the members' conditions block (for the travel engine). */
  const hostOf = (s: SessionState, more: Record<string, unknown> = {}) => {
    const blocked = partyBlocks(s, party)
    return Object.keys(blocked).length
      ? {
          ...host,
          ...more,
          party: { ...(isRecord(host.party) ? host.party : {}), blocked },
        }
      : { ...host, ...more }
  }
  /**
   * The travel engine's port for what its steps change that it can't follow (an item given,
   * its tags): the effects kept as they come and applied to a copy of the session when the
   * engine asks, so the steps after them see the session as it is then.
   */
  const seeing = (from: SessionState): { see: SeeEffects } => {
    let running = from
    let pending: Record<string, number | string>[] = []
    return {
      see: (effects, refresh) => {
        pending.push(effects)
        if (!refresh) return undefined
        for (const one of pending) running = applyResult(running, { effects: one }, stats, party)
        pending = []
        return tripContext(running, hostOf(running), {}, party)
      },
    }
  }
  // Hex by hex, a long trip takes many steps.
  const maxAuto = options.maxAutoSteps ?? (discovery ? 500 : 20)

  /**
   * Whether a check's rolls are the player's (`rollWay`): with `mine`, in a fight on the
   * party's turns (`foes`: the foes' too), on a check that stops the trip, or on a table that
   * can give an important result. Its rolls with dice are then asked one by one (a list by
   * weight, a deck's draw, are the computer's). In a fight, what a turn sets off (the roll of
   * an action a moment took, not one of the turn's own: spoils, someone falling) is the
   * computer's unless the player rolls everything.
   */
  const isYours = (s: SessionState, table: string | undefined, check: PendingCheck): boolean => {
    if (!s.rollWay || !table || !options.oracle) return false
    if (s.rollWay === 'all') return true
    if (s.encounter) {
      const by = /^actions\.(.+)$/.exec(String(check.context.moment ?? ''))?.[1]
      if (by !== undefined && options.turnActions && !options.turnActions.includes(by)) return false
      const foeActs = s.present?.some((p) => p.character.id === s.acting && !p.played) ?? false
      return s.rollWay === 'foes' || !foeActs
    }
    if (check.pause) return true
    const def = options.oracle.get(table)
    const entries = def?.kind === 'table' ? def.entries : def?.kind === 'deck' ? def.cards : []
    return entries.some((e) => e.notable === true)
  }

  const add = (
    s: SessionState,
    entries: JournalEntry[],
    entry: Omit<JournalEntry, 'id' | 'at' | 'time'> & { time?: JournalEntry['time'] },
  ) => {
    const full: JournalEntry = { id: `j${s.nextEntry++}`, time: s.travel.time, at: now(), ...entry }
    s.journal.push(full)
    entries.push(full)
  }

  const journalEvent = (s: SessionState, entries: JournalEntry[], e: TravelEvent) => {
    if (!JOURNALED.includes(e.type)) return
    if (e.type === 'TRAVEL_STOPPED' && QUIET_STOPS.has(e.reason)) return
    const { type, ...data } = e
    // Events carry the moment they happened (a whole day of travel is one step).
    const time = 'time' in e ? e.time : undefined
    add(s, entries, {
      source: 'travel',
      code: type,
      // A route by where it goes and how long it is (re-planned at each place, discovering);
      // the detail without its time twice (there may be many of them), and naming its check
      // `check` (the lines of the check itself name it `event`).
      data:
        e.type === 'ROUTE_PLANNED'
          ? { to: e.route.at(-1), places: e.route.length - 1, strategy: e.strategy }
          : e.type === 'CHECK_SKIPPED'
            ? { check: e.event, at: e.at, condition: e.condition, failed: e.failed }
            : e.type === 'MOMENT_REACHED'
              ? { at: e.at }
              : // An action taken by another (`by:`): by whose name.
                e.type === 'ACTION_TAKEN' && e.by !== undefined
                ? { ...data, name: participantName(s, e.by) }
                : (data as Record<string, unknown>),
      ...(time !== undefined && { time }),
    })
  }

  /** Each value a change moved, before and after (the journal's detail). */
  const changed = (
    s: SessionState,
    entries: JournalEntry[],
    applied: readonly AppliedEffect[],
    time?: number,
  ) => {
    for (const { path, from, to } of applied)
      add(s, entries, {
        source: 'travel',
        code: 'CHANGED',
        ...(time !== undefined && { time }),
        data: { path, from, to },
      })
  }

  /** What changed on whom, before and after; what holds by itself, left as it was. */
  const told = (
    s: SessionState,
    entries: JournalEntry[],
    events: CharacterEvent[],
    time?: number,
  ) => {
    // The party's own, a character (a member, one present), the map's or a place's own.
    const whose = (id: string) =>
      id === PARTY_ID
        ? 'party'
        : s.members?.some((m) => m.id === id) || s.present?.some((p) => p.character.id === id)
          ? `characters.${id}`
          : id === s.map?.id
            ? 'map'
            : s.placeSheets?.sheets[id]
              ? 'place'
              : `characters.${id}`
    for (const e of events)
      if (e.type === 'NOT_WRITABLE')
        add(s, entries, {
          source: 'travel',
          code: 'NOT_WRITABLE',
          ...(time !== undefined && { time }),
          data: { path: `${whose(e.character)}.${e.path}` },
        })
      else if (
        e.type === 'ITEM_SPENT' ||
        e.type === 'UNKNOWN_ITEM' ||
        e.type === 'ITEM_NEEDS_UNMET'
      )
        add(s, entries, {
          source: 'travel',
          code: e.type,
          ...(time !== undefined && { time }),
          data: { path: `${whose(e.character)}.items.${e.item}` },
        })
      else if (e.type === 'ITEM_TAGGED')
        add(s, entries, {
          source: 'travel',
          code: e.type,
          ...(time !== undefined && { time }),
          data: {
            path: `${whose(e.character)}.items.${e.key}`,
            added: e.added,
            removed: e.removed,
          },
        })
      else if (e.type === 'ITEM_LEFT' || e.type === 'ITEM_LOOSE' || e.type === 'ITEM_IDENTIFIED')
        add(s, entries, {
          source: 'travel',
          code: e.type,
          ...(time !== undefined && { time }),
          data: { path: `${whose(e.character)}.items.${e.item}`, count: e.count },
        })
    changed(
      s,
      entries,
      events.flatMap((e): AppliedEffect[] =>
        e.type === 'VALUE_CHANGED'
          ? [{ path: `${whose(e.character)}.values.${e.value}`, from: e.from, to: e.to }]
          : e.type === 'ITEM_ADDED' || e.type === 'ITEM_REMOVED'
            ? [
                {
                  // One held unknown is told as what it's held as (`items.heal.unknown`).
                  path: `${whose(e.character)}.items.${e.item}${e.unknown ? '.unknown' : ''}`,
                  from: e.type === 'ITEM_ADDED' ? 0 : e.count,
                  to: e.type === 'ITEM_ADDED' ? e.count : 0,
                },
              ]
            : e.type === 'ITEM_CHANGED'
              ? [
                  {
                    path: `${whose(e.character)}.items.${e.item}${e.field !== 'count' ? `.${e.field}` : e.unknown ? '.unknown' : ''}`,
                    from: e.from,
                    to: e.to,
                  },
                ]
              : e.type === 'CONDITION_SET' || e.type === 'CONDITION_CLEARED'
                ? [
                    {
                      path: `${whose(e.character)}.conditions.${e.condition}`,
                      from: e.type === 'CONDITION_SET' ? 0 : 1,
                      to: e.type === 'CONDITION_SET' ? 1 : 0,
                    },
                  ]
                : [],
      ),
      time,
    )
  }
  /** Who of those present came or left, as journal lines (`PRESENT_CAME`, `PRESENT_LEFT`). */
  const presentLines = (
    s: SessionState,
    entries: JournalEntry[],
    events: PresentEvent[],
    time?: number,
  ) => {
    for (const { type, ...data } of events)
      add(s, entries, { source: 'travel', code: type, ...(time !== undefined && { time }), data })
  }
  /**
   * What holds by itself in the world as it is now (a state while the party travels by
   * boat, in winter…), settled on the party and its members, with a line for each change;
   * then those present: what holds on each, who leaves by a condition and who's left behind.
   */
  const settleWorld = (s: SessionState, entries: JournalEntry[]) => {
    if (s.members?.length || s.party)
      told(s, entries, settleStates(s, party, worldOf(s), s.travel.time), s.travel.time)
    settleCopies(s, entries)
  }
  /** Those present settled: what holds on each, who leaves by a condition, who's left behind. */
  const settleCopies = (s: SessionState, entries: JournalEntry[]) => {
    if (!s.present?.length) return
    const done = settlePresent(s, party, worldOf(s), s.travel.time)
    told(s, entries, done.events, s.travel.time)
    presentLines(s, entries, done.present, s.travel.time)
    queueLeaving(s, done.gone, done.present)
  }
  /**
   * Those present at the place the party just left (`from`) that follow it come along, before
   * anything of the place reached is read: each one's `follows` read with it acting, and the
   * trip as it is (what lasts until another place still holds). Their line is told later,
   * once the place is.
   */
  const followCopies = (s: SessionState, from: string | undefined): PresentEvent[] => {
    if (from === undefined || !s.present?.some((p) => p.follows !== undefined)) return []
    const follows = (p: Follower) =>
      p.follows === true ||
      matches(
        p.follows,
        worldOf({ ...s, acting: p.character.id, leaving: [...(s.leaving ?? []), p] }),
      )
    return followParty(s, from, follows)
  }
  /** Whether the rules take an action or roll a check as one of those present leaves. */
  const hearsLeave =
    !!options.rules &&
    (Object.values(options.rules.actions ?? {}).some((a) =>
      momentsOf(a.on).includes(PRESENT_LEAVE),
    ) ||
      (options.rules.checks ?? []).some((c) => momentsOf(c.at).includes(PRESENT_LEAVE)))
  /**
   * Those present that just left (not by the player's hand), queued for their moment
   * (`present.leave`), as they were on leaving (found in `from`), when the rules hear it.
   */
  const queueLeaving = (s: SessionState, from: Present[], events: PresentEvent[]) => {
    if (!hearsLeave) return
    for (const e of events) {
      if (e.type !== 'PRESENT_LEFT' || e.because === 'hand') continue
      const p = from.find((c) => c.character.id === e.id)
      if (p) s.leaving = [...(s.leaving ?? []), p]
    }
  }
  /** The trip's world as conditions see it now (what tables see, by their full names). */
  const worldOf = (s: SessionState) =>
    qualify(options.travel.context(s.travel, tripContext(s, hostOf(s), {}, party)))
  /** The moments written as conditions in the system's rules (reactions). */
  const reactions = options.rules ? reactionsOf(options.rules) : []
  /**
   * The reactions that hold now, by key (`key|<member>` for one checked for each member,
   * read with that member acting).
   */
  const holding = (s: SessionState): string[] => {
    if (!reactions.length) return []
    const world = worldOf(s)
    const holds = (r: Reaction, seen: Record<string, unknown>) =>
      matches(r.when as Condition | undefined, seen) &&
      !(r.unless && matches(r.unless as Condition, seen))
    return reactions
      .filter(({ reaction }) => !changeOf(reaction))
      .flatMap(({ key, reaction }) =>
        reaction.for === 'party.members'
          ? (s.members ?? [])
              .filter((m) => holds(reaction, worldOf({ ...s, acting: m.id })))
              .map((m) => `${key}|${m.id}`)
          : holds(reaction, world)
            ? [key]
            : [],
      )
  }
  /**
   * The next reaction to come: one that holds now and didn't last time (what the trip has
   * no memory of counts as not holding). The memory keeps what still holds, plus the one
   * that comes; a trip saved before reactions takes what holds now, firing nothing.
   */
  const nextReaction = (s: SessionState): { key: string; who?: string } | undefined => {
    if (!reactions.length) return undefined
    const moved = nextChange(s)
    if (moved) return moved
    const now = holding(s)
    if (!s.reactions) {
      s.reactions = now
      return undefined
    }
    const before = new Set(s.reactions)
    const rising = now.find((k) => !before.has(k))
    s.reactions = now.filter((k) => before.has(k) || k === rising)
    if (!rising) return undefined
    const [key, who] = rising.split('|')
    return { key, ...(who !== undefined && { who }) }
  }
  /**
   * The next reaction that comes as a value is lost or gained: its value now against the one
   * last seen (`watched`), while its `when` / `unless` hold. Every value watched is noted as
   * it is now; one seen for the first time (a trip begun, a member joining) brings nothing.
   */
  const nextChange = (
    s: SessionState,
    /** Only noting every value as it is now, bringing nothing (reactions that loop). */
    fire = true,
  ): { key: string; who?: string } | undefined => {
    const watching = reactions.filter(({ reaction }) => changeOf(reaction))
    if (!watching.length) return undefined
    const before = s.watched ?? {}
    const now: Record<string, number> = {}
    let comes: { key: string; who?: string } | undefined
    const look = (key: string, reaction: Reaction, seen: Record<string, unknown>, who?: string) => {
      const change = changeOf(reaction)!
      const value = Number(resolvePath(seen, change.value))
      if (!Number.isFinite(value)) return
      const at = who === undefined ? key : `${key}|${who}`
      now[at] = value
      const was = before[at]
      if (!fire || was === undefined || (change.lost ? value >= was : value <= was)) return
      const holds =
        matches(reaction.when as Condition | undefined, seen) &&
        !(reaction.unless && matches(reaction.unless as Condition, seen))
      if (!holds) return
      // One at a time: another that moved too keeps what it was, to come next.
      if (comes) now[at] = was
      else comes = { key, ...(who !== undefined && { who }) }
    }
    for (const { key, reaction } of watching)
      if (reaction.for === 'party.members')
        for (const m of s.members ?? []) look(key, reaction, worldOf({ ...s, acting: m.id }), m.id)
      else look(key, reaction, worldOf(s))
    s.watched = now
    return comes
  }
  /** At most this many reactions in a row in one step: past it, they loop. */
  const MAX_REACTIONS = 10

  const run = (
    input: SessionState,
    action: TravelAction,
    /** Only settling after a change by hand: no action, only the reactions it sets off. */
    quiet = false,
  ): { state: SessionState; entries: JournalEntry[] } => {
    {
      // Something shared out waits for the player to say who gives it, or an item for room
      // to be made for it (`full: ask`): the trip waits too.
      if (!quiet && (input.sharing?.length || waitingForRoom(input).length))
        return { state: input, entries: [] }
      const s = copySession(input)
      const entries: JournalEntry[] = []
      s.lastStep = s.nextEntry
      // The members as they are now (the player may have changed them by hand).
      refreshParty(s, party)
      /**
       * Brings the party up to date, and settles what holds by itself in the world as it is
       * now (a state while the party travels by boat, in winter…), with a line for each change.
       */
      const settle = () => {
        refreshParty(s, party)
        settleWorld(s, entries)
      }
      // What the player changed by hand, or the world since the last step, is seen first.
      settle()
      /**
       * Places ahead seen without going (`place.ahead`): decided now, with the checks the
       * system foresees (`discover.foresee`) rolled already, kept for when the party enters.
       */
      const lookAhead = (count: number, time: number) => {
        if (!discovery) return
        for (const { hex, piece } of discovery.ahead(
          s,
          tripContext(s, hostOf(s), {}, party),
          count,
          s.travel.location,
        )) {
          if (piece)
            add(s, entries, {
              source: 'travel',
              code: 'PIECE_LAID',
              time,
              data: { hex, piece: piece.id, name: piece.name },
            })
          const id = discovery.world.placeOf?.(hex) ?? hex
          const there = discovery.world.place(hex) ?? {}
          const now = worldOf(s)
          const seen: Record<string, unknown> = {
            ...now,
            ...there,
            place: { ...there, id },
            trip: { ...(isRecord(now.trip) ? now.trip : {}), visits: 1 },
            party: structuredClone(now.party),
          }
          for (const check of options.rules?.checks ?? []) {
            const binding = options.bindings?.on[check.event]
            if (!options.bindings?.discover?.foresee?.includes(check.event)) continue
            if (!binding?.resolve || !options.oracle) continue
            if (check.when && !matches(check.when as Condition, seen)) continue
            if (check.unless && matches(check.unless as Condition, seen)) continue
            let out: ResolveOutcome
            try {
              out = options.oracle.resolve(binding.resolve, seen, s.oracle, {
                locale: options.locale,
                hostReads: ['target'],
              })
            } catch (error) {
              if (!(error instanceof OracleError)) throw error
              continue
            }
            s.oracle = out.state
            s.foreseen = {
              ...s.foreseen,
              [hex]: {
                ...s.foreseen?.[hex],
                [check.event]: { resolution: out.resolution, record: out.record },
              },
            }
            // What it sets shows in what comes after it (a fight there: no event).
            for (const [path, change] of Object.entries(effectsOf(out.resolution.value)))
              if (typeof change === 'string' && /^=-?\d+$/.test(change))
                writeAt(seen, path.split('.'), Number(change.slice(1)))
            add(s, entries, {
              source: 'oracle',
              code: 'FORESEEN',
              time,
              ...(out.resolution.text && { text: out.resolution.text }),
              data: { hex, event: check.event, ...(check.name && { named: check.name }) },
            })
          }
        }
      }
      /** A check the party foresaw of the place it's in (`place.ahead`), taken from those kept. */
      const foreseenHere = (event: string): Foreseen | undefined => {
        const at = s.travel.location
        const cell = Object.keys(s.foreseen ?? {}).find(
          (hex) =>
            s.foreseen![hex]![event] && (hex === at || discovery?.world.placeOf?.(hex) === at),
        )
        if (cell === undefined) return undefined
        const { [event]: found, ...rest } = s.foreseen![cell]!
        const others = { ...s.foreseen }
        delete others[cell]
        s.foreseen = Object.keys(rest).length ? { ...others, [cell]: rest } : others
        if (!Object.keys(s.foreseen).length) delete s.foreseen
        return found
      }
      /**
       * Effects on the members (`party.members.…`, `characters.<id>.…`, `acting.…`): applied,
       * with what hit a bound, and a line when nobody was acting.
       */
      const memberEffects = (
        effects: Effects,
        context: Record<string, unknown>,
        time: number,
        /** Whether what hits a bound is noted for the day (an action's steps: the engine did). */
        noteReached = true,
      ): LimitReached[] => {
        const before = s.present ?? []
        const done = applyMemberEffects(s, effects, party, context, time, noteReached)
        queueLeaving(s, before, done.present)
        for (const path of done.nobody)
          add(s, entries, { source: 'travel', code: 'NOBODY_ACTING', time, data: { path } })
        told(s, entries, done.events, time)
        presentLines(s, entries, done.present, time)
        // Places made: the host writes them on its map (a trip without one only notes them).
        for (const { at, place } of done.places)
          add(s, entries, {
            source: 'travel',
            code: 'PLACE_MADE',
            time,
            data: { hex: at, ...place },
          })
        for (const template of done.unknownPlaces)
          add(s, entries, { source: 'travel', code: 'UNKNOWN_PLACE', time, data: { template } })
        // Ways into new maps: the host makes each map, hanging from the party's place.
        for (const { at, kind } of done.ways)
          add(s, entries, { source: 'travel', code: 'WAY_MADE', time, data: { place: at, kind } })
        if (done.ahead) lookAhead(done.ahead, time)
        // A connection's value changed in play (a door opened).
        for (const { id, name, key, value } of done.connections)
          add(s, entries, {
            source: 'travel',
            code: 'CONNECTION_CHANGED',
            time,
            data: { id, name, key, value },
          })
        return done.limits
      }
      // What lies ahead is decided as the party steps in: entering reads it.
      discovery?.opening((hex, from) => {
        const opened = discovery.enter(s, tripContext(s, hostOf(s), {}, party), hex, from)
        if (!opened)
          add(s, entries, {
            source: 'travel',
            code: 'PIECE_NOT_LAID',
            time: s.travel.time,
            data: { hex },
          })
        return opened
      })
      /** Discovers at the party's hex; true when it found something to stop for. */
      const arrive = (hex: string, from?: string, time?: number): boolean => {
        if (!discovery) return false
        let outcome: ReturnType<Discovery['arrive']>
        try {
          outcome = discovery.arrive(s, tripContext(s, hostOf(s), {}, party), hex, from)
        } catch (error) {
          if (!(error instanceof OracleError)) throw error
          add(s, entries, {
            source: 'travel',
            code: 'DISCOVERY_FAILED',
            ...(time !== undefined && { time }),
            text: error.message,
            data: { hex },
          })
          return false
        }
        const { text, discovered, piece, unlaid, effects: changes } = outcome
        // Nothing fits past the exit: the party stays on its side.
        if (unlaid && from) {
          add(s, entries, {
            source: 'travel',
            code: 'PIECE_NOT_LAID',
            ...(time !== undefined && { time }),
            data: { hex },
          })
          // Back where it stood: its place, and its cell in it (a room's).
          const place = discovery.world.placeOf?.(from) ?? from
          s.travel = { ...s.travel, location: place, route: undefined, moving: undefined }
          if (place === from) delete s.travel.at
          else s.travel.at = from
          return true
        }
        if (piece)
          add(s, entries, {
            source: 'travel',
            code: 'PIECE_LAID',
            ...(time !== undefined && { time }),
            data: { hex, piece: piece.id, name: piece.name },
          })
        if (discovered)
          add(s, entries, {
            source: 'oracle',
            code: 'HEX_DISCOVERED',
            ...(time !== undefined && { time }),
            ...(text && { text }),
            data: { hex, ...discovered },
          })
        // What the contents change (those present, the party, a way on), as a check's result.
        if (changes) {
          const at = time ?? s.travel.time
          const seen = { ...tripContext(s, hostOf(s), {}, party), ...changes.context }
          const effects = Object.fromEntries(
            Object.entries(namedEffects(changes.effects, seen)).map(([p, c]) => [
              p,
              resolveChange(c, seen, momentRolls(s.travel, hex, momentOf(seen))),
            ]),
          )
          // Its `place.*` are the place the cell is part of (a room laid whole), not the cell.
          const done = applyEffects(s, effects, stats, { place: changes.context.place })
          changed(s, entries, done.applied, at)
          const limits = [...done.limits, ...memberEffects(effects, seen, at)]
          settle()
          for (const limit of limits)
            add(s, entries, {
              source: 'travel',
              code: 'LIMIT_REACHED',
              time: at,
              data: { ...limit },
            })
        }
        // What's beyond was unknown: a route can't go on through it.
        if (!discovered) return !!piece
        return !!piece || !!discovered.poi || !!discovered.places?.length
      }
      // Going on, an action that moves the party (march…), or going on from a step that
      // stopped the trip (what it stopped may move).
      const travelling =
        action.type === 'travel' ||
        (action.type === 'action' && movers.has(action.id)) ||
        (action.type === 'resume' && !!s.travel.moving)
      // Before setting off (or choosing where to go), see around the party.
      if (discovery && (travelling || action.type === 'setDestination'))
        if (arrive(s.travel.location) && travelling) return { state: s, entries }
      const by = action.type === 'travel' ? action.by : undefined
      /**
       * Going on with the move under way (or the trip by itself until a moment): discovering,
       * place by place.
       */
      const goOn: TravelAction = {
        type: 'travel',
        ...(discovery && { until: 'place' as const }),
        ...(by !== undefined && { by }),
      }
      // Discovering, a move goes place by place, still under way at each.
      const first: TravelAction =
        discovery &&
        travelling &&
        (action.type === 'travel' || action.type === 'action' || action.type === 'resume')
          ? { ...action, until: 'place' }
          : action
      let act = first
      // A wait goes on after each check it stops for, like a travel order.
      const waiting = action.type === 'wait'
      if (waiting && action.until > s.travel.time)
        add(s, entries, { source: 'travel', code: 'WAIT', data: { until: action.until } })
      // A long wait, or a trip going on by itself until a moment, stops for its checks every day.
      const long = waiting || by !== undefined
      const limit = long ? Math.max(maxAuto, 2000) : maxAuto
      // Going on from a check that waited for who rolls: it's rolled now, with the choice.
      let replay: TravelEvent[] | undefined
      /**
       * Going on from a roll of the player's: rolled again with the totals so far and the one
       * just given (none: **Roll it for me**, the computer's).
       */
      const waited =
        action.type === 'resolveCheck' ? s.yours?.find((y) => y.id === action.id) : undefined
      const answered = waited && {
        ...waited,
        given: [...(waited.given ?? []), s.handChoice ?? s.handCard ?? s.handTotal ?? null],
      }
      delete s.handTotal
      delete s.handCard
      delete s.handChoice
      if (
        action.type === 'resolveCheck' &&
        (s.asking?.includes(action.id) || s.yours?.some((y) => y.id === action.id))
      ) {
        s.asking = s.asking?.filter((id) => id !== action.id)
        if (!s.asking?.length) delete s.asking
        s.yours = s.yours?.filter((y) => y.id !== action.id)
        if (!s.yours?.length) delete s.yours
        const check = s.travel.pendingChecks.find((c) => c.id === action.id)
        if (check) replay = [{ type: 'CHECK_REQUIRED', check, time: s.travel.time }]
      }
      const replaying = !!replay
      /** The last step went on with an action its checks held. */
      let resumed = false
      /** Reactions played in this step (past `MAX_REACTIONS`, they loop). */
      let reacted = 0
      /** A reaction is being played: once it's done, the step goes on with `after`. */
      let reacting = false
      let after: TravelAction | undefined
      /** Who acted before a reaction played for a member made them act (one that waited, kept). */
      let actingBefore: { acting?: string; leaving?: string } | undefined = s.reactingFor
      delete s.reactingFor
      const restoreActing = () => {
        if (!actingBefore) return
        const gone = actingBefore.leaving
        if (gone !== undefined) {
          s.leaving = (s.leaving ?? []).filter((p) => p.character.id !== gone)
          if (!s.leaving.length) delete s.leaving
        }
        if (actingBefore.acting === undefined) delete s.acting
        else s.acting = actingBefore.acting
        actingBefore = undefined
      }
      /** A pause the player chose to skip: the journal says it, and the trip goes on. */
      const skipped = (time: number, data: Record<string, unknown>) =>
        add(s, entries, { source: 'travel', code: 'PAUSE_SKIPPED', time, data })
      /** The trip's time counted down until `lapsedTo`: what lasts some minutes. */
      let lapsedTo = s.travel.time
      const catchUp = (time: number | undefined) => {
        if (time === undefined || !(time > lapsedTo)) return
        const gone = lapseStates(s, party, 'minutes', undefined, time - lapsedTo)
        lapsedTo = time
        if (gone.length) {
          told(s, entries, gone, time)
          settle()
        }
      }
      /**
       * Resolves a check in the travel engine: the moment's next checks are decided then,
       * seeing what it set (today's weather, values…), and come after it in the same step.
       */
      /** Who acted before a check rolled for another (`by:`) made them act, while it's handled. */
      let outerActing: { acting?: string } | undefined
      const resolve = (id: string, outcome?: CheckOutcome): TravelEvent[] => {
        // The trip goes on as whoever acts outside the action taken for another.
        const as = outerActing ? { ...s, acting: outerActing.acting } : s
        const next = options.travel.apply(
          s.travel,
          { type: 'resolveCheck', id, ...(outcome && { outcome }) },
          tripContext(as, hostOf(as), {}, party),
          seeing(as),
        )
        s.travel = next.state
        return next.events.filter((e) => e.type !== 'CHECK_RESOLVED')
      }
      for (let i = 0; i <= limit; i++) {
        const dayBefore = s.travel.day
        const from = s.travel.at ?? s.travel.location
        const left = s.travel.location
        // Conditions on actions and checks also see the party and today's values.
        const result = replay
          ? { state: s.travel, events: replay }
          : options.travel.apply(s.travel, act, tripContext(s, hostOf(s), {}, party), seeing(s))
        replay = undefined
        s.travel = result.state
        // Those that follow the party come along before it's settled where it is now, told
        // as it enters the place.
        let followed = followCopies(s, left)
        settle()
        if (s.travel.day !== dayBefore) {
          // Today's values become yesterday's (none if more than a day went by).
          s.yesterday = s.travel.day === dayBefore + 1 ? s.dayVars : {}
          s.dayVars = {}
        }
        let resolvedAll = true
        let found = false
        // What hit a bound that the engine already told (the numbers it keeps for steps).
        const engineLimits = new Set(
          result.events.flatMap((e) => (e.type === 'LIMIT_REACHED' ? [e.path] : [])),
        )
        for (const event of result.events) {
          // What lasts some minutes counts them down as the trip's time reaches each event.
          catchUp('time' in event ? event.time : undefined)
          journalEvent(s, entries, event)
          // A choice listed from what the host knows, read again now the steps before it are
          // applied (the acting one's new level).
          const asking = event.type === 'HELD' && s.travel.waiting?.ask
          const param = asking
            ? options.rules?.actions?.[s.travel.waiting!.action]?.params?.[asking]
            : undefined
          if (param?.from && options.listChoices && s.travel.waiting) {
            // Read as the engine read it: with the action's parameters and its moment's facts.
            const frame = s.travel.moving?.frames.find((f) => f.action === s.travel.waiting!.action)
            const choices = options.listChoices(param.from, param.where as Condition | undefined, {
              ...worldOf(s),
              ...frame?.facts,
              params: frame?.params ?? {},
            })
            if (choices) s.travel = { ...s.travel, waiting: { ...s.travel.waiting, choices } }
          }
          // An action of the moment for each member: played for each in turn (`react`).
          if (event.type === 'ACTION_FOR_EACH') {
            const who = s.members?.length ? s.members.map((m) => m.id) : [undefined]
            s.dueForEach = [
              ...(s.dueForEach ?? []),
              ...who.map((id) => ({
                action: event.action,
                at: event.at,
                ...(id !== undefined && { who: id }),
              })),
            ]
          }
          // An action's step changes the party (the engine saw it for its later steps, and
          // told what hit a bound of the party's): applied, and told on the action's line.
          if (event.type === 'EFFECTS') {
            const { applied } = applyEffects({ stats: s.stats, travel: {} }, event.effects, stats)
            changed(s, entries, applied, event.time)
            // The step's connection was changed by the engine, as the step happened.
            const own = Object.fromEntries(
              Object.entries(event.effects).filter(([path]) => !CONNECTION_EFFECT.test(path)),
            )
            for (const limit of memberEffects(
              own,
              tripContext(s, host, {}, party),
              event.time,
              false,
            ).filter((l) => !engineLimits.has(l.path)))
              add(s, entries, {
                source: 'travel',
                code: 'LIMIT_REACHED',
                time: event.time,
                data: { ...limit },
              })
            settle()
            // Its line in this step: the action taken, else the answer it went on from (the
            // action taken in an earlier step, waiting for a question), so what it changes in
            // the world (`world.clocks.<id>`) is read from this step's lines all the same.
            const line =
              entries.findLast((e) => isActionLine(e, event.action)) ??
              entries.findLast((e) => e.code === 'RESUMED' && e.data?.action === event.action)
            // A party without characters: what the system says of them didn't happen.
            const told = s.members?.length
              ? event.effects
              : Object.fromEntries(Object.entries(event.effects).filter(([p]) => !isMemberPath(p)))
            if (line && Object.keys(told).length)
              line.data = {
                ...line.data,
                effects: mergeEffects(
                  line.data?.effects as Record<string, number | string> | undefined,
                  told,
                ),
              }
            continue
          }
          if (event.type === 'PLACE_ENTERED' && event.place === s.travel.location) {
            presentLines(s, entries, followed, event.time)
            followed = []
          }
          // What lasts until this moment is over as it comes.
          if (event.type === 'MOMENT_REACHED') {
            const gone = lapseStates(s, party, `until:${event.at}`)
            if (gone.length) {
              told(s, entries, gone, event.time)
              settle()
            }
          }
          if (event.type === 'PLACE_ENTERED') {
            // What lasts a number of places counts one down as each is entered.
            const gone = lapseStates(s, party, 'places')
            if (gone.length) {
              told(s, entries, gone, event.time)
              settle()
            }
            // Found cell by cell: the cell stepped into, in a room.
            found = arrive(event.at ?? event.place, from, event.time) || found
          }
          if (event.type !== 'CHECK_REQUIRED') continue
          // Rolled in an action one takes for another (`by:`): that one acts in it, its rolls and
          // what they do theirs; whoever acted before acts again once it's handled.
          const by = event.check.context.by
          const rolledAs =
            typeof by === 'string' && s.members?.some((m) => m.id === by) ? by : undefined
          if (rolledAs !== undefined) {
            outerActing = { acting: s.acting }
            s.acting = rolledAs
          }
          try {
            // A step's roll of something the Oracle rolls (`roll: table.ruins`) has no binding:
            // it names what it rolls, found from the rules' pack.
            const rolls = event.check.resolve
            const binding =
              options.bindings?.on[event.check.event] ??
              (rolls ? { resolve: definitionId(rolls, options.pack) } : undefined)
            // Its journal lines name it by its definition's name.
            const named =
              rolls && binding?.resolve && options.oracle?.nameOf(binding.resolve, options.locale)
            const about = { event: event.check.event, ...(named && { named }) }
            // A check's own effects (the system's rules as data: hunger, a fed night's sleep…).
            // (A check rolled after waiting for who rolls had its own effects then.)
            if (event.check.effects && !replaying) {
              const seenNow = tripContext(s, { ...host, ...event.check.context }, {}, party)
              const { applied, limits } = applyEffects(s, event.check.effects, stats, seenNow)
              changed(s, entries, applied, event.time)
              limits.push(...memberEffects(event.check.effects, seenNow, event.time))
              settle()
              // A party without characters: only what happened to it is told (nothing, when
              // the check only changes characters).
              const told = s.members?.length
                ? event.check.effects
                : Object.fromEntries(
                    Object.entries(event.check.effects).filter(([p]) => !isMemberPath(p)),
                  )
              if (Object.keys(told).length)
                add(s, entries, {
                  source: 'travel',
                  code: 'CHECK_EFFECTS',
                  time: event.time,
                  data: { ...about, effects: told },
                })
              for (const limit of limits)
                add(s, entries, {
                  source: 'travel',
                  code: 'LIMIT_REACHED',
                  time: event.time,
                  data: { ...limit },
                })
            }
            if (!binding) {
              // Nothing rolls it: the journal says it came up (its effects' line, if it has
              // any), and it only stops the trip when it says so (`pause: true`).
              if (!event.check.effects)
                add(s, entries, {
                  source: 'travel',
                  code: 'CHECK_NOTED',
                  time: event.time,
                  data: about,
                })
              if (!event.check.pause || s.skipPauses) {
                if (event.check.pause) skipped(event.time, about)
                result.events.push(...resolve(event.check.id))
                continue
              }
            }
            if (!binding || !options.oracle) {
              resolvedAll = false
              add(s, entries, {
                source: 'travel',
                code: 'CHECK_PENDING',
                time: event.time,
                data: { ...about, id: event.check.id, ...whereOf(event.check) },
              })
              continue
            }
            // The player asked to choose who rolls each time: the check waits for it.
            if (
              s.askRolls &&
              !replaying &&
              !binding.weather &&
              picksWho(party) &&
              (s.members?.length ?? 0) > 1
            ) {
              s.asking = [...(s.asking ?? []), event.check.id]
              resolvedAll = false
              add(s, entries, {
                source: 'travel',
                code: 'CHECK_ASKS',
                time: event.time,
                data: { ...about, id: event.check.id, ...whereOf(event.check) },
              })
              continue
            }
            const context = tripContext(
              s,
              { ...host, ...event.check.context },
              binding.context,
              party,
            )
            // The player's rolls (Rolls, in Options): each asked in turn, the check waiting for
            // the next and rolled again, with the same randomness, until none is missing.
            const prior = answered?.id === event.check.id ? answered : undefined
            // A choice of the party's (a defence chosen as a foe attacks) is the player's too,
            // unless the computer makes them: one made by a foe or an ally present, the computer's.
            const choosing =
              !binding.weather && !s.choosesForMe && !!options.oracle?.chooses?.(binding.resolve!)
            const hand =
              !binding.weather && (prior || choosing || isYours(s, binding.resolve, event.check))
                ? handOf(
                    prior?.given ?? [],
                    !!s.rollWay &&
                      (!!prior?.given.some((g) => typeof g !== 'string') ||
                        isYours(s, binding.resolve, event.check)),
                    0,
                    choosing
                      ? (by) =>
                          by === undefined ||
                          !s.present?.some((p) => p.character.id === by && !p.played)
                      : undefined,
                    // A roll a foe makes (its defence) is the player's only if they roll foes' too.
                    s.rollWay === 'mine'
                      ? (by) => !s.present?.some((p) => p.character.id === by && !p.played)
                      : undefined,
                  )
                : undefined
            const who = s.encounter ? s.encounter.order[s.encounter.turn] : undefined
            const seed = prior?.seed ?? `${s.travel.seed ?? ''}|${event.check.id}|${s.nextEntry}`
            /**
             * What it rolls with: its own seed with the player's rolls (rolled again with the
             * totals so far); played by a host that keeps its steps, what the host gives it, so
             * the step played again comes out the same but for the roll rolled again.
             */
            const rolledBy = hand || options.rolls ? seed : undefined
            const own = hand ? { random: seeded(seed) } : (options.rolls?.check(seed) ?? {})
            /**
             * The member it's rolled for: whose turn it is, else who it waited for, else, rolled
             * by an action (`doing`), whoever acts; a moment's (the morning's weather), nobody's.
             */
            const rolledFor =
              who ??
              prior?.who ??
              (event.check.context.doing !== undefined ? actingOf(s) : undefined)
            /** The journal's number whom a result aims at is chosen by: the first ask's, if asked. */
            const key = prior?.key ?? s.nextEntry
            /** The check waits for the player's next roll. */
            const waitFor = (wanted: Wanted, said?: string) => {
              const { dice, faces, mode, how, source, target, against, label } = wanted.roll
              // What came up so far: the result once known, else the row it's rolled inside.
              const told = said ?? wanted.roll.within
              const yours: YourRoll = {
                id: event.check.id,
                table: binding.resolve!,
                dice,
                ...(faces && { faces }),
                ...(mode && { mode }),
                ...(how && { how }),
                ...(against && { against }),
                ...(label && { label }),
                ...(source && source !== definitionId(binding.resolve!) && { of: source }),
                ...(who !== undefined && { who }),
                ...(target !== undefined && { target }),
                ...(told && { said: told }),
                ...(prior?.given.length && { given: prior.given }),
                ...(wanted.draw && { draw: wanted.draw }),
                ...(wanted.choice && { choice: wanted.choice }),
                seed,
                key,
              }
              s.yours = [...(s.yours ?? []), yours]
              resolvedAll = false
              add(s, entries, {
                source: 'travel',
                code: 'CHECK_YOURS',
                time: event.time,
                data: {
                  ...about,
                  id: event.check.id,
                  dice,
                  ...(wanted.draw && { deck: wanted.draw.deck }),
                  ...(wanted.choice && { choice: wanted.choice.table }),
                  ...(who !== undefined && { who, name: participantName(s, who) }),
                  ...whereOf(event.check),
                },
              })
            }
            let value: Record<string, unknown>
            let text: string | undefined
            let rolled: ResolveOutcome | undefined
            try {
              if (binding.weather) {
                const model = options.weather?.[binding.weather]
                if (!model) throw new OracleError(`Unknown weather model "${binding.weather}"`)
                // Today's weather follows yesterday's (the trip's until now).
                const day = nextWeather(model, {
                  season: typeof context.season === 'string' ? context.season : undefined,
                  previous: s.travel.weather,
                  at: s.weatherAt,
                  random,
                })
                // On a hex flower, where the day is: tomorrow moves on from there.
                if (day.at) s.weatherAt = day.at
                else delete s.weatherAt
                add(s, entries, {
                  source: 'oracle',
                  code: 'WEATHER_ROLLED',
                  time: event.time,
                  data: {
                    check: event.check.event,
                    model: binding.weather,
                    weather: day.weather,
                    ...day.how,
                    ...(day.at && { at: day.at }),
                  },
                })
                value = day.value
                text = localize(day.name, options.locale ?? 'en', 'en') ?? day.weather
              } else {
                // Whom a row aims at is chosen after the roll: its effects are read then.
                // Rolled again, what was foreseen of it is rolled anew.
                const foreseen = options.rolls?.again(seed)
                  ? undefined
                  : foreseenHere(event.check.event)
                const out: ResolveOutcome = foreseen
                  ? { ...foreseen, state: s.oracle }
                  : options.oracle.resolve(binding.resolve!, context, s.oracle, {
                      locale: options.locale,
                      hostReads: ['target'],
                      ...(hand && {
                        yours: (roll) => hand.next(roll),
                        yoursCard: (draw) => hand.card(draw),
                        yoursChoice: (choice) => hand.choice(choice),
                      }),
                      ...own,
                    })
                rolled = out
                value = out.resolution.value
                text = out.resolution.text
              }
            } catch (error) {
              if (error instanceof Wanted) {
                waitFor(error)
                continue
              }
              // A broken pack (unknown table, a roll that needs a missing number…) must not
              // lose the trip: the check stays pending and the journal says why.
              if (!(error instanceof OracleError)) throw error
              resolvedAll = false
              add(s, entries, {
                source: 'travel',
                code: 'CHECK_FAILED',
                time: event.time,
                text: error.message,
                data: {
                  ...about,
                  id: event.check.id,
                  table: binding.resolve ?? binding.weather,
                },
              })
              continue
            }
            // Whom it aims at, written short (`target: party.members.random`): one of them now;
            // `party.members.all`, each of them, its effects played for each with their own rolls.
            const fell = value
            const aims = isTargetForm(value.target)
              ? targetsOf(
                  value.target,
                  s,
                  momentRolls(s.travel, s.travel.location, `target|${key}`),
                ).map((target) => aimed(fell, target))
              : [value]
            /** One aim's effects with the variables they name read now, its dice from `from`. */
            const effectsFor = (one: Record<string, unknown>, from: Hand | undefined) => {
              // `'-{{party.stats.mouths}}'` (the Oracle reads its own entries' first).
              const seen = {
                ...tripContext(s, { ...host, ...event.check.context }, {}, party),
                ...one,
              }
              const each = aims.length > 1 ? `|${String(one.target)}` : ''
              const written = namedEffects(effectsOf(one), seen)
              const moment = momentRolls(s.travel, hexOf(seen), `${momentOf(seen) ?? ''}${each}`)
              const roller = from
                ? handRoller(
                    from,
                    {
                      source: definitionId(binding.resolve ?? ''),
                      ...(typeof one.target === 'string' && { target: one.target }),
                    },
                    moment,
                  )
                : moment
              return {
                seen,
                effects: Object.fromEntries(
                  Object.entries(written).map(([p, c]) => [p, resolveChange(c, seen, roller)]),
                ),
              }
            }
            // The player's rolls inside the result (a blow's damage on whom it aims at): asked
            // before anything of it happens, every aim's in turn.
            if (hand && rolled) {
              const ahead = hand.fork()
              try {
                for (const one of aims) effectsFor(one, ahead)
              } catch (error) {
                if (!(error instanceof Wanted)) throw error
                waitFor(error, rolled.resolution.text)
                continue
              }
            }
            if (rolled) {
              s.oracle = rolled.state
              // Behind the result: each roll's dice, and the rows or cards chosen.
              add(s, entries, {
                source: 'oracle',
                code: 'ROLLED',
                time: event.time,
                data: {
                  check: event.check.event,
                  ...(named && { named }),
                  rolls: rolledNodes(rolled.resolution),
                  // To roll one of them again: its check's seed, and whom it was rolled for.
                  ...(rolledBy !== undefined && { seed: rolledBy }),
                  ...(rolledFor !== undefined && { who: rolledFor }),
                },
              })
            }
            for (const one of aims) {
              value = one
              const { seen, effects } = effectsFor(value, hand)
              // Written with variables (the Oracle renders its own: '-{{loss}}' comes as '-2'),
              // the journal keeps them as numbers.
              // So are keys with parts in brackets, as they named something then
              // (`world.clocks[params.clock]`: the clock's own, read by the world from the line).
              const written = (value.effects ?? {}) as Record<string, unknown>
              const withVariables =
                Object.values(written).some(
                  (c) => typeof c === 'string' && !c.trim().startsWith('='),
                ) || Object.keys(written).some((k) => k.includes('['))
              add(s, entries, {
                source: 'oracle',
                code: 'ORACLE_RESULT',
                // When the check came up (e.g. a night encounter belongs to the camp, not dawn).
                time: event.time,
                text,
                data: {
                  ...about,
                  ...(binding.weather ? { weather: binding.weather } : { table: binding.resolve }),
                  value: withVariables ? { ...value, effects } : value,
                  ...(rolled && rolledBy !== undefined && { seed: rolledBy }),
                },
              })
              s.dayVars = { ...s.dayVars, ...dayVariables(value, declared) }
              const done = applyEffects(s, effects, stats)
              changed(s, entries, done.applied, event.time)
              const limits = [...done.limits, ...memberEffects(effects, seen, event.time)]
              settle()
              for (const limit of limits)
                add(s, entries, {
                  source: 'travel',
                  code: 'LIMIT_REACHED',
                  time: event.time,
                  data: { ...limit },
                })
            }
            // A pause (the check's, or an entry's that came up) stops the trip after the roll:
            // the check waits, rolled, until the player presses Continue.
            const pauses = event.check.pause || value.pause === true
            if (pauses && s.skipPauses) skipped(event.time, { ...about, ...whereOf(event.check) })
            else if (pauses) {
              const pending = s.travel.pendingChecks.find((c) => c.id === event.check.id)
              if (pending) pending.rolled = toOutcome(value, declared)
              resolvedAll = false
              add(s, entries, {
                source: 'travel',
                code: 'CHECK_PAUSED',
                time: event.time,
                data: { ...about, id: event.check.id, ...whereOf(event.check) },
              })
              continue
            }
            result.events.push(...resolve(event.check.id, toOutcome(value, declared)))
          } finally {
            if (outerActing) {
              if (outerActing.acting === undefined) delete s.acting
              else s.acting = outerActing.acting
              outerActing = undefined
            }
          }
        }
        presentLines(s, entries, followed, s.travel.time)
        const stopped = result.events.findLast((e) => e.type === 'TRAVEL_STOPPED')
        const reason = stopped?.type === 'TRAVEL_STOPPED' ? stopped.reason : undefined
        const clear =
          (travelling || waiting) &&
          resolvedAll &&
          s.travel.pendingChecks.length === 0 &&
          !s.travel.waiting &&
          !found
        // A travel order keeps going once its checks are resolved…
        let keepGoing = clear && reason === 'check'
        // …and, discovering, from place to place while the move is under way, with the route
        // re-planned over what was found (a wait goes on waiting where the party is).
        if (
          travelling &&
          discovery &&
          clear &&
          (reason === 'place' || reason === 'check') &&
          (s.travel.moving || by !== undefined)
        ) {
          const destination = s.travel.destination
          if (!destination) break
          const planned = options.travel.apply(s.travel, {
            type: 'setDestination',
            place: destination,
          })
          s.travel = planned.state
          for (const event of planned.events) journalEvent(s, entries, event)
          keepGoing = !!s.travel.route
        }
        // An action held by its checks (the camp's night encounter) goes on with the rest of
        // its steps once they're resolved; then a wait or a trip going on until a moment
        // goes on too.
        // Skipping pauses, a step that paused goes on at once (one that asks still waits).
        const waits = s.travel.waiting
        const settled = resolvedAll && !s.travel.pendingChecks.length && !s.travel.waiting && !found
        /**
         * What comes up once all is settled: a reaction that just turned true is played now,
         * in the same minute (its events as the next round's), and then the step goes on as
         * it would have. Played for a member, it's taken with them acting.
         */
        const react = (): boolean => {
          // Not while something waits for the player, nor in the middle of a held action.
          if (!settled || s.travel.moving?.held) return false
          // After a reaction, the step goes on as it was going to.
          if (reacting) {
            next ??= after
            reacting = false
          }
          restoreActing()
          // An action of a moment for each member: the next one, with them acting.
          const due = s.dueForEach?.shift()
          if (s.dueForEach && !s.dueForEach.length) delete s.dueForEach
          if (due) {
            actingBefore = { acting: s.acting }
            if (due.who === undefined) delete s.acting
            else s.acting = due.who
            const taken = options.travel.apply(
              s.travel,
              { type: 'action', id: due.action, on: due.at },
              tripContext(s, hostOf(s), {}, party),
            )
            s.travel = taken.state
            after = next
            reacting = true
            replay = taken.events
            return true
          }
          // One of those present that left: its moment, with it acting (its spoils…).
          const gone = s.leaving?.[0]
          if (gone) {
            actingBefore = { acting: s.acting }
            s.acting = gone.character.id
            const moment = options.travel.apply(
              s.travel,
              { type: 'moment', at: PRESENT_LEAVE },
              tripContext(s, hostOf(s), {}, party),
            )
            // Read as a character while its moment is played, then gone (`restoreActing`).
            actingBefore.leaving = gone.character.id
            s.travel = moment.state
            after = next
            reacting = true
            replay = moment.events
            return true
          }
          const r = nextReaction(s)
          if (!r) return false
          if (++reacted > MAX_REACTIONS) {
            s.reactions = holding(s)
            nextChange(s, false)
            add(s, entries, { source: 'travel', code: 'REACTIONS_LOOP', time: s.travel.time })
            return false
          }
          if (r.who) {
            actingBefore = { acting: s.acting }
            s.acting = r.who
            add(s, entries, {
              source: 'travel',
              code: 'REACTED',
              time: s.travel.time,
              data: { who: r.who },
            })
          }
          const moment = options.travel.apply(
            s.travel,
            { type: 'moment', at: r.key },
            tripContext(s, hostOf(s), {}, party),
          )
          s.travel = moment.state
          after = next
          reacting = true
          replay = moment.events
          return true
        }
        let next: TravelAction | undefined
        if (quiet && !reacting) next = undefined
        else if (
          s.skipPauses &&
          waits &&
          !waits.ask &&
          resolvedAll &&
          !s.travel.pendingChecks.length
        ) {
          resumed = true
          next = { type: 'resume' }
        } else if (settled && s.travel.moving?.held) {
          resumed = true
          next = { type: 'resume' }
        } else if (resumed && settled && long) {
          resumed = false
          next = travelling && s.travel.moving ? goOn : first
        }
        if (next || quiet || !keepGoing) {
          if (react()) continue
          if (!next) break
          act = next
          continue
        }
        // A wait waits on; a move goes on from where it stopped (not taken again), and an
        // action that waited for a check before setting off is taken now.
        next = travelling && (s.travel.moving || action.type === 'travel') ? goOn : first
        if (react()) continue
        if (!next) break
        act = next
      }
      // Time the step passed after its last event (a wait, a march) counted down too.
      catchUp(s.travel.time)
      // A reaction for a member waiting for the player keeps them acting until it's done.
      if (actingBefore && (s.travel.waiting || s.travel.moving?.held)) {
        s.reactingFor = { ...actingBefore }
        actingBefore = undefined
      }
      restoreActing()
      // Where the step left the party: those it left behind that go are gone.
      settleCopies(s, entries)
      return { state: s, entries }
    }
  }

  return {
    step: (input, action) => run(input, action),
    settle(input) {
      const done = run(input, { type: 'moment', at: '' }, true)
      // A change by hand that set nothing off isn't a step.
      if (!done.entries.length && input.lastStep !== undefined) done.state.lastStep = input.lastStep
      else if (!done.entries.length) delete done.state.lastStep
      return done
    },
    lapse(input, unit, who) {
      const s = copySession(input)
      const entries: JournalEntry[] = []
      const events = lapseStates(s, party, unit, who)
      // Counted down, nothing gone: the same trip with what's left changed.
      if (!events.length) return { state: s, entries }
      told(s, entries, events, s.travel.time)
      settleCopies(s, entries)
      return { state: s, entries }
    },
    share(input, moved) {
      const s = copySession(input)
      const entries: JournalEntry[] = []
      const done = answerSharing(s, party, moved, s.travel.time)
      if (!done) return { state: input, entries }
      add(s, entries, {
        source: 'travel',
        code: 'SHARED',
        data: { path: `party.items.${done.sharing.item}`, moved: done.moved },
      })
      // The line above says who gave what; what else it changed (a load) is said too.
      const counts = (e: CharacterEvent) =>
        e.type === 'ITEM_ADDED' ||
        e.type === 'ITEM_REMOVED' ||
        (e.type === 'ITEM_CHANGED' && e.field === 'count')
      told(
        s,
        entries,
        done.events.filter((e) => !counts(e)),
        s.travel.time,
      )
      const settled = this.settle(s)
      return { state: settled.state, entries: [...entries, ...settled.entries] }
    },
    note(input, text) {
      return addEntry(input, { source: 'user', code: 'NOTE', text }, now())
    },
  }
}

/**
 * A trip's members brought up to date from the roster (the Characters app changed them, or
 * another tab): the party follows them, and the journal says who (`ROSTER_UPDATED`). The
 * same state when nothing changed.
 */
export function pullMembers(
  s: SessionState,
  roster: Roster,
  place: RosterPlace,
  rules: PartyRules,
  at: string = new Date().toISOString(),
): SessionState {
  const { characters, updated } = pullFromRoster(roster, s.members ?? [], place)
  // Copies kept in the roster (those present) follow it too.
  const copies = pullFromRoster(
    roster,
    (s.present ?? []).map((p) => p.character),
    place,
  )
  updated.push(...copies.updated)
  // The roster party, by its roster id.
  const own = s.party && s.partyRef ? rosterEntry(roster, s.partyRef) : undefined
  const party =
    own &&
    samePlace(own.playing, place) &&
    JSON.stringify(own.character) !== JSON.stringify({ ...s.party, id: s.partyRef })
      ? { ...structuredClone(own.character), id: PARTY_ID }
      : undefined
  if (party) updated.push(s.partyRef!)
  if (!updated.length) return s
  const named = [
    ...characters,
    ...copies.characters,
    ...(party ? [{ ...party, id: s.partyRef! }] : []),
  ]
  const next = addEntry(
    s,
    {
      source: 'user',
      code: 'ROSTER_UPDATED',
      data: { names: updated.map((id) => named.find((c) => c.id === id)?.name || id) },
    },
    at,
  )
  if (s.members) next.members = structuredClone(characters)
  if (copies.updated.length)
    next.present = (s.present ?? []).map((p, i) => ({
      ...p,
      character: structuredClone(copies.characters[i]),
    }))
  if (party) editPartySheet(next, rules, party)
  refreshParty(next, rules)
  return next
}

/**
 * The trip's characters as a place of the roster: its members, then those present (a copy
 * kept in the roster plays in the trip until it leaves).
 */
export const placeCharacters = (s: SessionState): CharacterState[] => [
  ...(s.members ?? []),
  ...(s.present ?? []).map((p) => p.character),
  // The party, by its roster id.
  ...(s.party && s.partyRef ? [{ ...s.party, id: s.partyRef }] : []),
]

/**
 * A trip (or a map's) after any change, written to the roster (`settlePlace`): its linked
 * characters and party, and the roster party's members the trip's linked members. The same
 * roster when nothing changed.
 */
export function settleSession(
  roster: Roster,
  s: SessionState,
  place: RosterPlace,
  now: string,
): Roster {
  const next = settlePlace(roster, placeCharacters(s), place, now)
  const party = s.partyRef ? rosterEntry(next, s.partyRef) : undefined
  if (!party?.members || !samePlace(party.playing, place)) return next
  const linked = (s.members ?? [])
    .map((m) => m.id)
    .filter((id) => samePlace(rosterEntry(next, id)?.playing, place))
  return setMembers(next, party.character.id, linked, now)
}

/**
 * The places a roster party's taking would take characters from: its own, and its members'
 * that play somewhere else (the host asks first). By name.
 */
export function partyTaking(
  roster: Roster,
  id: string,
  place: RosterPlace,
): { name: string; place: string }[] {
  const party = rosterEntry(roster, id)
  if (!party) return []
  return [party.character.id, ...(party.members ?? [])].flatMap((m) => {
    const e = rosterEntry(roster, m)
    return e?.playing && !samePlace(e.playing, place)
      ? [{ name: e.character.name || m, place: e.playing.name }]
      : []
  })
}

/**
 * Brings a roster party to a trip: it's the trip's party from now on (its sheet, the stats
 * made of it following), and its members join the trip's (those of the system's sheet that
 * aren't there yet), or are the only ones left (`alone`: the trip's others go). Each plays
 * here from now on; the party it replaces stays in the roster.
 */
export function bringParty(
  roster: Roster,
  s: SessionState,
  id: string,
  place: RosterPlace,
  rules: PartyRules,
  now: string,
  alone = false,
): { roster: Roster; session: SessionState } {
  const taken = takeFromRoster(roster, id, place, now)
  if (!taken || !rules.partySheet || taken.character.sheet !== rules.partySheet.id)
    return { roster, session: s }
  let next = taken.roster
  const out = structuredClone(s)
  const members = rosterEntry(next, id)?.members ?? []
  for (const m of members) {
    if (out.members?.some((c) => c.id === m) && samePlace(rosterEntry(next, m)?.playing, place))
      continue
    const entry = rosterEntry(next, m)
    if (!entry || entry.character.sheet !== rules.sheet?.id) continue
    const joined = takeFromRoster(next, m, place, now)!
    next = joined.roster
    // A character of the trip's own with that id makes room.
    if (out.members?.some((c) => c.id === m))
      renameMember(out, m, characterId(m, [...out.members.map((c) => c.id), m]))
    out.members = [...(out.members ?? []), joined.character]
  }
  if (alone) {
    out.members = out.members?.filter((m) => members.includes(m.id))
    if (out.acting !== undefined && !members.includes(out.acting)) delete out.acting
  }
  out.partyRef = id
  editPartySheet(out, rules, { ...taken.character, id: PARTY_ID })
  return { roster: settleSession(next, out, place, now), session: out }
}

/** The characters of a system's sheet in a campaign without a trip. */
const looseCast = (roster: Roster, campaign: string, rules: PartyRules) =>
  roster.characters.filter(
    (e) =>
      !e.members &&
      e.character.sheet === rules.sheet?.id &&
      e.playing?.app === 'campaign' &&
      e.playing.id === campaign,
  )

/** Whether a new trip of a campaign would have characters along (`bringCast`). */
export const hasCast = (roster: Roster, campaign: string, rules: PartyRules): boolean =>
  looseCast(roster, campaign, rules).length > 0 ||
  !!(rules.partySheet && partyInCampaign(roster, campaign, rules.partySheet.id)?.members?.length)

/**
 * Brings a campaign's cast to a scene (a trip standing at one place, docs/conflicts.md): the
 * party in the campaign without a trip, if one of the system's party sheet is, with its
 * members, and every other character there of the system's sheet, as the party's members.
 * Each plays in the scene from now on, until `castBack`.
 */
export function bringCast(
  roster: Roster,
  s: SessionState,
  campaign: string,
  place: RosterPlace,
  rules: PartyRules,
  now: string,
): { roster: Roster; session: SessionState } {
  let next = { roster, session: s }
  const party = rules.partySheet && partyInCampaign(roster, campaign, rules.partySheet.id)
  if (party) next = bringParty(roster, s, party.character.id, place, rules, now)
  const loose = looseCast(next.roster, campaign, rules)
  if (!loose.length) return next
  let r = next.roster
  const out = structuredClone(next.session)
  for (const e of loose) {
    const taken = takeFromRoster(r, e.character.id, place, now)
    if (!taken || out.members?.some((m) => m.id === e.character.id)) continue
    r = taken.roster
    out.members = [...(out.members ?? []), taken.character]
  }
  return { roster: settleSession(r, out, place, now), session: out }
}

/**
 * The characters that played in a scene go back to its campaign without a trip (the scene
 * ended): they're its cast again, as they were before it.
 */
export function castBack(roster: Roster, place: RosterPlace, campaign: RosterPlace): Roster {
  let changed = false
  const characters = roster.characters.map((e) => {
    if (!samePlace(e.playing, place)) return e
    changed = true
    return { ...e, playing: campaign }
  })
  return changed ? { characters } : roster
}

/**
 * Keeps a trip's party in the roster, playing here, named `name`: its members the trip's
 * linked members. The trip's party is that roster party from now on.
 */
export function keepParty(
  roster: Roster,
  s: SessionState,
  name: string,
  place: RosterPlace,
  now: string,
): { roster: Roster; session: SessionState } {
  if (!s.party) return { roster, session: s }
  const members = (s.members ?? [])
    .map((m) => m.id)
    .filter((id) => samePlace(rosterEntry(roster, id)?.playing, place))
  const kept = keepPartyInRoster(roster, s.party, name, members, now, place)
  const session = { ...s, partyRef: kept.id, party: { ...s.party, name } }
  return { roster: settleSession(kept.roster, session, place, now), session }
}

/**
 * What the last step did: its journal entries, and those added after it (a table rolled
 * by hand); none before the trip's first step.
 */
export function lastStepEntries(s: SessionState): JournalEntry[] {
  const from = s.lastStep
  if (from === undefined) return []
  return s.journal.filter((e) => Number(e.id.slice(1)) >= from)
}

/**
 * Adds an entry to the journal at the current game time, outside a travel step: user
 * notes, or tables rolled by hand (`source: 'oracle'`, `code: 'ORACLE_ROLL'`).
 */
export function addEntry(
  input: SessionState,
  entry: Omit<JournalEntry, 'id' | 'at' | 'time'> & { time?: number },
  at: string = new Date().toISOString(),
): SessionState {
  const s = copySession(input)
  s.journal.push({ id: `j${s.nextEntry++}`, time: s.travel.time, at, ...entry })
  return s
}

/** What the player did by hand (those present added, taken off or moved), as journal lines. */
export function addHandEntries(
  input: SessionState,
  events: readonly { type: string }[],
  at?: string,
): SessionState {
  let s = input
  for (const { type, ...data } of events) s = addEntry(s, { source: 'user', code: type, data }, at)
  return s
}

/**
 * Table values that the travel engine understands as a check outcome (its effects on the
 * party are applied by the session: `effectsOf`).
 */
export function toOutcome(
  value: Record<string, unknown>,
  /** The system's declared values. */
  declared: Record<string, DayValue> = {},
): CheckOutcome {
  const outcome: CheckOutcome = {}
  const values = Object.fromEntries(
    Object.keys(declared).flatMap((id) => (id in value ? [[id, value[id]]] : [])),
  )
  if (Object.keys(values).length) outcome.values = values
  if (typeof value.weather === 'string') outcome.weather = value.weather
  return outcome
}

/**
 * Values later checks of the same day see: the values the system declares (lost, a
 * modifier…) and the day's weather. Nothing else lasts past its roll, whatever its name.
 */
export function dayVariables(
  value: Record<string, unknown>,
  declared: Record<string, DayValue> = {},
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, v] of Object.entries(value))
    if (key === 'weather' || key in declared) out[key] = v
  return out
}
export * from './creation'
export * from './advance'
export * from './effects'
export * from './journal'
export * from './trip'
export * from './again'
export * from './submaps'
export * from './discovery'
export * from './pieces'
export * from './suggestions'
// The full names of facts (`place.terrain`, `trip.day`…), for hosts that build contexts.
export { FACT_GROUPS, FACT_PATHS, placeIdOf, qualify } from '@open-tabletop/travel-engine'
export * from './party'
export * from './present'
export * from './encounter'
export * from './target'
export * from './places'
export * from './factions'
export * from './clocks'
export * from './world'
export * from './roster'
export * from './usage'
export * from './refs'
