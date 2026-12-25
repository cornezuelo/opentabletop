import { createCharacter } from '@open-tabletop/character-engine'
import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { corePack, greyMarchesPack } from './core.testing'
import type { SessionState } from './index'
import { newMember } from './party'
import { partyOf, startTrip, stepTrip, travelSystems } from './trip'

/**
 * A made-up system: the guide finds the way (an action taken by whoever holds the role,
 * `by: roles.guide`), rolling a table that reads them as `acting` and tires them; a parameter
 * names who tends whom (`by: params.healer`); nobody in a role, nobody takes it.
 */
const PACK = [
  { path: 'by/pack.yaml', content: 'id: by\nversion: 0.1.0\nlocale: en\nformat: 15\n' },
  {
    path: 'by/system.yaml',
    content:
      'kind: system\nname: By\ntravel: travel-rules.default\nsheet: sheet.hero\nbindings: bindings.default\n',
  },
  {
    path: 'by/rules.yaml',
    content: `
kind: sheet
id: hero
values:
  pathfinding: { default: 1, min: 0 }
  fatigue: { default: 0, min: 0, max: 3 }
conditions:
  tired: { name: Tired }
  tended: { name: Tended }
---
kind: bindings
id: default
on: {}
roles:
  guide: { name: Guide }
  scout: { name: Scout }
---
kind: table
id: way
roll: '1d6 + {{acting.values.pathfinding}}'
modes: [roll-modes.sure]
modeWhen:
  roll-modes.sure: { acting.values.pathfinding: { gte: 3 } }
entries:
  - { range: 1-5, result: 'Lost', effects: { acting.values.fatigue: 2, acting.conditions.tired: true } }
  - { range: 6-20, result: 'Found', effects: { acting.values.fatigue: 1 } }
---
kind: roll-modes
id: default
modes:
  sure: { name: Sure, extra: 1, keep: highest }
---
kind: travel-rules
travel: { hoursPerDay: 8, start: '07:00' }
terrains: { plains: { multiplier: 1 } }
modes: { walk: { kmPerDay: 24 } }
actions:
  march: { do: [{ travel.move: destination }] }
  find-way:
    do:
      - { do: actions.way, by: roles.guide }
      - { do: actions.way, by: roles.scout }
      - { say: 'Back with {{acting.name}}' }
  way:
    when: { trip.doing: { exists: true } }
    hideWhenUnavailable: true
    do:
      - { roll: table.way }
      - { when: { acting.conditions: tired }, say: '{{acting.name}} is tired' }
  tend:
    params:
      healer: { name: Who tends?, from: party.members }
    do:
      - { ask: params.healer }
      - { do: actions.tended, by: params.healer }
  tended:
    when: { trip.doing: { exists: true } }
    hideWhenUnavailable: true
    do:
      - { effects: { acting.conditions.tended: true, acting.values.fatigue: -1 } }
`,
  },
]

const world: TravelWorld = {
  km: () => 24,
  place: () => ({ terrain: 'plains' }),
  neighbors: () => [],
  distance: () => 0,
  connections: () => [],
}

function begin(seed: number) {
  const { registry, diagnostics } = loadPacks(PACK)
  expect(diagnostics).toEqual([])
  const { systems, problems } = travelSystems(registry)
  expect(problems).toEqual([])
  const system = systems.find((s) => s.id === 'by')!
  const sheet = system.sheet!
  const members = [
    createCharacter(sheet.def, sheet.id, { id: 'ana', name: 'Ana' }),
    createCharacter(sheet.def, sheet.id, { id: 'bo', name: 'Bo' }),
  ]
  members[1].values.pathfinding = 3
  const { session } = startTrip({ system, location: 'a', time: 8 * 60, seed: 's', members })
  const options = { system, world, oracle: createOracleEngine({ registry, random: seeded(seed) }) }
  const s: SessionState = { ...session, acting: 'ana', roles: { guide: 'bo' } }
  return { options, session: s }
}

const member = (s: SessionState, id: string) => s.members!.find((m) => m.id === id)!

