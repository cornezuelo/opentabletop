import { matches, resolvePath, type Condition } from '@open-tabletop/conditions'
import {
  againstOutcome,
  bindDice,
  diceFacts,
  isGivenDice,
  isOwnDie,
  ownDiceOf,
  rolledFrom,
  withExtraDice,
  type DieFace,
  type GivenDice,
  parseDice,
  presetRoll,
  presetValue,
  type AgainstOutcome,
  type AgainstTarget,
  rollWith,
  type DiceExpression,
  type DiceMode,
  type DiceResult,
} from '@open-tabletop/dice'
import { seeded, shuffled, weightedIndex, type RandomSource } from '@open-tabletop/random'
import {
  evaluate,
  isRoll,
  lookupIn,
  namesIn,
  render,
  type Roller,
  namedPath,
} from '@open-tabletop/variables'
import {
  diceLookup,
  resolveRef,
  type CardFace,
  type RollMode,
  type Compiled,
  type CompiledCard,
  type CompiledDeck,
  type CompiledEntry,
  type CompiledField,
  type EntryList,
  type Ref,
  type Registry,
  type WithRollModes,
} from '../compile/compile'

/** Mutable session data kept outside definitions (serializable, goes into the OTD bundle). */
export interface OracleState {
  decks: Record<string, { draw: string[]; discard: string[] }>
  /** '<pack>/<id>#<entry>' → times it came up (once / maxOccurrences). */
  occurrences: Record<string, number>
  vars: Record<string, unknown>
}

export function emptyState(): OracleState {
  return { decks: {}, occurrences: {}, vars: {} }
}

/** A roll kept in a history (the Oracle's hand rolls): when, from where, and what came up. */
export interface HistoryItem {
  id: number
  at: string
  source: string
  resolution: Resolution
}

export interface Resolution {
  source: string
  kind: Compiled['kind']
  /** Its definition's tags, when it has any (what a roll is: `check`, `disarm`…). */
  tags?: string[]
  /** Structured data: `set` values, delegated results, generator fields… */
  value: Record<string, unknown>
  /** Rendered text in the requested locale, when there is one. */
  text?: string
  /** Chosen entry or card key. */
  entry?: string
  /** Dice rolled at this node (sub-results keep their own). */
  rolls: DiceResult[]
  /**
   * How many of `rolls`, the last ones, were rolled inside the entry chosen (its `set`, text
   * and effects: a row's `{{1d3}}` of harm), after the roll that chose it; absent when none.
   */
  inside?: number
  /** The roll mode its roll was made with (full id), if any. */
  mode?: string
  /** What its roll was rolled against (`against:`) and how it came out. */
  against?: AgainstOutcome
  /** A card drawn: how it looks, `turned` when it's drawn upside down. */
  face?: DrawnFace
  /** A card drawn for a spread (a generator's field): where it lies. */
  place?: { at?: [number, number]; across?: boolean }
  children: Resolution[]
  context: Record<string, unknown>
}

/** A card's face as drawn: its parts, and whether it came out upside down. */
export type DrawnFace = Omit<CardFace, 'turned'> & { turned?: true }

export interface HistoryRecord {
  at: string
  source: string
  context: Record<string, unknown>
  value: Record<string, unknown>
  text?: string
  /** Every roll of the resolution, depth-first, for replays and debugging. */
  rolls: DiceResult[]
}

export interface ResolveOutcome {
  resolution: Resolution
  state: OracleState
  record: HistoryRecord
}

export interface ResolveOptions {
  locale?: string
  /** A roll mode the definition offers (full id), chosen by hand for the top-level roll. */
  mode?: string
  /**
   * The player's rolls: each roll of the resolution with dice (a list's, a generator's field,
   * dice in a condition, a row's `{{1d6}}`), in the order it's made, asks for its total,
   * rolled with dice of their own; undefined, the engine rolls it. It may throw to stop the
   * resolution until the player has rolled (a host asks them, then resolves again with the
   * same `random`, giving the totals so far). A list by weight, a deck's draw: the engine's.
   */
  yours?: (roll: WantedRoll) => number | GivenDice | undefined
  /**
   * The player's draws: each draw from a deck asks which card came out (`WantedDraw`), drawn
   * by their own hand (on screen, or a real deck: a card still in the draw pile) and, for a
   * reversible deck, which way up; undefined, the engine draws it. It may throw, as `yours`.
   */
  yoursCard?: (draw: WantedDraw) => DrawnCard | undefined
  /**
   * The player's choices: a table that is chosen (`choose:`) with more than one row that holds
   * asks which (`WantedChoice`); undefined (or a row that isn't offered), the computer
   * chooses, the row with the highest score (else the first). It may throw, as `yours`.
   */
  yoursChoice?: (choice: WantedChoice) => string | undefined
  /**
   * The row the player takes of the table (or the oracle's list) resolved, by its id, instead
   * of rolling it; one that isn't there, or doesn't hold now, is rolled as ever. What's
   * rolled inside the row (its dice, the table it leads to) still is.
   */
  row?: string
  /** The randomness of this resolution alone (the engine's by default): the same gives the same. */
  random?: RandomSource
  /**
   * The randomness of one of its rolls, by its number (`DiceResult.n`: in the order they're
   * made, from 0), instead of the resolution's: a host rolling that one again, the others as
   * they came. Undefined, the resolution's. Not asked for a roll the player gives (`yours`).
   */
  rolling?: (n: number) => RandomSource | undefined
  /**
   * Names the host fills in itself after the roll (a trip's `target`, the one a result aims
   * at): an entry that sets one leaves its effects as written (`'-{{1d4}}'`), for the host to
   * read once it knows them, its dice rolled then (for each one aimed at).
   */
  hostReads?: string[]
}

/** A roll of the player's (`ResolveOptions.yours`): its dice and what rolls them. */
export interface WantedRoll {
  /** As rolled now, the values it reads filled in (`1d6 + 2`). */
  dice: string
  /**
   * Its dice of a pack's own (`d(dice.feat)`), by the name `dice` writes them with: their
   * faces, so the player's dice can be rolled on screen or given face by face (`GivenDice`).
   */
  faces?: Record<string, { id: string; faces: DieFace[] }>
  /** The roll mode it's rolled with (full id): the player rolls with it too. */
  mode?: string
  /** How that mode rolls (`rollWith`), for rolling it on screen. */
  how?: DiceMode
  /** The definition rolling it (full id): a table, or one a result led to. */
  source: string
  /** The number it's rolled against, to show it before and as it's rolled. */
  against?: AgainstTarget
  /** What it's for (a generator's field's `label`, in the locale): _Your attack_. */
  label?: string
  /**
   * Whose roll it is (a generator's field's `by`, read: an id): the host may roll it itself
   * when that one isn't the player's (a foe's defence).
   */
  by?: string
  /**
   * The row it's rolled inside, as written, its rolls and values not known yet shown as `…`
   * (_A purse: … silver_): a roll in a result's text, `set` or effects, or of the table it
   * leads to. Absent: the table's own roll.
   */
  within?: string
}

