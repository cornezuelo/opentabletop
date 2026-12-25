/**
 * Items: the things a character has, each with how many (`count`), where it is (a place
 * the sheet declares, one of its own, or inside another item) and the fields the sheet
 * declares for items in its system (slots, weight, uses…). Items come from a system's
 * catalogues (`kind: items`) or are written by hand; an item taken from a catalogue keeps
 * a copy of what it had there, so a character reads the same whatever packs are loaded.
 *
 * Nothing here names a game: what fields an item has, where it may go, what fills a
 * place's room and what happens when a field runs out are all the sheet's.
 */
import { changeValue, evaluate, lookupIn, type Bounds } from '@open-tabletop/variables'
import { matches, validateCondition, type Condition } from '@open-tabletop/conditions'
import { z } from 'zod'

const text = z.union([z.string(), z.record(z.string(), z.string())])
const condition = z.custom<Condition>(
  (v) => typeof v === 'object' && v !== null && !Array.isArray(v),
  { message: 'a condition' },
)

/** What an item may hold, when it's a container (a backpack, saddlebags, a quiver). */
const holds = z
  .object({
    /** How much fits inside, measured as the sheet's places are (`items.size`). */
    room: z.number().optional(),
    /** What it is as a place: an item `fits` it by these (`place.tags: pack`). */
    tags: z.array(z.string().min(1)).optional(),
    /** Whether it takes more than its room (`allow`) or not (`refuse`); absent: the sheet's. */
    over: z.enum(['allow', 'refuse']).optional(),
  })
  .strict()

/** The keys an item has besides its fields; a sheet can't name a field like them. */
export const ITEM_KEYS = [
  'name',
  'description',
  'tags',
  'fits',
  'holds',
  'count',
  'place',
  'id',
  'key',
  'from',
  'start',
  'fields',
  'needs',
  'unknown',
  'known',
  'use',
  'newest',
  'to',
] as const

/** A catalogue's item: its texts, tags, where it fits, what it holds, and its fields' numbers. */
const catalogueItem = z
  .object({
    name: text.optional(),
    description: text.optional(),
    tags: z.array(z.string().min(1)).optional(),
    /** The places it may go: a condition on the place (`place.tags: head`); absent: any. */
    fits: condition.optional(),
    holds: holds.optional(),
    /**
     * What a character needs to have it (an ability's tier before it, a level): a condition
     * read with the character as `self` and the entry as `item`. Offered only when it holds
     * (a parameter listing the catalogue); given anyway, it's said (`ITEM_NEEDS_UNMET`).
     */
    needs: condition.optional(),
    /**
     * What it's held as while nobody knows what it is (`acting.items.<id>.unknown: 1`): the
     * name and description shown instead of its own, until it's identified.
     */
    unknown: z.object({ name: text, description: text.optional() }).strict().optional(),
    /**
     * The system's action its **Use** takes (`actions.drink`), whoever holds it acting and
     * the item read as `params.item` (its key); used unknown, it's identified first.
     */
    use: z.string().min(1).optional(),
  })
  .catchall(z.number())

export const catalogueSchema = z
  .object({
    kind: z.literal('items'),
    id: z.string().min(1),
    name: text.optional(),
    description: text.optional(),
    items: z.record(z.string().min(1), catalogueItem).default({}),
  })
  .strict()

export type Catalogue = z.infer<typeof catalogueSchema>
export type CatalogueItem = z.infer<typeof catalogueItem>

/** Reads a `kind: items` definition: the catalogue, or the problems found (`path: message`). */
export function parseCatalogue(raw: unknown): { catalogue?: Catalogue; errors: string[] } {
  const parsed = catalogueSchema.safeParse(raw)
  if (!parsed.success)
    return {
      errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'items'}: ${i.message}`),
    }
  const errors: string[] = []
  for (const [id, item] of Object.entries(parsed.data.items)) {
    if (id === 'tags')
      errors.push(`items.tags: "tags" can't be an item's id (it reads every item's tags)`)
    if (id.includes('.')) errors.push(`items.${id}: an id without dots`)
    if (item.fits !== undefined) errors.push(...validateCondition(item.fits, `items.${id}.fits`))
    if (item.needs !== undefined) errors.push(...validateCondition(item.needs, `items.${id}.needs`))
    if (item.use !== undefined && !/^actions\.[^.]+$/.test(item.use))
      errors.push(`items.${id}.use: one of the system's actions (actions.<id>)`)
  }
  return errors.length ? { errors } : { catalogue: parsed.data, errors }
}

/** Whether two items' tags are the same, whatever their order. */
function sameTags(a: string[] | undefined, b: string[] | undefined): boolean {
  const x = new Set(a ?? [])
  const y = new Set(b ?? [])
  return x.size === y.size && [...x].every((t) => y.has(t))
}

/**
 * Tags changed as an effect writes them, words apart (spaces or commas): `+blessed` or a bare
 * word adds it, `-cursed` takes it away, a leading `=` sets them all (`=` alone: none).
 */
export function retagged(tags: readonly string[], written: string): string[] {
  const text = written.trim()
  const words = (s: string) => s.split(/[\s,]+/).filter(Boolean)
  if (text.startsWith('=')) return [...new Set(words(text.slice(1)))]
  const out = [...tags]
  for (const word of words(text)) {
    const tag = word.replace(/^[+-]/, '')
    if (!tag) continue
    if (word.startsWith('-')) {
      const at = out.indexOf(tag)
      if (at >= 0) out.splice(at, 1)
    } else if (!out.includes(tag)) out.push(tag)
  }
  return out
}

/** One item a character has. */
export interface ItemState {
  /** Unique on the character: the item's id, or `<id>-2`, `<id>-3`… for more of them apart. */
  key: string
  /** Its id: the catalogue's (`torch`), or its own when written by hand. */
  id: string
  /** The catalogue it comes from (`pack/id`); absent: written by hand. */
  from?: string
  /** Its name, when written by hand or renamed (a catalogue's comes from the catalogue). */
  name?: string
  count: number
  /** A place of the sheet, one of the character's own, or another item's `key` (inside it). */
  place?: string
  tags?: string[]
  /** Its fields' numbers (those of the sheet's fields). */
  fields: Record<string, number>
  /** What its fields that run out (`spent`) start again at, for the next one. */
  start?: Record<string, number>
  fits?: Condition
  holds?: z.infer<typeof holds>
  /** Held unknown: shown by its entry's `unknown` name until it's identified. */
  unknown?: boolean
  /**
   * Its own picture, by the id of a picture in the user's image library: shown on its row
   * instead of the one chosen for its catalogue's entry (docs/character-pictures.md).
   */
  picture?: string
  /**
   * It came with no room left for it and the sheet asks (`full: ask`): it waits, in no
   * place, for the player to find it room or drop something. Cleared once it has a place.
   */
  loose?: boolean
  /**
   * Whom it is about, by a character's id (an objective against a foe, a bond with someone):
   * set by an effect (`items.objective.newest.about: '{{params.foe}}'`), read as `item.about`;
   * a fight's stage draws a card that's one of its tracks on that one's card (`tracks`).
   */
  about?: string
}

