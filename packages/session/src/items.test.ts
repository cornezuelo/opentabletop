import { loadPacks } from '@open-tabletop/oracle-engine'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { itemFromCatalogue, lookupItems } from '@open-tabletop/character-engine'
import { describe, expect, it } from 'vitest'
import { characterFromOtd, characterToOtd, newMember, waitingForRoom } from './party'
import { partyOf, startTrip, stepTrip, travelSystems, tripAvailability, tripFacts } from './trip'

/** A system whose companions carry items from its catalogue: torches burn, packs fill. */
const PACK = [
  { path: 'delve/pack.yaml', content: 'id: delve\nversion: 0.1.0\nlocale: en\nformat: 15\n' },
  {
    path: 'delve/system.yaml',
    content:
      'kind: system\nname: Delve\ntravel: travel-rules.default\nsheet: sheet.delver\nitems: [items.gear]\n',
  },
  {
    path: 'delve/sheet.yaml',
    content: `
kind: sheet
id: delver
values:
  load: { from: { sum: items.slots } }
conditions:
  laden: { when: { self.values.load: { gt: 3 } }, blocks: [travel.move] }
items:
  fields:
    slots: { default: 1, min: 0 }
    uses: { min: 0, spent: true }
    # A field bounded by another of the item's own: each its own size.
    size: { min: 1 }
    filled: { min: 0, max: '{{item.size}}' }
  places:
    hands: { tags: [hand], room: 2 }
    pack: { tags: [pack], room: 6 }
  size: slots
`,
  },
  {
    path: 'delve/gear.yaml',
    content: `
kind: items
id: gear
items:
  torch: { name: Torch, uses: 2, tags: [light] }
  rope: { name: Rope, tags: [climbing] }
  anvil: { name: Anvil, slots: 4, weight: 9 }
  hourglass: { name: Hourglass, size: 3, filled: 0, slots: 0 }
`,
  },
  {
    path: 'delve/travel.yaml',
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
    do: [{ travel.move: '{{params.until}}' }]
  camp: { do: [{ time: '07:00' }] }
  light:
    when: { characters.kael.items.tags: light }
    do: [{ effects: { party.members.items.torch.uses: -1 } }]
  scavenge: { do: [{ effects: { characters.kael.items.rope: 2, characters.kael.items.wand: 1 } }] }
  haul: { do: [{ effects: { characters.kael.items.anvil: 1 } }] }
  # A field named by what a step sets (\`[part]\`): whichever it is, no warning.
  wear:
    params: { item: { from: acting.carried.keys } }
    do: [{ effects: { 'acting.items[params.item][part]': 1 } }]
  # What a step changed on the one acting, read by a step after it in the same action.
  turn:
    do:
      - { effects: { acting.items.hourglass.filled: 2 } }
      - { id: full, when: { acting.items.hourglass.filled: { gte: 3 } }, say: Out of sand. }
  # A value reading the one chosen (\`[params.item]\` in its \`{{…}}\`): its uses doubled.
  mend:
    params: { item: { name: Which?, from: acting.carried.keys } }
    do:
      - { ask: params.item }
      - { effects: { 'acting.items[params.item].uses': '{{acting.items[params.item].uses}}' } }
`,
  },
]

const { registry, diagnostics } = loadPacks(PACK)
const { systems, problems } = travelSystems(registry)
const delve = systems.find((s) => s.id === 'delve')!
const world: TravelWorld = {
  km: () => 24,
  place: () => ({ terrain: 'plains' }),
  neighbors: (h) => (h === 'a' ? ['b'] : ['a']),
  distance: (x, y) => (x === y ? 0 : 1),
  connections: () => [],
}
const lookup = lookupItems(delve.items!)
const kael = () => {
  const m = newMember(partyOf(delve), { id: 'kael', name: 'Kael' })
  m.items = [
    {
      ...itemFromCatalogue(delve.sheet!.def.items, 'delve/gear', 'torch', lookup('torch')!.item),
      key: 'torch',
      place: 'hands',
    },
  ]
  return m
}

describe('items in a trip', () => {
  it("a system names its catalogues; a field its sheet doesn't declare is a warning", () => {
    expect(diagnostics.filter((d) => d.severity === 'error')).toEqual([])
    expect(delve.items?.map((c) => c.id)).toEqual(['delve/gear'])
    expect(problems.map((p) => [p.severity, p.message])).toEqual([
      ['warning', 'the sheet declares no item field "weight" (items.fields in the sheet)'],
    ])
  })

  it("effects give, spend and take a member's items, and the journal says so", () => {
    const { session } = startTrip({ system: delve, location: 'a', time: 8 * 60, members: [kael()] })
    let done = stepTrip({ system: delve, world }, session, { type: 'action', id: 'light' })
    expect(done.state.members![0].items![0]).toMatchObject({ count: 1, fields: { uses: 1 } })
    done = stepTrip({ system: delve, world }, done.state, { type: 'action', id: 'light' })
    expect(done.state.members![0].items).toEqual([])
    expect(done.entries.map((e) => e.code)).toContain('ITEM_SPENT')
    // Nothing tagged light left: the action isn't open.
    expect(tripAvailability({ system: delve, world }, done.state)).toHaveProperty('light')
    done = stepTrip({ system: delve, world }, done.state, { type: 'action', id: 'scavenge' })
    expect(done.state.members![0].items).toEqual([
      expect.objectContaining({ id: 'rope', count: 2, place: 'hands', from: 'delve/gear' }),
    ])
    expect(done.entries.find((e) => e.code === 'UNKNOWN_ITEM')?.data).toEqual({
      path: 'characters.kael.items.wand',
    })
    expect(
      done.entries.find(
        (e) => e.code === 'CHANGED' && e.data?.path === 'characters.kael.items.rope',
      )?.data,
    ).toMatchObject({ from: 0, to: 2 })
  })

  it('a field bounded by the item’s own fields; a later step reads what an earlier one changed', () => {
    const glass = kael()
    glass.items = [
      {
        ...itemFromCatalogue(
          delve.sheet!.def.items,
          'delve/gear',
          'hourglass',
          lookup('hourglass')!.item,
        ),
        key: 'hourglass',
        place: 'pack',
      },
    ]
    const { session } = startTrip({ system: delve, location: 'a', time: 8 * 60, members: [glass] })
    let state: typeof session = { ...session, acting: 'kael' }
    const said: number[] = []
    for (let i = 0; i < 2; i++) {
      const done = stepTrip({ system: delve, world }, state, { type: 'action', id: 'turn' })
      said.push(done.entries.filter((e) => e.code === 'SAID').length)
      state = done.state
      // Filled 2, then up to its own 3, never past it.
      expect(state.members![0].items![0].fields.filled).toBe(i === 0 ? 2 : 3)
    }
    // Only the second turn saw it full, in the same action.
    expect(said).toEqual([0, 1])
  })

  it('an action asks which of what one holds (acting.carried.keys); its effect reads the one chosen', () => {
    const { session } = startTrip({ system: delve, location: 'a', time: 8 * 60, members: [kael()] })
    let done = stepTrip(
      { system: delve, world },
      { ...session, acting: 'kael' },
      { type: 'action', id: 'mend', with: { item: 'torch' } },
    )
    for (let i = 0; i < 3 && done.state.travel.waiting; i++)
      done = stepTrip({ system: delve, world }, done.state, {
        type: 'resume',
        choice: 'torch',
      } as never)
    expect(done.state.members![0].items![0].fields.uses).toBe(4)
  })

  it('conditions read them, with their places; what holds by itself follows them', () => {
    const { session } = startTrip({ system: delve, location: 'a', time: 8 * 60, members: [kael()] })
    expect(tripFacts({ system: delve, world }, session)).toMatchObject({
      characters: {
        kael: {
          items: { torch: { count: 1, uses: 2, tags: ['light'] }, tags: ['light'] },
          places: { hands: { room: 2, used: 1, items: ['torch'] }, pack: { used: 0 } },
        },
      },
    })
    const hauled = stepTrip({ system: delve, world }, session, { type: 'action', id: 'haul' }).state
    expect(hauled.members![0].values.load).toBe(5)
    expect(hauled.members![0].conditions).toHaveProperty('laden')
    expect(tripAvailability({ system: delve, world }, hauled).travel).toMatchObject({
      value: 'laden',
      who: 'kael',
    })
  })

  it('go with a character as OTD, and back', () => {
    const m = kael()
    m.places = { tail: { name: 'Tail', tags: ['hand'] } }
    // Its own token too.
    m.token = { icon: 'game:archer' }
    // What it rolled as it was made, for Roll again.
    m.rolled = { health: 4 }
    // Its portrait, a picture of the library by id.
    m.picture = 'a1b2c3'
    expect(characterFromOtd(characterToOtd(m))).toEqual(m)
  })
})

describe('room in all', () => {
  /** The same system, its delvers carrying 3 in all, and what doesn't fit left or asked for. */
  const strict = (full: string) => {
    const pack = PACK.map((f) =>
      f.path === 'delve/sheet.yaml'
        ? { ...f, content: f.content + `  room: 3\n  over: refuse\n  full: ${full}\n` }
        : f,
    )
    return travelSystems(loadPacks(pack).registry).systems.find((s) => s.id === 'delve')!
  }

  it('leaves behind what has no room, said in the journal; reads what is carried', () => {
    const system = strict('leave')
    const { session } = startTrip({ system, location: 'a', time: 8 * 60, members: [kael()] })
    expect(tripFacts({ system, world }, session)).toMatchObject({
      characters: { kael: { carried: { room: 3, used: 1 } } },
    })
    const done = stepTrip({ system, world }, session, { type: 'action', id: 'scavenge' })
    expect(done.state.members![0].items!.map((i) => [i.id, i.count])).toEqual([
      ['torch', 1],
      ['rope', 2],
    ])
    const hauled = stepTrip({ system, world }, done.state, { type: 'action', id: 'haul' })
    expect(hauled.state.members![0].items!.some((i) => i.id === 'anvil')).toBe(false)
    expect(hauled.entries.find((e) => e.code === 'ITEM_LEFT')?.data).toEqual({
      path: 'characters.kael.items.anvil',
      count: 1,
    })
    // Nothing waits: the trip goes on.
    const on = stepTrip({ system, world }, hauled.state, { type: 'wait', until: 10 * 60 })
    expect(on.state.travel.time).toBe(10 * 60)
  })

  it('keeps it waiting when the sheet asks, and the trip waits till room is made', () => {
    const system = strict('ask')
    const { session } = startTrip({ system, location: 'a', time: 8 * 60, members: [kael()] })
    const hauled = stepTrip({ system, world }, session, { type: 'action', id: 'haul' })
    expect(hauled.state.members![0].items!.find((i) => i.id === 'anvil')).toMatchObject({
      loose: true,
    })
    expect(hauled.entries.find((e) => e.code === 'ITEM_LOOSE')?.data).toEqual({
      path: 'characters.kael.items.anvil',
      count: 1,
    })
    expect(waitingForRoom(hauled.state)).toEqual(['kael'])
    const held = stepTrip({ system, world }, hauled.state, { type: 'wait', until: 10 * 60 })
    expect(held.state.travel.time).toBe(8 * 60)
    expect(held.entries).toEqual([])
  })
})
