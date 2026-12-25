import { describe, expect, it } from 'vitest'
import {
  applyCharacter,
  carriedOf,
  choiceCount,
  choiceEntries,
  choicesDone,
  countOf,
  characterFacts,
  retagged,
  createCharacter,
  itemFromCatalogue,
  lookupItems,
  parseCatalogue,
  parseSheet,
  shareItems,
  waitsForRoom,
  type CharacterState,
  valueParts,
  type Sheet,
} from './index'

// A made-up sheet: slots against a capacity made of might, places by tags, uses that run
// out, a load made of the items and a condition that holds while it's over.
const { sheet, errors } = parseSheet({
  kind: 'sheet',
  id: 'delver',
  values: {
    might: { default: 2 },
    capacity: { from: '{{self.values.might * 2 + 2}}' },
    load: { from: { sum: 'items.slots', where: { 'item.inside': false } } },
    armour: { from: { max: 'items.armour', where: { 'place.tags': 'worn' } } },
    lights: { from: { count: 'items', where: { 'item.tags': 'light' } } },
  },
  conditions: {
    encumbered: { when: { 'self.values.load': { gt: '{{self.values.capacity}}' } } },
  },
  items: {
    fields: {
      slots: { default: 1, min: 0 },
      uses: { min: 0, max: 3, display: 'pips', spent: true },
      armour: { min: 0 },
    },
    places: {
      hands: { tags: ['hand'], room: 2 },
      body: { tags: ['worn'], room: 1 },
      pack: { tags: ['pack'], room: '{{self.values.capacity}}' },
    },
    size: 'slots',
  },
})

const catalogue = parseCatalogue({
  kind: 'items',
  id: 'gear',
  items: {
    rope: { name: 'Rope', slots: 1, tags: ['climbing'] },
    torch: { name: 'Torch', slots: 1, uses: 3, tags: ['light'] },
    mail: { name: 'Mail', slots: 2, armour: 2, fits: { 'place.tags': 'worn' } },
    sack: { name: 'Sack', slots: 1, holds: { room: 4, tags: ['pack'] } },
  },
})
const lookup = lookupItems([{ id: 'test/gear', def: catalogue.catalogue! }])
const from = (id: string, count = 1) =>
  itemFromCatalogue(sheet!.items, 'test/gear', id, lookup(id)!.item, count)

const delver = (): CharacterState => createCharacter(sheet!, 'test/delver', { id: 'mira' })
const act = (s: CharacterState, action: Parameters<typeof applyCharacter>[2]) =>
  applyCharacter(sheet as Sheet, s, action, { items: lookup })

