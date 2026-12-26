import { describe, expect, it } from 'vitest'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { engineFiles } from '@open-tabletop/pack-ui'
import { seeded } from '@open-tabletop/random'
import { mapWorld, type HexKey } from '@open-tabletop/map'
import {
  newMember,
  partyOf,
  startTrip,
  stepTrip,
  travelSystems,
  type SessionState,
} from '@open-tabletop/session'
import { editor } from '../store/editor.svelte'
import { exampleMaps } from '../io/examples'
import { parseMapFile } from '../io/otd'
import { clickHex, partyLocation, sessionOf, setMode } from './play'

/** A personal-use pack: only on machines with packs-private/. */
const here = bundledPacks.some((p) => p.personal && p.root === 'the-one-ring')

/** What the journal says, in Spanish (it keeps each line in every language the pack has). */
const es = (text: unknown): string =>
  typeof text === 'object' && text !== null && 'es' in text
    ? String((text as Record<string, unknown>).es)
    : String(text)

describe.skipIf(!here)('The One Ring: the map of Eriador', () => {
  const opened = () => parseMapFile(exampleMaps().find((m) => m.id === 'eriador1')!.json)
  const named = (map: ReturnType<typeof opened>['map'], name: string) =>
    Object.entries(map.hexes).find(([, h]) => h.name === name)![0] as HexKey

  it('comes with the book’s map under it, its three kinds of land and its dangerous areas', () => {
    const { map } = opened()
    expect(map.underlay?.asset).toBe('eriador')
    expect(map.assets.find((a) => a.id === 'eriador')?.dataUrl).toMatch(/^data:image\/webp/)
    const lands = map.regions.filter((r) => !r.parent)
    expect(lands.map((r) => r.fields?.find((f) => f.key === 'tierra')?.value).sort()).toEqual([
      'limitrofe',
      'oscura',
      'salvaje',
    ])
    // The fourteen dangerous areas of the book's map, each with its Peril, inside a land.
    const perils = Object.fromEntries(
      map.regions
        .filter((r) => r.parent)
        .map((r) => [r.name, Number(r.fields?.find((f) => f.key === 'danger')?.value)]),
    )
    expect(Object.keys(perils)).toHaveLength(14)
    expect(perils['El Bosque Viejo']).toBe(2)
    expect(perils['Las Puertas de Moria']).toBe(4)
    expect(perils['Los Pantanos de Moscagua']).toBe(1)
    // Bree and Rivendell are safe havens; the old realm of Arnor is tagged for Gilraen.
    expect(map.hexes[named(map, 'Bree')].tags).toContain('seguro')
    expect(map.hexes[named(map, 'Rivendel')].tags).toContain('seguro')
    expect(map.hexes[named(map, 'Fornost')].tags).toContain('arnor')
    // The East Road joins them.
    const road = map.paths.find((p) => p.id === 'caminoeste')!
    expect(road.hexes).toContain(named(map, 'Bree'))
    expect(road.hexes.at(-1)).toBe(named(map, 'Rivendel'))
  })

  it('each cell reads its kind of land, a dangerous area its Peril too', () => {
    const { map } = opened()
    const world = mapWorld(map)
    expect(world.place(named(map, 'Hobbiton'))).toMatchObject({ tierra: 'limitrofe' })
    expect(world.place(named(map, 'Bree'))).toMatchObject({ tierra: 'salvaje' })
    expect(world.place(named(map, 'Carn Dûm'))).toMatchObject({ tierra: 'oscura', danger: 3 })
    const trolls = Object.entries(map.hexes).find(([, h]) => h.region === 'bosquetrolls')![0]
    expect(world.place(trolls)).toMatchObject({ danger: 2 })
    expect(world.place(trolls)!.region).toContain('El Bosque de los Trolls')
    expect(world.place(trolls)!.tierra).toBeDefined()
    // The heights are impassable, the sea is water.
    expect(Object.values(map.hexes).filter((h) => h.terrain === 'peaks').length).toBeGreaterThan(50)
  })

  it('is played with its rules, the party starting in Bree', () => {
    const { map, campaign } = opened()
    editor.open({ map, campaign })
    setMode('rules')
    const bree = named(map, 'Bree')
    clickHex(bree)
    expect(partyLocation()).toBe(bree)
    expect(editor.map.play?.rules?.system).toBe('the-one-ring')
    expect(sessionOf(editor.map.play!)?.travel.location).toBe(bree)
  })

  /** A journey of two heroes from Bree on the map, to its end: what it said, where it is. */
  function journey(seed: number, to: (map: ReturnType<typeof opened>['map']) => HexKey) {
    const { map } = opened()
    const packs = bundledPacks.filter((p) => p.root === 'core' || p.root === 'the-one-ring')
    const { registry } = loadPacks(engineFiles(packs))
    const system = travelSystems(registry).systems.find((s) => s.id === 'the-one-ring')!
    const world = mapWorld(map, system.rules.travel.cellKm)
    const hero = (id: string) => {
      const m = newMember(partyOf(system), { id, name: id })
      m.values = { ...m.values, viajar: 2, explorar: 1, cazar: 1, 'no-corazon': 14, 'no-mente': 14 }
      return m
    }
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
    }
    const { session } = startTrip({
      system,
      location: named(map, 'Bree'),
      members: [hero('hanar'), hero('bilba')],
      seed: `eriador${seed}`,
      time: 8 * 60,
    })
    const roles = { guia: 'hanar', explorador: 'bilba', vigia: 'hanar', cazador: 'bilba' }
    const destination = to(map)
    let out = stepTrip(options, { ...session, acting: 'hanar', roles } as SessionState, {
      type: 'setDestination',
      place: destination,
    })
    const route = out.state.travel.route ?? []
    const entries = [...out.entries]
    for (let i = 0; i < 300 && out.state.travel.location !== destination; i++) {
      out = out.state.travel.waiting?.ask
        ? stepTrip(options, out.state, { type: 'resume', choice: 'no' })
        : stepTrip(options, out.state, {
            type: 'travel',
            until: 'destination',
            by: out.state.travel.time + 24 * 60,
          })
      entries.push(...out.entries)
    }
    const said = entries.filter((e) => e.code === 'SAID').map((e) => es(e.data?.text))
    return { map, route, said, state: out.state, destination }
  }

  it('a journey from Bree to Rivendell: on the East Road out of Bree, days of march, there', () => {
    for (let seed = 0; seed < 3; seed++) {
      const j = journey(seed, (map) => named(map, 'Rivendel'))
      const road = j.map.paths.find((p) => p.id === 'caminoeste')!.hexes
      expect(road).toContain(j.route[1])
      expect(j.state.travel.location).toBe(j.destination)
      // Some twenty cells, a day each at least: weeks on the way.
      expect(j.state.travel.time - 8 * 60).toBeGreaterThan(10 * 24 * 60)
      // The guide's marching tests placed the events.
      expect(j.said.some((t) => /casillas/.test(t))).toBe(true)
    }
  })

  it('a journey into the Trollshaws: the dangerous area stops the company as it enters', () => {
    for (let seed = 0; seed < 3; seed++) {
      const j = journey(
        seed,
        (map) =>
          Object.entries(map.hexes).find(([, h]) => h.region === 'bosquetrolls')![0] as HexKey,
      )
      expect(j.state.travel.location).toBe(j.destination)
      expect(j.said.some((t) => t.includes('Un lugar peligroso (Peligro 2)'))).toBe(true)
    }
  })
})
