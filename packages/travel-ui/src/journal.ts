import {
  FACT_PATHS,
  MEMBER_PATH,
  PARTY_ID,
  localize,
  shownAt,
  tripChanges,
  type JournalEntry,
  type JournalLevel,
  type JournalTopic,
  type RolledNode,
  type EncounterUnavailable,
  type FollowsUnavailable,
} from '@open-tabletop/session'
import {
  availableActions,
  DAY_END,
  PLACE_ENTER,
  PRESENT_LEAVE,
  isReactionMoment,
  doneOf,
  momentsOf,
  ref,
  type TravelRules,
  type Unavailable,
} from '@open-tabletop/travel-engine'
import { defaultCalendar, formatClock, type Calendar } from '@open-tabletop/time'
import { againstLine, durationText } from '@open-tabletop/ui-kit'
import { idText, type Translate, type TravelUiKey } from './i18n'

/** What turns journal entries into text: the host names hexes and Oracle definitions. */
export interface JournalContext {
  t: Translate
  /** The UI's language, for what ui-kit says (a roll against a number); English if absent. */
  locale?: string
  /** Calendar day the trip started (shown as day 1). */
  startDay: number
  hexLabel: (hex: string) => string
  nameOf: (id: string) => string
  /** Name of one of the system's own actions (forage…). */
  actionName?: (id: string) => string
  /** Name of a kind of scene the system declares besides its fight (`scenes.<id>`). */
  sceneName?: (id: string) => string
  /** Name the system gives a check event, if any. */
  checkName?: (event: string) => string | undefined
  /** The system's calendar (the default one if absent). */
  calendar?: Calendar
  /** Name of a value results change: a supply or a stat, as the system names it. */
  valueName?: (key: string) => string
  /** Name of a terrain id (forest…). */
  terrainName?: (id: string) => string
  /** Name of a kind of connection (road, door…). */
  connectionName?: (id: string) => string
  /**
   * When an action of the system's own rolled nothing where it was taken: the system's
   * text for it (`nothing`), `''` if it has no checks at all (nothing to say), or
   * undefined for the generic text.
   */
  actionNothing?: (id: string) => string | undefined
  /**
   * The values of the day the system declares, by id with their names (`lost: 'Lost'`).
   */
  dayValues?: Record<string, string>
  /**
   * A member's value or condition in words (`characters.kael.values.health` → "Kael:
   * Health", `party.members.…` → everyone's, `acting.…` → whoever acts), when the system's
   * party is made of characters.
   */
  memberName?: (path: string) => string | undefined
  /** A condition gained or lost in the pack's words (`told:`), undefined when it has none. */
  conditionTold?: (path: string, gained: boolean) => string | undefined
  /** Whom a step's `by:` names, in words (`roles.guide` → "Guide"), undefined if not a role. */
  roleName?: (ref: string) => string | undefined
  /** A text of the system's own (a `say:`, a `pause:`) in the UI's language. */
  textOf?: (text: unknown) => string
  /** Name of one of the system's ways of travelling. */
  modeName?: (id: string) => string
  /** An action's parameter as a question (`ask:`), and one of its choices, in words. */
  paramName?: (action: string, param: string) => string
  choiceName?: (action: string, param: string, choice: string) => string
  /** A part of the calendar's day by its reference (`time.meals.supper`), in words. */
  partName?: (ref: string) => string | undefined
}

/** A text of the system's own as written: alone, or the first of its languages. */
const firstText = (text: unknown): string =>
  typeof text === 'string'
    ? text
    : typeof text === 'object' && text !== null
      ? String(Object.values(text)[0] ?? '')
      : ''

/** Whether an effect's path is about the party's characters. */
/** Whether an effect's path is about characters, or the world (factions, clocks): named apart. */
const isMemberPath = (path: string) =>
  MEMBER_PATH.test(path) || /^(factions\.[^.]+|world\.clocks)\./.test(path)

/** One pair of a condition that stopped something, as the engine tells it. */
interface FailedPair {
  path: string
  value: unknown
  op: string
  asked: unknown
  negated?: boolean
  /** The branches of one `any`, numbered alike: alternatives (see `@open-tabletop/conditions`). */
  either?: number
}

/** The facts a condition reads most, named for players (the rest by their path). */
const FACT_NAMES = new Set([
  'trip.marched',
  'trip.weather',
  'trip.mode',
  'trip.connections',
  'trip.crossing',
  'time.hour',
  'time.tags',
  'time.part',
  'time.season',
  'place.terrain',
  'place.danger',
  'place.tags',
  'place.region',
  'trip.day',
  'time.month',
  'time.weekday',
  'time.watch',
])

/** The yes-or-no facts, each said as a sentence ("the place is on water"), never by its key. */
const YES_NO_FACTS = new Set(['place.water', 'time.daylight', 'trip.arrived'])

/** The facts that are lists, said by what they have ("the place isn't tagged ferry"). */
const LIST_FACTS = new Set(['trip.connections', 'trip.crossing', 'time.tags', 'place.tags'])

/**
 * Which pairs of a condition stopped something, readably: "the hour is 21:00: it needs
 * under 20:00; By torchlight doesn't hold". Each by its fact's name (a stat, a supply or a
 * value of the day by the system's), what it read and what it asked.
 */
