import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMap, type HexKey } from '@open-tabletop/map'
import { editor } from '../store/editor.svelte'
import * as play from './play'

/** The Grey Marches' Deep Barrows, laid piece by piece on a blank map, played as Map does. */
describe('the Deep Barrows', () => {
  let seed = 3
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    })
  })
  function barrows(start: number) {
    seed = start
    const map = createMap('Barrows')
    map.grid = { ...map.grid, kind: 'square', width: 80, height: 80 }
    map.terrains = [
      { id: 'barrow-floor', name: 'Barrow floor', color: '#777777', floor: true },
      { id: 'black-water', name: 'Black water', color: '#223344', water: true },
    ]
    map.scale = { ...map.scale, cellKm: 0.01 }
    editor.load(map)
    editor.campaign = { ...editor.campaign, system: 'grey-marches' }
    editor.notify({ kind: 'campaign' })
    editor.mode = 'play'
    editor.tool = 'play'
    play.updatePlay((p) => ({ ...p, discover: { on: true, reveal: 'pieces' } }))
    play.setMode('rules')
    play.clickHex('40,40' as HexKey)
  }
  const session = () => play.sessionOf(editor.map.play!)!
  function settle() {
    for (let j = 0; j < 20; j++) {
      const [check] = session().travel.pendingChecks
      if (check) play.resolvePending(check.id)
      else if (session().encounter) play.step({ type: 'encounter', what: 'end' })
      else if (session().travel.waiting) play.step({ type: 'resume' })
      else break
    }
    if (session().present?.length) play.editSession((s) => ({ ...s, present: [] }))
  }
  const waiting = () =>
    editor.map.connections.filter((c) =>
      c.between.some((cell) => !editor.map.hexes[cell as HexKey]?.terrain),
    )
  function walkOn(i: number) {
    const ways = waiting()
    if (!ways.length) return false
    const way = ways[i % ways.length]
    const inside = way.between.find((cell) => editor.map.hexes[cell as HexKey]?.terrain)
    if (inside) play.walkTo(inside as HexKey)
    settle()
    play.walkTo(way.between.find((cell) => !editor.map.hexes[cell as HexKey]?.terrain)!)
    settle()
    return true
  }

  it(
    'a crypt whose sleeper woke stays restless as a place: coming back, its dead may rise again',
    { timeout: 120_000 },
    () => {
      let crypt: string | undefined
      let cell: string | undefined
      for (let start = 1; start < 80 && !crypt; start += 2) {
        barrows(start)
        for (let i = 0; i < 30 && waiting().length && !crypt; i++) {
          walkOn(i)
          const sheets = session().placeSheets?.sheets ?? {}
          crypt = Object.keys(sheets).find((id) => sheets[id].conditions?.restless)
          cell = session().travel.at
        }
      }
      // The crypt, the place the whole room is, remembers it: not the cell first stepped in.
      expect(crypt).toBeDefined()
      expect(crypt).toBe(session().travel.location)
      // Away and back: the check reads it as the crypt is entered again.
      walkOn(1)
      play.walkTo(cell as HexKey)
      settle()
      const checks = session().journal.map((e) => e.data?.check ?? e.data?.event)
      expect(checks).toContain('RESTLESS_CHECK_REQUIRED')
    },
  )

  it('no storm reaches under the barrows: the party walks on', () => {
    barrows(5)
    // Past the morning's weather check, a storm breaks above.
    walkOn(0)
    play.editSession((s) => ({ ...s, travel: { ...s.travel, weather: 'storm' } }))
    const before = editor.map.pieces!.length
    walkOn(1)
    expect(session().travel.weather).toBe('storm')
    expect(editor.map.pieces!.length).toBeGreaterThan(before)
    const stopped = session().journal.filter(
      (e) => e.code === 'TRAVEL_STOPPED' && e.data?.reason === 'weather',
    )
    expect(stopped).toEqual([])
  })
})
