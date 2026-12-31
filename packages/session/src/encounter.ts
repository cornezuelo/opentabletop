import { matches, validateCondition, type Condition } from '@open-tabletop/conditions'
import {
  actionsWhere,
  momentRolls,
  qualify,
  refId,
  type TravelAction,
  type TravelRules,
  type Unavailable,
} from '@open-tabletop/travel-engine'
import { resolveChange } from '@open-tabletop/variables'
import {
  itemFacts,
  placesOf,
  type CharacterState,
  type Sheet,
} from '@open-tabletop/character-engine'
import { copySession } from './copy'
import { actingOf, PARTY_ID } from './party'
import { chooseTarget, ONE_TARGET } from './target'
import { alliedFightersHere, fightersHere } from './present'
import type { JournalEntry, LocalizedText, SessionState } from './index'

/** The two sides of an encounter: the party's (its members, or the party itself) and the foes'. */
export type Side = 'party' | 'foes'

/**
 * How a system's fights go (`encounter:` in `kind: system`, docs/conflicts.md): who acts
 * first, what the party may do on its turns, how long a round takes and when it ends by
 * itself. A system without it plays fights as a whole.
 */
export interface EncounterRules {
  /**
   * Who acts first: by side (`first`, unless an effect of `encounter.start` said otherwise,
   * `encounter.first`), or each participant by a value read once (highest first); or nobody
   * in turn (`none`): no rounds, the player acting with any of its actions open now, as
   * whoever acts, as in a game where only the player rolls (what foes do comes from the
   * outcomes of the player's rolls).
   */
  order:
    | { by: 'side'; first?: Side }
    /**
     * The value each one rolls: one for all, or one for each side (`{ party, foes }`); read
     * once, or again as each round begins (`each: round`), after that round's moment, so
     * what its actions did (a stance chosen) orders it.
     */
    | { by: 'participant'; value: string | Record<Side, string>; each?: 'round' }
    | { by: 'none' }
  /** The system's actions a member takes on its turn (ids): the only ones open in a fight. */
  actions: string[]
  /**
   * Those of them that don't end the turn (free actions), and at most how many each one takes
   * in a round (`most`, read acting as it; absent: any number).
   */
  free?: { actions: string[]; most?: string }
  /**
   * What a foe does on its turn when its template says nothing (`table.foe-turn`): rolled
   * acting as that foe (its template's `actions` first).
   */
  foes?: string
  /**
   * Whom a foe's turn aims at, chosen as it begins, before anything of it is rolled: one of
   * the party's members by a short form of `target` (`party.members.random`,
   * `party.members.lowest.values.health`), read by its table, and by every table it leads to,
   * as `encounter.target` (`characters[encounter.target].values.dodge`). Absent: none.
   */
  aim?: string
  /**
   * Whom a turn may aim at (a foe's or an ally's), read for each one as `candidate` (as a
   * parameter's `where`): one it doesn't hold for (unseen, fallen) is never gone for. With
   * nobody left, the turn aims at no one. Absent: anyone.
   */
  aimWhere?: Condition
  /**
   * What one of the party's allies does on its turn when its template says nothing
   * (`table.ally-turn`): rolled acting as that ally, as a foe's is.
   */
  allies?: string
  /**
   * Whom an ally's turn aims at, chosen as it begins, in the same short forms as `aim`
   * (`present.fighters.random`, `present.fighters.spread`), read as `encounter.target`.
   * Absent: none.
   */
  alliesAim?: string
  /**
   * How many turns each one takes in a round, one after another, read acting as each as
   * the round begins (`'{{1 + acting.values.ruthless}}'`); absent: one.
   */
  turns?: string
  /** Minutes a round takes (absent: none pass). */
  minutes?: number
  /** When it ends by itself: read after the encounter starts and after every turn. */
  ends?: Condition
  /**
   * When a turn is lost: read as each turn begins, acting as whoever's turn it is
   * (`acting.conditions: stunned`), before what was given until that turn counts down. Its
   * moment still comes; nothing else is done on it.
   */
  skip?: Condition
  /**
   * Whether a party with no characters fights as a whole, by its own sheet (`whole: true`).
   * Absent: a fight needs characters, and one asked for with none waits for them (the
   * journal says why), the trip going nowhere until it's fought or called off.
   */
  whole?: boolean
  /** What the party can't do with foes here and no fight going on. */
  standoff?: Standoff
  /**
   * Where each of the party stands in the fight (`position`): conditions of its sheet, the
   * first one held shown as that one's position on the stage (_In control_, _In a bad
   * spot_), each in a tone of the theme. Absent: none shown.
   */
  position?: Position[]
  /**
   * The party's cards that are the fight's tracks (`tracks`): those its `where` holds for,
   * read for each card held by one of the party (`item.tags: objective`, `item.about`), its
   * field `main` drawn as its track and those of `glance` said beside it (a rank). One about
   * someone here (`item.about`) is drawn on that one's card; one about nobody here, a card of
   * its own. Absent: none.
   */
  tracks?: TrackCards
}

/** Which cards of the party are a fight's tracks, and what's drawn of them. */
export interface TrackCards {
  where: Condition
  main: string
  glance?: string[]
}

/** One of the fight's tracks: a card held by one of the party, and whom it's about. */
export interface SceneTrack {
  /** Who holds it (a member, or the party). */
  holder: string
  /** The card's key (`objective-2`). */
  key: string
  /** Whom it's about, when that one is here (a foe's id); absent: a card of its own. */
  on?: string
}

/** One position a fight may put a character in: a condition of its sheet, and its tone. */
export interface Position {
  condition: string
  tone?: 'good' | 'warning' | 'danger' | 'accent'
}

/** The tones a position may take (the theme's). */
const POSITION_TONES = new Set(['good', 'warning', 'danger', 'accent'])

/**
 * A kind of scene a system declares besides its fight (`scenes.<id>` in `kind: system`): a
 * chase, a contest, a scene challenge. It goes as a fight does (the same keys, but a
 * standoff, which is the fight's), with a name the stage shows.
 */
export interface SceneKind extends EncounterRules {
  name?: LocalizedText
  description?: LocalizedText
}

/** What a scene's id can't be: the fight's own name, and what `encounter:` effects say. */
export const RESERVED_SCENES = new Set([
  'fight',
  'start',
  'end',
  'round',
  'turn',
  'first',
  'next',
  'scene',
])

/** The id `encounter.scene` reads for the system's fight (`encounter:`). */
export const FIGHT_SCENE = 'fight'

/**
 * The rules of the scene going on (`e.scene`, one of the system's `scenes`), or of its fight
 * (`encounter:`) when it's one; with none going on, the fight's (what a standoff reads).
 */