export function failedText(
  failed: readonly FailedPair[],
  {
    t,
    valueName,
    dayValues,
    terrainName,
    calendar,
    locale,
  }: Pick<JournalContext, 't' | 'valueName' | 'dayValues' | 'terrainName' | 'calendar' | 'locale'>,
): string {
  const full = (path: string) => FACT_PATHS[path] ?? path
  /** A tag of the day's parts, by the parts that have it ("the grey hour or night"). */
  const tagWords = (tag: string): string => {
    const names = (calendar?.divisions ?? []).flatMap((d) =>
      d.parts
        .filter((p) => p.tags.includes(tag))
        .map((p) => localize(p.name, locale ?? 'en', 'en') ?? p.id),
    )
    return names.length ? [...new Set(names)].join(t('why.or')) : tag
  }
  const nameOf = (path: string): string => {
    const p = full(path)
    const [, scope, id] = /^(party\.stats|party\.resources|today|yesterday)\.(.+)$/.exec(p) ?? []
    if (scope === 'today') return dayValues?.[id] ?? id
    if (scope === 'yesterday') return t('why.yesterday', { name: dayValues?.[id] ?? id })
    if (scope) return valueName?.(id) ?? id
    if (FACT_NAMES.has(p)) return t(`why.facts.${p.replace('.', '_')}` as TravelUiKey)
    // A value of the day written short (`lost`): by the system's name.
    if (dayValues?.[p]) return dayValues[p]
    return `\`${path}\``
  }
  const valueText = (path: string, v: unknown): string => {
    if (v === undefined || v === null) return t('why.nothing')
    if (Array.isArray(v))
      return v.length ? v.map((x) => valueText(path, x)).join(', ') : t('why.nothing')
    if (typeof v === 'boolean') return t(v ? 'why.yes' : 'why.no')
    if (typeof v === 'number' && full(path) === 'time.hour') {
      const minutes = Math.round(v * 60)
      return formatClock({ hour: Math.floor(minutes / 60), minute: minutes % 60 })
    }
    if (typeof v === 'string' && full(path) === 'place.terrain') return terrainName?.(v) ?? v
    if (typeof v === 'string' && full(path) === 'time.tags') return tagWords(v)
    if (typeof v === 'number' && full(path) === 'trip.marched') return durationText(v * 60)
    // Hours marched and the like, to two decimals at most (8.01, not 8.01111111111095).
    if (typeof v === 'number') return String(Math.round(v * 100) / 100)
    return String(v)
  }
  // Who acts is chosen in the trip: nobody yet, whatever else is asked beside it.
  if (failed.some((f) => f.path === 'acting' && f.op === 'exists')) return t('why.nobodyActing')
  // A list (tags, the ways taken) says what it has or lacks, never "is nothing, not ferry".
  const listText = (path: string, has: boolean, what: unknown): string => {
    const words = (Array.isArray(what) ? what : [what]).map((x) => valueText(path, x))
    const params = { name: nameOf(path), what: words.join(t('why.or')) }
    const fact = full(path)
    return LIST_FACTS.has(fact)
      ? t(`why.${has ? 'has' : 'lacks'}.${fact.replace('.', '_')}` as TravelUiKey, params)
      : t(has ? 'why.among' : 'why.notAmong', params)
  }
  const texts = failed.map(({ path, value, op, asked, negated }) => {
    const name = nameOf(path)
    if (
      (Array.isArray(value) || (value == null && LIST_FACTS.has(full(path)))) &&
      (op === 'eq' || op === 'in' || op === 'not')
    ) {
      // It fails lacking what's asked, or (under a `not`, or `not:` itself) having it.
      const has = !!negated !== (op === 'not')
      const list = Array.isArray(value) ? value : []
      const wanted = Array.isArray(asked) ? asked : [asked]
      return listText(path, has, has ? wanted.filter((x) => list.includes(x)) : asked)
    }
    // A yes-or-no value (a value of the day, a condition): whether it holds.
    if (op === 'eq' && typeof asked === 'boolean') {
      const holdsNow = negated ? asked : !asked
      const fact = full(path)
      if (YES_NO_FACTS.has(fact))
        return t(
          `why.${holdsNow ? 'holdsFact' : 'unsetFact'}.${fact.replace('.', '_')}` as TravelUiKey,
        )
      return t(holdsNow ? 'why.holds' : 'why.unset', { name })
    }
    const params = { name, value: valueText(path, value), asked: valueText(path, asked) }
    return negated ? t('why.is', params) : t(`why.op.${op}` as TravelUiKey, params)
  })
  // The branches of one `any` are alternatives: "… or …"; the rest each needed: "…; …".
  return texts
    .map((text, i) =>
      i === 0
        ? text
        : failed[i].either !== undefined && failed[i].either === failed[i - 1].either
          ? `${t('why.orElse')}${text}`
          : `; ${text}`,
    )
    .join('')
}

/** Why something can't be done now, in words ('' when the system simply has no such thing). */
export function whyText(
  because: Unavailable | EncounterUnavailable | FollowsUnavailable | undefined,
  context: Pick<JournalContext, 't' | 'dayValues' | 'memberName' | 'valueName' | 'terrainName'>,
): string {
  const { t, dayValues, memberName } = context
  if (!because || 'off' in because) return ''
  if ('follows' in because) return t('blocked.follows')
  if ('pending' in because) return t('blocked.pending')
  if ('held' in because) return t('blocked.held')
  if ('encounter' in because)
    return t(
      (
        {
          fight: 'blocked.fight',
          free: 'blocked.noFree',
          turn: 'blocked.notTurn',
          nobody: 'fight.nobody',
          standoff: 'blocked.standoff',
        } as const
      )[because.encounter],
    )
  // A member's condition: who has it, until it's cleared.
  if ('value' in because && because.who !== undefined)
    return t('blocked.member', {
      name:
        memberName?.(
          because.who === 'party'
            ? `party.conditions.${because.value}`
            : `characters.${because.who}.conditions.${because.value}`,
        ) ?? `${because.who}: ${because.value}`,
    })
  if ('value' in because)
    return t('blocked.value', {
      name: dayValues?.[because.value] ?? idText(t, `values.${because.value}`, because.value),
    })
  if ('once' in because) return t('blocked.once')
  if ('nothing' in because) return t('blocked.nothing')
  // Its rule, and which of its pairs stopped it.
  if ('failed' in because && because.failed?.length)
    return t('blocked.conditionWhy', { why: failedText(because.failed, context) })
  return t('blocked.condition')
}

