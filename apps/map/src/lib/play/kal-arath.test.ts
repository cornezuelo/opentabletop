import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { createMap, type HexKey } from '@open-tabletop/map'
import { newMember, partyOf, presentHere } from '@open-tabletop/session'
import { editor } from '../store/editor.svelte'
import * as play from './play'
import { activeSystem } from './systems'

/** A personal-use pack: only on machines with packs-private/. It plays the rules. */
const here = bundledPacks.some((p) => p.personal && p.root === 'kal-arath')

describe.skipIf(!here)('Kal-Arath dungeons', () => {
  let seed = 3
  // The Oracle rolls with Math.random: a fixed sequence makes every run the same.
  beforeEach(() => {
    seed = 3
    vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    })
  })

  /** A blank dungeon played with rules, laid piece by piece from a cell in the middle. */
  function dungeon(start = 3) {
    seed = start
    const map = createMap('A dungeon')
    map.grid = { ...map.grid, kind: 'square', width: 80, height: 80 }
    map.terrains = [{ id: 'stone-floor', name: 'Floor', color: '#999999', floor: true }]
    // A dungeon's scale: a cell some ten metres, not the region's 30 km.
    map.scale = { ...map.scale, cellKm: 0.01 }
    editor.load(map)
    editor.campaign = { ...editor.campaign, system: 'kal-arath' }
    editor.notify({ kind: 'campaign' })
    editor.mode = 'play'
    editor.tool = 'play'
    play.updatePlay((p) => ({ ...p, discover: { on: true, reveal: 'pieces' } }))
    play.setMode('rules')
    play.clickHex('40,40' as HexKey)
    const pc = newMember(partyOf(activeSystem()), {
      id: 'urth',
      name: 'Urth',
      values: { fue: 2, agi: 1, res: 1, 'pv-max': 40, pv: 40 },
    })
    play.editSession((s) => ({ ...s, members: [pc], acting: 'urth' }))
  }
  const session = () => play.sessionOf(editor.map.play!)!
  const values = () => session().map!.values
  /** What the step brought (checks, a fight, a pause) is seen to, as the player would. */
  function settle() {
    for (let j = 0; j < 20; j++) {
      const [check] = session().travel.pendingChecks
      if (check) play.resolvePending(check.id)
      else if (session().encounter) play.step({ type: 'encounter', what: 'end' })
      else if (session().travel.waiting) play.step({ type: 'resume' })
      else break
    }
    // Those met are left where they are: this walks the dungeon.
    if (session().present?.length) play.editSession((s) => ({ ...s, present: [] }))
  }
  /** The exits nobody has crossed yet. */
  const waiting = () =>
    editor.map.connections.filter((c) =>
      c.between.some((cell) => !editor.map.hexes[cell as HexKey]?.terrain),
    )
  /** Walks to an exit not yet laid (the i-th). */
  function walkOn(i: number): boolean {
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
  const laid = (id: string) => editor.map.pieces!.filter((p) => p.id === id).length
  const said = () =>
    session()
      .journal.map((e) => `${e.text ?? ''} ${e.code} ${e.data?.check ?? ''}`)
      .join('\n')

  it(
    'a dungeon has the areas of its size, and the boss room is the deepest if a 6 came up',
    { timeout: 120_000 },
    () => {
      let bosses = 0
      for (const start of [3, 11, 29, 47, 71]) {
        dungeon(start)
        // Its nature and size, rolled for this map as it's first played.
        expect(values().tamano).toBeGreaterThanOrEqual(1)
        const areas = values().areas
        expect([3, 5, 7, 9, 11]).toContain(areas)
        for (let i = 0; i < 120 && waiting().length; i++) walkOn(i)
        // Walked to its end: no more areas than its size, all of them laid, and nothing waiting.
        expect(waiting()).toEqual([])
        expect(laid('sala') + laid('final')).toBe(areas)
        expect(values().vistas).toBeLessThanOrEqual(areas)
        // A 6 before the last kept the boss room for the deepest: then it's there, once.
        if (values().seis === 1) expect(values().jefe).toBe(1)
        bosses += values().jefe
      }
      expect(bosses).toBeGreaterThan(0)
    },
  )

  it(
    'a trap stays in its area: rolled on every pass, and when it goes off each one tests against it',
    { timeout: 120_000 },
    () => {
      let sprung = ''
      for (let start = 1; start < 60 && !sprung; start += 2) {
        dungeon(start)
        const cells: string[] = []
        for (let i = 0; i < 40 && waiting().length && !sprung; i++) {
          walkOn(i)
          const at = session().travel.at
          if (at) cells.push(at)
          // Back where the party has been: a trap there is rolled again on passing.
          if (i % 3 === 2 && cells.length > 1) {
            play.walkTo(cells[(i * 7) % cells.length] as HexKey)
            settle()
          }
          if (said().includes('The trap goes off')) sprung = said()
        }
      }
      // A trap went off as its area was first entered, and Urth tested against it (or the moss
      // drank, or the bridge fell).
      expect(sprung).toMatch(/The trap goes off/)
      expect(sprung).toMatch(/Urth (beats it|fails)|the moss|bridge/)
      // It stays there: walked away and back, it's rolled again.
      const [room] = Object.entries(session().placeSheets!.sheets).find(
        ([, sheet]) => (sheet.values.trampa ?? 0) >= 2,
      )!
      const cell = /room(\d+)x(\d+)/.exec(room)!
      walkOn(1)
      play.walkTo(`${cell[1]},${cell[2]}` as HexKey)
      settle()
      expect(said()).toContain('TRAP_CHECK_REQUIRED')
    },
  )

  it(
    'the boss room: its boss is here, and once it falls the room is plundered',
    { timeout: 60_000 },
    () => {
      dungeon()
      walkOn(0)
      // The next area is the deepest, and a 6 came up on the way.
      play.editSession((s) => ({
        ...s,
        map: { ...s.map!, values: { ...s.map!.values, vistas: s.map!.values.areas - 1, seis: 1 } },
      }))
      for (let i = 0; i < 12 && !values().jefe; i++) {
        const ways = waiting()
        if (!ways.length) break
        const way = ways[i % ways.length]
        const inside = way.between.find((cell) => editor.map.hexes[cell as HexKey]?.terrain)
        if (inside) play.walkTo(inside as HexKey)
        settle()
        play.walkTo(way.between.find((cell) => !editor.map.hexes[cell as HexKey]?.terrain)!)
        // Not settled: the boss stays.
        for (let j = 0; j < 8; j++) {
          const [check] = session().travel.pendingChecks
          if (!check) break
          play.resolvePending(check.id)
        }
      }
      expect(values().jefe).toBe(1)
      const bosses = [
        'kuyu-champion',
        'heart-obelisk',
        'temple-guardian',
        'warlord',
        'tentacle-horror',
        'tyrant-lizard',
      ]
      const here = presentHere(session()).map((p) => p.character.template?.id)
      expect(here.some((t) => bosses.includes(t ?? ''))).toBe(true)
      // Not while it stands.
      if (session().travel.waiting) play.step({ type: 'resume' })
      if (session().encounter) play.step({ type: 'encounter', what: 'end' })
      const before = session().members![0].items?.length ?? 0
      // They fall (taken away by hand), and the room gives what it hides, once.
      play.editSession((s) => ({ ...s, present: [] }))
      play.step({ type: 'action', id: 'loot-boss-room' })
      settle()
      expect(said()).toContain('table.boss-loot')
      // Once: the room is plundered.
      const rolls = () => said().split('table.boss-loot').length
      const once = rolls()
      play.step({ type: 'action', id: 'loot-boss-room' })
      settle()
      expect(rolls()).toBe(once)
      expect(
        (session().members![0].items?.length ?? 0) + (session().party?.items?.length ?? 0),
      ).toBeGreaterThan(before)
    },
  )
})