/** A place a character has of its own, besides the sheet's (an odd creature's third arm). */
export interface OwnPlace {
  name?: string
  tags?: string[]
  room?: number
  over?: Over
}

/**
 * Whether a place takes more than its room: `allow` (the room is only shown, the default)
 * or `refuse` (nothing goes in that hasn't room left).
 */
export type Over = 'allow' | 'refuse'

/**
 * What becomes of an item given with no room left for it: `leave` (it's left behind, the
 * default) or `ask` (it waits in no place for the player to make room; see `loose`).
 */
export type Full = 'leave' | 'ask'

/** A field items have in a system, as the sheet declares it. */
export interface ItemField {
  name?: unknown
  description?: unknown
  default?: number
  min?: number | string
  max?: number | string
  /** The only numbers it may be, its bounds (an armour's Integrity die, `[4, 6, 8]`). */
  steps?: number[]
  /** Reaching its min uses one up: the count goes down and the next starts again. */
  spent?: boolean
}

/** A place of the sheet. */
export interface SheetPlace {
  name?: unknown
  description?: unknown
  tags?: string[]
  room?: number | string
  over?: Over
  /** What it takes, a condition on the item (`item.tags: ability`); absent: anything that fits. */
  takes?: unknown
  /** `false`: what's in it isn't carried (abilities, a stash): it counts in no total room. */
  carried?: boolean
  /** How it's shown: `list` (the default) or `cards`. */
  display?: 'list' | 'cards'
  /** The field that measures what's in it, when it isn't the sheet's `size`. */
  size?: string
}

/** What the sheet says of items: their fields, places and what fills a place's room. */
export interface SheetItems {
  fields?: Record<string, ItemField>
  places?: Record<string, SheetPlace>
  /** The field that says how much room an item takes (× its count); absent: one each. */
  size?: string
  /** The field that says how many of one item share one unit of its size (light things, coins). */
  bundle?: string
  /** How what the party spends or gains is shared out among its members (`even`, `order`). */
  share?: 'even' | 'order'
  /** What a new character of this sheet carries, from the system's catalogues. */
  start?: Record<string, number>
  /** What a new character chooses among a catalogue's entries as it's made, by choice. */
  choose?: Record<
    string,
    { from: string; where?: unknown; count?: number; default?: string | string[] }
  >
  /** Whether places (and the total room) take more than fits (`allow`, the default) or not (`refuse`). */
  over?: Over
  /** How much a character carries in all, measured by `size` over every item (absent: no total). */
  room?: number | string
  /** What becomes of an item given with no room left for it (`leave`, the default, or `ask`). */
  full?: Full
}

/**
 * A text of the character's own values as it reads now (a bound, a room), if a number; of an
 * item's field, the item's own fields too (`'{{item.segments}}'`).
 */
function readOwn(
  written: number | string | undefined,
  values: Record<string, number>,
  item?: Pick<ItemState, 'fields'>,
) {
  if (typeof written === 'number') return written
  if (written === undefined) return undefined
  const n = evaluate(written, lookupIn({ self: { values }, ...(item && { item: item.fields }) }))
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined
}

/**
 * The bounds of an item's field now: read on the character (`'{{self.values.might}}'`) and,
 * given the item, on its own fields (`max: '{{item.segments}}'`: each clock its own size).
 */
export function fieldBounds(
  items: SheetItems | undefined,
  field: string,
  values: Record<string, number>,
  item?: Pick<ItemState, 'fields'>,
): Bounds {
  const def = items?.fields?.[field]
  if (def?.steps) {
    const steps = [...def.steps].sort((a, b) => a - b)
    return { min: steps[0], max: steps.at(-1)!, steps }
  }
  const min = readOwn(def?.min, values, item)
  const max = readOwn(def?.max, values, item)
  return { ...(min !== undefined && { min }), ...(max !== undefined && { max }) }
}

/** A place an item may be in: the sheet's, the character's own, or a container's. */
export interface Place {
  id: string
  name?: unknown
  tags: string[]
  room?: number
  /** It takes nothing that hasn't room left in it (`over: refuse`). */
  refuses?: boolean
  /** What it takes, a condition on the item (the sheet's place's `takes`). */
  takes?: Condition
  /** What's in it isn't carried (`carried: false`): it counts in no total room. */
  apart?: boolean
  /** Shown as cards (`display: cards`: abilities), not as a list with counts. */
  cards?: boolean
  /** The container's key, when the place is an item. */
  item?: string
}

/** Every place a character's items may be in, the sheet's first, then its own, then containers. */
export function placesOf(
  items: SheetItems | undefined,
  state: { values: Record<string, number>; items?: ItemState[]; places?: Record<string, OwnPlace> },
): Place[] {
  const out: Place[] = []
  const refuses = (over: Over | undefined, room: number | undefined) =>
    room !== undefined && (over ?? items?.over) === 'refuse' && { refuses: true }
  for (const [id, p] of Object.entries(items?.places ?? {})) {
    const room = readOwn(p.room, state.values)
    out.push({
      id,
      name: p.name,
      tags: p.tags ?? [],
      ...(room !== undefined && { room }),
      ...refuses(p.over, room),
      ...(p.takes !== undefined && { takes: p.takes as Condition }),
      ...(p.carried === false && { apart: true }),
      ...(p.display === 'cards' && { cards: true }),
    })
  }
  for (const [id, p] of Object.entries(state.places ?? {}))
    if (!out.some((o) => o.id === id))
      out.push({
        id,
        name: p.name,
        tags: p.tags ?? [],
        ...(p.room !== undefined && { room: p.room }),
        ...refuses(p.over, p.room),
      })
  for (const item of state.items ?? [])
    if (item.holds)
      out.push({
        id: item.key,
        name: item.name,
        tags: item.holds.tags ?? [],
        ...(item.holds.room !== undefined && { room: item.holds.room }),
        ...refuses(item.holds.over, item.holds.room),
        item: item.key,
      })
  return out
}

/**
 * An item's fields as they read: its own, and the default of each one the sheet declares that
 * it doesn't carry (kept before the field was declared, or given without it).
 */
export function fieldsOf(
  items: SheetItems | undefined,
  item: Pick<ItemState, 'fields'>,
): Record<string, number> {
  let out: Record<string, number> | undefined
  for (const [field, value] of fieldDefaults(items))
    if (item.fields[field] === undefined) (out ??= { ...item.fields })[field] = value
  return out ?? item.fields
}

/** The sheet's fields that have a default, with it: read once for each sheet's items. */
const defaultsCache = new WeakMap<SheetItems, [string, number][]>()
function fieldDefaults(items: SheetItems | undefined): [string, number][] {
  if (!items?.fields) return []
  let known = defaultsCache.get(items)
  if (!known) {
    known = Object.entries(items.fields).flatMap(([field, f]) =>
      typeof f.default === 'number' ? [[field, f.default] as [string, number]] : [],
    )
    defaultsCache.set(items, known)
  }
  return known
}

/**
 * How much room an item takes where it is (or in `place`): its size field (the place's own,
 * else the sheet's `size`) × its count, or its count; with a `bundle` field, as many as it
 * says share one unit, rounded up (12 rations ten to a slot take 2).
 */