export function sceneRules(
  system: { encounter?: EncounterRules; scenes?: Record<string, SceneKind> },
  e: Pick<Encounter, 'scene'> | undefined,
): EncounterRules | undefined {
  return e?.scene !== undefined ? system.scenes?.[e.scene] : system.encounter
}

/**
 * The moment of a scene a trip hears (`encounter.start` for the fight's; another kind of
 * scene's are its own, `encounter.<id>.start`, so what follows a fight never follows a chase).
 */
export const sceneMoment = (
  scene: string | undefined,
  at: 'start' | 'round' | 'turn' | 'end',
): string => (scene === undefined ? `encounter.${at}` : `encounter.${scene}.${at}`)

/** Whether fights of these rules go in no turns (`order.by: none`). */
export const turnless = (rules: EncounterRules | undefined): boolean => rules?.order.by === 'none'

/**
 * A standoff (`encounter.standoff`): foes here and no fight going on. Either the actions it
 * closes, or the only ones it leaves open; travelling on is the system's to forbid.
 */
export interface Standoff {
  /** When there is one; absent: while anyone who fights is here (`present.fighters`). */
  when?: Condition
  closes?: string[]
  allows?: string[]
}

/**
 * Where an encounter is: `start` (asked for, not begun), `begun` (its start's actions done,
 * the order to read), `round` (a round to begin), `turn` (a turn to begin), `acting` (a
 * member's turn: the player chooses what to do), `playing` (a foe's or an ally's turn begun,
 * what it does still to come: something of its moment may wait for the player first), `sort`
 * (a round's moment done, the order to read again: the rules' `order.each: round`), `acted`
 * (the turn is done; a roll of it may still wait for the player, as the trip's checks do),
 * `shown` (a turn done, waiting for **Next** before a foe's, so each is read), `onward` (done
 * and read: on to the next), `end` (to end).
 */
export type EncounterStage =
  | 'start'
  | 'begun'
  | 'round'
  | 'sort'
  | 'turn'
  | 'acting'
  | 'playing'
  | 'acted'
  | 'shown'
  | 'onward'
  | 'end'

/** An encounter going on in a trip (play state, saved with it). */
export interface Encounter {
  stage: EncounterStage
  /**
   * The kind of scene it is, one the system declares (`scenes.<id>`); absent: the system's
   * fight (`encounter:`).
   */
  scene?: string
  /** The round (1 the first), 0 before it begins. */
  round: number
  /** Who acts, in order: members' ids (or the party's), and those present. */
  order: string[]
  /** The order as it was before somebody was given another turn this round (`encounter.next`). */
  usual?: string[]
  /** Whose turn it is in `order`. */
  turn: number
  /** The side an effect said goes first (`encounter.first`), over the system's. */
  first?: Side
  /** Who was acting before the encounter, given back when it ends. */
  acting?: string
  /** How many free actions each one has taken this round (the rules' `free`), by id. */
  freed?: Record<string, number>
  /** What the order was rolled by as the fight began, for its first round read again. */
  rolledAt?: number
  /** Whom the foe whose turn it is aims at (the rules' `aim`), chosen as its turn began. */
  target?: string
  /** It waits to begin for characters to fight it (the trip has none), already said. */
  nobody?: true
  /**
   * It goes in no turns (the rules' `order.by: none`): one round with no end, the party
   * choosing whenever the trip waits for nothing, whoever acts acting.
   */
  turnless?: true
}

/** Whether a fight waits for characters (`nobody`), the trip going nowhere meanwhile. */
export const fightWaits = (s: Pick<SessionState, 'encounter'>): boolean =>
  s.encounter?.stage === 'start' && !!s.encounter.nobody

/** Whether a system's fights are its characters' (a sheet to make them with, no `whole`). */
export const fightsNeedCharacters = (system: {
  encounter?: EncounterRules
  sheet?: unknown
}): boolean => !!system.encounter && !system.encounter.whole && !!system.sheet

/**
 * An effect on the encounter: `encounter: start` / `encounter: end` (or the id of another
 * kind of scene the system declares, `encounter: chase`, to start that one), and `encounter.first:
 * party` / `foes` (which side goes first: by side, over the rules'; by participant, that
 * side's whole before the other, each in the order it rolled); and `encounter.next: <id>`
 * (or `acting`): that one takes another turn, right after the one going on.
 */
export const ENCOUNTER_EFFECT = /^encounter(?:\.(first|next))?$/

/** The keys `encounter:` may have. */
const KEYS = new Set([
  'order',
  'actions',
  'free',
  'foes',
  'aim',
  'aimWhere',
  'allies',
  'alliesAim',
  'turns',
  'minutes',
  'ends',
  'skip',
  'whole',
  'standoff',
  'position',
  'tracks',
])

