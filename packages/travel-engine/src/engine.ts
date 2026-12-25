import { explain, matches, type Condition, type FailedPair } from '@open-tabletop/conditions'
import type { DiceResult } from '@open-tabletop/dice'
import { findPath, type CellLayout } from '@open-tabletop/hex'
import {
  evaluate,
  lookupIn,
  momentRoller,
  namedPath,
  render,
  type Roller,
} from '@open-tabletop/variables'
import {
  defaultCalendar,
  nextAt,
  nextPartStart,
  type Calendar,
  type CalendarParts,
  type GameTime,
  parseClock,
  type TimeParts,
} from '@open-tabletop/time'
import {
  actionSteps,
  availableActions,
  changeValue,
  isPassable,
  momentsOf,
  isReactionMoment,
  doneOf,
  isHostMoment,
  modeThrough,
  declaredValues,
  isClock,
  CLOCK,
  movingActions,
  paramsOf,
  askedParams,
  ref,
  refId,
  resolveChange,
  DAY_END,
  PLACE_ENTER,
  type ActionStep,
  type Bounds,
  type CheckRule,
  type TravelRules,
  type ActionParam,
} from './rules'
import { FACT_PATHS, placeIdOf, qualify } from './facts'
import { findPartRef, isPartRef, partKey } from './day'

/** Read-only view of the map. Map implements it; a standalone app can fake it. */
/**
 * Read-only view of where a trip goes: places (a map's hexes, the legs of a way, rooms…) and
 * the connections between them. Map implements it from a map; a standalone app can fake it.
 */
export interface TravelWorld {
  /**
   * What the rules see of a place. `water`: the map marks its terrain as water (lake, sea…
   * or one of the user's).
   */
  place(
    id: string,
  ): { terrain?: string; tags?: string[]; water?: boolean; [key: string]: unknown } | null
  /** The places one step from it. */
  neighbors(id: string): string[]
  /** A hint for routes: km between two places, never more than any way between them (0 is fine). */
  distance(a: string, b: string): number
  /** The kinds of the connections between two neighbouring places, e.g. ['road'] or ['river']. */
  connections(a: string, b: string): string[]
  /**
   * The kinds of connection a step crosses without following it (a river whose cell it
   * enters across, where no road, ford or bridge takes it over), e.g. ['river'].
   */
  crossings?(a: string, b: string): string[]
  /**
   * The connection drawn between two neighbouring places, if any (a bridge, a door, a
   * tunnel): its id, kind, tags and values, read as `connection.*` with its state in play.
   */
  connectionOf?(a: string, b: string): Connection | undefined
  /** The km a step from `a` into its neighbour `b` measures, at the map's scale. */
  km(a: string, b: string): number
  /**
   * Whether the step from `a` to `b` skips the places between them (a tunnel, a ferry drawn
   * between far hexes): it goes at its connection's multiplier, not the terrain's.
   */
  far?(a: string, b: string): boolean
  /**
   * For a diagonal step (on a map of squares, to a square touching only at a corner), the two
   * places beside it, which it passes between; undefined for any other step. The system's
   * `travel.diagonals` says whether such steps exist and what they cost.
   */
  diagonal?(a: string, b: string): [string, string] | undefined
  /**
   * The party is about to step into `next`: what lies there is decided now, so that entering
   * reads it (`trip.place-enter` checks). False: nothing fits, and it can't be entered.
   */
  entering?(next: string, from: string): boolean
  /**
   * The place a position is in, for a world whose places may hold several positions (a
   * room's cells): the party walks among positions, and only stepping into another place is
   * entering one. Absent (or the position itself): every position is a place of its own.
   */
  placeOf?(position: string): string
  /** The positions of a place that holds several (a room's cells); undefined for any other. */
  positionsOf?(place: string): string[] | undefined
  /**
   * Whether a route from `from` to `to` can leave a place aside: no best way between them
   * goes through it (a corner reached and left by one way only, as another map with a single
   * way to this one). Routes don't look into it, which saves walking it in thought.
   */
  aside?(place: string, from: string, to: string): boolean
  /** The cells under its places, on a world that can lay pieces (a map). */
  ground?: {
    layout: CellLayout
    /** The cell of `a` a step into its neighbour `b` leaves from (a room's by its door). */
    gate(a: string, b: string): string
    /** The pieces laid here, how many of each. */
    laid: Record<string, number>
    /** The terrains that are a structure's floor here. */
    floors?: string[]
    /** The two cells of each drawn connection (doors, exits): which still lead nowhere. */
    exits?: [string, string][]
  }
}

/** An effect on the connection of the step (`connection.state: open`, `connection.uses: -1`). */
export const CONNECTION_EFFECT = /^connection\.([^.]+)$/

/** A value of a connection changed in play. */
export interface ConnectionChange {
  /** The connection's id (the drawn one the step takes). */
  id: string
  /** What it's called, for the journal: its name, else its kind. */
  name: string
  key: string
  value: unknown
}

/**
 * Changes a value of the connection a step takes (`connection`: its facts, a drawn one with
 * an id), kept in the trip (`connections`), never on the map: a number, or a number written
 * as text, adds to it (`uses: -1`; `'=3'` sets it), anything else sets it (`state: open`).
 * Undefined when the step has no drawn connection, or for its `id` and `kind`.
 */
export function changeConnection(
  travel: { connections?: Record<string, Record<string, unknown>> },
  connection: Record<string, unknown> | undefined,
  key: string,
  change: number | string | boolean,
): ConnectionChange | undefined {
  const id = connection?.id
  if (typeof id !== 'string' || key === 'id' || key === 'kind') return undefined
  const now = travel.connections?.[id]?.[key] ?? connection![key]
  const numeric = typeof change === 'number' || /^=?\s*[+-]?\d+(\.\d+)?$/.test(change as string)
  const value =
    typeof change !== 'boolean' && numeric
      ? changeValue(typeof now === 'number' ? now : Number(now) || 0, change).to
      : change
  travel.connections = {
    ...travel.connections,
    [id]: { ...travel.connections?.[id], [key]: value },
  }
  const name = typeof connection!.name === 'string' ? connection!.name : String(connection!.kind)
  return { id, name, key, value }
}

/** An effect on the connections of a kind leaving the party's place (`place.connections.door.state`). */
export const PLACE_CONNECTION_EFFECT = /^place\.connections\.([^.]+)\.([^.]+)$/

/** A condition of the member acting given or cleared by an effect (`acting.conditions.wounded`). */
const ACTING_CONDITION = /^acting\.conditions\.([^.]+)$/

/** A condition of a character by id given or cleared by an effect (`characters.kael.conditions.wounded`). */
const CHARACTER_CONDITION = /^characters\.([^.]+)\.conditions\.([^.]+)$/

/** An effect on someone's items (`acting.items.sword`, `characters.kael.items.rope.newest.tags`). */
const ITEM_PATH = /(?:^|\.)items\./

/**
 * Changes a value of every connection of a kind leaving the party's place (`around`: the
 * place's `connections` facts, by kind), as `changeConnection` does one: those drawn on
 * the map, with an id. A number adds to each one's own value. Named by a drawn one's id
 * instead of a kind (`place.connections[params.door].state`), only that one.
 */
export function changePlaceConnections(
  travel: { connections?: Record<string, Record<string, unknown>> },
  around: unknown,
  kind: string,
  key: string,
  change: number | string | boolean,
): ConnectionChange[] {
  const facts = (around as Record<string, Record<string, unknown>> | undefined)?.[kind]
  if (!facts) return []
  const one = <T>(v: T | T[]): T | undefined => (Array.isArray(v) ? undefined : v)
  return [facts.id]
    .flat()
    .filter((id): id is string => typeof id === 'string')
    .flatMap((id) => {
      const done = changeConnection(
        travel,
        {
          id,
          kind: one(facts.kind) ?? kind,
          name: one(facts.name) ?? one(facts.kind) ?? kind,
          [key]: one(facts[key]),
        },
        key,
        change,
      )
      return done ? [done] : []
    })
}

/** A connection drawn between two places, as the world gives it. */
export interface Connection {
  id: string
  kind: string
  tags?: string[]
  /** Its values (`key` = `value`), read as `connection.<key>`. */
  [key: string]: unknown
}

export interface PendingCheck {
  id: string
  event: string
  /**
   * Rolled on what a step names (`roll: table.ruins`), not on its check's binding: an
   * opaque reference the host resolves (the event is the same reference).
   */
  resolve?: string
  /** Facts for whoever resolves it (terrain, weather, place…). */
  context: Record<string, unknown>
  /** The check's own effects (`party.stats.fatigue: 1`), applied by whoever resolves it. */
  effects?: Record<string, number | string>
  /** The check says to stop after it, until the player goes on. */
  pause?: boolean
  /**
   * Already rolled and waiting for the player (a pause): resolving it applies this outcome
   * unless another is given.
   */
  rolled?: CheckOutcome
}

/**
 * A check of a moment not decided yet: the checks of one moment are decided one by one, in
 * the rules' order, each just before it's rolled, so its `when` / `unless` see what the
 * ones before it set (today's weather, `lost`…).
 */
export interface QueuedCheck {
  event: string
  /** The moment it came at, when, and on which day of the trip. */
  at: string
  time: GameTime
  day: number
  /**
   * The trip as it was at that moment (the place, the hour, what hit a bound, the action
   * under way…): a day-end check decided after midnight still sees the day that ended.
   */
  context: Record<string, unknown>
  /** The pending check of its moment it waits for. */
  after?: string
  /** What the checks of the moment before it set: values of the day, the weather. */
  set?: Record<string, unknown>
  weather?: string
  when?: unknown
  unless?: unknown
  effects?: Record<string, number | string>
  pause?: boolean
}

export interface CheckOutcome {
  /** Values of the day the system declares (`lost: true`), set by the result. */
  values?: Record<string, unknown>
  weather?: string
  /** Movement multiplier for the rest of the day (e.g. 0.5 when foraging). */
  speed?: number
}

/**
 * What a trip has done so far, for the trip panel and for conditions and tables
 * (`trip.places`, `trip.km`, `trip.hours`, `trip.taken.camp`, `trip.checks`,
 * `trip.spent.party.items.ration`, `trip.gained.party.values.food`).
 */
export interface TripTotals {
  /** Places entered (`trip.places`). */
  places: number
  /** Km of the steps into them (`trip.km`). */
  km: number
  /** Minutes marched (`trip.hours`). */
  marched: number
  /** Times each of the system's actions was taken, by the player or by itself. */
  taken: Record<string, number>
  /** Checks that came up. */
  checks: number
  /**
   * How much effects took from each of the party's values and items, and added to them, by
   * full name (`party.values.food`, `party.items.ration`; hand edits don't count).
   */
  spent: Record<string, number>
  gained: Record<string, number>
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * The place a check was queued at, with its own sheet as the host keeps it now (`placeSheets`,
 * by id): what the checks before it at the same moment set there. Nothing when it has no id
 * or no sheet kept.
 */
function placeNow(place: unknown, sheets: unknown): Record<string, unknown> {
  if (!isRecord(place) || typeof place.id !== 'string' || !isRecord(sheets)) return {}
  const sheet = sheets[place.id]
  if (!isRecord(sheet)) return {}
  return {
    place: {
      ...place,
      ...(sheet.values !== undefined && { values: sheet.values }),
      ...(sheet.conditions !== undefined && { conditions: sheet.conditions }),
    },
  }
}

/** The value at a dotted path of nested records (`party.items.ration.count`). */
function lookupPath(facts: Record<string, unknown>, path: string): unknown {
  let at: unknown = facts
  for (const key of path.split('.')) {
    if (!isRecord(at)) return undefined
    at = at[key]
  }
  return at
}

/** A copy with `value` at a dotted path, the records on the way copied (or made). */
function setPath(
  facts: Record<string, unknown>,
  path: string,
  value: unknown,
): Record<string, unknown> {
  const [key, ...rest] = path.split('.')
  if (!rest.length) return { ...facts, [key]: value }
  const inner = isRecord(facts[key]) ? facts[key] : {}
  return { ...facts, [key]: setPath(inner, rest.join('.'), value) }
}

/** Numbers by full name as nested records (`party.items.ration` → `{ party: { items: … } }`). */
function nested(flat: Record<string, number>): Record<string, unknown> {
  // Built in place, each record made once: read at every check, with many names kept.
  const out: Record<string, unknown> = {}
  for (const [path, n] of Object.entries(flat)) {
    const keys = path.split('.')
    let at = out
    for (const key of keys.slice(0, -1)) {
      if (!isRecord(at[key])) at[key] = {}
      at = at[key] as Record<string, unknown>
    }
    at[keys[keys.length - 1]] = n
  }
  return out
}

/** A trip that has done nothing yet. */
export const noTotals = (): TripTotals => ({
  places: 0,
  km: 0,
  marched: 0,
  taken: {},
  checks: 0,
  spent: {},
  gained: {},
})

/** Counts a change of the party's in the trip's totals (spent when it went down, gained when up). */
export function tallyChange(
  travel: { totals?: TripTotals },
  /** Its full name: `party.values.food`, `party.items.ration`. */
  id: string,
  from: number,
  to: number,
): void {
  if (to === from) return
  const totals = (travel.totals ??= noTotals())
  const key = to < from ? 'spent' : 'gained'
  totals[key] = { ...totals[key], [id]: (totals[key][id] ?? 0) + Math.abs(to - from) }
}

export interface TravelState {
  time: GameTime
  /** The place the party is in. */
  location: string
  /**
   * Where in it the party stands, in a place that holds several positions (a room's cells):
   * the route and every step start here. Absent: at the place itself.
   */
  at?: string
  destination?: string
  /** Planned positions from the party's ([0]) to the destination. */
  route?: string[]
  mode: string
  /** Older trips: the party's supplies (the host moves them to the party's sheet). */
  resources?: Record<string, number>
  /** Older trips kept the party's fatigue here; it's a stat of the system now (migrated). */
  fatigue?: number
  weather?: string
  /** Minutes already spent towards route[1]. */
  progress: number
  /** Calendar day the daily counters belong to. */
  day: number
  travelledToday: number
  /**
   * A moment whose clocks and parts beginning haven't happened yet: a new trip's start.
   * They happen as the trip next marches or waits, that same day (before it, as dawn's
   * checks did, the party may take actions).
   */
  momentsDue?: GameTime
  /** Older trips: dawn's checks done today (read as `momentsDue` when false). */
  dayChecksDone?: boolean
  /** Today's values the system declares (`lost: true`): what they block is blocked. */
  today?: Record<string, unknown>
  /** The day before's declared values (false when unset), read as `yesterday.<id>`. */
  yesterday?: Record<string, unknown>
  /**
   * The values that hit a bound today (`below`: an effect would have taken them under their
   * `min`; `above`: over their `max`), by full name (`party.values.food`); conditions read
   * them as `trip.below` / `trip.above`.
   */
  reached?: { below?: string[]; above?: string[] }
  /** Older trips: the day whose supplies an `eat: day` step ate (read as that action done). */
  ate?: { day: number; short: boolean }
  /** Older trips: being lost was built in (read as `today.lost` / `yesterday.lost`). */
  lostToday?: boolean
  lostYesterday?: boolean
  speedToday?: number
  /** The day the trip started (`tripDay` counts from it; absent in older trips). */
  firstDay?: number
  /**
   * What changed in the connections drawn on the way, by id, while playing (`state: open`,
   * `uses: 2`): read as `connection.<key>` over the map's values, set by effects.
   */
  connections?: Record<string, Record<string, unknown>>
  /** Times the party has been in each place this trip, the one it starts in included. */
  visits?: Record<string, number>
  /** The system's own actions done today (for `oncePerDay`). */
  actionsToday?: string[]
  /**
   * What the trip's rolls in conditions and effects (`'{{1d20}}'`) are seeded with, with the
   * day, place and moment (see `momentRolls`); older trips have none.
   */
  seed?: string
  /** What the trip has done so far (absent in older trips: counted from then on). */
  totals?: TripTotals
  /**
   * A move under way that stopped before it was done (a check came up, the host asked for
   * one place at a time, the moment it was given came): going on (`travel`) continues it, then
   * the rest of the steps of the actions it was part of. Taking another action or waiting
   * drops it.
   */
  moving?: MoveUnderWay
  /**
   * A step that stopped the trip for the player (`pause:`, `ask:`): nothing moves the trip
   * on until they go on (`resume`), and then the rest of what it stopped (`moving`) goes on.
   */
  waiting?: Waiting
  pendingChecks: PendingCheck[]
  /** Checks of a moment waiting for the one before them to be resolved (`after`). */
  queuedChecks?: QueuedCheck[]
  nextCheckId: number
}

/**
 * One action along a move under way: its id, its parameters, the step to go on with once
 * the move is done (`next`), and the facts of the moment that took it.
 */
export interface MoveFrame {
  action: string
  params?: Record<string, unknown>
  next: number
  facts?: Record<string, unknown>
  /** The parameters given with the action (`with:`): an `ask:` of theirs isn't asked. */
  given?: string[]
  /**
   * The step `next` let time pass and stopped on the way (something came up): it goes on
   * until this time, not from the start again.
   */
  until?: GameTime
  /**
   * The step `next` is a `do:` with `each:` stopped on the way (the action it took for one of
   * them waits for the player): the ones it still takes that action for, after that one.
   */
  each?: unknown[]
  /** What hit a bound during the action so far (`trip.below` / `trip.above`), past midnight. */
  below?: string[]
  above?: string[]
}

/**
 * A move under way: the actions it's part of, innermost first, and the places left. Or,
 * `held`, actions stopped at a step for the player (`pause:`, `ask:`): the innermost goes
 * on from its next step, with no move to finish first.
 */
export interface MoveUnderWay {
  frames: MoveFrame[]
  /** Places still to go (absent: to the destination). */
  left?: number
  /** Stopped at a step (`pause:`, `ask:`), not in a move. */
  held?: true
  /** What else was stopped by then, to go on with after this (a move the pause stopped). */
  then?: MoveUnderWay
  /**
   * The checks of the moment that took these actions by themselves (`on:`), decided once
   * they're done: a moment's actions come before its checks, even when they wait.
   */
  line?: QueuedCheck[]
}

/** A step waiting for the player (`pause:`, `ask:`). */
export interface Waiting {
  /** The action whose step it is. */
  action: string
  /** `pause:`: what it says, as written (several languages) with its `{{…}}` read. */
  text?: string | Record<string, string>
  /** `ask:`: the parameter of the action the player chooses. */
  ask?: string
  /** What it may be, for a parameter whose choices come from the trip (`from: present.ids`). */
  choices?: string[]
  /** Its parameter's `meet:`: the player may bring someone new as the answer (the host's). */
  meet?: true
  /**
   * What its `detail:` says beside each choice, by the choice's id, as written (several
   * languages) with its `{{…}}` read for that one (`candidate`).
   */
  details?: Record<string, string | Record<string, string>>
  /** A parameter several are chosen of (`most:`): how many at most and at least. */
  most?: number
  least?: number
  /** With `most`, those chosen so far (`{ type: 'choose' }`), in the order they were. */
  chosen?: string[]
  time: GameTime
}

export type StopReason =
  | 'destination'
  | 'place'
  /** Older trips: night fell, or the day's marching hours were spent. */
  | 'nightfall'
  | 'day-limit'
  /** Older journals: the system's rule for marching didn't hold. */
  | 'march'
  /** The moving action's conditions (`action`: its id) don't hold now. */
  | 'conditions'
  | 'check'
  | 'blocked'
  /** A declared value blocks travel (`value` says which: lost…). */
  | 'value'
  /** Older trips' reason for being lost. */
  | 'lost'
  | 'no-route'
  | 'weather'
  /** A wait reached its moment. */
  | 'waited'
  /** A step stopped the trip for the player (`pause:`, `ask:`). */
  | 'held'
  /** Night fell on a wait and the party can't take the night's action (`because` says why). */
  | 'camp'

export type TravelEvent =
  | { type: 'DAY_STARTED'; day: number }
  /** Time jumped without being lived (`skip`): how long, and how many days on. */
  | { type: 'TIME_SKIPPED'; minutes: number; days: number; time: GameTime }
  | { type: 'ROUTE_PLANNED'; route: string[]; strategy: RouteStrategy }
  | { type: 'NO_ROUTE'; to: string }
  | {
      type: 'PLACE_ENTERED'
      place: string
      time: GameTime
      /** Its terrain, and the kind of connection the step took, if any. */
      terrain?: string
      via?: string
      /** Where in it the party stepped, in a place of several positions (a cell of a room). */
      at?: string
    }
  /** The party stepped to another position of its place (`at`: a cell of its room). */
  | { type: 'STEPPED_INSIDE'; at: string; time: GameTime }
  | { type: 'CHECK_REQUIRED'; check: PendingCheck; time: GameTime }
  /** A moment some check or action names came (`at`): its actions and checks are looked at. */
  | { type: 'MOMENT_REACHED'; at: string; time: GameTime }
  /**
   * An action of the moment (`at`) the system takes for each member (`for: party.members`):
   * the host takes it for each, one acting after another (`{ type: 'action', id, on: at }`).
   */
  | { type: 'ACTION_FOR_EACH'; action: string; at: string; time: GameTime }
  /** A check of the moment didn't come up: its `when` or `unless`, and the pairs that decided it. */
  | {
      type: 'CHECK_SKIPPED'
      event: string
      at: string
      condition: 'when' | 'unless' | 'needs'
      failed: FailedPair[]
      time: GameTime
    }
  | { type: 'CHECK_RESOLVED'; id: string; outcome: CheckOutcome }
  | { type: 'DESTINATION_REACHED'; place: string; time: GameTime }
  | { type: 'ROUTE_BLOCKED'; from: string; to: string }
  | {
      type: 'TRAVEL_STOPPED'
      reason: StopReason
      time: GameTime
      value?: string
      /** With `value`: who has it, when it's a member's condition (the host's `party.blocked`). */
      who?: string
      /** With `value`: the way of travelling it blocks, when it blocks only that (`modes.horse`). */
      mode?: string
      /**
       * With `conditions`: the action whose move stopped; with `camp` (older journals): the
       * night's action, which the party couldn't take (`because`).
       */
      action?: string
      because?: Unavailable
    }
  /**
   * An effect would have taken a value past its bound (`party.values.food` under its
   * `min`): it stopped at `value`.
   */
  | {
      type: 'LIMIT_REACHED'
      path: string
      limit: 'min' | 'max'
      value: number
      time: GameTime
    }
  | { type: 'ACTION_UNAVAILABLE'; action: string; because?: Unavailable }
  /** A step's `by:` (as written) names nobody the trip knows: its action isn't taken. */
  | { type: 'ACTION_NOBODY'; action: string; by: string; time: GameTime }
  /** A `say:` step: a line of the system's own, its `{{…}}` read (in every language written). */
  | { type: 'SAID'; action: string; text: string | Record<string, string>; time: GameTime }
  /**
   * A `do:` step naming something of the world (`do: world.turn`): the host's to do, as it
   * applies `world.…` effects (the engine doesn't know the world).
   */
  | { type: 'WORLD_DO'; action: string; do: string; time: GameTime }
  /** A step stopped the trip for the player (`pause:`, `ask:`). */
  | { type: 'HELD'; waiting: Waiting; time: GameTime }
  /** The player went on from a step that stopped the trip (`choice`: what an `ask:` got). */
  | {
      type: 'RESUMED'
      action: string
      ask?: string
      choice?: string | string[]
      /** Nothing chosen (an `optional` parameter): the action ended there. */
      none?: true
      time: GameTime
    }
  /** A `travel.mode` step changed the way of travelling. */
  | { type: 'MODE_CHANGED'; action: string; from: string; mode: string; time: GameTime }
  /**
   * The party couldn't take the halt's action (`travel.halt`; `because` says why): the time
   * passes without it until it can march.
   */
  | { type: 'HALT_WITHOUT'; action: string; because: Unavailable; time: GameTime }
  /** Older journals: the night passed without the night's action. */
  | { type: 'NIGHT_WITHOUT'; action: string; because: Unavailable; time: GameTime }
  /** An action's step changes the party (applied by whoever keeps the party's values). */
  | { type: 'EFFECTS'; action: string; effects: Record<string, number | string>; time: GameTime }
  /** A step changed a value of the connection ahead or just crossed (`connection.state: open`). */
  | ({ type: 'CONNECTION_CHANGED'; time: GameTime } & ConnectionChange)
  /**
   * `checks`: how many of its checks came up here (0: nothing to roll, e.g. foraging on
   * hills); `on`: the moment or action that took it by itself (`on:` in the rules).
   */
  | {
      type: 'ACTION_TAKEN'
      action: string
      time: GameTime
      minutes: number
      checks: number
      place: string
      terrain?: string
      on?: string
      /** Taken by another than whoever acts (a step's `by:`): that one's id. */
      by?: string
      /** What it was taken with (`with`: a foe's card clicked, a choice on its button). */
      params?: Record<string, unknown>
      /** The dice its own `when` / `unless` rolled to let it be taken (`'{{2d6}}'`), each die. */
      rolled?: DiceResult[]
    }