/** A draw of the player's (`ResolveOptions.yoursCard`): the deck and what it may give. */
export interface WantedDraw {
  /** The deck (full id). */
  deck: string
  /** The cards it may give now (the draw pile, gathered first if empty): each once, with how many. */
  cards: { key: string; count: number; text?: string; face?: DrawnFace }[]
  /** The chance a card comes out reversed (a reversible deck), else absent. */
  reversible?: number
  /** Its cards' back, a pack's image (`<pack>/<path>`), when it gives one. */
  back?: string
  /** The deck ran out and was gathered and shuffled for this draw. */
  shuffled?: boolean
  /** The row it's drawn inside, as `WantedRoll.within`. */
  within?: string
}

/** A choice of the player's (`ResolveOptions.yoursChoice`): what's asked and the rows offered. */
export interface WantedChoice {
  /** The table chosen from (full id). */
  table: string
  /** Who chooses (the table's `by`, read now), when it says. */
  by?: string
  /** The rows that hold now, in order: each one's key, text and score (the table's `score`). */
  options: { key: string; text?: string; score?: number }[]
  /** The row the computer would choose (**Choose for me**). */
  best: string
  /** The row it's chosen inside, as `WantedRoll.within`. */
  within?: string
}

/** The card the player drew: one of `WantedDraw.cards`, and which way up. */
export interface DrawnCard {
  card: string
  reversed?: boolean
}

export type OracleEvent =
  | {
      type: 'TABLE_RESOLVED' | 'ORACLE_RESOLVED' | 'GENERATOR_COMPLETED' | 'DECK_DRAWN'
      source: string
    }
  | { type: 'DECK_RESHUFFLED'; source: string }

export interface EngineOptions {
  registry: Registry
  random: RandomSource
  /** Default locale for texts; falls back to each pack's base locale. */
  locale?: string
  maxDepth?: number
  now?: () => string
  onEvent?: (event: OracleEvent) => void
}

export class OracleError extends Error {}

const MAX_REROLLS = 20

export interface OracleEngine {
  resolve(
    id: string,
    context?: Record<string, unknown>,
    state?: OracleState,
    options?: ResolveOptions,
  ): ResolveOutcome
  draw(
    id: string,
    state?: OracleState,
    context?: Record<string, unknown>,
    options?: ResolveOptions,
  ): ResolveOutcome
  /**
   * The rows of a table (or of an oracle's list, for its input in the context) that hold now,
   * in order, with their texts, what's only known once resolved shown as `…`: those
   * `ResolveOptions.row` may take. Empty for anything else.
   */
  rows(
    id: string,
    context?: Record<string, unknown>,
    options?: { locale?: string },
  ): { id: string; text: string }[]
  shuffle(id: string, state: OracleState): OracleState
  reset(id: string, state: OracleState): OracleState
  get(id: string): Compiled | undefined
  /**
   * A definition's name in a language (its translation, else the pack's own words, else its
   * id); a reference (`table.x`, `pack/x`) not found is returned as written.
   */
  nameOf(id: string, locale?: string): string
  list(filter?: { kind?: Compiled['kind']; tag?: string; pack?: string }): Compiled[]
  /**
   * Whether rolling a definition may reach a table the player chooses a row of (`choose:`),
   * itself or through what it leads to: a host gives such a roll a randomness of its own, to
   * roll it again with the choice made.
   */
  chooses(id: string): boolean
}

/**
 * The engine with every resolution and draw rolled by `random`, unless one gives its own: a
 * host makes a whole step of play come out the same when it's played again from where it
 * began (to roll one of its rolls again).
 */
export function withRandom(engine: OracleEngine, random: RandomSource): OracleEngine {
  return {
    ...engine,
    resolve: (id, context, state, options) =>
      engine.resolve(id, context, state, { ...options, random: options?.random ?? random }),
    draw: (id, state, context, options) =>
      engine.draw(id, state, context, { ...options, random: options?.random ?? random }),
  }
}

export function createOracleEngine(options: EngineOptions): OracleEngine {
  const { registry, random } = options
  const maxDepth = options.maxDepth ?? 16
  const now = options.now ?? (() => new Date().toISOString())

  const lookup = (id: string): Compiled => {
    const def =
      registry.definitions.get(id) ??
      registry.definitions.get(resolveRef(registry, id.split('/')[0], id) ?? '')
    if (!def) throw new OracleError(`Unknown definition "${id}"`)
    return def
  }

  const run = (
    id: string,
    context: Record<string, unknown>,
    state: OracleState,
    opts: ResolveOptions,
    deckOnly: boolean,
  ): ResolveOutcome => {
    const def = lookup(id)
    if (deckOnly && def.kind !== 'deck') throw new OracleError(`"${id}" is not a deck`)
    const session = new Run(
      registry,
      opts.random ?? random,
      structuredClone(state),
      opts.locale ?? options.locale,
      maxDepth,
      options.onEvent,
    )
    session.yours = opts.yours
    session.yoursCard = opts.yoursCard
    session.yoursChoice = opts.yoursChoice
    session.hostReads = new Set(opts.hostReads)
    session.row = opts.row
    session.rolling = opts.rolling
    const resolution = session.resolve(def, context, 0, opts.mode)
    return {
      resolution,
      state: session.state,
      record: {
        at: now(),
        source: def.id,
        context,
        value: resolution.value,
        text: resolution.text,
        rolls: flattenRolls(resolution),
      },
    }
  }

  const choosing = new Map<string, boolean>()
  const chooses = (id: string): boolean => {
    const known = choosing.get(id)
    if (known !== undefined) return known
    choosing.set(id, false)
    const def = registry.definitions.get(id)
    const refs: (Ref | undefined)[] =
      def?.kind === 'table'
        ? def.entries.map((e) => e.ref)
        : def?.kind === 'oracle'
          ? Object.values(def.variants).flatMap((v) => v.entries.map((e) => e.ref))
          : def?.kind === 'generator'
            ? def.fields.map((f) => f.ref)
            : def?.kind === 'deck'
              ? def.cards.map((c) => c.ref)
              : []
    const reaches = (ref: Ref): boolean => {
      if (!ref.dynamic) return chooses(ref.target)
      // A name filled in as it's rolled (`table.weather-{{season}}`): any it may be.
      const pattern = new RegExp(
        `(^|/)${ref.target
          .replace(/^(table|generator|deck)\./, '')
          .split(/\{\{[^}]*\}\}/)
          .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('.*')}$`,
      )
      return [...registry.definitions.keys()].some((key) => pattern.test(key) && chooses(key))
    }
    const result =
      (def?.kind === 'table' && !!def.choose) ||
      refs.some((ref) => ref !== undefined && reaches(ref))
    choosing.set(id, result)
    return result
  }

  return {
    chooses(id) {
      const def =
        registry.definitions.get(id) ??
        registry.definitions.get(resolveRef(registry, id.split('/')[0], id) ?? '')
      return def ? chooses(def.id) : false
    },
    resolve: (id, context = {}, state = emptyState(), opts = {}) =>
      run(id, context, state, opts, false),
    draw: (id, state = emptyState(), context = {}, opts = {}) =>
      run(id, context, state, opts, true),
    rows(id, context = {}, opts = {}) {
      const def = lookup(id)
      // Conditions may roll (`{{1d6}}`): not with the engine's own randomness.
      return new Run(
        registry,
        seeded(0),
        emptyState(),
        opts.locale ?? options.locale,
        maxDepth,
      ).rows(def, context)
    },
    shuffle(id, state) {
      const deck = lookup(id)
      if (deck.kind !== 'deck') throw new OracleError(`"${id}" is not a deck`)
      const next = structuredClone(state)
      next.decks[deck.id] = { draw: shuffled(random, allCards(deck)), discard: [] }
      options.onEvent?.({ type: 'DECK_RESHUFFLED', source: deck.id })
      return next
    },
    reset(id, state) {
      const def = lookup(id)
      const next = structuredClone(state)
      delete next.decks[def.id]
      for (const key of Object.keys(next.occurrences))
        if (key.startsWith(`${def.id}#`)) delete next.occurrences[key]
      return next
    },
    get: (id) => registry.definitions.get(id),
    nameOf: (id, locale = options.locale) => {
      const def =
        registry.definitions.get(id) ??
        registry.definitions.get(resolveRef(registry, id.split('/')[0], id) ?? '')
      if (!def) return id
      const overlay = locale ? registry.overlays.get(locale)?.get(def.id) : undefined
      return overlay?.name ?? def.name ?? def.localId
    },
    list: (filter = {}) =>
      [...registry.definitions.values()].filter(
        (d) =>
          (!filter.kind || d.kind === filter.kind) &&
          (!filter.tag || d.tags.includes(filter.tag)) &&
          (!filter.pack || d.pack === filter.pack),
      ),
  }
}