export function sizeOf(items: SheetItems | undefined, item: ItemState, place?: string): number {
  const at = place ?? item.place
  const size = (at !== undefined ? items?.places?.[at]?.size : undefined) ?? items?.size
  const read = (field: string) => fieldsOf(items, item)[field]
  const per = items?.bundle !== undefined ? (read(items.bundle) ?? 1) : 1
  const units = per > 1 ? Math.ceil(item.count / per) : item.count
  return size === undefined ? units : (read(size) ?? 0) * units
}

/** How much more room `more` of an item take on top of those there (bundled ones may take none). */
function sizeMore(items: SheetItems | undefined, item: ItemState, more: number): number {
  return sizeOf(items, { ...item, count: item.count + more }) - sizeOf(items, item)
}

/**
 * A character's total room (`items.room`): how much it is, how much is carried (every item,
 * inside containers and in no place too, measured as places are) and whether it refuses
 * what goes over it (the sheet's `over`).
 */
export function carriedOf(
  items: SheetItems | undefined,
  state: { values: Record<string, number>; items?: ItemState[] },
): { room?: number; used: number; refuses: boolean } {
  const room = readOwn(items?.room, state.values)
  // What's in a place that isn't carried (`carried: false`: abilities, a stash) counts not.
  const apart = new Set(
    Object.entries(items?.places ?? {}).flatMap(([id, p]) => (p.carried === false ? [id] : [])),
  )
  const used = (state.items ?? [])
    .filter((i) => i.place === undefined || !apart.has(i.place))
    .reduce((n, i) => n + sizeOf(items, i), 0)
  return {
    ...(room !== undefined && { room }),
    used,
    refuses: room !== undefined && items?.over === 'refuse',
  }
}

/** Whether the character's total room takes `size` more (always, unless it refuses). */
function totalTakes(
  items: SheetItems | undefined,
  state: { values: Record<string, number>; items?: ItemState[] },
  size: number,
): boolean {
  const total = carriedOf(items, state)
  return !total.refuses || total.used + size <= total.room!
}

/** How much of each place is taken by the items right in it (a container counts once, not its contents). */
export function roomUsed(
  items: SheetItems | undefined,
  state: { items?: ItemState[] },
): Record<string, number> {
  const out: Record<string, number> = {}
  for (const item of state.items ?? [])
    if (item.place !== undefined) out[item.place] = (out[item.place] ?? 0) + sizeOf(items, item)
  return out
}

/**
 * Whether a place has room for `size` more (besides what's in it now, but for the item
 * `moving`, already counted there): always, unless it refuses what goes over its room.
 */
export function hasRoom(
  items: SheetItems | undefined,
  state: { items?: ItemState[] },
  place: Place,
  size: number,
  moving?: string,
): boolean {
  if (!place.refuses || place.room === undefined) return true
  const used = (state.items ?? [])
    .filter((i) => i.place === place.id && i.key !== moving)
    .reduce((n, i) => n + sizeOf(items, i), 0)
  return used + size <= place.room
}

/** Whether an item fits a place (its `fits`, read with the place as `place.*`), and isn't itself or inside itself. */
export function fitsIn(
  item: Pick<ItemState, 'key' | 'fits'> & Partial<Pick<ItemState, 'id' | 'tags' | 'fields'>>,
  place: Place,
  all: ItemState[] = [],
): boolean {
  if (place.item !== undefined) {
    // Never inside itself, or inside something it holds.
    let at: string | undefined = place.item
    for (let depth = 0; at !== undefined && depth <= all.length; depth++) {
      if (at === item.key) return false
      at = all.find((i) => i.key === at)?.place
    }
  }
  // What the place takes, read of the item (its id, tags and fields).
  if (
    place.takes !== undefined &&
    !matches(place.takes, {
      item: { id: item.id, tags: item.tags ?? [], fields: item.fields ?? {} },
    })
  )
    return false
  return matches(item.fits, { place: { id: place.id, tags: place.tags } })
}

/** A new key for an item with this id: the id, or the id with the first number free. */
export function newKey(id: string, all: ItemState[]): string {
  if (!all.some((i) => i.key === id)) return id
  for (let n = 2; ; n++) if (!all.some((i) => i.key === `${id}-${n}`)) return `${id}-${n}`
}

/**
 * An item of a catalogue as a character has it: a copy of its tags, where it fits, what it
 * holds and the fields the sheet declares (each field's default where the catalogue says
 * nothing), `count` of it.
 */
export function itemFromCatalogue(
  items: SheetItems | undefined,
  catalogue: string,
  id: string,
  def: CatalogueItem,
  count = 1,
): Omit<ItemState, 'key'> {
  const fields: Record<string, number> = {}
  for (const [field, f] of Object.entries(items?.fields ?? {})) {
    const n = def[field]
    if (typeof n === 'number') fields[field] = n
    else if (f.default !== undefined) fields[field] = f.default
  }
  return {
    id,
    from: catalogue,
    count,
    ...(def.tags?.length && { tags: [...def.tags] }),
    fields,
    ...(def.fits && { fits: def.fits }),
    ...(def.holds && { holds: { ...def.holds } }),
  }
}

/** The fields of an item written by hand, each the sheet's default where it says nothing. */
export function withDefaults(
  items: SheetItems | undefined,
  fields: Record<string, number> = {},
): Record<string, number> {
  const out = { ...fields }
  for (const [field, f] of Object.entries(items?.fields ?? {}))
    if (out[field] === undefined && f.default !== undefined) out[field] = f.default
  return out
}

/** What fields that run out start again at: an item's own numbers for them now. */
export function startOf(
  items: SheetItems | undefined,
  fields: Record<string, number>,
): Record<string, number> | undefined {
  const spent = Object.entries(items?.fields ?? {}).filter(
    ([field, f]) => f.spent && fields[field] !== undefined,
  )
  return spent.length
    ? Object.fromEntries(spent.map(([field]) => [field, fields[field]]))
    : undefined
}

/**
 * The first place an item goes to when nothing says where: the first of the sheet's (then
 * the character's own) it fits with room left for it, else the first container it carries
 * with room left, else the first place it fits that takes more than its room; none when
 * the sheet has no places, it fits none, or every place it fits is full and refuses it.
 */
export function defaultPlace(
  items: SheetItems | undefined,
  state: { values: Record<string, number>; items?: ItemState[]; places?: Record<string, OwnPlace> },
  item: Omit<ItemState, 'key'> & { key?: string },
): string | undefined {
  return placeFor(items, state, item).place
}

