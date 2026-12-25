import { dayClock, PART_REF } from './day'
import type { Calendar } from '@open-tabletop/time'
import { matches, validateCondition, type Condition } from '@open-tabletop/conditions'
import { hasVariables, type Bounds, type Roller } from '@open-tabletop/variables'
import { z } from 'zod'

/**
 * Whether a moment of the day is a clock or a part of the calendar's day (`time.meal.supper`);
 * a part without `time.` says what it meant.
 */
const checkDayMoment = (value: unknown, ctx: z.RefinementCtx) => {
  if (typeof value !== 'string' || /^\d{1,2}:\d{2}$/.test(value) || PART_REF.test(value)) return
  const meant = PART_REF.test(`time.${value}`) ? ` (did you mean time.${value}?)` : ''
  ctx.addIssue({
    code: 'custom',
    message: `expected a clock (06:00) or a part of the day (time.meal.supper)${meant}`,
  })
}
/** A moment of the day: a clock, or when a part of the calendar's day starts. */
const dayMoment = z.string().superRefine(checkDayMoment)
const condition = z.record(z.string(), z.unknown())
/** Text in one or several languages: "Forage" or { en: Forage for food, es: Buscar comida }. */
const text = z.union([z.string(), z.record(z.string(), z.string())])

/** The moment the party enters a place (a hex, a room…). */
export const PLACE_ENTER = 'trip.place-enter'
/** The moment each day ends. */
export const DAY_END = 'time.day-end'
/**
 * A moment the host says came, not one the trip keeps: of the world (`world.turn`,
 * `world.clocks.<id>.full`), of an encounter (`encounter.start`, `encounter.round`,
 * `encounter.turn`, `encounter.end`; another kind of scene's, `encounter.<scene>.end`) or one
 * of those present leaving (`present.leave`). The
 * engine only knows it by name, and happens it when told (`{ type: 'moment' }`). A `do:`
 * naming one (`do: world.turn`) is the host's to do too (`WORLD_DO`).
 */
export const HOST_MOMENT =
  /^(?:world\.[A-Za-z0-9][\w-]*(\.[\w-]+)*|encounter\.(?:[A-Za-z0-9][\w-]*\.)?(?:start|round|turn|end)|present\.leave)$/
/** The moment one of those present leaves (fallen, fled, left behind), with it acting. */
export const PRESENT_LEAVE = 'present.leave'
/** The moments of an encounter, in the order they come (the host says them). */
export const ENCOUNTER_MOMENTS = [
  'encounter.start',
  'encounter.round',
  'encounter.turn',
  'encounter.end',
] as const
/** What a step can ask the world to do (`do: world.turn`), and the moment it brings. */
export const WORLD_DO_TURN = 'world.turn'
/** Whether a moment is one the host says (`world.…`). */
export const isHostMoment = (value: unknown): value is string =>
  typeof value === 'string' && HOST_MOMENT.test(value)

/**
 * Moments of the trip for checks and triggered actions (`at:` / `on:`), besides a clock
 * (`'06:00'`), a part of the calendar's day (`time.part.morning`), the system's actions as
 * they begin (`actions.camp`) and once their steps are done (`actions.camp.done`), and its
 * checks once resolved (`checks.WEATHER`).
 */
export const CHECK_MOMENTS = [PLACE_ENTER, DAY_END] as const

/** A reference to a definition of another kind, maybe of another pack (`core/table.twists`). */
const OTHER_REF = /^(?:[a-z0-9][a-z0-9-]*\/)?[a-z][a-z-]*\.[^/\s]+$/

/** The kinds of definitions rules refer to by their full name (`actions.march`). */
export type RefKind = 'actions' | 'modes' | 'checks' | 'params' | 'groups'
/** A definition's full name: `ref('actions', 'march')` is `actions.march`. */
export const ref = (kind: RefKind, id: string): string => `${kind}.${id}`
/** The id a full name refers to, if it's of that kind: `refId('actions', 'actions.march')` is `march`. */
export function refId(kind: RefKind, value: unknown): string | undefined {
  return typeof value === 'string' && value.startsWith(`${kind}.`) && value.length > kind.length + 1
    ? value.slice(kind.length + 1)
    : undefined
}
/** The ids of a list of full names of a kind (the rest left out). */
const refIds = (kind: RefKind, values: string[]): string[] =>
  values.flatMap((v) => refId(kind, v) ?? [])
/** A moment that's a clock (`'06:00'`): when it strikes. */
export const CLOCK = /^\d{1,2}:\d{2}$/
/** Whether a moment or a time is a clock (`'06:00'`). */
export const isClock = (value: unknown): value is string =>
  typeof value === 'string' && CLOCK.test(value)
/**
 * A moment written as a condition (a **reaction**): it comes once as the condition turns
 * true, and again only after it has stopped holding. The host checks it after every change
 * of the trip and says when it came (`{ type: 'moment', at: reactionKey(…) }`). With
 * `for: party.members`, it's checked for each member, who acts in it.
 *
 * With `lost:` (or `gained:`) a value's full name (`acting.values.sanity`), it comes instead
 * each time that value goes down (or up), however it changed, while `when` / `unless` hold.
 */
const VALUE_NAME = /^[a-z][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$/
const reaction = z
  .object({
    when: condition.optional(),
    unless: condition.optional(),
    lost: z
      .string()
      .regex(VALUE_NAME, 'a value by its full name (acting.values.sanity)')
      .optional(),
    gained: z
      .string()
      .regex(VALUE_NAME, 'a value by its full name (acting.values.sanity)')
      .optional(),
    for: z.literal('party.members').optional(),
  })
  .strict()
  .refine(
    (r) =>
      r.when !== undefined ||
      r.unless !== undefined ||
      r.lost !== undefined ||
      r.gained !== undefined,
    { message: 'a moment written as a condition needs when, unless, lost or gained' },
  )
  .refine((r) => r.lost === undefined || r.gained === undefined, {
    message: 'a moment comes as a value is lost or as it is gained, not both: two moments',
  })
export type Reaction = z.infer<typeof reaction>
/** One moment: a name (`trip.place-enter`, `actions.camp`…) or a condition (`{ when: … }`). */
const moment = z.union([z.string().min(1), reaction])
/** One moment or several (`[time.part.morning, trip.place-enter]`). */
const moments = z.union([moment, z.array(moment).min(1)])
/** An action's `on:` or a check's `at:` as written. */
export type Moments = z.infer<typeof moments>

/** The name a moment written as a condition goes by: `when:` and the condition, keys sorted. */
export function reactionKey(r: Reaction): string {
  const sorted = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sorted)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, sorted((v as Record<string, unknown>)[k])]),
          )
        : v
  return `when:${JSON.stringify(sorted(r))}`
}
/** Whether a moment is one written as a condition (`reactionKey`). */
export const isReactionMoment = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith('when:')