/**
 * A roll as written with the values it reads filled in (`1d6 + {{party.stats.navigation}}` →
 * `1d6 + 2`): a value missing counts as 0; one that isn't a number is an error.
 */
function filledRoll(expression: string, context: Record<string, unknown>): string {
  // A roll that is one value holding dice (`roll: '{{harm-dice}}'`, a row's `harm-dice: 2d6kh1`):
  // those dice, as written there.
  const whole = /^\s*\{\{\s*([\w.-]+)\s*\}\}\s*$/.exec(expression)?.[1]
  const held = whole !== undefined ? resolvePath(context, whole) : undefined
  if (typeof held === 'string' && /d/i.test(held))
    try {
      parseDice(held)
      return held
    } catch {
      throw new OracleError(`Roll "${expression}" needs dice or a number for "${whole}"`)
    }
  return expression.replace(/\{\{\s*([^}]*?)\s*\}\}/g, (_, path: string, at: number) => {
    // Inside a die of a pack's own (`d(dice.{{today.die}})`), a value names it: a text.
    if (/d\([a-z0-9/._-]*$/i.test(expression.slice(0, at))) {
      const named = /^[\w.-]+$/.test(path) ? resolvePath(context, path) : undefined
      if (typeof named !== 'string' || !/^[a-z0-9/._-]+$/i.test(named))
        throw new OracleError(`Roll "${expression}" needs a die's name for "${path}"`)
      return named
    }
    // Missing values count as 0 (e.g. no weather modifier today); wrong types are
    // errors. Arithmetic (`{{min(party.stats.roped, 1)}}`) reads its names.
    const read = /^[\w.]+$/.test(path)
      ? (resolvePath(context, path) ?? 0)
      : lookupIn(context)(
          namesIn(path).reduce(
            (text, name) =>
              resolvePath(context, name) === undefined
                ? text.replace(
                    new RegExp(
                      `(?<![\\w.])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w.])`,
                      'g',
                    ),
                    '0',
                  )
                : text,
            path,
          ),
        )
    // A number written as text (a parameter's choice `'2'`) is that number.
    const value =
      typeof read === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(read) ? Number(read) : read
    if (typeof value !== 'number' || !Number.isFinite(value))
      throw new OracleError(`Roll "${expression}" needs a number for "${path}"`)
    // A die's size (`1d{{map.values.exit}}`) that isn't here (rolled by hand, away
    // from the trip that has it): say what it needs, not that a die has 0 sides.
    if (/d$/i.test(expression.slice(0, at)) && value < 1)
      throw new OracleError(
        `Roll "${expression}" needs "${path}" for its die's size, and it isn't here (a value of the trip, or of the map, has it)`,
      )
    // Negative numbers become "- n" so the dice grammar stays simple.
    return value < 0 ? `0 - ${-value}` : String(value)
  })
}

/** A roll mode as the dice roll it. */
function howOf(mode: RollMode): DiceMode {
  return {
    keep: mode.keep,
    ...(mode.repeat !== undefined && { repeat: mode.repeat }),
    ...(mode.extra !== undefined && { extra: mode.extra }),
    ...(mode.swap && { swap: true }),
  }
}

/** One resolution: owns a working copy of the state and the depth guard. */
class Run {
  constructor(
    private registry: Registry,
    private random: RandomSource,
    public state: OracleState,
    private locale: string | undefined,
    private maxDepth: number,
    private onEvent?: (event: OracleEvent) => void,
  ) {}

  /** The player's rolls (`ResolveOptions.yours`). */
  yours: ResolveOptions['yours']
  /** The player's draws (`ResolveOptions.yoursCard`). */
  yoursCard: ResolveOptions['yoursCard']
  /** The player's choices (`ResolveOptions.yoursChoice`). */
  yoursChoice: ResolveOptions['yoursChoice']
  /** The row taken by hand of what's resolved first (`ResolveOptions.row`). */
  row: ResolveOptions['row']
  /** One roll's own randomness (`ResolveOptions.rolling`). */
  rolling: ResolveOptions['rolling']
  /** How many rolls were made so far: the next one's number (`DiceResult.n`). */
  private rolls = 0

  /** Names the host reads after the roll (`ResolveOptions.hostReads`). */
  hostReads = new Set<string>()

  /**
   * The dice conditions name (`gte: '{{1d20}}'`), rolled once in a resolution: every entry
   * that asks for the same dice sees the same roll (a roll-under and its `unless`).
   */
  private conditionRolls = new Map<string, number>()
  /** The rows being applied, outermost first, as `WantedRoll.within` says them. */
  private within: string[] = []
  /**
   * While a row rolls its own list again (`again:`), the rows that list mustn't give: those
   * that roll again, and what came up already unless repeats are allowed.
   */
  private refusing: { id: string; keys: Set<string> }[] = []

  /** Whether a condition holds, its dice rolled once in this resolution. */
  private holds(
    condition: Condition | undefined,
    context: Record<string, unknown>,
    node: Resolution | undefined,
  ): boolean {
    const roller: Roller = (dice) => {
      const known = this.conditionRolls.get(dice)
      if (known !== undefined) return known
      const total = this.roll(dice, {}, node).total
      this.conditionRolls.set(dice, total)
      return total
    }
    return matches(condition, context, { roller })
  }