/** Where an item goes when nothing says where, and whether it found no room (`full`). */
function placeFor(
  items: SheetItems | undefined,
  state: { values: Record<string, number>; items?: ItemState[]; places?: Record<string, OwnPlace> },
  item: Omit<ItemState, 'key'> & { key?: string },
): { place?: string; full?: boolean } {
  const all = state.items ?? []
  const used = roomUsed(items, state)
  // Measured as the sheet measures (a place's own `size` is checked as it's chosen).
  const size = sizeOf(items, { ...item, key: item.key ?? '' }, '')
  // More than the character may carry in all: only a place that isn't carried takes it.
  const carryable = totalTakes(items, state, size)
  const fitting = placesOf(items, state).filter(
    (p) => fitsIn({ ...item, key: item.key ?? '' }, p, all) && (carryable || p.apart),
  )
  if (!fitting.length && !carryable) return { full: true }
  const roomy = (p: Place) =>
    p.room === undefined ||
    (used[p.id] ?? 0) + sizeOf(items, { ...item, key: item.key ?? '' }, p.id) <= p.room
  const own = fitting.filter((p) => p.item === undefined)
  const inside = fitting.filter((p) => p.item !== undefined)
  const place = (
    own.find(roomy) ??
    inside.find((p) => p.room !== undefined && roomy(p)) ??
    own.find((p) => !p.refuses)
  )?.id
  return { ...(place !== undefined && { place }), ...(fitting.length && !place && { full: true }) }
}

/**
 * How many of an item (up to its `count`) a character has room for, where nothing says
 * where it goes: all of them unless every place it fits, or its total room, refuses more.
 */
export function roomFor(
  items: SheetItems | undefined,
  state: { values: Record<string, number>; items?: ItemState[]; places?: Record<string, OwnPlace> },
  item: Omit<ItemState, 'key'> & { key?: string },
): number {
  const fits = (n: number) => !placeFor(items, state, { ...item, count: n }).full
  if (fits(item.count)) return item.count
  // The most that fit: room only shrinks as there are more of them.
  let lo = 0
  let hi = item.count
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (fits(mid)) lo = mid
    else hi = mid
  }
  return lo
}

/**
 * Clears what waits for room (`loose`, in place) once it needn't: an item with a place, and
 * one no place fits, once the total room takes everything carried.
 */
export function settleLoose(
  items: SheetItems | undefined,
  state: { values: Record<string, number>; items?: ItemState[]; places?: Record<string, OwnPlace> },
): void {
  const all = state.items ?? []
  if (!all.some((i) => i.loose)) return
  const total = carriedOf(items, state)
  const within = !total.refuses || total.used <= total.room!
  const places = placesOf(items, state)
  for (const item of all)
    if (
      item.loose &&
      (item.place !== undefined || (within && !places.some((p) => fitsIn(item, p, all))))
    )
      delete item.loose
}

/** Whether a character has items waiting for room (`loose`): a trip waits for the player. */
export const waitsForRoom = (state: { items?: ItemState[] }): boolean =>
  (state.items ?? []).some((i) => i.loose)

/** The keys of the items inside an item, at any depth (its contents, theirs…). */
export function contentsOf(key: string, all: ItemState[]): string[] {
  const out: string[] = []
  const visit = (k: string) => {
    for (const i of all)
      if (i.place === k && !out.includes(i.key)) {
        out.push(i.key)
        visit(i.key)
      }
  }
  visit(key)
  return out
}

/**
 * What a condition reads of one item (for a value made of items, `where:`): `item.*` (its
 * id, key, count, tags, place, fields, `inside` when in a container, `within` the place
 * it's in at the top, `about` whom it's about) and `place.*` (the place it's right in: its id and tags).
 */
export function itemFacts(item: ItemState, all: ItemState[], places: Place[]) {
  let within = item.place
  for (let depth = 0; depth <= all.length; depth++) {
    const holder = all.find((i) => i.key === within)
    if (!holder) break
    within = holder.place
  }
  const place = places.find((p) => p.id === item.place)
  return {
    item: {
      ...item.fields,
      id: item.id,
      key: item.key,
      count: item.count,
      tags: item.tags ?? [],
      ...(item.place !== undefined && { place: item.place }),
      ...(item.about !== undefined && { about: item.about }),
      ...(within !== undefined && { within }),
      inside: all.some((i) => i.key === item.place),
    },
    ...(place && { place: { id: place.id, tags: place.tags } }),
  }
}

/**
 * A value made of the items (`from: { sum: items.slots }`): the `sum` of a field (× each
 * one's count), the `max` or `min` of it, or how many there are (`count: items`, or the
 * field `items.count`), among the items its `where` lets in.
 */
export interface ItemsFrom {
  sum?: string
  max?: string
  min?: string
  count?: 'items'
  where?: Condition
}

/** Problems of a value made of items (empty: fine). */
export function itemsFromErrors(from: ItemsFrom, items: SheetItems | undefined, at: string) {
  const errors: string[] = []
  const ways = (['sum', 'max', 'min', 'count'] as const).filter((k) => from[k] !== undefined)
  if (ways.length !== 1)
    errors.push(`${at}: one of sum, max or min (items.<field>), or count: items`)
  for (const k of ['sum', 'max', 'min'] as const) {
    const written = from[k]
    if (written === undefined) continue
    const field = written.match(/^items\.(.+)$/)?.[1]
    if (field === undefined) errors.push(`${at}.${k}: items.<field> ('items.slots')`)
    else if (field !== 'count' && !items?.fields?.[field])
      errors.push(`${at}.${k}: no item field "${field}" on this sheet (items.fields)`)
  }
  if (from.count !== undefined && from.count !== 'items') errors.push(`${at}.count: items`)
  if (from.where !== undefined) errors.push(...validateCondition(from.where, `${at}.where`))
  return errors
}

/** One item's share of a value made of items: which, how many, and what it gives. */
export interface ItemPart {
  key: string
  id: string
  count: number
  amount: number
}

/**
 * What each item gives a value made of items: for a `sum`, every item counted that has
 * any of its field (its field × its count); for `count`, every item counted (its count); for `max` / `min`, the one taken.
 */
export function itemsParts(
  from: ItemsFrom,
  all: ItemState[],
  places: Place[],
  self: Record<string, unknown>,
): ItemPart[] {
  const field = (from.sum ?? from.max ?? from.min ?? '').replace(/^items\./, '')
  const of = (i: ItemState) => (field === 'count' ? i.count : (i.fields[field] ?? 0))
  const counted = all.filter(
    (i) =>
      // One with nothing to add to a sum needn't be asked whether it counts.
      (from.sum === undefined || of(i) !== 0) &&
      (from.where === undefined || matches(from.where, { ...itemFacts(i, all, places), self })),
  )
  const part = (i: ItemState, amount: number) => ({ key: i.key, id: i.id, count: i.count, amount })
  if (from.count !== undefined) return counted.map((i) => part(i, i.count))
  if (from.sum !== undefined)
    return counted.map((i) => part(i, field === 'count' ? i.count : of(i) * i.count))
  if (!counted.length) return []
  const taken = counted.reduce((a, b) =>
    from.max !== undefined ? (of(b) > of(a) ? b : a) : of(b) < of(a) ? b : a,
  )
  return [part(taken, of(taken))]
}

/** The number a value made of items is now. */
export function itemsValue(
  from: ItemsFrom,
  all: ItemState[],
  places: Place[],
  self: Record<string, unknown>,
): number {
  return itemsParts(from, all, places, self).reduce((n, p) => n + p.amount, 0)
}

/**
 * Whether what a catalogue's entry needs (`needs:`) holds for a character: read with the
 * character as `self` (its values, tags, conditions, items and places) and the entry as
 * `item` (its id, tags and numbers). Always, for an entry that needs nothing.
 */