/** Every moment written as a condition in the rules (actions' `on:`, checks' `at:`), once each. */
export function reactionsOf(rules: {
  checks?: { at?: Moments }[]
  actions?: Record<string, { on?: Moments }>
}): { key: string; reaction: Reaction }[] {
  const out = new Map<string, Reaction>()
  const each = (value: Moments | undefined) => {
    for (const m of value === undefined ? [] : Array.isArray(value) ? value : [value])
      if (typeof m === 'object') out.set(reactionKey(m), m)
  }
  rules.checks?.forEach((c) => each(c.at))
  for (const a of Object.values(rules.actions ?? {})) each(a.on)
  return [...out].map(([key, reaction]) => ({ key, reaction }))
}

/** The moment an action's steps are done: `actions.camp.done`. */
export const doneOf = (action: string): string => `${ref('actions', action)}.done`

/** The moments an action's `on:` or a check's `at:` names, as a list (none: empty). */
export function momentsOf(value: Moments | undefined): string[] {
  const list = value === undefined ? [] : Array.isArray(value) ? value : [value]
  return list.map((m) => (typeof m === 'string' ? m : reactionKey(m)))
}

/** What a declared value can block besides actions and ways of travelling: moving on. */
export const BLOCKABLE = ['travel.move'] as const

// `true` / `false` set and clear a character's condition (`acting.conditions.wounded: true`);
// read as text, like every other change.
const effects = z.record(
  z.string(),
  z.union([z.number(), z.string(), z.boolean().transform((b) => String(b))]),
)

/**
 * Whether a terrain can be entered: `false` never, `true` (or missing) always, or `{ when,
 * unless }`: only while `when` holds and `unless` doesn't, seen from the place entered (its
 * terrain, tags, region, fields, the roads or rivers of the step, the mode, the weather,
 * the season and calendar, today's values), e.g. a pass closed `unless: { season: winter }`.
 */
const passable = z.union([
  z.boolean(),
  z.object({ when: condition.optional(), unless: condition.optional() }).strict(),
])

/** A parameter's value: a word or a number (`destination`, `3`). */
const paramValue = z.union([z.string().min(1), z.number()])
/** Values given to an action's parameters (`with: { until: place }`), or variables. */
const given = z.record(z.string(), paramValue)

/** Where a `travel.move` step goes: the destination, the next place, or a number of places. */
export const MOVE_TARGETS = ['destination', 'place'] as const

/** A moment a step waits for: minutes from now, a clock (`'14:00'`) or a part (`time.meal.luncheon`). */
const until = z.union([z.number().nonnegative(), z.string()]).superRefine(checkDayMoment)

/**
 * One step of an action (`do:`), doing one thing, optionally only `when` (or `unless`) a
 * condition holds: pass time (`time: 180`, until a clock: `time: '14:00'`, or until a part
 * of the calendar's day starts: `time: time.meal.luncheon`), move along the route while time
 * passes (`travel.move: destination`), change the rest of today's moving (`travel.speed:
 * 0.5`), move at once (`travel.advance: 1`), change the way of travelling (`travel.mode:
 * modes.boat`), apply effects (`effects: { party.stats.fatigue: -1 }`; a change past a value's
 * `min` / `max` stops there, and later steps see `below` / `above`), take another action
 * (`do: actions.forage`, with its conditions, and `with:` its parameters) or have the host do
 * something in the world (`do: world.turn`, told as `WORLD_DO`), roll a check now
 * (`roll: checks.<its event>`), set values of the day (`set: { lost: true }`), write a line in
 * the journal (`say: The porters sing`), stop the trip until the player goes on (`pause:
 * true`, or what it says), ask the player to choose a parameter (`ask: params.how`), or let
 * time pass until a condition holds (`wait: { today.ferry: true }`, at most until `limit`).
 */
const step = z
  .object({
    /** Names the step for its translations (`say:`, `pause:` in `locales/`). */
    id: z.string().min(1).optional(),
    when: condition.optional(),
    unless: condition.optional(),
    time: until.optional(),
    /**
     * Moves the party along its route while time passes and the action's `when` / `unless`
     * hold: to the `destination`, to the next `place`, or that many places (a number, or a
     * variable: `'{{params.until}}'`).
     */
    'travel.move': z.union([z.number().int().positive(), z.string().min(1)]).optional(),
    /** Multiplies the speed of the rest of today's moving (`0.5`: half as fast). */
    'travel.speed': z.number().nonnegative().optional(),
    /**
     * Moves the party along its route this many places (hexes, legs of a way) at once, without
     * time passing: progress made by a move, not by marching. A number or a variable
     * (`'{{party.stats.rank}}'`).
     */
    'travel.advance': z.union([z.number().int().nonnegative(), z.string().min(1)]).optional(),
    /**
     * Changes the way of travelling (`modes.boat`, or a variable: `'{{params.by}}'`), if it can be
     * chosen now (its `when` / `unless`, what blocks it); the route is planned again for it.
     */
    'travel.mode': z.string().min(1).optional(),
    effects: effects.optional(),
    do: z.string().min(1).optional(),
    /** With `do:`, the values of that action's parameters (`with: { until: place }`). */
    with: given.optional(),
    /**
     * With `do:`, who takes that action: one of the party's (or of those present) other than
     * whoever acts now, acting in it (`acting.*` is them, its rolls theirs): whoever holds a
     * journey role (`roles.guide`), a character by id (`characters.kael`), the one a parameter
     * chose (`params.patient`) or a variable giving an id (`'{{today.target}}'`). Nobody
     * there: the action isn't taken, and the journal says so.
     */
    by: z.string().min(1).optional(),
    roll: z.string().min(1).optional(),
    /**
     * With `roll:`, `effects:` or `do:`, done once for every choice a parameter's `from` lists
     * now (`each: params.piece`), the parameter being each in turn: one roll per piece of
     * armour; with `do:`, the action taken once for each, its `with:` read as that one
     * (`with: { clock: '{{params.clock}}' }`), asking what it asks every time. For one the
     * player chose several of (`most:`), once for each of those chosen.
     */
    each: z.string().min(1).optional(),
    set: z.record(z.string(), z.unknown()).optional(),
    /** A line of the system's own in the journal; `{{…}}` in it read at that moment. */
    say: text.optional(),
    /**
     * Stops the trip here until the player goes on (**Continue**): `true`, or what the
     * waiting box says (`{{…}}` read at that moment). Then the rest goes on.
     */
    pause: z.union([z.literal(true), text]).optional(),
    /**
     * Stops the trip and asks the player to choose one of this action's parameter's choices
     * (`ask: params.how`); later steps read it as `{{params.how}}`.
     */
    ask: z.string().min(1).optional(),
    /** Time passes until this condition holds, at most until `limit`. */
    wait: condition.optional(),
    /** With `wait:`, the most it waits: minutes, a clock or a part of the day (as `time:`). */
    limit: until.optional(),
    /**
     * Rolls one of the last step's rolls again, the rest of that step played again as it came
     * (the host's, which keeps the steps): `last`, the whole roll; `{ dice: chosen }`, the dice
     * of it the player picks, the others kept. Its `when` / `unless` read each roll as `roll.*`
     * (only those it holds for are offered). The steps after it (what it costs) are done once
     * the new roll is known; those before it (what it gives the roll played again: an add to
     * it) before the step is played again. Before and after, only `effects`, `set` and `say`.
     */
    reroll: z
      .union([z.literal('last'), z.object({ dice: z.enum(['all', 'chosen']) }).strict()])
      .optional(),
  })
  .strict()
  .refine(
    (s) => STEP_KINDS.filter((kind) => s[kind] !== undefined).length === 1,
    'a step does one thing: time, travel.move, travel.speed, travel.advance, travel.mode, effects, do, roll, set, say, pause, ask, wait or reroll',
  )
  .refine((s) => s.with === undefined || s.do !== undefined, {
    message: 'with: gives the parameters of the action a do: step takes',
    path: ['with'],
  })
  .refine((s) => s.by === undefined || (s.do !== undefined && s.do !== 'world.turn'), {
    message: 'by: says who takes the action a do: step takes',
    path: ['by'],
  })
  .refine(
    (s) =>
      s.each === undefined || s.roll !== undefined || s.effects !== undefined || s.do !== undefined,
    {
      message: 'each: does a roll:, effects: or do: step once for every choice of a parameter',
      path: ['each'],
    },
  )
  .refine((s) => (s.limit !== undefined) === (s.wait !== undefined), {
    message: 'wait: needs a limit: (the most it waits), and limit: goes with wait:',
    path: ['limit'],
  })

