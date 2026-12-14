import { describe, expect, it } from 'vitest'
import { seeded } from '@open-tabletop/random'
import {
  buildProblems,
  creationSteps,
  parseSheet,
  randomBuild,
  randomChoice,
  rolledAtStart,
  makeCharacter,
  entryPrice,
  randomPurchase,
  type CatalogueItem,
  type ItemChoice,
  type ItemLookup,
  type RollStartTable,
} from './index'

const raw = {
  kind: 'sheet',
  id: 'hero',
  values: {
    might: { default: 0, min: -1, max: 5 },
    wits: { default: 0, min: -1, max: 5 },
    grace: { default: 0, min: -1, max: 5 },
    // Rolled, reading the build.
    health: { default: '{{1d6 + self.values.might}}', min: 0 },
    // Read, not rolled.
    max: { default: '{{self.values.health}}' },
  },
}

describe('the steps of making a character', () => {
  it('asks only for a name when the sheet asks nothing more', () => {
    const plain = parseSheet({ kind: 'sheet', id: 'p', values: { hp: { default: 3 } } }).sheet!
    expect(creationSteps(plain)).toEqual([{ kind: 'name' }])
  })

  it('takes the name, the build, the rolls and each choice, in that order', () => {
    const sheet = parseSheet({
      ...raw,
      build: { points: 3, values: ['might', 'wits', 'grace'], max: 2 },
      items: {
        places: { bags: { name: 'Bags' } },
        choose: {
          kit: { from: 'items.gear', count: 2 },
          charm: { from: 'items.gear' },
        },
      },
    })
    expect(sheet.errors).toEqual([])
    expect(rolledAtStart(sheet.sheet!)).toEqual(['health'])
    expect(creationSteps(sheet.sheet!)).toEqual([
      { kind: 'name' },
      { kind: 'build' },
      { kind: 'rolls', values: ['health'] },
      { kind: 'choose', id: 'kit' },
      { kind: 'choose', id: 'charm' },
    ])
  })
})

describe('a character made at random', () => {
  it('spreads the points right, none past the most, whatever the dice', () => {
    const sheet = parseSheet({
      ...raw,
      build: { points: 4, values: ['might', 'wits', 'grace'], max: 2 },
    }).sheet!
    const seen = new Set<string>()
    for (let n = 0; n < 30; n++) {
      const built = randomBuild(sheet, seeded(`points${n}`))!
      expect(buildProblems(sheet, built.values, built.arranged)).toEqual([])
      seen.add(JSON.stringify(built.values))
    }
    // Not always the same.
    expect(seen.size).toBeGreaterThan(3)
  })

  it('deals the array in any order, then the points on top', () => {
    const sheet = parseSheet({
      ...raw,
      build: { array: [3, 2, 1], points: 1, values: ['might', 'wits', 'grace'], max: 4 },
    }).sheet!
    const firsts = new Set<number>()
    for (let n = 0; n < 30; n++) {
      const built = randomBuild(sheet, seeded(`array${n}`))!
      expect(buildProblems(sheet, built.values, built.arranged)).toEqual([])
      expect(Object.values(built.arranged).sort()).toEqual([1, 2, 3])
      firsts.add(built.arranged.might!)
    }
    expect(firsts.size).toBe(3)
    expect(randomBuild(parseSheet(raw).sheet!, seeded('none'))).toBeUndefined()
  })

  it('chooses as many as a choice takes, of those it offers', () => {
    const choice: ItemChoice = { from: 'items.gear', count: 2 }
    const entries = ['rope', 'torch', 'bow', 'lamp']
    for (let n = 0; n < 10; n++) {
      const taken = randomChoice(choice, entries, seeded(`choice${n}`))
      expect(taken).toHaveLength(2)
      expect(new Set(taken).size).toBe(2)
      for (const e of taken) expect(entries).toContain(e)
    }
    expect(randomChoice({ from: 'items.gear' }, ['rope'], seeded('one'))).toEqual(['rope'])
    expect(randomChoice({ from: 'items.gear', count: 3 }, ['rope'], seeded('few'))).toEqual([
      'rope',
    ])
  })
})