export function needsHold(
  items: SheetItems | undefined,
  state: {
    values: Record<string, number>
    tags?: string[]
    conditions?: Record<string, unknown>
    items?: ItemState[]
    places?: Record<string, OwnPlace>
  },
  id: string,
  entry: CatalogueItem,
): boolean {
  if (entry.needs === undefined) return true
  const self = {
    ...state.values,
    values: state.values,
    tags: state.tags ?? [],
    conditions: Object.keys(state.conditions ?? {}),
    ...itemsFacts(items, state),
  }
  return matches(entry.needs as Condition, { self, item: entryFacts(id, entry) })
}

/** A catalogue's entry as conditions read it (`item.*`): its id, tags and numbers. */
export function entryFacts(id: string, entry: CatalogueItem): Record<string, unknown> {
  const fields = Object.fromEntries(
    Object.entries(entry).filter(([, v]) => typeof v === 'number'),
  ) as Record<string, number>
  return { id, tags: entry.tags ?? [], fields, ...fields }
}

/**
 * What conditions and tables read of a character's items: `items.<id>` (`count` of all of
 * them, and the first one's tags, place, fields and whom it's about: `items.torch.uses`), `items.tags`
 * (every tag of every item), `places.<id>` (its `room`, how much is `used`, its `tags`
 * and the `items` right in it, by id, and their `keys`), and `carried` (the total `room`, how
 * much is `used`, and the `keys` of every item held, wherever it is). An item whose key isn't its id is also there by its key (`items.mail-2`).
 */
export function itemsFacts(
  items: SheetItems | undefined,
  state: { values: Record<string, number>; items?: ItemState[]; places?: Record<string, OwnPlace> },
): {
  items: Record<string, unknown>
  places: Record<string, unknown>
  carried: { room?: number; used: number; keys: string[] }
} {
  const all = state.items ?? []
  const byId: Record<string, unknown> = {}
  const tags = new Set<string>()
  // How many are held unknown, and known (`items.flask.unknown`).
  const knowing = (item: ItemState) => ({
    unknown: item.unknown ? item.count : 0,
    known: item.unknown ? 0 : item.count,
  })
  for (const item of all) {
    item.tags?.forEach((t) => tags.add(t))
    const seen = byId[item.id] as { count: number; unknown: number; known: number } | undefined
    if (seen) {
      seen.count += item.count
      seen.unknown += knowing(item).unknown
      seen.known += knowing(item).known
    } else
      byId[item.id] = {
        ...fieldsOf(items, item),
        id: item.id,
        count: item.count,
        ...knowing(item),
        tags: item.tags ?? [],
        ...(item.place !== undefined && { place: item.place }),
        ...(item.about !== undefined && { about: item.about }),
      }
  }
  // Each one by its key too, where that isn't its id (`items.mail-2.integrity`), with the id
  // it's an item of (`items[params.item].id: heal`).
  for (const item of all)
    if (item.key !== item.id && !(item.key in byId))
      byId[item.key] = {
        ...fieldsOf(items, item),
        id: item.id,
        count: item.count,
        ...knowing(item),
        tags: item.tags ?? [],
        ...(item.place !== undefined && { place: item.place }),
        ...(item.about !== undefined && { about: item.about }),
      }
  const used = roomUsed(items, state)
  const places = Object.fromEntries(
    placesOf(items, state).map((p) => [
      p.id,
      {
        ...(p.room !== undefined && { room: p.room }),
        used: used[p.id] ?? 0,
        tags: p.tags,
        items: [...new Set(all.filter((i) => i.place === p.id).map((i) => i.id))],
        // Each one right in it by its key, to name one of them (`each: params.piece`).
        keys: all.filter((i) => i.place === p.id).map((i) => i.key),
        // Laid out slot by slot, in order: each key as many times as the room it takes
        // (`slots[1d4]`, what's in the slot a die picks; past the last, nothing).
        slots: all
          .filter((i) => i.place === p.id)
          .flatMap((i) => Array.from({ length: sizeOf(items, i) }, () => i.key)),
      },
    ]),
  )
  const total = carriedOf(items, state)
  // And every one it holds by its key, wherever it is (`from: acting.carried.keys`).
  const carried = {
    ...(total.room !== undefined && { room: total.room }),
    used: total.used,
    keys: all.map((i) => i.key),
  }
  return { items: { ...byId, tags: [...tags] }, places, carried }
}

/** What happened to a character's items. */
export type ItemEvent =
  /** `unknown`: it's held unknown, so it's told by its entry's `unknown` name. */
  | {
      type: 'ITEM_ADDED'
      character: string
      item: string
      key: string
      count: number
      unknown?: true
    }
  | {
      type: 'ITEM_REMOVED'
      character: string
      item: string
      key: string
      count: number
      unknown?: true
    }
  | {
      type: 'ITEM_CHANGED'
      character: string
      item: string
      key: string
      /** `count`, or one of its fields. */
      field: string
      from: number
      to: number
      unknown?: true
    }
  /** `count` of it held unknown are known now, as the item they are (under `key`). */
  | { type: 'ITEM_IDENTIFIED'; character: string; item: string; key: string; count: number }
  | { type: 'ITEM_MOVED'; character: string; item: string; key: string; from?: string; to?: string }
  /** Given though what its entry needs doesn't hold for the character (`needs:`). */
  | { type: 'ITEM_NEEDS_UNMET'; character: string; item: string }
  /** Its own tags changed by an effect (`items.ring.newest.tags: '+blessed'`). */
  | {
      type: 'ITEM_TAGGED'
      character: string
      item: string
      key: string
      added: string[]
      removed: string[]
    }
  /** One of an item was used up: a field that runs out reached its min. */
  | { type: 'ITEM_SPENT'; character: string; item: string; key: string; field: string }
  /** It can't go there: its `fits` says no, or it would be inside itself. */
  | { type: 'ITEM_DOESNT_FIT'; character: string; item: string; key: string; place: string }
  /** No room for it in a place that refuses what goes over (`over: refuse`): the move doesn't happen. */
  | { type: 'ITEM_NO_ROOM'; character: string; item: string; key: string; place: string }
  /** Given with no room left for `count` of it (`full: leave`): those are left behind. */
  | { type: 'ITEM_LEFT'; character: string; item: string; count: number }
  /** Given with no room left for `count` of it (`full: ask`): they wait in no place (`loose`). */
  | { type: 'ITEM_LOOSE'; character: string; item: string; key: string; count: number }
  /** An effect gave an item no catalogue of the system has (and the character has none of). */
  | { type: 'UNKNOWN_ITEM'; character: string; item: string }

/** Finds an item of a system's catalogues by id: the catalogue's full id and the item. */
export type ItemLookup = (id: string) => { catalogue: string; item: CatalogueItem } | undefined

/** The items of these catalogues by id, the first catalogue's first where two share one. */
export function lookupItems(catalogues: { id: string; def: Catalogue }[]): ItemLookup {
  return (id) => {
    for (const c of catalogues) {
      const item = c.def.items[id]
      if (item) return { catalogue: c.id, item }
    }
    return undefined
  }
}