/**
 * What a step does: the one key it has besides `id`, `when` / `unless` (and a `do:`'s
 * `with:`, a `wait:`'s `limit:`).
 */
export const STEP_KINDS = [
  'time',
  'travel.move',
  'travel.speed',
  'travel.advance',
  'travel.mode',
  'effects',
  'do',
  'roll',
  'set',
  'say',
  'pause',
  'ask',
  'wait',
  'reroll',
] as const

/**
 * What an action that rolls again (`reroll:`) may do before it (what it gives the roll played
 * again) and after it (what it costs): never a stop.
 */
const AROUND_REROLL: readonly string[] = ['effects', 'set', 'say']

/**
 * The step that rolls again (`reroll:`) of an action, if it has one: how much of a roll it
 * rolls again (`chosen`: the dice the player picks), which rolls it's for, and whether steps
 * before it give something to the roll played again (`before`).
 */
export function rerollOf(def: ActionDefinition | undefined):
  | {
      dice: 'all' | 'chosen'
      when?: Condition
      unless?: Condition
      before: boolean
    }
  | undefined {
  const at = def?.do?.findIndex((s) => s.reroll !== undefined) ?? -1
  const step = def?.do?.[at]
  if (step?.reroll === undefined) return undefined
  return {
    dice: step.reroll === 'last' ? 'all' : step.reroll.dice,
    ...(step.when !== undefined && { when: step.when as Condition }),
    ...(step.unless !== undefined && { unless: step.unless as Condition }),
    before: at > 0,
  }
}

/** One choice of a parameter: its value, or its value with a name (`{ id: hex, name: One hex }`). */
const choice = z.union([
  paramValue,
  z
    .object({
      id: paramValue,
      name: text.optional(),
      description: text.optional(),
    })
    .strict(),
])

/** How many of something: a number, or one worked out (`'{{ceil(acting.values.level / 2)}}'`). */
const howMany = z.union([
  z.number().int().min(0),
  z.string().refine(hasVariables, 'a number, or a variable in braces'),
])

/**
 * A parameter of an action (`params.until`): the choices it offers (the first is its
 * default, unless `default` says another), read by its steps as `{{params.<id>}}`; or, with
 * `from`, the ids a value of the trip lists when it's asked (`from: present.ids`, whom to
 * strike), which only an `ask:` step chooses and which has no default; `from:
 * items.<catalogue>` lists a catalogue's entries (the host's), each read as `item.*`.
 * `where:` keeps only the listed ones it holds for, or the choices: each as `candidate` (or
 * `item.*`), so a step's `each:` goes over those alone (the skills marked). With `most:`
 * (and `least:`, 1 if missing) its `ask:` chooses several, up to that many, and the
 * parameter is the list of those chosen.
 */
const param = z
  .object({
    name: text.optional(),
    description: text.optional(),
    choices: z.array(choice).min(1).optional(),
    from: z.string().min(1).optional(),
    where: condition.optional(),
    default: paramValue.optional(),
    /**
     * A text shown beside each of its choices as it's asked, read with that one as
     * `candidate` (`'{{items.gear[candidate].price}} silver'`: what each costs).
     */
    detail: text.optional(),
    /**
     * Its `ask:` is always asked, even with only one to choose, and offers **Nothing** too,
     * which ends the action there (what to buy: the player may want none of it).
     */
    optional: z.boolean().optional(),
    /** Its `ask:` chooses several: how many at most, worked out as it's asked (`'{{…}}'`). */
    most: howMany.optional(),
    /** With `most:`, how many at least (1 if missing; fewer when fewer can be chosen). */
    least: howMany.optional(),
    /**
     * With `from: present.…` (whom), the player may bring someone new as the answer (made in
     * place, from the bestiary or the roster, by the host): its `ask:` is asked even with
     * nobody listed, or only one.
     */
    meet: z.boolean().optional(),
  })
  .strict()
  .refine((p) => p.least === undefined || p.most !== undefined, {
    message: 'least: goes with most: (how many may be chosen)',
    path: ['least'],
  })
  .refine((p) => !!p.choices !== !!p.from, {
    message: 'a parameter has its choices, or `from` (a list of the trip: present.ids), not both',
  })
  .refine((p) => !p.meet || (p.from?.startsWith('present.') && p.most === undefined), {
    message: 'meet: goes with from: present.… (whom), choosing one',
    path: ['meet'],
  })

