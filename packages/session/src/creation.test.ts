import { describe, expect, it } from 'vitest'
import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import { corePack, greyMarchesPack } from './core.testing'
import { characterFromOtd, characterToOtd, makeMemberSteps } from './party'
import { startTableRoller, suggestText } from './creation'
import { partyOf, travelSystems } from './trip'

const loaded = () => {
  const { registry } = loadPacks(corePack())
  const oracle = createOracleEngine({ registry, random: seeded(1) })
  const system = travelSystems(registry).systems.find((s) => s.id === 'core')!
  return { registry, oracle, system }
}

describe("a sheet's tables rolled as a character is made", () => {
  it('rolls the same with the same seed, and writes only self.* of its result', () => {
    const { oracle, system } = loaded()
    const roll = (seed: string) =>
      startTableRoller({ oracle, sheet: system.sheet!.id, seed })(
        'past',
        system.sheet!.def.tables!.past!,
        { self: {}, chosen: {} },
      )!
    expect(roll('a')).toEqual(roll('a'))
    const texts = new Set(Array.from({ length: 30 }, (_, n) => roll(`s${n}`).text))
    // The wanderer's two: what the road left them, chosen in the same step.
    expect(texts.size).toBe(5)
    for (let n = 0; n < 10; n++)
      for (const path of Object.keys(roll(`s${n}`).effects)) expect(path).toMatch(/^self\./)
  })

  it('makes a Core character with its past, its own seed once rolled again', () => {
    const { oracle, system } = loaded()
    const make = (seeds?: Record<string, string>) =>
      makeMemberSteps(
        partyOf(system),
        { id: 'ash' },
        {
          roll: startTableRoller({
            oracle,
            sheet: system.sheet!.id,
            seed: 'x',
            ...(seeds && { seeds }),
          }),
        },
      )
    const once = make()
    expect(once.steps.find((s) => s.step.kind === 'table')?.rolled?.text).toBeTruthy()
    const others = new Set(
      Array.from(
        { length: 12 },
        (_, n) =>
          make({ past: `again${n}` }).steps.find((s) => s.step.kind === 'table')!.rolled!.text,
      ),
    )
    expect(others.size).toBeGreaterThan(1)
  })

  it('asks a chosen table a row leads to in the same step: at random, then the player’s', () => {
    const { oracle, system } = loaded()
    const roll = (rows?: Record<string, string>) =>
      startTableRoller({
        oracle,
        sheet: system.sheet!.id,
        seed: 'a',
        rows: { past: 'wanderer', ...rows },
      })('past', system.sheet!.def.tables!.past!, { self: {}, chosen: {} })!
    const once = roll()
    const choice = once.choices![0]!
    expect(choice.key).toBe('past>core/road-left')
    expect(choice.name).toBe('What the road left')
    expect(choice.rows.map((r) => r.id)).toEqual(['rations', 'rope'])
    expect(roll()).toEqual(once)
    // At random: either, by the seed.
    const rope = roll({ 'past>core/road-left': 'rope' })
    expect(rope.choices![0]!.row).toBe('rope')
    expect(rope.text).toBe('A wanderer: a good rope over the shoulder')
    expect(rope.effects).toEqual({ 'self.items.rope': 1 })
    const rations = roll({ 'past>core/road-left': 'rations' })
    expect(rations.effects).toEqual({ 'self.items.ration': 5 })
    // A row it doesn't offer is as none taken.
    expect(roll({ 'past>core/road-left': 'boat' }).choices![0]!.row).toBe(choice.row)
  })

  it('says why a table it can’t roll gave nothing, and a sheet naming no table is a problem', () => {
    const { oracle, system } = loaded()
    const out = startTableRoller({ oracle, sheet: system.sheet!.id, seed: 'x' })(
      'past',
      { table: 'table.nowhere' },
      { self: {}, chosen: {} },
    )
    expect(out?.error).toBeTruthy()
    expect(out?.effects).toEqual({})
    const files = corePack().map((f) =>
      f.path === 'core/sheet.yaml'
        ? {
            ...f,
            content: f.content.replace(/^ {4}table: table.past$/m, '    table: table.nowhere'),
          }
        : f,
    )
    const { registry } = loadPacks(files)
    expect(
      travelSystems(registry).problems.some((p) => JSON.stringify(p).includes('tables.past.table')),
    ).toBe(true)
  })
})