describe('items', () => {
  it('are read from the sheet and a catalogue', () => {
    expect(errors).toEqual([])
    expect(catalogue.errors).toEqual([])
    expect(
      parseSheet({ kind: 'sheet', id: 'x', items: { fields: { count: {} }, size: 'weight' } })
        .errors,
    ).toEqual([
      'items.fields.count: "count" is a key every item has; name the field otherwise',
      'items.size: no item field "weight" (items.fields)',
    ])
    expect(
      parseSheet({ kind: 'sheet', id: 'x', values: { a: { from: { sum: 'items.weight' } } } })
        .errors,
    ).toEqual(['values.a.from.sum: no item field "weight" on this sheet (items.fields)'])
    expect(parseCatalogue({ kind: 'items', id: 'x', items: { tags: {} } }).errors[0]).toMatch(
      /can't be an item's id/,
    )
  })

  it('move by an effect: where the system says, whatever they fit, but with room; one of a pile', () => {
    let s = act(delver(), { type: 'addItem', item: from('mail') }).state
    s = act(s, { type: 'addItem', item: from('rope', 2) }).state
    const places = (c: CharacterState) => c.items!.map((i) => [i.id, i.count, i.place])
    expect(places(s)).toEqual([
      ['mail', 1, 'body'],
      ['rope', 2, 'hands'],
    ])
    // The mail fits only the body: an effect takes it off all the same.
    expect(
      places(act(s, { type: 'change', effects: { 'items.mail.place': 'pack' } }).state)[0],
    ).toEqual(['mail', 1, 'pack'])
    // One of the ropes; what there's no such place for stays.
    expect(
      places(act(s, { type: 'change', effects: { 'items.rope.place': 'pack' } }).state).slice(1),
    ).toEqual([
      ['rope', 1, 'hands'],
      ['rope', 1, 'pack'],
    ])
    expect(
      places(act(s, { type: 'change', effects: { 'items.mail.place': 'attic' } }).state),
    ).toEqual(places(s))
  })

  it('go to the first place they fit with room, stacked when alike', () => {
    let s = delver()
    s = act(s, { type: 'addItem', item: from('rope') }).state
    s = act(s, { type: 'addItem', item: from('rope') }).state
    expect(s.items).toEqual([
      expect.objectContaining({ key: 'rope', count: 2, place: 'hands', fields: { slots: 1 } }),
    ])
    // The mail fits only the body; hands and body full, the torch goes to the pack.
    s = act(s, { type: 'addItem', item: from('mail') }).state
    s = act(s, { type: 'addItem', item: from('torch') }).state
    expect(s.items!.map((i) => [i.key, i.place])).toEqual([
      ['rope', 'hands'],
      ['mail', 'body'],
      ['torch', 'pack'],
    ])
    expect(s.items![2].start).toEqual({ uses: 3 })
    // What's made of them, and the condition that holds while the load is over.
    expect(s.values).toMatchObject({ capacity: 6, load: 5, armour: 2, lights: 1 })
    // Why each reads so: the items that count (a sum, a count, the best one) and a formula's
    // values.
    expect(valueParts(sheet!, s, 'load').made).toEqual({
      how: 'sum',
      parts: [
        { kind: 'item', key: 'rope', id: 'rope', count: 2, amount: 2 },
        { kind: 'item', key: 'mail', id: 'mail', count: 1, amount: 2 },
        { kind: 'item', key: 'torch', id: 'torch', count: 1, amount: 1 },
      ],
    })
    expect(valueParts(sheet!, s, 'armour').made).toEqual({
      how: 'max',
      parts: [{ kind: 'item', key: 'mail', id: 'mail', count: 1, amount: 2 }],
    })
    expect(valueParts(sheet!, s, 'lights').made?.parts.map((p) => p.amount)).toEqual([1])
    expect(valueParts(sheet!, s, 'capacity')).toMatchObject({
      now: 6,
      base: 6,
      made: {
        formula: 'self.values.might * 2 + 2',
        parts: [{ kind: 'value', id: 'might', amount: 2 }],
      },
    })
    expect(s.conditions.encumbered).toBeUndefined()
    s = act(s, { type: 'change', effects: { 'items.rope': '+2' } }).state
    expect(s.values.load).toBe(7)
    expect(s.conditions.encumbered).toEqual({})
  })

  it("refuse a place they don't fit, and never inside themselves", () => {
    let s = delver()
    s = act(s, { type: 'addItem', item: from('mail') }).state
    const refused = act(s, { type: 'moveItem', key: 'mail', place: 'hands' })
    expect(refused.events).toEqual([
      { type: 'ITEM_DOESNT_FIT', character: 'mira', item: 'mail', key: 'mail', place: 'hands' },
    ])
    s = act(s, { type: 'addItem', item: { ...from('sack'), place: 'pack' } }).state
    s = act(s, { type: 'addItem', item: { ...from('sack'), place: 'sack' } }).state
    expect(s.items!.find((i) => i.key === 'sack-2')?.place).toBe('sack')
    expect(act(s, { type: 'moveItem', key: 'sack', place: 'sack-2' }).events[0].type).toBe(
      'ITEM_DOESNT_FIT',
    )
  })

  it('in a container travel with it and count as its carrier says', () => {
    let s = delver()
    s = act(s, { type: 'addItem', item: { ...from('sack'), place: 'pack' } }).state
    s = act(s, { type: 'addItem', item: { ...from('rope', 3), place: 'sack' } }).state
    // The load counts what isn't inside something (`where: { 'item.inside': false }`).
    expect(s.values.load).toBe(1)
    const facts = characterFacts(s, sheet)
    expect(facts.places).toMatchObject({
      pack: { room: 6, used: 1, items: ['sack'] },
      sack: { room: 4, used: 3, items: ['rope'], tags: ['pack'] },
    })
    const gone = act(s, { type: 'removeItem', key: 'sack' })
    expect(gone.state.items).toEqual([])
    expect(gone.events.map((e) => e.type)).toEqual([
      'ITEM_REMOVED',
      'ITEM_REMOVED',
      'VALUE_CHANGED',
    ])
  })

  it('are given, spent and taken by effects', () => {
    let s = delver()
    // None yet: from the catalogue.
    let done = act(s, { type: 'change', effects: { 'items.torch': 2 } })
    s = done.state
    expect(done.events[0]).toEqual({
      type: 'ITEM_ADDED',
      character: 'mira',
      item: 'torch',
      key: 'torch',
      count: 2,
    })
    // Uses run out: one torch is spent, the next starts again.
    s = act(s, { type: 'change', effects: { 'items.torch.uses': -3 } }).state
    expect(s.items![0]).toMatchObject({ count: 1, fields: { uses: 3 } })
    done = act(s, { type: 'change', effects: { 'items.torch.uses': '=0' } })
    expect(done.events.map((e) => e.type).filter((t) => t.startsWith('ITEM'))).toEqual([
      'ITEM_CHANGED',
      'ITEM_SPENT',
      'ITEM_REMOVED',
    ])
    expect(done.state.items).toEqual([])
    // Unknown ones say so; a field of one it hasn't got changes nothing.
    expect(act(s, { type: 'change', effects: { 'items.wand': 1 } }).events).toEqual([
      { type: 'UNKNOWN_ITEM', character: 'mira', item: 'wand' },
    ])
    expect(act(s, { type: 'change', effects: { 'items.rope.uses': -1 } }).events).toEqual([])
  })

  it('take fewer from the last ones first', () => {
    let s = delver()
    s = act(s, { type: 'addItem', item: { ...from('rope', 2), place: 'hands' } }).state
    s = act(s, { type: 'addItem', item: { ...from('rope', 2), place: 'pack' } }).state
    s = act(s, { type: 'change', effects: { 'items.rope': -3 } }).state
    expect(s.items!.map((i) => [i.key, i.count])).toEqual([['rope', 1]])
  })

  it('are read by conditions and tables', () => {
    let s = delver()
    s = act(s, { type: 'addItem', item: from('torch', 2) }).state
    s = act(s, {
      type: 'addItem',
      item: { id: 'compass', name: "Grandfather's compass", count: 1, tags: ['heirloom'] },
    }).state
    const facts = characterFacts(s, sheet) as { items: Record<string, unknown> }
    expect(facts.items.torch).toMatchObject({ count: 2, uses: 3, slots: 1, tags: ['light'] })
    expect(facts.items.compass).toMatchObject({ count: 1, slots: 1 })
    expect(facts.items.tags).toEqual(['light', 'heirloom'])
    // One that doesn't carry a field (kept from before it was declared) reads its default.
    const old = { ...s, items: s.items!.map((i) => (i.id === 'torch' ? { ...i, fields: {} } : i)) }
    const read = characterFacts(old, sheet) as { items: Record<string, unknown> }
    expect(read.items.torch).toMatchObject({ slots: 1 })
    expect(read.items.torch).not.toHaveProperty('uses')
  })

  it('are edited by hand, and places of its own added', () => {
    let s = delver()
    s = act(s, { type: 'addItem', item: from('torch') }).state
    s = act(s, {
      type: 'editItem',
      key: 'torch',
      count: '=4',
      name: 'Pitch torch',
      fields: { uses: -1 },
    }).state
    expect(s.items![0]).toMatchObject({ count: 4, name: 'Pitch torch', fields: { uses: 2 } })
    // Its own picture, from the image library, and taken away.
    s = act(s, { type: 'editItem', key: 'torch', picture: 'img7' }).state
    expect(s.items![0].picture).toBe('img7')
    s = act(s, { type: 'editItem', key: 'torch', picture: null }).state
    expect(s.items![0].picture).toBeUndefined()
    s = act(s, {
      type: 'setPlace',
      id: 'tail',
      place: { name: 'Tail', tags: ['hand'], room: 1 },
    }).state
    s = act(s, { type: 'moveItem', key: 'torch', place: 'tail' }).state
    expect(s.items![0].place).toBe('tail')
    s = act(s, { type: 'setPlace', id: 'tail', place: null }).state
    expect(s.places).toBeUndefined()
    expect(s.items![0].place).toBeUndefined()
  })

  it('shares what the party spends or gains out among its members', () => {
    const band = () =>
      [
        ['mira', 3],
        ['kael', 1],
        ['oro', 0],
      ].map(([id, torches]) => {
        let m = createCharacter(sheet!, 'test/delver', { id: id as string })
        if (torches) m = act(m, { type: 'change', effects: { 'items.rope': torches } }).state
        return m
      })
    const counts = (ms: CharacterState[]) =>
      ms.map((m) => (m.items ?? []).reduce((n, i) => n + i.count, 0))
    // Even: taken from whoever has most, one at a time; given to whoever has least.
    const taken = shareItems(() => sheet, band(), 'rope', -3, 'even', { items: lookup })
    expect(counts(taken.members)).toEqual([0, 1, 0])
    expect(taken.left).toBe(0)
    const given = shareItems(() => sheet, band(), 'rope', 3, 'even', { items: lookup })
    expect(counts(given.members)).toEqual([3, 2, 2])
    // More than they have: what's left stays undone.
    const tooMuch = shareItems(() => sheet, band(), 'rope', -6, 'even', { items: lookup })
    expect(counts(tooMuch.members)).toEqual([0, 0, 0])
    expect(tooMuch.left).toBe(2)
    expect(tooMuch.events).toContainEqual(
      expect.objectContaining({ type: 'ITEM_REMOVED', character: 'mira', item: 'rope' }),
    )
    // In order: the first member first.
    const inOrder = shareItems(() => sheet, band(), 'rope', -2, 'order', { items: lookup })
    expect(counts(inOrder.members)).toEqual([1, 1, 0])
    const gainOrder = shareItems(() => sheet, band(), 'rope', 2, 'order', { items: lookup })
    expect(counts(gainOrder.members)).toEqual([5, 1, 0])
    // What holds by itself follows: seven ropes are past a capacity of 6.
    const loaded = shareItems(() => sheet, band(), 'rope', 4, 'order', { items: lookup })
    expect(loaded.members[0].conditions.encumbered).toEqual({})
  })
})