/**
 * An action of the party (`actions.forage`, and camp and rest too): what it does as steps
 * (`do`), when it can be taken (`when` / `unless`, `oncePerDay`); its checks are the ones
 * with `at: <its id>`.
 */
const action = z
  .object({
    name: text.optional(),
    description: text.optional(),
    /**
     * What the journal says when none of its checks come up where the party is, e.g.
     * "Nothing to forage on {terrain}" (`{terrain}` is the place's terrain).
     */
    nothing: text.optional(),
    /**
     * How a fight tells a turn it was taken on, in the system's words, with what it reads
     * filled in (`'{{acting.name}} goes for {{characters[params.foe].name}}'`); what it did
     * (harm, conditions) is told after it by itself. Absent: its name.
     */
    told: text.optional(),
    /**
     * What a button, `do:` or the system may choose when taking it, read by its steps and
     * conditions as `{{params.<id>}}` (`params: { until: { choices: [destination, place] } }`).
     */
    params: z.record(z.string(), param).optional(),
    /** What it does, in order. */
    do: z.array(step).optional(),
    /**
     * The system takes it by itself at this moment (`trip.place-enter`, `time.day-end`, a clock,
     * a part of the calendar's day, or when one of its actions is taken: `actions.camp`), or at
     * each of several (`[time.part.morning, trip.place-enter]`), if its conditions hold; it isn't a button then. It runs before that
     * moment's checks, and its conditions see which moment it is (`moment`).
     */
    on: moments.optional(),
    /**
     * Taken by the system for each of the party's members, one after another, each acting
     * (`acting.*`), instead of once with whoever acts then: `for: party.members`. The host
     * plays it for each (the engine says it's due, `ACTION_FOR_EACH`).
     */
    for: z.literal('party.members').optional(),
    /** Only available when this holds (the trip's facts, today's values, the party). */
    when: condition.optional(),
    /** Not available when this holds, e.g. `{ forageImpossible: true }`. */
    unless: condition.optional(),
    /**
     * What it needs before it's taken, checked after `when` and `unless`: without it the button
     * stays in sight, disabled, saying why, even with `hideWhenUnavailable`.
     */
    needs: condition.optional(),
    /**
     * Taken only right after one of these (`actions.attack`), by whoever took it and with its
     * parameters, before anything else goes on: a choice offered beside what it did (more
     * damage for a price, once the blow has landed), never a question that stops it: the trip
     * and a fight go on, and it stays open until the player does something else. It takes no
     * turn.
     */
    follows: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]).optional(),
    /** Only once a day. */
    oncePerDay: z.boolean().optional(),
    /** Its button is hidden while it can't be taken (instead of shown disabled). */
    hideWhenUnavailable: z.boolean().optional(),
    /** The group of buttons it's shown in (`groups.<id>`, one the system declares). */
    group: z.string().min(1).optional(),
  })
  .strict()

/**
 * A group of the party's buttons (`groups.camp`), shown together under its name in the order
 * the groups are declared.
 */
const actionGroup = z
  .object({
    name: text.optional(),
    description: text.optional(),
  })
  .strict()

/**
 * A value the system declares for the day (`lost`, `stranded`…): results set it (`set: {
 * lost: true }`), it lasts until the day ends (tables read it the day after as
 * `yesterday.<id>`), and while it holds (any value but false) it `blocks` what it names:
 * `travel.move`, actions (`actions.forage`) or ways of travelling (`modes.horse`).
 */
const dayValue = z
  .object({
    name: text.optional(),
    description: text.optional(),
    lasts: z.literal('day').optional(),
    blocks: z.array(z.string().min(1)).optional(),
  })
  .strict()

const checkRule = z
  .object({
    /** Event name emitted as CHECK_REQUIRED, e.g. ENCOUNTER_CHECK_REQUIRED. */
    event: z.string().min(1),
    /** What players read instead of the event name: "Getting lost", in one or several languages. */
    name: text.optional(),
    /** What it is about, shown as its tooltip. */
    description: text.optional(),
    /**
     * `trip.place-enter`, `time.day-end`, a clock (`'06:00'`), a part of the calendar's day
     * (`time.part.morning`) or one of the system's actions (`actions.camp`), or several of
     * them (`[trip.place-enter, actions.camp]`; its conditions see which one it is: `moment`).
     * Without it, only an action's step rolls it (`roll: checks.<event>`).
     */
    at: moments.optional(),
    /** Skip the check when this matches the check context (terrain, edges, weather, mode…). */
    unless: condition.optional(),
    /** Only check when this matches. */
    when: condition.optional(),
    /**
     * Effects of the check itself (`party.stats.fatigue: 1`): applied when it comes up,
     * without a table (or besides the table's).
     */
    effects: effects.optional(),
    /** Stop the trip after it comes up (rolled or not), until the player presses Continue. */
    pause: z.boolean().optional(),
  })
  .strict()