  resolve(
    def: Compiled,
    context: Record<string, unknown>,
    depth: number,
    /** Roll mode chosen by hand (top level only). */
    chosen?: string,
  ): Resolution {
    if (depth > this.maxDepth)
      throw new OracleError(`Maximum depth (${this.maxDepth}) exceeded at "${def.id}"`)
    switch (def.kind) {
      case 'table': {
        const res = this.resolveList(def, def, context, depth, chosen, '')
        this.onEvent?.({ type: 'TABLE_RESOLVED', source: def.id })
        return res
      }
      case 'oracle': {
        const { input, option, variant } = this.variantOf(def, context)
        const res = this.resolveList(
          def,
          variant,
          { ...context, [input]: option },
          depth,
          chosen,
          option,
        )
        res.value = { [input]: option, ...res.value }
        this.onEvent?.({ type: 'ORACLE_RESOLVED', source: def.id })
        return res
      }
      case 'generator': {
        const scope: Record<string, unknown> = { ...context }
        const node = this.node(def, context)
        // What its tables set, change and pause reaches the host as a table's does.
        let lifted: Record<string, unknown> = {}
        let effects: Record<string, number | string> | undefined
        let paused = false
        for (const field of def.fields) {
          if (field.when && !this.holds(field.when, scope, node)) continue
          const fieldContext = { ...scope, ...this.evalValues(field.context, scope, node) }
          let value: unknown
          if (field.kind === 'table' || field.kind === 'generator' || field.kind === 'deck') {
            if (field.each !== undefined) {
              // Once for each of a list, what each brings put together.
              const list = this.evalValue(field.each, scope, node)
              const texts: string[] = []
              const all: Record<string, unknown>[] = []
              for (const one of Array.isArray(list) ? list : list === undefined ? [] : [list]) {
                const seen = withAt(fieldContext, field.as!, one)
                const child = this.follow(def, field.ref!, seen, depth, field.shuffle)
                node.children.push(child)
                const { effects: changes, pause, ...set } = child.value
                all.push(set)
                if (child.text) texts.push(child.text)
                // Each one's paths named now (`characters[who].…`): the next is somebody else.
                const read = { ...seen, ...set }
                effects = mergeEffects(
                  effects,
                  Object.fromEntries(
                    Object.entries((changes ?? {}) as Record<string, number | string>).map(
                      ([path, change]) => [
                        (path.includes('[') && namedPath(read, path)) || path,
                        change,
                      ],
                    ),
                  ),
                )
                if (pause) paused = true
              }
              node.value[field.name] = { count: all.length, all }
              scope[field.name] = { count: all.length, all, text: texts.join('; ') }
              continue
            }
            const child = this.follow(def, field.ref!, fieldContext, depth, field.shuffle)
            if (field.at || field.across)
              child.place = {
                ...(field.at && { at: field.at }),
                ...(field.across && { across: true }),
              }
            node.children.push(child)
            value = child.text !== undefined ? { ...child.value, text: child.text } : child.value
            const { effects: changes, pause, ...set } = child.value
            delete set.text
            lifted = { ...lifted, ...set }
            effects = mergeEffects(effects, changes as Record<string, number | string> | undefined)
            if (pause) paused = true
          } else if (field.kind === 'roll') {
            // What it's for and whose it is, said as it's asked and kept with its dice.
            const label = field.label && (this.text(def.id, 'labels', field.name) ?? field.label)
            // A list (`present.ids`: the foes' highest Mind) is theirs: its first says whose.
            const whose = field.by && this.evalValue(field.by, fieldContext, node)
            const by = String((Array.isArray(whose) ? whose[0] : whose) ?? '')
            // Its own roll modes, when they hold (Advantage on this roll alone), and those of
            // every roll of whoever rolls.
            const mode = this.modeFor(field, fieldContext, undefined, node, by || undefined, def)
            // A preset roll (`preset:` reading a number) comes out as that number, unrolled.
            const preset = field.preset
              ? presetValue(this.evalValue(field.preset, fieldContext, node))
              : undefined
            value = this.roll(
              field.parsedRoll ?? field.roll!,
              fieldContext,
              node,
              mode,
              field.roll,
              undefined,
              { ...(label && { label }), ...(by && { by }), field: field.name },
              preset,
            ).total
          } else {
            value =
              typeof field.value === 'string'
                ? this.evalValue(
                    this.text(def.id, 'fields', field.name) ?? field.value,
                    scope,
                    node,
                  )
                : field.value
          }
          node.value[field.name] = value
          scope[field.name] = value
        }
        // Its own fields win over what their tables set.
        node.value = { ...lifted, ...node.value }
        if (effects && Object.keys(effects).length) node.value.effects = effects
        if (paused) node.value.pause = true
        const template = this.text(def.id, 'template') ?? def.template
        if (template) node.text = this.render(template, scope, node)
        this.onEvent?.({ type: 'GENERATOR_COMPLETED', source: def.id })
        return node
      }
      case 'deck':
        return this.draw(def, context, depth)
    }
  }

  /**
   * The roll mode a table or oracle is rolled with: the one chosen by hand (if it offers
   * it) and those that apply by themselves: their `modeWhen` holds and their `modeUnless`
   * doesn't; and the modes a system applies to every roll (their own `when` / `unless`).
   * Whoever rolls is read as `roller` by all of them, what's rolled as `rolled`. Modes that cancel each other drop out; of the rest, the
   * first (chosen, then in `modeWhen` order, then `modeUnless`, then every roll's) is used.
   */
  private modeFor(
    /** A table or an oracle, or a generator's rolled field (its own modes alone). */
    def: Compiled | CompiledField,
    context: Record<string, unknown>,
    chosen: string | undefined,
    node: Resolution,
    /** Whose roll it is, when it says (a field's `by`); otherwise `acting`'s. */
    whose?: string,
    /** What's rolled (a field's generator), read as `rolled`: its `id`, `pack` and `tags`. */
    of?: Compiled,
  ): RollMode | undefined {
    if (def.kind === 'generator' || def.kind === 'deck') return undefined
    const what = of ?? (def as Compiled)
    const own = def as Partial<WithRollModes>
    const modeWhen = own.modeWhen ?? {}
    const modeUnless = own.modeUnless ?? {}
    const everyRoll = [...this.registry.rollModes.values()].filter((m) => m.when || m.unless)
    const characters = context.characters as Record<string, unknown> | undefined
    const roller = whose ? characters?.[whose] : context.acting
    // Whoever rolls is read as `roller` by every mode's condition, a table's own too, and
    // what's rolled as `rolled` (its kind and id, `table.strike`, its pack and its tags).
    const rolled = { id: `${what.kind}.${what.localId}`, pack: what.pack, tags: what.tags ?? [] }
    const withRoller = { ...context, rolled, ...(roller !== undefined && { roller }) }
    const active = [
      ...(chosen && own.modes?.includes(chosen) ? [chosen] : []),
      ...[...Object.keys(modeWhen), ...Object.keys(modeUnless)].filter(
        (id) =>
          this.holds(modeWhen[id], withRoller, node) &&
          !(modeUnless[id] && this.holds(modeUnless[id], withRoller, node)),
      ),
      ...everyRoll
        .filter(
          (m) =>
            roller !== undefined &&
            this.holds(m.when, withRoller, node) &&
            !(m.unless && this.holds(m.unless, withRoller, node)),
        )
        .map((m) => m.id),
    ]
      .filter((id, i, all) => all.indexOf(id) === i)
      .map((id) => this.registry.rollModes.get(id))
      .filter((m): m is RollMode => !!m)
    const cancel = (a: RollMode, b: RollMode) =>
      a.cancels.includes(b.id) || b.cancels.includes(a.id)
    return active.find((m) => !active.some((other) => other !== m && cancel(m, other)))
  }

