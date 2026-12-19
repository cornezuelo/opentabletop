import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import { createCharacter, lookupItems } from '@open-tabletop/character-engine'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { applyResult } from './index'
import { corePack, greyMarchesPack } from './core.testing'
import { newMember } from './party'
import { partyOf, startTrip, stepTrip, travelSystems, tripAvailability, tripFacts } from './trip'

/**
 * A made-up system that trades: items with a price (a field of the sheet), a shop that sells
 * from its catalogue (`from: items.gear`, paid by `items.gear[params.ware].price`), and a
 * pedlar met on the road who sells what he carries and buys what you carry (`….to`), each
 * choice showing what it costs (`detail:`).
 */
const PACK = [
  { path: 'shop/pack.yaml', content: 'id: shop\nversion: 0.1.0\nlocale: en\nformat: 15\n' },
  {
    path: 'shop/system.yaml',
    content:
      'kind: system\nname: Shop\ntravel: travel-rules.default\nsheet: sheet.hero\nitems: [items.gear]\nbestiary: [bestiary.folk]\n',
  },
  {
    path: 'shop/rules.yaml',
    content: `
kind: sheet
id: hero
values:
  health: { default: 3 }
items:
  fields:
    price: { default: 0, min: 0 }
    wear: { default: 0, min: 0 }
  places:
    pack: { tags: [pack] }
    sack: { tags: [sack] }
  start: { coin: 30, rope: 1 }
---
kind: items
id: gear
items:
  coin: { name: Coin, tags: [coin] }
  rope: { name: Rope, price: 4 }
  sword: { name: Sword, price: 20 }
  axe: { name: Axe, price: 50 }
  bag: { name: Bag, price: 2, holds: { room: 3 } }
---
kind: bestiary
id: folk
sheet: sheet.hero
templates:
  pedlar: { name: Pedlar, fights: false, items: { axe: 1, rope: 2 } }
---
kind: travel-rules
travel: { hoursPerDay: 8, start: '07:00' }
terrains: { plains: { multiplier: 1 } }
modes: { walk: { kmPerDay: 24 } }
actions:
  shop:
    params:
      ware:
        name: Which?
        from: items.gear
        where: { item.price: { gte: 1 }, party.items.coin.count: { gte: '{{item.price}}' } }
        detail: '{{items.gear[candidate].price}} coin'
    do:
      - { ask: params.ware }
      - { effects: { party.items.coin: '-{{items.gear[params.ware].price}}' } }
      - { effects: { 'acting.items[params.ware]': 1 } }
  haggle:
    params:
      who: { from: present.ids, where: { 'characters[candidate].template': pedlar } }
      ware:
        name: Which?
        optional: true
        from: 'characters[params.who].carried.keys'
        where: { 'characters[params.who].items[candidate].price': { lte: '{{party.items.coin.count}}' } }
        detail: '{{characters[params.who].items[candidate].price}} coin'
    do:
      - { ask: params.who }
      - { ask: params.ware }
      - { effects: { party.items.coin: '-{{characters[params.who].items[params.ware].price}}' } }
      - { effects: { 'characters[params.who].items[params.ware].to': acting } }
  offer:
    params:
      who: { from: present.ids }
      piece:
        optional: true
        from: acting.carried.keys
        where: { 'acting.items[candidate].price': { gte: 1 } }
        detail: '{{floor(acting.items[candidate].price / 2)}} coin'
    do:
      - { ask: params.who }
      - { ask: params.piece }
      - { effects: { party.items.coin: '{{floor(acting.items[params.piece].price / 2)}}' } }
      - { effects: { 'acting.items[params.piece].to': '{{params.who}}' } }
  # Handed to somebody who isn't here: nothing moves.
  lose:
    do: [{ effects: { acting.items.rope.to: nobody } }]
  # Of the party's items: whoever holds one gives it.
  share:
    do: [{ effects: { party.items.rope.to: '{{present.ids[1]}}' } }]
  # Its own choices, each with what it says.
  tip:
    params:
      how: { choices: [1, 5], detail: '{{candidate}} coin' }
    do:
      - { ask: params.how }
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
  const system = systems.find((s) => s.id === 'shop')!
  const sheet = system.sheet!
  const members = [
    createCharacter(sheet.def, sheet.id, { id: 'ana', name: 'Ana' }, lookupItems(system.items!)),
  ]
  const { session } = startTrip({ system, location: 'a', time: 8 * 60, seed: 'r', members })
  const options = { system, world, oracle: createOracleEngine({ registry, random: seeded(1) }) }
  return { system, options, session: { ...session, acting: 'ana' } }
}

const held = (c: { items?: { key: string; count: number }[] } | undefined) =>
  Object.fromEntries((c?.items ?? []).map((i) => [i.key, i.count]))

describe('trading', () => {
  it("reads a catalogue's entries by id, and the price of the one chosen", () => {
    const { options, session } = begin()
    expect(tripFacts(options, session).items).toMatchObject({
      gear: { sword: { id: 'sword', price: 20 }, bag: { price: 2 } },
    })
    // Only what the party can pay for, each with its price beside it.
    let done = stepTrip(options, session, { type: 'action', id: 'shop' })
    expect(done.state.travel.waiting).toMatchObject({
      ask: 'ware',
      choices: ['rope', 'sword', 'bag'],
      details: { rope: '4 coin', sword: '20 coin', bag: '2 coin' },
    })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'sword' })
    expect(held(done.state.members![0])).toMatchObject({ coin: 10, rope: 1, sword: 1 })
  })

  it("a pedlar's things are handed over, and yours to him, with their fields", () => {
    const { options, system, session } = begin()
    let s = applyResult(session, { effects: { 'present.pedlar': 1 } }, {}, partyOf(system))
    // Its own wear, kept as it changes hands.
    s.members = s.members!.map((m) => ({
      ...m,
      items: m.items!.map((i) =>
        i.id === 'rope' ? { ...i, fields: { ...i.fields, wear: 2 } } : i,
      ),
    }))
    // The pedlar is the only one here: only what he carries is asked, and only what's affordable.
    expect(tripAvailability(options, s).haggle).toBeUndefined()
    let done = stepTrip(options, s, { type: 'action', id: 'haggle' })
    expect(done.state.travel.waiting).toMatchObject({
      ask: 'ware',
      choices: ['rope'],
      details: { rope: '4 coin' },
    })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'rope' })
    s = done.state
    // His is new, hers worn: two apart.
    expect(held(s.members![0])).toMatchObject({ coin: 26, rope: 1, 'rope-2': 1 })
    expect(held(s.present![0].character)).toEqual({ axe: 1, rope: 1 })
    // Selling the worn one: half its price, and it's his, still worn.
    done = stepTrip(options, s, { type: 'action', id: 'offer' })
    expect(done.state.travel.waiting).toMatchObject({ ask: 'piece', details: { rope: '2 coin' } })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'rope' })
    s = done.state
    expect(held(s.members![0])).toMatchObject({ coin: 28, 'rope-2': 1 })
    const ropes = s.present![0].character.items!.filter((i) => i.id === 'rope')
    expect(ropes.reduce((n, i) => n + i.count, 0)).toBe(2)
    expect(ropes.map((i) => i.fields.wear).sort()).toEqual([0, 2])
  })

  it('a choice that may be left is asked with one, and Nothing ends the action', () => {
    const { options, system, session } = begin()
    const s = applyResult(session, { effects: { 'present.pedlar': 1 } }, {}, partyOf(system))
    let done = stepTrip(options, s, { type: 'action', id: 'haggle' })
    expect(done.state.travel.waiting?.choices).toEqual(['rope'])
    done = stepTrip(options, done.state, { type: 'resume', none: true })
    expect(done.state.travel.waiting).toBeUndefined()
    expect(held(done.state.members![0])).toMatchObject({ coin: 30, rope: 1 })
    expect(done.entries.find((e) => e.code === 'RESUMED')?.data).toMatchObject({ none: true })
    // Where it can't be left, Nothing does nothing: the shop still asks.
    done = stepTrip(options, session, { type: 'action', id: 'shop' })
    done = stepTrip(options, done.state, { type: 'resume', none: true })
    expect(done.state.travel.waiting).toMatchObject({ ask: 'ware' })
  })

  it('hands a container over with what is inside it', () => {
    const { options, system, session } = begin()
    const s = applyResult(session, { effects: { 'present.pedlar': 1 } }, {}, partyOf(system))
    const ana = s.members![0]
    s.members = [
      {
        ...ana,
        items: [
          ...ana.items!.filter((i) => i.id !== 'rope'),
          {
            key: 'bag',
            id: 'bag',
            from: 'shop/gear',
            count: 1,
            place: 'sack',
            fields: { price: 2 },
            holds: { room: 3 },
          },
          {
            key: 'rope',
            id: 'rope',
            from: 'shop/gear',
            count: 1,
            place: 'bag',
            fields: { price: 4 },
          },
        ],
      },
    ]
    const done = stepTrip(options, s, { type: 'action', id: 'offer', with: { piece: 'bag' } })
    const pedlar = done.state.present![0].character
    const bag = pedlar.items!.find((i) => i.id === 'bag')!
    expect(pedlar.items!.find((i) => i.place === bag.key)).toMatchObject({ id: 'rope' })
    expect(held(done.state.members![0])).toEqual({ coin: 31 })
  })

  it('nothing moves when nobody here is named; the party gives from whoever holds one', () => {
    const { options, system, session } = begin()
    let done = stepTrip(options, session, { type: 'action', id: 'lose' })
    expect(held(done.state.members![0])).toMatchObject({ rope: 1 })
    const s = applyResult(done.state, { effects: { 'present.pedlar': 1 } }, {}, partyOf(system))
    done = stepTrip(options, s, { type: 'action', id: 'share' })
    expect(held(done.state.members![0]).rope).toBeUndefined()
    expect(held(done.state.present![0].character).rope).toBe(3)
  })

  it("its own choices say what each one's detail says", () => {
    const { options, session } = begin()
    const done = stepTrip(options, session, { type: 'action', id: 'tip' })
    expect(done.state.travel.waiting).toMatchObject({ details: { 1: '1 coin', 5: '5 coin' } })
  })
})

describe('trading in the bundled packs', () => {
  const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
  const { systems } = travelSystems(registry)
  const core = systems.find((s) => s.id === 'core')!

  it('Core: a trader found sells what he carries for its price and buys for half', () => {
    const options = {
      system: core,
      world,
      oracle: createOracleEngine({ registry, random: seeded(1) }),
    }
    const rules = partyOf(core)
    const members = [newMember(rules, { id: 'kael', name: 'Kael' }, { kit: [] })]
    const { session } = startTrip({ system: core, location: 'a', seed: 'c', time: 9 * 60, members })
    // Exploring may find him (the place-found table's 4).
    const found = [...Array(40).keys()].map(
      (n) =>
        createOracleEngine({ registry, random: seeded(n) }).resolve('core/table.place-found', {
          map: { values: { finds: 6 } },
        }).resolution,
    )
    expect(found.some((r) => r.entry === 'trader')).toBe(true)
    let s = applyResult(
      { ...session, acting: 'kael' },
      { effects: { 'present.trader': 1, 'characters.kael.items.shield': 1 } },
      {},
      rules,
    )
    expect(s.party!.values.coins).toBe(5)
    let done = stepTrip(options, s, { type: 'action', id: 'buy' })
    // What he carries that 5 coins pay for, each at its price; nobody asked whom.
    expect(done.state.travel.waiting).toMatchObject({
      ask: 'ware',
      choices: ['rope', 'torch', 'draught'],
      details: {
        rope: { en: 'price 2', es: 'precio 2' },
        torch: { en: 'price 1', es: 'precio 1' },
        draught: { en: 'price 4', es: 'precio 4' },
      },
    })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'draught' })
    s = done.state
    expect(s.party!.values.coins).toBe(1)
    expect(held(s.members![0])).toMatchObject({ draught: 1, shield: 1 })
    expect(held(s.present![0].character)).toEqual({ rope: 1, torch: 2 })
    // Sold: the shield for half its 6.
    done = stepTrip(options, s, { type: 'action', id: 'sell' })
    expect(done.state.travel.waiting).toMatchObject({
      choices: ['shield', 'draught'],
      details: { shield: { en: 'pays 3' }, draught: { en: 'pays 2' } },
    })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'shield' })
    expect(done.state.party!.values.coins).toBe(4)
    expect(held(done.state.present![0].character)).toMatchObject({ shield: 1 })
    // Backing out: nothing sold.
    done = stepTrip(options, done.state, { type: 'action', id: 'sell' })
    done = stepTrip(options, done.state, { type: 'resume', none: true })
    expect(held(done.state.members![0])).toEqual({ draught: 1 })
  })
})

describe('trading in the Grey Marches', () => {
  const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
  const { systems } = travelSystems(registry)
  const marches = systems.find((s) => s.id === 'grey-marches')!
  const rules = partyOf(marches)
  const town: TravelWorld = {
    ...world,
    place: () => ({ terrain: 'plains', tags: ['market'], fields: { danger: '1' } }),
  }
  const begin = (facts: Record<string, unknown> = {}) => {
    const options = {
      system: marches,
      world: town,
      facts,
      oracle: createOracleEngine({ registry, random: seeded(1) }),
    }
    const members = [
      newMember(rules, { id: 'kael', name: 'Kael', values: { charisma: 3 } }, { kit: [] }),
      newMember(rules, { id: 'mara', name: 'Mara' }, { kit: [] }),
    ]
    const { session } = startTrip({
      system: marches,
      location: 'a',
      seed: 'g',
      time: 10 * 60,
      members,
    })
    return { options, session: { ...session, acting: 'kael' } }
  }

  it('a pedlar met on a quiet road sells his wares, cheaper to a haggler, and buys yours', () => {
    // Who goes there: on a quiet road, sometimes a pedlar with his wares.
    const met = [...Array(60).keys()]
      .map(
        (n) =>
          createOracleEngine({ registry, random: seeded(n) }).resolve(
            'grey-marches/table.encounter',
            {
              place: { terrain: 'plains', danger: 2 },
              timeOfDay: 'day',
            },
          ).resolution,
      )
      .find((r) => r.entry === 'pedlar')
    expect(met).toBeDefined()
    const { options, session } = begin()
    let s = applyResult(
      session,
      {
        effects: {
          'present.pedlar': 1,
          'characters.kael.items.sword-of-keld': 1,
          'party.stats.silver': '=10',
        },
      },
      {},
      rules,
    )
    s.present = s.present!.map((p) => ({
      ...p,
      character: {
        ...p.character,
        items: [
          { key: 'rope', id: 'rope', from: 'grey-marches/gear', count: 1, fields: { price: 2 } },
          {
            key: 'hill-map',
            id: 'hill-map',
            from: 'grey-marches/gear',
            count: 1,
            fields: { price: 20 },
          },
          {
            key: 'cordial',
            id: 'cordial',
            from: 'grey-marches/gear',
            count: 1,
            fields: { price: 8 },
          },
        ],
      },
    }))
    let done = stepTrip(options, s, { type: 'action', id: 'pedlar-buy' })
    // Charisma 3 takes 2 off each price; the map, at 18, is past 10 silver.
    expect(done.state.travel.waiting).toMatchObject({
      ask: 'ware',
      choices: ['rope', 'cordial'],
      details: { rope: { en: '1 silver' }, cordial: { en: '6 silver' } },
    })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'cordial' })
    s = done.state
    expect(s.stats.silver).toBe(4)
    expect(held(s.members![0])).toMatchObject({ cordial: 1, 'sword-of-keld': 1 })
    expect(held(s.present![0].character)).toEqual({ rope: 1, 'hill-map': 1 })
    // He takes the Sword of Keld, for half its 200: among his wares now.
    done = stepTrip(options, s, { type: 'action', id: 'pedlar-sell' })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'sword-of-keld' })
    expect(done.state.stats.silver).toBe(104)
    expect(held(done.state.present![0].character)).toMatchObject({ 'sword-of-keld': 1 })
  })

  it("the market sells the Company's gear from the catalogue on market day, and buys for half", () => {
    const { options, session } = begin({ events: ['market-day'] })
    let s = applyResult(
      session,
      {
        effects: {
          'characters.kael.items.sword-of-keld': 1,
          'characters.kael.items.rope': 1,
          'party.stats.silver': '=15',
        },
      },
      {},
      rules,
    )
    expect(tripAvailability(options, s)['market-buy']).toBeUndefined()
    let done = stepTrip(options, s, { type: 'action', id: 'market-buy' })
    const offered = done.state.travel.waiting!
    // Only what 15 silver pays for, never the relic.
    expect(offered.choices).toEqual(
      expect.arrayContaining([
        'ration',
        'rope',
        'torch',
        'backpack',
        'cordial',
        'fen-cloak',
        'hunting-bow',
      ]),
    )
    expect(offered.choices).not.toContain('sword-of-keld')
    expect(offered.choices).not.toContain('hill-map')
    expect(offered.details?.['hunting-bow']).toMatchObject({ en: '12 silver', es: '12 de plata' })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'hunting-bow' })
    s = done.state
    expect(s.stats.silver).toBe(3)
    expect(held(s.members![0])).toMatchObject({ 'hunting-bow': 1 })
    expect(s.travel.time).toBe(session.travel.time + 30)
    // Selling: half the price, never the relic.
    done = stepTrip(options, s, { type: 'action', id: 'market-sell' })
    expect(done.state.travel.waiting?.choices).not.toContain('sword-of-keld')
    done = stepTrip(options, done.state, { type: 'resume', choice: 'hunting-bow' })
    expect(done.state.stats.silver).toBe(9)
    expect(held(done.state.members![0])['hunting-bow']).toBeUndefined()
    // Anything the Company carries, whoever has it: Mara's cloak, and a second pile of rope by
    // its key (`rope-2`).
    s = applyResult(done.state, { effects: { 'characters.mara.items.fen-cloak': 1 } }, {}, rules)
    const kael = s.members![0]!
    s = {
      ...s,
      members: [
        {
          ...kael,
          items: [...kael.items!, { ...kael.items!.find((i) => i.id === 'rope')!, key: 'rope-2' }],
        },
        s.members![1]!,
      ],
    }
    done = stepTrip(options, s, { type: 'action', id: 'market-sell' })
    expect(done.state.travel.waiting?.choices).toEqual(
      expect.arrayContaining(['rope', 'rope-2', 'fen-cloak']),
    )
    done = stepTrip(options, done.state, { type: 'resume', choice: 'fen-cloak' })
    expect(held(done.state.members![1])['fen-cloak']).toBeUndefined()
    const silver = done.state.stats.silver
    done = stepTrip(options, done.state, { type: 'action', id: 'market-sell' })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'rope-2' })
    expect(done.state.members![0]!.items!.map((i) => i.key)).not.toContain('rope-2')
    expect(done.state.members![0]!.items!.map((i) => i.key)).toContain('rope')
    expect(done.state.stats.silver).toBeGreaterThan(silver)
    // Not market day: no stalls.
    const quiet = begin()
    expect(tripAvailability(quiet.options, quiet.session)['market-buy']).toBeDefined()
  })
})
