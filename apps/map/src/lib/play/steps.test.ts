import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { seeded } from '@open-tabletop/random'
import { createMap, serializeMap } from '@open-tabletop/map'
import { readJournal } from '@open-tabletop/journal'
import { getJournalEntry } from '@open-tabletop/storage'
import { dialog } from '@open-tabletop/ui-kit'
import { exampleMaps } from '../io/examples'
import { parseMapFile } from '../io/otd'
import { editor } from '../store/editor.svelte'
import { bringFactions } from './factions'
import * as play from './play'
import { canUndoStep } from './steps.svelte'
import { startWorld } from './world.svelte'

const session = () => play.sessionOf(editor.map.play!)!
/** The map, its trip and its campaign, whole, but for the journal's numbering. */
const whole = () => {
  const map = JSON.parse(serializeMap(editor.map)) as {
    play?: { rules?: { session?: { nextEntry?: number } } }
    meta: { modified?: string }
  }
  delete map.play?.rules?.session?.nextEntry
  delete map.meta.modified
  const campaign = JSON.parse(JSON.stringify(editor.campaign)) as {
    modified?: string
    playing?: unknown
  }
  delete campaign.modified
  // Being the trip going on isn't part of any step.
  delete campaign.playing
  return { map, campaign }
}
/** Undoes a step, saying yes if it asks (the world changed). */
async function undo(): Promise<boolean> {
  const done = play.undoLastStep()
  const asks = !!dialog.current
  dialog.current?.resolve('ok')
  await done
  return asks
}

describe('undoing a trip’s steps on the map', () => {
  afterEach(() => void vi.restoreAllMocks())
  it('a Grey Marches trip discovering its map goes back step by step, world and all', async () => {
    // The same dice each run: four days that go by and move the world.
    const dice = seeded('a')
    vi.spyOn(Math, 'random').mockImplementation(() => dice.next())
    editor.open(parseMapFile(exampleMaps().find((m) => m.id === 'greymarches1')!.json))
    // Nothing known beyond where the party stands.
    const here = play.partyLocation()!
    for (const key of Object.keys(editor.map.hexes) as (typeof here)[])
      if (key !== here) delete editor.map.hexes[key]
    editor.tool = 'play'
    play.setMode('rules')
    play.updatePlay((p) => ({ ...p, discover: { on: true, reveal: 'neighbors' } }))
    startWorld()
    bringFactions()
    expect(canUndoStep()).toBe(false)
    const stood = []
    for (const action of [
      { type: 'setDestination', place: '9,7' },
      { type: 'action', id: 'camp' },
      { type: 'wait', until: session().travel.time + 4 * 24 * 60 },
    ] as const) {
      stood.push({ ...whole(), said: session().journal.length })
      play.step(action)
      expect(session().journal.length).toBeGreaterThan(stood.at(-1)!.said)
    }
    expect(Object.keys(editor.map.hexes).length).toBeGreaterThan(1)
    const numbered = session().nextEntry
    const asks = []
    for (const was of stood.reverse()) {
      asks.push(await undo())
      const now = whole()
      expect(now.map).toEqual(was.map)
      expect(now.campaign).toEqual(was.campaign)
    }
    // Four days of the world (its factions' turns) ask first; where to head, no.
    expect(asks[0]).toBe(true)
    expect(asks.at(-1)).toBe(false)
    expect(session().nextEntry).toBe(numbered)
    expect(canUndoStep()).toBe(false)
    // The campaign's journal keeps none of it.
    await vi.waitFor(async () => {
      const kept = readJournal((await getJournalEntry(editor.campaign.id))!.json)!
      expect(kept.items.filter((i) => i.kind === 'moment')).toEqual([])
    })
  }, 30000)

  it('a room laid is taken up again, and an edit of the map since stays', async () => {
    const map = createMap('', { template: 'dungeon', cells: 'square' })
    map.grid = { ...map.grid, width: 30, height: 30 }
    map.hexes['15,15'] = { terrain: 'stone-floor' }
    map.connections = [{ id: 'door', between: ['15,15', '15,14'], kind: 'door' }]
    editor.load(map)
    editor.tool = 'play'
    play.setMode('rules')
    play.clickHex('15,15')
    play.updatePlay((p) => ({ ...p, discover: { on: true, reveal: 'pieces' } }))
    const was = whole()
    play.walkTo('15,14')
    expect(editor.map.pieces?.length).toBeGreaterThan(0)
    const laid = Object.keys(editor.map.hexes).length
    expect(laid).toBeGreaterThan(1)
    // Edited by hand since, far from the room.
    editor.map.hexes['2,2'] = { name: 'Mine' }
    while (canUndoStep()) await undo()
    expect(editor.map.hexes['2,2']).toEqual({ name: 'Mine' })
    delete editor.map.hexes['2,2']
    expect(whole().map).toEqual(was.map)
    expect(play.partyLocation()).toBe('15,15')
  })
})
