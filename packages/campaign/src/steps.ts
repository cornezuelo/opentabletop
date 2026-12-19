import { withRandom, type OracleEngine } from '@open-tabletop/oracle-engine'
import {
  drawnAgain,
  mathRandom,
  recorded,
  replayed,
  type RandomSource,
} from '@open-tabletop/random'
import {
  stepRolls,
  type DicePicked,
  type RollOffer,
  type RollAgain,
  type StepRoll,
  type StepRolls,
  type SessionState,
  type TripAction,
} from '@open-tabletop/session'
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
  /** How it's played again, to roll one of its rolls again (`reroll:`); kept with it. */
  replay?: Replay
}

/** What rolling again costs (session's `rolledAgain`), paid again each time the step is replayed. */
export type Paid = Extract<TripAction, { type: 'rolledAgain' }>

/** What a step drew, by where it drew it (`trip`, `tables`, `world`, a check's roll), in order. */
export type Tape = Record<string, number[]>

/** How a host plays one of its steps again, from where it began. */
export interface Replay {
  /** What it drew as it was last played: given back as it's played again. */
  tape: Tape
  /** Plays it as it was played (the host put the trip back as it began). */
  play: () => void
  /** Its rolls rolled again so far, each with what was paid for it, in order. */
  again: { roll: RollAgain; paid: Paid }[]
}

/**
 * The randomness of a step being played, or played again: what each part of it rolls with,
 * drawn from the host's (`base`) and kept (`tape`). Played again, each part is given what it
 * drew before, in order, and the host's after it; the roll rolled again (`again`) is given
 * the host's anew, for the dice it says.
 */
export interface Playing {
  rolls: StepRolls
  /** The trip's own (the weather, what's discovered). */
  random: RandomSource
  /** The Oracle's, for what rolls with no randomness of its own (a check has its own). */
  tables: RandomSource
  /** The campaign's world's (its reactions and turns). */
  world: RandomSource
  /** What it drew, as it draws it: how it's played again. */
  tape: Tape
}

/**
 * A step's randomness: new (nothing kept), or played again as `kept` drew, with `again`
 * rolled anew. `base` is where new values come from (the host's, `Math.random` by default).
 */
export function playingWith(
  kept?: Tape,
  again?: RollAgain,
  base: RandomSource = mathRandom(),
): Playing {
  const tape: Tape = {}
  const streams = new Map<string, RandomSource>()
  /** One part's randomness, the same object each time it's asked for in this playing. */
  const stream = (name: string, made?: (before: RandomSource) => RandomSource) => {
    let source = streams.get(name)
    if (!source) {
      const before = replayed(kept?.[name], base)
      source = recorded(made ? made(before) : before, (tape[name] = []))
      streams.set(name, source)
    }
    return source
  }
  return {
    rolls: {
      check: (seed) => ({
        random: stream(`check:${seed}`),
        rolling: (n) => {
          // The roll rolled again, or another of the same check's picked with it.
          const picked =
            again?.check !== seed
              ? undefined
              : again.roll === n
                ? { dice: again.dice }
                : again.with?.find((w) => w.roll === n)
          return stream(
            `check:${seed}#${n}`,
            picked ? (before) => drawnAgain(before, base, picked.dice) : undefined,
          )
        },
      }),
      again: (seed) => again?.check === seed,
    },
    random: stream('trip'),
    tables: stream('tables'),
    world: stream('world'),
    tape,
  }
}