  /** Which of an oracle's lists its input in the context says (its default, else its first). */
  private variantOf(def: Compiled & { kind: 'oracle' }, context: Record<string, unknown>) {
    const first = Object.entries(def.inputs)[0]
    if (!first) throw new OracleError(`"${def.id}" has no input`)
    const [input, spec] = first
    const requested = context[input]
    const option =
      typeof requested === 'string' && def.variants[requested]
        ? requested
        : (spec.default ?? spec.options[0])
    const variant = def.variants[option]
    if (!variant) throw new OracleError(`"${def.id}" has no variant "${option}"`)
    return { input, option, variant }
  }

  /** The rows that hold now, with their texts (`OracleEngine.rows`). */
  rows(def: Compiled, context: Record<string, unknown>): { id: string; text: string }[] {
    const list =
      def.kind === 'table'
        ? def
        : def.kind === 'oracle'
          ? this.variantOf(def, context).variant
          : undefined
    if (!list) return []
    const node = this.node(def, context)
    return list.entries
      .filter((e) => !e.when || this.holds(e.when, context, node))
      .map((e) => {
        const template = this.text(def.id, 'entries', e.key) ?? e.result ?? ''
        return { id: e.key, text: template.replace(/\{\{[^}]*\}\}/g, '…').trim() || e.key }
      })
  }

  private resolveList(
    def: Compiled & { clamp?: boolean; onExhausted?: 'reroll' | 'next' | 'none' },
    list: EntryList,
    context: Record<string, unknown>,
    depth: number,
    chosen: string | undefined,
    /** The oracle variant the list belongs to ('' for tables). */
    variant: string,
  ): Resolution {
    const node = this.node(def, context)
    const exhausted = (e: CompiledEntry) => this.exhausted(def.id, variant, e)
    // Whose roll it is, when the table says (`by`): a list's first.
    const written = def.kind === 'table' ? def.by : undefined
    const whose = written && this.evalValue(written, context, node)
    const by = String((Array.isArray(whose) ? whose[0] : whose) ?? '')
    const mode = this.modeFor(def, context, chosen, node, by || undefined)
    // A row that rolls its own list again ("roll twice"): each time a row of its own, never
    // one that rolls again, nor one that came up already unless it allows repeats.
    const againOf = (entry: CompiledEntry) => {
      const again = entry.again
      if (!again) return undefined
      return () => {
        const refused = new Set(list.entries.filter((e) => e.again).map((e) => e.key))
        const rolled: Resolution[] = []
        for (let i = 0; i < again.times; i++) {
          this.refusing.push({ id: def.id, keys: refused })
          try {
            rolled.push(this.resolveList(def, list, context, depth + 1, undefined, variant))
          } finally {
            this.refusing.pop()
          }
          const got = rolled.at(-1)!.entry
          if (!again.repeats && got !== undefined) refused.add(got)
        }
        return rolled
      }
    }
    // A row taken by hand: nothing rolled to reach it.
    if (depth === 0 && this.row !== undefined) {
      const taken = list.entries.find(
        (e) => e.key === this.row && (!e.when || this.holds(e.when, context, node)),
      )
      if (taken) {
        const text = this.text(def.id, 'entries', taken.key) ?? taken.result
        this.applyEntry(def, taken, text, context, depth, node, againOf(taken))
        return node
      }
    }
    if (mode) node.mode = mode.id
    // The list's own roll comes first, so its entries read its total as `roll` and what its
    // dice show as `dice.*` (`dice.doubles`): in their conditions (a roll-under:
    // `when: { party.stats.survival: { gte: '{{roll}}' } }`), texts, `set` and effects.
    // A number to beat (`against:`) is read before the roll, which may show it.
    const target = list.roll && list.against ? this.againstTarget(list, context, node) : undefined
    const about = by ? { by } : undefined
    let rolled = list.roll
      ? this.roll(list.parsedRoll ?? list.roll, context, node, mode, list.roll, target, about)
      : undefined
    let total = rolled?.total
    const withRoll = () => {
      if (!rolled) return context
      const outcome = target && againstOutcome(target, rolled.total)
      if (outcome) node.against = outcome
      return {
        ...context,
        roll: rolled.total,
        dice: diceFacts(rolled),
        ...(outcome && {
          against: { target: outcome.target, success: outcome.success, margin: outcome.margin },
        }),
      }
    }
    const scope = withRoll()
    const candidates = list.entries.filter((e) => !e.when || this.holds(e.when, scope, node))
    if (candidates.length === 0) return node
    // Chosen, not rolled: the player's row, else the computer's (the highest score).
    if (def.kind === 'table' && def.choose) {
      const entry = this.chosen(def, def.choose, candidates, scope, node)
      this.applyEntry(
        def,
        entry,
        this.text(def.id, 'entries', entry.key) ?? entry.result,
        scope,
        depth,
        node,
        againOf(entry),
      )
      return node
    }

    const pick = (from: CompiledEntry[], again: boolean) => {
      if (again && list.roll) {
        rolled = this.roll(
          list.parsedRoll ?? list.roll,
          context,
          node,
          mode,
          list.roll,
          target,
          about,
        )
        total = rolled.total
      }
      return this.pick(from, total, def.clamp ?? true)
    }
    let entry = pick(candidates, false)
    if (entry && exhausted(entry)) {
      const policy = def.onExhausted ?? 'reroll'
      const available = candidates.filter((e) => !exhausted(e))
      if (policy === 'none' || available.length === 0) entry = undefined
      else if (policy === 'next') {
        const start = candidates.indexOf(entry)
        entry = [...candidates.slice(start + 1), ...candidates.slice(0, start)].find(
          (e) => !exhausted(e),
        )
      } else {
        let tries = 0
        while (entry && exhausted(entry) && tries++ < MAX_REROLLS)
          entry = pick(list.roll ? candidates : available, true)
        if (entry && exhausted(entry)) entry = available[0]
      }
    }
    // Rolled again for a row of its own: the rows it mustn't give are rolled anew.
    const refusing = this.refusing.at(-1)
    if (entry && refusing?.id === def.id) {
      const { keys } = refusing
      let tries = 0
      while (entry && keys.has(entry.key) && tries++ < MAX_REROLLS) entry = pick(candidates, true)
      if (entry && keys.has(entry.key))
        entry = candidates.find((e) => !keys.has(e.key) && !exhausted(e))
    }
    if (!entry) return node
    if (entry.limit) {
      const key = occurrenceKey(def.id, variant, entry)
      this.state.occurrences[key] = (this.state.occurrences[key] ?? 0) + 1
    }
    this.applyEntry(
      def,
      entry,
      this.text(def.id, 'entries', entry.key) ?? entry.result,
      withRoll(),
      depth,
      node,
      againOf(entry),
    )
    return node
  }

  /**
   * The row of a chosen table (`choose:`): with more than one that holds, the player's
   * (`yoursChoice`), else the one with the highest score, the first of equals.
   */
  private chosen(
    def: Compiled,
    choose: { by?: string; score?: string },
    candidates: CompiledEntry[],
    context: Record<string, unknown>,
    node: Resolution,
  ): CompiledEntry {
    const options = candidates.map((e) => {
      const template = this.text(def.id, 'entries', e.key) ?? e.result
      const written = choose.score !== undefined ? e.set?.[choose.score] : undefined
      const read =
        written === undefined
          ? undefined
          : Number(typeof written === 'string' ? this.evalValue(written, context, node) : written)
      return {
        key: e.key,
        ...(template !== undefined && { text: this.render(template, context, node) }),
        ...(read !== undefined && Number.isFinite(read) && { score: read }),
      }
    })
    const best = options.reduce((a, b) =>
      (b.score ?? -Infinity) > (a.score ?? -Infinity) ? b : a,
    ).key
    if (candidates.length < 2) return candidates[0]!
    const by = choose.by !== undefined ? this.render(choose.by, context, node) : undefined
    const within = this.within.findLast(Boolean)
    const theirs = this.yoursChoice?.({
      table: def.id,
      ...(by && { by }),
      options,
      best,
      ...(within && { within }),
    })
    return candidates.find((e) => e.key === theirs) ?? candidates.find((e) => e.key === best)!
  }

  /** The number a list is rolled against, its value read now; none if it isn't a number. */
  private againstTarget(
    list: EntryList,
    context: Record<string, unknown>,
    node: Resolution,
  ): AgainstTarget | undefined {
    const { op, value } = list.against!
    const target = typeof value === 'number' ? value : Number(this.render(value, context, node))
    return Number.isFinite(target) ? { op, target } : undefined
  }

  /** An entry by the roll's total (ranges), or by weight when the list has no roll. */
  private pick(
    candidates: CompiledEntry[],
    total: number | undefined,
    clamp: boolean,
  ): CompiledEntry | undefined {
    if (total === undefined) {
      const index = weightedIndex(
        this.random,
        candidates.map((e) => e.weight),
      )
      return candidates[index]
    }
    const hit = candidates.find((e) => total >= e.min! && total <= e.max!)
    if (hit || !clamp) return hit
    const lowest = candidates.reduce((a, b) => (b.min! < a.min! ? b : a))
    const highest = candidates.reduce((a, b) => (b.max! > a.max! ? b : a))
    if (total < lowest.min!) return lowest
    if (total > highest.max!) return highest
    return undefined
  }

  private exhausted(defId: string, variant: string, entry: CompiledEntry): boolean {
    return (
      !!entry.limit &&
      (this.state.occurrences[occurrenceKey(defId, variant, entry)] ?? 0) >= entry.limit
    )
  }

  /** Shared by table entries and deck cards: `set` values, delegation, text. */
  private applyEntry(
    def: Compiled,
    entry: Pick<CompiledEntry, 'key' | 'ref' | 'set' | 'effects' | 'pause' | 'notable'>,
    template: string | undefined,
    context: Record<string, unknown>,
    depth: number,
    node: Resolution,
    /** Its own list rolled again (`again:`), what each time gave. */
    rollAgain?: () => Resolution[],
  ): void {
    node.entry = entry.key
    // What's rolled from here on (its values, the table it leads to, its text) is inside it.
    this.within.push(template ? template.replace(/\{\{[^}]*\}\}/g, '…').trim() : '')
    const before = node.rolls.length
    try {
      this.enter(def, entry, template, context, depth, node, rollAgain)
    } finally {
      this.within.pop()
      if (node.rolls.length > before) node.inside = node.rolls.length - before
    }
  }

  private enter(
    def: Compiled,
    entry: Pick<CompiledEntry, 'key' | 'ref' | 'set' | 'effects' | 'pause' | 'notable'>,
    template: string | undefined,
    context: Record<string, unknown>,
    depth: number,
    node: Resolution,
    rollAgain?: () => Resolution[],
  ): void {
    const set = this.evalValues(entry.set, context, node)
    // What it rolled: another table, or its own list again, each time a row.
    const rolled = entry.ref
      ? [this.follow(def, entry.ref, { ...context, ...set }, depth)]
      : (rollAgain?.() ?? [])
    node.children.push(...rolled)
    const values: Record<string, unknown> = Object.assign({}, ...rolled.map((r) => r.value))
    delete values.effects
    const childEffects = rolled.reduce<Record<string, number | string> | undefined>(
      (sum, r) => mergeEffects(sum, r.value.effects as Record<string, number | string> | undefined),
      undefined,
    )
    const texts = rolled.map((r) => r.text).filter((t): t is string => !!t)
    const result = texts.length ? texts.join('; ') : undefined
    node.value = { ...values, ...set }
    // Effects add up with the ones of the table it rolled ('=value' sets: the last wins).
    // An entry setting a name the host fills in later leaves its effects for the host.
    const later = Object.keys(entry.set ?? {}).some((name) => this.hostReads.has(name))
    const effects = mergeEffects(
      childEffects,
      (later
        ? entry.effects
        : this.evalValues(entry.effects, { ...context, ...set }, node)) as Record<
        string,
        number | string
      >,
    )
    if (Object.keys(effects).length) node.value.effects = effects
    else delete node.value.effects
    // A pause anywhere in what was rolled stops the host (a trip waits for the player).
    if (entry.pause) node.value.pause = true
    // Whether it's an important moment: its own word over what it rolled.
    if (entry.notable !== undefined) node.value.notable = entry.notable
    node.text = template
      ? this.render(template, { ...context, ...node.value, result }, node)
      : result
  }

  /** What a draw of the player's may give: the draw pile's cards, each once, as they read. */
  private wantedDraw(deck: CompiledDeck, pile: readonly string[], shuffled: boolean): WantedDraw {
    const counts = new Map<string, number>()
    for (const key of pile) counts.set(key, (counts.get(key) ?? 0) + 1)
    const within = this.within.findLast(Boolean)
    return {
      deck: deck.id,
      cards: deck.cards.flatMap((card) => {
        const count = counts.get(card.key)
        if (!count) return []
        const text = (this.text(deck.id, 'cards', card.key) ?? card.result)
          ?.replace(/\{\{[^}]*\}\}/g, '…')
          .trim()
        // Its look as it lies face up (whether it's turned is for the draw to say).
        const face = card.face && { ...card.face, turned: undefined }
        return [{ key: card.key, count, ...(text && { text }), ...(face && { face }) }]
      }),
      ...(deck.reversible !== undefined && { reversible: deck.reversible }),
      ...(deck.back && { back: deck.back }),
      ...(shuffled && { shuffled: true }),
      ...(within && { within }),
    }
  }

  private draw(deck: CompiledDeck, context: Record<string, unknown>, depth: number): Resolution {
    const node = this.node(deck, context)
    const saved = this.state.decks[deck.id]
    const current = saved
      ? reconcile(deck, saved, this.random)
      : { draw: shuffled(this.random, allCards(deck)), discard: [] }
    let { draw, discard } = current
    let gathered = false
    if (draw.length === 0) {
      if (deck.reshuffle === 'manual') {
        this.state.decks[deck.id] = current
        node.value = { empty: true }
        return node
      }
      draw = shuffled(this.random, discard.length ? discard : allCards(deck))
      discard = []
      this.onEvent?.({ type: 'DECK_RESHUFFLED', source: deck.id })
      gathered = true
    }
    // The player's own draw: the card they drew comes off the pile (a real deck's, or one
    // drawn on screen), and which way up it came.
    const theirs = this.yoursCard?.(this.wantedDraw(deck, draw, gathered))
    if (theirs && draw.includes(theirs.card)) {
      const at = draw.indexOf(theirs.card)
      draw = [theirs.card, ...draw.slice(0, at), ...draw.slice(at + 1)]
    }
    const [key, ...rest] = draw
    draw = rest
    if (deck.reshuffle === 'after-draw') draw = shuffled(this.random, [...draw, key])
    else discard = [...discard, key]
    this.state.decks[deck.id] = { draw, discard }
    const card = deck.cards.find((c) => c.key === key) as CompiledCard // reconciled above
    // Either way up, decided as it's drawn (or as the player's came); what it leads to sees
    // which (`reversed`).
    const reversed =
      deck.reversible === undefined
        ? undefined
        : theirs?.card === key && theirs.reversed !== undefined
          ? theirs.reversed
          : this.random.next() < deck.reversible
    const way = reversed === undefined ? {} : { reversed }
    const text = reversed
      ? (this.text(deck.id, 'reversed', card.key) ??
        card.reversed ??
        this.text(deck.id, 'cards', card.key) ??
        card.result)
      : (this.text(deck.id, 'cards', card.key) ?? card.result)
    this.applyEntry(deck, card, text, { ...context, ...way }, depth, node)
    node.value = { ...node.value, ...way, card: card.key, remaining: draw.length }
    if (card.face) {
      const { turned, ...face } = card.face
      // Upside down when it came out reversed, or when its `turned` holds on what the card set
      // and on what the draw sees (a clock).
      const sees = { ...context, ...node.value }
      node.face = {
        ...face,
        ...((reversed || (turned && this.holds(turned, sees, node))) && { turned: true }),
      }
    }
    this.onEvent?.({ type: 'DECK_DRAWN', source: deck.id })
    return node
  }

  private follow(
    from: Compiled,
    ref: Ref,
    context: Record<string, unknown>,
    depth: number,
    shuffle = false,
  ): Resolution {
    let target = ref.target
    if (ref.dynamic) {
      const rendered = this.render(target, context, undefined)
      target = resolveRef(this.registry, from.pack, rendered) ?? rendered
    }
    const def = this.registry.definitions.get(target)
    if (!def) throw new OracleError(`Unknown ${ref.kind} "${target}" referenced by "${from.id}"`)
    if (ref.kind === 'deck' && def.kind !== 'deck')
      throw new OracleError(`"${target}" is not a deck`)
    if (shuffle) {
      // With no saved piles, the draw starts from every card, freshly shuffled.
      delete this.state.decks[def.id]
      this.onEvent?.({ type: 'DECK_RESHUFFLED', source: def.id })
    }
    return this.resolve(def, context, depth + 1)
  }

  private roll(
    expression: string | DiceExpression,
    context: Record<string, unknown>,
    node: Resolution | undefined,
    mode?: RollMode,
    /** As written, when `expression` is parsed already (a list's or a field's roll). */
    written?: string,
    /** The number it's rolled against, for the player rolling it. */
    against?: AgainstTarget,
    /** What it's for and whose roll it is (a generator's field: `label`, `by`, its `field`). */
    about?: { label?: string; by?: string; field?: string },
    /** Its preset total (a generator's field's `preset`): not rolled, nor asked. */
    preset?: number,
  ): DiceResult {
    // Kept with its dice: what it was for, whose it was and the field that rolled it.
    const kept = {
      ...(about?.label && { label: about.label }),
      ...(about?.by && { by: about.by }),
      ...(about?.field && { field: about.field }),
    }
    const filled = typeof expression === 'string' ? expression : written
    const n = this.rolls++
    if (preset !== undefined) {
      const parsed = this.bound(
        typeof expression === 'string' ? parseDice(filledRoll(expression, context)) : expression,
        node,
      )
      const result: DiceResult = { ...presetRoll(parsed, preset), ...kept, n }
      node?.rolls.push(result)
      return result
    }
    if (this.yours && filled !== undefined) {
      // Without what adds or takes nothing (`1d6 + 0`, a modifier missing today).
      const dice = filledRoll(filled, context).replace(/\s*[+-]\s*0(?![\d.])/g, '')
      const within = this.within.findLast(Boolean)
      const faces = this.ownFaces(dice, node)
      const total = this.yours({
        dice,
        ...(faces && { faces }),
        ...(mode && { mode: mode.id, how: howOf(mode) }),
        source: node?.source ?? '',
        ...(within && { within }),
        ...(against && { against }),
        ...(about?.label && { label: about.label }),
        ...(about?.by && { by: about.by }),
      })
      if (isGivenDice(total)) {
        // The player's dice one by one (a pack's own die by its face): the roll as they came
        // out, its marks read as any roll's. A roll mode's extra dice are among them.
        const parsed = this.bound(parseDice(dice), node)
        const how = mode && howOf(mode)
        const rolledAs =
          how?.extra && how.keep !== 'middle' ? withExtraDice(parsed, how.extra, how.keep) : parsed
        let result: DiceResult
        try {
          result = { ...rolledFrom(rolledAs, total), expression: dice, ...kept, n }
        } catch (error) {
          throw new OracleError((error as Error).message)
        }
        node?.rolls.push(result)
        return result
      }
      if (total !== undefined) {
        // The total the player rolled, kept as the roll (no dice of the engine's).
        const result: DiceResult = {
          expression: dice,
          terms: [],
          total,
          byHand: true,
          ...kept,
          n,
        }
        node?.rolls.push(result)
        return result
      }
    }
    const parsed = this.bound(
      typeof expression === 'string' ? parseDice(filledRoll(expression, context)) : expression,
      node,
    )
    const random = this.rolling?.(n) ?? this.random
    const rolled = rollWith(parsed, random, mode && howOf(mode))
    const result: DiceResult = { ...rolled, ...kept, n }
    node?.rolls.push(result)
    return result
  }

  /**
   * A roll's dice of their own (`d(dice.feat)`) given their faces, read from the pack of the
   * definition rolling it; a die nobody declares is an error, as any mistake in a roll.
   */
  /** The faces of a roll's dice of a pack's own, by the names it writes them with; none, undefined. */
  private ownFaces(dice: string, node: Resolution | undefined): WantedRoll['faces'] | undefined {
    let parsed: DiceExpression
    try {
      parsed = parseDice(dice)
    } catch {
      return undefined
    }
    const names = ownDiceOf(parsed)
    if (names.length === 0) return undefined
    const lookup = diceLookup(this.registry, node?.source.split('/')[0] ?? '', this.locale)
    const out: NonNullable<WantedRoll['faces']> = {}
    for (const name of names) {
      const die = lookup(name)
      if (die) out[name] = die
    }
    return out
  }

  private bound(parsed: DiceExpression, node: Resolution | undefined): DiceExpression {
    if (!parsed.terms.some((t) => t.kind === 'dice' && isOwnDie(t.sides))) return parsed
    const pack = node?.source.split('/')[0] ?? ''
    try {
      return bindDice(parsed, diceLookup(this.registry, pack, this.locale))
    } catch (error) {
      throw new OracleError((error as Error).message)
    }
  }

  /** `{{field}}`, `{{field.sub}}`, inline dice `{{2d6}}` and arithmetic. No logic, ever. */
  private render(
    template: string,
    scope: Record<string, unknown>,
    node: Resolution | undefined,
  ): string {
    return render(template, (expr) => this.lookupValue(expr, scope, node))
  }

  private lookupValue(
    expr: string,
    scope: Record<string, unknown>,
    node: Resolution | undefined,
  ): unknown {
    if (isRoll(expr)) return this.roll(expr, scope, node).total
    return lookupIn(scope, (dice) => this.roll(dice, scope, node).total)(expr)
  }

  /** A whole-template string keeps the raw value (numbers stay numbers); mixed text renders. */
  private evalValue(
    value: string,
    scope: Record<string, unknown>,
    node: Resolution | undefined,
  ): unknown {
    return evaluate(value, (expr) => this.lookupValue(expr, scope, node))
  }

  private evalValues(
    values: Record<string, unknown> | undefined,
    scope: Record<string, unknown>,
    node: Resolution | undefined,
  ): Record<string, unknown> {
    if (!values) return {}
    const out: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(values))
      out[key] =
        typeof value === 'string'
          ? this.evalValue(value, { ...scope, ...out }, node)
          : // Nested values ({ resources: { food: '{{1d3}}' } }) are filled in too.
            isRecord(value)
            ? this.evalValues(value, { ...scope, ...out }, node)
            : value
    return out
  }

  /** Localized text with per-string fallback to the base locale (the definition itself). */
  private text(id: string, field: 'template' | 'name'): string | undefined
  private text(
    id: string,
    field: 'entries' | 'cards' | 'reversed' | 'fields' | 'labels',
    key: string,
  ): string | undefined
  private text(
    id: string,
    field: 'template' | 'name' | 'entries' | 'cards' | 'reversed' | 'fields' | 'labels',
    key?: string,
  ): string | undefined {
    if (!this.locale) return undefined
    const overlay = this.registry.overlays.get(this.locale)?.get(id)
    if (!overlay) return undefined
    if (
      field === 'entries' ||
      field === 'cards' ||
      field === 'reversed' ||
      field === 'fields' ||
      field === 'labels'
    )
      return overlay[field]?.[key!]
    return overlay[field]
  }

  private node(def: Compiled, context: Record<string, unknown>): Resolution {
    return {
      source: def.id,
      kind: def.kind,
      ...(def.tags.length && { tags: [...def.tags] }),
      value: {},
      rolls: [],
      children: [],
      context,
    }
  }
}

