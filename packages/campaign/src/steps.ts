import type { SessionState } from '@open-tabletop/session'
import type { Campaign } from './types'

/**
 * A trip's last steps, to take them back (**Undo step**): each keeps the trip and its
 * campaign as they stood before it and as it left them. It's the player's tool, no game's
 * rule (docs/rerolls.md §6). Hosts keep the list while the page is open; `host` is what else
 * a step changed of theirs (Map's cells, Travel's way), for them to put back.
 */
export interface StepPlayed<H = undefined> {
  before: Standing<H>
  after: Standing<H>
}

/** A trip and its campaign at one moment. */
export interface Standing<H = undefined> {
  session: SessionState
  campaign?: Campaign
  host: H
}

/** How many of a trip's last steps can be undone. */
export const STEPS_KEPT = 20

/** What play changes of a campaign; the rest (its name, its system…) no step touches. */
const PLAYED = [
  'world',
  'worldWeather',
  'factions',
  'oracle',
  'playing',
  'mapSheets',
  'placeSheets',
  'moments',
  'reactions',
  'waiting',
] as const satisfies readonly (keyof Campaign)[]

/**
 * How the trip is played, not what happens in it: the player's choices, kept as they are now
 * when a step is undone, and no step of their own when changed by hand.
 */
const CHOICES = [
  'rolls',
  'askRolls',
  'askShare',
  'skipPauses',
  'rollWay',
  'choosesForMe',
  'foesAtOnce',
] as const satisfies readonly (keyof SessionState)[]

/**
 * What changes with nothing done on the trip: who acts, the number of its next line (it goes
 * on past those undone), and what the rules last saw, noted as any change settles.
 */
const UNSEEN = [
  'acting',
  'nextEntry',
  'lastStep',
  'reactions',
  'watched',
] as const satisfies readonly (keyof SessionState)[]

/** Whether two plain values hold the same. */
export const sameData = (a: unknown, b: unknown): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b)

/** A trip as the player sees it change, its journal as its length alone. */
function bare(s: SessionState): unknown {
  const { journal, ...rest } = s as SessionState & Record<string, unknown>
  for (const key of [...CHOICES, ...UNSEEN]) delete (rest as Record<string, unknown>)[key]
  return { ...rest, journal: journal.length }
}

/** Whether a trip is as it was, but for the player's choices and who acts. */
const sameTrip = (a: SessionState, b: SessionState): boolean =>
  a === b || sameData(bare(a), bare(b))

/**
 * A campaign as a step keeps it: its own copy of the list of its parts, as a host may put a
 * new part in the campaign it has open.
 */
export const standing = <H>(
  session: SessionState,
  campaign: Campaign | undefined,
  host: H,
): Standing<H> => ({ session, ...(campaign && { campaign: { ...campaign } }), host })

/** The steps with one more, the oldest forgotten past `STEPS_KEPT`; none if the trip is as it was. */
export function withStep<H>(
  steps: readonly StepPlayed<H>[],
  before: Standing<H>,
  after: Standing<H>,
): StepPlayed<H>[] {
  if (sameTrip(before.session, after.session)) return [...steps]
  return [...steps, { before, after }].slice(-STEPS_KEPT)
}

/**
 * Whether the trip is still as its last step left it. Changed by anything else since (the
 * roster, another window), undoing the step would lose that too: it can't be undone.
 */
export const stillStands = <H>(step: StepPlayed<H>, now: SessionState): boolean =>
  sameTrip(step.after.session, now)

/** The trip before its last step; its journal's numbers go on, so no line repeats one undone. */
export function tripBefore<H>(step: StepPlayed<H>, now: SessionState): SessionState {
  const out: SessionState = { ...step.before.session, nextEntry: now.nextEntry }
  for (const key of CHOICES)
    if (now[key] === undefined) delete out[key]
    else (out as unknown as Record<string, unknown>)[key] = now[key]
  return out
}

/**
 * The campaign before its trip's last step: each part that step changed goes back, unless
 * something else changed it since (a table rolled by hand, another window), which stays.
 */
export function campaignBefore<H>(step: StepPlayed<H>, now: Campaign): Campaign {
  const { before, after } = { before: step.before.campaign, after: step.after.campaign }
  if (!before || !after || now.id !== before.id) return now
  const out: Campaign = { ...now }
  for (const part of PLAYED) {
    if (sameData(before[part], after[part]) || !sameData(now[part], after[part])) continue
    if (before[part] === undefined) delete out[part]
    else (out as unknown as Record<string, unknown>)[part] = before[part]
  }
  return out
}

/**
 * Whether a step changed the campaign's world, shared with its other maps and trips: its
 * factions, its clocks, what's scheduled or its timeline (time alone, the trip's own, doesn't
 * count). Undoing it asks first.
 */
export function changedWorld<H>(step: StepPlayed<H>): boolean {
  const { before, after } = { before: step.before.campaign, after: step.after.campaign }
  if (!before || !after) return false
  const still = (c: Campaign) => [c.factions, c.waiting, c.world && { ...c.world, time: 0 }]
  return !sameData(still(before), still(after))
}
