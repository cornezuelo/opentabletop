import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { sequence } from '@open-tabletop/random'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { newMember } from './party'
import { corePack, greyMarchesPack } from './core.testing'
import { partyOf, settleTrip, startTrip, stepTrip, travelSystems, type TravelSystem } from './trip'
import { applyResult, type SessionState } from './index'

/** A made-up system whose rules react: to the food running out, to a member falling. */
const pack = (extra = '') => [
  { path: 'r/pack.yaml', content: 'id: r\nversion: 0.1.0\nlocale: en\nformat: 15\n' },
  {
    path: 'r/system.yaml',
    content:
      'kind: system\ntravel: travel-rules.default\nbindings: bindings.default\nsheet: sheet.hero\npartySheet: sheet.band\n',
  },
  {
    path: 'r/sheet.yaml',
    content: `
kind: sheet
id: hero
values:
  health: { default: 3, min: 0, max: 3 }
  grit: { default: 2 }
conditions:
  down: {}
---
kind: sheet
id: band
values:
  food: { default: 6, min: 0 }
`,
  },
  {
    path: 'r/travel.yaml',
    content: `
kind: travel-rules
travel: { hoursPerDay: 8, start: '07:00' }
terrains: { plains: { multiplier: 1 } }
modes: { walk: { kmPerDay: 24 } }
actions:
  feast: { do: [{ effects: { party.values.food: '=0' } }] }
  restock: { do: [{ effects: { party.values.food: 3 } }] }
  hurt-mara: { do: [{ effects: { characters.mara.values.health: '=0' } }] }
  starving:
    on: { when: { party.values.food: { lte: 0 } } }
    do: [{ effects: { party.members.values.grit: -1 } }]
  fall:
    on: { when: { acting.values.health: { lte: 0 } }, for: party.members }
    do: [{ effects: { acting.conditions.down: true } }]
${extra}
---
kind: bindings
`,
  },
]

const world: TravelWorld = {
  km: () => 24,
  place: () => ({ terrain: 'plains' }),
  neighbors: (h) => (h === 'a' ? ['b'] : ['a']),
  distance: (x, y) => (x === y ? 0 : 1),
  connections: () => [],
}

const systemOf = (extra = '') => {
  const { registry } = loadPacks(pack(extra))
  const result = travelSystems(registry)
  const system = result.systems.find((s) => s.id === 'r')!
  return { system, registry, problems: result.problems }
}