/**
 * '<pack>/<id>#<entry>'. Entries of an oracle without an explicit id are numbered per
 * variant ('#likely.0'), so each variant counts its own; explicit ids count across variants.
 */
function occurrenceKey(defId: string, variant: string, entry: CompiledEntry): string {
  return variant && !entry.explicitId ? `${defId}#${variant}.${entry.key}` : `${defId}#${entry.key}`
}

/**
 * Brings saved piles in line with the deck as it is now (it may have been edited since):
 * unknown cards are dropped, extra copies removed, and missing copies shuffled into the draw pile.
 */
function reconcile(
  deck: CompiledDeck,
  piles: { draw: string[]; discard: string[] },
  random: RandomSource,
): { draw: string[]; discard: string[] } {
  const left = new Map(deck.cards.map((c) => [c.key, c.count]))
  const keep = (key: string) => {
    const n = left.get(key) ?? 0
    if (n <= 0) return false
    left.set(key, n - 1)
    return true
  }
  const discard = piles.discard.filter(keep)
  let draw = piles.draw.filter(keep)
  const missing = [...left].flatMap(([key, n]) => Array.from({ length: n }, () => key))
  if (missing.length) draw = shuffled(random, [...draw, ...missing])
  return { draw, discard }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function allCards(deck: CompiledDeck): string[] {
  return deck.cards.flatMap((card) => Array.from({ length: card.count }, () => card.key))
}

function flattenRolls(resolution: Resolution): DiceResult[] {
  return [...resolution.rolls, ...resolution.children.flatMap(flattenRolls)]
}

/**
 * A node's rolls apart: those it was asked for (its table's roll, a generator's fields, a
 * condition's dice) and those rolled inside the entry it came to (`Resolution.inside`).
 */
export function splitRolls(r: Pick<Resolution, 'rolls' | 'inside'>): {
  asked: DiceResult[]
  inside: DiceResult[]
} {
  const at = r.rolls.length - (r.inside ?? 0)
  return { asked: r.rolls.slice(0, at), inside: r.rolls.slice(at) }
}

/** What's read with `value` at `path` (a name, or a path: `encounter.target`). */
function withAt(
  context: Record<string, unknown>,
  path: string,
  value: unknown,
): Record<string, unknown> {
  const [head, ...rest] = path.split('.')
  if (!rest.length) return { ...context, [head]: value }
  const inner = context[head]
  return {
    ...context,
    [head]: withAt(
      typeof inner === 'object' && inner !== null ? (inner as Record<string, unknown>) : {},
      rest.join('.'),
      value,
    ),
  }
}

/**
 * Two lists of effects as one: numbers on the same path add up (numbers written as text,
 * like '+2', too); a setting ('=3') replaces what came before.
 */
export function mergeEffects(
  a: Record<string, number | string> | undefined,
  b: Record<string, number | string> | undefined,
): Record<string, number | string> {
  const out: Record<string, number | string> = { ...a }
  for (const [path, change] of Object.entries(b ?? {})) {
    const before = out[path]
    const number = (v: unknown) =>
      typeof v === 'number'
        ? v
        : typeof v === 'string' && /^[+-]?\d+(\.\d+)?$/.test(v.trim())
          ? Number(v)
          : undefined
    const x = number(before)
    const y = number(change)
    out[path] = x !== undefined && y !== undefined ? x + y : change
  }
  return out
}