describe('room a place refuses to go over', () => {
  // The same sheet, but its places take no more than their room, but for the sack.
  const strict = parseSheet({
    kind: 'sheet',
    id: 'strict',
    values: { might: { default: 2 } },
    items: {
      fields: { slots: { default: 1, min: 0 } },
      places: {
        hands: { tags: ['hand'], room: 2 },
        belt: { tags: ['belt'], room: 1, over: 'allow' },
        back: { tags: ['back'], room: 1 },
      },
      size: 'slots',
      over: 'refuse',
    },
  }).sheet!
  const gear = lookupItems([
    {
      id: 'test/gear',
      def: parseCatalogue({
        kind: 'items',
        id: 'gear',
        items: {
          rope: { slots: 1 },
          stone: { slots: 1, fits: { 'place.tags': ['hand', 'back', 'pack'] } },
          sack: { slots: 1, fits: { 'place.tags': 'back' }, holds: { room: 2, tags: ['pack'] } },
        },
      }).catalogue!,
    },
  ])
  const give = (id: string, count = 1) =>
    itemFromCatalogue(strict.items, 'test/gear', id, gear(id)!.item, count)
  const run = (s: CharacterState, action: Parameters<typeof applyCharacter>[2]) =>
    applyCharacter(strict, s, action, { items: gear })
  const fresh = () => createCharacter(strict, 'test/strict', { id: 'mira' })

  it('are read from the sheet, a place and a container', () => {
    expect(parseSheet({ kind: 'sheet', id: 'x', items: { over: 'never' } }).errors[0]).toMatch(
      /^items\.over/,
    )
    expect(
      parseCatalogue({ kind: 'items', id: 'x', items: { a: { holds: { over: 'refuse' } } } })
        .errors,
    ).toEqual([])
  })

  it('send what has no room left to the next place, a container, then the one that allows', () => {
    let s = fresh()
    s = run(s, { type: 'addItem', item: give('sack') }).state
    s = run(s, { type: 'addItem', item: give('rope', 2) }).state
    s = run(s, { type: 'addItem', item: give('stone') }).state
    expect(s.items!.map((i) => [i.key, i.place, i.count])).toEqual([
      ['sack', 'back', 1],
      ['rope', 'hands', 2],
      // Hands full, the back too, and it fits no belt: the sack has room.
      ['stone', 'sack', 1],
    ])
    // Belt (1), then the sack's last slot; then only the belt takes more than its room.
    s = run(s, { type: 'change', effects: { 'items.rope': '+3' } }).state
    expect(s.items!.map((i) => [i.key, i.place, i.count])).toEqual([
      ['sack', 'back', 1],
      ['rope', 'hands', 2],
      ['stone', 'sack', 1],
      ['rope-2', 'belt', 3],
    ])
  })

  it('fill place after place, and leave behind what has no room, saying so', () => {
    let s = fresh()
    // Four stones at once: two in the hands, one on the back; none allows the last.
    const four = run(s, { type: 'addItem', item: give('stone', 4) })
    expect(four.state.items!.map((i) => [i.key, i.place, i.count])).toEqual([
      ['stone', 'hands', 2],
      ['stone-2', 'back', 1],
    ])
    expect(four.events).toContainEqual({
      type: 'ITEM_LEFT',
      character: 'mira',
      item: 'stone',
      count: 1,
    })
    // One at a time: the hands, then the back, then left behind.
    for (let n = 0; n < 4; n++)
      s = run(s, { type: 'change', effects: { 'items.stone': '+1' } }).state
    expect(s.items!.map((i) => [i.key, i.place, i.count])).toEqual([
      ['stone', 'hands', 2],
      ['stone-2', 'back', 1],
    ])
  })

  it('keep what has no room waiting in no place when the sheet asks, till it has one', () => {
    const asking = { ...strict, items: { ...strict.items!, full: 'ask' as const } }
    const go = (s: CharacterState, action: Parameters<typeof applyCharacter>[2]) =>
      applyCharacter(asking, s, action, { items: gear })
    const four = go(createCharacter(asking, 'test/strict', { id: 'mira' }), {
      type: 'addItem',
      item: give('stone', 4),
    })
    expect(four.state.items!.map((i) => [i.key, i.place, i.count, i.loose])).toEqual([
      ['stone', 'hands', 2, undefined],
      ['stone-2', 'back', 1, undefined],
      ['stone-3', undefined, 1, true],
    ])
    expect(four.events).toContainEqual({
      type: 'ITEM_LOOSE',
      character: 'mira',
      item: 'stone',
      key: 'stone-3',
      count: 1,
    })
    expect(waitsForRoom(four.state)).toBe(true)
    // More of it waits with it, never onto a placed one.
    let s = go(four.state, { type: 'change', effects: { 'items.stone': '+1' } }).state
    expect(s.items!.find((i) => i.key === 'stone-3')).toMatchObject({ count: 2, loose: true })
    // Room made in the hands: one moved there no longer waits, the other still does.
    s = go(s, { type: 'removeItem', key: 'stone' }).state
    s = go(s, { type: 'moveItem', key: 'stone-3', place: 'hands', count: 1 }).state
    expect(waitsForRoom(s)).toBe(true)
    s = go(s, { type: 'moveItem', key: 'stone-3', place: 'hands' }).state
    expect(waitsForRoom(s)).toBe(false)
  })

  it('refuse a move there, unless it allows it', () => {
    let s = fresh()
    s = run(s, { type: 'addItem', item: { ...give('rope', 3), place: 'belt' } }).state
    expect(s.items![0].place).toBe('belt')
    const refused = run(s, { type: 'moveItem', key: 'rope', place: 'hands' })
    expect(refused.events).toEqual([
      { type: 'ITEM_NO_ROOM', character: 'mira', item: 'rope', key: 'rope', place: 'hands' },
    ])
    // Two of them fit the hands: moved one at a time, each a stack of its own there.
    s = run(s, { type: 'moveItem', key: 'rope', place: 'hands', count: 1 }).state
    s = run(s, { type: 'moveItem', key: 'rope', place: 'hands', count: 1 }).state
    expect(s.items!.map((i) => [i.key, i.place, i.count])).toEqual([
      ['rope', 'belt', 1],
      ['rope-2', 'hands', 2],
    ])
    expect(run(s, { type: 'moveItem', key: 'rope', place: 'hands' }).events[0].type).toBe(
      'ITEM_NO_ROOM',
    )
    // One taken out of every place, apart from the rest.
    s = run(s, { type: 'moveItem', key: 'rope-2', place: undefined, count: 1 }).state
    expect(s.items!.map((i) => [i.key, i.place, i.count])).toEqual([
      ['rope', 'belt', 1],
      ['rope-2', 'hands', 1],
      ['rope-3', undefined, 1],
    ])
    // Put by hand where there's no room: it goes where there's room, or is left.
    const put = run(s, { type: 'addItem', item: { ...give('stone'), place: 'back' } })
    expect(put.state.items!.at(-1)).toMatchObject({ key: 'stone', place: 'back' })
    const full = run(put.state, { type: 'addItem', item: { ...give('stone'), place: 'back' } })
    expect(full.state.items!.find((i) => i.key === 'stone-2')?.place).toBe('hands')
    const none = run(full.state, { type: 'addItem', item: { ...give('stone'), place: 'back' } })
    expect(none.state.items).toEqual(full.state.items)
    expect(none.events).toEqual([{ type: 'ITEM_LEFT', character: 'mira', item: 'stone', count: 1 }])
  })
})

