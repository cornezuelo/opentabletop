import type { HexKey } from '@open-tabletop/hex'
import type { HexMap } from '@open-tabletop/map'
import {
  campaignBefore,
  changedWorld,
  sameData,
  standing,
  stillStands,
  tripBefore,
  withStep,
  type Standing,
  type StepPlayed,
} from '@open-tabletop/campaign'
import type { SessionState } from '@open-tabletop/session'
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

/** Plays something that changes the map's trip, keeping what it was to undo it. */
export function recordStep(play: () => void): void {
  const session = sessionNow()
  if (recording || !session) return play()
  const map = editor.map.meta.id
  const before = standingNow(session)
  recording = true
  lasting = false
  try {
    play()
  } finally {
    recording = false
  }
  const after = sessionNow()
  if (lasting) forgetSteps()
  else if (after && editor.map.meta.id === map)
    state = { map, steps: withStep(stepsHere(), before, standingNow(after)) }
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
  const play = editor.map.play
  if (stepsHere().at(-1) !== step || !now || !play?.rules) return
  pacing.finish()
  const before = tripBefore(step, now)
  const { campaign } = editor
  void takeFromJournal({ id: campaign.id, name: campaign.name }, now.journal, before.journal)
  editor.takeWorld({ campaign: campaignBefore(step, campaign) })
  putMapBack(step.before.host, step.after.host)
  state = { map: state.map, steps: state.steps.slice(0, -1) }
  place(step.before.host.party)
  editor.setPlay({
    ...play,
    trail: step.before.host.trail,
    rules: { ...play.rules, session: before },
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