describe('reactions: moments written as conditions', () => {
  const { system, registry } = systemOf()
  const party = partyOf(system)
  const oracle = createOracleEngine({ registry, random: sequence([0]) })
  const start = (mara = {}) =>
    startTrip({
      system,
      location: 'a',
      members: [
        newMember(party, { id: 'kael' }),
        newMember(party, { id: 'mara', values: { ...mara } }),
      ],
    }).session
  const act = (s: SessionState, id: string) =>
    stepTrip({ system, world, oracle }, s, { type: 'action', id })
  const grit = (s: SessionState) => s.members!.map((m) => m.values.grit)

  it('comes once as its condition turns true, and again only after it stopped holding', () => {
    let s = act(start(), 'feast').state
    expect(grit(s)).toEqual([1, 1])
    // Still out of food: nothing more.
    s = act(s, 'feast').state
    expect(grit(s)).toEqual([1, 1])
    // Food again, then none: it comes again.
    s = act(s, 'restock').state
    expect(grit(s)).toEqual([1, 1])
    const again = act(s, 'feast')
    expect(grit(again.state)).toEqual([0, 0])
    expect(again.entries.map((e) => e.code)).toContain('ACTION_TAKEN')
  })

  it('checked for each member, played with that member acting, then who acted before', () => {
    const hurt = act({ ...start(), acting: 'kael' }, 'hurt-mara')
    const [kael, mara] = hurt.state.members!
    expect(mara.conditions).toHaveProperty('down')
    expect(kael.conditions).not.toHaveProperty('down')
    expect(hurt.state.acting).toBe('kael')
    expect(hurt.entries).toContainEqual(
      expect.objectContaining({ code: 'REACTED', data: { who: 'mara' } }),
    )
  })

  it('what has no memory counts as not holding: a new trip, a member joining', () => {
    // Mara starts at 0: a new trip plays it on its first step.
    const first = act(start({ health: 0 }), 'restock')
    expect(first.state.members![1].conditions).toHaveProperty('down')
    // Someone joins at 0, by hand: settled at once.
    const joined = settleTrip(
      { system, world },
      {
        ...first.state,
        members: [...first.state.members!, newMember(party, { id: 'pip', values: { health: 0 } })],
      },
    )
    expect(joined.state.members![2].conditions).toHaveProperty('down')
  })

  it('a trip saved before reactions takes what holds as its memory, firing nothing', () => {
    const old = { ...start({ health: 0 }) }
    delete old.reactions
    const played = act(old, 'restock').state
    expect(played.members![1].conditions).not.toHaveProperty('down')
    expect(played.reactions).toEqual([expect.stringMatching(/\|mara$/)])
  })

  it('stops a reaction that sets itself off, with a line', () => {
    const looping = systemOf(`
  ping:
    on: { when: { characters.kael.values.grit: { gte: 2 } } }
    do: [{ effects: { characters.kael.values.grit: '=1' } }]
  pong:
    on: { when: { characters.kael.values.grit: { lte: 1 } } }
    do: [{ effects: { characters.kael.values.grit: '=2' } }]
`)
    const s = startTrip({
      system: looping.system,
      location: 'a',
      members: [newMember(partyOf(looping.system), { id: 'kael' })],
    }).session
    const done = stepTrip({ system: looping.system, world, oracle }, s, {
      type: 'action',
      id: 'restock',
    })
    expect(done.entries.filter((e) => e.code === 'REACTIONS_LOOP')).toHaveLength(1)
    expect(done.entries.filter((e) => e.code === 'ACTION_TAKEN').length).toBeLessThanOrEqual(11)
  })

  it('refuses a moment written as a condition that is not one', () => {
    const { problems } = systemOf(`
  bad: { on: { for: party.members }, do: [{ time: 1 }] }
  worse: { on: { when: { a: { gt: [] } } }, do: [{ time: 1 }] }
`)
    expect(problems.map((p) => p.message).join('\n')).toMatch(/needs when, unless, lost or gained/)
    expect(problems.length).toBeGreaterThanOrEqual(2)
  })

  describe('as a value is lost or gained', () => {
    const watching = systemOf(`
  hurt-kael: { do: [{ effects: { characters.kael.values.health: -1 } }] }
  heal-kael: { do: [{ effects: { characters.kael.values.health: 1 } }] }
  hurt-both: { do: [{ effects: { party.members.values.health: -1 } }] }
  shaken:
    on: { lost: acting.values.health, unless: { acting.values.grit: { lte: 0 } }, for: party.members }
    do: [{ effects: { acting.values.grit: -1 } }]
  hungry:
    on: { gained: party.values.food }
    do: [{ effects: { party.members.values.grit: 1 } }]
`)
    const begin = () =>
      startTrip({
        system: watching.system,
        location: 'a',
        members: [
          newMember(partyOf(watching.system), { id: 'kael' }),
          newMember(partyOf(watching.system), { id: 'mara' }),
        ],
      }).session
    const take = (s: SessionState, id: string) =>
      stepTrip({ system: watching.system, world, oracle }, s, { type: 'action', id })

    it('comes each time the value goes down, however often, for whoever lost it', () => {
      // The first step only notes what each value is.
      let s = take(begin(), 'restock').state
      expect(grit(s)).toEqual([2, 2])
      s = take(s, 'hurt-kael').state
      expect(grit(s)).toEqual([1, 2])
      // Lower again: again, with no need to stop holding first.
      s = take(s, 'hurt-kael').state
      expect(grit(s)).toEqual([0, 2])
      // Going up brings nothing.
      s = take(s, 'heal-kael').state
      expect(grit(s)).toEqual([0, 2])
    })

    it('several at once come one after another; its unless keeps it away', () => {
      let s = take(begin(), 'restock').state
      const both = take(s, 'hurt-both')
      expect(grit(both.state)).toEqual([1, 1])
      expect(both.entries.filter((e) => e.code === 'REACTED')).toHaveLength(2)
      s = {
        ...both.state,
        members: both.state.members!.map((m) => ({ ...m, values: { ...m.values, grit: 0 } })),
      }
      s = take(s, 'hurt-both').state
      expect(grit(s)).toEqual([0, 0])
    })

    it('gained: as the value goes up', () => {
      // Running out of food (the system's _starving_): 1 grit each.
      let s = take(begin(), 'feast').state
      expect(grit(s)).toEqual([1, 1])
      s = take(s, 'restock').state
      expect(grit(s)).toEqual([2, 2])
    })
  })

  it('refuses a moment that is both lost and gained', () => {
    const { problems } = systemOf(`
  both: { on: { lost: party.values.food, gained: party.values.food }, do: [{ time: 1 }] }
`)
    expect(problems.map((p) => p.message).join('\n')).toMatch(/not both/)
  })

  it('refuses an action for each member that no moment takes', () => {
    const { problems } = systemOf(`
  lonely: { for: party.members, do: [{ time: 1 }] }
`)
    expect(problems.map((p) => p.message).join('\n')).toMatch(/for: party.members is for an action/)
  })
})

