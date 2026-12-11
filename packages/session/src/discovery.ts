import { nextTerrain, type LandModel } from '@open-tabletop/land-engine'
import type { OracleEngine, OracleState } from '@open-tabletop/oracle-engine'
import type { RandomSource } from '@open-tabletop/random'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { onceRoller } from '@open-tabletop/variables'
import { matches, validateCondition, type Condition } from '@open-tabletop/conditions'
import { definitionId } from './refs'
import { effectsOf, type Effects } from './effects'
import { layPiece, type LaidPiece, type Piece, type PieceLookup } from './pieces'
import { makePlace, PLACE_PATH, type MadePlace, type PlaceLookup } from './places'

/**
 * A check-like binding: which definition to resolve, with extra context; or, for the
 * terrain, a land model (`land: land.<id>`) that decides it from the land around.
 */
export interface DiscoverBinding {
  resolve?: string
  /** A land model, by `pack/id` (`terrain` only). */
  land?: string
  context?: Record<string, unknown>
}

/**
 * `discover` in a pack's bindings: tables that decide what empty hexes hold as the party
 * travels. `terrain` gives a hex its terrain (a table's `set: { terrain: … }`, or a land
 * model, `land: land.<id>`; a table may hand over to one, `set: { land: land.<id> }`); `contents` is rolled
 * the first time the party enters a discovered hex (its text becomes a point of interest).
 */
export interface DiscoverBindings {
  terrain?: DiscoverBinding
  contents?: DiscoverBinding
  /** The pieces a map discovered through its exits is laid with. */
  piece?: PieceBinding
  /** What is decided on entering a hex: its empty neighbours too (what the party sees), or only it. */
  reveal: RevealMode
  /**
   * The checks on entering a place (their events) rolled already when it's seen ahead
   * (`place.ahead`): what they came to is kept, and comes as the party enters.
   */
  foresee?: string[]
}

/**
 * `discover.piece`: what names the next piece (a table's `set: { piece: <id> }`), `first` what
 * an empty map starts with, up to `tries` rolls when what came up doesn't fit, and `otherwise`
 * laid when nothing did. `keepOpen` (true, or while a condition holds): a piece that would
 * leave no exit waiting on the map doesn't fit, so the place never closes by chance.
 */
export interface PieceBinding extends DiscoverBinding {
  first?: string
  tries: number
  otherwise?: string
  keepOpen?: true | Condition
}

export type RevealMode = 'neighbors' | 'entered' | 'pieces'
export const REVEAL_MODES: RevealMode[] = ['neighbors', 'entered', 'pieces']

/** What discovery decided for a hex; the host applies it to its map. */
export interface DiscoveredHex {
  terrain?: string
  tags?: string[]
  name?: string
  /** A point of interest (the contents' text, or the name set with `poi`). */
  poi?: string
  /**
   * Places made from templates of the system's catalogues (`place.pois.<template>` in the
   * contents' effects, or in any result's while the party is there), in order.
   */
  places?: MadePlace[]
}

/** Discovery state kept in the session: hexes revealed whose contents are still unknown. */
export interface DiscoveryState {
  pending: string[]
}