describe('a total room', () => {
  const porter = parseSheet({
    kind: 'sheet',
    id: 'porter',
    values: {
      strength: { default: 2 },
      load: { from: { sum: 'items.weight' } },
    },
    items: {
      fields: { weight: { default: 1, min: 0 } },
      places: { back: { room: 10, over: 'allow' } },
      size: 'weight',
      room: '{{self.values.strength * 2}}',
      over: 'refuse',
    },
  }).sheet!
  const gear = lookupItems([
    {
      id: 'test/gear',
      def: parseCatalogue({
        kind: 'items',
        id: 'gear',
        items: { rock: { weight: 1 }, bag: { weight: 0, holds: { room: 9 } } },
      }).catalogue!,
    },
  ])
  const run = (s: CharacterState, action: Parameters<typeof applyCharacter>[2]) =>
    applyCharacter(porter, s, action, { items: gear })

  it('is read, and its variables checked', () => {
    expect(
      parseSheet({ kind: 'sheet', id: 'x', items: { room: '{{self.values.nope}}' } }).errors,
    ).not.toEqual([])
    expect(parseSheet({ kind: 'sheet', id: 'x', items: { full: 'drop' } }).errors[0]).toMatch(
      /^items\.full/,
    )
  })

  it('counts everything carried, inside containers too, and refuses what goes over', () => {
    let s = createCharacter(porter, 'test/porter', { id: 'oti' })
    s = run(s, { type: 'change', effects: { 'items.bag': 1 } }).state
    s = run(s, {
      type: 'addItem',
      item: { id: 'rock', count: 3, place: 'bag', fields: { weight: 1 } },
    }).state
    expect(carriedOf(porter.items, s)).toEqual({ room: 4, used: 3, refuses: true })
    const more = run(s, { type: 'change', effects: { 'items.rock': 3 } })
    expect(countOf(more.state, 'rock')).toBe(4)
    expect(more.events).toContainEqual({
      type: 'ITEM_LEFT',
      character: 'oti',
      item: 'rock',
      count: 2,
    })
    expect(characterFacts(more.state, porter).carried).toMatchObject({ room: 4, used: 4 })
    // A room that grows takes more; moving what's carried never counts twice.
    s = run(more.state, { type: 'change', effects: { 'values.strength': 1 } }).state
    s = run(s, { type: 'moveItem', key: 'rock', place: 'back' }).state
    s = run(s, { type: 'change', effects: { 'items.rock': 5 } }).state
    expect(countOf(s, 'rock')).toBe(6)
  })

  it('shares out a gain to whoever has room, and leaves the rest', () => {
    const a = createCharacter(porter, 'test/porter', { id: 'a', values: { strength: 1 } })
    const b = createCharacter(porter, 'test/porter', { id: 'b', values: { strength: 2 } })
    const shared = shareItems(() => porter, [a, b], 'rock', 9, 'even', { items: gear })
    expect(shared.moved).toEqual({ a: 2, b: 4 })
    expect(shared.left).toBe(3)
    const ordered = shareItems(() => porter, [a, b], 'rock', 3, 'order', { items: gear })
    expect(ordered.moved).toEqual({ a: 2, b: 1 })
    // Nobody has room, and a sheet that asks takes it, to make room for.
    const asking = { ...porter, items: { ...porter.items!, full: 'ask' as const } }
    const loose = shareItems(() => asking, [a, b], 'rock', 9, 'even', { items: gear })
    expect(loose.left).toBe(0)
    expect(loose.members.some(waitsForRoom)).toBe(true)
  })
})