describe('the bundled packs: moments as a value is lost or gained', () => {
  const reg = loadPacks([...corePack(), ...greyMarchesPack()]).registry
  const bundled = travelSystems(reg)
  const core = bundled.systems.find((s) => s.id === 'core')!
  const marches = bundled.systems.find((s) => s.id === 'grey-marches')!
  const play = (system: TravelSystem, roll: number) => ({
    system,
    world,
    oracle: createOracleEngine({ registry: reg, random: sequence([roll]) }),
    random: sequence([roll]),
  })
  /** A change by hand, then the trip settled as after one. */
  const change = (
    system: TravelSystem,
    s: SessionState,
    effects: Record<string, string>,
    roll = 0,
  ) =>
    stepTrip(play(system, roll), applyResult(s, { effects }, {}, partyOf(system)), {
      type: 'moment',
      at: '',
    })

  it("Core's Hard lessons: each loss of health while Wounded, 1 experience", () => {
    const ana = newMember(partyOf(core), { id: 'ana', name: 'Ana' }, { kit: [] })
    let s = startTrip({ system: core, location: 'a', time: 8 * 60, members: [ana] }).session
    s = change(core, s, { 'characters.ana.values.xp': '=0' }).state
    // Not Wounded: a loss teaches nothing.
    s = change(core, s, { 'characters.ana.values.health': '-1' }).state
    expect(s.members![0].values.xp).toBe(0)
    s = change(core, s, { 'characters.ana.conditions.wounded': 'true' }).state
    s = change(core, s, { 'characters.ana.values.health': '-1' }).state
    expect(s.members![0].values.xp).toBe(1)
    // Again: it comes at every loss.
    s = change(core, s, { 'characters.ana.values.health': '-1' }).state
    expect(s.members![0].values.xp).toBe(2)
  })

  it("the Grey Marches' Fear takes hold: each gain of dread, the nerve die against it", () => {
    const kael = newMember(partyOf(marches), { id: 'kael', name: 'Kael' }, { kit: [] })
    let s = startTrip({ system: marches, location: 'a', time: 8 * 60, members: [kael] }).session
    s = change(marches, s, {
      'characters.kael.values.nerve': '=8',
      'characters.kael.values.dread': '=0',
      'party.values.morale': '=5',
    }).state
    // A 1 on the d8, at or under the dread gained: the Company loses heart.
    const shaken = change(marches, s, { 'characters.kael.values.dread': '1' }, 0)
    expect(shaken.state.members![0].values.dread).toBe(1)
    expect(shaken.state.party?.values.morale ?? shaken.state.stats.morale).toBe(4)
    // An 8, over it: they master their fear.
    const steady = change(marches, shaken.state, { 'characters.kael.values.dread': '1' }, 0.99)
    expect(steady.state.members![0].values.dread).toBe(2)
    expect(steady.state.party?.values.morale ?? steady.state.stats.morale).toBe(4)
    // Dread emptied: nothing.
    const emptied = change(marches, steady.state, { 'characters.kael.values.dread': '=0' }, 0)
    expect(emptied.state.party?.values.morale ?? emptied.state.stats.morale).toBe(4)
  })
})