export function parseDiscover(
  raw: unknown,
  pack: string | undefined,
  errors: string[],
): DiscoverBindings | undefined {
  if (raw === undefined) return undefined
  if (typeof raw !== 'object' || raw === null) {
    errors.push('bindings.discover: expected terrain, contents and reveal')
    return undefined
  }
  const r = raw as Record<string, unknown>
  const binding = (key: 'terrain' | 'contents'): DiscoverBinding | undefined => {
    const value = r[key] as { resolve?: unknown; land?: unknown; context?: unknown } | undefined
    if (value === undefined) return undefined
    const ok = (v: unknown): v is string => typeof v === 'string' && !!v
    // The terrain may come from a land model instead of a table.
    if (key === 'terrain' && ok(value?.land) && value.resolve === undefined)
      return { land: definitionId(value.land, pack) }
    if (!ok(value?.resolve) || value.land !== undefined) {
      errors.push(
        key === 'terrain'
          ? 'bindings.discover.terrain: needs "resolve" (a table: table.<id>) or "land" (a model: land.<id>)'
          : `bindings.discover.${key}: needs "resolve"`,
      )
      return undefined
    }
    return {
      resolve: definitionId(value.resolve, pack),
      ...(typeof value.context === 'object' &&
        value.context !== null && { context: value.context as Record<string, unknown> }),
    }
  }
  const piece = parsePieceBinding(r.piece, pack, errors)
  const reveal = r.reveal ?? 'neighbors'
  if (!REVEAL_MODES.includes(reveal as RevealMode))
    errors.push(`bindings.discover.reveal: expected one of ${REVEAL_MODES.join(', ')}`)
  const foresee = (Array.isArray(r.foresee) ? r.foresee : []).filter(
    (e): e is string => typeof e === 'string',
  )
  if (r.foresee !== undefined && !Array.isArray(r.foresee))
    errors.push('bindings.discover.foresee: expected a list of checks (their events)')
  const terrain = binding('terrain')
  const contents = binding('contents')
  return {
    ...(terrain && { terrain }),
    ...(contents && { contents }),
    ...(piece && { piece }),
    reveal: REVEAL_MODES.includes(reveal as RevealMode) ? (reveal as RevealMode) : 'neighbors',
    ...(foresee.length && { foresee }),
  }
}

function parsePieceBinding(
  raw: unknown,
  pack: string | undefined,
  errors: string[],
): PieceBinding | undefined {
  if (raw === undefined) return undefined
  const value = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  if (typeof value.resolve !== 'string' || !value.resolve) {
    errors.push('bindings.discover.piece: needs "resolve" (a table: table.<id>)')
    return undefined
  }
  const tries = value.tries ?? 3
  if (typeof tries !== 'number' || !Number.isInteger(tries) || tries < 1)
    errors.push('bindings.discover.piece.tries: expected a whole number, 1 or more')
  const id = (key: 'first' | 'otherwise') =>
    typeof value[key] === 'string' && value[key] ? { [key]: value[key] as string } : {}
  const keepOpen = value.keepOpen
  if (keepOpen !== undefined && keepOpen !== true && keepOpen !== false)
    errors.push(...validateCondition(keepOpen, 'bindings.discover.piece.keepOpen'))
  return {
    resolve: definitionId(value.resolve, pack),
    tries: typeof tries === 'number' && tries >= 1 ? Math.floor(tries) : 3,
    ...id('first'),
    ...id('otherwise'),
    ...((keepOpen === true || (typeof keepOpen === 'object' && keepOpen !== null)) && {
      keepOpen: keepOpen as true | Condition,
    }),
    ...(typeof value.context === 'object' &&
      value.context !== null && { context: value.context as Record<string, unknown> }),
  }
}

/** A hex the map leaves open to discovery: inside the map, with no terrain yet. */
/** A cell of this map nobody has decided yet; a place of another map (`@<map>/…`) never is. */
const isEmpty = (world: TravelWorld, hex: string) => {
  if (hex.startsWith('@')) return false
  const cell = world.place(hex)
  return cell !== null && !cell.terrain
}

const tagsOf = (value: unknown): string[] | undefined =>
  Array.isArray(value)
    ? value.map(String)
    : typeof value === 'string' && value
      ? [value]
      : undefined

/**
 * Discovery during one session step: decides hexes with the Oracle and lays what it found
 * over the host's world, so the rest of the step (routes, speed, checks) already sees it.
 */
