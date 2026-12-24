import {
  lookupTemplates,
  partySource,
  type CharacterState,
  type PartyFrom,
} from '@open-tabletop/character-engine'
import { idName, itemName, sheetText } from '@open-tabletop/character-ui'
import {
  characterId,
  leftName,
  factionName,
  localize,
  MEMBER_PATH,
  type SessionState,
  type TravelSystem,
} from '@open-tabletop/session'
import type { Translate } from './i18n'

/** A member's name: the one given, or its id. */
export const memberLabel = (member: CharacterState): string => member.name || member.id

/**
 * A member's value or condition in words, for the journal and tooltips:
 * `characters.kael.values.health` → "Kael: Health", `party.members.…` → "Everyone: …",
 * `acting.…` → "Whoever acts: …", `present.all.…` → "Those here: …". Undefined for any other path, and for every path while
 * the party has no characters.
 */
export function memberNamer(
  system: TravelSystem,
  members: CharacterState[] | undefined,
  locale: string,
  t: Translate,
  /** The host's facts: factions and clocks are named only where the host has them. */
  world?: Record<string, unknown>,
  /** The party's own character, for its items' names. */
  party?: CharacterState,
  /** The copies of templates the trip made (those present, and those leaving), by id. */
  present?: readonly CharacterState[],
  /** The name one who left had (a copy that fell or fled), by id. */
  left?: (id: string) => string | undefined,
): (path: string) => string | undefined {
  const template = system.bestiary && lookupTemplates(system.bestiary)
  const copyOf = copyNamer(system, present, locale, left)
  return (path) => {
    // A copy by its id (`characters.pack-leader.conditions.down`): "Pack leader: Down".
    const copy = copyOf(path, members)
    if (copy) return `${copy.name}: ${copy.what}`
    // Those present: copies of a template ("Pack leader"), one of their values, or all of them.
    const [, whom, presentPart, presentWhat] =
      /^present\.([^.]+)(?:\.(values|conditions)\.(.+))?$/.exec(path) ?? []
    if (whom) {
      const found = whom === 'all' ? undefined : template?.(whom)?.template
      const name =
        whom === 'all' ? t('members.present') : (sheetText(found?.name, locale) ?? idName(whom))
      if (!presentPart) return name
      const sheets = system.templateSheets ?? {}
      const sheet = sheets[found?.sheet ?? ''] ?? Object.values(sheets)[0]
      const own =
        presentPart === 'values' ? sheet?.values[presentWhat] : sheet?.conditions[presentWhat]
      return `${name}: ${sheetText(own?.name, locale) ?? idName(presentWhat)}`
    }
    // The world's: a faction's value ("The Vale: Reputation"), a clock of the world clock.
    const [, faction, facPart, facWhat] =
      /^factions\.([^.]+)\.(values|conditions|territory)\.?(.*)$/.exec(path) ?? []
    if (faction && !world?.factions) return undefined
    if (faction && system.factions) {
      const sheet = system.factions.sheet.def
      const own =
        facPart === 'values'
          ? sheet.values[facWhat]
          : facPart === 'conditions'
            ? sheet.conditions[facWhat]
            : undefined
      const name = factionName(system.factions, faction, locale, system.locale)
      return `${name}: ${facPart === 'territory' ? t('members.land') : (sheetText(own?.name, locale) ?? idName(facWhat))}`
    }
    const [, clock] = /^world\.clocks\.(.+)$/.exec(path) ?? []
    if (clock)
      return world?.clocks ? t('members.clock', { name: clock.replaceAll('-', ' ') }) : undefined
    const [, who, part, id] = MEMBER_PATH.exec(path) ?? []
    // The party's own sheet: its value or condition, by its name ("Renown").
    if (who === 'party') {
      // Its items, its own and its members' together ("Rations", "Torch · Uses").
      if (part === 'items') {
        const [item, field] = id.split('.', 2)
        const own = [
          ...(party?.items ?? []),
          ...(members ?? []).flatMap((m) => m.items ?? []),
        ].find((i) => i.id === item)
        const name = heldName(own, item, field, system, locale)
        const fields = system.sheet?.def.items?.fields ?? system.partySheet?.def.items?.fields
        return field === undefined || KNOWING.has(field)
          ? name
          : `${name} · ${sheetText(fields?.[field]?.name, locale) ?? idName(field)}`
      }
      const sheet = system.partySheet?.def
      if (!sheet) return undefined
      const own = part === 'values' ? sheet.values[id] : sheet.conditions[id]
      return sheetText(own?.name, locale) ?? idName(id)
    }
    // The map's own sheet, or the place's: "This place: Delved".
    if (who === 'map' || who === 'place') {
      const sheet = (who === 'map' ? system.mapSheet : system.placeSheet)?.def
      if (!sheet || part === 'items') return undefined
      const own = part === 'values' ? sheet.values[id] : sheet.conditions[id]
      const title = sheetText(sheet.name, locale) ?? t(`${who}Sheet.title`)
      return `${title}: ${sheetText(own?.name, locale) ?? idName(id)}`
    }
    // A party without characters: nothing happens to them, nothing is told.
    if (!members?.length) return undefined
    if (!who) return undefined
    const sheet = system.sheet?.def
    const memberId = who.startsWith('characters.') ? who.slice('characters.'.length) : undefined
    const member = members?.find((m) => m.id === memberId)
    let what: string
    if (part === 'items') {
      // An item ("Kael: Torch"), or one of its fields ("Kael: Torch · Uses").
      const [item, field] = id.split('.', 2)
      const own = (member ? [member] : members)
        .flatMap((m) => m.items ?? [])
        .find((i) => i.id === item)
      const name = heldName(own, item, field, system, locale)
      what =
        field === undefined || KNOWING.has(field)
          ? name
          : `${name} · ${sheetText(sheet?.items?.fields?.[field]?.name, locale) ?? idName(field)}`
    } else {
      const own = part === 'values' ? sheet?.values[id] : sheet?.conditions[id]
      what = sheetText(own?.name, locale) ?? idName(id)
    }
    const name =
      who === 'party.members'
        ? t('members.everyone')
        : who === 'acting'
          ? t('members.whoActs')
          : who.startsWith('roles.')
            ? (localize(system.bindings?.roles?.[who.slice(6)]?.name, locale, system.locale) ??
              who.slice(6))
            : member
              ? memberLabel(member)
              : (memberId ?? who)
    return `${name}: ${what}`
  }
}