type Mutable = {
  id: string
  values: Record<string, number>
  items?: ItemState[]
  places?: Record<string, OwnPlace>
}

/** A copy of an item to add as another one like it: everything but its key and place. */
function likeOf(item: ItemState): Omit<ItemState, 'key'> {
  const like: Partial<ItemState> = { ...item, fields: { ...item.fields } }
  delete like.key
  delete like.place
  delete like.loose
  return like as Omit<ItemState, 'key'>
}

/**
 * One item handed from one character to another (both in place): by its id (a known one
 * first) or its key, one of a pile, with its fields, its being unknown and whatever is
 * inside it; put where it fits on the other, as anything given (with no room, as the other's
 * sheet's `full` says). Whether the first held it.
 */
export function handOver(
  from: { items: SheetItems | undefined; state: Mutable },
  ref: string,
  to: { items: SheetItems | undefined; state: Mutable },
  events: { push(e: ItemEvent): unknown },
): boolean {
  const all = from.state.items ?? []
  const byId = all.filter((i) => i.id === ref)
  const piece = byId.find((i) => !i.unknown) ?? byId[0] ?? all.find((i) => i.key === ref)
  if (!piece) return false
  const inside = contentsOf(piece.key, all).map((k) => all.find((i) => i.key === k)!)
  const like = likeOf(piece)
  if (piece.count > 1) changeItem(from.items, from.state, piece.key, 'count', -1, events)
  else removeItem(from.state, piece.key, events)
  const made = addItem(to.items, to.state, { ...like, count: 1 }, events)
  // What was inside goes inside it again, under its new key.
  const keys = new Map<string, string>(made ? [[piece.key, made.key]] : [])
  for (const item of inside) {
    const into = keys.get(item.place!)
    const again =
      into !== undefined &&
      addItem(to.items, to.state, { ...likeOf(item), place: into }, events, true)
    if (again) keys.set(item.key, again.key)
  }
  return true
}

/** Takes an item out (in place), with everything inside it. */
export function removeItem(
  state: Mutable,
  key: string,
  events: { push(e: ItemEvent): unknown },
): void {
  const all = state.items ?? []
  const gone = [key, ...contentsOf(key, all)]
  for (const k of gone) {
    const item = all.find((i) => i.key === k)
    if (item)
      events.push({
        type: 'ITEM_REMOVED',
        character: state.id,
        item: item.id,
        key: item.key,
        count: item.count,
        ...(item.unknown && { unknown: true as const }),
      })
  }
  state.items = all.filter((i) => !gone.includes(i.key))
}

/** Adds an item (in place), to its place or the first it fits; stacked onto a like one there. */
export function addItem(
  items: SheetItems | undefined,
  state: Mutable,
  input: Omit<ItemState, 'key' | 'fields'> & { fields?: Record<string, number> },
  events: { push(e: ItemEvent): unknown },
  /** Where it says, even in no place (`place` absent), never the first it fits. */
  exactly = false,
): ItemState | undefined {
  const all = (state.items ??= [])
  const fields = withDefaults(items, input.fields)
  const draft = { ...input, fields }
  if (input.count <= 0) return undefined
  let place = input.place
  if (place === undefined && !exactly) {
    // As many as there's room for go in, place by place; the rest is left behind, or waits.
    if (roomFor(items, state, draft) < input.count) {
      let rest = input.count
      let made: ItemState | undefined
      for (let room = roomFor(items, state, draft); room > 0 && rest > 0;) {
        made = addItem(items, state, { ...input, count: room }, events) ?? made
        rest -= room
        room = roomFor(items, state, { ...draft, count: rest })
      }
      if (rest <= 0) return made
      if (items?.full !== 'ask') {
        events.push({ type: 'ITEM_LEFT', character: state.id, item: input.id, count: rest })
        return made
      }
      const loose = addItem(items, state, { ...input, count: rest, loose: true }, events, true)
      if (loose)
        events.push({
          type: 'ITEM_LOOSE',
          character: state.id,
          item: input.id,
          key: loose.key,
          count: rest,
        })
      return made ?? loose
    }
    place = placeFor(items, state, draft).place
  } else if (place !== undefined) {
    const where = placesOf(items, state).find((p) => p.id === place)
    if (where && !fitsIn({ ...input, key: '' }, where, all)) {
      events.push({ type: 'ITEM_DOESNT_FIT', character: state.id, item: input.id, key: '', place })
      return undefined
    }
    // No room where it was put: it goes wherever it has room, as if nothing said where.
    const size = sizeOf(items, { ...draft, key: '' }, place)
    if (
      where &&
      (!hasRoom(items, state, where, size) || (!where.apart && !totalTakes(items, state, size)))
    )
      return addItem(items, state, { ...input, place: undefined }, events)
  }
  // The same item in the same place, alike in everything: one more of it.
  const like = all.find(
    (i) =>
      i.id === input.id &&
      i.from === input.from &&
      i.place === place &&
      i.name === input.name &&
      sameTags(i.tags, input.tags) &&
      !i.loose === !input.loose &&
      !i.unknown === !input.unknown &&
      !i.holds &&
      !input.holds &&
      JSON.stringify(i.fields) === JSON.stringify(fields),
  )
  if (like) {
    const from = like.count
    like.count += input.count
    events.push({
      type: 'ITEM_CHANGED',
      character: state.id,
      item: like.id,
      key: like.key,
      field: 'count',
      from,
      to: like.count,
      ...(like.unknown && { unknown: true as const }),
    })
    return like
  }
  const start = input.start ?? startOf(items, fields)
  const made: ItemState = {
    key: newKey(input.id, all),
    id: input.id,
    ...(input.from !== undefined && { from: input.from }),
    ...(input.name !== undefined && { name: input.name }),
    count: input.count,
    ...(place !== undefined && { place }),
    ...(input.tags?.length && { tags: [...input.tags] }),
    fields,
    ...(start && { start }),
    ...(input.fits && { fits: input.fits }),
    ...(input.holds && { holds: { ...input.holds } }),
    ...(input.unknown && { unknown: true }),
    ...(input.loose && { loose: true }),
  }
  all.push(made)
  events.push({
    type: 'ITEM_ADDED',
    character: state.id,
    item: made.id,
    key: made.key,
    count: made.count,
    ...(made.unknown && { unknown: true as const }),
  })
  return made
}

/**
 * Moves an item (in place) to a place, or out of every place; refused where it doesn't fit
 * or hasn't room. With a `count` under how many there are, only that many go, as a stack
 * of their own there (or onto a like one).
 */
