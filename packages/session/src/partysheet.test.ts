import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { sequence } from '@open-tabletop/random'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { applyResult } from './index'
import { editPartySheet, newMember, refreshParty } from './party'
import { partyOf, startTrip, stepTrip, travelSystems, tripAvailability, tripFacts } from './trip'

/** A system with a sheet for the party itself (morale, routed) beside its characters'. */
const PACK = [
  { path: 'band/pack.yaml', content: 'id: band\nversion: 0.1.0\nlocale: en\nformat: 15\n' },
  {
    path: 'band/system.yaml',
    content:
      'kind: system\nname: Band\ntravel: travel-rules.default\nbindings: bindings.default\nsheet: sheet.companion\npartySheet: sheet.company\n',
  },
  {
    path: 'band/sheets.yaml',
    content: `
kind: sheet
id: companion
values: { survival: { default: 1 } }
conditions: { wary: { lasts: places }, dazed: { lasts: rounds }, heartened: { lasts: minutes } }
---
kind: sheet
id: company
values:
  morale: { default: 3, min: 0, max: 5, track: true }
  renown: { default: 0 }
conditions:
  routed: { blocks: [travel.move] }
  scouted: { lasts: places }
`,
  },
  {
    path: 'band/travel.yaml',
    content: `
kind: travel-rules
travel:
  hoursPerDay: 8
  start: '07:00'
  onward: { do: actions.march, with: { until: destination } }
  halt: { at: '19:00', do: actions.camp }
terrains: { plains: { multiplier: 1 } }
modes: { walk: { kmPerDay: 24 } }
actions:
  march:
    params: { until: { choices: [destination, place] } }
    when: { time.hour: { gte: 7, lt: 19 }, trip.marched: { lt: '{{system.hoursPerDay}}' } }
    do: [{ travel.move: '{{params.until}}' }]
  camp: { do: [{ time: '07:00' }] }
  rest: { do: [{ time: 60 }] }
  sing: { do: [{ effects: { party.stats.morale: 1, party.values.renown: 1 } }] }
  flee: { do: [{ effects: { party.conditions.routed: true } }] }
  scout:
    do: [{ effects: { party.conditions.scouted: 2, party.members.conditions.wary: 1, party.members.conditions.dazed: 3 } }]
  toast: { do: [{ effects: { party.members.conditions.heartened: 90 } }, { time: 30 }] }
checks: [{ event: GLOOM, at: '07:00' }]
values: { lost: { blocks: [travel.move] } }
---
kind: bindings
on: { GLOOM: { resolve: table.gloom } }
stats:
  morale: { name: Morale, from: { party: morale } }
---
kind: table
id: gloom
roll: 1d1
entries:
  - { range: 1, result: 'Gloom ({{party.values.morale}})', effects: { party.stats.morale: -9 } }
`,
  },
]

const { registry, diagnostics } = loadPacks(PACK)
const { systems, problems } = travelSystems(registry)
const band = systems.find((s) => s.id === 'band')!
const world: TravelWorld = {
  km: () => 24,
  place: () => ({ terrain: 'plains' }),
  neighbors: (h) => (h === 'a' ? ['b'] : ['a']),
  distance: (x, y) => (x === y ? 0 : 1),
  connections: () => [],
}

describe('the party sheet: the party itself, beside its characters', () => {
  it('reads the party sheet a system names; a stat made of it takes its bounds', () => {
    expect(diagnostics.filter((d) => d.severity === 'error')).toEqual([])
    expect(problems).toEqual([])
    expect(band.partySheet?.id).toBe('band/company')
    expect(band.bindings?.stats?.morale).toMatchObject({ min: 0, max: 5, default: 3 })
    const broken = travelSystems(
      loadPacks([
        PACK[0],
        { ...PACK[1], content: PACK[1].content.replace('partySheet: sheet.company\n', '') },
        ...PACK.slice(2),
      ]).registry,
    )
    expect(broken.problems.map((p) => p.message)).toContain(
      'the system has no party sheet (partySheet: in kind: system)',
    )
  })

  it('every trip has it, with or without characters; tables read it', () => {
    const { session } = startTrip({ system: band, location: 'a' })
    expect(session.party).toMatchObject({
      id: 'party',
      sheet: 'band/company',
      values: { morale: 3 },
    })
    expect(session.stats.morale).toBe(3)
    expect(tripFacts({ system: band, world }, session)).toMatchObject({
      party: { values: { morale: 3, renown: 0 }, conditions: [], stats: { morale: 3 } },
    })
    // Characters come and go; the party's sheet stays.
    const joined = structuredClone(session)
    joined.members = [newMember(partyOf(band), { id: 'kael' })]
    refreshParty(joined, partyOf(band))
    expect(joined.party?.values.morale).toBe(3)
    delete joined.members
    refreshParty(joined, partyOf(band))
    expect(joined.party?.values.morale).toBe(3)
  })

  it('a stat made of it and its value are one: effects on either change both, within its bounds', () => {
    const { session } = startTrip({ system: band, location: 'a', time: 7 * 60 })
    const sang = stepTrip({ system: band, world }, session, { type: 'action', id: 'sing' }).state
    expect(sang.stats.morale).toBe(4)
    expect(sang.party?.values).toEqual({ morale: 4, renown: 1 })
    // A table's effect on the stat lands on the sheet, at its minimum.
    const gloomy = applyResult(
      sang,
      { effects: { 'party.stats.morale': -9 } },
      band.bindings?.stats,
      partyOf(band),
    )
    expect(gloomy.party?.values.morale).toBe(0)
    expect(gloomy.stats.morale).toBe(0)
    // Changed by hand on the sheet, the stat follows; changed on the stat, the sheet does.
    const edited = structuredClone(gloomy)
    editPartySheet(edited, partyOf(band), { ...edited.party!, values: { morale: 5, renown: 1 } })
    expect(edited.stats.morale).toBe(5)
    const byStat = structuredClone(gloomy)
    byStat.stats.morale = 9
    expect(tripFacts({ system: band, world }, byStat)).toMatchObject({
      party: { values: { morale: 5 }, stats: { morale: 5 } },
    })
  })

  it('its conditions block what they say for the party', () => {
    const { session } = startTrip({ system: band, location: 'a', time: 7 * 60 })
    const fled = stepTrip({ system: band, world }, session, { type: 'action', id: 'flee' }).state
    expect(fled.party?.conditions).toHaveProperty('routed')
    expect(tripAvailability({ system: band, world }, fled).travel).toMatchObject({
      value: 'routed',
      who: 'party',
    })
  })

  it("a check's table reads and changes it", () => {
    const { session } = startTrip({ system: band, location: 'a', time: 6 * 60 })
    const oracle = createOracleEngine({ registry, random: sequence([0]) })
    const done = stepTrip({ system: band, world, oracle }, session, {
      type: 'wait',
      until: 8 * 60,
    })
    expect(done.entries.some((e) => e.text === 'Gloom (3)')).toBe(true)
    expect(done.state.party?.values.morale).toBe(0)
    // Saved and read back as plain data.
    expect(JSON.parse(JSON.stringify(done.state)).party.values.morale).toBe(0)
  })
})