/** How many of an item are held unknown, or known: named by the item alone. */
const KNOWING = new Set(['unknown', 'known'])

/**
 * An item named in a path: by what it's held as for `.unknown` (`items.flask.unknown`: _A
 * stoppered flask_), by what it is otherwise, whether the one held is known yet or not.
 */
function heldName(
  own: { id: string; name?: string; from?: string } | undefined,
  item: string,
  field: string | undefined,
  system: TravelSystem,
  locale: string,
): string {
  return itemName(
    { ...(own ?? { id: item }), unknown: field === 'unknown' },
    system.items ?? [],
    locale,
  )
}

/**
 * A copy of a template named by its id in a path (`characters.grey-wolf-2.values.health`),
 * present, leaving or gone: its name (the copy's, else the one it had when it left, else its
 * template's, else its id made readable), and the value, condition or item the path names,
 * by its template's sheet. Undefined for a member's path, the party's, or anything else.
 */
export function copyNamer(
  system: TravelSystem,
  present: readonly CharacterState[] | undefined,
  locale: string,
  left?: (id: string) => string | undefined,
): (
  path: string,
  members?: readonly CharacterState[],
) => { id: string; name: string; what: string; condition?: { told?: ConditionTold } } | undefined {
  const template = system.bestiary && lookupTemplates(system.bestiary)
  return (path, members) => {
    const [, id, part, rest] =
      /^characters\.([^.[\]]+)\.(values|conditions|items)\.(.+)$/.exec(path) ?? []
    if (!id || id === 'party' || members?.some((m) => m.id === id)) return undefined
    const copy = present?.find((c) => c.id === id)
    // A copy's id is its template's, numbered after the first (`grey-wolf-2`).
    const found = template?.(id)?.template ?? template?.(id.replace(/-\d+$/, ''))?.template
    if (!copy && !found) return undefined
    const sheets = system.templateSheets ?? {}
    const sheet =
      sheets[copy?.sheet ?? found?.sheet ?? ''] ?? Object.values(sheets)[0] ?? system.sheet?.def
    const name = copy?.name || left?.(id) || sheetText(found?.name, locale) || idName(id)
    if (part === 'items') {
      const [item, field] = rest.split('.', 2)
      const own = copy?.items?.find((i) => i.id === item)
      const label = heldName(own, item, field, system, locale)
      return {
        id,
        name,
        what:
          field === undefined || KNOWING.has(field)
            ? label
            : `${label} · ${sheetText(sheet?.items?.fields?.[field]?.name, locale) ?? idName(field)}`,
      }
    }
    const own = part === 'values' ? sheet?.values[rest] : sheet?.conditions[rest]
    return {
      id,
      name,
      what: sheetText(own?.name, locale) ?? idName(rest),
      ...(part === 'conditions' && {
        condition: { told: (own as { told?: ConditionTold } | undefined)?.told },
      }),
    }
  }
}

/** The name one who left had, by id, as the trip's journal says it. */
export const leftNamer =
  (session: Partial<Pick<SessionState, 'journal'>>) =>
  (id: string): string | undefined =>
    session.journal ? leftName({ journal: session.journal }, id) : undefined

/** How a condition is told when gained and lost, in the pack's words (`{{name}}` the character's). */
export type ConditionTold = { gains?: SheetText; loses?: SheetText }
type SheetText = Parameters<typeof sheetText>[0]

/**
 * A condition gained or lost, told in the pack's words (`told: { gains: '{{name}} falls' }`),
 * for a member's or a copy's path (`characters.<id>.conditions.<id>`); undefined when its
 * sheet says nothing (the generic _Name: Down_ then).
 */