/** The Oracle as a step plays it: its tables rolled with the step's randomness, if playing one. */
export const oracleOf = (oracle: OracleEngine, playing: Playing | undefined): OracleEngine =>
  playing ? withRandom(oracle, playing.tables) : oracle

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
  replay?: Replay,
): StepPlayed<H>[] {
  if (sameTrip(before.session, after.session)) return [...steps]
  return [...steps, { before, after, ...(replay && { replay }) }].slice(-STEPS_KEPT)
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

/**
 * The rolls of a trip's last step the player may roll again (session's `stepRolls`): none if
 * it can't be played again, or the trip changed since.
 */
export function lastRolls<H>(step: StepPlayed<H> | undefined, now: SessionState): StepRoll[] {
  if (!step?.replay || !stillStands(step, now)) return []
  // The checks it answered (a roll the player gave): the last one given may be given again.
  const answered = new Set((step.before.session.yours ?? []).flatMap((y) => y.seed ?? []))
  return stepRolls(now, step.before.session.nextEntry, answered)
}

/** A roll's total as it came, by its check's seed and its number (`RollAgain`), if it's there. */
export function totalOf(
  session: SessionState,
  since: number,
  roll: Pick<RollAgain, 'check' | 'roll'>,
): number | undefined {
  return stepRolls(session, since).find((r) => r.check === roll.check && r.roll === roll.roll)
    ?.result.total
}

/**
 * What rolling one of the last step's rolls again is (`offer`, the player's pick): the roll
 * rolled again, with the dice picked (`picked`, of its check's rolls: its own and any others
 * of the same check), and what the action that does it costs (`paid`), naming every roll.
 */
export function againOf(
  offer: RollOffer,
  picked?: readonly DicePicked[],
): {
  roll: RollAgain
  paid: Paid
} {
  const { check, roll: n } = offer.roll
  const own = picked?.find((p) => p.roll === n)
  const others = (picked ?? []).filter((p) => p.roll !== n)
  return {
    roll: {
      check,
      roll: n,
      ...(picked && { dice: own?.dice ?? [] }),
      ...(others.length && { with: others.map((o) => ({ ...o })) }),
    },
    paid: {
      type: 'rolledAgain',
      id: offer.action,
      ...(offer.who !== undefined && { who: offer.who }),
      was: offer.roll.result.total,
      what: offer.roll.result.label ?? offer.roll.source,
      check,
      roll: n,
      ...(others.length && { also: others.map((o) => o.roll) }),
    },
  }
}

/** What a host does to play a step again (`playAgain`). */
export interface ReplayHost {
  /** The trip, its campaign and the host's own put back as the step began (its lines out of the campaign's journal). */
  putBack: () => Promise<void>
  /** Plays with the step's randomness (`playingWith`), rolled again where it says. */
  playing: (playing: Playing, play: () => void) => void
  /** Plays one action of the trip (what was paid). */
  step: (action: TripAction) => void
  /** The trip as it stands. */
  now: () => SessionState | undefined
  /** Where new randomness comes from (`Math.random` by default). */
  base?: RandomSource
}

/**
 * The last step played again from where it began with one more of its rolls rolled again
 * (`again`), every one rolled again before still so, what each gives the roll before it (an
 * add), and what each cost paid again after it, with the roll as it was and is now. Returns how it's played again from then on.
 */
export async function playAgain<H>(
  step: StepPlayed<H>,
  again: { roll: RollAgain; paid: Paid },
  host: ReplayHost,
): Promise<Replay | undefined> {
  const replay = step.replay
  if (!replay) return undefined
  await host.putBack()
  const since = step.before.session.nextEntry
  let paid = again.paid
  // Every roll rolled again before is in what it drew last: only the new one is rolled anew.
  const playing = playingWith(replay.tape, again.roll, host.base)
  host.playing(playing, () => {
    // What each gives the roll played again (an action's steps before its `reroll:`), first.
    for (const each of [...replay.again.map((a) => a.paid), again.paid])
      host.step({ ...each, before: true })
    replay.play()
    // Each paid again as it was (the roll as it came out then), the new one with the roll now.
    for (const before of replay.again) host.step(before.paid)
    const now = host.now()
    const total = now && totalOf(now, since, again.roll)
    if (total !== undefined) paid = { ...paid, now: total }
    host.step(paid)
  })
  return { ...replay, tape: playing.tape, again: [...replay.again, { roll: again.roll, paid }] }
}