describe('an action taken by another (by:)', () => {
  it('rolls as whoever holds the role: its modes, its rolls and what they do are theirs', () => {
    for (let seed = 0; seed < 12; seed++) {
      const { options, session } = begin(seed)
      const out = stepTrip(options, session, { type: 'action', id: 'find-way' })
      // Bo guides: Bo's fatigue, never Ana's; Ana acts again after it.
      expect(member(out.state, 'bo').values.fatigue).toBeGreaterThanOrEqual(1)
      expect(member(out.state, 'ana').values.fatigue).toBe(0)
      expect(out.state.acting).toBe('ana')
      // Bo's Pathfinding 3 rolls it in its mode by itself (two dice, the best kept), named his.
      const rolled = out.entries.find((e) => e.code === 'ROLLED')
      expect(rolled?.data?.who).toBe('bo')
      expect(JSON.stringify(rolled?.data?.rolls)).toContain('sure')
      // The line of the action says who took it.
      expect(out.entries).toContainEqual(
        expect.objectContaining({
          code: 'ACTION_TAKEN',
          data: expect.objectContaining({ action: 'way', by: 'bo', name: 'Bo' }),
        }),
      )
      // Nobody scouts: not taken, and the journal says so.
      expect(out.entries).toContainEqual(
        expect.objectContaining({
          code: 'ACTION_NOBODY',
          data: expect.objectContaining({ action: 'way', by: 'roles.scout' }),
        }),
      )
      const said = out.entries.filter((e) => e.code === 'SAID').map((e) => e.data?.text)
      expect(said.at(-1)).toBe('Back with Ana')
      // A condition the roll gave is seen by the step after it, as theirs.
      if (member(out.state, 'bo').conditions.tired) expect(said).toContain('Bo is tired')
    }
  })

  it('is taken by the one a parameter chose, after asking', () => {
    const { options, session } = begin(1)
    const tired = {
      ...session,
      members: session.members!.map((m) => ({ ...m, values: { ...m.values, fatigue: 2 } })),
    }
    let out = stepTrip(options, tired, { type: 'action', id: 'tend' })
    expect(out.state.travel.waiting?.ask).toBe('healer')
    out = stepTrip(options, out.state, { type: 'resume', choice: 'bo' })
    expect(member(out.state, 'bo').conditions.tended).toBeDefined()
    expect(member(out.state, 'bo').values.fatigue).toBe(1)
    expect(member(out.state, 'ana').conditions.tended).toBeUndefined()
    expect(member(out.state, 'ana').values.fatigue).toBe(2)
  })
})

describe('the bundled packs take actions by another', () => {
  const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
  const { systems } = travelSystems(registry)
  const heath: TravelWorld = {
    km: () => 1,
    place: () => ({ terrain: 'heath' }),
    neighbors: () => [],
    distance: () => 0,
    connections: () => [],
  }
  const play = (id: string, seed: number) => {
    const system = systems.find((s) => s.id === id)!
    const rules = partyOf(system)
    const members = [
      newMember(rules, { id: 'kael', name: 'Kael' }),
      newMember(rules, { id: 'mara', name: 'Mara' }),
    ]
    const options = {
      system,
      world: heath,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
    }
    return { options, members, rules }
  }

  it('the Grey Marches: the lookout keeps the watch at camp, rolling under their Stealth', () => {
    let bleary = 0
    let sharp = 0
    for (let seed = 0; seed < 20; seed++) {
      const { options, members } = play('grey-marches', seed)
      members[1].values.stealth = 3
      const { session } = startTrip({
        system: options.system,
        location: 'a',
        members,
        seed: `w${seed}`,
        time: 20 * 60,
      })
      const out = stepTrip(
        options,
        { ...session, acting: 'kael', roles: { lookout: 'mara' } },
        { type: 'action', id: 'camp' },
      )
      const watch = out.entries.find(
        (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'grey-marches/night-watch',
      )
      expect(watch).toBeDefined()
      expect(out.entries).toContainEqual(
        expect.objectContaining({
          code: 'ACTION_TAKEN',
          data: expect.objectContaining({ action: 'keep-watch', by: 'mara', name: 'Mara' }),
        }),
      )
      // Whoever nodded off is Mara, never Kael (who acts).
      expect(out.state.members!.find((m) => m.id === 'kael')!.conditions.bleary).toBeUndefined()
      if (out.state.members!.find((m) => m.id === 'mara')!.conditions.bleary) bleary++
      else sharp++
    }
    expect(bleary).toBeGreaterThan(0)
    expect(sharp).toBeGreaterThan(0)
    // Nobody on watch: nobody keeps it, and the journal says so.
    const { options, members } = play('grey-marches', 1)
    const { session } = startTrip({
      system: options.system,
      location: 'a',
      members,
      seed: 'x',
      time: 20 * 60,
    })
    const alone = stepTrip(options, { ...session, acting: 'kael' }, { type: 'action', id: 'camp' })
    expect(alone.entries).toContainEqual(
      expect.objectContaining({
        code: 'ACTION_NOBODY',
        data: expect.objectContaining({ action: 'keep-watch', by: 'roles.lookout' }),
      }),
    )
  })

  it('Core: a breather is taken by the companion chosen', () => {
    const { options, members } = play('core', 1)
    for (const m of members) m.values.health = 1
    const { session } = startTrip({
      system: options.system,
      location: 'a',
      members,
      seed: 'b',
      time: 9 * 60,
    })
    let out = stepTrip(options, { ...session, acting: 'kael' }, { type: 'action', id: 'breather' })
    expect(out.state.travel.waiting?.ask).toBe('who')
    out = stepTrip(options, out.state, { type: 'resume', choice: 'mara' })
    expect(out.state.members!.find((m) => m.id === 'mara')!.values.health).toBe(2)
    expect(out.state.members!.find((m) => m.id === 'kael')!.values.health).toBe(1)
    expect(out.state.travel.time).toBe(9 * 60 + 10)
  })
})