describe('a field that steps, and one item named by its key', () => {
  // Made up: armour whose Integrity is a die, worn in a place of several.
  const { sheet: worn, errors: wrong } = parseSheet({
    kind: 'sheet',
    id: 'knight',
    values: {},
    items: {
      fields: { integrity: { steps: [4, 6, 8], display: 'die' } },
      places: { body: { tags: ['worn'] } },
    },
  })
  const armoury = lookupItems([
    {
      id: 'test/armoury',
      def: parseCatalogue({ kind: 'items', id: 'armoury', items: { mail: { integrity: 8 } } })
        .catalogue!,
    },
  ])
  const change = (s: CharacterState, effects: Record<string, number | string>) =>
    applyCharacter(worn!, s, { type: 'change', effects }, { items: armoury })

  it('are read and checked', () => {
    expect(wrong).toEqual([])
    expect(
      parseSheet({
        kind: 'sheet',
        id: 'x',
        values: {},
        items: { fields: { integrity: { steps: [4, 6], min: 4, default: 5 } } },
      }).errors,
    ).toEqual([
      'items.fields.integrity.min: not with steps (they are its bounds)',
      'items.fields.integrity.default: one of its steps (4, 6)',
    ])
  })

  it('change the newest one given, taken apart from a pile alike (a piece found worn down)', () => {
    let s = createCharacter(worn!, 'test/knight', { id: 'ser' })
    s = change(s, { 'items.mail': 1 }).state
    // Another given, then its field: that one alone, split off the pile it joined.
    s = change(s, { 'items.mail': 1, 'items.mail.newest.integrity': -1 }).state
    expect(s.items!.map((i) => [i.key, i.count, i.fields.integrity])).toEqual([
      ['mail', 1, 8],
      ['mail-2', 1, 6],
    ])
    // Alone, the newest is itself; with none, nothing changes.
    s = change(s, { 'items.mail.newest.integrity': -1 }).state
    expect(s.items![1].fields.integrity).toBe(4)
    expect(change(s, { 'items.rope.newest.integrity': -1 }).state.items).toEqual(s.items)
  })

  it("pile up only with one alike: one changed since isn't, and the new one comes fresh", () => {
    let s = createCharacter(worn!, 'test/knight', { id: 'ser' })
    s = change(s, { 'items.mail': 1, 'items.mail.newest.integrity': -1 }).state
    // Worn down, then another given: fresh, a pile of its own; a third joins it.
    s = change(s, { 'items.mail': 1 }).state
    s = change(s, { 'items.mail': 1 }).state
    expect(s.items!.map((i) => [i.key, i.count, i.fields.integrity])).toEqual([
      ['mail', 1, 6],
      ['mail-2', 2, 8],
    ])
    // The newest of the fresh pile, given worn: split off it, from 8.
    s = change(s, { 'items.mail': 1, 'items.mail.newest.integrity': -1 }).state
    expect(s.items!.map((i) => i.fields.integrity)).toEqual([6, 8, 6])
    // One taken by its key: that one, though others share its id ('mail', the first).
    s = change(s, { 'items.mail.count': -1 }).state
    expect(s.items!.map((i) => [i.key, i.fields.integrity])).toEqual([
      ['mail-2', 8],
      ['mail-3', 6],
    ])
    // A field by its key: that one's.
    s = change(s, { 'items.mail-3.integrity': -1 }).state
    expect(s.items!.map((i) => i.fields.integrity)).toEqual([8, 4])
  })

  it("change one item's own tags, read where its tags are, kept apart from like ones", () => {
    let s = createCharacter(worn!, 'test/knight', { id: 'ser' })
    s = change(s, { 'items.mail': 2 }).state
    // The newest given a tag: split off the pile, the others plain.
    const tagged = change(s, { 'items.mail': 1, 'items.mail.newest.tags': '+blessed +warded' })
    s = tagged.state
    expect(s.items!.map((i) => [i.key, i.count, i.tags ?? []])).toEqual([
      ['mail', 2, []],
      ['mail-2', 1, ['blessed', 'warded']],
    ])
    expect(tagged.events).toContainEqual({
      type: 'ITEM_TAGGED',
      character: 'ser',
      item: 'mail',
      key: 'mail-2',
      added: ['blessed', 'warded'],
      removed: [],
    })
    // Read as any item's tags: every tag held, that one's by its key.
    const facts = characterFacts(s, worn!) as { items: Record<string, { tags: string[] }> }
    expect(facts.items.tags).toContain('blessed')
    expect(facts.items['mail-2'].tags).toEqual(['blessed', 'warded'])
    // Another given joins the plain pile, never the blessed one.
    s = change(s, { 'items.mail': 1 }).state
    expect(s.items!.map((i) => [i.key, i.count])).toEqual([
      ['mail', 3],
      ['mail-2', 1],
    ])
    // One by its key: a tag taken away (a word alone adds), then all set at once.
    s = change(s, { 'items.mail-2.tags': '-warded cursed' }).state
    expect(s.items![1].tags).toEqual(['blessed', 'cursed'])
    s = change(s, { 'items.mail-2.tags': '=cursed' }).state
    expect(s.items![1].tags).toEqual(['cursed'])
    // Nothing that changes: no event.
    expect(change(s, { 'items.mail-2.tags': '+cursed' }).events).toEqual([])
    expect(retagged(['a'], '= ')).toEqual([])
  })

  it('step down a die, and reach one item by its key in effects and reads', () => {
    let s = createCharacter(worn!, 'test/knight', { id: 'ser' })
    s = change(s, { 'items.mail': 1 }).state
    s = applyCharacter(worn!, s, {
      type: 'addItem',
      item: { id: 'mail', count: 1, fields: { integrity: 6 }, place: 'body' },
    }).state
    expect(s.items!.map((i) => [i.key, i.fields.integrity])).toEqual([
      ['mail', 8],
      ['mail-2', 6],
    ])
    // The second by its key: a step down, never below the last step.
    s = change(s, { 'items.mail-2.integrity': -1 }).state
    expect(s.items![1].fields.integrity).toBe(4)
    expect(change(s, { 'items.mail-2.integrity': -1 }).state.items![1].fields.integrity).toBe(4)
    const facts = characterFacts(s, worn) as {
      items: Record<string, { integrity: number; id: string }>
      places: { body: { keys: string[] } }
    }
    expect(facts.items['mail-2'].integrity).toBe(4)
    // What it is an item of, read by its key (`items[params.item].id: mail`).
    expect(facts.items['mail-2'].id).toBe('mail')
    expect(facts.items.mail.id).toBe('mail')
    expect(facts.items.mail.integrity).toBe(8)
    expect(facts.places.body.keys).toEqual(['mail', 'mail-2'])
    // Discarded by its key, the other kept.
    s = change(s, { 'items.mail-2': -1 }).state
    expect(s.items!.map((i) => i.key)).toEqual(['mail'])
  })
})