export function moveItem(
  items: SheetItems | undefined,
  state: Mutable,
  key: string,
  place: string | undefined,
  events: { push(e: ItemEvent): unknown },
  count?: number,
  /** Whatever it says it fits (an effect's word); a container never goes inside itself. */
  anywhere = false,
): void {
  const all = state.items ?? []
  const item = all.find((i) => i.key === key)
  if (!item || item.place === place) return
  const n = Math.max(1, Math.min(count ?? item.count, item.count))
  const some = n < item.count
  if (place !== undefined) {
    const where = placesOf(items, state).find((p) => p.id === place)
    if (!where || (!(anywhere && where.item === undefined) && !fitsIn(item, where, all))) {
      events.push({ type: 'ITEM_DOESNT_FIT', character: state.id, item: item.id, key, place })
      return
    }
    if (
      !hasRoom(
        items,
        state,
        where,
        sizeOf(items, { ...item, count: n }, place),
        some ? undefined : key,
      )
    ) {
      events.push({ type: 'ITEM_NO_ROOM', character: state.id, item: item.id, key, place })
      return
    }
  }
  if (some) {
    const from = item.count
    item.count -= n
    events.push({
      type: 'ITEM_CHANGED',
      character: state.id,
      item: item.id,
      key,
      field: 'count',
      from,
      to: item.count,
      ...(item.unknown && { unknown: true as const }),
    })
    addItem(items, state, { ...likeOf(item), count: n, place }, events, true)
    return
  }
  const from = item.place
  if (place === undefined) delete item.place
  else {
    item.place = place
    delete item.loose
  }
  events.push({
    type: 'ITEM_MOVED',
    character: state.id,
    item: item.id,
    key,
    ...(from !== undefined && { from }),
    ...(place !== undefined && { to: place }),
  })
}

/**
 * Changes an item's count or one of its fields (in place), in the effects' syntax already
 * read (a number adds, `'=N'` sets). A count at 0 takes it out; a field that runs out
 * (`spent`) reaching its min uses one up, and the next starts again.
 */
export function changeItem(
  items: SheetItems | undefined,
  state: Mutable,
  key: string,
  field: string,
  change: number | string,
  events: { push(e: ItemEvent): unknown },
): void {
  const item = state.items?.find((i) => i.key === key)
  if (!item) return
  const who = state.id
  // Whom it's about: a character's id, written (empty: nobody).
  if (field === 'about') {
    const to = String(change).replace(/^=/, '').trim()
    if (to) item.about = to
    else delete item.about
    return
  }
  // Its own tags, words: `+blessed` (or a bare word) adds, `-cursed` takes away, `=a b` sets.
  if (field === 'tags') {
    const before = item.tags ?? []
    const after = retagged(before, String(change))
    const added = after.filter((t) => !before.includes(t))
    const removed = before.filter((t) => !after.includes(t))
    if (!added.length && !removed.length) return
    if (after.length) item.tags = after
    else delete item.tags
    events.push({ type: 'ITEM_TAGGED', character: who, item: item.id, key, added, removed })
    return
  }
  if (field === 'count') {
    const { to } = changeValue(item.count, change, { min: 0 })
    if (to === item.count) return
    if (to <= 0) return removeItem(state, key, events)
    events.push({
      type: 'ITEM_CHANGED',
      character: who,
      item: item.id,
      key,
      field,
      from: item.count,
      to,
      ...(item.unknown && { unknown: true as const }),
    })
    item.count = to
    return
  }
  const bounds = fieldBounds(items, field, state.values, item)
  const from = item.fields[field] ?? 0
  const { to } = changeValue(from, change, bounds)
  if (to !== from) {
    item.fields[field] = to
    events.push({ type: 'ITEM_CHANGED', character: who, item: item.id, key, field, from, to })
  }
  const def = items?.fields?.[field]
  if (def?.spent && bounds.min !== undefined && to <= bounds.min && from > bounds.min) {
    events.push({ type: 'ITEM_SPENT', character: who, item: item.id, key, field })
    if (item.count <= 1) return removeItem(state, key, events)
    item.count -= 1
    item.fields[field] = item.start?.[field] ?? def.default ?? bounds.max ?? from
  }
}

/**
 * Makes `count` of an item held unknown (all of it, if none) known (in place): it's shown as
 * what it is, and joins a like one known in the same place. The key it's known under now.
 */
export function identifyItem(
  state: Mutable,
  key: string,
  events: { push(e: ItemEvent): unknown },
  count?: number,
): string | undefined {
  const all = state.items ?? []
  const item = all.find((i) => i.key === key)
  if (!item?.unknown) return item?.key
  const n = Math.max(1, Math.min(count ?? item.count, item.count))
  const like = all.find(
    (i) =>
      i !== item &&
      !i.unknown &&
      i.id === item.id &&
      i.from === item.from &&
      i.place === item.place &&
      i.name === item.name &&
      sameTags(i.tags, item.tags) &&
      !i.loose === !item.loose &&
      !i.holds &&
      !item.holds &&
      JSON.stringify(i.fields) === JSON.stringify(item.fields),
  )
  let known: ItemState
  if (like) {
    like.count += n
    known = like
    if (n === item.count) state.items = all.filter((i) => i !== item)
    else item.count -= n
  } else if (n === item.count) {
    delete item.unknown
    known = item
  } else {
    item.count -= n
    const copy: Partial<ItemState> = { ...item, fields: { ...item.fields } }
    delete copy.unknown
    known = { ...(copy as ItemState), key: newKey(item.id, all), count: n }
    all.push(known)
  }
  events.push({
    type: 'ITEM_IDENTIFIED',
    character: state.id,
    item: item.id,
    key: known.key,
    count: n,
  })
  return known.key
}

/**
 * An effect on items (in place): `items.<id>` changes how many there are (more of the first
 * known one, or from the catalogue when there's none; fewer from the last known ones first,
 * then the unknown), `items.<id>.unknown` how many are held unknown (given as their entry's
 * `unknown`), `items.<id>.known` how many are known (more: that many unknown identified,
 * never new ones), `items.<id>.<field>` the first one's field, `items.<id>.count` how many of
 * that first one (of one by its key, `items.mail-2.count`: that piece, not the last of its
 * kind), `items.<id>.place` where that first one is (one of its pile, moved to the place of
 * that id: the system's word, so it
 * needn't fit it, but there must be room), `items.<id>.newest.<field>` the newest one's (the last given: a piece found worn
 * down, given before it), split off its pile first when it lies with others alike.
 * `change` is already read.
 */