/** A system's `encounter:` read, with what's wrong in it (paths from `encounter`). */
export function parseEncounter(
  data: unknown,
  /** The ids of the system's actions. */
  actionIds: string[],
): { rules?: EncounterRules; errors: string[] } {
  const errors: string[] = []
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    return { errors: ['encounter: expected how its fights go (order, actions…)'] }
  const raw = data as Record<string, unknown>
  for (const key of Object.keys(raw))
    if (!KEYS.has(key)) errors.push(`encounter.${key}: unknown key`)
  let order: EncounterRules['order'] = { by: 'side' }
  const o = raw.order
  if (o !== undefined) {
    const by = typeof o === 'object' && o !== null ? (o as Record<string, unknown>).by : undefined
    const rest = (o ?? {}) as Record<string, unknown>
    if (by === 'side') {
      if (rest.first !== undefined && rest.first !== 'party' && rest.first !== 'foes')
        errors.push('encounter.order.first: expected party or foes')
      order = {
        by: 'side',
        ...((rest.first === 'party' || rest.first === 'foes') && { first: rest.first }),
      }
    } else if (by === 'participant') {
      for (const key of Object.keys(rest))
        if (!['by', 'value', 'each'].includes(key))
          errors.push(`encounter.order.${key}: unknown key`)
      if (rest.each !== undefined && rest.each !== 'round')
        errors.push('encounter.order.each: expected round (the order read again each round)')
      const each = rest.each === 'round' ? { each: 'round' as const } : {}
      const value = rest.value
      const written = (v: unknown) => typeof v === 'string' || typeof v === 'number'
      const sides =
        typeof value === 'object' && value !== null && !Array.isArray(value)
          ? (value as Record<string, unknown>)
          : undefined
      if (sides) {
        for (const key of Object.keys(sides))
          if (key !== 'party' && key !== 'foes')
            errors.push(`encounter.order.value.${key}: expected party or foes`)
        for (const side of ['party', 'foes'] as const)
          if (!written(sides[side]))
            errors.push(`encounter.order.value.${side}: expected what each one of this side rolls`)
        order = {
          by: 'participant',
          value: { party: String(sides.party ?? 0), foes: String(sides.foes ?? 0) },
          ...each,
        }
      } else {
        if (!written(value))
          errors.push(
            "encounter.order.value: expected what each one rolls ('{{acting.values.agility + 1d6}}'), or one for each side (party, foes)",
          )
        order = { by: 'participant', value: String(value ?? 0), ...each }
      }
    } else if (by === 'none') {
      for (const key of Object.keys(rest))
        if (key !== 'by') errors.push(`encounter.order.${key}: a fight in no turns has no ${key}`)
      order = { by: 'none' }
    } else errors.push('encounter.order.by: expected side, participant or none')
  }
  const actions: string[] = []
  if (raw.actions !== undefined && !Array.isArray(raw.actions))
    errors.push('encounter.actions: expected a list of the system’s actions (actions.attack)')
  ;((Array.isArray(raw.actions) ? raw.actions : []) as unknown[]).forEach((a, i) => {
    const id = refId('actions', a) ?? (typeof a === 'string' ? a : undefined)
    if (id === undefined || !actionIds.includes(id))
      errors.push(`encounter.actions.${i}: the system has no action "${String(a)}"`)
    else actions.push(id)
  })
  let free: EncounterRules['free']
  if (raw.free !== undefined) {
    const f = raw.free
    if (typeof f !== 'object' || f === null || Array.isArray(f))
      errors.push('encounter.free: expected its actions and how many a round (actions, most)')
    else {
      const given = f as Record<string, unknown>
      for (const key of Object.keys(given))
        if (key !== 'actions' && key !== 'most') errors.push(`encounter.free.${key}: unknown key`)
      const ids: string[] = []
      if (!Array.isArray(given.actions))
        errors.push(
          'encounter.free.actions: expected a list of the fight’s actions (actions.shout)',
        )
      else
        given.actions.forEach((a: unknown, i) => {
          const id = refId('actions', a) ?? (typeof a === 'string' ? a : undefined)
          if (id === undefined || !actions.includes(id))
            errors.push(
              `encounter.free.actions.${i}: "${String(a)}" isn't one of the fight's actions (encounter.actions)`,
            )
          else ids.push(id)
        })
      const { most } = given
      if (most !== undefined && typeof most !== 'number' && typeof most !== 'string')
        errors.push("encounter.free.most: expected how many a round (1, '{{acting.values.quick}}')")
      free = { actions: ids, ...(most !== undefined && { most: String(most) }) }
    }
  }
  if (raw.foes !== undefined && (typeof raw.foes !== 'string' || !raw.foes))
    errors.push('encounter.foes: expected what a foe does on its turn (table.foe-turn)')
  if (raw.aim !== undefined && (typeof raw.aim !== 'string' || !ONE_TARGET.test(raw.aim)))
    errors.push(
      'encounter.aim: expected whom a foe aims at (party.members.random, party.members.lowest.values.health, party.fighters.spread)',
    )
  if (raw.aimWhere !== undefined)
    errors.push(...validateCondition(raw.aimWhere, 'encounter.aimWhere'))
  if (raw.allies !== undefined && (typeof raw.allies !== 'string' || !raw.allies))
    errors.push('encounter.allies: expected what an ally does on its turn (table.ally-turn)')
  if (
    raw.alliesAim !== undefined &&
    (typeof raw.alliesAim !== 'string' || !ONE_TARGET.test(raw.alliesAim))
  )
    errors.push(
      'encounter.alliesAim: expected whom an ally aims at (present.fighters.random, present.fighters.spread)',
    )
  if (raw.turns !== undefined && typeof raw.turns !== 'string' && typeof raw.turns !== 'number')
    errors.push(
      "encounter.turns: expected how many turns each one takes ('{{1 + acting.values.extra}}')",
    )
  if (raw.minutes !== undefined && (typeof raw.minutes !== 'number' || raw.minutes < 0))
    errors.push('encounter.minutes: expected the minutes a round takes')
  if (raw.ends !== undefined) errors.push(...validateCondition(raw.ends, 'encounter.ends'))
  if (raw.skip !== undefined) errors.push(...validateCondition(raw.skip, 'encounter.skip'))
  if (raw.whole !== undefined && typeof raw.whole !== 'boolean')
    errors.push('encounter.whole: expected true or false')
  let standoff: Standoff | undefined
  if (raw.standoff !== undefined) {
    const s = raw.standoff
    if (typeof s !== 'object' || s === null || Array.isArray(s))
      errors.push('encounter.standoff: expected what it closes or allows (closes, allows, when)')
    else {
      const given = s as Record<string, unknown>
      standoff = {}
      for (const key of Object.keys(given))
        if (!['when', 'closes', 'allows'].includes(key))
          errors.push(`encounter.standoff.${key}: unknown key`)
      if (given.when !== undefined) {
        errors.push(...validateCondition(given.when, 'encounter.standoff.when'))
        standoff.when = given.when as Condition
      }
      if ((given.closes === undefined) === (given.allows === undefined))
        errors.push('encounter.standoff: expected either closes or allows')
      for (const key of ['closes', 'allows'] as const) {
        const list = given[key]
        if (list === undefined) continue
        if (!Array.isArray(list)) {
          errors.push(
            `encounter.standoff.${key}: expected a list of the system’s actions (actions.rest)`,
          )
          continue
        }
        standoff[key] = list.flatMap((a: unknown, i) => {
          const id = refId('actions', a) ?? (typeof a === 'string' ? a : undefined)
          if (id !== undefined && actionIds.includes(id)) return [id]
          errors.push(`encounter.standoff.${key}.${i}: the system has no action "${String(a)}"`)
          return []
        })
      }
    }
  }
  let position: Position[] | undefined
  if (raw.position !== undefined) {
    if (!Array.isArray(raw.position))
      errors.push(
        'encounter.position: expected a list of conditions of the sheet (in-control, or { condition, tone })',
      )
    else
      position = raw.position.flatMap((p: unknown, i): Position[] => {
        if (typeof p === 'string' && p) return [{ condition: p }]
        const given = (typeof p === 'object' && p !== null ? p : {}) as Record<string, unknown>
        const bad = Object.keys(given).filter((k) => k !== 'condition' && k !== 'tone')
        bad.forEach((k) => errors.push(`encounter.position.${i}.${k}: unknown key`))
        if (typeof given.condition !== 'string' || !given.condition) {
          errors.push(`encounter.position.${i}: expected a condition of the sheet`)
          return []
        }
        if (given.tone !== undefined && !POSITION_TONES.has(String(given.tone)))
          errors.push(`encounter.position.${i}.tone: expected good, warning, danger or accent`)
        return [
          {
            condition: given.condition,
            ...(POSITION_TONES.has(String(given.tone)) && {
              tone: given.tone as Position['tone'],
            }),
          },
        ]
      })
  }
  let tracks: TrackCards | undefined
  if (raw.tracks !== undefined) {
    const given = (
      typeof raw.tracks === 'object' && raw.tracks !== null && !Array.isArray(raw.tracks)
        ? raw.tracks
        : {}
    ) as Record<string, unknown>
    if (given !== raw.tracks)
      errors.push('encounter.tracks: expected which cards and their track (where, main, glance)')
    for (const key of Object.keys(given))
      if (!['where', 'main', 'glance'].includes(key))
        errors.push(`encounter.tracks.${key}: unknown key`)
    if (given.where === undefined)
      errors.push('encounter.tracks.where: expected which cards (item.tags: objective)')
    else errors.push(...validateCondition(given.where, 'encounter.tracks.where'))
    if (typeof given.main !== 'string' || !given.main)
      errors.push('encounter.tracks.main: expected the field drawn as the track (progress)')
    const glance = given.glance
    if (
      glance !== undefined &&
      (!Array.isArray(glance) || glance.some((g) => typeof g !== 'string' || !g))
    )
      errors.push('encounter.tracks.glance: expected a list of fields said beside it (rank)')
    if (given.where !== undefined && typeof given.main === 'string')
      tracks = {
        where: given.where as Condition,
        main: given.main,
        ...(Array.isArray(glance) && { glance: glance.map(String) }),
      }
  }
  if (order.by === 'none')
    for (const key of ['turns', 'minutes', 'skip', 'free', 'foes', 'aim', 'allies', 'alliesAim'])
      if (raw[key] !== undefined)
        errors.push(`encounter.${key}: a fight in no turns (order.by: none) has no ${key}`)
  if (errors.length) return { errors }
  return {
    rules: {
      order,
      actions,
      ...(free && { free }),
      ...(typeof raw.foes === 'string' && raw.foes && { foes: raw.foes }),
      ...(typeof raw.aim === 'string' && { aim: raw.aim }),
      ...(raw.aimWhere !== undefined && { aimWhere: raw.aimWhere as Condition }),
      ...(typeof raw.allies === 'string' && raw.allies && { allies: raw.allies }),
      ...(typeof raw.alliesAim === 'string' && { alliesAim: raw.alliesAim }),
      ...((typeof raw.turns === 'string' || typeof raw.turns === 'number') && {
        turns: String(raw.turns),
      }),
      ...(typeof raw.minutes === 'number' && { minutes: raw.minutes }),
      ...(raw.ends !== undefined && { ends: raw.ends as Condition }),
      ...(raw.skip !== undefined && { skip: raw.skip as Condition }),
      ...(raw.whole === true && { whole: true }),
      ...(standoff && { standoff }),
      ...(position && { position }),
      ...(tracks && { tracks }),
    },
    errors,
  }
}