describe('a place of abilities (docs/advancement.md)', () => {
  // Gear anywhere it fits; abilities only in their place, which takes nothing else and
  // isn't carried, shown as cards.
  const { sheet: knows, errors: wrong } = parseSheet({
    kind: 'sheet',
    id: 'knower',
    values: {
      capacity: { default: 3 },
      tough: { from: { count: 'items', where: { 'item.id': 'tough' } } },
      health: { max: '{{3 + self.values.tough}}', default: 3 },
    },
    items: {
      fields: { slots: { default: 1, min: 0 } },
      places: {
        pack: { room: '{{self.values.capacity}}' },
        knacks: {
          tags: ['ability'],
          takes: { 'item.tags': 'ability' },
          carried: false,
          display: 'cards',
        },
      },
      size: 'slots',
      room: '{{self.values.capacity}}',
      over: 'refuse',
    },
  })
  const { catalogue: known } = parseCatalogue({
    kind: 'items',
    id: 'knacks',
    items: {
      rope: { name: 'Rope', slots: 1 },
      tough: { name: 'Tough', slots: 1, tags: ['ability'], fits: { 'place.tags': 'ability' } },
    },
  })
  const look = lookupItems([{ id: 'test/knacks', def: known! }])
  const give = (s: CharacterState, id: string) =>
    applyCharacter(knows!, s, {
      type: 'addItem',
      item: itemFromCatalogue(knows!.items, 'test/knacks', id, look(id)!.item, 1),
    }).state

  it('takes only what it takes, weighs nothing, and its items make values', () => {
    expect(wrong).toEqual([])
    expect(knows!.items!.places!.knacks.display).toBe('cards')
    let s = createCharacter(knows!, 'test/knower', { id: 'ana' })
    s = give(s, 'rope')
    s = give(s, 'tough')
    // The rope in the pack (the knacks take only abilities), Tough among the knacks.
    expect(s.items!.map((i) => [i.id, i.place])).toEqual([
      ['rope', 'pack'],
      ['tough', 'knacks'],
    ])
    // Tough isn't carried: one slot used of three, and two more ropes still fit.
    expect(carriedOf(knows!.items, s).used).toBe(1)
    s = give(give(s, 'rope'), 'rope')
    expect(countOf(s, 'rope')).toBe(3)
    // What it gives: a value made of it, a bound read from that.
    expect(s.values.tough).toBe(1)
    s = applyCharacter(knows!, s, { type: 'change', effects: { 'values.health': 9 } }).state
    expect(s.values.health).toBe(4)
  })
})