describe('a row taken instead of rolled', () => {
  it('offers the table’s rows and gives what the one taken gives', () => {
    const { oracle, system } = loaded()
    const sheet = system.sheet!.id
    const table = system.sheet!.def.tables!.past!
    const roll = (rows: Record<string, string>, t = table) =>
      startTableRoller({ oracle, sheet, seed: 'x', rows })('past', t, { self: {}, chosen: {} })!
    expect(roll({}).rows?.map((r) => r.id)).toEqual(['soldier', 'wanderer', 'survivor', 'scholar'])
    for (const row of ['soldier', 'scholar']) {
      const out = roll({ past: row })
      expect(out.row).toBe(row)
      expect(out.text).toBe(out.rows!.find((r) => r.id === row)!.text)
    }
    expect(roll({ past: 'scholar' }).effects).toEqual({ 'self.values.xp': 1 })
    // One that isn't there is rolled; a table only rolled offers none and takes none.
    expect(roll({ past: 'king' }).row).toBe(roll({}).row)
    const only = { ...table, rolledOnly: true }
    expect(roll({}, only).rows).toBeUndefined()
    for (const row of ['soldier', 'wanderer', 'survivor', 'scholar'])
      expect(roll({ past: row }, only).row).toBe(roll({}).row)
  })
})

describe('what a character writes as it is made', () => {
  it('is suggested by a table of its pack, and by none that isn’t there', () => {
    const { oracle, system } = loaded()
    const sheet = system.sheet!.id
    expect(
      suggestText({ oracle, sheet, ref: system.sheet!.def.texts!.goal!.suggest! }),
    ).toBeTruthy()
    expect(suggestText({ oracle, sheet, ref: 'table.nowhere' })).toBeUndefined()
  })

  it('is kept with the character', () => {
    const { system } = loaded()
    const { character } = makeMemberSteps(partyOf(system), { id: 'ash', texts: { goal: 'Home' } })
    expect(character.texts).toEqual({ goal: 'Home' })
    expect(characterFromOtd(characterToOtd(character))?.texts).toEqual({ goal: 'Home' })
  })
})

describe("the Grey Marches' companion made step by step", () => {
  const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
  const oracle = createOracleEngine({ registry, random: seeded(1) })
  const system = travelSystems(registry).systems.find((s) => s.id === 'grey-marches')!
  const make = (rows: Record<string, string>, values?: Record<string, number>) =>
    makeMemberSteps(
      partyOf(system),
      { id: 'wren', ...(values && { values }) },
      { roll: startTableRoller({ oracle, sheet: system.sheet!.id, seed: 'w', rows }) },
    )
  const years = (m: ReturnType<typeof make>) =>
    m.steps.find((s) => s.step.kind === 'build' && s.step.at === 1)!

  it("asks a pedlar's child what they kept of the cart, in the same step", () => {
    const made = make({ before: 'pedlar', 'before>grey-marches/pedlars-cart': 'torches' })
    const step = made.steps.find((s) => s.step.kind === 'table' && s.step.id === 'before')!
    expect(step.rolled!.choices!.map((c) => c.key)).toEqual(['before>grey-marches/pedlars-cart'])
    expect(step.rolled!.text).toMatch(/kept a bundle of torches$/)
    expect(made.character.items?.some((i) => i.id === 'torch' && (i.count ?? 1) >= 2)).toBe(true)
  })

  it('asks what the years left of everyone but the fen-born', () => {
    expect(years(make({ before: 'pedlar' })).open).toBe(true)
    const fen = make({ before: 'fen-born' }, { renown: 2, dread: 1, health: 1 })
    expect(years(fen).open).toBe(false)
    // What it would have added isn't there: renown and health as the steps before left them.
    const pedlar = make({ before: 'fen-born' })
    expect(fen.character.values.renown).toBe(pedlar.character.values.renown)
    expect(fen.character.values.health).toBe(pedlar.character.values.health)
  })
})
