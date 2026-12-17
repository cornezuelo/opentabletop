import type { HexKey } from '@open-tabletop/hex'
import type { HexMap } from '@open-tabletop/map'
import {
  campaignBefore,
  changedWorld,
  lastRolls,
  playAgain,
  playingWith,
  sameData,
  standing,
  stillStands,
  tripBefore,
  withStep,
  type Paid,
  type Playing,
  type Standing,
  type StepPlayed,
} from '@open-tabletop/campaign'
import type { RollOffer, SessionState, StepRoll, TripAction } from '@open-tabletop/session'
import { pacing, takeFromJournal, translator } from '@open-tabletop/travel-ui'
import { confirmAction, showToast } from '@open-tabletop/ui-kit'
import { getLocale } from '../i18n/index.svelte'
import { editor } from '../store/editor.svelte'

/**
 * The last steps of the open map's trip, to undo them (**Undo step**) while the page is open:
 * each with what it changed of the trip, its campaign and the map (the cells it discovered,
 * the pieces it laid, the trail, where the party stands).
 */

const t = translator(getLocale)

/** What a step may change of the map. */
interface OfMap {
  hexes: HexMap['hexes']
  terrains: HexMap['terrains']
  regions: HexMap['regions']
  connections: HexMap['connections']
  pieces: HexMap['pieces']
  territories: HexMap['territories']
  trail: HexKey[]
  party?: HexKey
}

/** The parts replaced whole as they change: put back whole too. */
const WHOLE = ['terrains', 'regions', 'connections', 'pieces', 'territories'] as const

let state = $state.raw<{ map: string; steps: StepPlayed<OfMap>[] }>({ map: '', steps: [] })
let recording = false
/** What's being played can't be undone (it went into another map, or made one). */
let lasting = false
/** The randomness of the step being played (campaign's `Playing`), if one is. */
let playing: Playing | undefined

/** The randomness of the step being played, for its trip, its tables and the world. */
export const stepPlaying = (): Playing | undefined => playing

const stepsHere = () => (state.map === editor.map.meta.id ? state.steps : [])

function standingNow(session: SessionState): Standing<OfMap> {
  const { hexes, terrains, regions, connections, pieces, territories, play, tokens } = editor.map
  return standing(session, editor.campaign, {
    // The cells are put in the map's own list as they change: a copy of it.
    hexes: { ...hexes },
    terrains,
    regions,
    connections,
    pieces,
    territories,
    trail: play?.trail ?? [],
    party: tokens.find((token) => token.kind === 'party')?.hex,
  })
}

const sessionNow = () => (editor.map.play?.rules?.session as SessionState | undefined) ?? null

/**
 * Plays something that changes the map's trip, keeping what it was to undo it, and how to
 * play it again (with randomness of its own) to roll one of its rolls again.
 */
export function recordStep(play: () => void): void {
  const session = sessionNow()
  if (recording || !session) return play()
  const map = editor.map.meta.id
  const before = standingNow(session)
  const now = playingWith()
  lasting = false
  replaying(now, play)
  const after = sessionNow()
  if (lasting) forgetSteps()
  else if (after && editor.map.meta.id === map)
    state = {
      map,
      steps: withStep(stepsHere(), before, standingNow(after), { tape: now.tape, play, again: [] }),
    }
}

/** Plays a step with its randomness (what's played inside is part of it). */
function replaying(now: Playing, play: () => void): void {
  const was = playing
  recording = true
  playing = now
  try {
    play()
  } finally {
    recording = false
    playing = was
  }
}

/** The rolls of the trip's last step the player may roll again (`reroll:` actions). */
export function lastStepRolls(): StepRoll[] {
  void editor.meta
  const session = sessionNow()
  return session ? lastRolls(stepsHere().at(-1), session) : []
}

/** What playing on the map does, for rolling again (play.ts's, which imports this). */
export interface PlayHost {
  /** Puts the party (its token) on a hex. */
  place: (hex: HexKey | undefined) => void
  /** Plays a step of the trip, as the player would. */
  step: (action: TripAction) => void
  /** Plays an action inside a step being played. */
  stepOnly: (action: TripAction) => void
}

/**
 * Rolls one of the last step's rolls again (`offer`; with `dice`, those of it alone): the
 * step played again from where it began (the map's cells and the party too), every other
 * roll as it came, and what the action that does it costs paid after it. One the player
 * gave by hand: the step taken back to where it asked for it, to roll it again, and paid.
 */