describe('conditions that last a number of places', () => {
  // a — b — c — d, one place a step, a short one.
  const line: TravelWorld = {
    ...world,
    km: () => 1,
    neighbors: (h) => ({ a: ['b'], b: ['a', 'c'], c: ['b', 'd'], d: ['c'] })[h] ?? [],
    distance: (x, y) => Math.abs(x.charCodeAt(0) - y.charCodeAt(0)),
  }
  const at = (s: ReturnType<typeof startTrip>['session'], place: string) => {
    s = stepTrip({ system: band, world: line }, s, { type: 'setDestination', place }).state
    return stepTrip({ system: band, world: line }, s, { type: 'travel', until: 'place' })
  }

  it('are counted down as each place is entered, gone at none; those of rounds stay', () => {
    const { session } = startTrip({ system: band, location: 'a', time: 8 * 60 })
    session.members = [newMember(partyOf(band), { id: 'kael' })]
    refreshParty(session, partyOf(band))
    let s = stepTrip({ system: band, world: line }, session, { type: 'action', id: 'scout' }).state
    expect(s.party?.conditions.scouted).toMatchObject({ left: 2 })
    expect(s.members?.[0].conditions.wary).toMatchObject({ left: 1 })
    // Given in a, as b is entered: the member's one place is spent, the party's has one left.
    const toB = at(s, 'b')
    s = toB.state
    expect(s.travel.location).toBe('b')
    expect(s.party?.conditions.scouted).toMatchObject({ left: 1 })
    expect(tripFacts({ system: band, world: line }, s)).toMatchObject({
      party: { left: { scouted: 1 } },
    })
    expect(s.members?.[0].conditions.wary).toBeUndefined()
    // The journal says it's gone.
    expect(toB.entries).toContainEqual(
      expect.objectContaining({
        code: 'CHANGED',
        data: { path: 'characters.kael.conditions.wary', from: 1, to: 0 },
      }),
    )
    // A round's condition isn't counted by places.
    expect(s.members?.[0].conditions.dazed).toMatchObject({ left: 3 })
    const toC = at(s, 'c')
    s = toC.state
    expect(s.travel.location).toBe('c')
    expect(s.party?.conditions.scouted).toBeUndefined()
  })

  it('what lasts minutes is counted down as the trip’s time passes, gone when none are left', () => {
    const { session } = startTrip({ system: band, location: 'a', time: 8 * 60 })
    session.members = [newMember(partyOf(band), { id: 'kael' })]
    refreshParty(session, partyOf(band))
    // Given 90, then half an hour passes in the same action: 60 left.
    let s = stepTrip({ system: band, world: line }, session, { type: 'action', id: 'toast' }).state
    expect(s.members?.[0].conditions.heartened).toMatchObject({ left: 60 })
    // An hour's rest spends the rest, and the journal says it's gone.
    const rested = stepTrip({ system: band, world: line }, s, { type: 'action', id: 'rest' })
    s = rested.state
    expect(s.members?.[0].conditions.heartened).toBeUndefined()
    expect(rested.entries).toContainEqual(
      expect.objectContaining({
        code: 'CHANGED',
        data: { path: 'characters.kael.conditions.heartened', from: 1, to: 0 },
      }),
    )
    // A wait counts too: given again, part of a march spends part of it.
    s = applyResult(
      s,
      { effects: { 'characters.kael.conditions.heartened': 120 } },
      {},
      partyOf(band),
    )
    s = stepTrip({ system: band, world: line }, s, {
      type: 'wait',
      until: s.travel.time + 45,
    }).state
    expect(s.members?.[0].conditions.heartened).toMatchObject({ left: 75 })
  })
})
