import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { corePack, greyMarchesPack } from './core.testing'
import { startTrip, stepTrip, travelSystems } from './trip'

/*
 * The hours after the march (backlog, 2026-12-30): what's left of the light is said as the
 * day's march ends.
 */
const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
const { systems } = travelSystems(registry)
/** A long safe road: cells named by their place on it. */
const road: TravelWorld = {
  km: () => 5,
  place: () => ({ terrain: 'plains', danger: 0, tags: [] }),
  neighbors: (id) => [String(Number(id) - 1), String(Number(id) + 1)].filter((n) => Number(n) >= 0),
  distance: (x, y) => Math.abs(Number(x) - Number(y)),
  connections: () => ['road'],
}

/** What the march says of the light left, leaving at an hour for a cell. */
const light = (id: string, hour: number, to: string) => {
  const system = systems.find((s) => s.id === id)!
  const options = {
    system,
    world: road,
    oracle: createOracleEngine({ registry, random: seeded(2) }),
  }
  let s = startTrip({ system, location: '0', seed: 'light', time: hour * 60 }).session
  const said: { text: Record<string, string>; hour: number }[] = []
  const act = (action: Parameters<typeof stepTrip>[2]) => {
    const done = stepTrip(options, s, action)
    s = done.state
    for (const e of done.entries)
      if (e.code === 'SAID' && /hours of light/.test(JSON.stringify(e.data)))
        said.push({
          text: e.data!.text as Record<string, string>,
          hour: (s.travel.time / 60) % 24,
        })
  }
  act({ type: 'setDestination', place: to })
  for (let i = 0; i < 20 && s.travel.pendingChecks.length; i++)
    act({ type: 'resolveCheck', id: s.travel.pendingChecks[0].id })
  act({ type: 'action', id: 'march', with: { until: 'destination' } })
  for (let i = 0; i < 20 && s.travel.pendingChecks.length; i++)
    act({ type: 'resolveCheck', id: s.travel.pendingChecks[0].id })
  return said
}

describe('the hours of light left after the march', () => {
  for (const id of ['grey-marches', 'core'])
    it(`${id}: said once, in both languages, as the day’s hours are marched`, () => {
      const said = light(id, 6, '40')
      expect(said).toHaveLength(1)
      expect(said[0].hour).toBeCloseTo(14)
      expect(said[0].text.en).toMatch(/with 6 hours of light left/)
      expect(said[0].text.es).toMatch(/quedan 6 horas de luz/)
      // Leaving at noon, night falls as it ends: nothing to say.
      expect(light(id, 12, '40')).toEqual([])
    })

  it('the Grey Marches: arriving early ends it too', () => {
    const [said] = light('grey-marches', 6, '1')
    expect(said.text.en).toMatch(/^The day’s march is done, with 1[0-3] hours of light left/)
  })
})