/**
 * A system's `scenes:` read: the kinds of scene it declares besides its fight, each as
 * `encounter:` is (`parseEncounter`) with a name, and what's wrong in them (paths from
 * `scenes`).
 */
export function parseScenes(
  data: unknown,
  /** The ids of the system's actions. */
  actionIds: string[],
): { scenes: Record<string, SceneKind>; errors: string[] } {
  const scenes: Record<string, SceneKind> = {}
  const errors: string[] = []
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    return { scenes, errors: ['scenes: expected its kinds of scene by id (chase: { order… })'] }
  for (const [id, value] of Object.entries(data as Record<string, unknown>)) {
    const at = `scenes.${id}`
    if (RESERVED_SCENES.has(id) || !/^[A-Za-z0-9][\w-]*$/.test(id)) {
      errors.push(
        `${at}: a scene can't be called "${id}"${RESERVED_SCENES.has(id) ? ` (${[...RESERVED_SCENES].join(', ')} are taken: the fight is \`encounter:\`)` : ''}`,
      )
      continue
    }
    const given = (
      typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {}
    ) as Record<string, unknown>
    const { name, description, ...rest } = given
    if (rest.standoff !== undefined)
      errors.push(`${at}.standoff: a standoff is the fight's (encounter.standoff)`)
    delete rest.standoff
    const text = (v: unknown) =>
      typeof v === 'string' ||
      (typeof v === 'object' &&
        v !== null &&
        !Array.isArray(v) &&
        Object.values(v).every((x) => typeof x === 'string'))
    if (name !== undefined && !text(name)) errors.push(`${at}.name: expected a text`)
    if (description !== undefined && !text(description))
      errors.push(`${at}.description: expected a text`)
    const parsed = parseEncounter(value === given ? rest : value, actionIds)
    errors.push(...parsed.errors.map((e) => e.replace(/^encounter\b/, at)))
    if (parsed.rules)
      scenes[id] = {
        ...parsed.rules,
        ...(text(name) && { name: name as LocalizedText }),
        ...(text(description) && { description: description as LocalizedText }),
      }
  }
  return { scenes, errors }
}

/**
 * The player's actions that start a fight (an effect `encounter: start` of theirs, or of an
 * action they take): with one, a host needs no button of its own to start one by hand.
 */
export const fightStarters = (rules: TravelRules): string[] =>
  actionsWhere(
    rules,
    (s) => (s.effects as Record<string, unknown> | undefined)?.encounter === 'start',
  ).filter((id) => !rules.actions?.[id]?.on)

/**
 * The party's side: its members (or the party itself when it's played as a whole), then its
 * allies here that fight.
 */
const partySide = (s: SessionState): string[] => [
  ...(s.members?.length ? s.members.map((m) => m.id) : [PARTY_ID]),
  ...alliedFightersHere(s).map((p) => p.character.id),
]

/** Whether one taking part is one of the party's allies: on its side, played by the system. */
export const isAlly = (s: SessionState, id: string): boolean =>
  alliedFightersHere(s).some((p) => p.character.id === id)

/** Whether one is an ally whose turns the player plays (its template's `played`). */
const isPlayed = (s: SessionState, id: string): boolean =>
  alliedFightersHere(s).some((p) => p.character.id === id && p.played)

/** Whether one's turns play by themselves (a foe's, an ally's), not by the player. */
const playsItself = (s: SessionState, id: string): boolean =>
  sideOf(s, id) === 'foes' || (isAlly(s, id) && !isPlayed(s, id))
/** Those of the foes' side here now: those present that fight. */
const foesSide = (s: SessionState): string[] => fightersHere(s).map((p) => p.character.id)

/** The side of one taking part. */
export const sideOf = (s: SessionState, id: string): Side =>
  partySide(s).includes(id) ? 'party' : 'foes'

/** A participant's name: a member's or a copy's (its id if none); the party's ('' if none). */
export function participantName(s: SessionState, id: string): string {
  if (id === PARTY_ID) return s.party?.name ?? ''
  return participant(s, id)?.name ?? leftName(s, id) ?? id
}

/** The name one of those present had when it left (fell, fled): the journal says it. */
export function leftName(s: Pick<SessionState, 'journal'>, id: string): string | undefined {
  const left = s.journal.findLast((e) => e.code === 'PRESENT_LEFT' && e.data?.id === id)
  return typeof left?.data?.name === 'string' ? left.data.name : undefined
}

/**
 * One taking part in a fight as a character: a member, one of those present, or the party
 * played as a whole (its own sheet); none when it isn't one.
 */
export function participant(s: SessionState, id: string): CharacterState | undefined {
  if (id === PARTY_ID) return s.party
  return (
    s.members?.find((m) => m.id === id) ?? s.present?.find((p) => p.character.id === id)?.character
  )
}

/**
 * The fight's tracks (`encounter.tracks`): the cards its `where` holds for among the
 * party's (its members' and its own), each on whom it's about when that one is here.
 */
export function sceneTracks(
  s: SessionState,
  rules: EncounterRules | undefined,
  sheetOf: (c: CharacterState) => Sheet | undefined,
): SceneTrack[] {
  const cards = rules?.tracks
  if (!cards) return []
  const here = new Set((s.present ?? []).map((p) => p.character.id))
  const holders = [...(s.members ?? []), ...(s.party ? [s.party] : [])]
  return holders.flatMap((c) => {
    const all = c.items ?? []
    const places = placesOf(sheetOf(c)?.items, c)
    return all
      .filter((i) => !i.unknown && matches(cards.where, itemFacts(i, all, places)))
      .map((i) => ({
        holder: c.id,
        key: i.key,
        ...(i.about !== undefined && here.has(i.about) && { on: i.about }),
      }))
  })
}

/**
 * What conditions and tables read of an encounter (`encounter.*`): the kind of scene it is
 * (`fight`, or one of the system's `scenes`), the round, whose turn it is and that one's side,
 * and the order; nothing before it begins.
 */
export function encounterFacts(s: SessionState): Record<string, unknown> | undefined {
  const e = s.encounter
  if (!e || e.stage === 'start') return undefined
  const turn = e.turnless ? undefined : e.order[e.turn]
  return {
    scene: e.scene ?? FIGHT_SCENE,
    round: e.round,
    order: [...e.order],
    ...(turn !== undefined && e.round > 0 && { turn, side: sideOf(s, turn) }),
    ...(e.target !== undefined && { target: e.target }),
  }
}

/** One taking part in an encounter, as a fight panel shows it. */
export interface Fighter {
  id: string
  name: string
  side: Side
  /** Whether it's this one's turn now. */
  acting: boolean
  /** Whether it has had its turn this round. */
  done: boolean
  /** Whether it's gone (fled, fallen, left the place): it leaves the order next round. */
  gone: boolean
  /** One of the party's allies: on its side, its turns played by the system. */
  ally?: true
  /** Its character (its values and conditions, and the sheet they're of), if it's one. */
  character?: CharacterState
}

/**
 * An encounter as a fight panel shows it: the round, who acts in order and whose turn it is,
 * and whether the player is to choose (a turn of the party's); nothing before it begins.
 */
export function encounterView(s: SessionState):
  | {
      round: number
      fighters: Fighter[]
      choosing: boolean
      /** A foe's turn done, the fight waiting for Next: who acts next (its id). */
      next?: string
      /** It goes in no turns: no round or order to show, whoever acts choosing. */
      turnless?: true
    }
  | undefined {
  const e = s.encounter
  if (!e || e.round === 0) return undefined
  if (e.turnless) {
    const who = actingOf(s)
    return {
      round: e.round,
      choosing: e.stage === 'acting' && !waits(s),
      turnless: true,
      fighters: e.order.map((id) => ({
        id,
        name: participantName(s, id),
        side: sideOf(s, id),
        acting: id === who || (id === PARTY_ID && who === undefined),
        done: false,
        gone: !stillHere(s, id),
        ...(isAlly(s, id) && { ally: true as const }),
        ...(participant(s, id) && { character: participant(s, id) }),
      })),
    }
  }
  // A turn taken whose action waits for the player (whom to strike) is still going on.
  const busy = e.stage === 'acted' && waits(s)
  const shown = e.stage === 'shown'
  const now = e.stage === 'acting' || e.stage === 'playing' || e.stage === 'turn' || busy
  return {
    round: e.round,
    // A free action that waits for the player (whom on) comes before the turn goes on.
    choosing: e.stage === 'acting' && !waits(s),
    ...(shown && {
      next: [...e.order.slice(e.turn + 1), ...e.order].find((id) => stillHere(s, id)),
    }),
    fighters: e.order.map((id, i) => ({
      id,
      name: participantName(s, id),
      side: sideOf(s, id),
      acting: i === e.turn && now,
      done: i < e.turn || (i === e.turn && (e.stage === 'acted' || shown) && !busy),
      gone: !stillHere(s, id),
      ...(isAlly(s, id) && { ally: true as const }),
      ...(participant(s, id) && { character: participant(s, id) }),
    })),
  }
}

/** Effects on the encounter (in place): started, ended, a side said to go first, one to go next. */
export function changeEncounter(
  s: Pick<SessionState, 'encounter' | 'acting' | 'members'>,
  path: string,
  change: unknown,
): void {
  const part = ENCOUNTER_EFFECT.exec(path)?.[1]
  if (part === 'next') {
    const e = s.encounter
    const id = change === 'acting' ? actingOf(s) : change
    if (e && e.round > 0 && typeof id === 'string' && e.order.includes(id)) {
      e.usual ??= [...e.order]
      e.order.splice(e.turn + 1, 0, id)
    }
    return
  }
  if (part === 'first') {
    if ((change === 'party' || change === 'foes') && s.encounter) s.encounter.first = change
    return
  }
  // The fight (`start`), or another kind of scene the system declares, by its id (`chase`).
  if (typeof change === 'string' && change && change !== 'end' && !s.encounter)
    s.encounter = {
      stage: 'start',
      ...(change !== 'start' && { scene: change }),
      round: 0,
      order: [],
      turn: 0,
      ...(s.acting !== undefined && { acting: s.acting }),
    }
  else if (change === 'end' && s.encounter && s.encounter.stage !== 'start')
    s.encounter.stage = 'end'
  else if (change === 'end') delete s.encounter
}

/**
 * Who acts and in which order: by side (the one said first, then the other), or each one by
 * the value it rolls (highest first; on a tie, the party's side first, then as listed), the
 * whole of a side an effect said goes first (`encounter.first`) before the other.
 */
function orderOf(
  s: SessionState,
  rules: EncounterRules,
  context: Record<string, unknown>,
  /** What its rolls are seeded by (absent: the journal's next entry). */
  seed: number = s.nextEntry,
): string[] {
  const party = partySide(s)
  const foes = foesSide(s)
  if (rules.order.by === 'side') {
    const first = s.encounter?.first ?? rules.order.first ?? 'party'
    return first === 'party' ? [...party, ...foes] : [...foes, ...party]
  }
  if (rules.order.by === 'none') return [...party, ...foes]
  const { value } = rules.order
  const characters = (context.characters ?? {}) as Record<string, unknown>
  const rolled = [...party, ...foes].map((id, i) => {
    const roller = momentRolls(s.travel, s.travel.location, `encounter|${seed}|${id}`)
    const read = { ...context, acting: characters[id] ?? {} }
    const written = typeof value === 'string' ? value : value[i < party.length ? 'party' : 'foes']
    const n = Number(String(resolveChange(`=${written}`, read, roller)).slice(1))
    return { id, n: Number.isFinite(n) ? n : 0, party: i < party.length, i }
  })
  const said = s.encounter?.first
  const ahead = (r: { party: boolean }) =>
    said === undefined ? 0 : r.party === (said === 'party') ? 1 : 0
  rolled.sort(
    (a, b) => ahead(b) - ahead(a) || b.n - a.n || Number(b.party) - Number(a.party) || a.i - b.i,
  )
  return rolled.map((r) => r.id)
}

/**
 * The order with each one as many times in a row as the turns it takes this round (the
 * rules' `turns`, read acting as each; at least one).
 */
function withTurns(
  s: SessionState,
  rules: EncounterRules,
  context: Record<string, unknown>,
  order: string[],
): string[] {
  const once = order.filter((id, i) => order.indexOf(id) === i)
  if (rules.turns === undefined) return once
  const characters = (context.characters ?? {}) as Record<string, unknown>
  return once.flatMap((id) => {
    const roller = momentRolls(s.travel, s.travel.location, `encounter.turns|${s.nextEntry}|${id}`)
    const read = { ...context, acting: characters[id] ?? {} }
    const n = Number(String(resolveChange(`=${rules.turns}`, read, roller)).slice(1))
    return Array.from({ length: Number.isFinite(n) ? Math.max(1, Math.floor(n)) : 1 }, () => id)
  })
}

/** Whether one may be aimed at now (the rules' `aimWhere`, read of it as `candidate`). */
const mayAimAt =
  (rules: EncounterRules, s: SessionState, context: Record<string, unknown>) =>
  (id: string): boolean =>
    !rules.aimWhere ||
    matches(rules.aimWhere, qualify({ ...context, candidate: id }), {
      roller: momentRolls(s.travel, s.travel.location, `encounter.aimWhere|${s.nextEntry}|${id}`),
    })

/** Whether the trip waits for the player before an encounter can go on. */
const waits = (s: SessionState): boolean =>
  !!s.travel.pendingChecks.length || !!s.travel.waiting || !!s.sharing?.length || !!s.asking?.length

/** Whether one taking part is still here: a member, the party, or a copy at the party's place. */
const stillHere = (s: SessionState, id: string): boolean =>
  partySide(s).includes(id) || foesSide(s).includes(id)

/**
 * Plays an encounter on as far as it goes by itself (docs/conflicts.md): its moments
 * (`encounter.start`, `.round`, `.turn`, `.end`, said to the trip by `step`), its order,
 * each turn (`acting` is whoever's turn it is), the rounds (with their minutes) and its end.
 * It stops at a member's turn (the player chooses), or when the trip waits for the player
 * (a roll of theirs among them, a foe's too: the trip's `rollWay`).
 */
export function driveEncounter(
  /**
   * The rules it goes by: those of the scene going on, read as each step of it begins (a
   * scene may start another), or the same rules for all.
   */
  given: EncounterRules | undefined | ((e: Encounter) => EncounterRules | undefined),
  input: { state: SessionState; entries: JournalEntry[] },
  step: (s: SessionState, action: TravelAction) => { state: SessionState; entries: JournalEntry[] },
  /** What conditions read now (the trip's context), for the order and `ends`. */
  context: (s: SessionState) => Record<string, unknown>,
  /**
   * What a foe (or an ally) rolls on its turn (full id): its template's `actions`, else the
   * rules' `foes` (`allies`); none, and its turn is only the moment.
   */
  foeTable: (s: SessionState, id: string) => string | undefined = () => undefined,
  /** Counts down the conditions given for a while (a new round, one's turn, the end). */
  lapse: (
    s: SessionState,
    unit: 'rounds' | 'turns' | 'end',
    who?: string,
  ) => { state: SessionState; entries: JournalEntry[] } = (state) => ({ state, entries: [] }),
  /** Whether a fight with nobody to fight it waits for characters (the system has a sheet). */
  canWait = false,
): { state: SessionState; entries: JournalEntry[] } {
  let { state } = input
  const entries = [...input.entries]
  const rulesOf = (e: Encounter | undefined) =>
    e === undefined ? undefined : typeof given === 'function' ? given(e) : given
  let rules = rulesOf(state.encounter)
  const line = (code: string, data: Record<string, unknown> = {}) => {
    state = copySession(state)
    const entry: JournalEntry = {
      id: `j${state.nextEntry++}`,
      time: state.travel.time,
      at: new Date().toISOString(),
      source: 'travel',
      code,
      data,
    }
    state.journal.push(entry)
    entries.push(entry)
  }
  const say = (action: TravelAction) => {
    const done = step(state, action)
    state = done.state
    entries.push(...done.entries)
  }
  const edit = (change: (e: Encounter, s: SessionState) => void) => {
    state = copySession(state)
    change(state.encounter!, state)
  }
  /** Whom one's turn goes for, by the side it's on now (kept as the fight's `target`). */
  const aimAs = (id: string, e: Encounter): string | undefined => {
    const aim =
      sideOf(state, id) === 'foes' ? rules?.aim : isAlly(state, id) ? rules?.alliesAim : undefined
    const target =
      rules && aim
        ? chooseTarget(
            aim,
            state,
            momentRolls(state.travel, state.travel.location, `encounter.aim|${state.nextEntry}`),
            id,
            e.order,
            mayAimAt(rules, state, context(state)),
          )
        : undefined
    edit((e) => {
      if (target !== undefined) e.target = target
      else delete e.target
    })
    return target
  }
  const ends = () => {
    if (!rules?.ends) return false
    const read = context(state)
    const roller = momentRolls(
      state.travel,
      state.travel.location,
      `encounter.end|${state.nextEntry}`,
    )
    return matches(rules.ends, qualify(read), { roller })
  }
  for (let guard = 0; guard < 500 && state.encounter && !waits(state); guard++) {
    const e = state.encounter
    rules = rulesOf(e)
    // A system without fights in turns (or without that kind of scene): an encounter asked
    // for is none.
    if (!rules) {
      state = copySession(state)
      delete state.encounter
      break
    }
    const moment = (at: 'start' | 'round' | 'turn' | 'end') =>
      say({ type: 'moment', at: sceneMoment(e.scene, at) })
    /** What the journal says of the kind of scene it is (none for the fight). */
    const kind = e.scene !== undefined ? { scene: e.scene } : {}
    switch (e.stage) {
      case 'start':
        // Nobody to fight it: a party with no characters, in a system whose fights need them.
        if (!rules.whole && !state.members?.length) {
          // With no sheet to make any with, there's none to wait for; else it waits for them.
          const said = e.nobody
          if (canWait) edit((e) => (e.nobody = true))
          else {
            state = copySession(state)
            delete state.encounter
          }
          if (!said) line('ENCOUNTER_NOBODY', canWait ? { waits: true } : {})
          return { state, entries }
        }
        edit((e) => {
          e.stage = 'begun'
          delete e.nobody
        })
        line('ENCOUNTER_STARTED', kind)
        moment('start')
        break
      case 'begun': {
        if (rules.order.by === 'none') {
          // No turns: everyone at the table, the party choosing from now on.
          const order = [...partySide(state), ...foesSide(state)]
          edit((e) =>
            Object.assign(e, { order, round: 1, turn: 0, stage: 'acting', turnless: true }),
          )
          if (ends()) edit((e) => (e.stage = 'end'))
          break
        }
        const rolledAt = state.nextEntry
        const order = withTurns(state, rules, context(state), orderOf(state, rules, context(state)))
        edit((e) => Object.assign(e, { order, round: 1, turn: 0, stage: 'round', rolledAt }))
        if (ends()) edit((e) => (e.stage = 'end'))
        break
      }
      case 'round': {
        // The order read again each round: once the round's moment is done (and what it
        // asked answered), before its first turn.
        const again = rules.order.by === 'participant' && rules.order.each === 'round'
        edit((e) => (e.stage = again ? 'sort' : 'turn'))
        line('ENCOUNTER_ROUND', { round: e.round, ...kind })
        // What was given for some rounds counts one down (after the first round).
        if (e.round > 1) {
          const done = lapse(state, 'rounds')
          state = done.state
          entries.push(...done.entries)
        }
        moment('round')
        break
      }
      case 'sort': {
        // The first round's dice are those rolled as the fight began: the same order, unless
        // its moment changed what it reads.
        const seed = e.round === 1 ? e.rolledAt : undefined
        const order = withTurns(
          state,
          rules,
          context(state),
          orderOf(state, rules, context(state), seed),
        )
        edit((e) => {
          Object.assign(e, { order, turn: 0, stage: 'turn' })
          delete e.rolledAt
        })
        if (!order.length) edit((e) => (e.stage = 'end'))
        break
      }
      case 'turn': {
        const id = e.order[e.turn]
        if (id === undefined || !stillHere(state, id)) {
          edit((e) => (e.stage = 'acted'))
          break
        }
        const side = sideOf(state, id)
        const ally = isAlly(state, id)
        if (id !== PARTY_ID) edit((_, s) => (s.acting = id))
        // Whom a foe aims at (or an ally), chosen before its turn: what it rolls reads it.
        const target = aimAs(id, e)
        // A turn lost (the system's `skip`, acting as this one) passes, its moment said.
        const skipped =
          !!rules.skip &&
          matches(rules.skip, qualify(context(state)), {
            roller: momentRolls(
              state.travel,
              state.travel.location,
              `encounter.skip|${state.nextEntry}`,
            ),
          })
        // The party's turns wait for the player; the foes' and its allies' go by themselves.
        edit((e) => (e.stage = skipped ? 'acted' : playsItself(state, id) ? 'playing' : 'acting'))
        line('ENCOUNTER_TURN', {
          id,
          name: participantName(state, id),
          side,
          ...(ally && { ally: true }),
          round: e.round,
          ...(target !== undefined && { target, targetName: participantName(state, target) }),
        })
        if (skipped) line('ENCOUNTER_SKIPPED', { id, name: participantName(state, id) })
        // What it was given until its own turn counts one down.
        const lapsed = lapse(state, 'turns', id)
        state = lapsed.state
        entries.push(...lapsed.entries)
        moment('turn')
        break
      }
      case 'playing': {
        // A foe (or an ally) still standing does what its table says, acting as itself, once
        // what its turn began with asks nothing more (its roll may be the player's, waiting
        // as a check does: the trip's Rolls).
        const id = e.order[e.turn]
        edit((e) => (e.stage = 'acted'))
        // It changed sides as its turn began: it goes for somebody else, or for nobody.
        const turned =
          id !== undefined &&
          e.target !== undefined &&
          sideOf(state, e.target) === sideOf(state, id)
        if (turned && aimAs(id, e) === undefined) break
        const table = id !== undefined && stillHere(state, id) ? foeTable(state, id) : undefined
        if (table) say({ type: 'roll', resolve: table })
        break
      }
      case 'acting':
        // A free action taken goes on with the turn, unless the fight is over with it; in no
        // turns, anything done may have ended it.
        if ((e.turnless || freesTaken(e, e.order[e.turn])) && ends()) {
          edit((e) => (e.stage = 'end'))
          break
        }
        return { state, entries }
      case 'shown':
        return { state, entries }
      case 'acted':
      case 'onward': {
        if (ends()) {
          edit((e) => (e.stage = 'end'))
          break
        }
        if (e.turnless) {
          // No turns: those gone leave the table, those come since join it; the party chooses.
          const kept = e.order.filter((id) => stillHere(state, id))
          const come = [...partySide(state), ...foesSide(state)].filter((id) => !kept.includes(id))
          edit((e) => Object.assign(e, { order: [...kept, ...come], stage: 'acting' }))
          break
        }
        // A turn is read before a foe's (or an ally's): the fight waits for Next (unless the
        // player plays them at once, or skips pauses), so what a companion's blow did, or a
        // foe's, is seen before the next one plays by itself. A member's turn waits anyway.
        if (e.stage === 'acted' && !state.foesAtOnce && !state.skipPauses) {
          const id = e.order[e.turn]
          const next = [...e.order.slice(e.turn + 1), ...e.order].find((o) => stillHere(state, o))
          if (id !== undefined && next && playsItself(state, next)) {
            edit((e) => (e.stage = 'shown'))
            return { state, entries }
          }
        }
        if (e.turn + 1 < e.order.length) {
          edit((e) => {
            e.turn++
            e.stage = 'turn'
          })
          break
        }
        // A new round: those gone leave the order, those come since join it at its end.
        const kept = (e.usual ?? e.order).filter((id) => stillHere(state, id))
        const come = [...partySide(state), ...foesSide(state)].filter((id) => !kept.includes(id))
        if (!kept.length && !come.length) {
          edit((e) => (e.stage = 'end'))
          break
        }
        const order = withTurns(state, rules, context(state), [...kept, ...come])
        edit((e) =>
          Object.assign(e, {
            order,
            turn: 0,
            round: e.round + 1,
            stage: 'round',
          }),
        )
        edit((e) => {
          delete e.freed
          delete e.usual
        })
        if (rules.minutes) say({ type: 'advanceTime', minutes: rules.minutes })
        break
      }
      case 'end': {
        const rounds = e.turnless ? 0 : e.round
        edit((e, s) => {
          if (e.acting !== undefined) s.acting = e.acting
          else if (s.members?.length) delete s.acting
          delete s.encounter
        })
        line('ENCOUNTER_ENDED', { rounds, ...kind })
        // What was given for a while ends with the fight.
        const over = lapse(state, 'end')
        state = over.state
        entries.push(...over.entries)
        moment('end')
        break
      }
    }
  }
  return { state, entries }
}

/** How many free actions one has taken this round. */
const freesTaken = (e: Encounter, id: string | undefined): number =>
  (id !== undefined && e.freed?.[id]) || 0

/**
 * Whether an action taken now on a turn of the party's would be a free one, leaving the turn
 * to whoever's it is; with no more of them this round, `spent`. Not a free one: undefined.
 */
export function freeAction(
  s: SessionState,
  rules: EncounterRules | undefined,
  id: string,
  context: () => Record<string, unknown>,
): 'open' | 'spent' | undefined {
  if (!s.encounter || !rules?.free?.actions.includes(id)) return undefined
  const { most } = rules.free
  if (most === undefined) return 'open'
  const n = Number(String(resolveChange(`=${most}`, context(), () => 0)).slice(1))
  const taken = freesTaken(s.encounter, s.encounter.order[s.encounter.turn])
  return taken < (Number.isFinite(n) ? n : 0) ? 'open' : 'spent'
}

/**
 * Marks a member's turn taken (in place) when the action is one of the encounter's, taken on
 * that turn: once it's done, the turn passes. A free one is counted, the turn still theirs.
 */
export function takingTurn(
  s: SessionState,
  rules: EncounterRules | undefined,
  action: TravelAction,
): void {
  if (
    rules &&
    s.encounter?.stage === 'acting' &&
    action.type === 'action' &&
    s.encounter.turnless
  ) {
    // No turns: whatever is done, the fight is looked at again (it may be over).
    s.encounter.stage = 'acted'
    return
  }
  if (
    rules &&
    s.encounter?.stage === 'acting' &&
    action.type === 'action' &&
    rules.actions.includes(action.id)
  ) {
    const e = s.encounter
    const who = e.order[e.turn]
    if (rules.free?.actions.includes(action.id))
      e.freed = { ...e.freed, [who]: freesTaken(e, who) + 1 }
    else e.stage = 'acted'
  }
}

/**
 * What an encounter closes (in place), while it goes on: travelling and the trip's other
 * actions; its own actions when it isn't a turn of the party's. Outside a fight, what the
 * rules' `standoff` closes while foes are here.
 */
export function encounterAvailability(
  s: SessionState,
  rules: EncounterRules | undefined,
  actionIds: string[],
  out: Record<string, Unavailable | EncounterUnavailable | FollowsUnavailable>,
  /** What conditions read now, acting as whoever's turn it is: how many free actions (`free`). */
  context: () => Record<string, unknown> = () => ({}),
): void {
  if (!rules) return
  if (!s.encounter) {
    if (!rules.standoff) return
    const closed = actionIds.filter((id) => !out[id] && standoffCloses(s, rules, id))
    if (closed.length && inStandoff(s, rules, context))
      for (const id of closed) out[id] = { encounter: 'standoff' }
    return
  }
  if (fightWaits(s)) {
    out.travel = { encounter: 'nobody' }
    for (const id of actionIds) out[id] ??= { encounter: 'nobody' }
    return
  }
  const turn = s.encounter.stage === 'acting'
  // A fight is the reason travelling waits, whatever else would stop it too (foes besetting).
  out.travel = { encounter: 'fight' }
  // In no turns, the player may do anything a move of theirs is (the fight's own on its
  // stage, the rest under them); only travelling waits.
  if (s.encounter.turnless) return
  for (const id of actionIds) {
    if (out[id]) continue
    if (!rules.actions.includes(id)) out[id] = { encounter: 'fight' }
    else if (!turn) out[id] = { encounter: 'turn' }
    else if (freeAction(s, rules, id, context) === 'spent') out[id] = { encounter: 'free' }
  }
}

/** Whether the rules' `standoff` would close this action (foes here, no fight going on). */
const standoffCloses = (s: SessionState, rules: EncounterRules, id: string): boolean =>
  !s.encounter &&
  (rules.standoff?.allows
    ? !rules.standoff.allows.includes(id)
    : !!rules.standoff?.closes?.includes(id))

/** Whether there's a standoff now: its `when`, or anyone here who fights. */
function inStandoff(
  s: SessionState,
  rules: EncounterRules,
  context: () => Record<string, unknown>,
): boolean {
  const when = rules.standoff?.when
  if (when === undefined) return fightersHere(s).length > 0
  return matches(when, qualify(context()), {
    roller: momentRolls(s.travel, s.travel.location, `encounter.standoff|${s.nextEntry}`),
  })
}

/** Whether a standoff closes this action now. */
export const standoffStops = (
  s: SessionState,
  rules: EncounterRules | undefined,
  id: string,
  context: () => Record<string, unknown>,
): boolean => !!rules && standoffCloses(s, rules, id) && inStandoff(s, rules, context)

/**
 * Why an action can't be taken because of an encounter: `fight`, not during one; `turn`, not
 * now (it isn't a turn of the party's); `free`, no more free actions this round; `nobody`,
 * one waits for characters to fight it; `standoff`, foes are here and no fight goes on.
 */
export type EncounterUnavailable = {
  encounter: 'fight' | 'turn' | 'free' | 'nobody' | 'standoff'
}

/**
 * Why an action that follows another (`follows`) can't be taken now: that one wasn't the last
 * thing done. `follows` lists what it follows (`actions.attack`).
 */
export type FollowsUnavailable = { follows: string[] }