  /** How a fight tells an action taken, once its steps are done (its `told:`, read then). */
  | { type: 'ACTION_TOLD'; action: string; text: string | Record<string, string>; time: GameTime }

type StoppedEvent = Extract<TravelEvent, { type: 'TRAVEL_STOPPED' }>

/**
 * Why an action (or travelling) can't be done now: the system turns it off, a declared
 * value blocks it (`lost`), it was done today (`oncePerDay`), or its `when` / `unless`.
 */
export type Unavailable =
  | { off: true }
  /** A value of the day blocks it, or a member's condition (`who` has it). */
  | { value: string; who?: string }
  | { once: true }
  /**
   * A parameter it asks for (`ask:`) lists nothing to choose now (`from:` and `where:`): no
   * door at hand, nobody here. `nothing` is the parameter's id.
   */
  | { nothing: string }
  /**
   * Its `when` doesn't hold, or its `unless` does: `failed` says which pairs, with what
   * they read and asked (the UI words it).
   */
  | { condition: 'when' | 'unless' | 'needs'; failed?: FailedPair[] }
  /** The trip is paused on a check (its event): it must be resolved first (Continue). */
  | { pending: string }
  /** A step of this action stopped the trip for the player (`pause:`, `ask:`). */
  | { held: string }

export type RouteStrategy = 'shortest' | 'fastest'

export type TravelAction =
  | { type: 'setDestination'; place: string; strategy?: RouteStrategy }
  /**
   * Goes on: the move under way (`moving`), else the way the trip goes on by itself
   * (`travel.onward`, once). With `by` (a moment), the trip goes on by itself until then:
   * it moves while the system's way on lets it, waits (with the system's halt) until it can
   * again, and waits where it ends up once the route is done. With `until: 'place'`, a move
   * stops at each place it enters, still under way (for hosts that discover place by place).
   */
  | { type: 'travel'; until?: 'place' | 'destination'; by?: GameTime }
  | { type: 'advanceTime'; minutes: number }
  /**
   * Waits where the party is until a moment, living it: the checks and actions of the
   * moments on the way, the system's halt. Stops early when a check is pending.
   */
  | { type: 'wait'; until: GameTime }
  /**
   * Jumps to a moment without living it: the party is there as it was, nothing on the way
   * happens (no moments, no halts), and a new day starts clean.
   */
  | { type: 'skip'; until: GameTime }
  /**
   * Waits for the next march: lets today's go by (while the party could march, it waits on
   * until it can't), then until the system's march lets it again, living the moments on
   * the way and the halt (camp…). Three days at most.
   */
  | { type: 'waitForMarch' }
  /**
   * One of the system's actions (`actions.<id>` in the rules), e.g. march, camp or forage,
   * with the values of its parameters (`with`). With `minutes`, a length chosen by hand
   * replaces the time its steps pass; with `until: 'place'`, as for `travel`.
   */
  | {
      type: 'action'
      id: string
      with?: Record<string, unknown>
      minutes?: number
      until?: 'place' | 'destination'
      /**
       * Taken as the moment it's on (`on:`) takes it, by itself: the host plays so an
       * action due for each member (`ACTION_FOR_EACH`), with each one acting.
       */
      on?: string
      /**
       * Of an action that rolls again (`reroll:`), which of its steps: those after it (what it
       * costs, by default) or those before it (`before`: what it gives the roll played again,
       * done by the host before playing the step again).
       */
      part?: 'before'
    }
  /**
   * Steps the party to another position of its place (a cell of its room), by the way
   * there inside it: each step's time passes (the system's `travel.insideStep`, else as any
   * step), living the moments on the way; no place is entered. A connection that can't be
   * crossed (a locked door inside) stops it at its side. The route it was on is planned
   * again from there.
   */
  | { type: 'step'; to: string }
  | { type: 'setMode'; mode: string }
  | { type: 'setWeather'; weather: string | undefined }
  | { type: 'resolveCheck'; id: string; outcome?: CheckOutcome }
  /**
   * Goes on from a step that stopped the trip (`pause:`, `ask:` with the player's `choice`):
   * the rest of what it stopped goes on at once, unless a check still waits; or, with no
   * step waiting, the rest of an action its checks held, once they're resolved. `until:
   * 'place'` as for `travel`.
   */
  | {
      type: 'resume'
      /** What's chosen; several (`most:`), as a list: absent, those chosen so far. */
      choice?: string | number | readonly (string | number)[]
      /**
       * Nothing chosen, for a parameter that may be left (`optional`): the action ends there,
       * its steps after it undone.
       */
      none?: true
      until?: 'place' | 'destination'
    }
  /**
   * While a step asks to choose several (`most:`): one more chosen, or no longer, when it
   * was. Past how many, the one chosen first is let go. `resume` goes on with them.
   */
  | { type: 'choose'; choice: string | number }
  /**
   * A moment of the world the host says came (`world.clocks.<id>.full`): the actions and
   * checks that name it (`on:` / `at:`) happen now, as at any moment.
   */
  | { type: 'moment'; at: string }
  /**
   * Rolls something the host resolves now (`table.wolf-turn`), as a step's `roll:` would:
   * a check pending until the host resolves it, seeing `facts` besides the trip's.
   */
  | { type: 'roll'; resolve: string; facts?: Record<string, unknown> }

/**
 * What the host knows that conditions may read besides the trip's facts: the party's
 * stats, today's values, `yesterday` (the session passes `tripContext`). `party.blocked`
 * says what else is blocked and by what (`{ travel: { value: 'wounded', who: 'kael' } }`).
 */
export type HostFacts = Record<string, unknown>

/**
 * What the host does as an action's steps change what it keeps that the engine can't work
 * out itself (an item given, its tags changed): told each step's effects as they're applied,
 * it gives back, when `refresh` asks, what it sees then (its `acting`, `characters` and
 * `party`), so the steps after it see the thing just given.
 */
export type SeeEffects = (
  effects: Record<string, number | string>,
  refresh: boolean,
) => HostFacts | undefined

export interface TravelEngine {
  apply(
    state: TravelState,
    action: TravelAction,
    facts?: HostFacts,
    host?: { see?: SeeEffects },
  ): { state: TravelState; events: TravelEvent[] }
  /**
   * What can't be done now and why: `travel`, every action by id and each way of travelling
   * as `mode.<id>` (absent: available).
   */
  availability(state: TravelState, facts?: HostFacts): Record<string, Unavailable>
  /** What conditions and tables see now where the party is (the host's facts included). */
  context(state: TravelState, facts?: HostFacts): Record<string, unknown>
  /** Minutes to step from `a` to its neighbor `b` in the given state (Infinity if impossible). */
  stepMinutes(state: TravelState, a: string, b: string): number
  /**
   * Whether every connection between `a` and `b` can be crossed now (their kinds'
   * `passable`, seeing their state in the trip), whatever the land: a shut door, a hidden path.
   */
  connectionOpen(state: TravelState, a: string, b: string): boolean
  plan(state: TravelState, to: string, strategy?: RouteStrategy): string[] | null
}

export function initialTravelState(init: {
  location: string
  mode: string
  time?: GameTime
  calendar?: Calendar
  /** Seeds the trip's rolls in conditions and effects (any text; the host picks one). */
  seed?: string
}): TravelState {
  const time = init.time ?? 0
  return {
    time,
    location: init.location,
    mode: init.mode,
    progress: 0,
    day: (init.calendar ?? defaultCalendar).describe(time).day,
    firstDay: (init.calendar ?? defaultCalendar).describe(time).day,
    visits: { [init.location]: 1 },
    travelledToday: 0,
    momentsDue: time,
    totals: noTotals(),
    pendingChecks: [],
    nextCheckId: 1,
    ...(init.seed !== undefined && { seed: init.seed }),
  }
}

/**
 * The rolls a trip's conditions and effects make (`gte: '{{1d20}}'`), fixed for a moment:
 * the same dice give the same total all through the same day, place and moment (a moment
 * such as `place-enter`, or the action being taken), however many times they're read, so
 * what's available, the route and the checks don't change when they're looked at again.
 */
export function momentRolls(
  state: Pick<TravelState, 'seed' | 'day' | 'location'>,
  place: string = state.location,
  moment = '',
  onRoll?: (result: DiceResult) => void,
): Roller {
  return momentRoller(`${state.seed ?? ''}|${state.day}|${place}|${moment}`, onRoll)
}

/**
 * Older trips in today's shape: the built-in `lost` as `today.lost` / `yesterday.lost`,
 * and dawn's checks not done yet as the moments of now still to happen (`momentsDue`).
 */
export function upgradeTravelState(state: TravelState): TravelState {
  let out = state
  if ('lostToday' in out || 'lostYesterday' in out) {
    const { lostToday, lostYesterday, ...rest } = out
    out = {
      ...rest,
      ...(lostToday && { today: { ...rest.today, lost: true } }),
      ...(lostYesterday !== undefined && { yesterday: { ...rest.yesterday, lost: lostYesterday } }),
    }
  }
  if ('dayChecksDone' in out) {
    // Older trips said whether dawn's checks were done; their moments of now are owed only if not.
    const { dayChecksDone, ...rest } = out
    delete rest.momentsDue
    out = { ...rest, ...(dayChecksDone === false && { momentsDue: rest.time }) }
  }
  // Older trips' pending checks saw their moment by its short name (`hex-enter`, `camp`).
  const full = (m: unknown) => {
    if (
      typeof m !== 'string' ||
      CLOCK.test(m) ||
      (/^(trip|time|actions)\./.test(m) && m !== 'trip.place-enter')
    )
      return m
    if (m === 'hex-enter' || m === 'trip.place-enter') return PLACE_ENTER
    if (m === 'day-end') return DAY_END
    return m.includes('.') ? `time.${m}` : ref('actions', m)
  }
  if (out.pendingChecks?.some((c) => full(c.context?.moment) !== c.context?.moment))
    out = {
      ...out,
      pendingChecks: out.pendingChecks.map((c) => ({
        ...c,
        context: { ...c.context, moment: full(c.context?.moment) },
      })),
    }
  return out
}

/**
 * What a calendar of the system's own says about now, for tables and checks: `month`,
 * `year`, `weekday`, `moons` (each moon's phase: `moons.pale: full`) and `holidays`.
 */
export function calendarFacts(parts: TimeParts | CalendarParts): Record<string, unknown> {
  if (!('month' in parts)) return {}
  return {
    month: parts.month.id,
    monthDay: parts.month.day,
    year: parts.year,
    ...(parts.weekday && { weekday: parts.weekday.id }),
    moons: Object.fromEntries(parts.moons.map((m) => [m.id, m.phase])),
    holidays: parts.holidays.map((h) => h.id),
  }
}

/** What a step waiting for a choice may be given: its own choices, or those the trip listed. */
const offered = (
  param: Pick<ActionParam, 'choices'> | undefined,
  waiting: Pick<Waiting, 'choices'>,
): (string | number)[] =>
  param?.choices
    ?.map((c) => (typeof c === 'object' ? c.id : c))
    .filter((c) => !waiting.choices || waiting.choices.includes(String(c))) ??
  waiting.choices ??
  []

/**
 * What choosing one of those a step asks for does: several (`most:`), one more chosen or no
 * longer; just one, the trip goes on with it.
 */
export const chooseOne = (waiting: Waiting, choice: string | number): TravelAction =>
  waiting.most !== undefined && waiting.most > 1
    ? { type: 'choose', choice }
    : { type: 'resume', choice }

/** Whether as many as a step needs at least are chosen so far (`most:`, `least:`). */
export const enoughChosen = (waiting: Waiting): boolean =>
  (waiting.chosen?.length ?? 0) >= (waiting.least ?? 1)

/**
 * How many a parameter chooses (`most:`, `least:`), worked out now: whole, never below none,
 * nor at least more than at most or than there are.
 */
function howManyOf(
  param: Pick<ActionParam, 'most' | 'least'>,
  read: (value: unknown) => unknown,
  there: number,
): { most: number; least: number; chosen?: string[] } {
  const whole = (value: unknown) => Math.max(0, Math.floor(Number(read(value)) || 0))
  const most = Math.min(whole(param.most), there)
  return { most, least: Math.min(param.least === undefined ? 1 : whole(param.least), most) }
}

/** Whether the trip waits for the player: a check pending, or a step (`pause:`, `ask:`). */
/** What a step adds to a route's cost besides its own, to prefer fewer steps among equals. */
const STEP_TIE = 1e-6

/** How many steps in a row a move takes with no time passing and no place entered, at most. */
const STILL_STEPS = 10_000

const halted = (state: TravelState): boolean => state.pendingChecks.length > 0 || !!state.waiting
/** Why the trip waits for the player, as a move's stop. */
const haltReason = (state: TravelState): StopReason =>
  state.pendingChecks.length ? 'check' : 'held'
/**
 * The world as a system's rules walk it: on a map of squares, a diagonal step only when the
 * system has them (`travel.diagonals`), measuring its cost in steps along a side.
 */
function rulesWorld(world: TravelWorld, rules: TravelRules): TravelWorld {
  const diagonal = world.diagonal
  if (!diagonal) return world
  const cost = rules.travel.diagonals
  return {
    ...world,
    neighbors: (id) => world.neighbors(id).filter((n) => cost !== undefined || !diagonal(id, n)),
    km: (a, b) => world.km(a, b) * (diagonal(a, b) ? (cost ?? 1) : 1),
  }
}

/** What `first` holds, then `later` (what was stopped after it). */
const chain = (first: MoveUnderWay, later: MoveUnderWay): MoveUnderWay => ({
  ...first,
  then: first.then ? chain(first.then, later) : later,
})

/**
 * Every action and number the host keeps at 0, so `trip.taken.rite: 0` holds: made once for
 * each list of ids (an engine is made for each step; a system may keep hundreds of numbers).
 */
const zerosKept = new Map<string, Record<string, number>>()
function zeros(ids: string[]): Record<string, number> {
  const key = ids.join('|')
  let made = zerosKept.get(key)
  if (!made) {
    made = Object.fromEntries(ids.map((id) => [id, 0]))
    if (zerosKept.size > 50) zerosKept.clear()
    zerosKept.set(key, made)
  }
  return made
}

/** The totals of the numbers kept, nested, for the same ones and totals made once. */
const totalsKept = new Map<string, Record<string, unknown>>()
function nestedTotals(
  ids: string[],
  none: Record<string, number>,
  flat: Record<string, number>,
  key: string,
): Record<string, unknown> {
  const full = `${ids.join('|')}#${key}`
  let made = totalsKept.get(full)
  if (!made) {
    made = nested({ ...none, ...flat })
    if (totalsKept.size > 200) totalsKept.clear()
    totalsKept.set(full, made)
  }
  return made
}

/**
 * A number the host keeps (`kept`): its bounds, where conditions read it (`read`), and its
 * bounds written as other values, as the trip reads them (`maxRead: '{{party.values.cap}}'`).
 */
export interface KeptBounds extends Bounds {
  read?: string
  minRead?: string
  maxRead?: string
}

export function createTravelEngine(options: {
  world: TravelWorld
  rules: TravelRules
  calendar?: Calendar
  /**
   * The bounds of the party's stats (the host keeps them): an action's effects on a stat
   * stop there, and later steps see `below` / `above` (and the stat's new value).
   */
  stats?: Record<string, Bounds>
  /**
   * The other numbers the host keeps that steps change (the party sheet's values, the
   * party's items), by the effect's full name (`party.values.food`, `party.items.ration`),
   * with their bounds and where conditions read them (`read`: `party.items.ration.count`;
   * absent, the name itself): later steps see them changed, and `below` / `above`. The host
   * applies them for real from the event. Each is in `trip.spent` / `trip.gained` from 0.
   */
  kept?: Record<string, KeptBounds>
  /**
   * Moments the host hears besides those the rules name (what ends a character's condition):
   * reaching one is told (`MOMENT_REACHED`).
   */
  moments?: readonly string[]
  /**
   * The choices a parameter lists that the host knows and the engine doesn't (`from:
   * items.<catalogue>`: a catalogue's entries, each read as `item.*` against `where`, and
   * those whose own requirements don't hold for the one acting left out). Undefined: not
   * the host's; the engine reads `from` in what the trip sees.
   */
  listChoices?: (
    from: string,
    where: Condition | undefined,
    seen: Record<string, unknown>,
  ) => string[] | undefined
  /**
   * The dice an action's steps roll in what they change (`effects: { …: '-{{1d3}}' }`,
   * `travel.advance: '{{1d2}}'`), when the host gives them (the player's own roll): the total,
   * or undefined for the engine to roll it. It may throw to stop the step until the player
   * rolls (the host plays the action again with the totals given).
   */
  stepDice?: (dice: string, action: string) => number | undefined
}): TravelEngine {
  const rules = options.rules
  const world = rulesWorld(options.world, rules)
  const calendar = options.calendar ?? defaultCalendar
  const actions = availableActions(rules)
  /** The calendar's divisions of the day (meals, watches…). */
  const divisions = calendar.divisions ?? []
  /** A clock (`'06:00'`) or a part (`time.part.night`: when it starts) as minutes of the day. */
  const clockOf = (at: string): number | undefined =>
    isPartRef(at) ? findPartRef(divisions, at)?.part.from : parseClock(at)
  /** What the party does when it can't march (`travel.halt`, by the action's id), and from when. */
  const halt = rules.travel.halt && {
    ...rules.travel.halt,
    do: refId('actions', rules.travel.halt.do) ?? rules.travel.halt.do,
  }
  const haltAt = halt && clockOf(halt.at)
  /** How the trip goes on by itself (`travel.onward`): an action (by its id) and its parameters. */
  const onward = rules.travel.onward && {
    ...rules.travel.onward,
    do: refId('actions', rules.travel.onward.do) ?? rules.travel.onward.do,
  }
  /** What a value blocks to stop every move: moving on (`travel.move`) and the way of travelling. */
  const MOVE = 'travel.move'
  const modeRef = (mode: string) => ref('modes', mode)
  /** The actions that move the party (a `travel.move` step, theirs or another's they take). */
  const movers = new Set(movingActions(rules))
  /**
   * Where moves stop besides their own end, for this order: at each place entered (still
   * under way), at a moment (`by`).
   */
  let cap: { placeByPlace: boolean; by: GameTime } = { placeByPlace: false, by: Infinity }
  /** The hour each part starts, as a number: `system.<division>.<part>`. */
  const partHours = Object.fromEntries(
    divisions.map((d) => [d.id, Object.fromEntries(d.parts.map((p) => [p.id, p.from / 60]))]),
  )
  const values = declaredValues(rules)
  const kept = options.kept ?? {}
  /** Actions the system takes by itself, by the moment or action they follow. */
  const triggered = new Map<string, string[]>()
  for (const [id, def] of Object.entries(actions.all))
    for (const moment of momentsOf(def.on))
      triggered.set(moment, [...(triggered.get(moment) ?? []), id])
  /** The moments some check or action names: reaching one is told (`MOMENT_REACHED`). */
  const named = new Set([
    ...triggered.keys(),
    ...((rules.checks ?? []) as CheckRule[]).flatMap((c) => momentsOf(c.at)),
    ...(options.moments ?? []),
  ])
  /** A declared value holds while it's set to anything but false. */
  const holds = (v: unknown) => v !== undefined && v !== null && v !== false
  /**
   * Whether a condition holds where it's read, its rolls fixed for the moment: the place it
   * reads (`place`), and the moment (`moment`, else the one given: the action, `march`…).
   */
  const test = (
    state: TravelState,
    condition: Condition | undefined,
    seen: Record<string, unknown>,
    moment?: string,
  ): boolean => matches(condition, qualify(seen), { roller: rollsOf(state, seen, moment) })
  /**
   * Why a thing's `when` / `unless` stops it, if they do: which one, and the pairs that
   * decided it, read as `test` reads them.
   */
  const conditionStop = (
    state: TravelState,
    def: { when?: unknown; unless?: unknown; needs?: unknown },
    seen: Record<string, unknown>,
    moment?: string,
    onRoll?: (result: DiceResult) => void,
  ): { condition: 'when' | 'unless' | 'needs'; failed: FailedPair[] } | undefined => {
    const roller = rollsOf(state, seen, moment, onRoll)
    const context = qualify(seen)
    const when = def.when as Condition | undefined
    const unless = def.unless as Condition | undefined
    if (when && !matches(when, context, { roller }))
      return { condition: 'when', failed: explain(when, context, { roller }) }
    if (unless && matches(unless, context, { roller }))
      return { condition: 'unless', failed: explain({ not: unless }, context, { roller }) }
    const needs = def.needs as Condition | undefined
    if (needs && !matches(needs, context, { roller }))
      return { condition: 'needs', failed: explain(needs, context, { roller }) }
    return undefined
  }
  /** The rolls of what an action's steps change: the host's (`stepDice`), else the moment's. */
  const stepRolls = (state: TravelState, seen: Record<string, unknown>, id: string): Roller => {
    const moment = rollsOf(state, seen, id)
    const given = options.stepDice
    return given ? (dice) => given(dice.trim(), id) ?? moment(dice) : moment
  }
  const rollsOf = (
    state: TravelState,
    seen: Record<string, unknown>,
    moment?: string,
    onRoll?: (result: DiceResult) => void,
  ) =>
    momentRolls(
      state,
      placeIdOf(seen) ?? state.location,
      typeof seen.moment === 'string' ? seen.moment : moment,
      onRoll,
    )
  /**
   * What blocks `what` (`travel.move`, `actions.<id>`, `modes.<id>`) now, if anything: a value of the
   * day the system declares, or what the host says blocks it (`party.blocked`: a member's
   * condition, with who has it).
   */
  const blocker = (
    state: TravelState,
    what: string,
    facts: HostFacts = hostFacts,
  ): { value: string; who?: string } | undefined => {
    const value = Object.entries(values).find(
      ([id, v]) => v.blocks?.includes(what) && holds(state.today?.[id]),
    )?.[0]
    if (value) return { value }
    const party = facts.party as { blocked?: Record<string, unknown> } | undefined
    const held = party?.blocked?.[what] as { value?: unknown; who?: unknown } | undefined
    if (typeof held?.value !== 'string') return undefined
    return { value: held.value, ...(typeof held.who === 'string' && { who: held.who }) }
  }

  /**
   * What stops any move now: a value that blocks moving on, or one that blocks the way the party
   * is travelling (`mode` says which).
   */
  const moveBlocker = (
    state: TravelState,
  ): { value: string; who?: string; mode?: string } | undefined => {
    const way = blocker(state, modeRef(state.mode))
    return blocker(state, MOVE) ?? (way && { ...way, mode: state.mode })
  }

  /**
   * The moment as conditions read it: the season, the day, the hour (`14.5` is 14:30), the
   * calendar's divisions of the day, and the system's marching hours.
   */
  const clockFacts = (state: TravelState): Record<string, unknown> => {
    const parts = calendar.describe(state.time)
    return {
      season: parts.season,
      day: state.day,
      hour: parts.hour + parts.minute / 60,
      ...(parts.watch !== undefined && { watch: parts.watch }),
      // The divisions of the day by their own names too (`meal`), unless one is a fact's.
      ...Object.fromEntries(
        Object.entries(parts.divisions ?? {}).filter(
          ([id]) => !(id in FACT_PATHS) || FACT_PATHS[id] === `time.${id}`,
        ),
      ),
      hoursPerDay: rules.travel.hoursPerDay,
      // What it is in each division (`time.meal: elevenses`) and its parts' tags.
      time: { ...parts.divisions, tags: parts.tags ?? [] },
      // When each part starts (`system.meal.dinner`: 18).
      system: partHours,
    }
  }
  /** The place a position is in (a room, for its cells), or the position itself. */
  const placeOf = (position: string): string => world.placeOf?.(position) ?? position
  /** Where the party stands: its position in its place, or the place itself. */
  const here = (state: TravelState): string => state.at ?? state.location
  /**
   * What conditions read of a place. With the trip (`state`), the connections leaving it by
   * kind (`place.connections.door`), each with its values and state in play, those of several
   * of a kind together: a value they share as it is, values that differ as a list.
   */
  const placeFacts = (
    id: string,
    state?: TravelState,
    /** What the host keeps of each place (`placeSheets`), by id: read with it. */
    sheets: unknown = hostFacts.placeSheets,
  ): Record<string, unknown> => {
    const place = world.place(id)
    const own = isRecord(sheets) && isRecord(sheets[id]) ? sheets[id] : undefined
    return {
      ...place,
      ...own,
      id,
      terrain: place?.terrain,
      tags: place?.tags ?? [],
      water: !!place?.water,
      ...(state && { connections: connectionsAround(state, id) }),
      // Where in it the party stands (a cell of its room): its own facts and values.
      ...(state?.at !== undefined &&
        id === state.location && { at: { ...world.place(state.at), id: state.at } }),
    }
  }
  const connectionsAround = (
    state: TravelState,
    id: string,
  ): Record<string, Record<string, unknown>> => {
    const byKind: Record<string, Record<string, unknown>[]> = {}
    // Those at hand, by kind: touching where the party stands (every one, in a place of one
    // position).
    const near: Record<string, Set<string>> = {}
    // A place of several positions (a room): those leaving any of them, and those between
    // two of them (a door inside), once.
    const positions = world.positionsOf?.(id) ?? [id]
    const at = id === state.location && positions.length > 1 ? here(state) : undefined
    const walked = new Set<string>()
    for (const p of positions)
      for (const n of world.neighbors(p)) {
        if (walked.has(`${n}|${p}`)) continue
        walked.add(`${p}|${n}`)
        const drawn = world.connectionOf?.(p, n)
        const close = positions.length === 1 || p === at || n === at
        for (const kind of world.connections(p, n)) {
          ;(byKind[kind] ??= []).push(
            drawn?.kind === kind
              ? { ...drawn, tags: drawn.tags ?? [], ...state.connections?.[drawn.id] }
              : { kind, tags: [] },
          )
          if (close && drawn?.kind === kind) (near[kind] ??= new Set()).add(drawn.id)
        }
      }
    const kinds = Object.entries(byKind).map(([kind, all]) => {
      const merged: Record<string, unknown> = {}
      for (const key of new Set(all.flatMap((c) => Object.keys(c)))) {
        const values = [...new Set(all.flatMap((c) => [c[key]].flat()))].filter(
          (v) => v !== undefined,
        )
        merged[key] = key === 'tags' || values.length > 1 ? values : values[0]
      }
      // Those drawn, by id, always a list: a parameter chooses one (`from: …door.ids`).
      const ids = [...new Set(all.flatMap((c) => (typeof c.id === 'string' ? [c.id] : [])))]
      return [kind, { ...merged, kind, ids, near: [...(near[kind] ?? [])] }] as const
    })
    // Each one drawn by its id too, with its own values and state in play, read and changed
    // alone (`place.connections[params.door].state`).
    const drawn = Object.values(byKind)
      .flat()
      .flatMap((c) => (typeof c.id === 'string' && !(c.id in byKind) ? [[c.id, c] as const] : []))
    return Object.fromEntries([...drawn, ...kinds])
  }
  /** The neighbours of a place together: every terrain, tag and region among them. */
  const aroundFacts = (id: string): Record<string, unknown> => {
    type Place = NonNullable<ReturnType<TravelWorld['place']>>
    const places = world.neighbors(id).flatMap((n): Place[] => {
      const place = world.place(n)
      return place ? [place] : []
    })
    const all = (pick: (p: Place) => unknown) => [
      ...new Set(places.flatMap((p) => [pick(p)].flat().filter((v) => v !== undefined))),
    ]
    return {
      terrain: all((p) => p.terrain),
      tags: all((p) => p.tags ?? []),
      region: all((p) => p.region),
      water: places.some((p) => p.water),
    }
  }

  /**
   * The connection of a step as conditions read it (`connection.kind`, `connection.tags`,
   * `connection.state`…): the one drawn there with its values and what changed in play,
   * else the kind of road or river followed; undefined off them.
   */
  const connectionFacts = (
    state: TravelState,
    a: string,
    b: string,
  ): Record<string, unknown> | undefined => {
    const drawn = world.connectionOf?.(a, b)
    if (drawn) return { ...drawn, tags: drawn.tags ?? [], ...state.connections?.[drawn.id] }
    const kind = world.connections(a, b)[0]
    return kind === undefined ? undefined : { kind, tags: [] }
  }

  /**
   * What a way of travelling's "only through" and a terrain's `passable` see when stepping
   * from `a` into `b`: the place entered (everything the map knows of it), the roads or
   * rivers of the step, the mode, the weather, the calendar (season, moons…) and today's
   * values. Light on purpose: route planning asks it for many places.
   */
  const throughContext = (state: TravelState, a: string, b: string): Record<string, unknown> => {
    const place = world.place(b)
    const date = calendar.describe(state.time)
    return {
      ...state.today,
      today: { ...state.today },
      ...calendarFacts(date),
      season: date.season,
      ...place,
      place: placeFacts(b, state),
      terrain: place?.terrain,
      water: !!place?.water,
      tags: place?.tags ?? [],
      connections: world.connections(a, b),
      crossing: crossed(a, b),
      connection: connectionFacts(state, a, b),
      mode: state.mode,
      weather: state.weather,
    }
  }

  /** The kinds of connection the step crosses without following them (`trip.crossing`). */
  const crossed = (a: string, b: string): string[] => world.crossings?.(a, b) ?? []

  /** What a step's connections and crossings say: each kind's rule, and each crossing's. */
  const stepRules = (a: string, b: string) => [
    ...world.connections(a, b).map((k) => rules.connections?.[k]),
    ...crossed(a, b).map((k) => rules.connections?.[k]?.crossing),
  ]

  const connectionOpen = (state: TravelState, a: string, b: string): boolean =>
    stepRules(a, b).every((rule) =>
      isPassable(rule?.passable, () => qualify(throughContext(state, a, b)), momentRolls(state, b)),
    )

  /**
   * Each step's multiplier while a route is searched, the state unchanged meanwhile: a
   * diagonal step reads its corners' too, and they're steps of the search themselves.
   */
  let planning: { state: TravelState; known: Map<string, number> } | undefined

  /** Terrain/connection multiplier for entering `b` from `a` (0 or Infinity-safe). */
  const multiplier = (
    state: TravelState,
    a: string,
    b: string,
    /** Connections that can't be crossed now are crossed anyway (planning up to a shut door). */
    shutToo = false,
  ): number => {
    if (planning?.state !== state) return stepMultiplier(state, a, b, shutToo)
    const key = `${a}>${b}${shutToo ? '!' : ''}`
    let known = planning.known.get(key)
    if (known === undefined) planning.known.set(key, (known = stepMultiplier(state, a, b, shutToo)))
    return known
  }

  const stepMultiplier = (state: TravelState, a: string, b: string, shutToo: boolean): number => {
    const mode = rules.modes[state.mode]
    const place = world.place(b)
    if (!mode || !place) return 0
    const terrain = place.terrain
    // A terrain's own rule wins; water places without one follow the `water` rule.
    const terrainRule =
      (terrain ? rules.terrains[terrain] : undefined) ?? (place.water ? rules.water : undefined)
    const through = modeThrough(mode)
    if (through) {
      // "Only through" where its condition holds: there, even closed terrains are open to it.
      if (!test(state, through, throughContext(state, a, b))) return 0
    } else if (
      !isPassable(
        terrainRule?.passable,
        () => qualify(throughContext(state, a, b)),
        momentRolls(state, b),
      )
    )
      return 0
    // A diagonal step doesn't pass a corner whose squares beside it can't be entered (or are
    // behind a wall), unless the system lets it (`travel.cutCorners`).
    const beside = world.diagonal?.(a, b)
    if (
      beside &&
      !rules.travel.cutCorners &&
      beside.some((s) => !world.neighbors(a).includes(s) || multiplier(state, a, s) <= 0)
    )
      return 0
    // A kind of connection the step takes that can't be crossed now (a locked door) stops it.
    const kinds = world.connections(a, b)
    if (!shutToo && !connectionOpen(state, a, b)) return 0
    const edgeMultipliers = kinds
      .map((e) => rules.connections?.[e]?.multiplier)
      .filter((m): m is number => m !== undefined)
    // Roads and similar connections replace the terrain penalty; a connection between far
    // places crosses none of the land between, so it goes at its own (1 if it has none).
    if (edgeMultipliers.length) return Math.max(...edgeMultipliers)
    if (world.far?.(a, b)) return 1
    return terrainRule?.multiplier ?? rules.defaultTerrain?.multiplier ?? 1
  }

  /**
   * Today's pace where the party is (`at`, else where it stands): the weather's, where its
   * `when` / `unless` hold on that place, times what today's actions changed.
   */
  const dayFactor = (state: TravelState, at: string = here(state)): number => {
    const rule = state.weather ? rules.weather?.[state.weather] : undefined
    const applies =
      rule?.speed !== undefined &&
      (!(rule.when || rule.unless) ||
        isPassable(
          { when: rule.when, unless: rule.unless },
          () => qualify(throughContext(state, at, at)),
          momentRolls(state, at),
        ))
    return (applies ? rule!.speed! : 1) * (state.speedToday ?? 1)
  }

  /**
   * How long a step takes at today's normal pace: the way of travelling's time a step
   * (`minutes`) or its distance a day over the step's km, slowed by the terrain or sped by a
   * road, plus the `extra` minutes of its connection (a ford's hour; the longest of the step's)
   * or of what it crosses (a river waded).
   */
  const baseMinutes = (state: TravelState, a: string, b: string, shutToo = false): number => {
    const mode = rules.modes[state.mode]
    const m = multiplier(state, a, b, shutToo)
    if (!mode || m <= 0) return Infinity
    const extra = Math.max(0, ...stepRules(a, b).map((rule) => rule?.extra ?? 0))
    // A diagonal step takes its cost in steps along a side (`travel.diagonals`); none without.
    const diagonal = !!world.diagonal?.(a, b)
    if (diagonal && rules.travel.diagonals === undefined) return Infinity
    const steps = diagonal ? rules.travel.diagonals! : 1
    // A step inside a place of several positions (across a room) takes the system's own time.
    const insideStep = rules.travel.insideStep
    if (insideStep !== undefined && placeOf(a) === placeOf(b) && world.positionsOf?.(placeOf(a)))
      return insideStep * steps + extra
    if (mode.minutes !== undefined) return (mode.minutes * steps) / m + extra
    const kmPerHour = mode.kmPerDay! / rules.travel.hoursPerDay
    return (world.km(a, b) / (kmPerHour * m)) * 60 + extra
  }

  const stepMinutes = (state: TravelState, a: string, b: string): number => {
    const factor = dayFactor(state, a)
    return factor <= 0 ? Infinity : baseMinutes(state, a, b) / factor
  }

  const plan = (
    state: TravelState,
    to: string,
    strategy: RouteStrategy = 'fastest',
    /** Only by positions of the party's place (a way across its room). */
    inside = false,
  ): string[] | null => {
    const mode = rules.modes[state.mode]
    if (!mode) return null
    // Admissible heuristic for "fastest": the km left at the best possible speed anywhere.
    const best = Math.max(
      rules.defaultTerrain?.multiplier ?? 1,
      ...Object.values(rules.terrains).map((t) => t.multiplier ?? 1),
      rules.water?.multiplier ?? 0,
      ...Object.values(rules.connections ?? {}).map((e) => e.multiplier ?? 0),
    )
    // A time a step that isn't a distance (a turn a step) can be shorter than any guess from
    // the km left: no guess then.
    const minPerKm =
      mode.minutes !== undefined || rules.travel.insideStep !== undefined
        ? 0
        : 60 / ((mode.kmPerDay! / rules.travel.hoursPerDay) * best)
    // A place that holds several positions (a room) is reached at any of them.
    const positions = world.positionsOf?.(to)
    const from = here(state)
    const search = (shutToo: boolean) =>
      findPath<string>(from, to, {
        neighbors: inside
          ? (a) => world.neighbors(a).filter((b) => placeOf(b) === state.location)
          : world.aside
            ? (a) => world.neighbors(a).filter((b) => !world.aside!(b, from, to))
            : world.neighbors,
        ...(positions && { isGoal: (a: string) => a === to || positions.includes(a) }),
        cost: (a, b) => {
          const minutes = baseMinutes(state, a, b, shutToo)
          if (!Number.isFinite(minutes)) return Infinity
          // A hair a step: of ways that cost the same (steps that take no time, across a
          // room), the one of fewest steps, so planning again on the way never turns back.
          return (strategy === 'shortest' ? world.km(a, b) : minutes) + STEP_TIE
        },
        heuristic: (a, b) => world.distance(a, b) * (strategy === 'shortest' ? 1 : minPerKm),
      })
    // No way round a connection that can't be crossed now (a locked door): the route goes up
    // to it, where the move stops (`ROUTE_BLOCKED`) and what's ahead reads it.
    const outer = planning
    planning = { state, known: new Map() }
    try {
      return (search(false) ?? search(true))?.path ?? null
    } finally {
      planning = outer
    }
  }

  /**
   * What checks see of the place the party stands in, the stretch and the trip so far: the
   * costly part, which the clock alone doesn't change.
   */
  const standingFacts = (state: TravelState, [a, b]: string[] = [], facts: HostFacts = {}) => {
    const stretch: [string, string] | undefined =
      a && b ? [a, b] : state.route?.[1] ? [here(state), state.route[1]] : undefined
    return {
      place: world.place(state.location),
      placeFacts: placeFacts(state.location, state, facts.placeSheets ?? hostFacts.placeSheets),
      connections: stretch ? world.connections(...stretch) : [],
      crossing: stretch ? crossed(...stretch) : [],
      connection: stretch && connectionFacts(state, ...stretch),
      around: aroundFacts(state.location),
      trip: tripTotals(state),
    }
  }

  /**
   * What checks see. `connections` are the kinds of the stretch the check is about: the one just
   * walked when entering a place, the one ahead at dawn or in camp.
   */
  const checkContext = (
    state: TravelState,
    stretchGiven: string[] = [],
    facts: HostFacts = {},
    /** What the clock alone doesn't change, read once for many moments of one move. */
    standing = standingFacts(state, stretchGiven, facts),
  ): Record<string, unknown> => {
    const { place } = standing
    const host = facts.party as Record<string, unknown> | undefined
    // The places' own the host keeps are read with each place, never by themselves.
    const rest = { ...facts }
    delete rest.placeSheets
    return {
      ...rest,
      ...state.today,
      ...calendarFacts(calendar.describe(state.time)),
      // Everything the map knows about the place (fields, region…), then the travel facts.
      ...place,
      place: standing.placeFacts,
      terrain: place?.terrain,
      tags: place?.tags ?? [],
      // The stretch given (the one just walked entering a place), or else the one ahead.
      connections: standing.connections,
      crossing: standing.crossing,
      // The connection of that stretch: a drawn one with its values and state, or the road.
      connection: standing.connection,
      weather: state.weather,
      mode: state.mode,
      ...clockFacts(state),
      // Where the party stands among its neighbours: their terrains, tags and regions.
      around: standing.around,
      // How the day and the trip go.
      marched: state.travelledToday / 60,
      doneToday: state.actionsToday ?? [],
      routeLeft: state.route ? Math.max(0, state.route.length - 1) : 0,
      arrived:
        !!state.destination &&
        (state.destination === here(state) || state.destination === state.location),
      ...(state.firstDay !== undefined && { tripDay: state.day - state.firstDay + 1 }),
      visits: state.visits?.[state.location] ?? 0,
      // What the trip has done so far (only by its full names: `trip.km`…).
      trip: standing.trip,
      // Today's values (the host's, then the declared ones), and the day before's.
      today: { ...(facts.today as object | undefined), ...state.today },
      yesterday: { ...(facts.yesterday as object | undefined), ...state.yesterday },
      // What hit a bound today.
      below: state.reached?.below ?? [],
      above: state.reached?.above ?? [],
      // What the engine knows of the party (the host adds its stats, values and items).
      party: { ...host, mode: state.mode },
    }
  }

  const takenIds = Object.keys(actions.all)
  const keptIds = Object.keys(kept)
  const keptZeros = zeros(keptIds)
  /**
   * What was spent (or gained), every number kept and nested: read at every check and seldom
   * changed, so made again only when it is.
   */
  const numbersNow = () => {
    let last: { key: string; made: Record<string, unknown> } | undefined
    return (flat: Record<string, number>) => {
      const key = JSON.stringify(flat)
      if (last?.key !== key) last = { key, made: nestedTotals(keptIds, keptZeros, flat, key) }
      return last.made
    }
  }
  const spentNow = numbersNow()
  const gainedNow = numbersNow()
  /** Times each action was taken, every one at 0 until it is: made again only when it changes. */
  const takenNow = (() => {
    const none = zeros(takenIds)
    let last: { key: string; made: Record<string, number> } | undefined
    return (taken: Record<string, number>) => {
      const key = JSON.stringify(taken)
      if (last?.key !== key) last = { key, made: { ...none, ...taken } }
      return last.made
    }
  })()
  /**
   * The trip's totals as conditions read them: `trip.km`, `trip.hours`, `trip.taken.camp`,
   * `trip.spent.party.items.ration`… (each of the system's actions and of the numbers the
   * host keeps, 0 until it counts).
   */
  const tripTotals = (state: TravelState): Record<string, unknown> => {
    const totals = state.totals ?? noTotals()
    return {
      places: totals.places,
      km: totals.km,
      hours: totals.marched / 60,
      taken: takenNow(totals.taken),
      checks: totals.checks,
      spent: spentNow(totals.spent),
      gained: gainedNow(totals.gained),
    }
  }
  /** The trip's totals, to count in (older trips start them now). */
  const totalsOf = (state: TravelState): TripTotals => (state.totals ??= noTotals())

  /** Facts of the current action or step (the host's, given to `apply`). */
  let hostFacts: HostFacts = {}
  /** The host's port for what effects change in what it keeps (`apply`'s `host.see`). */
  let seeing: SeeEffects | undefined

  /** The characters the host told of (`characters.<id>`: the members, those present). */
  const charactersNow = (): Record<string, unknown> =>
    isRecord(hostFacts.characters) ? hostFacts.characters : {}

  /**
   * Whoever acts in an action taken by another (a step's `by:`, kept in its facts as `by`):
   * that one's facts as they are now, read as `acting`. Nothing for any other action.
   */
  const actingBy = (facts?: Record<string, unknown>): Record<string, unknown> => {
    const by = facts?.by
    if (typeof by !== 'string') return {}
    const one = charactersNow()[by]
    return isRecord(one) ? { acting: one } : {}
  }

  /**
   * Who a step's `by:` names, read in its context: a role's holder or a character
   * (`roles.guide`, `characters.kael`: their `id`), a parameter's choice (`params.patient`),
   * a variable giving an id. Undefined when it names nobody the trip knows.
   */
  const whoIs = (written: string, context: Record<string, unknown>): string | undefined => {
    const param = refId('params', written)
    const params = isRecord(context.params) ? context.params : {}
    const read =
      param !== undefined
        ? params[param]
        : /^(?:roles|characters)\.[^.[\]]+$/.test(written)
          ? lookupPath(context, `${written}.id`)
          : evaluate(written, lookupIn(qualify(context)))
    const id = typeof read === 'string' || typeof read === 'number' ? String(read) : ''
    return id && isRecord(charactersNow()[id]) ? id : undefined
  }

  /**
   * An action's effects as written, for the one it's taken by (`by:`): what they do to whoever
   * acts (`acting.…`) is done to that character (`characters.<id>.…`). As they are otherwise.
   */
  const byWhom = (
    effects: Record<string, number | string>,
    facts?: Record<string, unknown>,
  ): Record<string, number | string> => {
    const by = facts?.by
    if (typeof by !== 'string') return effects
    return Object.fromEntries(
      Object.entries(effects).map(([path, change]) => [
        path.replace(/^acting(?=[.[])/, `characters.${by}`),
        change,
      ]),
    )
  }

  const schedule = (
    state: TravelState,
    at: string,
    events: TravelEvent[],
    from?: string,
    facts: Record<string, unknown> = {},
    /** A check event rolled now by a step (`roll:`), whatever its `at`. */
    event?: string,
    /** Something else a step rolls now (`roll: table.ruins`), resolved by the host. */
    resolve?: string,
  ): number => {
    const next = state.route?.[1]
    const stretch = from ? [from, here(state)] : next ? [here(state), next] : []
    /** An action of the moment that waits (for its roll, a check, the player). */
    let held: MoveUnderWay | undefined
    // Entering a place, the one left (`from.terrain`, `from.region`…) and the stretch walked.
    const left = from ? { from: placeFacts(placeOf(from)) } : {}
    if (!event) {
      if (named.has(at)) events.push({ type: 'MOMENT_REACHED', at, time: state.time })
      // The actions the system takes at this moment come first (their checks too), seeing
      // what its checks see.
      const walked = from
        ? {
            ...left,
            connections: world.connections(from, here(state)),
            // Kept with the moment when it waits: only when the step crossed something.
            ...(crossed(from, here(state)).length && {
              crossing: crossed(from, here(state)),
            }),
            connection: connectionFacts(state, from, here(state)),
          }
        : {}
      for (const id of triggered.get(at) ?? []) {
        // For each member: the host takes it, with each acting.
        if (actions.all[id].for === 'party.members') {
          events.push({ type: 'ACTION_FOR_EACH', action: id, at, time: state.time })
          continue
        }
        const still = takeAction(state, id, events, {
          on: at,
          facts: { ...facts, ...walked, moment: at },
          quiet: true,
        })
        if (still) held = still
      }
    }
    // Conditions (and the tables) see which moment it is: a check may come at several.
    const context = {
      ...checkContext(state, stretch),
      ...left,
      ...facts,
      ...actingBy(facts),
      moment: at,
    }
    if (resolve) {
      const check: PendingCheck = {
        id: `c${state.nextCheckId++}`,
        event: resolve,
        resolve,
        context,
      }
      state.pendingChecks.push(check)
      totalsOf(state).checks++
      events.push({ type: 'CHECK_REQUIRED', check, time: state.time })
      return 1
    }
    // Decided one by one, in the rules' order (`decide`).
    const line: QueuedCheck[] = []
    for (const rule of (rules.checks ?? []) as CheckRule[]) {
      if (event ? rule.event !== event : !momentsOf(rule.at).includes(at)) continue
      line.push({
        event: rule.event,
        at,
        time: state.time,
        day: state.day,
        context,
        ...(rule.when !== undefined && { when: rule.when }),
        ...(rule.unless !== undefined && { unless: rule.unless }),
        ...(rule.effects && { effects: rule.effects }),
        ...(rule.pause && { pause: true }),
      })
    }
    // An action of the moment waits: its checks are decided once it's done.
    if (held && line.length) {
      held.line = [...(held.line ?? []), ...line]
      return line.length
    }
    // Those that came up now, and those still in line (they may yet).
    return decide(state, line, events)
  }

  /**
   * The checks of one moment, decided in order: each one's `when` / `unless` read as it comes,
   * with what the checks before it set. One that comes up is pending; the rest wait in line
   * for it (`after`) and are decided once it's resolved. Returns how many came up or wait.
   */
  const decide = (state: TravelState, line: QueuedCheck[], events: TravelEvent[]): number => {
    let count = 0
    while (line.length) {
      const next = line.shift()!
      // The trip as it was at the moment, with what the checks before it set, and the
      // party as it is now.
      const set = next.set ?? {}
      const context: Record<string, unknown> = {
        ...next.context,
        ...set,
        ...(next.weather !== undefined && { weather: next.weather }),
        today: { ...(next.context.today as object), ...set },
        party: { ...(next.context.party as object), ...(hostFacts.party as object) },
      }
      // Conditions also see the host's facts (stats, today's values); the check keeps the
      // trip's own (the host adds its facts again when resolving it).
      const host = hostFacts.party as Record<string, unknown> | undefined
      const seen = {
        ...hostFacts,
        ...context,
        today: { ...(hostFacts.today as object | undefined), ...(context.today as object) },
        yesterday: {
          ...(hostFacts.yesterday as object | undefined),
          ...(context.yesterday as object),
        },
        party: { ...host, ...(context.party as object) },
        // The place's own sheet as it is now (what the checks before it set there), over the
        // place as it was at the moment.
        ...placeNow(context.place, hostFacts.placeSheets),
      }
      const then = { ...state, day: next.day }
      const stop = conditionStop(then, next, seen)
      if (stop) {
        events.push({
          type: 'CHECK_SKIPPED',
          event: next.event,
          at: next.at,
          ...stop,
          time: next.time,
        })
        continue
      }
      const check: PendingCheck = {
        id: `c${state.nextCheckId++}`,
        event: next.event,
        context,
        ...(next.effects && { effects: next.effects }),
        ...(next.pause && { pause: true }),
      }
      state.pendingChecks.push(check)
      totalsOf(state).checks++
      events.push({ type: 'CHECK_REQUIRED', check, time: next.time })
      count++
      if (line.length)
        state.queuedChecks = [
          ...(state.queuedChecks ?? []),
          ...line.map((q) => ({ ...q, after: check.id })),
        ]
      return count + line.length
    }
    return count
  }

  /**
   * The moments of the day a check (`at`) or an action (`on`) names: parts of the
   * calendar's day and clocks.
   */
  const namedParts = [
    ...new Set([
      ...((rules.checks ?? []) as CheckRule[]).flatMap((c) => momentsOf(c.at)),
      ...Object.values(actions.all).flatMap((a) => momentsOf(a.on)),
      ...(options.moments ?? []),
    ]),
  ].filter((at) => isClock(at) || findPartRef(divisions, at))
  /** When a named moment comes next after `time`: a part's start or a clock. */
  const nextOf = (time: GameTime, at: string): GameTime | undefined =>
    isClock(at) ? nextAt(calendar, time + 1, at) : nextPartStart(calendar, time, partKey(at))
  /** The next moment after `time` a named part begins, and which (several may at once). */
  const nextNamed = (time: GameTime): { time: GameTime; refs: string[] } | undefined => {
    let next: { time: GameTime; refs: string[] } | undefined
    for (const ref of namedParts) {
      const at = nextOf(time, ref)
      if (at === undefined || (next && at > next.time)) continue
      next =
        next && at === next.time
          ? { time: at, refs: [...next.refs, ref] }
          : { time: at, refs: [ref] }
    }
    return next
  }
  /**
   * Time passes up to `to`: each named part that begins on the way has its moment (its
   * actions, then its checks), in order, the day changing as it goes.
   */
  /**
   * Time passes until `to`, moment by moment. With `stop`, it stops at a moment where
   * something comes up (a check, a step waiting for the player) and says so: what the time
   * brings is lived in order, the rest of the time after it.
   */
  const passTo = (
    state: TravelState,
    to: GameTime,
    events: TravelEvent[],
    stop = false,
  ): boolean => {
    const came = () => stop && (!!state.waiting || state.pendingChecks.length > pending)
    const pending = state.pendingChecks.length
    for (let guard = 0; guard < 1000; guard++) {
      const next = nextNamed(state.time)
      if (!next || next.time > to) break
      state.time = next.time
      syncDay(state, events)
      for (const ref of next.refs) schedule(state, ref, events, undefined, doingFacts())
      if (came() && state.time < to) return true
    }
    if (state.time < to) state.time = to
    syncDay(state, events)
    return came() && state.time < to
  }

  /** Whether the day is being changed (actions at day-end may pass time themselves). */
  let syncing = false

  /**
   * Starts a new day when the calendar day changed. Each day that ended, whatever passed
   * the time (camping, resting, waiting), ends with the system's day-end actions and
   * checks, seeing whether the day ended in camp; then the daily counters reset.
   */
  const syncDay = (state: TravelState, events: TravelEvent[]): void => {
    if (syncing) return
    const { day } = calendar.describe(state.time)
    if (day <= state.day) return
    syncing = true
    try {
      const now = state.time
      for (let d = state.day; d < day; d++) {
        // The day ends at midnight (or now, if the day changed by hand).
        state.time = Math.min(now, calendar.at(d + 1, '00:00'))
        schedule(state, DAY_END, events, undefined, doingFacts())
        state.time = Math.max(now, state.time)
        state.day = d + 1
        state.travelledToday = 0
        // Today's declared values become yesterday's (false if unset); a new day starts clean.
        state.yesterday = Object.fromEntries(
          Object.keys(values).map((id) => [
            id,
            holds(state.today?.[id]) ? state.today![id] : false,
          ]),
        )
        delete state.today
        delete state.reached
        state.speedToday = undefined
        delete state.actionsToday
        // What the host said of the day that ended (its values, the trip's too) is the
        // day before's now: later moments of this order see a clean day, as the host will.
        const ended = hostFacts.today as Record<string, unknown> | undefined
        if (ended) {
          const next: HostFacts = { ...hostFacts, today: {}, yesterday: { ...ended } }
          for (const [key, value] of Object.entries(ended))
            if (next[key] === value) delete next[key]
          hostFacts = next
        }
      }
      events.push({ type: 'DAY_STARTED', day: state.day })
    } finally {
      syncing = false
    }
  }

  /**
   * Why a move of action `id` can't go on at `time`, having moved `marched` minutes today
   * (undefined: it can): a value that blocks the action, or its `when` / `unless`.
   */
  const moveStop = (
    state: TravelState,
    time: GameTime,
    marched: number,
    id: string,
    params: Record<string, unknown> | undefined,
    /** What checks see that the clock doesn't change, when read minute by minute. */
    standing?: ReturnType<typeof standingFacts>,
  ): Omit<StoppedEvent, 'type' | 'time'> | undefined => {
    const now = { ...state, time, travelledToday: marched }
    const value = blocker(now, ref('actions', id))
    if (value) return { reason: 'value', ...value }
    const def = actions.all[id]
    if (!def) return { reason: 'conditions', action: id }
    const seen = { ...checkContext(now, [], hostFacts, standing), params: paramsOf(def, params) }
    const because = conditionStop(now, def, seen, id)
    return because && { reason: 'conditions', action: id, because }
  }

  /** Every part of the calendar's day, as `<division>.<part>`. */
  const allParts = divisions.flatMap((d) => d.parts.map((p) => `${d.id}.${p.id}`))

  /** What stops any move now, whatever the action: a value, the way of travelling, the weather. */
  const travelBlocked = (state: TravelState): boolean =>
    !!blocker(state, MOVE) || !!blocker(state, modeRef(state.mode)) || dayFactor(state) <= 0

  /** Whether the trip can go on by itself at `time`: its way on (`travel.onward`) can be taken. */
  const canGoOn = (state: TravelState, time: GameTime): boolean => {
    if (!onward || travelBlocked(state)) return false
    const def = actions.all[onward.do]
    return !unavailable({ ...state, time }, onward.do, hostFacts, {
      params: paramsOf(def, onward.with),
    })
  }

  /**
   * The next moment after `time` something may change while the party waits: a moment a
   * check or action names, the start of any part of the day, the halt, midnight.
   */
  const nextBoundary = (time: GameTime): GameTime =>
    Math.min(
      calendar.at(calendar.describe(time).day + 1, 0),
      nextNamed(time)?.time ?? Infinity,
      ...allParts.map((ref) => nextPartStart(calendar, time, ref) ?? Infinity),
      haltAt === undefined ? Infinity : nextAt(calendar, time + 1, haltAt),
    )

  /**
   * Waits until the trip can go on by itself again (or `by`), moment by moment, living
   * them: the halt is taken on the way. Undefined once it can; else why it stopped (a
   * check, `by`).
   */
  const untilOnward = (
    state: TravelState,
    by: GameTime,
    events: TravelEvent[],
  ): StoppedEvent | undefined => {
    const stopAt = (reason: StopReason): StoppedEvent => ({
      type: 'TRAVEL_STOPPED',
      reason,
      time: state.time,
    })
    for (let guard = 0; guard < 10000; guard++) {
      syncDay(state, events)
      if (halted(state)) return stopAt(haltReason(state))
      if (state.time >= by) return stopAt('waited')
      if (canGoOn(state, state.time)) return undefined
      const boundary = Math.min(by, nextBoundary(state.time))
      // Up to it, the way on may hold again minute by minute (`time.hour: { gte: 6.5 }`);
      // what blocks it otherwise (values, weather) only changes at a moment.
      let next = boundary
      if (onward && !travelBlocked(state)) {
        next = state.time + 1
        while (next < boundary && !canGoOn(state, next)) next++
      }
      const waited = quietly(events, () => wait(state, Math.min(next, boundary), events))
      if (waited?.reason !== 'waited') return waited ?? stopAt('waited')
    }
    return stopAt('waited')
  }

  /**
   * Moves the party along its route while time passes, as the step `travel.move` of action
   * `id` (with its parameters): minute by minute while the action's conditions hold, up to
   * the destination or `left` places. Returns the places still to go when the move stops
   * before it's done (a check came up, one place at a time, the moment of the order: it's
   * still under way); undefined when it's over (got there, its conditions or a value, the
   * weather or the way stopped it). Says why it stopped (`TRAVEL_STOPPED`).
   */
  const move = (
    state: TravelState,
    id: string,
    params: Record<string, unknown> | undefined,
    left: number | undefined,
    events: TravelEvent[],
  ): { left?: number } | undefined => {
    const stop = (reason: StopReason): undefined =>
      void events.push({ type: 'TRAVEL_STOPPED', reason, time: state.time })
    const stopWith = (why: Omit<StoppedEvent, 'type' | 'time'>): undefined =>
      void events.push({ type: 'TRAVEL_STOPPED', ...why, time: state.time })
    const suspend = (reason: StopReason) => {
      stop(reason)
      return left === undefined ? {} : { left }
    }
    const by = cap.by
    syncDay(state, events)
    if (halted(state)) return suspend(haltReason(state))
    if (!state.route || state.route.length < 2) {
      if (state.destination && state.destination === here(state))
        events.push({ type: 'DESTINATION_REACHED', place: state.destination, time: state.time })
      return stop(state.route ? 'destination' : 'no-route')
    }
    // A value that blocks moving on, or the way the party is travelling (`modes.horse`).
    const blocked = moveBlocker(state)
    if (blocked) return stopWith({ reason: 'value', ...blocked })
    if (dayFactor(state) <= 0) return stop('weather')

    // Steps that take no time and enter nothing (across a room, by a system that counts time
    // by room) are counted: a route that never ends that way stops.
    let still = 0
    for (;;) {
      const began = state.time
      const next = state.route[1]
      if (!next) {
        events.push({ type: 'DESTINATION_REACHED', place: here(state), time: state.time })
        return stop('destination')
      }
      const cost = stepMinutes(state, here(state), next)
      if (!Number.isFinite(cost)) {
        events.push({ type: 'ROUTE_BLOCKED', from: here(state), to: next })
        return stop('blocked')
      }
      if (state.time >= by) return suspend('waited')
      const why = moveStop(state, state.time, state.travelledToday, id, params)
      if (why) return stopWith(why)
      // Move minute by minute while the action's conditions hold, up to the next place, the
      // moment asked for, a moment the system names or midnight (a new day).
      // Already past it (the way got faster since: better weather…): the place is entered now.
      const reach = state.time + Math.max(0, cost - state.progress)
      const midnight = calendar.at(state.day + 1, 0)
      let end = Math.min(by, midnight, reach)
      // A moment a check or action names: it comes on the way.
      const part = nextNamed(state.time)
      if (part) end = Math.min(end, part.time)
      let time = state.time + 1
      // Minute by minute only the clock moves: where the party stands is read once.
      const standing = time < end ? standingFacts(state, [], hostFacts) : undefined
      while (
        time < end &&
        !moveStop(state, time, state.travelledToday + time - state.time, id, params, standing)
      )
        time++
      const marched = Math.min(time, end) - state.time
      state.time += marched
      state.travelledToday += marched
      totalsOf(state).marched += marched
      // Moved up to the place's moment, the place is reached: minutes add up with decimals, and
      // a sliver left short of the cost (less than the clock tells apart from now) would be
      // moved towards for no time at all, for ever.
      state.progress = state.time >= reach ? cost : state.progress + marched
      // Midnight: the day ends (its actions and checks) and a new one starts.
      if (state.time >= midnight) {
        syncDay(state, events)
        if (halted(state)) return suspend(haltReason(state))
      }
      const atPart = !!part && state.time === part.time
      if (atPart) {
        for (const ref of part.refs) schedule(state, ref, events, undefined, doingFacts())
        if (halted(state)) return suspend(haltReason(state))
      }
      if (state.progress < cost) {
        if (state.time >= by) return suspend('waited')
        if (atPart || state.time >= midnight) {
          // What the moment set (a value, the weather) may stop the move.
          const blockedNow = moveBlocker(state)
          if (blockedNow) return stopWith({ reason: 'value', ...blockedNow })
          if (dayFactor(state) <= 0) return stop('weather')
          continue
        }
        return stopWith(
          moveStop(state, state.time, state.travelledToday, id, params) ?? {
            reason: 'conditions',
            action: id,
          },
        )
      }
      const from = here(state)
      if (placeOf(next) !== state.location && world.entering?.(next, from) === false) {
        events.push({ type: 'ROUTE_BLOCKED', from, to: next })
        return stop('blocked')
      }
      // A step inside the place enters none: only its time passed.
      const entered = enter(state, next, events)
      still = entered || state.time > began ? 0 : still + 1
      if (still > STILL_STEPS) return stop('blocked')
      if (entered) schedule(state, PLACE_ENTER, events, from)
      if (entered && left !== undefined) left--
      if (state.route.length < 2) {
        events.push({ type: 'DESTINATION_REACHED', place: next, time: state.time })
        return stop('destination')
      }
      if (left === 0) return stop('place')
      if (halted(state)) return suspend(haltReason(state))
      if (cap.placeByPlace) return suspend('place')
    }
  }

  /**
   * Keeps what's still to do under way (`moving`), after anything the steps just stopped
   * (an action the moment took that paused).
   */
  const keep = (state: TravelState, rest: MoveUnderWay): void => {
    state.moving = state.moving ? chain(state.moving, rest) : rest
  }

  /**
   * Goes on with what was under way: the rest of the move (unless it stopped at a step,
   * `held`), then the rest of the steps of the actions it was part of, innermost first, then
   * what else it stopped (`then`). It may stop under way again.
   */
  const resume = (state: TravelState, under: MoveUnderWay, events: TravelEvent[]): void => {
    const frames = under.frames.filter((f) => actions.all[f.action])
    const then = {
      ...(under.then && { then: under.then }),
      ...(under.line && { line: under.line }),
    }
    if (frames.length) {
      // Today's, and what hit a bound in its actions before they stopped (another day).
      const hit: Hits = {
        below: new Set([...(state.reached?.below ?? []), ...frames.flatMap((f) => f.below ?? [])]),
        above: new Set([...(state.reached?.above ?? []), ...frames.flatMap((f) => f.above ?? [])]),
      }
      const ids = frames.map((f) => f.action).reverse()
      underWay.push(hit)
      doing.push(...ids)
      try {
        const [inner] = frames
        if (!under.held) {
          const still = move(state, inner.action, inner.params, under.left, events)
          if (still) return keep(state, { frames, ...still, ...then })
        }
        for (let k = 0; k < frames.length; k++) {
          const f = frames[k]
          const steps = actionSteps(actions.all[f.action])
          const again = runSteps(
            state,
            f.action,
            steps,
            hit,
            events,
            { facts: f.facts, params: f.params, given: f.given, each: f.each },
            0,
            f.next,
            true,
            f.until,
          )
          if (again)
            return keep(state, {
              ...again,
              frames: [...again.frames, ...frames.slice(k + 1)],
              ...then,
            })
          finished(state, f.action, events, f.facts)
        }
      } finally {
        underWay.pop()
        doing.splice(doing.length - ids.length, ids.length)
      }
    }
    // The moment that took them by themselves: its checks now, before what it stopped.
    if (under.line?.length) {
      const pending = state.pendingChecks.length
      decide(state, under.line, events)
      if (under.then && state.pendingChecks.length > pending) return keep(state, under.then)
    }
    if (under.then) resume(state, under.then, events)
  }

  /**
   * Goes on once: the move under way, else the way the trip goes on by itself
   * (`travel.onward`), if the system has one.
   */
  const goOn = (state: TravelState, events: TravelEvent[]): void => {
    if (state.moving) {
      const under = state.moving
      delete state.moving
      return resume(state, under, events)
    }
    if (!onward) return
    // What stops any move is said as the trip's stop (lost, the weather), not the action's.
    const blocked = moveBlocker(state)
    if (blocked)
      return void events.push({
        type: 'TRAVEL_STOPPED',
        reason: 'value',
        ...blocked,
        time: state.time,
      })
    if (dayFactor(state) <= 0)
      return void events.push({ type: 'TRAVEL_STOPPED', reason: 'weather', time: state.time })
    takeAction(state, onward.do, events, { with: onward.with })
  }

  /**
   * The trip going on by itself until `by`: the move under way, then its way on
   * (`travel.onward`) whenever it can be taken, waiting (with the system's halt) while it
   * can't; once the route is done (or there is none, or no way on), it waits there. A value
   * that blocks travel (a storm, lost…) is said in the journal once a day. Stops early for
   * a check (the host resolves it and goes on), a place when it asked for one at a time, or a
   * way blocked for good.
   */
  const journey = (state: TravelState, by: GameTime, events: TravelEvent[]): void => {
    const stop = (reason: StopReason): void =>
      void events.push({ type: 'TRAVEL_STOPPED', reason, time: state.time })
    /** The value that blocked travel already said, by day. */
    let said = ''
    for (let guard = 0; guard < 10000; guard++) {
      syncDay(state, events)
      if (halted(state)) return stop(haltReason(state))
      if (state.time >= by) return stop('waited')
      // Already there: the arrival was told when the party got there, the time just passes.
      if (!state.moving && (!onward || !state.route || state.route.length < 2))
        return wait(state, by, events)
      if (!state.moving && !canGoOn(state, state.time)) {
        // A value that blocks travel today (lost…): said in the journal.
        const value = moveBlocker(state)
        if (value && said !== `${state.day}|${value.value}`) {
          said = `${state.day}|${value.value}`
          events.push({ type: 'TRAVEL_STOPPED', reason: 'value', ...value, time: state.time })
        }
        const waited = untilOnward(state, by, events)
        if (waited) return void events.push(waited)
        continue
      }
      const [time, location] = [state.time, here(state)]
      const stopped = quietly(events, () => goOn(state, events))
      const reason = stopped?.reason
      if (reason === 'destination' || reason === 'no-route') return wait(state, by, events)
      if (reason === 'value' && said !== `${state.day}|${stopped!.value}`) {
        said = `${state.day}|${stopped!.value}`
        events.push(stopped!)
      }
      if (
        reason === 'check' ||
        reason === 'held' ||
        reason === 'blocked' ||
        reason === 'waited' ||
        (reason === 'place' && state.moving)
      )
        return void events.push(stopped!)
      // Nothing moved (a way on that doesn't move, or stops at once): the time goes on to
      // the next moment, so the trip doesn't take it over and over.
      if (state.time === time && here(state) === location) {
        const waited = quietly(events, () =>
          wait(state, Math.min(by, nextBoundary(state.time)), events),
        )
        if (waited && waited.reason !== 'waited') return void events.push(waited)
      }
    }
  }

  /** Runs `go` and takes its stop back out of `events`, to say why it stopped. */
  const quietly = (events: TravelEvent[], go: () => void): StoppedEvent | undefined => {
    const at = events.length
    go()
    const index = events.findLastIndex((e, i) => i >= at && e.type === 'TRAVEL_STOPPED')
    return index < 0 ? undefined : (events.splice(index, 1)[0] as StoppedEvent)
  }

  /**
   * Waits until `until`, moment by moment: the moments checks and actions name, the
   * system's halt (once a day, from its moment, if the party hasn't taken it today),
   * midnight (the day-end actions and checks). Stops when a check comes up (the host
   * resolves it and waits on). A halt that can't be taken (no food to camp…) is said, and
   * the time passes without it. The halt may end past `until` (camp lasts till morning).
   */
  const wait = (state: TravelState, until: GameTime, events: TravelEvent[]): void => {
    const stop = (reason: StopReason): void => {
      events.push({ type: 'TRAVEL_STOPPED', reason, time: state.time })
    }
    /** The day whose halt couldn't be taken. */
    let without = -1
    for (let guard = 0; guard < 10000; guard++) {
      syncDay(state, events)
      if (halted(state)) return stop(haltReason(state))
      if (state.time >= until) return stop('waited')
      const haltTime = haltAt === undefined ? Infinity : calendar.at(state.day, haltAt)
      if (
        halt &&
        state.time >= haltTime &&
        without !== state.day &&
        !state.actionsToday?.includes(halt.do)
      ) {
        const because = unavailable(state, halt.do, hostFacts)
        if (!because) {
          takeAction(state, halt.do, events)
          continue
        }
        // Without its halt (no food to camp…), the time still passes.
        events.push({ type: 'HALT_WITHOUT', action: halt.do, because, time: state.time })
        without = state.day
      }
      const next = Math.min(
        state.time < haltTime ? haltTime : Infinity,
        calendar.at(state.day + 1, 0),
        // A moment a check or action names: it comes on the way.
        nextNamed(state.time)?.time ?? Infinity,
      )
      passTo(state, Math.min(until, next), events)
    }
  }

  /** See the `waitForMarch` action: today's way on goes by, then until the next. */
  const waitForMarch = (state: TravelState, events: TravelEvent[]): void => {
    if (!onward)
      return void events.push({ type: 'TRAVEL_STOPPED', reason: 'waited', time: state.time })
    const by = calendar.at(state.day + 3, 0)
    for (let guard = 0; guard < 10000 && canGoOn(state, state.time); guard++) {
      const boundary = Math.min(by, nextBoundary(state.time))
      let next = state.time + 1
      while (next < boundary && canGoOn(state, next)) next++
      const waited = quietly(events, () => wait(state, next, events))
      if (waited?.reason !== 'waited') return void (waited && events.push(waited))
      if (state.time >= by) return void events.push(waited)
    }
    const stopped = untilOnward(state, by, events)
    events.push(stopped ?? { type: 'TRAVEL_STOPPED', reason: 'waited', time: state.time })
  }

  /** Why an action can't be taken now (undefined: it can). */
  const unavailable = (
    state: TravelState,
    id: string,
    facts: HostFacts,
    moment: Record<string, unknown> = {},
    /** Hears the dice its conditions roll (`'{{2d6}}'` in its `when`). */
    onRoll?: (result: DiceResult) => void,
    /** What checks see now, when it's read for many actions at once. */
    seen: Record<string, unknown> = checkContext(state, [], facts),
  ): Unavailable | undefined => {
    const def = actions.all[id]
    if (!def) return { off: true }
    const value =
      blocker(state, ref('actions', id), facts) ??
      // What blocks travel blocks the actions that move the party.
      (movers.has(id)
        ? (blocker(state, MOVE, facts) ?? blocker(state, modeRef(state.mode), facts))
        : undefined)
    if (value) return value
    if (def.oncePerDay && state.actionsToday?.includes(id)) return { once: true }
    const context = { ...seen, params: paramsOf(def), ...moment }
    const stop = conditionStop(state, def, context, id, onRoll)
    if (stop) return stop
    // A choice it asks for among what the trip lists, with nothing listed: nothing to take it
    // on. Only those asked before it changes anything (a list read after a level is gained
    // may hold more then), and only those always asked: one asked only when something holds
    // (a foe, for a spell that needs one) may not be asked at all. A list read from a choice
    // before it (what the trader chosen carries) is read with it when it can only be one,
    // and not at all while the player has it to choose.
    const params: Record<string, unknown> = { ...paramsOf(def) }
    const open: string[] = []
    for (const step of actionSteps(def)) {
      if (step.ask === undefined && step.say === undefined && step.pause === undefined) break
      if (step.when !== undefined || step.unless !== undefined) continue
      const ask = step.ask !== undefined ? (refId('params', step.ask) ?? step.ask) : undefined
      const param = ask !== undefined ? def.params?.[ask] : undefined
      if (!param?.from) continue
      const reads = JSON.stringify([param.from, param.where ?? null])
      if (open.some((p) => reads.includes(`params.${p}`))) {
        open.push(ask!)
        continue
      }
      // Someone new may be brought as the answer (`meet:`): open with nobody listed.
      if (param.meet) {
        open.push(ask!)
        continue
      }
      const { list, hosted } = listing(state, param, { ...context, params })
      if (!list.length) return { nothing: ask! }
      if (list.length === 1 && !hosted && param.most === undefined && !param.optional)
        params[ask!] = list[0]
      else open.push(ask!)
    }
    return undefined
  }

  /** Why a way of travelling can't be chosen now (undefined: it can). */
  const modeUnavailable = (
    state: TravelState,
    id: string,
    facts: HostFacts,
    /** What checks see now, when it's read for many ways at once. */
    seen?: Record<string, unknown>,
  ): Unavailable | undefined => {
    const mode = rules.modes[id]
    if (!mode) return { off: true }
    const value = blocker(state, modeRef(id), facts)
    if (value) return value
    return conditionStop(state, mode, seen ?? checkContext(state, [], facts), `mode.${id}`)
  }

  /**
   * The moment a `time` step goes to: minutes from now, the next start of a part, or the
   * next time a clock strikes.
   */
  const timeOf = (state: TravelState, time: NonNullable<ActionStep['time']>): GameTime =>
    typeof time === 'number'
      ? state.time + time
      : isPartRef(time)
        ? (nextPartStart(calendar, state.time, partKey(time)) ?? state.time)
        : nextAt(calendar, state.time + 1, time)

  type Hits = { below: Set<string>; above: Set<string> }
  /** The actions under way, the one the player (or a moment) started first. */
  const doing: string[] = []
  /**
   * What conditions see of the action under way: `doing` (its id); nothing when none is, so
   * the facts of a moment taken with nothing under way (a reaction) don't hide, in the
   * actions its steps take, the one it is.
   */
  const doingFacts = (): { doing?: string } => (doing.length ? { doing: doing[0] } : {})
  /** What hit a bound during each action under way: its later steps see it past midnight. */
  const underWay: Hits[] = []

  /** Notes that a value hit a bound today (`below` / `above`), by id. */
  const reach = (state: TravelState, id: string, limit: 'min' | 'max'): void => {
    const key = limit === 'min' ? 'below' : 'above'
    const list = state.reached?.[key] ?? []
    if (!list.includes(id)) state.reached = { ...state.reached, [key]: [...list, id] }
    for (const hits of underWay) hits[key].add(id)
  }

  /**
   * A step's effects, as later steps see them: the party's stats and the numbers the host
   * keeps (`kept`) change in the host's facts, within their bounds, noting what hit one; the
   * host applies them for real from the event.
   */
  /**
   * A kept number's bounds as they stand now: those written as other values (`minRead` /
   * `maxRead`, `'{{party.values.fellowship-max}}'`) read again, so a step after one that
   * changed them stops at the new bound.
   */
  const boundsNow = (state: TravelState, own: KeptBounds): Bounds => {
    if (own.minRead === undefined && own.maxRead === undefined) return own
    const seen = lookupIn(qualify(checkContext(state, [], hostFacts)))
    const reread = (written: string | undefined, was: number | undefined) => {
      if (written === undefined) return was
      const n = evaluate(written, seen)
      return typeof n === 'number' && Number.isFinite(n) ? n : was
    }
    const min = reread(own.minRead, own.min)
    const max = reread(own.maxRead, own.max)
    const rest: Bounds & { read?: string } = { ...own }
    delete (rest as KeptBounds).minRead
    delete (rest as KeptBounds).maxRead
    return { ...rest, ...(min !== undefined && { min }), ...(max !== undefined && { max }) }
  }
  const applyEffects = (
    state: TravelState,
    action: string,
    written: Record<string, number | string>,
    events: TravelEvent[],
    /** The rolls they make (`'-{{1d3}}'`): the step's moment's. */
    roller: Roller,
    /** What a key's parts in brackets read (`characters[params.foe]…`): the step's context. */
    seen?: Record<string, unknown>,
  ): void => {
    const limits: TravelEvent[] = []
    // The variables they name (`'-{{party.stats.mouths}}'`) are read now, before any changes;
    // a key's parts in brackets too (`characters[params.foe].values.health`): one naming
    // nothing changes nothing.
    const now = checkContext(state, [], hostFacts)
    const effects = Object.fromEntries(
      Object.entries(written).flatMap(([written, change]) => {
        // Its key and its value read the step's context over the trip's (`characters[params.foe]`,
        // `characters[today.rival]`, `'{{acting.items[params.item].bonus}}'`).
        // Both with the full names too (`'={{trip.routeLeft}}'`, `time.part`).
        const read = qualify(seen ? { ...now, ...seen } : now)
        const path = written.includes('[') ? namedPath(read, written) : written
        if (!path) return []
        // Whom a fight's next turn goes to, or a thing is handed to, is somebody's id, and
        // where a thing is moved a place's, whom it's about somebody's, its tags words: never
        // a number.
        if (
          (path === 'encounter.next' ||
            /\.items\.[^.]+\.(?:to|place)$/.test(path) ||
            /\.items\.[^.]+(?:\.newest)?\.(?:about|tags)$/.test(path)) &&
          typeof change === 'string'
        )
          return [[path, String(evaluate(change, lookupIn(read)) ?? '')]]
        return [[path, resolveChange(change, read, roller)]]
      }),
    )
    for (const [path, change] of Object.entries(effects)) {
      // The step's connection: changed now, so the steps after it see it (a door opened).
      const key = CONNECTION_EFFECT.exec(path)?.[1]
      if (key !== undefined) {
        const done = changeConnection(state, now.connection as Record<string, unknown>, key, change)
        if (done) limits.push({ type: 'CONNECTION_CHANGED', ...done, time: state.time })
        continue
      }
      // Those of a kind leaving the place (a hidden path found).
      const [, kind, placeKey] = PLACE_CONNECTION_EFFECT.exec(path) ?? []
      if (kind !== undefined) {
        const around = (now.place as Record<string, unknown> | undefined)?.connections
        for (const done of changePlaceConnections(state, around, kind, placeKey, change))
          limits.push({ type: 'CONNECTION_CHANGED', ...done, time: state.time })
        continue
      }
      // A condition of whoever acts, given or cleared: the steps after it see it (a second
      // wound read as one); a number gives it for a while, `false` or 0 clears it.
      const condition = ACTING_CONDITION.exec(path)?.[1]
      if (condition !== undefined) {
        const acting = isRecord(hostFacts.acting) ? hostFacts.acting : undefined
        if (acting) {
          const had = Array.isArray(acting.conditions) ? acting.conditions.map(String) : []
          const off = [false, 0, 'false', '0', '=0'].includes(change as never)
          const next = off
            ? had.filter((c) => c !== condition)
            : had.includes(condition)
              ? had
              : [...had, condition]
          hostFacts = { ...hostFacts, acting: { ...acting, conditions: next } }
        }
        continue
      }
      // A character's by id (one taking an action for another, `by:`): the same for them.
      const [, who, theirs] = CHARACTER_CONDITION.exec(path) ?? []
      if (who !== undefined && theirs !== undefined) {
        const one = charactersNow()[who]
        if (isRecord(one)) {
          const had = Array.isArray(one.conditions) ? one.conditions.map(String) : []
          const off = [false, 0, 'false', '0', '=0'].includes(change as never)
          const next = off
            ? had.filter((c) => c !== theirs)
            : had.includes(theirs)
              ? had
              : [...had, theirs]
          hostFacts = {
            ...hostFacts,
            characters: { ...charactersNow(), [who]: { ...one, conditions: next } },
          }
        }
      }
      const stat = /^party\.stats\.(.+)$/.exec(path)?.[1]
      const own = kept[path]
      if (stat === undefined && !own) continue
      // A value of the place's own (`place.values.delved`): the host's for where the party is.
      const placeValue = /^place\.values\.(.+)$/.exec(path)?.[1]
      if (placeValue !== undefined) {
        const sheets = isRecord(hostFacts.placeSheets) ? hostFacts.placeSheets : {}
        const at = sheets[state.location]
        const here: Record<string, unknown> = isRecord(at) ? at : {}
        const values = isRecord(here.values) ? here.values : {}
        const read = values[placeValue]
        const { to, limit } = changeValue(typeof read === 'number' ? read : 0, change, own)
        hostFacts = {
          ...hostFacts,
          placeSheets: {
            ...sheets,
            [state.location]: { ...here, values: { ...values, [placeValue]: to } },
          },
        }
        if (limit) {
          reach(state, path, limit)
          limits.push({ type: 'LIMIT_REACHED', path, limit, value: to, time: state.time })
        }
        continue
      }
      const at = stat !== undefined ? path : (own.read ?? path)
      const read = lookupPath(hostFacts, at)
      const from = typeof read === 'number' ? read : 0
      const { to, limit } = changeValue(
        from,
        change,
        stat !== undefined ? options.stats?.[stat] : boundsNow(state, own),
      )
      hostFacts = setPath(hostFacts, at, to)
      // A stat by its own name too (`{{fatigue}}`), unless something else hides it.
      if (stat !== undefined && hostFacts[stat] === from) hostFacts[stat] = to
      if (limit) {
        reach(state, path, limit)
        limits.push({ type: 'LIMIT_REACHED', path, limit, value: to, time: state.time })
      }
    }
    // What the host keeps that the engine can't follow (an item given, its tags): the host
    // tells how it stands now, so the steps after it see it.
    if (seeing) {
      const seen = seeing(
        effects,
        Object.keys(effects).some((path) => ITEM_PATH.test(path)),
      )
      if (seen)
        for (const key of ['acting', 'characters', 'party'] as const)
          if (seen[key] !== undefined)
            hostFacts = {
              ...hostFacts,
              [key]: key === 'party' ? structuredClone(seen[key]) : seen[key],
            }
    }
    events.push({ type: 'EFFECTS', action, effects, time: state.time }, ...limits)
  }

  /**
   * Takes an action: its journal line (camp, rest or the action), the actions that follow
   * it (`on: <its id>`) and its checks (`at: <its id>`), then its steps in order, each only
   * when its condition holds. Taken by the system (`on`, a `do:` step), it's `quiet`: when
   * it isn't available it just doesn't happen.
   */
  /**
   * What a parameter listed by the trip offers now (`from:`): the host's list, if it knows
   * it (a catalogue's entries), else what the trip sees there; `where:` keeps those it holds
   * for, each read as `candidate`.
   */
  const listOf = (
    state: TravelState,
    param: { from?: string; where?: unknown; choices?: readonly unknown[] } | undefined,
    context: Record<string, unknown>,
  ): string[] => listing(state, param, context).list
  /**
   * What a parameter lists, and whether the host listed it (a catalogue, the members: it lists
   * them again once the steps before are applied, so what's listed now may change).
   */
  const listing = (
    state: TravelState,
    param: { from?: string; where?: unknown; choices?: readonly unknown[] } | undefined,
    context: Record<string, unknown>,
  ): { list: string[]; hosted?: true } => {
    const where = param?.where as Condition | undefined
    // Its own choices (an `each:` over the skills), those `where` holds for.
    if (!param?.from) {
      // As they're declared (`3` a number, to compare with what there is to spend).
      const ids = (param?.choices ?? []).map((c) =>
        typeof c === 'object' && c !== null && 'id' in c ? (c as { id: unknown }).id : c,
      )
      return {
        list: ids
          .filter(
            (candidate) => where === undefined || test(state, where, { ...context, candidate }),
          )
          .map(String),
      }
    }
    const hosted = options.listChoices?.(param.from, where, qualify(context))
    if (hosted) return { list: hosted, hosted: true }
    const listed = lookupIn(qualify(context))(param.from)
    const all = Array.isArray(listed) ? listed.map(String) : []
    return {
      list:
        where === undefined
          ? all
          : all.filter((candidate) => test(state, where, { ...context, candidate })),
    }
  }
  const takeAction = (
    state: TravelState,
    id: string,
    events: TravelEvent[],
    options: {
      minutes?: number
      /** The values of its parameters (`with:`). */
      with?: Record<string, unknown>
      /** The moment or action that took it by itself. */
      on?: string
      /** Facts of that moment for its conditions (`doing` at day-end). */
      facts?: Record<string, unknown>
      quiet?: boolean
      depth?: number
      /** Taken by the player: it drops the move under way. */
      fresh?: boolean
      /**
       * Whether its checks hold the rest of it until they're resolved (as a `pause:` step
       * does): yes, unless said otherwise. A moment that takes it stops there too.
       */
      hold?: boolean
      /** Of an action that rolls again, its steps before `reroll:` (else those after it). */
      part?: 'before'
    } = {},
  ): Suspended | undefined => {
    const depth = options.depth ?? 0
    // Validation rejects loops; this only guards rules that were never validated.
    if (depth > 32) return
    const params = paramsOf(actions.all[id], options.with)
    /** Its parameters given with it that it asks for (a foe's card clicked, a choice made beforehand). */
    const asked = askedParams(actions.all[id])
    const given = Object.keys(options.with ?? {}).filter((k) => asked.includes(k))
    // The dice its own conditions rolled to let it be taken: told with it, so they're seen.
    const rolled: DiceResult[] = []
    // Taken by another action's step, its conditions see that one under way (`trip.doing`).
    const because = unavailable(
      state,
      id,
      hostFacts,
      { ...doingFacts(), ...options.facts, ...actingBy(options.facts), params },
      (r) => rolled.push(r),
    )
    if (because) {
      if (!options.quiet) events.push({ type: 'ACTION_UNAVAILABLE', action: id, because })
      return
    }
    if (options.fresh) delete state.moving
    syncDay(state, events)
    let steps = actionSteps(actions.all[id])
    // Rolling again is the host's: an action that does it is taken for what it gives the roll
    // played again (its steps before `reroll:`) or for what it costs (those after it).
    const reroll = steps.findIndex((s) => s.reroll !== undefined)
    if (reroll >= 0)
      steps = options.part === 'before' ? steps.slice(0, reroll) : steps.slice(reroll + 1)
    // A rest of a length chosen by hand replaces the rules' time.
    if (options.minutes !== undefined)
      steps = [
        { time: Math.max(0, options.minutes) },
        ...steps.filter((s) => typeof s.time !== 'number'),
      ]
    const start = state.time
    const place = world.place(state.location)
    const head = {
      type: 'ACTION_TAKEN' as const,
      action: id,
      time: start,
      minutes: 0,
      checks: 0,
      place: state.location,
      ...(place?.terrain && { terrain: place.terrain }),
      ...(options.on && { on: options.on }),
      ...(typeof options.facts?.by === 'string' && { by: options.facts.by }),
      ...(options.with && Object.keys(options.with).length && { params: { ...options.with } }),
      ...(rolled.length && { rolled }),
    }
    events.push(head)
    state.actionsToday = [...(state.actionsToday ?? []), id]
    const totals = totalsOf(state)
    totals.taken = { ...totals.taken, [id]: (totals.taken[id] ?? 0) + 1 }
    // Its checks see the place and moment it starts (after the actions that follow it).
    const hold = options.hold ?? true
    const pending = state.pendingChecks.length
    const checks = schedule(state, ref('actions', id), events, undefined, options.facts)
    head.checks = checks
    // What hit a bound today, and during the action: its later steps see it past midnight.
    const hit: Hits = {
      below: new Set(state.reached?.below),
      above: new Set(state.reached?.above),
    }
    underWay.push(hit)
    doing.push(id)
    let suspended: Suspended | undefined
    try {
      // A check of its moment waits for the player (or the host): its steps wait for it,
      // so what it says happens before the rest (a night encounter, then the night).
      suspended =
        hold && state.pendingChecks.length > pending
          ? { frames: [actionFrame(id, params, -1, options.facts, given)], held: true }
          : runSteps(state, id, steps, hit, events, { ...options, params, given }, depth, 0, hold)
    } finally {
      underWay.pop()
      doing.pop()
    }
    head.minutes = state.time - start
    // Its steps done: the moment after it (`actions.camp.done`), whose checks a parent action
    // waits for as for its own.
    if (!suspended) {
      const before = state.pendingChecks.length
      // They're its checks too: none at all is what its `nothing:` says.
      head.checks += finished(state, id, events, options.facts)
      if (hold && depth > 0 && state.pendingChecks.length > before)
        suspended = { frames: [], held: true }
    }
    // Taken at the top (by the player, a moment, the halt, the way on): its move (or the step
    // that stopped it) stays under way, after what an action the moment took stopped.
    if (suspended && depth === 0) keep(state, suspended)
    return suspended
  }

  /**
   * An action's steps are done: its moment `actions.<id>.done`, if any rule names it. Returns
   * how many checks came up at it (or wait in line).
   */
  const finished = (
    state: TravelState,
    id: string,
    events: TravelEvent[],
    facts?: Record<string, unknown>,
  ): number => {
    const done = doneOf(id)
    return named.has(done)
      ? schedule(state, done, events, undefined, { ...facts, ...doingFacts() })
      : 0
  }

  /** A move that stopped under way, from where it stopped: its actions, innermost first. */
  type Suspended = MoveUnderWay

  /** An action, to go on with after its step `i` (`-1`: from its first). */
  const actionFrame = (
    id: string,
    params: Record<string, unknown>,
    i: number,
    facts?: Record<string, unknown>,
    given?: readonly string[],
  ): MoveFrame => ({
    action: id,
    ...(Object.keys(params).length && { params }),
    next: i + 1,
    ...(facts && { facts }),
    ...(given?.length && { given: [...given] }),
  })

  /**
   * An action's steps in order (from step `from`), each only when its condition holds.
   * Stops when a move stops under way, and says where (to go on from there).
   */
  const runSteps = (
    state: TravelState,
    id: string,
    steps: ActionStep[],
    hit: Hits,
    events: TravelEvent[],
    options: {
      facts?: Record<string, unknown>
      params?: Record<string, unknown>
      /** The parameters given with the action: their `ask:` isn't asked. */
      given?: readonly string[]
      /** Step `from` is a `do:` with `each:` under way: the ones it's still taken for. */
      each?: readonly unknown[]
    },
    depth: number,
    from = 0,
    /** Whether the actions its `do:` steps take are held by their own moment's checks. */
    hold = false,
    /** Where step `from` goes on to, when it let time pass and stopped on the way. */
    until?: GameTime,
  ): Suspended | undefined => {
    const params = options.params ?? paramsOf(actions.all[id])
    /** This action, to go on with after step `i`, with what hit a bound in it so far. */
    const frame = (i: number): MoveFrame => ({
      ...actionFrame(id, params, i, options.facts, options.given),
      ...(hit.below.size && { below: [...hit.below] }),
      ...(hit.above.size && { above: [...hit.above] }),
    })
    for (let i = from; i < steps.length; i++) {
      const step = steps[i]
      /** What came up before this step: what comes up in it, the steps after it wait for. */
      const pending = state.pendingChecks.length
      /** Where a step that lets time pass goes on to (its end, or where it stopped). */
      const resumed = i === from ? until : undefined
      const context: Record<string, unknown> = {
        ...checkContext(state, [], hostFacts),
        below: [...hit.below],
        above: [...hit.above],
        ...doingFacts(),
        params,
        ...options.facts,
        ...actingBy(options.facts),
      }
      /** A written value as it reads now (`'{{params.until}}'`). */
      const read = (value: unknown) =>
        evaluate(value, lookupIn(qualify(context), rollsOf(state, context, id)))
      /**
       * The parameters a step is done with: as they are, or with `each:`, once for every one
       * its parameter chose (several, `most:`), else for every one it lists now.
       */
      const eachOf = (written: string | undefined): Record<string, unknown>[] => {
        const each = refId('params', written)
        if (each === undefined) return [params]
        const chosen = params[each]
        const list = Array.isArray(chosen)
          ? chosen
          : listOf(state, actions.all[id]?.params?.[each], context)
        return list.map((one) => ({ ...params, [each]: one }))
      }
      /** A text as it reads now, in every language it's written in (`'{{party.stats.morale}}'`). */
      const written = (text: string | Record<string, string>, more?: Record<string, unknown>) => {
        const lookup = lookupIn(qualify({ ...context, ...more }), rollsOf(state, context, id))
        return typeof text === 'string'
          ? render(text, lookup)
          : Object.fromEntries(Object.entries(text).map(([k, v]) => [k, render(v, lookup)]))
      }
      // Rolling again is the host's (it keeps the steps), done before the action is taken;
      // its `when` / `unless` read the roll (an action's own steps are taken without it).
      if (step.reroll !== undefined) continue
      if (step.when && !test(state, step.when, context, id)) continue
      if (step.unless && test(state, step.unless, context, id)) continue
      if (step.time !== undefined) {
        const to = resumed ?? Math.max(state.time, timeOf(state, step.time))
        // Something came up on the way (a night encounter at 23:00): the rest of the time
        // passes after it.
        if (passTo(state, to, events, hold))
          return { frames: [{ ...frame(i), next: i, until: to }], held: true }
      } else if (step['travel.move'] !== undefined) {
        const target = read(step['travel.move'])
        const n = Number(target)
        const left =
          target === 'destination'
            ? undefined
            : target === 'place'
              ? 1
              : Number.isInteger(n) && n > 0
                ? n
                : 0
        if (left === 0) continue
        const still = move(state, id, params, left, events)
        if (still) return { frames: [frame(i)], ...still }
      } else if (step['travel.speed'] !== undefined)
        state.speedToday = (state.speedToday ?? 1) * step['travel.speed']
      else if (step['travel.advance'] !== undefined) {
        const legs = resolveChange(
          step['travel.advance'],
          qualify(context),
          stepRolls(state, context, id),
        )
        advance(state, typeof legs === 'number' ? Math.floor(legs) : 0, events)
      } else if (step.effects)
        // With `each:`, once for every one its parameter lists now (or chose), as that one.
        for (const given of eachOf(step.each))
          applyEffects(
            state,
            id,
            byWhom(step.effects, options.facts),
            events,
            stepRolls(state, context, id),
            { ...context, params: given },
          )
      else if (step.do !== undefined && isHostMoment(step.do))
        events.push({ type: 'WORLD_DO', action: id, do: step.do, time: state.time })
      else if (step.do !== undefined) {
        // With `each:`, the action is taken once for every one its parameter lists now (or
        // chose), its `with:` read as that one; stopped on the way, the rest are kept.
        const each = refId('params', step.each)
        const list =
          each === undefined
            ? [params]
            : i === from && options.each
              ? options.each.map((one) => ({ ...params, [each]: one }))
              : eachOf(step.each)
        for (let k = 0; k < list.length; k++) {
          const as = list[k]
          const given =
            step.with &&
            Object.fromEntries(
              Object.entries(step.with).map(([key, v]) => [
                key,
                evaluate(
                  v,
                  lookupIn(qualify({ ...context, params: as }), rollsOf(state, context, id)),
                ),
              ]),
            )
          const taken = refId('actions', step.do) ?? step.do
          // Taken by another (`by: roles.guide`): that one acts in it; nobody there, not taken.
          const by = step.by !== undefined ? whoIs(step.by, { ...context, params: as }) : undefined
          if (step.by !== undefined && by === undefined) {
            events.push({ type: 'ACTION_NOBODY', action: taken, by: step.by, time: state.time })
            continue
          }
          const still = takeAction(state, taken, events, {
            facts: by !== undefined ? { ...options.facts, by } : options.facts,
            quiet: true,
            depth: depth + 1,
            hold,
            ...(given && { with: given }),
          })
          if (still) {
            const rest = each === undefined ? [] : list.slice(k + 1).map((p) => p[each])
            return {
              frames: [
                ...still.frames,
                rest.length ? { ...frame(i), next: i, each: rest } : frame(i),
              ],
              ...(still.left !== undefined && { left: still.left }),
              ...(still.held && { held: true }),
            }
          }
        }
      } else if (step.roll !== undefined) {
        // A check of the system, or anything else the host rolls (`table.ruins`).
        const check = refId('checks', step.roll)
        // What it rolls sees the action's parameters (`params.skill`, a choice just asked);
        // with `each:`, once for every choice its parameter lists now, as that choice.
        for (const given of eachOf(step.each))
          schedule(
            state,
            ref('actions', id),
            events,
            undefined,
            // What it rolls sees the action under way (`trip.doing`).
            { ...doingFacts(), ...options.facts, params: given },
            check,
            check ? undefined : step.roll,
          )
      } else if (step.set)
        // Its values as they read now (`'{{today.resultado}}'`: what a roll just gave).
        state.today = {
          ...state.today,
          ...Object.fromEntries(Object.entries(step.set).map(([k, v]) => [k, read(v)])),
        }
      else if (step.say !== undefined)
        events.push({ type: 'SAID', action: id, text: written(step.say), time: state.time })
      else if (step.pause !== undefined || step.ask !== undefined) {
        // Another step already waits for the player: this one comes after it, again.
        if (state.waiting) return { frames: [{ ...frame(i), next: i }], held: true }
        const ask = step.ask !== undefined ? (refId('params', step.ask) ?? step.ask) : undefined
        // Choices the trip lists now (`from: present.ids`): none, and there's nothing to ask.
        const from = ask ? actions.all[id]?.params?.[ask]?.from : undefined
        const listed = ask
          ? listing(state, actions.all[id]?.params?.[ask], context)
          : { list: [] as string[] }
        const choices = listed.list
        const def = ask ? actions.all[id]?.params?.[ask] : undefined
        // Several to choose (`most:`): the parameter is then the list of them.
        const several = def?.most !== undefined ? howManyOf(def, read, choices.length) : undefined
        const given = ask ? params[ask] : undefined
        const among = (one: unknown) => choices.some((c) => String(c) === String(one))
        // Its own choices kept by a `where:` (only those it holds for): asked among them, and,
        // with one left, it's that one; with none, nothing to ask.
        const kept = ask && !from && def?.where !== undefined
        if (several && ask && step.pause === undefined) {
          // None may be chosen, or all that can be must: nothing to ask.
          if (several.most === 0 || (choices.length <= several.least && !listed.hosted)) {
            params[ask] = several.most === 0 ? [] : choices
            continue
          }
          // Given with the action (`with:`), as many as it takes.
          const gave = Array.isArray(given) ? given : from && among(given) ? [given] : []
          if (
            gave.every(among) &&
            gave.length >= Math.max(several.least, 1) &&
            gave.length <= several.most &&
            (Array.isArray(given) || several.most === 1)
          ) {
            params[ask] = gave.map(String)
            continue
          }
          // One given (a foe's card clicked): the first of them, the rest to choose.
          several.chosen = gave.length === 1 && among(gave[0]) ? [String(gave[0])] : []
        } else {
          if (kept && choices.length <= (def?.optional ? 0 : 1) && step.pause === undefined) {
            if (choices.length) params[ask] = offered(def, { choices })[0]
            continue
          }
          // Someone new may be brought (`meet:`): asked even with nobody listed, or one.
          if (from && !choices.length && !def?.meet) continue
          // One of them given with the action (a foe's card clicked), still listed: not asked;
          // one of its own choices given with it, the same.
          if (from && ask && among(given)) continue
          if (!from && ask && options.given?.includes(ask) && among(given)) continue
          // Only one listed by the trip (the one door at hand): it's that one, nothing to ask.
          if (
            from &&
            ask &&
            choices.length === 1 &&
            !listed.hosted &&
            !def?.optional &&
            !def?.meet &&
            step.pause === undefined
          ) {
            params[ask] = choices[0]
            continue
          }
        }
        // What it says beside each choice (what each costs), those offered.
        const shown = from || kept ? choices : offered(def, {}).map(String)
        const detail = def?.detail
        state.waiting = {
          action: id,
          ...(step.pause !== undefined && step.pause !== true && { text: written(step.pause) }),
          ...(ask !== undefined && { ask }),
          ...((from || kept) && { choices }),
          ...(def?.meet && { meet: true as const }),
          ...(detail !== undefined &&
            shown.length && {
              details: Object.fromEntries(shown.map((c) => [c, written(detail, { candidate: c })])),
            }),
          ...(several && {
            most: several.most,
            least: several.least,
            ...(several.chosen?.length && { chosen: several.chosen }),
          }),
          time: state.time,
        }
        events.push({ type: 'HELD', waiting: { ...state.waiting }, time: state.time })
      } else if (step['travel.mode'] !== undefined) {
        const mode = refId('modes', read(step['travel.mode']))
        if (mode && mode !== state.mode && !modeUnavailable(state, mode, hostFacts)) {
          const from = state.mode
          state.mode = mode
          events.push({ type: 'MODE_CHANGED', action: id, from, mode, time: state.time })
          replan(state, events)
        }
      } else if (step.wait !== undefined) {
        const limit = resumed ?? timeOf(state, step.limit!)
        const stopped = waitFor(
          state,
          step.wait,
          limit,
          events,
          (now) => ({
            ...checkContext(now, [], hostFacts),
            below: [...hit.below],
            above: [...hit.above],
            ...doingFacts(),
            params,
            ...options.facts,
          }),
          id,
          hold,
        )
        // Something came up while waiting: the wait goes on after it, until the same limit.
        if (stopped) return { frames: [{ ...frame(i), next: i, until: limit }], held: true }
      }
      // A step stopped the trip for the player (this one, or an action a moment took): the
      // rest waits until they go on.
      if (state.waiting) return { frames: [frame(i)], held: true }
      // What came up in it (its roll, the moments it lived, the places it entered) comes
      // before the rest: the steps after it wait until it's resolved, and see what it set.
      if (hold && state.pendingChecks.length > pending) return { frames: [frame(i)], held: true }
    }
    // Done: how it's told (`told:`), with what its steps chose and did read now.
    const told = actions.all[id]?.told
    if (told !== undefined) {
      const context = {
        ...checkContext(state, [], hostFacts),
        ...doingFacts(),
        params,
        ...options.facts,
      }
      const lookup = lookupIn(qualify(context), rollsOf(state, context, id))
      events.push({
        type: 'ACTION_TOLD',
        action: id,
        text:
          typeof told === 'string'
            ? render(told, lookup)
            : Object.fromEntries(Object.entries(told).map(([k, v]) => [k, render(v, lookup)])),
        time: state.time,
      })
    }
    return undefined
  }

  /**
   * Time passes until `condition` holds (seen as `seen` says at each minute), at most until
   * `limit`, living the moments on the way (their actions and checks), as a `time:` step.
   * Stops early when a step stops the trip for the player.
   */
  const waitFor = (
    state: TravelState,
    condition: Condition,
    limit: GameTime,
    events: TravelEvent[],
    seen: (now: TravelState) => Record<string, unknown>,
    moment: string,
    /** Whether it stops where something comes up (and says so), to wait on after it. */
    stop = false,
  ): boolean => {
    const holdsAt = (time: GameTime) => {
      const now = { ...state, time }
      return test(now, condition, seen(now), moment)
    }
    const pending = state.pendingChecks.length
    for (let guard = 0; guard < 100000; guard++) {
      if (state.time >= limit || state.waiting || holdsAt(state.time)) return false
      if (stop && state.pendingChecks.length > pending) return true
      // Up to the next moment, it may hold minute by minute (`time.hour: { gte: 6.5 }`).
      const boundary = Math.min(limit, nextBoundary(state.time))
      let next = state.time + 1
      while (next < boundary && !holdsAt(next)) next++
      passTo(state, next, events)
    }
    return false
  }

  /** The route planned again for the way the party travels now (a `travel.mode` step). */
  const replan = (state: TravelState, events: TravelEvent[]): void => {
    const to = state.destination
    if (!to || to === here(state) || !state.route) return
    const route = plan(state, to)
    if (!route) return void events.push({ type: 'NO_ROUTE', to })
    if (state.route[1] !== route[1]) state.progress = 0
    state.route = route
    events.push({ type: 'ROUTE_PLANNED', route, strategy: 'fastest' })
  }

  /**
   * Moves the party `legs` places along its route at once, no time passing (a move that
   * makes progress): each place entered as by marching (its visit, the trip's totals, its
   * `trip.place-enter` checks). Stops at the destination, at a way it can't take, or at a check.
   */
  const advance = (state: TravelState, legs: number, events: TravelEvent[]): void => {
    for (let i = 0; i < legs; i++) {
      const next = state.route?.[1]
      if (!state.route || !next) return
      if (!Number.isFinite(stepMinutes(state, here(state), next))) {
        events.push({ type: 'ROUTE_BLOCKED', from: here(state), to: next })
        return
      }
      const from = here(state)
      if (placeOf(next) !== state.location && world.entering?.(next, from) === false) {
        events.push({ type: 'ROUTE_BLOCKED', from, to: next })
        return
      }
      if (enter(state, next, events)) schedule(state, PLACE_ENTER, events, from)
      if (state.route.length < 2)
        return void events.push({ type: 'DESTINATION_REACHED', place: next, time: state.time })
      if (halted(state)) return
    }
  }

  /**
   * The party walks across its place to another of its positions (`step`), step by step, each
   * one's time lived; it stops where a check comes up, or at a connection it can't cross.
   */
  const stepInside = (state: TravelState, to: string, events: TravelEvent[]): void => {
    if (to === here(state) || placeOf(to) !== state.location) return
    const way = plan(state, to, 'fastest', true)
    if (!way) return void events.push({ type: 'NO_ROUTE', to })
    for (const next of way.slice(1)) {
      const cost = stepMinutes(state, here(state), next)
      if (!Number.isFinite(cost))
        return void events.push({ type: 'ROUTE_BLOCKED', from: here(state), to: next })
      if (passTo(state, state.time + cost, events, true)) return
      totalsOf(state).km += world.km(here(state), next)
      state.at = next
      events.push({ type: 'STEPPED_INSIDE', at: next, time: state.time })
      if (halted(state)) break
    }
    // The way it was going, from where it stands now.
    if (state.route) {
      state.progress = 0
      const route = state.destination && plan(state, state.destination)
      if (route && route.length > 1) state.route = route
      else delete state.route
    }
  }

  /**
   * Why nothing can move the trip on: a check it's paused on, a step waiting for the player
   * (undefined: none).
   */
  const pausedOn = (state: TravelState): Unavailable | undefined => {
    const check = state.pendingChecks[0]
    if (check) return { pending: check.event }
    return state.waiting && { held: state.waiting.action }
  }

  /**
   * The party steps to the next position of its route: into another place (its visit, the
   * totals, the journal: true), or to another position of its own (a cell of its room).
   */
  const enter = (state: TravelState, next: string, events: TravelEvent[]): boolean => {
    const totals = totalsOf(state)
    const place = placeOf(next)
    totals.km += world.km(here(state), next)
    const via = world.connections(here(state), next)[0]
    state.progress = 0
    state.route = state.route!.slice(1)
    if (place === next) delete state.at
    else state.at = next
    if (place === state.location) {
      events.push({ type: 'STEPPED_INSIDE', at: next, time: state.time })
      return false
    }
    totals.places++
    const terrain = world.place(place)?.terrain
    state.location = place
    // Those met here, as the host says who is where (`presents`, `''` for anywhere else):
    // what the moment's actions and checks read, not those of the place left.
    if (isRecord(hostFacts.presents))
      hostFacts = {
        ...hostFacts,
        present: hostFacts.presents[place] ?? hostFacts.presents[''],
      }
    state.visits = { ...state.visits, [place]: (state.visits?.[place] ?? 0) + 1 }
    events.push({
      type: 'PLACE_ENTERED',
      place,
      time: state.time,
      ...(terrain && { terrain }),
      ...(via && { via }),
      ...(state.at !== undefined && { at: state.at }),
    })
    return true
  }

  return {
    stepMinutes,
    connectionOpen,
    plan,
    context: (input, facts = {}) => qualify(checkContext(upgradeTravelState(input), [], facts)),
    availability(input, facts = {}) {
      const state = upgradeTravelState(input)
      const out: Record<string, Unavailable> = {}
      // What checks see, built once for every action and way of travelling.
      const seen = checkContext(state, [], facts)
      // Paused on a check: nothing moves the trip on until it's resolved.
      const paused = pausedOn(state)
      if (paused) {
        out.travel = paused
        for (const id of Object.keys(actions.all)) out[id] = paused
        for (const id of Object.keys(rules.modes)) {
          const why = modeUnavailable(state, id, facts, seen)
          if (why) out[`mode.${id}`] = why
        }
        return out
      }
      const travelBlocked =
        blocker(state, MOVE, facts) ?? blocker(state, modeRef(state.mode), facts)
      if (travelBlocked) out.travel = travelBlocked
      for (const id of Object.keys(actions.all)) {
        const why = unavailable(state, id, facts, {}, undefined, seen)
        if (why) out[id] = why
      }
      for (const id of Object.keys(rules.modes)) {
        const why = modeUnavailable(state, id, facts, seen)
        if (why) out[`mode.${id}`] = why
      }
      return out
    },
    apply(input, action, facts = {}, host = {}) {
      seeing = host.see
      const state = structuredClone(upgradeTravelState(input))
      // Older trips: a day already eaten by an `eat: day` step is today's day-end actions done.
      if (state.ate) {
        if (state.ate.day === state.day)
          state.actionsToday = [
            ...(state.actionsToday ?? []),
            ...Object.keys(actions.all).filter((id) =>
              momentsOf(actions.all[id].on).includes(DAY_END),
            ),
          ]
        delete state.ate
      }
      const events: TravelEvent[] = []
      // A copy: actions' effects change the party's stats, values and items in it as their
      // steps go.
      hostFacts = isRecord(facts.party)
        ? { ...facts, party: structuredClone(facts.party) }
        : { ...facts }
      // Paused on a check: what moves the trip on waits until it's resolved (Continue).
      const paused = pausedOn(state)
      // A trip kept before the party stood somewhere in a place of several positions (a room)
      // stands at its first, its route from there.
      if (state.at === undefined) {
        const first = world.positionsOf?.(state.location)?.[0]
        if (first !== undefined) state.at = first
      }
      if (state.route && state.route[0] !== here(state)) {
        const route = state.destination && plan(state, state.destination)
        if (route) state.route = route
        else delete state.route
        state.progress = 0
      }
      const moves = ['travel', 'wait', 'waitForMarch', 'action', 'step'].includes(action.type)
      if (paused && moves) {
        const id = action.type === 'action' ? action.id : action.type
        events.push({ type: 'ACTION_UNAVAILABLE', action: id, because: paused })
        return { state, events }
      }
      // A new trip's first moments (a clock, a part beginning as it starts) happen as it
      // first marches or waits that day; a check they bring comes first.
      cap = {
        placeByPlace:
          (action.type === 'travel' || action.type === 'action' || action.type === 'resume') &&
          action.until === 'place',
        by: action.type === 'travel' ? (action.by ?? Infinity) : Infinity,
      }
      if (
        (action.type === 'travel' ||
          action.type === 'wait' ||
          action.type === 'waitForMarch' ||
          (action.type === 'action' && movers.has(action.id))) &&
        state.momentsDue !== undefined
      ) {
        const due = state.momentsDue
        delete state.momentsDue
        syncDay(state, events)
        const now = nextNamed(due - 1)
        if (now?.time === due && calendar.describe(due).day === state.day)
          for (const ref of now.refs) schedule(state, ref, events, undefined, doingFacts())
      }
      // A check those moments brought comes before setting off: the move waits for it.
      const setsOff =
        (action.type === 'travel' && action.by === undefined) ||
        (action.type === 'action' && movers.has(action.id))
      if (setsOff && state.pendingChecks.length) {
        events.push({ type: 'TRAVEL_STOPPED', reason: 'check', time: state.time })
        return { state, events }
      }
      switch (action.type) {
        case 'setDestination': {
          const strategy = action.strategy ?? 'fastest'
          const route = plan(state, action.place, strategy)
          if (!route) {
            events.push({ type: 'NO_ROUTE', to: action.place })
            break
          }
          if (state.route?.[1] !== route[1]) state.progress = 0
          state.destination = action.place
          state.route = route
          events.push({ type: 'ROUTE_PLANNED', route, strategy })
          break
        }
        case 'step':
          delete state.moving
          stepInside(state, action.to, events)
          break
        case 'travel':
          if (action.by === undefined) goOn(state, events)
          else journey(state, action.by, events)
          break
        case 'advanceTime':
          passTo(state, state.time + Math.max(0, action.minutes), events)
          break
        case 'wait':
          delete state.moving
          wait(state, action.until, events)
          break
        case 'skip': {
          if (action.until <= state.time) break
          const minutes = action.until - state.time
          const { day } = calendar.describe(action.until)
          const days = day - state.day
          delete state.moving
          delete state.momentsDue
          state.time = action.until
          if (days > 0) {
            state.day = day
            state.travelledToday = 0
            delete state.today
            delete state.yesterday
            delete state.reached
            state.speedToday = undefined
            delete state.actionsToday
          }
          events.push({ type: 'TIME_SKIPPED', minutes, days, time: state.time })
          break
        }
        case 'waitForMarch':
          delete state.moving
          waitForMarch(state, events)
          break
        case 'action':
          // As its moment takes it (for one member, by the host), or by the player.
          if (action.on !== undefined)
            takeAction(state, action.id, events, {
              on: action.on,
              facts: { ...doingFacts(), moment: action.on },
              quiet: true,
              ...(action.with && { with: action.with }),
            })
          else
            takeAction(state, action.id, events, {
              minutes: action.minutes,
              ...(action.with && { with: action.with }),
              // What an action gives a roll played again doesn't stop the step it plays again.
              ...(action.part ? { part: action.part } : { fresh: true }),
            })
          break
        case 'setMode': {
          if (action.mode === state.mode) break
          const because = modeUnavailable(state, action.mode, hostFacts)
          if (because)
            events.push({ type: 'ACTION_UNAVAILABLE', action: `mode.${action.mode}`, because })
          else state.mode = action.mode
          break
        }
        case 'setWeather':
          state.weather = action.weather
          break
        case 'resolveCheck': {
          const index = state.pendingChecks.findIndex((c) => c.id === action.id)
          if (index < 0) break
          const [check] = state.pendingChecks.splice(index, 1)
          const outcome = action.outcome ?? check.rolled ?? {}
          const set = { ...outcome.values }
          if (Object.keys(set).length) state.today = { ...state.today, ...set }
          if (outcome.weather !== undefined) state.weather = outcome.weather
          // The moment's next checks see what it set.
          // The checks of its moment after it are decided now, seeing what it set.
          const line = (state.queuedChecks ?? []).filter((q) => q.after === check.id)
          if (line.length) {
            state.queuedChecks = state.queuedChecks!.filter((q) => q.after !== check.id)
            if (!state.queuedChecks.length) delete state.queuedChecks
            for (const queued of line) {
              delete queued.after
              if (Object.keys(set).length) queued.set = { ...queued.set, ...set }
              if (outcome.weather !== undefined) queued.weather = outcome.weather
            }
          }
          if (outcome.speed !== undefined)
            state.speedToday = (state.speedToday ?? 1) * outcome.speed
          events.push({ type: 'CHECK_RESOLVED', id: action.id, outcome })
          // Right after it, its own moment (`checks.WEATHER`): before the rest of its line,
          // so they see what that moment's actions changed.
          const after = ref('checks', check.event)
          if (named.has(after)) {
            const was = { ...state.today }
            schedule(state, after, events, undefined, doingFacts())
            const changed = Object.fromEntries(
              Object.entries(state.today ?? {}).filter(([k, v]) => was[k] !== v),
            )
            if (Object.keys(changed).length)
              for (const queued of line) queued.set = { ...queued.set, ...changed }
          }
          if (line.length) decide(state, line, events)
          break
        }
        case 'resume': {
          const waiting = state.waiting
          // An action its checks held, once they're resolved: the rest of its steps.
          if (!waiting) {
            if (!state.pendingChecks.length && state.moving?.held) goOn(state, events)
            break
          }
          let choice: string | number | (string | number)[] | undefined
          if (waiting.ask) {
            const param = actions.all[waiting.action]?.params?.[waiting.ask]
            let held = state.moving
            while (held && !held.held) held = held.then
            const frame = held?.frames[0]
            // The choice as the action declares it (`3`, not `'3'`), or one the trip listed.
            // Its own choices: among those still offered, when a `where:` kept some.
            const one = (given: unknown) =>
              offered(param, waiting).find((c) => String(c) === String(given))
            // Nothing, where it may be left: the action ends at this step.
            if (action.none && param?.optional && frame) {
              frame.next = actionSteps(actions.all[waiting.action]).length
              delete state.waiting
              events.push({
                type: 'RESUMED',
                action: waiting.action,
                ask: waiting.ask,
                none: true,
                time: state.time,
              })
              if (!state.pendingChecks.length && state.moving) goOn(state, events)
              break
            }
            if (waiting.most !== undefined) {
              const given = action.choice ?? waiting.chosen ?? []
              const list = [...new Set((Array.isArray(given) ? given : [given]).map(one))]
              if (list.includes(undefined)) break
              const least = Math.min(waiting.least ?? 1, offered(param, waiting).length)
              if (list.length < least || list.length > waiting.most) break
              choice = list as (string | number)[]
            } else choice = one(action.choice ?? frame?.params?.[waiting.ask])
            if (choice === undefined) break
            if (frame) frame.params = { ...frame.params, [waiting.ask]: choice }
          }
          delete state.waiting
          events.push({
            type: 'RESUMED',
            action: waiting.action,
            ...(waiting.ask && {
              ask: waiting.ask,
              choice: Array.isArray(choice) ? choice.map(String) : String(choice),
            }),
            time: state.time,
          })
          // What it stopped goes on (not the trip's way on: it only goes on from the step).
          if (!state.pendingChecks.length && state.moving) goOn(state, events)
          break
        }
        case 'choose': {
          const waiting = state.waiting
          if (!waiting?.ask || waiting.most === undefined) break
          const one = String(action.choice)
          const all = offered(actions.all[waiting.action]?.params?.[waiting.ask], waiting)
          if (!all.some((c) => String(c) === one)) break
          const before = waiting.chosen ?? []
          const chosen = before.includes(one)
            ? before.filter((c) => c !== one)
            : [...before, one].slice(-waiting.most)
          state.waiting = { ...waiting, chosen }
          break
        }
        case 'moment':
          // A moment of the world, or one written as a condition that just turned true.
          if (isHostMoment(action.at) || isReactionMoment(action.at))
            schedule(state, action.at, events, undefined, doingFacts())
          break
        case 'roll':
          // A moment nothing names: only the roll comes of it.
          schedule(
            state,
            'roll',
            events,
            undefined,
            { ...doingFacts(), ...action.facts },
            undefined,
            action.resolve,
          )
          break
      }
      return { state, events }
    },
  }
}