describe('items held unknown (docs/traps-locks.md §3C)', () => {
  const potions = parseCatalogue({
    kind: 'items',
    id: 'potions',
    items: {
      heal: {
        name: 'Healing draught',
        // Weighing nothing, every one goes to the first place.
        slots: 0,
        unknown: { name: 'A cloudy flask', description: 'Nobody knows.' },
        use: 'actions.drink',
      },
    },
  })
  const both = lookupItems([
    { id: 'test/gear', def: catalogue.catalogue! },
    { id: 'test/potions', def: potions.catalogue! },
  ])
  const change = (s: CharacterState, effects: Record<string, number | string>) =>
    applyCharacter(sheet as Sheet, s, { type: 'change', effects }, { items: both })
  const items = (s: CharacterState) =>
    characterFacts(s, sheet).items as Record<string, Record<string, number>>

  it('are read, and a use names an action', () => {
    expect(potions.errors).toEqual([])
    expect(
      parseCatalogue({ kind: 'items', id: 'x', items: { a: { use: 'drink' } } }).errors,
    ).toEqual(["items.a.use: one of the system's actions (actions.<id>)"])
  })

  it('are given unknown, kept apart from the known, and read as unknown and known', () => {
    let s = change(delver(), { 'items.heal.unknown': 2 }).state
    s = change(s, { 'items.heal': 1 }).state
    expect(s.items!.map((i) => [i.key, i.count, !!i.unknown])).toEqual([
      ['heal', 2, true],
      ['heal-2', 1, false],
    ])
    expect(items(s).heal).toMatchObject({ count: 3, unknown: 2, known: 1 })
    // Taken, the known ones go first.
    const taken = change(s, { 'items.heal': -2 })
    expect(taken.state.items!.map((i) => [i.key, i.count, !!i.unknown])).toEqual([
      ['heal', 1, true],
    ])
    expect(taken.events.filter((e) => e.type === 'ITEM_CHANGED')).toEqual([
      expect.objectContaining({ key: 'heal', from: 2, to: 1, unknown: true }),
    ])
  })

  it('are identified one at a time, joining a like one known', () => {
    const s = change(change(delver(), { 'items.heal.unknown': 2 }).state, { 'items.heal': 1 })
    const one = change(s.state, { 'items.heal.known': 1 })
    expect(one.state.items!.map((i) => [i.key, i.count, !!i.unknown])).toEqual([
      ['heal', 1, true],
      ['heal-2', 2, false],
    ])
    expect(one.events).toContainEqual({
      type: 'ITEM_IDENTIFIED',
      character: 'mira',
      item: 'heal',
      key: 'heal-2',
      count: 1,
    })
    // Never more known than held; by hand, the whole stack.
    expect(items(change(one.state, { 'items.heal.known': 5 }).state).heal).toMatchObject({
      unknown: 0,
      known: 3,
    })
    const byHand = act(one.state, { type: 'editItem', key: 'heal', known: true })
    expect(byHand.state.items!.map((i) => [i.key, i.count, !!i.unknown])).toEqual([
      ['heal-2', 3, false],
    ])
  })

  it('split when some of a stack are identified and none is known', () => {
    const s = change(change(delver(), { 'items.heal.unknown': 3 }).state, {
      'items.heal.known': 1,
    }).state
    expect(s.items!.map((i) => [i.key, i.count, !!i.unknown])).toEqual([
      ['heal', 2, true],
      ['heal-2', 1, false],
    ])
    expect(items(s).heal).toMatchObject({ count: 3, unknown: 2, known: 1 })
  })
})

describe('choices as a character is made (items.choose)', () => {
  const { catalogue } = parseCatalogue({
    kind: 'items',
    id: 'arms',
    items: {
      club: { tags: ['weapon'], heft: 1 },
      spear: { tags: ['weapon'], heft: 2 },
      bow: { tags: ['weapon', 'ranged'], heft: 1 },
      rope: { tags: ['gear'] },
    },
  })
  const lookup = lookupItems([{ id: 'made-up/items.arms', def: catalogue! }])
  const { sheet: chooser, errors: chooserErrors } = parseSheet({
    kind: 'sheet',
    id: 'chooser',
    items: {
      fields: { heft: { default: 0 } },
      choose: {
        weapon: {
          name: 'Weapon',
          from: 'items.arms',
          where: { 'item.tags': 'weapon' },
          default: 'club',
        },
        kit: { from: 'items.arms', where: { 'item.heft': { lte: 1 } }, count: 2 },
      },
    },
  })

  it('reads, and lists what each choice offers by its condition', () => {
    expect(chooserErrors).toEqual([])
    const [weapon, kit] = Object.values(chooser!.items!.choose!)
    expect(choiceEntries(weapon!, catalogue!)).toEqual(['club', 'spear', 'bow'])
    expect(choiceEntries(kit!, catalogue!)).toEqual(['club', 'bow'])
    expect(choiceCount(kit!)).toBe(2)
  })

  it('gives what was chosen, and the default where nobody chose', () => {
    const made = createCharacter(chooser!, 'chooser', { id: 'a' }, lookup, {
      weapon: ['spear'],
      kit: ['club', 'bow'],
    })
    expect(made.items?.map((i) => [i.id, i.count])).toEqual([
      ['spear', 1],
      ['club', 1],
      ['bow', 1],
    ])
    const elsewhere = createCharacter(chooser!, 'chooser', { id: 'b' }, lookup)
    expect(elsewhere.items?.map((i) => i.id)).toEqual(['club'])
    // Items given (a copy, a trip's own) leave the choices out.
    expect(createCharacter(chooser!, 'chooser', { id: 'c', items: [] }, lookup).items).toEqual([])
  })

  it('betters one of what it chose before (from: self.places.<place>), and refuses a place it lacks', () => {
    const { sheet: better, errors } = parseSheet({
      kind: 'sheet',
      id: 'better',
      items: {
        fields: { heft: { default: 0 } },
        places: { hands: { tags: ['weapon'] } },
        choose: {
          weapon: { from: 'items.arms', where: { 'item.tags': 'weapon' }, count: 2 },
          keen: {
            from: 'self.places.hands',
            where: { 'item.tags': 'weapon' },
            effects: { 'self.items[entry].heft': 3 },
          },
        },
      },
    })
    expect(errors).toEqual([])
    const made = createCharacter(better!, 'better', { id: 'a' }, lookup, {
      weapon: ['spear', 'bow'],
      keen: ['bow'],
    })
    const heft = (id: string) => made.items!.find((i) => i.id === id)!.fields?.heft
    expect([heft('spear'), heft('bow')]).toEqual([2, 4])
    expect(
      parseSheet({
        kind: 'sheet',
        id: 'bad',
        items: { choose: { keen: { from: 'self.places.belt', effects: { x: 1 } } } },
      }).errors,
    ).toContain('items.choose.keen.from: no place "belt" (items.places)')
  })

  it('is done once each choice has its count, or all it offers', () => {
    const choices = [
      { id: 'weapon', choice: chooser!.items!.choose!.weapon!, entries: ['club', 'spear'] },
      { id: 'kit', choice: chooser!.items!.choose!.kit!, entries: ['club'] },
    ]
    expect(choicesDone(choices, { weapon: ['spear'] })).toBe(false)
    expect(choicesDone(choices, { weapon: ['spear'], kit: ['club'] })).toBe(true)
    expect(choicesDone(choices, { weapon: ['rope'], kit: ['club'] })).toBe(false)
  })

  it('refuses a choice of no catalogue or a default past its count', () => {
    const { errors } = parseSheet({
      kind: 'sheet',
      id: 'bad',
      items: {
        choose: {
          a: { from: 'gear' },
          b: { from: 'items.arms', default: ['club', 'spear'] },
        },
      },
    })
    expect(errors).toEqual([
      `items.choose.a.from: a catalogue, 'items.<id>', or a place of its own, 'self.places.<id>' ("gear")`,
      'items.choose.b.default: more than its count (1)',
    ])
  })
})