/** Travel rules as data (`kind: travel-rules` in a pack). Nothing system-specific in code. */
export const travelRulesSchema = z
  .object({
    kind: z.literal('travel-rules').optional(),
    id: z.string().optional(),
    travel: z
      .object({
        /** The hours a way of travelling's `kmPerDay` is marched in (its speed's scale). */
        hoursPerDay: z.number().positive().max(24),
        /** The scale the system is played at: km a cell (a hex, a square) measures (maps may set their own). */
        cellKm: z.number().positive().optional(),
        /**
         * On maps of squares, a step to a square touching only at a corner: what it costs, as a
         * multiple of a step along a side (`1`, `1.5` for the 1-2-1 count on average). Absent:
         * no diagonal steps.
         */
        diagonals: z.number().positive().optional(),
        /** A diagonal step may pass a corner whose squares beside it can't be entered (default: no). */
        cutCorners: z.boolean().optional(),
        /**
         * The minutes a step takes inside a place that holds several positions (a room played
         * as one place, cell by cell): `0` for a system that counts time by room. Absent: as
         * any step (the cell's km at the way of travelling's speed).
         */
        insideStep: z.number().min(0).optional(),
        /** When a new trip starts on its first day: a clock or a part (default: midnight). */
        start: dayMoment.optional(),
        /**
         * What the party does when it can't march and the trip goes on by itself: from the
         * moment `at` (a clock or a part) until the day ends, a party that isn't marching
         * takes the action `do` (`actions.camp`), once a day; when it can't, the journal says so and the
         * time passes until it can march. Without it, the trip just waits.
         */
        halt: z
          .object({ at: dayMoment, do: z.string().min(1) })
          .strict()
          .optional(),
        /**
         * How the trip goes on by itself (the world clock, a travel order): it takes this
         * action (`actions.march`), with these parameters, whenever it can. Without it, the trip only waits.
         */
        onward: z
          .object({ do: z.string().min(1), with: given.optional() })
          .strict()
          .optional(),
      })
      .strict(),
    terrains: z.record(
      z.string(),
      z
        .object({
          /** What players read: "Mine gallery" (translated in locales/), over the app's name. */
          name: text.optional(),
          description: text.optional(),
          multiplier: z.number().nonnegative().optional(),
          passable: passable.optional(),
        })
        .strict(),
    ),
    /**
     * Water places (the map marks their terrain as water) whose terrain isn't listed above,
     * e.g. `{ passable: false }`; a mode whose `through` holds on water still sails them.
     */
    water: z
      .object({
        multiplier: z.number().nonnegative().optional(),
        passable: passable.optional(),
      })
      .strict()
      .optional(),
    /** Multiplier for terrains not listed (default 1). */
    defaultTerrain: z.object({ multiplier: z.number().nonnegative() }).strict().optional(),
    /**
     * Kinds of connection between places (road, river, door…): what crossing one does. A
     * multiplier replaces the terrain's (and is the speed through one drawn between far
     * places, default 1); `extra`, minutes a step through it takes on top of its usual time
     * ("a ford takes an hour more"); `passable`, whether it can be crossed (a condition that
     * sees the step and the connection: `connection.state`…). `crossing`, what a step that
     * crosses one without following it does (a river waded where no ford, bridge or road
     * crosses it: `trip.crossing: river`): its own `extra` minutes and `passable`.
     */
    connections: z
      .record(
        z.string(),
        z
          .object({
            /** What players read: "Ford" (translated in locales/). */
            name: text.optional(),
            description: text.optional(),
            multiplier: z.number().positive().optional(),
            extra: z.number().nonnegative().optional(),
            passable: passable.optional(),
            crossing: z
              .object({
                /** What players read: "Wading the river". */
                name: text.optional(),
                description: text.optional(),
                extra: z.number().nonnegative().optional(),
                passable: passable.optional(),
              })
              .strict()
              .optional(),
          })
          .strict(),
      )
      .optional(),
    modes: z.record(
      z.string(),
      z
        .object({
          /** What players read: "On horseback" (translated in locales/). */
          name: text.optional(),
          description: text.optional(),
          /** How far it goes in a day's marching hours (`travel.hoursPerDay`). */
          kmPerDay: z.number().positive().optional(),
          /**
           * Instead of a distance a day, how long each step takes (a dungeon's turn: `10`),
           * slowed by the terrain's multiplier like a distance.
           */
          minutes: z.number().positive().optional(),
          /**
           * Where it can go: a condition on each place it enters (its terrain, water, tags,
           * region, fields, the roads or rivers of the step…), e.g. a boat on water or coast.
           * Where it holds, the terrain's own `passable: false` doesn't stop it.
           */
          through: condition.optional(),
          /** It can only be chosen when this holds, e.g. a boat at the water's edge. */
          when: condition.optional(),
          /** It can't be chosen when this holds. */
          unless: condition.optional(),
        })
        .strict()
        .refine((m) => (m.kmPerDay === undefined) !== (m.minutes === undefined), {
          message: 'expected kmPerDay or minutes (one of them)',
        }),
    ),
    /**
     * Effect of weather states on movement (0 = no travel), where its `when` / `unless` hold on
     * the place the party is in (a storm that doesn't reach inside a dungeon).
     */
    weather: z
      .record(
        z.string(),
        z
          .object({
            speed: z.number().nonnegative().optional(),
            when: condition.optional(),
            unless: condition.optional(),
          })
          .strict(),
      )
      .optional(),
    checks: z.array(checkRule).optional(),
    /** Values of the day the system declares (`lost`), with what they block. */
    values: z.record(z.string(), dayValue).optional(),
    /**
     * The party's actions, only the ones the system declares (march, camp, forage…); the
     * ones with a `travel.move` step move the party.
     */
    actions: z.record(z.string(), action).optional(),
    /** Groups of the party's buttons, in the order they're shown (`groups.<id>` in an action). */
    groups: z.record(z.string(), actionGroup).optional(),
  })
  .strict()
  .superRefine((rules, ctx) => {
    const all = availableActions(rules as TravelRules).all
    const actionIds = Object.keys(all)
    const taken = actionIds.map((a) => ref('actions', a))
    const checked = [...new Set((rules.checks ?? []).map((c) => ref('checks', c.event)))]
    const moments = [...CHECK_MOMENTS, ...taken, ...actionIds.map(doneOf), ...checked]
    /** The full name of what a short one may have meant, said with the problem. */
    const meant = (value: string, among: string[]) => {
      if (/^(trip|time|actions|modes|checks|params|travel|groups)\./.test(value)) return ''
      const full =
        among.find((m) => m.endsWith(`.${value}`)) ??
        (PART_REF.test(`time.${value}`) ? `time.${value}` : undefined)
      return full ? ` (did you mean ${full}?)` : ''
    }
    /** An action taken with parameters: they're its own, and a value written out is a choice. */
    const badWith = (
      target: string,
      values: Record<string, unknown> | undefined,
      path: (string | number)[],
    ) => {
      const params = all[target]?.params ?? {}
      for (const [key, value] of Object.entries(values ?? {})) {
        const param = params[key]
        if (!param)
          ctx.addIssue({
            code: 'custom',
            path: [...path, key],
            message: Object.keys(params).length
              ? `expected ${Object.keys(params).join(', ')}`
              : `${target} has no parameters`,
          })
        else if (!hasVariables(value) && !choiceIds(param).includes(String(value)))
          ctx.addIssue({
            code: 'custom',
            path: [...path, key],
            message: `expected ${choiceIds(param).join(', ')}`,
          })
      }
    }
    const badMoments = (value: Moments | undefined, path: (string | number)[]) =>
      momentsOf(value).forEach((moment, j) => {
        // A moment written as a condition: its conditions are checked as any other's.
        const written = Array.isArray(value) ? value[j] : value
        if (typeof written === 'object') {
          for (const key of ['when', 'unless'] as const)
            if (written[key] !== undefined)
              for (const problem of validateCondition(written[key], key))
                ctx.addIssue({
                  code: 'custom',
                  path: Array.isArray(value) ? [...path, j] : path,
                  message: problem,
                })
          return
        }
        // A part of the calendar's day (`meal.elevenses`): checked against the calendar.
        if (
          !moments.includes(moment) &&
          !PART_REF.test(moment) &&
          !CLOCK.test(moment) &&
          !isHostMoment(moment) &&
          !isReactionMoment(moment)
        )
          ctx.addIssue({
            code: 'custom',
            path: Array.isArray(value) ? [...path, j] : path,
            message: `expected ${[...CHECK_MOMENTS, ...taken, ...checked].join(', ')}, the end of an action (${taken[0] ?? 'actions.<id>'}.done), a clock (06:00), a part of the day (time.meal.supper), a moment of the world (world.turn, world.clocks.<id>.full) or of an encounter (${ENCOUNTER_MOMENTS.join(', ')}; another kind of scene's, encounter.<scene>.end)${meant(moment, moments)}`,
          })
      })
    rules.checks?.forEach((check, i) => badMoments(check.at, ['checks', i, 'at']))
    const blockable = [
      ...BLOCKABLE,
      ...taken,
      ...Object.keys(rules.modes).map((m) => ref('modes', m)),
    ]
    for (const [id, value] of Object.entries(rules.values ?? {}))
      value.blocks?.forEach((what, i) => {
        if (!blockable.includes(what))
          ctx.addIssue({
            code: 'custom',
            path: ['values', id, 'blocks', i],
            message: `expected ${blockable.join(', ')}${meant(what, blockable)}`,
          })
      })
    const events = [...new Set((rules.checks ?? []).map((c) => ref('checks', c.event)))]
    const values = Object.keys(declaredValues(rules as TravelRules))
    const groups = Object.keys(rules.groups ?? {}).map((g) => ref('groups', g))
    for (const [id, a] of Object.entries(rules.actions ?? {}))
      if (a.group !== undefined && !groups.includes(a.group))
        ctx.addIssue({
          code: 'custom',
          path: ['actions', id, 'group'],
          message: groups.length
            ? `expected ${groups.join(', ')}${meant(a.group, groups)}`
            : 'the rules declare no groups (groups:)',
        })
    for (const [id, a] of Object.entries(rules.actions ?? {})) {
      badMoments(a.on, ['actions', id, 'on'])
      // What it follows: the system's actions, none taken by itself.
      ;[a.follows ?? []].flat().forEach((what, i) => {
        if (!taken.includes(what))
          ctx.addIssue({
            code: 'custom',
            path: ['actions', id, 'follows', ...(Array.isArray(a.follows) ? [i] : [])],
            message: `expected one of the system's actions (${taken.slice(0, 4).join(', ')}…)${meant(what, taken)}`,
          })
      })
      if (a.follows !== undefined && a.on !== undefined)
        ctx.addIssue({
          code: 'custom',
          path: ['actions', id, 'follows'],
          message:
            'follows: is for an action the player takes, not one the system takes at a moment (on:)',
        })
      // For each member, at its moments: without one the player takes it, once.
      if (a.for !== undefined && a.on === undefined)
        ctx.addIssue({
          code: 'custom',
          path: ['actions', id, 'for'],
          message: 'for: party.members is for an action the system takes at a moment (on:)',
        })
      for (const [key, p] of Object.entries(a.params ?? {}))
        if (p.default !== undefined && !choiceIds(p).includes(String(p.default)))
          ctx.addIssue({
            code: 'custom',
            path: ['actions', id, 'params', key, 'default'],
            message: `expected ${choiceIds(p).join(', ')}`,
          })
      // Rolling again: once in its action, the player's to take, and what comes before it (what
      // it gives the roll) or after it (what it costs) can't stop the trip.
      if (a.do?.some((st) => st.reroll !== undefined)) {
        const said = (path: (string | number)[], message: string) =>
          ctx.addIssue({ code: 'custom', path: ['actions', id, ...path], message })
        const at = a.do.findIndex((st) => st.reroll !== undefined)
        a.do.forEach((st, i) => {
          if (st.reroll !== undefined && i > at)
            said(['do', i, 'reroll'], 'reroll: comes once in its action')
          const kind = STEP_KINDS.find((k) => st[k] !== undefined)
          if (i !== at && kind && kind !== 'reroll' && !AROUND_REROLL.includes(kind))
            said(
              ['do', i, kind],
              `around reroll:, an action only does ${AROUND_REROLL.join(', ')} (what it gives the roll before it, what it costs after it)`,
            )
        })
        for (const key of ['on', 'for', 'follows'] as const)
          if (a[key] !== undefined)
            said(
              [key],
              `${key}: is not for an action that rolls again (reroll:): the player takes it`,
            )
      }
      a.do?.forEach((st, i) => {
        if (st.do !== undefined && isHostMoment(st.do)) {
          // The world does one thing when asked: a turn (`world.turn`).
          if (st.do !== WORLD_DO_TURN)
            ctx.addIssue({
              code: 'custom',
              path: ['actions', id, 'do', i, 'do'],
              message: `expected ${WORLD_DO_TURN}, the one thing of the world a step can do`,
            })
          else if (st.with !== undefined)
            ctx.addIssue({
              code: 'custom',
              path: ['actions', id, 'do', i, 'with'],
              message: `${st.do} takes no parameters`,
            })
        } else if (st.do !== undefined && !taken.includes(st.do))
          ctx.addIssue({
            code: 'custom',
            path: ['actions', id, 'do', i, 'do'],
            message: `expected ${[...taken, WORLD_DO_TURN].join(', ')}${meant(st.do, taken)}`,
          })
        else if (st.do !== undefined)
          badWith(refId('actions', st.do)!, st.with, ['actions', id, 'do', i, 'with'])
        const target = st['travel.move']
        if (
          typeof target === 'string' &&
          !hasVariables(target) &&
          !(MOVE_TARGETS as readonly string[]).includes(target) &&
          !/^[1-9]\d*$/.test(target)
        )
          ctx.addIssue({
            code: 'custom',
            path: ['actions', id, 'do', i, 'travel.move'],
            message: 'expected destination, place, a number of places or a variable',
          })
        // A check of the system, or a reference of another kind the host rolls (`table.ruins`).
        if (
          st.roll !== undefined &&
          (refId('checks', st.roll) !== undefined || !OTHER_REF.test(st.roll)) &&
          !events.includes(st.roll)
        )
          ctx.addIssue({
            code: 'custom',
            path: ['actions', id, 'do', i, 'roll'],
            message: `expected ${[...events, 'table.<id>'].join(', ')}${meant(st.roll, events)}`,
          })
        const mode = st['travel.mode']
        const modes = Object.keys(rules.modes).map((m) => ref('modes', m))
        if (mode !== undefined && !hasVariables(mode) && !modes.includes(mode))
          ctx.addIssue({
            code: 'custom',
            path: ['actions', id, 'do', i, 'travel.mode'],
            message: `expected ${modes.join(', ')} or a variable${meant(mode, modes)}`,
          })
        const each = refId('params', st.each)
        if (st.each !== undefined && !(each && a.params?.[each])) {
          const listed = Object.keys(a.params ?? {}).map((p) => ref('params', p))
          ctx.addIssue({
            code: 'custom',
            path: ['actions', id, 'do', i, 'each'],
            message: listed.length
              ? `expected one of its parameters: ${listed.join(', ')}${meant(st.each, listed)}`
              : `${id} has no parameters to do it for each of`,
          })
        }
        // Who takes it: a role's holder, a character, a parameter of this action, a variable.
        if (st.by !== undefined && !hasVariables(st.by)) {
          const param = refId('params', st.by)
          const named = /^(?:roles|characters)\.[^.[\]]+$/.test(st.by)
          if (param !== undefined ? !a.params?.[param] : !named)
            ctx.addIssue({
              code: 'custom',
              path: ['actions', id, 'do', i, 'by'],
              message:
                param !== undefined
                  ? `${id} has no parameter ${param}`
                  : 'expected roles.<id>, characters.<id>, params.<id> or a variable giving an id',
            })
        }
        const asked = refId('params', st.ask)
        if (st.ask !== undefined && !(asked && a.params?.[asked])) {
          const params = Object.keys(a.params ?? {}).map((p) => ref('params', p))
          ctx.addIssue({
            code: 'custom',
            path: ['actions', id, 'do', i, 'ask'],
            message: a.params
              ? `expected one of its parameters: ${params.join(', ')}${meant(st.ask, params)}`
              : `${id} has no parameters to ask`,
          })
        }
        for (const key of Object.keys(st.set ?? {}))
          if (!values.includes(key))
            ctx.addIssue({
              code: 'custom',
              path: ['actions', id, 'do', i, 'set', key],
              message: values.length
                ? `expected ${values.join(', ')}`
                : 'the system declares no values of the day',
            })
      })
    }
    const halt = rules.travel.halt?.do
    if (halt !== undefined && !taken.includes(halt))
      ctx.addIssue({
        code: 'custom',
        path: ['travel', 'halt', 'do'],
        message: `expected ${taken.join(', ') || 'an action'}${meant(halt, taken)}`,
      })
    const onward = rules.travel.onward
    if (onward && !taken.includes(onward.do))
      ctx.addIssue({
        code: 'custom',
        path: ['travel', 'onward', 'do'],
        message: `expected ${taken.join(', ') || 'an action'}${meant(onward.do, taken)}`,
      })
    else if (onward)
      badWith(refId('actions', onward.do)!, onward.with, ['travel', 'onward', 'with'])
    const loop = actionLoop(rules as TravelRules)
    if (loop) {
      const first = refId('actions', loop[0])
      const index = (rules.checks ?? []).findIndex((c) => ref('checks', c.event) === loop[0])
      ctx.addIssue({
        code: 'custom',
        path: first ? ['actions', first] : ['checks', index],
        message: `actions and checks bring each other in a loop: ${loop.join(' → ')}`,
      })
    }
  })