const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`)

/**
 * What a check's result changed, for its journal line: "Food +2, Morale −1, lost for
 * today" (weather is left out: the result's text already says it).
 */
export const changesText = (
  value: Record<string, unknown>,
  context: Pick<JournalContext, 't' | 'valueName' | 'dayValues' | 'memberName'>,
): string => changeParts(value, context).join(', ')

/** What a result changed, each change apart: "Food +2", "Morale −1", "lost for today". */
export function changeParts(
  value: Record<string, unknown>,
  {
    t,
    valueName,
    dayValues,
    memberName,
  }: Pick<JournalContext, 't' | 'valueName' | 'dayValues' | 'memberName'>,
): string[] {
  // Effects are by path (party.stats.morale): named by the value's id, or as the party's
  // sheet and items and the characters' are (`party.values.food`, `acting.items.torch`).
  const id = (path: string) => path.replace(/^party\.stats\./, '').replace(/^party\./, '')
  const name = (path: string) =>
    isMemberPath(path)
      ? (memberName?.(path) ?? path)
      : (memberName?.(path) ??
        (valueName ? valueName(id(path)) : idText(t, `resources.${id(path)}`, id(path))))
  const parts = tripChanges(value)
    // Weather is told by the result; what a party without characters can't feel, not at all.
    .filter(([path]) => path !== 'weather' && (!isMemberPath(path) || !!memberName?.(path)))
    .flatMap(([path, change]) =>
      // A character's condition set, or cleared.
      change === 'true'
        ? [name(path)]
        : change === 'false'
          ? [t('journal.cleared', { name: name(path) })]
          : typeof change === 'number'
            ? change !== 0
              ? [`${name(path)} ${signed(change)}`]
              : []
            : typeof change === 'string' && change.startsWith('=')
              ? [`${name(path)} ${change}`]
              : [],
    )
  // Values of the day the result sets (lost…), by the system's name.
  for (const [id, name] of Object.entries(dayValues ?? {}))
    if (value[id] !== undefined && value[id] !== false && value[id] !== null) parts.push(name)
  return parts
}

/**
 * A check event for players: the name of what a step rolled (`named`, for `roll: table.x`),
 * the system's name for it, a known one, or the id made readable.
 */
export const eventName = (
  t: Translate,
  event: unknown,
  checkName?: JournalContext['checkName'],
  named?: unknown,
) =>
  (typeof named === 'string' ? named : undefined) ??
  checkName?.(String(event)) ??
  idText(t, `events.${String(event)}`, String(event))

/**
 * What an action that rolled nothing says (`actionNothing`): its own text (`nothing`, with
 * `{terrain}`), '' when no check is rolled at it (nothing to say), undefined for the generic.
 */
export function actionNothingOf(
  rules: TravelRules,
  id: string,
  locale: string,
): string | undefined {
  // Its checks: as it begins, or once its steps are done.
  const at = [ref('actions', id), doneOf(id)]
  if (!(rules.checks ?? []).some((c) => momentsOf(c.at).some((m) => at.includes(m)))) return ''
  return localize(availableActions(rules).all[id]?.nothing, locale, 'en')
}

/** One journal entry as a line of text in the UI language. */
export function entryText(e: JournalEntry, context: JournalContext) {
  const { t, startDay, hexLabel, nameOf, actionName, checkName } = context
  const d = (e.data ?? {}) as Record<string, unknown>
  const name = context.valueName ?? ((key: string) => idText(t, `resources.${key}`, key))
  const actionText = (id: string) => actionName?.(id) ?? idText(t, `actions.${id}`, id)
  const sceneText = (id: string) => context.sceneName?.(id) ?? id.replaceAll('-', ' ')
  switch (e.code) {
    case 'ACTION_TAKEN': {
      const id = String(d.action)
      const minutes = Number(d.minutes) || 0
      const done = minutes ? `${actionText(id)} (${durationText(minutes)})` : actionText(id)
      const changed =
        typeof d.effects === 'object' && d.effects !== null
          ? changesText({ effects: d.effects }, context)
          : ''
      // Taken by another than whoever acts (`by:`): by whose name.
      const whose = d.by !== undefined && d.name ? `${String(d.name)}: ` : ''
      const told = whose + (changed ? `${done} (${changed})` : done)
      if (d.checks !== 0) return told
      const own = context.actionNothing?.(id)
      // What it changed is what happened: the generic words are for an action that did nothing.
      if (own === '' || (own === undefined && changed)) return told
      const terrain =
        typeof d.terrain === 'string'
          ? (context.terrainName?.(d.terrain) ?? d.terrain.replaceAll('-', ' '))
          : hexLabel(String(d.place))
      const nothing = own
        ? own.replaceAll('{terrain}', terrain)
        : t('journal.actionNothing', { terrain })
      return `${told}: ${nothing}`
    }
    case 'ACTION_NOBODY': {
      const by = String(d.by)
      return t('journal.ACTION_NOBODY', {
        action: actionText(String(d.action)),
        who: context.roleName?.(by) ?? by,
      })
    }
    // Older journals: camp and rest had lines of their own.
    case 'CAMP_STARTED': {
      const camped = t('journal.CAMP_STARTED')
      const changed =
        typeof d.effects === 'object' && d.effects !== null
          ? changesText({ effects: d.effects }, context)
          : ''
      return changed ? `${camped} (${changed})` : camped
    }
    case 'RESTED': {
      const rested = t('journal.rested', { length: durationText(Number(d.minutes) || 0) })
      const changed =
        typeof d.effects === 'object' && d.effects !== null
          ? changesText({ effects: d.effects }, context)
          : ''
      return changed ? `${rested} (${changed})` : rested
    }
    // Older journals (supplies are an action's effects now).
    case 'SUPPLIES_USED': {
      const used = (d.used ?? {}) as Record<string, number>
      const left = (d.left ?? {}) as Record<string, number>
      const list = Object.entries(used)
        .map(([key, n]) => t('journal.used', { name: name(key), n, left: left[key] ?? 0 }))
        .join(', ')
      return t('journal.supplies', { list })
    }
    case 'FATIGUE_CHANGED': {
      const reason =
        d.reason === 'action'
          ? actionText(String(d.action))
          : t(`journal.fatigueReasons.${String(d.reason)}` as TravelUiKey)
      return t('journal.fatigue', {
        reason,
        change: signed(Number(d.change)),
        fatigue: Number(d.fatigue),
      })
    }
    case 'ORACLE_RESULT': {
      const line = `${eventName(t, d.event, checkName, d.named)}: ${e.text ?? '—'}`
      const value = d.value
      const changes =
        typeof value === 'object' && value !== null
          ? changesText(value as Record<string, unknown>, context)
          : ''
      return changes ? `${line} (${changes})` : line
    }
    case 'CHECK_EFFECTS': {
      const changed = changesText({ effects: d.effects }, context)
      return `${eventName(t, d.event, checkName, d.named)}${changed ? `: ${changed}` : ''}`
    }
    case 'ORACLE_ROLL':
      return `${nameOf(String(d.table))}: ${e.text ?? '—'}`
    case 'CHECK_NOTED':
      return eventName(t, d.event, checkName, d.named)
    // A check that would have stopped the trip, with the player's pauses skipped.
    case 'PAUSE_SKIPPED': {
      const name = eventName(t, d.event, checkName, d.named)
      const event = d.place
        ? t('journal.eventAt', { event: name, hex: hexLabel(String(d.place)) })
        : name
      return t('journal.pauseSkipped', { event })
    }
    // A check that waits for the player, and the place it came up in.
    case 'CHECK_PENDING':
    case 'CHECK_PAUSED':
    case 'CHECK_ASKS': {
      const key = { CHECK_PENDING: 'pending', CHECK_PAUSED: 'paused', CHECK_ASKS: 'asks' }[e.code]
      const name = eventName(t, d.event, checkName, d.named)
      const event = d.place
        ? t('journal.eventAt', { event: name, hex: hexLabel(String(d.place)) })
        : name
      return t(`journal.${key}` as TravelUiKey, { event })
    }
    // A roll of the player's waiting for its total (the trip's Rolls).
    case 'CHECK_YOURS': {
      const name = eventName(t, d.event, checkName, d.named)
      const event = d.place
        ? t('journal.eventAt', { event: name, hex: hexLabel(String(d.place)) })
        : name
      const who = d.name ? `${String(d.name)}: ` : ''
      // A choice in the middle of it (a defence as a foe attacks), not a roll.
      if (d.choice) return who + t('journal.yoursChoice', { event })
      return who + t('journal.yours', { event, dice: String(d.dice ?? '') })
    }
    // A die of an action's own steps the player rolls (**I roll everything**).
    case 'ACTION_YOURS': {
      const who = d.name ? `${String(d.name)}: ` : ''
      return (
        who +
        t('journal.yours', { event: actionText(String(d.action)), dice: String(d.dice ?? '') })
      )
    }
    // A roll of the last step rolled again (an action's `reroll:`): by whom, with what, and
    // how it came out then and now (given by hand, the player rolls it again).
    case 'ROLLED_AGAIN': {
      const who = d.name ? `${String(d.name)}: ` : ''
      const action = actionText(String(d.action))
      if (d.now === undefined)
        return who + t('journal.rolledAgainHand', { action, was: String(d.was ?? '') })
      return (
        who + t('journal.rolledAgain', { action, was: String(d.was ?? ''), now: String(d.now) })
      )
    }
    // A step's line of the system's own.
    // What a step says, and how the system tells an action taken (its `told:`, in a fight).
    case 'SAID':
    case 'ACTION_TOLD':
      return (context.textOf ?? firstText)(d.text)
    // A step that stops the trip for the player: what it says, or what it asks.
    case 'HELD': {
      const w = (d.waiting ?? {}) as { action?: string; text?: unknown; ask?: string }
      const action = actionText(String(w.action))
      if (w.ask)
        return t('journal.heldAsk', {
          action,
          question: context.paramName?.(String(w.action), w.ask) ?? w.ask,
        })
      if (w.text !== undefined)
        return t('journal.heldSays', { action, text: (context.textOf ?? firstText)(w.text) })
      return t('journal.held', { action })
    }
    case 'RESUMED': {
      const action = String(d.action)
      const ask = d.ask
      if (typeof ask === 'string' && d.none)
        return t('journal.chosenNone', { question: context.paramName?.(action, ask) ?? ask })
      // What the action changed once it went on, told after the answer.
      const changed =
        typeof d.effects === 'object' && d.effects !== null
          ? changesText({ effects: d.effects }, context)
          : ''
      const then = (line: string) => (changed ? `${line} (${changed})` : line)
      if (typeof ask === 'string')
        return then(
          t('journal.chosen', {
            question: context.paramName?.(action, ask) ?? ask,
            // Several chosen (`most:`), by name.
            choice: [d.choice]
              .flat()
              .map((c) => context.choiceName?.(action, ask, String(c)) ?? String(c))
              .join(', '),
          }),
        )
      return then(t('journal.resumed', { action: actionText(action) }))
    }
    case 'MODE_CHANGED':
      return t('journal.modeChanged', {
        mode: context.modeName?.(String(d.mode)) ?? String(d.mode).replaceAll('-', ' '),
      })
    case 'DISCOVERY_FAILED':
      return t('journal.discoveryFailed', { hex: hexLabel(String(d.hex)), error: e.text ?? '' })
    case 'CHECK_FAILED':
      return t('journal.failed', {
        event: eventName(t, d.event, checkName, d.named),
        error: e.text ?? '',
      })
    case 'PLACE_ENTERED': {
      // What the place is and how the party came in; older journals have neither.
      const what = [
        typeof d.terrain === 'string' &&
          (context.terrainName?.(d.terrain) ?? d.terrain.replaceAll('-', ' ')),
        typeof d.via === 'string' &&
          (context.connectionName?.(d.via) ?? d.via.replaceAll('-', ' ')),
      ].filter(Boolean)
      const hex = hexLabel(String(d.place))
      return what.length
        ? t('journal.enteredBy', { hex, what: what.join(', ') })
        : t('journal.entered', { hex })
    }
    case 'HEX_DISCOVERED':
      return t('journal.discovered', { hex: hexLabel(String(d.hex)), what: e.text ?? '—' })
    case 'PIECE_LAID':
      return t('journal.pieceLaid', { name: String(d.name) })
    case 'FORESEEN':
      return t('journal.foreseen', {
        check: eventName(t, d.event, context.checkName, d.named),
        what: e.text ?? '—',
      })
    case 'PIECE_NOT_LAID':
      return t('journal.pieceNotLaid')
    case 'DAY_STARTED':
      return t('journal.day', { day: Number(d.day) - startDay + 1 })
    case 'TIME_SKIPPED':
      return t('journal.timeSkipped', {
        time: Number(d.days)
          ? t('journal.timeSkippedDays', { n: Number(d.days) })
          : durationText(Number(d.minutes)),
      })
    case 'ROUTE_BLOCKED':
      return d.to === undefined
        ? t('journal.ROUTE_BLOCKED')
        : t('journal.routeBlockedAt', { hex: hexLabel(String(d.to)) })
    case 'LIMIT_REACHED': {
      const path = String(d.path)
      const key = path.replace(/^party\.(stats|resources)\./, '')
      return t(d.limit === 'max' ? 'journal.limitMax' : 'journal.limitMin', {
        name: isMemberPath(path)
          ? (context.memberName?.(path) ?? path)
          : (context.memberName?.(path) ?? name(key)),
        value: Number(d.value),
      })
    }
    // Older journals: a day of supplies eaten, or one running out.
    case 'RESOURCE_DEPLETED':
      return t('journal.depleted', { resource: name(String(d.resource)) })
    case 'WAIT': {
      const until = Number(d.until)
      const parts = (context.calendar ?? defaultCalendar).describe(until)
      return t('journal.wait', { day: parts.day - startDay + 1, clock: formatClock(parts) })
    }
    case 'HALT_WITHOUT':
      return t('journal.haltWithout', {
        action: actionText(String(d.action)),
        why: whyText(d.because as Unavailable | undefined, context).replace(/\.$/, ''),
      })
    // Older journals: a night that passed without the night's action.
    case 'NIGHT_WITHOUT':
      return t('journal.nightWithout', {
        action: actionText(String(d.action)),
        // Inside brackets: without its full stop.
        why: whyText(d.because as Unavailable | undefined, context).replace(/\.$/, ''),
      })
    // Older journals: a wait stopped at a night that couldn't be camped.
    case 'TRAVEL_STOPPED':
      if (d.reason === 'camp')
        return t('stop.camp', {
          // Older entries didn't say which action: it was camp.
          action: actionText(String(d.action ?? 'camp')),
          why: whyText(d.because as Unavailable | undefined, context).replace(/\.$/, ''),
        })
      // A member's condition that blocks travel: who has it.
      if (d.reason === 'value' && typeof d.who === 'string')
        return t('stop.member', {
          name:
            context.memberName?.(`characters.${d.who}.conditions.${String(d.value)}`) ??
            `${d.who}: ${String(d.value)}`,
        })
      // A moving action whose conditions stopped holding: which.
      if (d.reason === 'conditions') {
        const because = d.because as { failed?: FailedPair[] } | undefined
        return because?.failed?.length
          ? t('stop.conditionsWhy', {
              action: actionText(String(d.action)),
              why: failedText(because.failed, context),
            })
          : t('stop.conditions', { action: actionText(String(d.action)) })
      }
      // A value that leaves the way of travelling behind: another way can go on.
      if (d.reason === 'value' && typeof d.mode === 'string')
        return t('stop.mode', {
          name:
            context.dayValues?.[String(d.value)] ?? idText(t, `values.${d.value}`, String(d.value)),
          mode: context.modeName?.(d.mode) ?? d.mode.replaceAll('-', ' '),
        })
      if (d.reason === 'value')
        return t('stop.value', {
          name:
            context.dayValues?.[String(d.value)] ?? idText(t, `values.${d.value}`, String(d.value)),
        })
      return t(`stop.${String(d.reason)}` as TravelUiKey)
    case 'NOBODY_ACTING':
      return t('journal.nobodyActing', {
        name: context.memberName?.(String(d.path)) ?? String(d.path),
      })
    case 'REACTED':
      // The member by name: what the namer says of one of theirs, before its colon.
      return t('journal.reacted', {
        name:
          context.memberName?.(`characters.${String(d.who)}.values.x`)?.replace(/: .*$/, '') ??
          String(d.who),
      })
    case 'REACTIONS_LOOP':
      return t('journal.reactionsLoop')
    case 'NOT_WRITABLE':
      return t('journal.notWritable', {
        name: context.memberName?.(String(d.path)) ?? String(d.path),
      })
    case 'SHARED': {
      // Who gave (or took) how many: "Rations, shared out: Kael −2, Brenna −1".
      const moved = (d.moved ?? {}) as Record<string, number>
      const item = String(d.path).replace(/^party\.items\./, '')
      const who = (id: string) =>
        context.memberName?.(`characters.${id}.items.${item}`)?.replace(/: .*$/, '') ?? id
      return t('journal.shared', {
        name: context.memberName?.(String(d.path)) ?? item,
        list: Object.entries(moved)
          .map(([id, n]) => `${who(id)} ${signed(n)}`)
          .join(', '),
      })
    }
    case 'ITEM_SPENT':
      return t('journal.itemSpent', {
        name: context.memberName?.(String(d.path)) ?? String(d.path),
      })
    case 'UNKNOWN_ITEM':
      return t('journal.unknownItem', {
        name: context.memberName?.(String(d.path)) ?? String(d.path),
      })
    // Given by hand (an effect) without what its entry needs: given all the same.
    case 'ITEM_NEEDS_UNMET':
      return t('journal.itemNeedsUnmet', {
        name: context.memberName?.(String(d.path)) ?? String(d.path),
      })
    // Older trips' journals: what had no room was carried in no place.
    case 'ITEM_NO_ROOM':
      return t('journal.itemNoRoom', {
        name: context.memberName?.(String(d.path)) ?? String(d.path),
      })
    // One held unknown, known now: what it was held as, and what it is.
    case 'ITEM_IDENTIFIED': {
      const path = String(d.path)
      return t('journal.itemIdentified', {
        held: context.memberName?.(`${path}.unknown`) ?? path,
        name: context.memberName?.(path)?.replace(/^.*?: /, '') ?? path,
      })
    }
    // Its own tags changed by an effect: those it gained (+) and lost (−).
    case 'ITEM_TAGGED': {
      const words = (list: unknown, sign: string) =>
        (Array.isArray(list) ? list : []).map((tag) => `${sign}${String(tag)}`)
      return t('journal.itemTagged', {
        name: context.memberName?.(String(d.path)) ?? String(d.path),
        list: [...words(d.added, '+'), ...words(d.removed, '−')].join(', '),
      })
    }
    case 'ITEM_LEFT':
    case 'ITEM_LOOSE':
      return t(e.code === 'ITEM_LEFT' ? 'journal.itemLeft' : 'journal.itemLoose', {
        name: context.memberName?.(String(d.path)) ?? String(d.path),
        count: String(d.count ?? 1),
      })
    case 'NOTE':
      return e.text ?? ''
    case 'MEMBER_ADVANCED':
      return t('journal.memberAdvanced', {
        name: String(d.name ?? ''),
        what: String(d.what ?? ''),
      })
    case 'MEMBER_LEFT':
      return t('journal.memberLeft', { name: String(d.name ?? '') })
    // Those present: copies of a system's templates that came or left.
    case 'PRESENT_CAME':
      return t('journal.presentCame', {
        names: Array.isArray(d.names) ? d.names.join(', ') : '',
      })
    case 'PRESENT_LEFT': {
      const name = String(d.name ?? d.id ?? '')
      if (d.because === 'condition')
        return t('journal.presentLeftCondition', {
          name,
          condition: String(d.conditionName ?? d.condition ?? '').replaceAll('-', ' '),
        })
      return t(
        d.because === 'behind'
          ? 'journal.presentLeftBehind'
          : d.because === 'hand'
            ? 'journal.presentLeftHand'
            : 'journal.presentLeft',
        { name },
      )
    }
    case 'PRESENT_SIDED':
      return t(d.side === 'party' ? 'journal.presentWonOver' : 'journal.presentTurned', {
        name: String(d.name ?? d.id ?? ''),
      })
    case 'PRESENT_FOLLOWED':
      return t('journal.presentFollowed', {
        names: Array.isArray(d.names) ? d.names.join(', ') : '',
      })
    case 'PRESENT_MOVED':
      return t('journal.presentMoved', {
        name: String(d.name ?? d.id ?? ''),
        hex: hexLabel(String(d.at)),
      })
    case 'UNKNOWN_TEMPLATE':
      return t('journal.unknownTemplate', { name: String(d.template ?? '') })
    // A place made on the party's place (`place.pois.<template>`): on a map, written into it.
    case 'PLACE_MADE':
      return t('journal.placeMade', {
        name: String(d.name ?? ''),
        what: typeof d.description === 'string' && d.description ? ` — ${d.description}` : '',
      })
    // The trip went on in another map (into a sub-map, or out of it): a host with maps says so.
    case 'MAP_ENTERED':
      return t('journal.mapEntered', { name: String(d.name || d.map || '') })
    case 'UNKNOWN_PLACE':
      return t('journal.unknownPlace', { name: String(d.template ?? '') })
    // A way into a new map from the party's place (`place.ways.<kind>`): on a map, made there.
    case 'WAY_MADE':
      return t('journal.wayMade', {
        kind:
          context.connectionName?.(String(d.kind ?? '')) ??
          String(d.kind ?? '').replaceAll('-', ' '),
      })
    // A fight in turns (docs/conflicts.md): its start, each round and turn, its end.
    // Another kind of scene (`scenes.<id>`: a chase) by its name; the fight as a fight.
    case 'ENCOUNTER_STARTED':
      return d.scene !== undefined
        ? t('journal.sceneStarted', { name: sceneText(String(d.scene)) })
        : t('journal.encounterStarted')
    case 'ENCOUNTER_NOBODY':
      return t(d.waits ? 'fight.nobody' : 'journal.encounterNobody')
    case 'ENCOUNTER_ROUND':
      return t('journal.encounterRound', { round: Number(d.round ?? 1) })
    case 'ENCOUNTER_TURN':
      // A foe's, with whom it aims at (the system's `encounter.aim`).
      if (d.target !== undefined)
        return t('journal.encounterTurnAims', {
          name: String(d.name || d.id || ''),
          // The party played as a whole is named, never by its id.
          target: String(
            d.targetName || (d.target === PARTY_ID ? t('fight.thePartyInline') : d.target),
          ),
        })
      return d.name || d.id !== PARTY_ID
        ? t('journal.encounterTurn', { name: String(d.name || d.id || '') })
        : t('journal.encounterPartyTurn')
    // What the player does in a fight with no turns.
    case 'ENCOUNTER_MOVE':
      return t('journal.encounterMove', {
        name: String(d.name || d.id || ''),
        action: actionText(String(d.action ?? '')),
      })
    // A foe's turn waiting for the player to roll its table (journals before the trip's Rolls).
    case 'ENCOUNTER_ROLLS':
      return t('journal.encounterRolls', {
        name: String(d.name || d.id || ''),
        table: nameOf(String(d.table ?? '')),
      })
    // A turn lost (the system's `encounter.skip`).
    case 'ENCOUNTER_SKIPPED':
      return t('journal.encounterSkipped', { name: String(d.name || d.id || '') })
    case 'ENCOUNTER_ENDED':
      if (d.scene !== undefined) {
        const name = sceneText(String(d.scene))
        return d.rounds
          ? t('journal.sceneEnded', { name, rounds: Number(d.rounds) })
          : t('journal.sceneEndedNoTurns', { name })
      }
      return d.rounds
        ? t('journal.encounterEnded', { rounds: Number(d.rounds) })
        : t('journal.encounterEndedNoTurns')
    // A value of the connection the step takes changed in play (a door opened).
    case 'CONNECTION_CHANGED':
      return t('journal.connectionChanged', {
        name: String(d.name ?? '').replaceAll('-', ' '),
        key: String(d.key ?? ''),
        value: String(d.value ?? ''),
      })
    case 'ROSTER_UPDATED':
      return t('journal.rosterUpdated', {
        names: Array.isArray(d.names) ? d.names.join(', ') : '',
      })
    case 'WORLD_EVENT':
      return t('journal.worldEvent', { name: e.text ?? '' })
    case 'HOLIDAY':
      return t('journal.holiday', { name: e.text ?? '' })
    case 'CLOCK_FILLED':
      return t('journal.clockFilled', { name: e.text ?? '' })
    // A world turn the host played (what the factions did), or none to play.
    case 'WORLD_TURN':
      return e.text ? t('journal.worldTurn', { what: e.text }) : t('journal.worldTurnNone')
    // A step that asked the world to turn (`do: world.turn`).
    case 'WORLD_DO':
      return t('journal.worldDo', { action: actionText(String(d.action)) })
    // The journal's detail: what happened behind.
    case 'ROLLED': {
      const rolls = Array.isArray(d.rolls) ? (d.rolls as RolledNode[]) : []
      return t('journal.rolled', {
        event: eventName(t, d.check, checkName, d.named),
        // The row it fell on is the result's line after it, in words: never its id here.
        rolls: rolls
          .map((r) => {
            const dice = r.dice.length ? `: ${r.dice.join(', ')}` : ''
            const hand = r.byHand
              ? ` ${t('journal.byHand')}`
              : r.preset
                ? ` ${t('journal.preset')}`
                : ''
            const against = r.against ? ` (${againstLine(r.against, context.locale ?? 'en')})` : ''
            return `${nameOf(r.source)}${dice}${hand}${against}`
          })
          .join('; '),
      })
    }
    case 'WEATHER_ROLLED': {
      const weather = String(d.weather).replaceAll('-', ' ')
      const how =
        typeof d.total === 'number'
          ? t('journal.weatherFlower', {
              total: d.total,
              move: t(`journal.moves.${String(d.move)}` as TravelUiKey),
            })
          : typeof d.from === 'string'
            ? t('journal.weatherFrom', { from: d.from.replaceAll('-', ' ') })
            : t('journal.weatherStart')
      return t('journal.weatherRolled', {
        event: eventName(t, d.check, checkName, d.named),
        how,
        weather,
      })
    }
    case 'CHANGED': {
      const path = String(d.path)
      const key = path.replace(/^party\.(stats|resources)\./, '')
      const who = context.memberName?.(path) ?? (isMemberPath(path) ? path : name(key))
      // A condition set or cleared (0 and 1), as a sentence: _Kael: now Restrained_.
      if (/\.conditions\./.test(path)) {
        const told = context.conditionTold?.(path, !!Number(d.to))
        if (told) return told
        const at = who.lastIndexOf(': ')
        const [whom, condition] = at < 0 ? ['', who] : [who.slice(0, at), who.slice(at + 2)]
        const key = Number(d.to) ? 'conditionSet' : 'conditionCleared'
        return whom
          ? t(`journal.${key}`, { who: whom, condition })
          : t(`journal.${key}Alone`, { condition })
      }
      return t('journal.changed', { name: who, from: Number(d.from), to: Number(d.to) })
    }
    case 'CHECK_SKIPPED': {
      const failed = Array.isArray(d.failed) ? (d.failed as FailedPair[]) : []
      return t('journal.skipped', {
        event: eventName(t, d.check, checkName, d.named),
        why: failed.length
          ? failedText(failed, context)
          : t(`journal.skippedBy.${d.condition === 'unless' ? 'unless' : 'when'}`),
      })
    }
    case 'MOMENT_REACHED':
      return t('journal.moment', { moment: momentText(String(d.at), context) })
    case 'ROUTE_PLANNED':
      return t('journal.route', { hex: hexLabel(String(d.to)), hexes: Number(d.places) })
    default:
      return idText(t, `journal.${e.code}`, e.code)
  }
}

/**
 * A moment of the day, in words: a part of the calendar's day by its name, an action
 * taken or done, a check resolved, entering a hex, the day's end, or a clock as it's written.
 */
export function momentText(
  at: string,
  {
    t,
    actionName,
    partName,
    checkName,
  }: Pick<JournalContext, 't' | 'actionName' | 'partName' | 'checkName'>,
): string {
  if (at === PLACE_ENTER) return t('journal.moments.hexEnter')
  if (at === DAY_END) return t('journal.moments.dayEnd')
  const named = (action: string) => actionName?.(action) ?? idText(t, `actions.${action}`, action)
  const done = /^actions\.([^.]+)\.done$/.exec(at)?.[1]
  if (done) return t('journal.moments.done', { action: named(done) })
  const action = /^actions\.([^.]+)$/.exec(at)?.[1]
  if (action) return t('journal.moments.action', { action: named(action) })
  const check = /^checks\.(.+)$/.exec(at)?.[1]
  if (check) return t('journal.moments.check', { check: checkName?.(check) ?? check })
  // A moment written as a condition: it just turned true.
  if (isReactionMoment(at)) return t('journal.moments.reaction')
  const fight = /^encounter\.(start|round|turn|end)$/.exec(at)?.[1]
  if (fight) return t(`journal.moments.encounter.${fight as 'start'}`)
  if (at === PRESENT_LEAVE) return t('journal.moments.presentLeave')
  if (at === 'world.turn') return t('journal.moments.worldTurn')
  const clock = /^world\.clocks\.(.+)\.full$/.exec(at)?.[1]
  if (clock) return t('journal.moments.clockFull', { clock: clock.replaceAll('-', ' ') })
  return partName?.(at) ?? at
}

/** What a journal shows: up to a level, of some topics, with a text in its lines. */
export interface JournalFilter {
  level: JournalLevel
  /** None: every topic. */
  topics?: readonly JournalTopic[]
  /** Words its lines must have (any case); empty: any line. */
  search?: string
}

/** The entries a filter lets through, in their order. */
export function filterJournal(
  journal: readonly JournalEntry[],
  filter: JournalFilter,
  context: JournalContext,
): JournalEntry[] {
  const words = (filter.search ?? '').trim().toLocaleLowerCase()
  return journal.filter(
    (e) =>
      shownAt(e, filter) && (!words || entryText(e, context).toLocaleLowerCase().includes(words)),
  )
}

/** The trip day an entry belongs to (1 = the day the trip started). */
export const tripDay = (e: JournalEntry, startDay: number, calendar: Calendar = defaultCalendar) =>
  calendar.describe(e.time).day - startDay + 1

/**
 * Entries by game time, oldest first. The journal is in the order lines were written, and a
 * line can be stamped earlier than the one before it: an action's own line, or a camp's that
 * ends in a new day, says when it began.
 */
export const inTimeOrder = (entries: readonly JournalEntry[]): JournalEntry[] =>
  [...entries].sort((a, b) => a.time - b.time)

/** Entries grouped by day ("Day N" headers), newest first; `limit` keeps the latest lines. */
export function journalByDay(
  entries: readonly JournalEntry[],
  startDay: number,
  calendar: Calendar = defaultCalendar,
  limit = Infinity,
): { day: number; entries: JournalEntry[] }[] {
  const groups: { day: number; entries: JournalEntry[] }[] = []
  for (const entry of inTimeOrder(entries).reverse().slice(0, limit)) {
    const day = tripDay(entry, startDay, calendar)
    if (groups.at(-1)?.day !== day) groups.push({ day, entries: [] })
    groups.at(-1)!.entries.push(entry)
  }
  return groups
}

export const entryClock = (e: JournalEntry, calendar: Calendar = defaultCalendar) =>
  formatClock(calendar.describe(e.time))

/**
 * The whole journal as Markdown, oldest first, a heading per day: for notes apps
 * (SilverBullet, Obsidian…) or to print. Day-start lines are left out (the heading says it).
 */
export function journalMarkdown(
  journal: readonly JournalEntry[],
  context: JournalContext,
  title: string,
): string {
  const lines = [`# ${title}`]
  let day: number | undefined
  for (const entry of inTimeOrder(journal)) {
    if (entry.code === 'DAY_STARTED') continue
    const today = tripDay(entry, context.startDay, context.calendar)
    if (today !== day) {
      day = today
      lines.push('', `## ${context.t('journalDay', { day })}`, '')
    }
    const text = entryText(entry, context).replace(/\s*\n\s*/g, ' ')
    lines.push(
      `- **${entryClock(entry, context.calendar)}** ${entry.source === 'user' ? `_${text}_` : text}`,
    )
  }
  return `${lines.join('\n')}\n`
}