describe('a place measured its own way, and light things bundled', () => {
  // Hands filled by how many hands a thing takes, bags by its weight; light things ten to a
  // unit of weight, coins a hundred.
  const { sheet: kit, errors: problems } = parseSheet({
    kind: 'sheet',
    id: 'kit',
    values: {},
    items: {
      fields: {
        hands: { default: 1, min: 0 },
        weight: { default: 1, min: 0 },
        per: { default: 1, min: 1 },
      },
      places: {
        grip: { tags: ['hand'], room: 2, over: 'refuse' },
        bags: { tags: ['bag'], room: 4, over: 'refuse', size: 'weight' },
      },
      size: 'hands',
      bundle: 'per',
    },
  })
  const { catalogue: things } = parseCatalogue({
    kind: 'items',
    id: 'things',
    items: {
      tower: { name: 'Tower shield', hands: 1, weight: 2, fits: { 'place.tags': ['hand', 'bag'] } },
      ration: { name: 'Ration', weight: 1, per: 10, fits: { 'place.tags': 'bag' } },
      coin: { name: 'Coin', weight: 1, per: 100, fits: { 'place.tags': 'bag' } },
    },
  })
  const find = lookupItems([{ id: 'test/things', def: things! }])
  const give = (s: CharacterState, effects: Record<string, number | string>) =>
    applyCharacter(kit!, s, { type: 'change', effects }, { items: find }).state
  const used = (s: CharacterState) =>
    characterFacts(s, kit!).places as Record<string, { used: number }>

  it('reads', () => expect(problems).toEqual([]))

  it('a place measures by its own field: a tower shield is a hand in the grip, two in the bags', () => {
    let s = createCharacter(kit!, 'test/kit', { id: 'mira' })
    s = give(s, { 'items.tower': 1 })
    expect(used(s).grip.used).toBe(1)
    s = give(s, { 'items.tower.place': 'bags' })
    expect(used(s).bags.used).toBe(2)
  })

  it('light things share a unit: 25 rations take 3, 250 coins 3; one more of a bundle not full takes none', () => {
    let s = createCharacter(kit!, 'test/kit', { id: 'mira' })
    s = give(s, { 'items.ration': 25 })
    expect(used(s).bags.used).toBe(3)
    // Five more fill the third bundle: no more room taken.
    s = give(s, { 'items.ration': 5 })
    expect(used(s).bags.used).toBe(3)
    // One unit left: 100 coins fit, the 101st doesn't.
    s = give(s, { 'items.coin': 100 })
    expect(used(s).bags.used).toBe(4)
    s = give(s, { 'items.coin': 1 })
    expect(s.items!.filter((i) => i.id === 'coin').reduce((n, i) => n + i.count, 0)).toBe(100)
  })

  it('lays a place out slot by slot: each key as many times as the room it takes', () => {
    let s = createCharacter(kit!, 'test/kit', { id: 'mira' })
    s = give(s, { 'items.tower': 1, 'items.ration': 12 })
    s = give(s, { 'items.tower.place': 'bags' })
    const slots = (characterFacts(s, kit!).places as Record<string, { slots: string[] }>).bags.slots
    // In the order they're kept: the shield's two, then the rations' two bundles.
    expect(slots).toEqual(['tower', 'tower', 'ration', 'ration'])
  })

  it('is refused naming a field that does not exist', () => {
    const { errors } = parseSheet({
      kind: 'sheet',
      id: 'x',
      values: {},
      items: { fields: { a: {} }, places: { p: { size: 'b' } }, bundle: 'c' },
    })
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('items.bundle'),
        expect.stringContaining('items.places.p.size'),
      ]),
    )
  })
})
