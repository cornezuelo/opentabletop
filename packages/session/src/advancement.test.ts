import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import { createCharacter } from '@open-tabletop/character-engine'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { startTrip, stepTrip, travelSystems, tripAvailability } from './trip'

/**
 * A made-up system (docs/advancement.md): knacks are items in a place of their own, each
 * of a tier a character's level must reach (`needs:`); a level gained is a choice of a
 * knack the one rising may learn now (`from: items.knacks`, `where:` on the entry).
 */
const PACK = [
  { path: 'rise/pack.yaml', content: 'id: rise\nversion: 0.1.0\nlocale: en\nformat: 15\n' },
  {
    path: 'rise/system.yaml',
    content:
      'kind: system\nname: Rise\ntravel: travel-rules.default\nsheet: sheet.hero\nitems: [items.knacks]\n',
  },
  {
    path: 'rise/rules.yaml',
    content: `
kind: sheet
id: hero
values:
  level: { default: 1, min: 1 }
  xp: { default: 0, min: 0 }
items:
  fields:
    tier: { min: 1 }
  places:
    knacks: { tags: [knack], takes: { item.tags: knack }, carried: false, display: cards }
---
kind: items
id: knacks
items:
  quick: { name: Quick, tags: [knack], tier: 1, fits: { place.tags: knack } }
  sure: { name: Sure-footed, tags: [knack], tier: 2, fits: { place.tags: knack }, needs: { self.values.level: { gte: 2 } } }
  grim: { name: Grim, tags: [knack], tier: 3, fits: { place.tags: knack }, needs: { self.values.level: { gte: 3 } } }
  lucky: { name: Lucky, tags: [knack, rare], tier: 1, fits: { place.tags: knack } }
---
kind: travel-rules
travel: { hoursPerDay: 8, start: '07:00' }
terrains: { plains: { multiplier: 1 } }
modes: { walk: { kmPerDay: 24 } }
values:
  first: { name: First letter }
actions:
  march: { do: [{ travel.move: destination }] }
  train: { do: [{ effects: { acting.items.grim: 1 } }] }
  # Whom to send: only one of the party of level 2 or more (each listed one as candidate).
  send:
    params:
      who: { from: party.members, where: { 'characters[candidate].values.level': { gte: 2 } } }
    do: [{ ask: params.who }]
  # Asked first: the trip panel offers it while its catalogue has something to choose.
  study:
    params:
      knack: { name: Which knack?, from: items.knacks, where: { item.tags: rare } }
    do:
      - { ask: params.knack }
      - { effects: { 'acting.items[params.knack]': 1 } }
  rise:
    params:
      knack: { name: Which knack?, from: items.knacks, where: { not: { item.tags: rare } } }
    do:
      - { effects: { acting.values.level: 1 } }
      - { ask: params.knack }
      - { effects: { 'acting.items[params.knack]': 1 } }
  # The catalogue's list read with the day's values and the parameters written into a text.
  seek:
    params:
      kind: { choices: [are, nope] }
      knack: { name: Which knack?, from: items.knacks, where: { item.tags: '{{today.first}}{{params.kind}}' } }
    do:
      - { set: { first: r } }
      - { ask: params.knack }
      - { effects: { 'acting.items[params.knack]': 1 } }
  # A reaction for each member that waits for a choice: still theirs when it goes on.
  grow:
    on: { when: { acting.values.xp: { gte: 1 } }, for: party.members }
    params:
      knack: { name: Which knack?, from: items.knacks, where: { not: { item.tags: rare } } }
    do:
      - { effects: { acting.values.xp: -1, acting.values.level: 1 } }
      - { pause: true }
      - { ask: params.knack }
      - { effects: { 'acting.items[params.knack]': 1 } }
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

function begin() {
  const { registry, diagnostics } = loadPacks(PACK)
  expect(diagnostics).toEqual([])
  const { systems, problems } = travelSystems(registry)
  expect(problems).toEqual([])
  const system = systems.find((s) => s.id === 'rise')!
  const sheet = system.sheet!
  const members = [createCharacter(sheet.def, sheet.id, { id: 'ana', name: 'Ana' })]
  const { session } = startTrip({ system, location: 'a', time: 8 * 60, seed: 'r', members })
  const options = { system, world, oracle: createOracleEngine({ registry, random: seeded(1) }) }
  return { system, options, session: { ...session, acting: 'ana' } }
}

describe('advancement: a choice listed from a catalogue', () => {
  it('offers the entries its where and their needs allow, read with the level just gained', () => {
    const { options, session } = begin()
    // Level 1 → 2: Quick and Sure-footed (tier 2 needs level 2, met by the step before);
    // Grim needs 3; Lucky is rare, left out by where.
    // Offered as a button: its catalogue has something to choose (the trip panel's availability).
    expect(tripAvailability(options, session).study).toBeUndefined()
    let done = stepTrip(options, session, { type: 'action', id: 'rise' })
    expect(done.state.travel.waiting).toMatchObject({ ask: 'knack', choices: ['quick', 'sure'] })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'sure' })
    const ana = done.state.members![0]
    expect(ana.values.level).toBe(2)
    expect(ana.items!.map((i) => [i.id, i.place])).toEqual([['sure', 'knacks']])
    // The next level offers Grim too.
    done = stepTrip(options, done.state, { type: 'action', id: 'rise' })
    expect(done.state.travel.waiting?.choices).toEqual(['quick', 'sure', 'grim'])
  })

  it('a reaction for a member that waits for the player is still theirs when it goes on', () => {
    const { options, session } = begin()
    const bo = createCharacter(options.system.sheet!.def, options.system.sheet!.id, {
      id: 'bo',
      name: 'Bo',
      values: { xp: 1 },
    })
    const two = { ...session, members: [...session.members!, bo] }
    // Ana acts; Bo's experience brings his reaction, which waits (a pause, then a choice).
    let done = stepTrip(options, two, { type: 'action', id: 'march' })
    expect(done.state.travel.waiting).toMatchObject({ action: 'grow' })
    expect(done.state.acting).toBe('bo')
    done = stepTrip(options, done.state, { type: 'resume' })
    // Listed for Bo as he is now (level 2): Sure-footed too.
    expect(done.state.travel.waiting).toMatchObject({ ask: 'knack', choices: ['quick', 'sure'] })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'sure' })
    const [ana, him] = done.state.members!
    expect(him!.items!.map((i) => i.id)).toEqual(['sure'])
    expect(ana!.items ?? []).toEqual([])
    // Done: Ana acts again.
    expect(done.state.acting).toBe('ana')
    expect(done.state.reactingFor).toBeUndefined()
  })

  it('given by an effect without what it needs, it is given all the same, and said', () => {
    const { options, session } = begin()
    const done = stepTrip(options, session, { type: 'action', id: 'train' })
    expect(done.state.members![0].items!.map((i) => i.id)).toEqual(['grim'])
    expect(done.entries.find((e) => e.code === 'ITEM_NEEDS_UNMET')?.data).toEqual({
      path: 'characters.ana.items.grim',
    })
  })

  it('where: reads the values of the day and variables written into a text', () => {
    const { options, session } = begin()
    // `r` + `are`: the rare one alone, so it's that one.
    let done = stepTrip(options, session, { type: 'action', id: 'seek', with: { kind: 'are' } })
    expect(done.state.travel.waiting).toMatchObject({ ask: 'knack', choices: ['lucky'] })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'lucky' })
    expect(done.state.members![0].items!.map((i) => i.id)).toEqual(['lucky'])
    // `r` + `nope`: nothing listed, nothing asked.
    done = stepTrip(options, session, { type: 'action', id: 'seek', with: { kind: 'nope' } })
    expect(done.state.travel.waiting).toBeUndefined()
  })

  it('where: keeps the listed ones of the trip it holds for, each read as candidate', () => {
    const { options, session } = begin()
    // Ana is level 1: nobody to send, so it isn't to be taken.
    let done = stepTrip(options, session, { type: 'action', id: 'send' })
    expect(done.state.travel.waiting).toBeUndefined()
    expect(done.entries.some((e) => e.code === 'ACTION_TAKEN')).toBe(false)
    done = stepTrip(options, done.state, { type: 'action', id: 'rise' })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'quick' })
    // Ana alone is listed now: she's the one, nothing asked.
    done = stepTrip(options, done.state, { type: 'action', id: 'send' })
    expect(done.state.travel.waiting).toBeUndefined()
    expect(done.entries.some((e) => e.code === 'ACTION_TAKEN')).toBe(true)
  })
})