export function createDiscovery(options: {
  world: TravelWorld
  oracle: OracleEngine
  discover: DiscoverBindings
  reveal: RevealMode
  locale?: string
  /** The land models the system brings, by `pack/id`. */
  land?: Record<string, LandModel>
  /** For land models (tables roll with the Oracle's own). */
  random: RandomSource
  /** The system's catalogues of places, for contents that name one (`place.pois.<template>`). */
  places?: PlaceLookup
  /** The system's pieces, for a map that lays them. */
  pieces?: PieceLookup
  /**
   * The host's world with the pieces laid so far in this step on it, so the rest of the step
   * reads them whole (a room as one place, its values, its exits and what they are). Absent,
   * the step sees their cells' terrain and tags alone.
   */
  withLaid?: (laid: LaidPiece[]) => TravelWorld
}) {
  const { world: first, oracle, discover, reveal, locale, random } = options
  /** The host's world as it is now: with what this step laid, once the host says (`withLaid`). */
  let base = first
  // Whatever the host's world answers is asked of it as it is now.
  const asked = Object.fromEntries(
    Object.entries(first)
      .filter(([, value]) => typeof value === 'function')
      .map(([key]) => [
        key,
        (...args: unknown[]) =>
          (base as unknown as Record<string, (...args: unknown[]) => unknown>)[key]?.(...args),
      ]),
  ) as Partial<TravelWorld>
  /** Found during this step, by hex. */
  const found = new Map<string, DiscoveredHex>()
  /** Laid during this step. */
  const laid: LaidPiece[] = []
  /** What's rolled on entering a cell of a piece with contents of its own. */
  const contentsOf = new Map<string, DiscoverBinding>()

  /** What opens the way ahead as the party steps into a place, given by the session. */
  let opener: ((hex: string, from: string) => boolean) | undefined

  const world: TravelWorld = {
    // The ground stays the one the step began on: what it lays is counted beside it.
    ...first,
    ...asked,
    entering: (hex, from) => opener?.(hex, from) ?? true,
    // Laid piece by piece, what nobody has opened is rock until a piece is laid there: a step
    // may end on an empty cell past an exit, never go on through it.
    ...(reveal === 'pieces' && {
      neighbors: (hex: string) => (isEmpty(world, hex) ? [] : base.neighbors(hex)),
    }),
    place(hex) {
      const cell = base.place(hex)
      // A place of several cells (a room) has what was found on each: their tags.
      const cells = base.positionsOf?.(hex)
      if (cell && cells) {
        const tags = cells.flatMap((c) => found.get(c)?.tags ?? [])
        return tags.length ? { ...cell, tags: [...new Set([...(cell.tags ?? []), ...tags])] } : cell
      }
      const extra = found.get(hex)
      if (!cell || !extra) return cell
      return {
        ...cell,
        ...(extra.terrain && { terrain: extra.terrain }),
        ...(extra.terrain && base.ground?.floors?.includes(extra.terrain) && { floor: true }),
        ...(extra.tags && { tags: [...new Set([...(cell.tags ?? []), ...extra.tags])] }),
        ...(extra.name && { name: extra.name }),
      }
    },
  }

  const record = (hex: string, patch: DiscoveredHex) =>
    found.set(hex, { ...found.get(hex), ...patch })

  /**
   * The known land around a hex being decided, so lakes, forests and ranges grow together:
   * `around` counts its neighbours' terrains ({ forest: 3, lake: 1 }), `common` is the most
   * frequent one (a tie goes to the terrain it's seen from), with `commonCount`.
   */
  function surroundings(hex: string, here: { terrain?: unknown }): Record<string, unknown> {
    const around: Record<string, number> = {}
    for (const next of base.neighbors(hex)) {
      const t = world.place(next)?.terrain
      if (typeof t === 'string' && t) around[t] = (around[t] ?? 0) + 1
    }
    const counts = Object.entries(around)
    const best = Math.max(0, ...counts.map(([, n]) => n))
    const tied = counts.filter(([, n]) => n === best).map(([t]) => t)
    const common = tied.includes(here.terrain as string) ? (here.terrain as string) : tied.sort()[0]
    return {
      around,
      aroundCount: counts.reduce((sum, [, n]) => sum + n, 0),
      ...(common && { common, commonCount: best }),
    }
  }

  type Context = Record<string, unknown>
  type Roll = ((
    binding: DiscoverBinding,
    context: Context,
  ) => { text?: string; value: Record<string, unknown> }) & {
    /** What the tables it rolls see besides what each roll adds (the trip, the map's sheet). */
    seen: Context
  }

  /**
   * A land model's terrain for a hex, from its known neighbours (the one it's seen from
   * counting as the model says). `ref` is `pack/id`, or as written in `pack`'s tables.
   */
  function fromLand(ref: string, hex: string, from: string, pack?: string): string | undefined {
    const model = options.land?.[definitionId(ref, pack)]
    if (!model) return undefined
    const known = base.neighbors(hex).flatMap((next) => {
      const t = world.place(next)?.terrain
      return typeof t === 'string' && t ? [t] : []
    })
    const seen = world.place(from)?.terrain
    return nextTerrain(model, known, random, typeof seen === 'string' ? seen : undefined).terrain
  }

  /** Decides the terrain of an empty hex, seen from `from`. True if it got one. */
  function terrain(roll: Roll, hex: string, from: string): boolean {
    const binding = discover.terrain
    if (!binding || !isEmpty(world, hex)) return false
    if (binding.land) {
      const chosen = fromLand(binding.land, hex, from)
      if (!chosen) return false
      record(hex, { terrain: chosen })
      return true
    }
    const here = world.place(from) ?? {}
    const { value } = roll(binding, {
      ...here,
      from: { ...here, id: from },
      place: { id: hex },
      ...surroundings(hex, here),
    })
    // A table may hand the decision over to a land model (`set: { land: land.<id> }`).
    const chosen =
      typeof value.terrain === 'string' && value.terrain
        ? value.terrain
        : typeof value.land === 'string'
          ? fromLand(value.land, hex, from, binding.resolve?.split('/')[0])
          : undefined
    if (!chosen) return false
    record(hex, {
      terrain: chosen,
      ...(tagsOf(value.tags) && { tags: tagsOf(value.tags) }),
    })
    return true
  }

  /**
   * Lays a piece on the empty cell `hex`, come to from `from`: `first` on an empty map, else
   * what the binding names, tried again if it doesn't fit, then `otherwise`. True if laid.
   */
  function lay(roll: Roll, hex: string, from: string): boolean {
    const binding = discover.piece
    const ground = world.ground
    if (!binding || !ground || !options.pieces || !isEmpty(world, hex)) return false
    const { layout, laid: before } = ground
    const counts: Record<string, number> = { ...before }
    for (const { id } of laid) counts[id] = (counts[id] ?? 0) + 1
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0)
    // The cell come from, as the world is now (out of a room laid in this step, one of its cells).
    const gate = from === hex ? hex : (base.ground ?? ground).gate(from, hex)
    const fit = {
      layout,
      free: (cell: string) => isEmpty(world, cell),
      floor: (cell: string) => !!world.place(cell)?.floor,
    }
    /**
     * Whether some exit of the map would still wait to be crossed with `done` laid; a way into
     * a new map laid now is a way on too.
     */
    const leavesOpen = (done: LaidPiece) => {
      if ([...laid, done].some((p) => p.ways?.length)) return true
      const filled = new Set(Object.keys(done.cells))
      const empty = (cell: string) => !filled.has(cell) && isEmpty(world, cell)
      return [
        ...(ground.exits ?? []),
        ...[...laid, done].flatMap((p) => p.connections.map((c) => c.between)),
      ].some(([a, b]) => empty(a) !== empty(b))
    }
    const facts = {
      ...(world.place(gate) ?? {}),
      from: { ...(world.place(gate) ?? {}), id: gate },
      place: { id: hex },
      exit: {
        kind: base.connectionOf?.(from, hex)?.kind,
        tags: base.connectionOf?.(from, hex)?.tags ?? [],
      },
      pieces: { ...counts, total },
    }
    // Kept open reads what the table sees: the trip, the map's own sheet, the pieces laid.
    const keepOpen =
      binding.keepOpen === true ||
      (!!binding.keepOpen && matches(binding.keepOpen, { ...roll.seen, ...facts }))
    const named = (id: unknown, last = false): boolean => {
      if (typeof id !== 'string' || !id) return false
      const piece: Piece | undefined = options.pieces!(id, layout)
      const done = piece && layPiece(id, piece, fit, hex, gate, random, locale)
      if (!piece || !done) return false
      // Kept open: a piece that closes the place doesn't fit (but what's laid when nothing did).
      if (keepOpen && !last && !leavesOpen(done)) return false
      laid.push(done)
      if (options.withLaid) base = options.withLaid(laid)
      for (const [cell, terrain] of Object.entries(done.cells))
        record(cell, { terrain, ...(piece.tags && { tags: piece.tags }) })
      if (piece.contents) contentsOf.set(hex, { resolve: piece.contents })
      return true
    }
    if (!total && binding.first && named(binding.first)) return true
    for (let i = 0; i < binding.tries; i++) {
      const { value } = roll(binding, facts)
      if (named(value.piece)) return true
    }
    return named(binding.otherwise, true)
  }

  /** Rolls with the Oracle's state in `state`. */
  function rollerOf(state: { oracle: OracleState }, context: Context): Roll {
    // The party stays on top of the hex facts; the binding's context wins.
    const { party, ...known } = context
    const seen: Context = { ...known, ...(party !== undefined && { party }) }
    const roll = (binding: DiscoverBinding, extra: Context) => {
      const out = oracle.resolve(
        binding.resolve!,
        { ...known, ...extra, ...(party !== undefined && { party }), ...binding.context },
        state.oracle,
        { locale },
      )
      state.oracle = out.state
      return { text: out.resolution.text, value: out.resolution.value }
    }
    return Object.assign(roll, { seen })
  }

  /** What's at `hex` is decided: a piece laid or its terrain. False: no piece fits there. */
  function open(
    state: { oracle: OracleState; discovery?: DiscoveryState },
    roll: Roll,
    hex: string,
    from: string,
  ): boolean {
    const pending = new Set(state.discovery?.pending ?? [])
    const laying = reveal === 'pieces'
    // On the map's first piece the party stands where it starts; else it came through an exit.
    const opening = from === hex && !!world.ground && !Object.keys(world.ground.laid).length
    if (laying && isEmpty(world, hex) && (from !== hex || opening)) {
      if (lay(roll, hex, from)) pending.add(hex)
      else if (from !== hex) return false
    }
    // Entering an empty hex discovers it, in either mode.
    if (!laying && isEmpty(world, hex) && terrain(roll, hex, from)) pending.add(hex)
    state.discovery = { pending: [...pending] }
    return true
  }

  /** The pieces the journal has told. */
  const told = new Set<LaidPiece>()

  return {
    world,
    found,
    laid,
    /** Says how the way ahead opens during this step. */
    opening(fn: (hex: string, from: string) => boolean) {
      opener = fn
    },
    /**
     * Decides up to `count` places ahead of `from` without going there, the nearest first:
     * through the exits still to cross on a map laid piece by piece, else the empty cells
     * around. What's found there waits for the party to come.
     */
    ahead(
      state: { oracle: OracleState; discovery?: DiscoveryState },
      context: Context,
      count: number,
      from: string,
    ): { hex: string; piece?: LaidPiece }[] {
      const roll = rollerOf(state, context)
      const out: { hex: string; piece?: LaidPiece }[] = []
      if (reveal === 'pieces') {
        const tried = new Set<string>()
        // Steps through places from where the party is, those laid now among them.
        const steps = new Map<string, number>([[from, 0]])
        const stepsTo = (cell: string) => steps.get(base.placeOf?.(cell) ?? cell)
        while (out.length < count) {
          const next = [
            ...(base.ground?.exits ?? world.ground?.exits ?? []),
            ...laid.flatMap((p) => p.connections.map((c) => c.between)),
          ]
            .map(([a, b]) => (isEmpty(world, a) ? [b, a] : [a, b]))
            .filter(
              ([inside, outside]) =>
                !tried.has(outside) && !isEmpty(world, inside) && isEmpty(world, outside),
            )
            .sort(([a], [b]) => {
              const far = (cell: string) => stepsTo(cell) ?? base.distance(from, cell) + 100
              return far(a) - far(b)
            })[0]
          if (!next) break
          const [inside, outside] = next
          tried.add(outside)
          const before = laid.length
          if (!open(state, roll, outside, inside) || laid.length === before) continue
          const piece = laid.at(-1)!
          told.add(piece)
          steps.set(base.placeOf?.(outside) ?? outside, (stepsTo(inside) ?? 100) + 1)
          out.push({ hex: outside, piece })
        }
        return out
      }
      // Ring by ring around the party; far land stays out of sight.
      let ring = [from]
      const seen = new Set(ring)
      for (let far = 0; far < 6 && ring.length && out.length < count; far++) {
        const beyond: string[] = []
        for (const at of ring)
          for (const hex of base.neighbors(at)) {
            if (seen.has(hex)) continue
            seen.add(hex)
            beyond.push(hex)
            if (out.length >= count || !isEmpty(world, hex)) continue
            if (!terrain(roll, hex, at)) continue
            state.discovery = { pending: [...(state.discovery?.pending ?? []), hex] }
            out.push({ hex })
          }
        ring = beyond
      }
      return out
    },
    /** The party is about to step into `hex`: what's there is decided, for entering to read. */
    enter(
      state: { oracle: OracleState; discovery?: DiscoveryState },
      context: Context,
      hex: string,
      from: string,
    ): boolean {
      return open(state, rollerOf(state, context), hex, from)
    },
    /**
     * The party is at `hex`, coming from `from` (or the trip starts there). Returns the
     * contents' text when they were rolled, for the journal.
     */
    arrive(
      state: { oracle: OracleState; discovery?: DiscoveryState },
      context: Context,
      hex: string,
      from: string = hex,
    ): {
      text?: string
      discovered?: DiscoveredHex
      /** A piece was laid here. */
      piece?: LaidPiece
      /** No piece fitted: the party can't stand here. */
      unlaid?: boolean
      /**
       * What the contents rolled change besides the places they make (`present.wolf: 1`,
       * `party.values.legend: 4`, `place.ways.way-in: 1`), with what they read: for the trip.
       */
      effects?: { effects: Effects; context: Record<string, unknown> }
    } {
      const roll = rollerOf(state, context)
      if (!open(state, roll, hex, from)) return { unlaid: true }
      const pending = new Set(state.discovery?.pending ?? [])
      let result: ReturnType<Discovery['arrive']> = {}
      const contents = contentsOf.get(hex) ?? discover.contents
      if (pending.has(hex) && contents) {
        pending.delete(hex)
        // The place the cell is part of (a room laid whole is one place), as everything reads it.
        const id = world.placeOf?.(hex) ?? hex
        const { text, value } = roll(contents, {
          ...world.place(hex),
          place: { ...world.place(hex), id },
        })
        // Places named by template (`effects: { place.pois.shrine: 1 }`) instead of the text.
        const context = {
          ...world.place(hex),
          place: { ...world.place(hex), id },
          ...value,
          result: text,
        }
        const places = Object.entries(effectsOf(value)).flatMap(([path, change]) => {
          const id = PLACE_PATH.exec(path)?.[1]
          const made =
            id !== undefined &&
            makePlace(id, options.places, context, locale ?? 'en', onceRoller(random))
          if (!made) return []
          const count = typeof change === 'number' ? Math.max(0, Math.floor(change)) : 1
          return Array.from({ length: count }, () => made)
        })
        const rest = Object.fromEntries(
          Object.entries(effectsOf(value)).filter(([path]) => !PLACE_PATH.test(path)),
        )
        if (Object.keys(rest).length) result = { effects: { effects: rest, context } }
        const tags = [
          ...new Set([...(tagsOf(value.tags) ?? []), ...places.flatMap((p) => p.tags ?? [])]),
        ]
        const poi =
          value.poi === false
            ? undefined
            : typeof value.poi === 'string'
              ? value.poi
              : places.length
                ? undefined
                : text
        const patch: DiscoveredHex = {
          ...(tags.length && { tags }),
          ...(places.length && { places }),
          ...(typeof value.name === 'string' && value.name && { name: value.name }),
          ...(poi && { poi }),
        }
        // "Nothing of note" (no point of interest, tags or name) isn't worth a journal line.
        if (Object.keys(patch).length) {
          record(hex, patch)
          result = { ...result, text, discovered: patch }
        }
      } else pending.delete(hex)
      if (reveal === 'neighbors')
        for (const next of base.neighbors(hex)) if (terrain(roll, next, hex)) pending.add(next)
      state.discovery = { pending: [...pending] }
      const piece = laid.find((p) => !told.has(p))
      if (!piece) return result
      told.add(piece)
      return { ...result, piece }
    },
  }
}

export type Discovery = ReturnType<typeof createDiscovery>
