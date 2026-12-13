import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { createMap, type HexKey } from '@open-tabletop/map'
import {
  applyResult,
  newMember,
  partyOf,
  presentHere,
  tripAvailability,
} from '@open-tabletop/session'
import { editor } from '../store/editor.svelte'
import * as play from './play'
import { activeSystem } from './systems'

/** A personal-use pack: only on machines with packs-private/. It plays the rules. */
const here = bundledPacks.some((p) => p.personal && p.root === 'ker-nethalas')

describe.skipIf(!here)('Ker Nethalas', () => {
  // The Oracle rolls with Math.random: a fixed sequence makes every run the same.
  beforeEach(() => {
    let seed = 3
    vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    })
  })

  /** A blank Domain played with rules, laid piece by piece from a cell in the middle. */
  function domain() {
    const map = createMap('A Domain')
    map.grid = { ...map.grid, kind: 'square', width: 80, height: 80 }
    map.terrains = [{ id: 'stone-floor', name: 'Floor', color: '#999999', floor: true }]
    editor.load(map)
    editor.campaign = { ...editor.campaign, system: 'ker-nethalas' }
    editor.notify({ kind: 'campaign' })
    editor.mode = 'play'
    editor.tool = 'play'
    play.updatePlay((p) => ({ ...p, discover: { on: true, reveal: 'pieces' } }))
    play.setMode('rules')
    play.clickHex('40,40' as HexKey)
    const pc = newMember(partyOf(activeSystem()), {
      id: 'erthos',
      name: 'Erthos',
      values: { bladed: 73, dodge: 40, parry: 73, perception: 50, athletics: 60 },
    })
    play.editSession((s) => ({ ...s, members: [pc], acting: 'erthos' }))
  }
  const session = () => play.sessionOf(editor.map.play!)!
  /** Goes on where the trip waits: an Event that asks what you do is left be, where it may. */
  function resume() {
    const choices = session().travel.waiting?.choices
    play.step({ type: 'resume', choice: choices?.includes('leave') ? 'leave' : undefined })
  }
  /** A fight called off, and those of it gone: they'd be waiting on the way back. */
  function callOff() {
    play.step({ type: 'encounter', what: 'end' })
    play.editSession((s) => ({ ...s, present: s.present?.filter((p) => p.side === 'party') }))
  }
  /**
   * A door (rolled so as its piece was laid) is crossed once opened: from the room it leaves,
   * Erthos opens it, or breaks it open while it's locked, as the player would.
   */
  function openDoor(way: { id: string; fields?: { key: string; value: string }[] }) {
    const field = (key: string) => way.fields?.find((f) => f.key === key)?.value
    if (field('door') !== '1') return
    const inside = (editor.map.connections.find((c) => c.id === way.id)?.between ?? []).find(
      (cell) => editor.map.hexes[cell as HexKey]?.terrain,
    )
    if (inside) play.walkTo(inside as HexKey)
    for (let i = 0; i < 12 && session().travel.connections?.[way.id]?.state !== 'open'; i++) {
      if (session().encounter) callOff()
      if (session().travel.waiting) {
        play.step({ type: 'resume', choice: way.id })
        continue
      }
      const locked = (session().travel.connections?.[way.id]?.lock ?? Number(field('lock'))) === 1
      play.editSession((s) => ({ ...s, acting: 'erthos' }))
      play.step({ type: 'action', id: locked ? 'force-door' : 'open-door', with: { door: way.id } })
    }
  }
  /** Walks to an exit not yet laid (the i-th), and answers what the walk rolled. */
  function walkOn(i: number): boolean {
    const ways = editor.map.connections.filter((c) =>
      c.between.some((cell) => !editor.map.hexes[cell as HexKey]?.terrain),
    )
    if (!ways.length) return false
    const way = ways[i % ways.length]
    openDoor(way)
    // What opening it brought (a Tension Die's pause, a fight called off) is seen to first.
    for (let j = 0; j < 8; j++) {
      const [check] = session().travel.pendingChecks
      if (check) play.resolvePending(check.id)
      else if (session().encounter) callOff()
      else if (session().travel.waiting) resume()
      else break
    }
    play.walkTo(way.between.find((cell) => !editor.map.hexes[cell as HexKey]?.terrain)!)
    for (let j = 0; j < 8; j++) {
      const [check] = session().travel.pendingChecks
      if (!check) break
      play.resolvePending(check.id)
    }
    return true
  }

  it(
    'a Domain grows room by room, with the book’s dice running down',
    { timeout: 90_000 },
    async () => {
      domain()
      expect(editor.map.pieces?.[0]?.id).toBe('s026')
      for (let i = 0; i < 80 && editor.map.pieces!.length < 20; i++) {
        // A fight met on the way is called off: this walks the Domain.
        if (session().encounter) callOff()
        if (!walkOn(i)) break
        if (session().travel.waiting) resume()
      }
      const log = session().journal.map((e) => e.code)
      const count = (c: string) => log.filter((x) => x === c).length
      expect(count('ROLLED')).toBeGreaterThan(20)
      expect(editor.map.pieces!.length).toBeGreaterThan(8)
      // It never closes on itself: a room that would leave nothing to explore is rolled again.
      const waiting = editor.map.connections.filter((c) =>
        c.between.some((cell) => !editor.map.hexes[cell as HexKey]?.terrain),
      )
      expect(waiting.length).toBeGreaterThan(0)
    },
  )

  it('Astral Projection: up to five rooms ahead are laid and known, and are so as they are entered', () => {
    domain()
    play.editSession((x) => ({
      ...x,
      members: x.members!.map((m) => ({
        ...m,
        items: [
          ...(m.items ?? []),
          { key: 'mindbinder-4', id: 'mindbinder-4', count: 1, place: 'masteries', fields: {} },
        ],
      })) as typeof x.members,
    }))
    const at = session().travel.location
    const before = editor.map.pieces!.length
    play.step({ type: 'action', id: 'astral-projection' })
    expect(session().travel.location).toBe(at)
    const laid = editor.map.pieces!.length - before
    expect(laid).toBeGreaterThan(0)
    expect(laid).toBeLessThanOrEqual(5)
    const told = session().journal.filter((e) => e.code === 'FORESEEN')
    // Each one's encounter, and its event where nothing waits in a room.
    expect(new Set(told.map((e) => e.data?.hex)).size).toBe(laid)
    expect(told.every((e) => e.text)).toBe(true)
    const kept = session().foreseen!
    expect(Object.keys(kept)).toHaveLength(laid)
    expect(session().members![0]!.values.projected).toBe(1)
    // Into the nearest one: what was seen is what's there, and it's kept no more.
    const hex = String(told[0]!.data!.hex)
    const way = editor.map.connections.find((c) => c.between.includes(hex as HexKey))!
    openDoor(way)
    for (let j = 0; j < 8 && session().travel.waiting; j++) resume()
    const from = session().journal.length
    play.walkTo(hex as HexKey)
    for (let j = 0; j < 12 && session().foreseen?.[hex]; j++) {
      const [check] = session().travel.pendingChecks
      if (check) play.resolvePending(check.id)
      else if (session().travel.waiting) resume()
      else break
    }
    expect(session().foreseen?.[hex]).toBeUndefined()
    const came = session()
      .journal.slice(from)
      .map((e) => e.text)
    for (const e of told.filter((x) => x.data?.hex === hex)) expect(came).toContain(e.text)
  })

  it('a creature left alive is waiting on the way back; with it here and no fight, only that is open', () => {
    domain()
    const start = session().travel.location
    for (let i = 0; i < 20 && editor.map.pieces!.length < 2; i++) {
      if (session().encounter) callOff()
      if (!walkOn(i)) break
      if (session().travel.waiting) resume()
    }
    for (let j = 0; j < 8; j++) {
      const [check] = session().travel.pendingChecks
      if (check) play.resolvePending(check.id)
      else if (session().encounter) callOff()
      else if (session().travel.waiting) resume()
      else break
    }
    const there = session().travel.location
    expect(there).not.toBe(start)
    // One left here alive, the fight put aside.
    const rules = partyOf(activeSystem())
    play.editSession((s) => applyResult(s, { effects: { 'present.rotwalker': 1 } }, {}, rules))
    const why = tripAvailability({ system: activeSystem() }, session())
    expect(why.breather).toEqual({ encounter: 'standoff' })
    expect(why.attack).toBeDefined()
    expect(why.fight).toBeUndefined()
    // Away from it, and back.
    play.walkTo(start as HexKey)
    expect(session().travel.location).toBe(start)
    for (let j = 0; j < 8 && session().travel.pendingChecks[0]; j++)
      play.resolvePending(session().travel.pendingChecks[0]!.id)
    expect(session().encounter).toBeUndefined()
    // On to it again, as often as something on the way (an Event's question) stops the walk.
    for (let k = 0; k < 4 && session().travel.location !== there; k++) {
      play.walkTo(there as HexKey)
      for (let j = 0; j < 8; j++) {
        const [check] = session().travel.pendingChecks
        if (check) play.resolvePending(check.id)
        else if (session().travel.waiting) resume()
        else break
      }
    }
    expect(session().travel.location).toBe(there)
    expect(session().encounter).toBeDefined()
    expect(session().journal.some((e) => e.code === 'ENCOUNTER_STARTED')).toBe(true)
  })

  it('a creature met as its room is laid is in that room: the fight goes on until it ends', () => {
    domain()
    // Walked on until an encounter pauses the trip (the room laid as the party enters it).
    for (let i = 0; i < 80 && !session().present?.length; i++) {
      if (!walkOn(i)) break
      if (session().travel.waiting && !session().present?.length) resume()
    }
    expect(session().present?.length).toBeGreaterThan(0)
    expect(presentHere(session()).length).toBeGreaterThan(0)
    // Continue: the fight starts with the creature here, and doesn't end as it starts.
    resume()
    expect(session().encounter).toBeDefined()
    expect(session().journal.some((e) => e.code === 'ENCOUNTER_ROUND')).toBe(true)
    // Erthos attacks the first one here on each of his turns, until the fight is over.
    for (let turn = 0; turn < 120 && session().encounter; turn++) {
      const s = session()
      // His turn read, before the creature's: Next.
      if (s.encounter?.stage === 'shown') {
        play.step({ type: 'encounter', what: 'next' })
        continue
      }
      // A choice of his as a blow lands (Exhaustion for damage): the computer's.
      const choosing = s.yours?.find((y) => y.choice)
      if (choosing) {
        play.step({ type: 'chosen', id: choosing.id, choice: choosing.choice!.best })
        continue
      }
      if (s.travel.waiting) {
        play.step({ type: 'resume', choice: presentHere(s)[0]?.character.id })
        continue
      }
      const foe = presentHere(s)[0]?.character.id
      play.step({ type: 'action', id: 'attack', with: { foe, part: 'anywhere' } })
    }
    expect(session().encounter).toBeUndefined()
    const log = session().journal.map((e) => e.code)
    expect(log.filter((c) => c === 'ENCOUNTER_TURN').length).toBeGreaterThan(1)
    expect(log).toContain('ENCOUNTER_ENDED')
  })

  it(
    "a Domain's Overseer: rolled as it starts with its influence, met in its lair, where no encounter is rolled",
    { timeout: 90_000 },
    () => {
      domain()
      const values = () => session().map!.values
      // Nobody rules yet: the start is no room entered.
      expect(values().overseer).toBe(0)
      walkOn(0)
      // The first room entered: who rules here, and one influence at least on the Domain's sheet.
      expect(values().overseer).toBeGreaterThanOrEqual(1)
      expect(values().overseer).toBeLessThanOrEqual(10)
      const influences = ['tough', 'vital', 'frenzied', 'skilled', 'magebane', 'resistant']
        .concat(['corrupting', 'unstable', 'alert', 'piercing'])
        .filter((k) => values()[k] >= 1)
      expect(influences.length).toBeGreaterThanOrEqual(1)
      // Fifteen rooms walked without finding it: the next one is its lair (the book's optional
      // rule), however its Lair check rolls.
      play.editSession((x) => ({
        ...x,
        map: { ...x.map!, values: { ...x.map!.values, 'domain-rooms': 15 } },
      }))
      for (let i = 1; i < 12 && !values()['lair-found']; i++) {
        if (session().encounter) callOff()
        if (!walkOn(i)) break
      }
      expect(values()['lair-found']).toBe(1)
      expect(values()['domain-rooms']).toBe(16)
      // The Overseer is here, the one the Domain rolled (overseers.yaml, in the book's order).
      const order = ['carnage-devourer', 'dreadlord', 'glacial-burrower', 'gorehoof']
        .concat(['infernal-archon', 'infernal-tormentor', 'pyroclasmic-possessor'])
        .concat(['veilshifter', 'venomcloud-siren', 'zephyrous-shadow'])
      const here = presentHere(session()).map((p) => p.character.id)
      expect(here).toEqual([order[values().overseer - 1]])
      // In its lair, no Combat Encounter was rolled as the room was entered.
      const last = session().journal.map((e) => e.data?.event)
      const lairAt = last.lastIndexOf('LAIR_CHECK_REQUIRED')
      expect(last.slice(lairAt)).not.toContain('ROOM_ENCOUNTER_CHECK')
      expect(last.slice(lairAt)).not.toContain('CORRIDOR_ENCOUNTER_CHECK')
    },
  )
})