export async function rollAgain(offer: RollOffer, dice: number[] | undefined, host: PlayHost) {
  const step = stepsHere().at(-1)
  const session = sessionNow()
  if (!step?.replay || !session || !stillStands(step, session)) return
  pacing.finish()
  const paid: Paid = {
    type: 'rolledAgain',
    id: offer.action,
    ...(offer.who !== undefined && { who: offer.who }),
    was: offer.roll.result.total,
    what: offer.roll.result.label ?? offer.roll.source,
  }
  if (offer.roll.byHand) {
    takeBack(step, session, host.place)
    return host.step(paid)
  }
  const map = state.map
  const replay = await playAgain(
    step,
    {
      roll: {
        check: offer.roll.check,
        roll: offer.roll.roll,
        ...(dice && { dice }),
      },
      paid,
    },
    {
      putBack: async () => {
        const now = sessionNow()!
        const { campaign } = editor
        await takeFromJournal(
          { id: campaign.id, name: campaign.name },
          now.journal,
          step.before.session.journal,
        )
        putBack(step, step.before.session, host.place)
      },
      playing: replaying,
      step: host.stepOnly,
      now: () => sessionNow() ?? undefined,
    },
  )
  const after = sessionNow()
  if (!replay || !after || state.map !== map) return
  // It stands as played again: undone, all of it goes back.
  state = {
    map,
    steps: [...state.steps.slice(0, -1), { ...step, after: standingNow(after), replay }],
  }
}

/** The trip started again, was moved by hand or went into another map: nothing to undo. */
export function forgetSteps(): void {
  if (recording) lasting = true
  if (state.steps.length) state = { map: '', steps: [] }
}

/** Whether the map's trip has a step to undo. */
export const canUndoStep = (): boolean => (void editor.meta, stepsHere().length > 0)

/**
 * Takes the trip's last step back, with what it did to the campaign and the map. Asks first
 * when it changed the world others play in; says so when the trip changed elsewhere since.
 * `place` puts the party (its token) back.
 */
export async function undoStep(place: (hex: HexKey | undefined) => void): Promise<void> {
  const step = stepsHere().at(-1)
  const session = sessionNow()
  if (!step || !session) return
  if (!stillStands(step, session)) {
    forgetSteps()
    return void showToast(t('undoStep.changed'), 'info')
  }
  if (changedWorld(step) && !(await confirmAction(t('undoStep.world')))) return
  const now = sessionNow()
  if (stepsHere().at(-1) !== step || !now) return
  pacing.finish()
  takeBack(step, now, place)
}

/** The trip as it was before its last step, with the map and the campaign; the step forgotten. */
function takeBack(
  step: StepPlayed<OfMap>,
  now: SessionState,
  place: (hex: HexKey | undefined) => void,
): void {
  const before = tripBefore(step, now)
  const { campaign } = editor
  void takeFromJournal({ id: campaign.id, name: campaign.name }, now.journal, before.journal)
  state = { map: state.map, steps: state.steps.slice(0, -1) }
  putBack(step, before, place)
}

/** The map, the campaign and the trip (`session`) as they were before a step. */
function putBack(
  step: StepPlayed<OfMap>,
  session: SessionState,
  place: (hex: HexKey | undefined) => void,
): void {
  const play = editor.map.play
  if (!play?.rules) return
  editor.takeWorld({ campaign: campaignBefore(step, editor.campaign) })
  putMapBack(step.before.host, step.after.host)
  place(step.before.host.party)
  editor.setPlay({
    ...play,
    trail: step.before.host.trail,
    rules: { ...play.rules, session },
  })
}

/** The map's cells and lists as they were, each unless it was edited since the step. */
function putMapBack(before: OfMap, after: OfMap): void {
  const { map } = editor
  const cells = (Object.keys(after.hexes) as HexKey[]).filter(
    (key) => after.hexes[key] !== before.hexes[key] && sameData(map.hexes[key], after.hexes[key]),
  )
  for (const key of cells)
    if (before.hexes[key]) map.hexes[key] = before.hexes[key]
    else delete map.hexes[key]
  const back = WHOLE.filter(
    (part) => !sameData(before[part], after[part]) && sameData(map[part], after[part]),
  )
  for (const part of back) (map as unknown as Record<string, unknown>)[part] = before[part]
  if (back.includes('terrains')) editor.notify({ kind: 'terrains' })
  if (back.includes('territories')) editor.notify({ kind: 'factions' })
  // Pieces taken up again: the same redraw as when they were laid.
  if (back.some((p) => p === 'regions' || p === 'connections' || p === 'pieces'))
    editor.notify({ kind: 'laid', cells: before.party ? [before.party] : [] })
  else if (cells.length) editor.notify({ kind: 'hexes', keys: cells })
}

// Another map opened (or this one read again whole): its steps aren't here.
editor.onChange((change) => {
  if (change.kind === 'all') forgetSteps()
})