describe('steps that depend on the steps before, and tables rolled as it is made', () => {
  const gear = {
    kind: 'items',
    id: 'gear',
    items: { rope: { name: 'Rope' }, torch: { name: 'Torch' }, staff: { name: 'Staff' } },
  }
  const lookup: ItemLookup = (id) =>
    id in gear.items
      ? { catalogue: 'gear', item: (gear.items as unknown as Record<string, CatalogueItem>)[id]! }
      : undefined
  const sheet = parseSheet({
    ...raw,
    tables: { past: { table: 'table.past', name: 'Past' } },
    items: {
      choose: {
        // Only someone the past made a mystic chooses a staff.
        staff: {
          from: 'items.gear',
          where: { 'item.id': 'staff' },
          when: { 'self.values.wits': { gte: 2 } },
        },
        // Only someone who didn't take the staff chooses a rope or a torch.
        kit: {
          from: 'items.gear',
          where: { 'item.id': ['rope', 'torch'] },
          unless: { 'chosen.staff': 'staff' },
          default: 'torch',
        },
      },
    },
  })

  it('reads its tables and the conditions of its steps', () => {
    expect(sheet.errors).toEqual([])
    expect(creationSteps(sheet.sheet!)).toEqual([
      { kind: 'name' },
      { kind: 'rolls', values: ['health'] },
      { kind: 'table', id: 'past' },
      { kind: 'choose', id: 'staff' },
      { kind: 'choose', id: 'kit' },
    ])
    expect(
      parseSheet({
        ...raw,
        items: { choose: { kit: { from: 'items.gear', when: { x: { nope: 1 } } } } },
      }).errors.length,
    ).toBeGreaterThan(0)
  })

  it('writes a table’s effects on the character, and asks the choices that then hold', () => {
    const seen: Record<string, unknown>[] = []
    const roll: RollStartTable = (id, table, context) => {
      seen.push(context)
      expect([id, table.table]).toEqual(['past', 'table.past'])
      return { text: 'A mystic', effects: { 'self.values.wits': 2, 'party.stats.x': 1 } }
    }
    const made = makeCharacter(
      sheet.sheet!,
      's',
      { id: 'a' },
      {
        items: lookup,
        chosen: { staff: ['staff'], kit: ['rope'] },
        roll,
      },
    )
    expect(made.character.values.wits).toBe(2)
    expect(made.steps.map((s) => s.open)).toEqual([true, true, true, true, false])
    expect(made.steps[2]!.rolled?.text).toBe('A mystic')
    // Only the staff: the kit isn't asked once the staff is chosen.
    expect(made.character.items?.map((i) => i.id)).toEqual(['staff'])
    expect((seen[0]!.self as { values: Record<string, number> }).values.wits).toBe(0)
  })

  it('leaves out what the steps before don’t call for, and gives the defaults of the rest', () => {
    const roll: RollStartTable = () => ({ text: 'A farmer', effects: { 'self.values.might': 1 } })
    const made = makeCharacter(
      sheet.sheet!,
      's',
      { id: 'a' },
      {
        items: lookup,
        chosen: { staff: ['staff'] },
        roll,
      },
    )
    expect(made.character.values.might).toBe(1)
    expect(made.steps.map((s) => s.open)).toEqual([true, true, true, false, true])
    expect(made.character.items?.map((i) => i.id)).toEqual(['torch'])
    // Without a roller, no table: nothing it gives.
    expect(
      makeCharacter(sheet.sheet!, 's', { id: 'a' }, { items: lookup }).character.values.might,
    ).toBe(0)
  })

  it('rolls its starting values with the seed given, as Roll again does', () => {
    const a = makeCharacter(sheet.sheet!, 's', { id: 'a' }, { seed: 'x' }).character
    const b = makeCharacter(sheet.sheet!, 's', { id: 'b' }, { seed: 'x' }).character
    expect(a.values.health).toBe(b.values.health)
  })
})

describe('buying as it is made', () => {
  const gear: Record<string, CatalogueItem> = {
    rope: { name: 'Rope', price: 2 } as unknown as CatalogueItem,
    torch: { name: 'Torch', price: 1 } as unknown as CatalogueItem,
    mail: { name: 'Mail', price: 9 } as unknown as CatalogueItem,
  }
  const lookup: ItemLookup = (id) =>
    id in gear ? { catalogue: 'gear', item: gear[id]! } : undefined
  const sheet = parseSheet({
    kind: 'sheet',
    id: 'h',
    values: { silver: { default: 5, min: 0 }, wits: { default: 1 } },
    items: {
      fields: { price: { min: 0 } },
      choose: {
        market: { from: 'items.gear', buy: { with: 'self.values.silver', price: 'item.price' } },
      },
    },
  })

  it('reads what it pays with and what an entry costs', () => {
    expect(sheet.errors).toEqual([])
    const bad = (buy: object) =>
      parseSheet({
        kind: 'sheet',
        id: 'h',
        values: { silver: { default: 5 }, load: { from: '{{self.values.silver}}' } },
        items: { choose: { m: { from: 'items.gear', buy } } },
      }).errors
    expect(bad({ with: 'self.values.gold', price: 'item.price' })[0]).toMatch(/no value "gold"/)
    expect(bad({ with: 'silver', price: 'item.price' })[0]).toMatch(/self\.values/)
    expect(bad({ with: 'self.values.load', price: 'item.price' })[0]).toMatch(/made of others/)
    expect(bad({ with: 'self.values.silver', price: 'price' })[0]).toMatch(/item\.<field>/)
    const choice = sheet.sheet!.items!.choose!.market!
    expect(entryPrice(choice, 'rope', lookup)).toBe(2)
    expect(entryPrice(choice, 'nothing', lookup)).toBe(0)
  })

  it('buys in order while what it pays with lasts, the same one again, and takes the cost off', () => {
    const made = makeCharacter(
      sheet.sheet!,
      'h',
      { id: 'a' },
      {
        items: lookup,
        chosen: { market: ['rope', 'torch', 'rope', 'torch'] },
      },
    )
    expect(made.character.values.silver).toBe(0)
    expect(made.character.items?.find((i) => i.id === 'rope')?.count).toBe(2)
    expect(made.steps.at(-1)!.buy).toEqual({ budget: 5, spent: 5, over: true })
    const fits = makeCharacter(
      sheet.sheet!,
      'h',
      { id: 'a' },
      {
        items: lookup,
        chosen: { market: ['mail'] },
      },
    )
    expect(fits.character.items ?? []).toEqual([])
    expect(fits.steps.at(-1)!.buy).toEqual({ budget: 5, spent: 0, over: true })
  })

  it('buys at random only what it pays for', () => {
    const choice = sheet.sheet!.items!.choose!.market!
    for (let n = 0; n < 20; n++) {
      const bought = randomPurchase(
        choice,
        ['rope', 'torch', 'mail'],
        5,
        (e) => entryPrice(choice, e, lookup),
        seeded(n),
      )
      expect(bought.reduce((sum, e) => sum + entryPrice(choice, e, lookup), 0)).toBeLessThanOrEqual(
        5,
      )
      expect(bought).not.toContain('mail')
      // Nothing more it could pay for is left.
      expect(5 - bought.reduce((sum, e) => sum + entryPrice(choice, e, lookup), 0)).toBeLessThan(1)
    }
  })
})
