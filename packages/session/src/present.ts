import {
  characterFacts,
  copyOf,
  settleCharacter,
  type CharacterEvent,
  type CharacterState,
  type ItemLookup,
  type Sheet,
  type TemplateLookup,
} from '@open-tabletop/character-engine'
import {
  changeValue,
  momentRolls,
  resolveChange,
  type TravelState,
} from '@open-tabletop/travel-engine'
import type { Condition } from '@open-tabletop/conditions'
import { lookupIn, momentRoller, render } from '@open-tabletop/variables'

/**
 * Those present (docs/bestiary.md): the copies of templates a trip made, each kept where
 * it was made (the party's place then). Those at the party's place now are what tables,
 * conditions and effects see; what becomes of the others is each template's `behind`.
 */
export interface Present {
  character: CharacterState
  /** Where it was made: the trip's location then (a hex, or the way's place). */
  at: string
  /** Gone once the party leaves its place (the template's `behind: leave`); absent: it stays. */
  behind?: 'leave'
  /**
   * Goes along with the party as it leaves its place (its template's `follows`): always, or
   * while this condition holds, read with it acting; absent: it doesn't.
   */
  follows?: Condition | true
  /**
   * A thing present that doesn't fight (its template's `fights: false`: a chest, a trap):
   * no side of a fight, not among `present.fighters`. Absent: it fights.
   */
  fights?: false
  /**
   * On the party's side: one of its allies (its template's `side: party`), who fights beside
   * it, acts by itself on its turns and goes along with it. Not among those the party meets
   * (`present.*`), but `party.allies.*`. One that doesn't fight (`fights: false`) only goes
   * along: somebody in the party's care. Absent: one of those met.
   */
  side?: 'party'
  /** An ally whose turns in a fight are the player's (its template's `played`). */
  played?: true
}

/** What the session needs of a system to make and keep copies. */
export interface PresentRules {
  /** The system's templates by id. */
  bestiary?: TemplateLookup
  /** Their ids, for reads (`present.<id>.count` is 0 when none is here). */
  templateIds?: string[]
  /** A template's sheet (`pack/id`), by its bestiary's full id and its id. */
  templateSheet?: (bestiary: string, template: string) => string | undefined
  /** The sheets copies are made with, by `pack/id`. */
  sheets?: Record<string, Sheet>
  /** The system's catalogues, for what a template carries. */
  items?: ItemLookup
  /** What a template's `names` rolls (`pack/generator.id`), by its bestiary's full id and its id. */
  templateNames?: (bestiary: string, template: string) => string | undefined
  /** Rolls what `names` names for a copy's name; none: the template's, numbered. */
  nameFrom?: (ref: string, context: Record<string, unknown>) => string | undefined
  /** The language template names are read in for a copy's name. */
  locale?: string
}

/** What happened to those present, for the journal. */
export type PresentEvent =
  | { type: 'PRESENT_CAME'; template: string; ids: string[]; names: string[] }
  | {
      type: 'PRESENT_LEFT'
      id: string
      name?: string
      template?: string
      /** A condition of its sheet that `leaves`, the party leaving it behind, an effect or the player. */
      because: 'condition' | 'behind' | 'effect' | 'hand'
      condition?: string
      /** That condition's name, in the language copies are named in. */
      conditionName?: string
    }
  | { type: 'PRESENT_MOVED'; id: string; name: string; at: string }
  /** One that changed sides (`characters.<id>.side`): won over to the party, or turned on it. */
  | { type: 'PRESENT_SIDED'; id: string; name: string; side: 'party' | 'foes' }
  /** Those that went along with the party to the place it reached (a chase). */
  | { type: 'PRESENT_FOLLOWED'; ids: string[]; names: string[] }
  | { type: 'UNKNOWN_TEMPLATE'; template: string }

interface PresentTarget {
  party?: CharacterState
  members?: CharacterState[]
  present?: Present[]
  travel: Partial<Pick<TravelState, 'seed' | 'day' | 'location'>>
}

/**
 * A path about those present: a template's copies here (`present.grey-wolf`, to make and
 * count them), and every one of them, or every copy here (`present.all`), with what it
 * changes (`present.grey-wolf.values.health`).
 */
export const PRESENT_PATH = /^present\.([^.]+)(?:\.(values|conditions|items)\.(.+))?$/