export type ActionDefinition = z.infer<typeof action>
export type ActionParam = z.infer<typeof param>
export type ParamChoice = z.infer<typeof choice>

/**
 * A parameter's choices by their values, as text (`['destination', 'place', '3']`); none for
 * one whose choices come from the trip (`from`).
 */
export function choiceIds(param: ActionParam): string[] {
  return (param.choices ?? []).map((c) => String(typeof c === 'object' ? c.id : c))
}

/** A parameter's default: its `default`, or its first choice (none for one with `from`). */
export function paramDefault(param: ActionParam): string | number | undefined {
  const first = param.choices?.[0]
  return param.default ?? (typeof first === 'object' ? first.id : first)
}

/**
 * An action's parameters as its steps read them (`params.until`): each one's default,
 * then what it was given.
 */
export function paramsOf(
  def: ActionDefinition | undefined,
  given: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    ...Object.fromEntries(
      Object.entries(def?.params ?? {}).flatMap(([k, p]) => {
        const value = paramDefault(p)
        return value === undefined ? [] : [[k, value]]
      }),
    ),
    ...given,
  }
}

/**
 * The actions with a step that `test` holds for, of their own or of an action a `do:` of theirs
 * takes (whatever their steps' conditions).
 */
export function actionsWhere(rules: TravelRules, test: (step: ActionStep) => boolean): string[] {
  const all = availableActions(rules).all
  const has = (id: string, seen: Set<string>): boolean => {
    if (seen.has(id)) return false
    seen.add(id)
    return actionSteps(all[id] ?? {}).some((s) => {
      const next = refId('actions', s.do)
      return test(s) || (next !== undefined && has(next, seen))
    })
  }
  return Object.keys(all).filter((id) => has(id, new Set()))
}