export function itemEffect(
  items: SheetItems | undefined,
  state: Mutable,
  path: string,
  change: number | string,
  lookup: ItemLookup | undefined,
  events: { push(e: ItemEvent): unknown },
): void {
  const [id, field] = path.split('.', 2)
  const all = (state.items ??= [])
  // By the item's id (all of them), or by one's key when no item has that id (`mail-2`).
  const byId = all.filter((i) => i.id === id)
  const mine = byId.length ? byId : all.filter((i) => i.key === id)
  if (field === 'known') {
    const unknown = mine.filter((i) => i.unknown)
    const have = mine.reduce((n, i) => n + (i.unknown ? 0 : i.count), 0)
    const most = have + unknown.reduce((n, i) => n + i.count, 0)
    let more = changeValue(have, change, { min: 0, max: most }).to - have
    for (const item of unknown) {
      if (more <= 0) break
      const n = Math.min(item.count, more)
      identifyItem(state, item.key, events, n)
      more -= n
    }
    return
  }
  if (field === 'newest') {
    const rest = path.split('.').slice(2).join('.')
    const newest = mine.filter((i) => !i.unknown).at(-1)
    if (!newest || !rest) return
    const one = newest.count > 1 ? splitOne(state, newest, events) : newest
    changeItem(items, state, one.key, rest, change, events)
    return
  }
  // Moved by what the system says (a weapon knocked out of a hand).
  if (field === 'place') {
    if (mine[0] && typeof change === 'string')
      moveItem(items, state, mine[0].key, change.trim(), events, 1, true)
    return
  }
  const unknown = field === 'unknown'
  // A field of one it doesn't have: nothing to change (a torch's uses, with no torch). Of
  // the one with that key when there's one (`voto-2`'s, or `voto`'s, the first vow sworn,
  // though others share its id), else of the first one.
  if (field !== undefined && !unknown) {
    const one = all.find((i) => i.key === id) ?? mine[0]
    if (one) changeItem(items, state, one.key, field, change, events)
    return
  }
  // What's counted: those held unknown (`.unknown`), or all of them, more given known.
  const these = unknown ? mine.filter((i) => i.unknown) : mine
  const have = these.reduce((n, i) => n + i.count, 0)
  const wanted = changeValue(have, change, { min: 0 }).to
  let delta = wanted - have
  if (delta > 0) {
    // More of an item pile up with one alike: as fresh from the catalogue, its fields that
    // run out (`spent`) aside. One changed since (a vow with progress, mail worn down) isn't
    // alike: the new ones are a pile of their own, fresh.
    const fresh = lookup?.(id)
    const one = fresh && itemFromCatalogue(items, fresh.catalogue, id, fresh.item)
    const spent = new Set(
      Object.entries(items?.fields ?? {})
        .filter(([, f]) => f.spent)
        .map(([field]) => field),
    )
    const alike = (i: ItemState) =>
      !one ||
      (sameTags(i.tags, one.tags) &&
        Object.entries(one.fields).every(([f, n]) => spent.has(f) || (i.fields[f] ?? n) === n))
    const first = these.find((i) => !i.unknown === !unknown && alike(i))
    if (first) {
      const where = placesOf(items, state).find((p) => p.id === first.place)
      const more = sizeMore(items, first, delta)
      if (
        !first.loose &&
        (!where || hasRoom(items, state, where, more)) &&
        totalTakes(items, state, more)
      )
        return changeItem(items, state, first.key, 'count', delta, events)
      // No room for more where the first one is: the new ones go wherever they fit.
      addItem(items, state, { ...likeOf(first), count: delta }, events)
      return
    }
    const found = fresh
    if (!found) return void events.push({ type: 'UNKNOWN_ITEM', character: state.id, item: id })
    // Given all the same, but said, when what it needs doesn't hold (docs/advancement.md).
    if (!needsHold(items, state, id, found.item))
      events.push({ type: 'ITEM_NEEDS_UNMET', character: state.id, item: id })
    const made = itemFromCatalogue(items, found.catalogue, id, found.item, delta)
    addItem(items, state, unknown ? { ...made, unknown: true } : made, events)
    return
  }
  // Taken: the known ones first, the last first.
  const taking = [...these].sort((a, b) => Number(!a.unknown) - Number(!b.unknown))
  for (const item of taking.reverse()) {
    if (delta >= 0) break
    const taken = Math.min(item.count, -delta)
    changeItem(items, state, item.key, 'count', -taken, events)
    delta += taken
  }
}

/**
 * One of a pile taken apart from it, as an item of its own (the newest one given, to change
 * it alone): the pile one fewer, the one apart last.
 */
function splitOne(
  state: Mutable,
  pile: ItemState,
  events: { push(e: ItemEvent): unknown },
): ItemState {
  const all = (state.items ??= [])
  const from = pile.count
  pile.count -= 1
  events.push({
    type: 'ITEM_CHANGED',
    character: state.id,
    item: pile.id,
    key: pile.key,
    field: 'count',
    from,
    to: pile.count,
  })
  const one: ItemState = {
    ...structuredClone(pile),
    key: newKey(pile.id, all),
    count: 1,
  }
  all.push(one)
  events.push({ type: 'ITEM_ADDED', character: state.id, item: one.id, key: one.key, count: 1 })
  return one
}

/** Problems of what a sheet says of items (empty: fine). */
export function sheetItemsErrors(
  items: SheetItems,
  ownErrors: (written: string, at: string) => string[],
): string[] {
  const errors: string[] = []
  for (const [id, f] of Object.entries(items.fields ?? {})) {
    if ((ITEM_KEYS as readonly string[]).includes(id))
      errors.push(`items.fields.${id}: "${id}" is a key every item has; name the field otherwise`)
    if (id.includes('.')) errors.push(`items.fields.${id}: an id without dots`)
    for (const key of ['min', 'max'] as const)
      if (typeof f[key] === 'string') errors.push(...ownErrors(f[key], `items.fields.${id}.${key}`))
    if (f.steps) {
      for (const key of ['min', 'max'] as const)
        if (f[key] !== undefined)
          errors.push(`items.fields.${id}.${key}: not with steps (they are its bounds)`)
      if (new Set(f.steps).size !== f.steps.length)
        errors.push(`items.fields.${id}.steps: a step twice`)
      if (f.default !== undefined && !f.steps.includes(f.default))
        errors.push(`items.fields.${id}.default: one of its steps (${f.steps.join(', ')})`)
    }
    if (f.spent && f.min === undefined && !f.steps)
      errors.push(`items.fields.${id}.spent: needs a min to run out at`)
  }
  for (const [id, p] of Object.entries(items.places ?? {}))
    if (typeof p.room === 'string') errors.push(...ownErrors(p.room, `items.places.${id}.room`))
  if (typeof items.room === 'string') errors.push(...ownErrors(items.room, 'items.room'))
  if (items.size !== undefined && !items.fields?.[items.size])
    errors.push(`items.size: no item field "${items.size}" (items.fields)`)
  if (items.bundle !== undefined && !items.fields?.[items.bundle])
    errors.push(`items.bundle: no item field "${items.bundle}" (items.fields)`)
  for (const [id, p] of Object.entries(items.places ?? {}))
    if (p.size !== undefined && !items.fields?.[p.size])
      errors.push(`items.places.${id}.size: no item field "${p.size}" (items.fields)`)
  for (const [id, c] of Object.entries(items.choose ?? {})) {
    // What it has in one of its places, to change one of them (`self.places.<place>`).
    const own = /^self\.places\.(.+)$/.exec(c.from)?.[1]
    if (own !== undefined) {
      if (!items.places?.[own])
        errors.push(`items.choose.${id}.from: no place "${own}" (items.places)`)
    } else if (!/^(?:[a-z0-9][a-z0-9-]*\/)?items\.[^.\s]+$/.test(c.from))
      errors.push(
        `items.choose.${id}.from: a catalogue, 'items.<id>', or a place of its own, 'self.places.<id>' ("${c.from}")`,
      )
    const given = c.default === undefined ? [] : [c.default].flat()
    if (given.length > (c.count ?? 1))
      errors.push(`items.choose.${id}.default: more than its count (${c.count ?? 1})`)
    if (new Set(given).size !== given.length)
      errors.push(`items.choose.${id}.default: an entry twice`)
  }
  return errors
}