/**
 * Who a result's effects bring (`present.<template>: 2`), by template: what a scene opened
 * with them starts with (the Oracle's **Open a scene**). Changes to copies, counts written as
 * variables and those taken away aren't.
 */
export function presentBrought(
  effects: Record<string, unknown> | undefined,
): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [path, change] of Object.entries(effects ?? {})) {
    const [, template, part] = PRESENT_PATH.exec(path) ?? []
    if (!template || part || template === 'all') continue
    const n = typeof change === 'number' ? change : Number(change)
    if (Number.isInteger(n) && n > 0) out[template] = (out[template] ?? 0) + n
  }
  return out
}

/** The copies at the party's place now: those met and the party's allies. */
export const presentHere = (s: Pick<PresentTarget, 'present' | 'travel'>): Present[] =>
  (s.present ?? []).filter((p) => p.at === s.travel.location)

/** Those the party meets at its place now (`present.*`): every copy here but its allies. */
export const metHere = (s: Pick<PresentTarget, 'present' | 'travel'>): Present[] =>
  presentHere(s).filter((p) => p.side !== 'party')

/** The party's allies at its place now (`party.allies.*`): those on its side. */
export const alliesHere = (s: Pick<PresentTarget, 'present' | 'travel'>): Present[] =>
  presentHere(s).filter((p) => p.side === 'party')

/** Its allies here that fight beside it (a fight's side of the party): not those in its care. */
export const alliedFightersHere = (s: Pick<PresentTarget, 'present' | 'travel'>): Present[] =>
  alliesHere(s).filter((p) => p.fights !== false)

/** Those at the party's place now that fight it (a fight's foes): not things, nor allies. */
export const fightersHere = (s: Pick<PresentTarget, 'present' | 'travel'>): Present[] =>
  metHere(s).filter((p) => p.fights !== false)

/** The sheet a copy is made with, when the system has it. */
export const copySheet =
  (rules: PresentRules) =>
  (c: CharacterState): Sheet | undefined =>
    rules.sheets?.[c.sheet]