/**
 * The actions that move the party: a `travel.move` step of their own, or a `do:` that takes
 * one that does (whatever their steps' conditions).
 */
export function movingActions(rules: TravelRules): string[] {
  return actionsWhere(rules, (s) => s['travel.move'] !== undefined)
}
export type ActionStep = z.infer<typeof step> & {
  when?: Condition
  unless?: Condition
  wait?: Condition
}

/** The parameters an action asks the player for (`ask:` steps), by id: its buttons don't offer them. */
export function askedParams(def: ActionDefinition | undefined): string[] {
  return [
    ...new Set(
      refIds(
        'params',
        actionSteps(def ?? {}).flatMap((s) => s.ask ?? []),
      ),
    ),
  ]
}
export type DayValue = z.infer<typeof dayValue>

export type TravelRules = z.infer<typeof travelRulesSchema>

/** The values of the day a system declares (none if it declares none). */
export function declaredValues(rules: TravelRules): Record<string, DayValue> {
  return rules.values ?? {}
}

/**
 * When a new trip starts on its first day, as minutes of the day: the rules'
 * `travel.start`, or midnight.
 */
export function tripStart(rules: TravelRules, calendar: Calendar): number {
  const start = rules.travel.start
  return start === undefined ? 0 : dayClock(start, calendar, '00:00')
}

/** The system's actions, by id, in the order the rules list them. */
export function availableActions(rules: TravelRules): {
  all: Record<string, ActionDefinition>
} {
  return { all: { ...rules.actions } }
}