export function conditionTeller(
  system: TravelSystem,
  session: Pick<SessionState, 'members' | 'present' | 'leaving'> &
    Partial<Pick<SessionState, 'journal'>>,
  locale: string,
): (path: string, gained: boolean) => string | undefined {
  const copies = [...(session.present ?? []), ...(session.leaving ?? [])].map((p) => p.character)
  const copyOf = copyNamer(system, copies, locale, leftNamer(session))
  return (path, gained) => {
    const [, id, condition] = /^characters\.([^.[\]]+)\.conditions\.(.+)$/.exec(path) ?? []
    if (!id) return undefined
    const member = session.members?.find((m) => m.id === id)
    const copy = member ? undefined : copyOf(path, session.members)
    const told = member
      ? (system.sheet?.def.conditions[condition] as { told?: ConditionTold } | undefined)?.told
      : copy?.condition?.told
    const text = sheetText(gained ? told?.gains : told?.loses, locale)
    if (!text) return undefined
    const name = member ? memberLabel(member) : (copy?.name ?? idName(id))
    return text.replaceAll(/\{\{\s*name\s*\}\}/g, name)
  }
}

/** An id for a new member, from its name (`Old Mara` → `old-mara`), not taken yet. */
export const memberId = (name: string, taken: string[]): string => characterId(name, taken)

/**
 * What a new member starts as: a name of its own (`word`, numbered past the first:
 * _Character_, _Character 2_), so sentences about it read well before it's named, and its id.
 */
export function freshMember(word: string, members: { id: string }[]): { id: string; name: string } {
  const id = memberId(
    word,
    members.map((m) => m.id),
  )
  const n = /-(\d+)$/.exec(id)?.[1]
  return { id, name: n ? `${word} ${n}` : word }
}

/**
 * Where a party stat made of the characters' values comes from, in words: "Kael's
 * Pathfinding, the highest", "Health added up: Kael, Mara". Undefined for a stat that isn't
 * made of them (a plain number, the party sheet's value) or while there are none.
 */
export function statSource(
  from: PartyFrom | undefined,
  system: TravelSystem,
  members: CharacterState[] | undefined,
  rolls: string | undefined,
  locale: string,
  t: Translate,
): string | undefined {
  if (!from || from.party !== undefined || !members?.length) return undefined
  const source = partySource(members, from, rolls)
  const names = source.members.map((id) => {
    const member = members.find((m) => m.id === id)
    return member ? memberLabel(member) : id
  })
  if (!names.length) return t('partySheet.nobody')
  const list = names.join(', ')
  if (from.count) return t('partySheet.count', { list })
  const id = from.max ?? from.min ?? from.sum ?? from.pick ?? ''
  const value = sheetText(system.sheet?.def.values[id]?.name, locale) ?? idName(id)
  if (from.sum !== undefined) return t('partySheet.sum', { value, list })
  const who = names[0]
  if (source.chosen) return t('partySheet.chosen', { value, who })
  return t(from.min !== undefined ? 'partySheet.lowest' : 'partySheet.highest', { value, who })
}

/** Someone of the trip by id (the party, one of its characters, a copy present), by name. */
/**
 * Whether a parameter lists the things someone holds, by their keys (`from:
 * acting.carried.keys`, `characters[params.who].places.pack.keys`).
 */
export const listsHeld = (from: string | undefined): boolean =>
  /(?:\.carried|\.places\.[^.]+)\.keys$/.test(from ?? '')

/**
 * One of the things someone holds, by its key (a choice listed from `acting.carried.keys`):
 * its name, looked for on whoever acts first, then the party and everyone here.
 */
export function heldNamed(
  session: SessionState,
  key: string,
  catalogues: Parameters<typeof itemName>[1],
  locale: string,
): string | undefined {
  const acting = session.acting ?? session.members?.[0]?.id
  const all = [
    session.party,
    ...(session.members ?? []),
    ...(session.present ?? []).map((p) => p.character),
  ]
  for (const c of [...all.filter((c) => c?.id === acting), ...all]) {
    const item = c?.items?.find((i) => i.key === key)
    if (item) return itemName(item, catalogues, locale)
  }
  return undefined
}

/** Whether a parameter lists the world's progress clocks (`from: world.clocks.ids`). */
export const listsClocks = (from: unknown): boolean =>
  from === 'world.clocks.ids' || from === 'clocks.ids'

/**
 * A progress clock of the world by the id rules name it with (`world.clocks.ids`): its name,
 * from the host's facts (`world.clocks.names`, or `clocks.names` unqualified).
 */
export function clockNamed(
  facts: Record<string, unknown> | undefined,
  id: string,
): string | undefined {
  type Clocks = { clocks?: { names?: Record<string, unknown> } }
  const names =
    (facts as Clocks | undefined)?.clocks?.names ??
    (facts?.world as Clocks | undefined)?.clocks?.names
  const name = names?.[id]
  return typeof name === 'string' ? name : undefined
}

export function whoNamed(session: SessionState, id: string): string | undefined {
  return (
    [
      session.party,
      ...(session.members ?? []),
      ...(session.present ?? []).map((p) => p.character),
    ].find((c) => c?.id === id)?.name ?? leftName(session, id)
  )
}