/** An id for a new copy from its template's (`grey-wolf`, `grey-wolf-2`…), none of `taken`. */
function newId(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`
}

const textOf = (text: unknown, locale?: string): string | undefined =>
  typeof text === 'string'
    ? text
    : typeof text === 'object' && text !== null
      ? ((locale && (text as Record<string, string>)[locale]) ??
        Object.values(text as Record<string, string>)[0])
      : undefined

/**
 * Makes or takes away copies of a template at the party's place (in place): `change` as an
 * effect writes it (`3`, `'{{wolves}}'`, `-1`, `'=0'`), read with `context`. New copies roll
 * their own values (each with rolls of its own); taking away takes the last that came.
 */
export function changePresent(
  s: PresentTarget,
  rules: PresentRules,
  id: string,
  change: number | string,
  context: Record<string, unknown> = {},
): PresentEvent[] {
  const found = rules.bestiary?.(id)
  const sheetId = found && rules.templateSheet?.(found.bestiary, id)
  const sheet = sheetId ? rules.sheets?.[sheetId] : undefined
  if (!found || !sheetId || !sheet) return [{ type: 'UNKNOWN_TEMPLATE', template: id }]
  const at = s.travel.location ?? ''
  const day = s.travel.day ?? 0
  const roll = (key: string) =>
    momentRolls(
      { seed: `${s.travel.seed ?? ''}|${key}`, day, location: at },
      at,
      typeof context.moment === 'string' ? context.moment : undefined,
    )
  const here = presentHere(s).filter((p) => p.character.template?.id === id)
  const { to } = changeValue(here.length, resolveChange(change, context, roll('')), { min: 0 })
  const events: PresentEvent[] = []
  if (to < here.length) {
    const gone = new Set(here.slice(to).map((p) => p.character.id))
    s.present = (s.present ?? []).filter((p) => !gone.has(p.character.id))
    for (const p of here.slice(to)) events.push(left(p, 'effect'))
    return events
  }
  if (to === here.length) return events
  const { template } = found
  const taken = new Set([
    ...(s.party ? [s.party.id] : []),
    ...(s.members ?? []).map((m) => m.id),
    ...(s.present ?? []).map((p) => p.character.id),
  ])
  const base = textOf(template.name, rules.locale) ?? id
  const made: Present[] = []
  for (let n = here.length; n < to; n++) {
    const copyId = newId(id, taken)
    taken.add(copyId)
    // Numbered from 1 when several are here (_Bandit 1_, _Bandit 2_); one alone is its name.
    const suffix = copyId !== id ? ` ${copyId.slice(id.length + 1)}` : to > 1 ? ' 1' : ''
    const names = rules.templateNames?.(found.bestiary, id)
    const name = (names && rules.nameFrom?.(names, context)) || `${base}${suffix}`
    const copied = template.copies && render(template.copies, lookupIn(context))
    const as = copied
      ? [...(s.members ?? []), ...(s.present ?? []).map((p) => p.character)].find(
          (c) => c.id === copied,
        )
      : undefined
    const character = copyOf(
      sheet,
      sheetId,
      template,
      { id: copyId, name, from: found.bestiary },
      { roller: roll(copyId), context, items: rules.items, ...(as && { as }) },
    )
    made.push({
      character,
      at,
      ...(template.behind === 'leave' && { behind: 'leave' as const }),
      ...(template.follows !== undefined && { follows: template.follows }),
      ...(!template.fights && { fights: false as const }),
      ...(template.side === 'party' && { side: 'party' as const }),
      ...(template.played && { played: true as const }),
    })
  }
  s.present = [...(s.present ?? []), ...made]
  events.push({
    type: 'PRESENT_CAME',
    template: id,
    ids: made.map((p) => p.character.id),
    names: made.map((p) => p.character.name ?? p.character.id),
  })
  return events
}

/**
 * A copy of a template made outside a trip (a token placed on a map from the bestiary):
 * its values rolled with rolls of its own, seeded by `seed`; undefined when the system has
 * no such template or its sheet.
 */
export function templateCopy(
  rules: PresentRules,
  id: string,
  init: { id: string; name?: string },
  seed: string,
): CharacterState | undefined {
  const found = rules.bestiary?.(id)
  const sheetId = found && rules.templateSheet?.(found.bestiary, id)
  const sheet = sheetId ? rules.sheets?.[sheetId] : undefined
  if (!found || !sheetId || !sheet) return undefined
  return copyOf(
    sheet,
    sheetId,
    found.template,
    { ...init, from: found.bestiary },
    { roller: momentRoller(seed), items: rules.items },
  )
}

/**
 * Someone the player is about to bring here (session's `met`), made from a template before
 * it comes, to be named and changed first: its values rolled as a copy's, a free id of the
 * template's, named on its template's `names` (with `nameFrom`) or by its template's name;
 * undefined when the system has no such template or its sheet.
 */
export function meetDraft(
  s: PresentTarget,
  rules: PresentRules,
  id: string,
  seed: string,
  context: Record<string, unknown> = {},
): CharacterState | undefined {
  const found = rules.bestiary?.(id)
  if (!found) return undefined
  const taken = new Set([
    ...(s.party ? [s.party.id] : []),
    ...(s.members ?? []).map((m) => m.id),
    ...(s.present ?? []).map((p) => p.character.id),
  ])
  const names = rules.templateNames?.(found.bestiary, id)
  const name =
    (names && rules.nameFrom?.(names, context)) || (textOf(found.template.name, rules.locale) ?? id)
  return templateCopy(rules, id, { id: newId(id, taken), name }, seed)
}

const left = (
  p: Present,
  because: Extract<PresentEvent, { type: 'PRESENT_LEFT' }>['because'],
  condition?: string,
  conditionName?: string,
): PresentEvent => ({
  type: 'PRESENT_LEFT',
  id: p.character.id,
  ...(p.character.name !== undefined && { name: p.character.name }),
  ...(p.character.template && { template: p.character.template.id }),
  because,
  ...(condition !== undefined && { condition }),
  ...(conditionName !== undefined && { conditionName }),
})

/**
 * Brings a character to the party's place as one of those present (in place): one taken from
 * the roster, made from a template or by hand. A copy of the trip's own with its id makes
 * room (its id numbered), so the one brought keeps its id and its link. It stays when left
 * behind, as the system's default; one made from a template that doesn't fight (`fights:
 * false`, found in `rules`) doesn't.
 */
export function addPresent(
  s: PresentTarget,
  character: CharacterState,
  rules?: Pick<PresentRules, 'bestiary'>,
): PresentEvent[] {
  const used = new Set([
    ...(s.party ? [s.party.id] : []),
    ...(s.members ?? []).map((m) => m.id),
    ...(s.present ?? []).map((p) => p.character.id),
  ])
  if (used.has(character.id)) {
    const free = newId(character.id, used)
    s.present = (s.present ?? []).map((p) =>
      p.character.id === character.id ? { ...p, character: { ...p.character, id: free } } : p,
    )
  }
  const template = character.template && rules?.bestiary?.(character.template.id)?.template
  s.present = [
    ...(s.present ?? []),
    {
      character,
      at: s.travel.location ?? '',
      ...(template && !template.fights && { fights: false as const }),
      ...(template?.side === 'party' && { side: 'party' as const }),
      ...(template?.side === 'party' &&
        template.follows !== undefined && { follows: template.follows }),
      ...(template?.played && { played: true as const }),
    },
  ]
  return [
    {
      type: 'PRESENT_CAME',
      template: character.template?.id ?? character.id,
      ids: [character.id],
      names: [character.name ?? character.id],
    },
  ]
}

/** Takes one copy off by hand (in place), with its line. */
export function removePresent(s: PresentTarget, id: string): PresentEvent[] {
  const p = (s.present ?? []).find((c) => c.character.id === id)
  if (!p) return []
  s.present = (s.present ?? []).filter((c) => c !== p)
  return [left(p, 'hand')]
}

/**
 * Moves one copy to another place by hand (in place: a token dragged on the map), with
 * its line; nothing when it's already there. Put away from the party, it stays there
 * (`behind: leave` is for the party leaving it, not the player placing it), and follows
 * nobody.
 */
export function movePresent(s: PresentTarget, id: string, at: string): PresentEvent[] {
  const p = (s.present ?? []).find((c) => c.character.id === id)
  if (!p || p.at === at) return []
  const moved: Present = { ...p, at }
  if (at !== s.travel.location) {
    delete moved.behind
    delete moved.follows
  }
  s.present = (s.present ?? []).map((c) => (c === p ? moved : c))
  return [{ type: 'PRESENT_MOVED', id, name: p.character.name ?? id, at }]
}

/**
 * An effect's path that changes one's side: `characters.<id>.side`, `acting.side` (its value
 * `party` or `foes`); a part in brackets (`characters[params.foe].side`) as it's written.
 */
export const SIDE_EFFECT = /^(characters\.[^.]+|characters\[[^\]]+\]|acting)\.side$/

/**
 * One of those present changes sides (in place), with its line; nothing when it's on that
 * side already or isn't here. Won over, it's one of the party's allies: it goes along with
 * the party wherever it goes, and fights beside it. Turned on the party, it stays where it is.
 */
export function changeSide(s: PresentTarget, id: string, side: 'party' | 'foes'): PresentEvent[] {
  const p = presentHere(s).find((c) => c.character.id === id)
  if (!p || (p.side ?? 'foes') === side) return []
  const { character, at, behind, fights } = p
  const turned: Present = {
    character,
    at,
    ...(behind && side === 'foes' && { behind }),
    ...(fights === false && { fights }),
    ...(side === 'party' && { side, follows: true as const }),
  }
  s.present = (s.present ?? []).map((c) => (c === p ? turned : c))
  return [{ type: 'PRESENT_SIDED', id, name: p.character.name ?? id, side }]
}

/** One of those present that may follow the party. */
export type Follower = Present & { follows: Condition | true }

/**
 * Those at the place the party just left (`from`) that follow it come along to where it is
 * now (in place), each asked `follows` (its condition read with it acting); the others stay
 * there, left behind.
 */
export function followParty(
  s: PresentTarget,
  from: string,
  follows: (p: Follower) => boolean,
): PresentEvent[] {
  const to = s.travel.location
  if (to === undefined || to === from || !s.present?.length) return []
  const going = s.present.filter(
    (p): p is Follower => p.at === from && p.follows !== undefined && follows(p as Follower),
  )
  if (!going.length) return []
  s.present = s.present.map((p) => (going.includes(p as Follower) ? { ...p, at: to } : p))
  return [
    {
      type: 'PRESENT_FOLLOWED',
      ids: going.map((p) => p.character.id),
      names: going.map((p) => p.character.name ?? p.character.id),
    },
  ]
}

/**
 * Settles those present (in place): what holds by itself on each copy here, in `world`;
 * then takes off the copies with a condition that `leaves` and those left behind that go
 * (`behind: leave`). What changed on them, and who left (`gone`: each as it was on leaving).
 */
export function settlePresent(
  s: PresentTarget,
  rules: PresentRules,
  world: Record<string, unknown> = {},
  time?: number,
): { events: CharacterEvent[]; present: PresentEvent[]; gone: Present[] } {
  const events: CharacterEvent[] = []
  const present: PresentEvent[] = []
  const gone: Present[] = []
  if (!s.present?.length) return { events, present, gone }
  const options = { world, ...(time !== undefined && { time }) }
  const kept: Present[] = []
  for (const p of s.present) {
    if (p.at !== s.travel.location) {
      if (p.behind === 'leave') {
        present.push(left(p, 'behind'))
        gone.push(p)
      } else kept.push(p)
      continue
    }
    const sheet = copySheet(rules)(p.character)
    if (!sheet) {
      kept.push(p)
      continue
    }
    const done = settleCharacter(sheet, p.character, options)
    events.push(...done.events)
    const leaving = Object.keys(done.state.conditions).find((c) => sheet.conditions[c]?.leaves)
    const next = done.events.length ? { ...p, character: done.state } : p
    if (leaving) {
      present.push(
        left(next, 'condition', leaving, textOf(sheet.conditions[leaving].name, rules.locale)),
      )
      gone.push(next)
    } else kept.push(next)
  }
  s.present = kept
  return { events, present, gone }
}

/**
 * The highest and the lowest of each value among some characters' facts, read as
 * `<group>.highest.values.<id>` and `.lowest.values.<id>` (the highest Mind of the foes here,
 * the party's lowest Stealth); a value none of them has is missing. Kept by whose values
 * they are (a character's facts are the same object while it is as it was): what it gives is
 * shared, never to be changed.
 */
export function extremes(facts: readonly Record<string, unknown>[]): Extremes {
  let at = extremesKept
  for (const f of facts) {
    const values = (f.values ?? NO_VALUES) as object
    let next = at.next.get(values)
    if (!next) at.next.set(values, (next = { next: new WeakMap() }))
    at = next
  }
  return (at.extremes ??= readExtremes(facts))
}

interface Extremes {
  highest: { values: Record<string, number> }
  lowest: { values: Record<string, number> }
}
/** The extremes read, by the values of each character in turn. */
interface KeptExtremes {
  extremes?: Extremes
  next: WeakMap<object, KeptExtremes>
}
const extremesKept: KeptExtremes = { next: new WeakMap() }
const NO_VALUES = {}

function readExtremes(facts: readonly Record<string, unknown>[]): Extremes {
  const highest: Record<string, number> = {}
  const lowest: Record<string, number> = {}
  for (const f of facts)
    for (const [id, n] of Object.entries((f.values ?? {}) as Record<string, unknown>)) {
      if (typeof n !== 'number') continue
      if (!(id in highest) || n > highest[id]) highest[id] = n
      if (!(id in lowest) || n < lowest[id]) lowest[id] = n
    }
  return { highest: { values: highest }, lowest: { values: lowest } }
}

/**
 * A copy's facts, with the template it's a copy of (`characters[params.foe].template`) and
 * its side (`acting.side: party` for one of the party's allies, else `foes`).
 */
export function copyFacts(p: Present, rules: PresentRules): Record<string, unknown> {
  return {
    ...characterFacts(p.character, copySheet(rules)(p.character)),
    ...(p.character.template && { template: p.character.template.id }),
    side: p.side ?? 'foes',
  }
}

/**
 * What conditions and tables read of those present: `present.ids`, `present.count`,
 * `present.tags` (every tag of those here), `present.conditions` (every condition one of them
 * holds), `present.fighters.count` and `.ids` (those that fight: not the things whose
 * template says `fights: false`), `present.highest.values.<id>` and `.lowest`
 * (the most and least of a value among them) and each template's `present.<id>.count` and
 * `.ids` (every template of the system, at 0 when none is here): those the party meets, not
 * its allies (`alliesFacts`). And each copy here as a character (`characters.<id>.*`), its
 * allies too, beside the members.
 */
export function presentFacts(
  s: Pick<PresentTarget, 'present' | 'travel'>,
  rules: PresentRules,
): { present: Record<string, unknown>; characters: Record<string, Record<string, unknown>> } {
  const met = metHere(s)
  const byTemplate: Record<string, { count: number; ids: string[] }> = Object.fromEntries(
    (rules.templateIds ?? []).map((id) => [id, { count: 0, ids: [] }]),
  )
  const tags = new Set<string>()
  for (const p of met) {
    p.character.tags.forEach((t) => tags.add(t))
    const id = p.character.template?.id
    if (id === undefined) continue
    const t = (byTemplate[id] ??= { count: 0, ids: [] })
    t.count++
    t.ids.push(p.character.id)
  }
  const characters = Object.fromEntries(
    presentHere(s).map((p) => [p.character.id, copyFacts(p, rules)]),
  )
  const metFacts = met.map((p) => characters[p.character.id])
  const fighters = met.filter((p) => p.fights !== false).map((p) => p.character.id)
  const conditions = new Set(metFacts.flatMap((c) => (c.conditions as string[] | undefined) ?? []))
  return {
    present: {
      ...byTemplate,
      ids: met.map((p) => p.character.id),
      count: met.length,
      fighters: { count: fighters.length, ids: fighters },
      tags: [...tags],
      conditions: [...conditions],
      ...extremes(metFacts),
    },
    characters,
  }
}

/**
 * What the party would meet at each place (`present.*`), for the travel engine to read as a
 * step enters one: where copies are, and anywhere else (`''`), those who always follow the
 * party with it (one who follows on a condition is read once the step is done).
 */
export function presentByPlace(
  s: Pick<PresentTarget, 'present' | 'travel'>,
  rules: PresentRules,
): Record<string, Record<string, unknown>> {
  const all = s.present ?? []
  const along = metHere(s).filter((p) => p.follows === true)
  return Object.fromEntries(
    ['', ...new Set(all.map((p) => p.at))].map((at) => {
      const there = all.filter((p) => p.at === at || along.includes(p))
      const present = there.map((p) => ({ ...p, at }))
      return [at, presentFacts({ present, travel: { location: at } }, rules).present]
    }),
  )
}

/**
 * What conditions and tables read of the party's allies here (`party.allies.*`): `count`,
 * `ids`, `tags`, `conditions` and the most and least of a value among them (`highest`,
 * `lowest`), and `fighters.count` and `.ids`, those of them that fight (not somebody in the
 * party's care, `fights: false`); each one is also a character (`characters.<id>.*`).
 */
export function alliesFacts(
  s: Pick<PresentTarget, 'present' | 'travel'>,
  rules: PresentRules,
): Record<string, unknown> {
  const allies = alliesHere(s)
  const facts = allies.map((p) => copyFacts(p, rules))
  const fighters = alliedFightersHere(s).map((p) => p.character.id)
  return {
    count: allies.length,
    ids: allies.map((p) => p.character.id),
    fighters: { count: fighters.length, ids: fighters },
    tags: [...new Set(allies.flatMap((p) => p.character.tags))],
    conditions: [...new Set(facts.flatMap((c) => (c.conditions as string[] | undefined) ?? []))],
    ...extremes(facts),
  }
}

/**
 * How a copy is drawn small (a token on a map, a face in a fight): its template's `token:`
 * (an icon, a kind, a colour), found in the templates it was made from; undefined for one
 * made from none, or whose template doesn't say.
 */
export function templateLook(
  templates: TemplateLookup | undefined,
  character: Pick<CharacterState, 'template'> | undefined,
): TemplateLook | undefined {
  const id = character?.template?.id
  return id ? templates?.(id)?.template.token : undefined
}

/**
 * The icon of someone's face where they're shown small (a fight's cards): their own token's,
 * else their template's; undefined, and they're drawn by their initial.
 */
export function faceIcon(
  templates: TemplateLookup | undefined,
  character: Pick<CharacterState, 'template' | 'token'> | undefined,
): string | undefined {
  return character?.token?.icon ?? templateLook(templates, character)?.icon
}

export type TemplateLook = NonNullable<NonNullable<ReturnType<TemplateLookup>>['template']['token']>