/**
 * How long an action lasts when only fixed times pass (`time: 120`), in minutes;
 * undefined when it waits for a moment (dawn) or passes no time.
 */
export function actionMinutes(def: ActionDefinition): number | undefined {
  const steps = actionSteps(def)
  if (steps.some((s) => (s.time !== undefined && typeof s.time !== 'number') || s.wait))
    return undefined
  const minutes = steps.reduce((n, s) => n + (typeof s.time === 'number' ? s.time : 0), 0)
  return minutes || undefined
}

/** The bounds of a value: effects never take it past them. */
export type { Bounds }
/** Moved to `@open-tabletop/variables`, shared with the other engines. */
export { changeValue, resolveChange } from '@open-tabletop/variables'

/**
 * A loop of actions and checks bringing each other (an action's `do:` or `roll:` steps, an
 * `on:` or `at:` naming an action or its end, an `on:` or `at:` naming a check, a `do:` of
 * the world heard again: `do: world.turn` and `on: world.turn`), as the full names along it
 * (`actions.camp`, `checks.WEATHER`); undefined when there is none.
 */
export function actionLoop(rules: TravelRules): string[] | undefined {
  const all = availableActions(rules).all
  const checks = (rules.checks ?? []) as { event: string; at?: string | string[] }[]
  /** What a moment brings: the actions taken and the checks rolled at it. */
  const at = (moments: string[]): string[] => [
    ...Object.entries(all).flatMap(([other, def]) =>
      momentsOf(def.on).some((m) => moments.includes(m)) ? [ref('actions', other)] : [],
    ),
    ...checks.flatMap((c) =>
      momentsOf(c.at).some((m) => moments.includes(m)) ? [ref('checks', c.event)] : [],
    ),
  ]
  const next = (node: string): string[] => {
    const check = refId('checks', node)
    if (check !== undefined || isHostMoment(node)) return at([node])
    const id = refId('actions', node)!
    const steps = all[id]?.do ?? []
    return [
      ...steps.flatMap((s) => (s.do !== undefined ? [s.do] : [])),
      ...steps.flatMap((s) => (refId('checks', s.roll) !== undefined ? [s.roll!] : [])),
      ...at([node, doneOf(id)]),
    ]
  }
  const state = new Map<string, 'open' | 'done'>()
  const visit = (node: string, path: string[]): string[] | undefined => {
    if (state.get(node) === 'done') return undefined
    if (state.get(node) === 'open') return [...path.slice(path.indexOf(node)), node]
    state.set(node, 'open')
    for (const n of next(node)) {
      const loop = visit(n, [...path, node])
      if (loop) return loop
    }
    state.set(node, 'done')
    return undefined
  }
  for (const node of [
    ...Object.keys(all).map((a) => ref('actions', a)),
    ...checks.map((c) => ref('checks', c.event)),
  ]) {
    const loop = visit(node, [])
    if (loop) return loop
  }
  return undefined
}

/** An action's steps, its `do`. */
export function actionSteps(def: ActionDefinition): ActionStep[] {
  return (def.do ?? []) as ActionStep[]
}

export type CheckRule = z.infer<typeof checkRule> & { unless?: Condition; when?: Condition }

/** Name and description of a check event, from the first check with that event that has them. */
export function checkInfo(
  rules: TravelRules,
  event: string,
): { name?: string | Record<string, string>; description?: string | Record<string, string> } {
  const checks = rules.checks ?? []
  return {
    name: checks.find((c) => c.event === event && c.name !== undefined)?.name,
    description: checks.find((c) => c.event === event && c.description !== undefined)?.description,
  }
}

/** Where a way of travelling can go, as a condition (`through`); undefined: wherever terrains allow. */
export function modeThrough(mode: { through?: unknown }): Condition | undefined {
  return mode.through as Condition | undefined
}

export type Passable = z.infer<typeof passable>

/** Whether a terrain's `passable` lets the party in, given what it sees of the place entered. */
export function isPassable(
  rule: Passable | undefined,
  context: () => Record<string, unknown>,
  /** Rolls the dice its conditions name (the engine's, fixed for the moment). */
  roller?: Roller,
): boolean {
  if (rule === undefined || rule === true) return true
  if (rule === false) return false
  const seen = context()
  return (
    (!rule.when || matches(rule.when as Condition, seen, { roller })) &&
    !(rule.unless && matches(rule.unless as Condition, seen, { roller }))
  )
}

/** Validates raw rules (YAML/JSON) and returns readable problems. */
export function parseTravelRules(raw: unknown): { rules?: TravelRules; errors: string[] } {
  const parsed = travelRulesSchema.safeParse(raw)
  if (!parsed.success)
    return {
      errors: parsed.error.issues.map(
        (i) => `${i.path.map(String).join('.') || 'rules'}: ${i.message}`,
      ),
    }
  const conditions = (c: { when?: unknown; unless?: unknown }, at: string) => [
    ...(c.unless ? validateCondition(c.unless as Condition, `${at}.unless`) : []),
    ...(c.when ? validateCondition(c.when as Condition, `${at}.when`) : []),
  ]
  const errors = [
    ...(parsed.data.checks ?? []).flatMap((check, i) => conditions(check, `checks[${i}]`)),
    ...[
      ...Object.entries(parsed.data.terrains).map(([id, t]) => [`terrains.${id}`, t] as const),
      ...(parsed.data.water ? [['water', parsed.data.water] as const] : []),
      ...Object.entries(parsed.data.connections ?? {}).flatMap(([id, c]) => [
        [`connections.${id}`, c] as const,
        ...(c.crossing ? [[`connections.${id}.crossing`, c.crossing] as const] : []),
      ]),
    ].flatMap(([at, t]) =>
      typeof t.passable === 'object' ? conditions(t.passable, `${at}.passable`) : [],
    ),
    ...Object.entries(parsed.data.modes).flatMap(([id, m]) => [
      ...conditions(m, `modes.${id}`),
      ...(m.through ? validateCondition(m.through as Condition, `modes.${id}.through`) : []),
    ]),
    ...Object.entries(parsed.data.actions ?? {}).flatMap(([id, a]) => [
      ...conditions(a, `actions.${id}`),
      ...(a.do ?? []).flatMap((st, i) => [
        ...conditions(st, `actions.${id}.do[${i}]`),
        ...(st.wait ? validateCondition(st.wait as Condition, `actions.${id}.do[${i}].wait`) : []),
      ]),
    ]),
  ]
  return errors.length ? { errors } : { rules: parsed.data, errors: [] }
}
