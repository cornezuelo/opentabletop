import { describe, expect, it } from 'vitest'
import { seeded } from '@open-tabletop/random'
import {
  arrangeBuild,
  buildProblems,
  buildsOf,
  characterFacts,
  defaultBuild,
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
      { kind: 'build', at: 0 },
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

describe('what it writes as it is made', () => {
  const sheet = parseSheet({
    kind: 'sheet',
    id: 'w',
    values: { dread: { default: 0 } },
    texts: {
      vow: { name: 'Vow', suggest: 'table.vows' },
      seen: { when: { 'self.values.dread': { gte: 1 } }, lines: 3 },
    },
  })

  it('comes last, each a step, kept on the character and read as self.texts', () => {
    expect(sheet.errors).toEqual([])
    expect(creationSteps(sheet.sheet!).map((s) => s.kind)).toEqual(['name', 'write', 'write'])
    const { character, steps } = makeCharacter(sheet.sheet!, 'w', {
      id: 'a',
      values: { dread: 1 },
      texts: { vow: 'Find the bell', seen: 'Lights' },
    })
    expect(steps.map((s) => s.open)).toEqual([true, true, true])
    expect(character.texts).toEqual({ vow: 'Find the bell', seen: 'Lights' })
    expect(characterFacts(character, sheet.sheet).texts).toEqual(character.texts)
  })

  it('leaves out what is not asked of it', () => {
    const { character, steps } = makeCharacter(sheet.sheet!, 'w', {
      id: 'a',
      texts: { vow: 'Find the bell', seen: 'Lights' },
    })
    expect(steps.at(-1)!.open).toBe(false)
    expect(character.texts).toEqual({ vow: 'Find the bell' })
    const none = makeCharacter(sheet.sheet!, 'w', { id: 'a', texts: { seen: 'Lights' } })
    expect(none.character.texts).toBeUndefined()
  })

  it('refuses a condition that is not one', () => {
    const bad = parseSheet({
      kind: 'sheet',
      id: 'w',
      values: { a: {} },
      texts: { vow: { when: { 'self.values.a': { nope: 1 } } } },
    })
    expect(bad.errors.join()).toMatch(/texts\.vow\.when/)
  })
})

describe('several builds, and numbers added to what each starts with', () => {
  const values = Object.fromEntries(
    ['swords', 'axes', 'stealth', 'lore', 'climb'].map((id) => [id, { default: 10, max: 80 }]),
  )
  const skills = {
    name: 'Skills',
    array: [60, 40, 30],
    adds: true,
    only: { 60: ['swords', 'axes'], 40: ['swords', 'axes'] },
    values: ['stealth', 'lore', 'climb', 'swords', 'axes'],
  }
  const saves = { name: 'Saves', array: [40], values: ['body', 'mind'] }
  const raw = {
    kind: 'sheet',
    id: 's',
    values: { ...values, body: { default: 20 }, mind: { default: 20 } },
    build: [skills, saves],
  }
  const read = parseSheet(raw)
  const sheet = read.sheet!

  it('asks each in a step, and is right once all are', () => {
    expect(read.errors).toEqual([])
    expect(creationSteps(sheet)).toEqual([
      { kind: 'name' },
      { kind: 'build', at: 0 },
      { kind: 'build', at: 1 },
    ])
    let at = { arranged: {}, values: {} } as ReturnType<typeof arrangeBuild>
    const give = (id: string, n: number | undefined) =>
      (at = arrangeBuild(sheet, at.arranged, at.values, id, n))
    // Stealth may not take the 60: nothing changes.
    give('stealth', 60)
    expect(at.arranged).toEqual({})
    give('swords', 60)
    expect(at.values).toEqual({ swords: 70 })
    give('axes', 40)
    give('stealth', 30)
    expect(at.values).toEqual({ swords: 70, axes: 50, stealth: 40 })
    const [first, second] = buildsOf(sheet)
    expect(buildProblems(sheet, at.values, at.arranged, [first!])).toEqual([])
    expect(buildProblems(sheet, at.values, at.arranged, [second!])).toEqual([
      { code: 'ARRAY_LEFT', left: [40] },
    ])
    // The other build's 40 replaces, its own start doesn't count.
    give('mind', 40)
    expect(at.values.mind).toBe(40)
    expect(buildProblems(sheet, at.values, at.arranged)).toEqual([])
    // Swapped with one that can't take what it had: that number goes back to place.
    give('axes', 30)
    expect(at.arranged).toEqual({ swords: 60, axes: 30, mind: 40 })
    expect(at.values.stealth).toBeUndefined()
    // Taken back.
    give('axes', undefined)
    expect(at.arranged).toEqual({ swords: 60, mind: 40 })
  })

  it('is right made by itself or at random, each number where it may go', () => {
    expect(defaultBuild(sheet)).toEqual({
      stealth: 40,
      lore: 10,
      climb: 10,
      swords: 70,
      axes: 50,
      body: 40,
      mind: 20,
    })
    const best = new Set<string>()
    for (let n = 0; n < 30; n++) {
      const some = randomBuild(sheet, seeded(n), 0)!
      expect(buildProblems(sheet, some.values, some.arranged, [buildsOf(sheet)[0]!])).toEqual([])
      best.add(Object.keys(some.arranged).find((id) => some.arranged[id] === 60)!)
    }
    expect([...best].sort()).toEqual(['axes', 'swords'])
    expect(Object.keys(randomBuild(sheet, seeded(1), 1)!.values)).toEqual(['body', 'mind'])
  })

  it('says what is wrong in which of them', () => {
    const errors = (build: object[]) => parseSheet({ ...raw, build }).errors.join('; ')
    expect(errors([skills, { ...saves, values: ['body', 'lore'] }])).toMatch(
      /build\.1\.values: "lore" is in another build/,
    )
    expect(errors([{ ...skills, only: { 60: ['swords'], 40: ['swords'] } }])).toMatch(
      /build\.0\.only: its numbers can't all be placed/,
    )
    expect(errors([{ ...skills, only: { 50: ['swords'] } }])).toMatch(/only\.50: not in its array/)
    expect(errors([{ ...saves, array: [1, 2, 3] }])).toMatch(/3 numbers for 2 values/)
  })
})

describe('a value that starts from another', () => {
  it('follows it up as the steps after raise it, unless a step changed it', () => {
    const amulet = { name: 'Amulet', ward: 5 } as unknown as CatalogueItem
    const lookup: ItemLookup = (id) =>
      id === 'amulet' ? { catalogue: 'gear', item: amulet } : undefined
    const { sheet, errors } = parseSheet({
      kind: 'sheet',
      id: 's',
      values: {
        most: { default: '{{1d6+10}}', plus: { sum: 'items.ward' } },
        sanity: { default: '{{self.values.most}}' },
        points: { default: '{{1 - self.values.held}}' },
        held: { from: { count: 'items' } },
      },
      tables: { past: { table: 'table.past' } },
      items: { fields: { ward: {} }, choose: { charm: { from: 'items.gear' } } },
    })
    expect(errors).toEqual([])
    const make = (effects: Record<string, number>, charm: string[]) =>
      makeCharacter(
        sheet!,
        's',
        { id: 'a' },
        { items: lookup, chosen: { charm }, roll: () => ({ effects }) },
      ).character.values
    const bare = make({}, [])
    expect(bare).toMatchObject({ sanity: bare.most, points: 1 })
    const warded = make({}, ['amulet'])
    expect(warded).toMatchObject({ most: bare.most, sanity: bare.most! + 5, points: 0 })
    // Shaken by its past: it stays as that left it.
    expect(make({ 'self.values.sanity': -2 }, ['amulet']).sanity).toBe(bare.most! - 2)
  })
})

describe('points that cost more the higher the rank, and steps in an order of their own', () => {
  // A hero as The One Ring makes one: a culture (a table) gives the skills their ranks, then
  // points of previous experience raise them, each rank dearer than the one before.
  const hero = parseSheet({
    kind: 'sheet',
    id: 'hero',
    groups: { skills: {}, combat: {} },
    values: {
      lore: { default: 0, min: 0, max: 6, group: 'skills' },
      song: { default: 0, min: 0, max: 6, group: 'skills' },
      swords: { default: 0, min: 0, max: 6, group: 'combat' },
    },
    tables: { culture: { table: 'table.culture' } },
    build: {
      id: 'experience',
      points: 10,
      values: ['lore', 'song', 'swords'],
      cost: { skills: [1, 2, 3, 5], combat: [2, 4, 6] },
    },
    items: { choose: { weapon: { from: 'items.gear' } } },
    order: ['name', 'tables.culture', 'build.experience'],
  })
  const sheet = hero.sheet!
  const roll: RollStartTable = () => ({
    text: 'An elf',
    effects: { 'self.values.lore': '=3', 'self.values.swords': '=1' },
  })

  it('asks its steps in the order it gives, the rest after as usual', () => {
    expect(hero.errors).toEqual([])
    expect(creationSteps(sheet)).toEqual([
      { kind: 'name' },
      { kind: 'table', id: 'culture' },
      { kind: 'build', at: 0 },
      { kind: 'choose', id: 'weapon' },
    ])
  })

  it('refuses a step it hasn’t, or one twice, and a cost for what isn’t in the build', () => {
    const wrong = parseSheet({
      ...hero.sheet,
      order: ['tables.culture', 'tables.nope', 'tables.culture'],
      build: { points: 2, values: ['lore'], cost: { combat: [2] } },
    }).errors
    expect(wrong.some((e) => e.startsWith('order.1: no step "tables.nope"'))).toBe(true)
    expect(wrong).toContain('order.2: "tables.culture" twice')
    expect(wrong).toContain('build.cost.combat: neither one of its values nor one of their groups')
  })

  it('starts its points from what the culture gave, each rank at its price', () => {
    const made = makeCharacter(sheet, 'hero', { id: 'a' }, { roll })
    const step = made.steps.find((s) => s.step.kind === 'build')!
    expect(step.starts).toEqual({ lore: 3, song: 0, swords: 1 })
    expect(made.character.values).toMatchObject({ lore: 3, song: 0, swords: 1 })
    // Lore 3 → 4 costs 5; Song 0 → 2 costs 1 + 2; Swords 1 → 2 costs 4: 12 is two too many.
    const spread = { lore: 4, song: 2, swords: 2 }
    expect(buildProblems(sheet, spread, {}, undefined, step.starts)).toEqual([
      { code: 'POINTS_OVER', over: 2 },
    ])
    // Lore to 4 (5) and Song to 2 (3), Swords 1 → 2 (4) less a rank of Song given back (2): 10.
    const right = { lore: 4, song: 1, swords: 2 }
    expect(buildProblems(sheet, right, {}, undefined, step.starts)).toEqual([])
    // What was spread is theirs from its step on, over what the culture gave.
    const done = makeCharacter(sheet, 'hero', { id: 'a', values: right }, { roll })
    expect(done.character.values).toMatchObject(right)
    // Nothing above the last rank priced: a skill to 5, combat to 4.
    expect(
      buildProblems(sheet, { lore: 5, song: 0, swords: 1 }, {}, undefined, step.starts),
    ).toContainEqual({ code: 'ABOVE_MAX', value: 'lore', max: 4 })
  })

  it('spreads it by default where nobody chooses (whole), else leaves it unspent', () => {
    const unspent = makeCharacter(sheet, 'hero', { id: 'a' }, { roll }).character
    expect(unspent.values).toMatchObject({ lore: 3, song: 0, swords: 1 })
    const whole = makeCharacter(sheet, 'hero', { id: 'a' }, { roll, whole: true })
    const starts = whole.steps.find((s) => s.step.kind === 'build')!.starts!
    const values = whole.character.values
    expect(values.lore! >= 3 && values.swords! >= 1).toBe(true)
    expect(buildProblems(sheet, values, {}, undefined, starts)).toEqual([])
  })

  it('leaves points that buy nothing more, and spends them right at random', () => {
    const starts = { lore: 4, song: 4, swords: 3 }
    // Everything at its most: the ten points buy nothing, and that's right.
    expect(buildProblems(sheet, starts, {}, undefined, starts)).toEqual([])
    for (let i = 0; i < 30; i++) {
      const some = randomBuild(sheet, seeded(`r${i}`), 0, { lore: 3, song: 0, swords: 1 })!
      expect(
        buildProblems(sheet, some.values, some.arranged, undefined, {
          lore: 3,
          song: 0,
          swords: 1,
        }),
      ).toEqual([])
    }
    const by = defaultBuild(sheet, { lore: 3, song: 0, swords: 1 })!
    expect(buildProblems(sheet, by, {}, undefined, { lore: 3, song: 0, swords: 1 })).toEqual([])
  })

  it('costs a point a step without prices, as before', () => {
    const plain = parseSheet({
      ...hero.sheet,
      order: undefined,
      build: { points: 3, values: ['lore', 'song'] },
    })
    expect(plain.errors).toEqual([])
    expect(buildProblems(plain.sheet!, { lore: 2, song: 1 })).toEqual([])
  })
})

describe('a build asked only when the steps before call for it', () => {
  // Attributes as Stars Without Number makes them: rolled in order, or an array arranged.
  const sheet = parseSheet({
    kind: 'sheet',
    id: 'hero',
    values: { str: { default: 10 }, dex: { default: 10 } },
    tables: { method: { table: 'table.method', chosenOnly: true } },
    build: {
      id: 'array',
      array: [14, 7],
      values: ['str', 'dex'],
      when: { 'chosen.method': 'array' },
    },
    order: ['name', 'tables.method', 'build.array'],
  }).sheet!
  const by =
    (row: string): RollStartTable =>
    () => ({
      row,
      text: row,
      effects: (row === 'rolled'
        ? { 'self.values.str': '=12', 'self.values.dex': '=9' }
        : {}) as Record<string, string>,
    })

  it('is asked after what it reads (its order), starting from what that made', () => {
    expect(creationSteps(sheet)).toEqual([
      { kind: 'name' },
      { kind: 'table', id: 'method' },
      { kind: 'build', at: 0 },
    ])
    const made = makeCharacter(sheet, 'hero', { id: 'a' }, { roll: by('array') })
    expect(made.steps.find((s) => s.step.kind === 'build')?.open).toBe(true)
  })

  it('arranges its array when asked, and leaves the values as the steps made them when not', () => {
    const arranged = { str: 7, dex: 14 }
    const asked = makeCharacter(sheet, 'hero', { id: 'a', values: arranged }, { roll: by('array') })
    expect(asked.character.values).toMatchObject(arranged)
    const rolled = makeCharacter(
      sheet,
      'hero',
      { id: 'a', values: arranged },
      { roll: by('rolled') },
    )
    expect(rolled.steps.find((s) => s.step.kind === 'build')?.open).toBe(false)
    expect(rolled.character.values).toMatchObject({ str: 12, dex: 9 })
    // Made where nobody chooses: arranged by default only when asked.
    const whole = makeCharacter(sheet, 'hero', { id: 'a' }, { roll: by('rolled'), whole: true })
    expect(whole.character.values).toMatchObject({ str: 12, dex: 9 })
  })
})
