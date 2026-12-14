import { describe, expect, it } from 'vitest'
import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import { corePack } from './core.testing'
import { makeMemberSteps } from './party'
import { startTableRoller } from './creation'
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
    expect(texts.size).toBe(4)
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
