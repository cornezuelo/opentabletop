import { describe, expect, it } from 'vitest'
import { sequence } from '@open-tabletop/random'
import { diceLookup, createOracleEngine, loadPacks, type PackFile } from './index'

/** RNG values that make each die show the given face: `[sides, face]` one die at a time. */
const shows = (...dice: [number, number][]) => sequence(dice.map(([n, v]) => (v - 0.5) / n))

const files: PackFile[] = [
  { path: 'tor/pack.yaml', content: 'id: tor\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
  {
    path: 'tor/dice.yaml',
    content: `
kind: dice
id: feat
name: Feat die
sides: 12
faces:
  11: { value: 0, marks: eye, show: '👁', name: the Eye }
  12: { marks: rune, show: 'ᚱ', name: the rune }
---
kind: dice
id: success
name: Success die
sides: 6
faces:
  6: { marks: [tengwar] }
---
kind: roll-modes
modes:
  favoured: { name: Favoured, extra: 1, keep: highest }
  ill-favoured: { name: Ill-favoured, extra: 1, keep: lowest }
---
kind: table
id: test
roll: '1d(dice.feat) + {{rank}}d(dice.success)'
against: { gte: '{{tn}}' }
modes: [roll-modes.favoured, roll-modes.ill-favoured]
entries:
  - { id: rune, when: { dice.marks.rune: { gte: 1 } }, result: 'Success: the rune' }
  - { id: eye, when: { all: [{ dice.marks.eye: 1 }, { miserable: true }] }, result: 'Failure: the Eye' }
  - { id: extraordinary, when: { all: [{ against.success: true }, { dice.marks.tengwar: { gte: 2 } }] }, result: 'Extraordinary ({{roll}})' }
  - { id: great, when: { all: [{ against.success: true }, { dice.marks.tengwar: 1 }] }, result: 'Great ({{roll}})' }
  - { id: success, when: { against.success: true }, result: 'Success ({{roll}})' }
  - { id: failure, result: 'Failure ({{roll}})' }
---
kind: table
id: named
roll: '1d(dice.{{die}})'
entries:
  - { id: any, range: 0-12, result: '{{roll}}' }
---
kind: generator
id: inline
fields:
  feat: { roll: 1d(dice.feat) }
template: 'Feat {{feat}}, then {{1d(dice.feat)}}'
`,
  },
  {
    path: 'tor/locales/es/dice.yaml',
    content: `
dice/feat:
  name: Dado de proeza
  faces: { 11: { name: el Ojo } }
`,
  },
]

describe('dice of a pack’s own (`kind: dice`)', () => {
  const { registry, diagnostics } = loadPacks(files)

  it('are read with every face, and named in the language asked', () => {
    expect(diagnostics).toEqual([])
    const feat = registry.dice.get('tor/feat')!
    expect(feat.faces).toHaveLength(12)
    expect(feat.faces[3]).toEqual({ value: 4 })
    expect(feat.faces[10]).toMatchObject({ value: 0, marks: ['eye'], show: '👁' })
    expect(feat.faces[11]).toMatchObject({ value: 12, marks: ['rune'] })
    expect(diceLookup(registry, 'tor', 'es')('dice.feat')!.faces[10].name).toBe('el Ojo')
    expect(diceLookup(registry, 'tor', 'en')('tor/dice.feat')!.faces[10].name).toBe('the Eye')
    expect(diceLookup(registry, 'tor')('dice.nope')).toBeUndefined()
  })

  it('a table reads their total, and how many of each mark as `dice.marks`', () => {
    const at = (context: Record<string, unknown>, ...dice: [number, number][]) =>
      createOracleEngine({ registry, random: shows(...dice) }).resolve('tor/test', context)
        .resolution
    const hero = { rank: 2, tn: 14 }
    expect(at(hero, [12, 8], [6, 6], [6, 6])).toMatchObject({
      entry: 'extraordinary',
      text: 'Extraordinary (20)',
    })
    expect(at(hero, [12, 8], [6, 6], [6, 1])).toMatchObject({ entry: 'great', text: 'Great (15)' })
    expect(at(hero, [12, 8], [6, 4], [6, 2])).toMatchObject({ entry: 'success' })
    expect(at(hero, [12, 3], [6, 4], [6, 2])).toMatchObject({
      entry: 'failure',
      text: 'Failure (9)',
    })
    // The rune succeeds whatever the total; the Eye counts 0, and fails when miserable.
    expect(at(hero, [12, 12], [6, 1], [6, 1])).toMatchObject({ entry: 'rune' })
    expect(at(hero, [12, 11], [6, 6], [6, 6])).toMatchObject({
      entry: 'failure',
      text: 'Failure (12)',
    })
    expect(at({ ...hero, miserable: true }, [12, 11], [6, 6], [6, 6])).toMatchObject({
      entry: 'eye',
    })
    // Its dice keep what each face showed, and what's drawn on it.
    const rolled = at(hero, [12, 11], [6, 6], [6, 6]).rolls![0]
    expect(rolled.terms[0]).toMatchObject({ rolls: [0], faces: [11], sides: { die: 'tor/feat' } })
  })

  it('favoured takes a second feat die and keeps the best: the rune over a 10', () => {
    const engine = createOracleEngine({ registry, random: shows([12, 10], [12, 12], [6, 1]) })
    const { resolution } = engine.resolve('tor/test', { rank: 1, tn: 14 }, undefined, {
      mode: 'tor/favoured',
    })
    expect(resolution).toMatchObject({ entry: 'rune', mode: 'tor/favoured' })
    const ill = createOracleEngine({ registry, random: shows([12, 1], [12, 11], [6, 6]) })
    expect(
      ill.resolve('tor/test', { rank: 1, tn: 14, miserable: true }, undefined, {
        mode: 'tor/ill-favoured',
      }).resolution,
    ).toMatchObject({ entry: 'eye' })
  })

  it('a die named by a value: d(dice.{{die}})', () => {
    const engine = createOracleEngine({ registry, random: shows([6, 6]) })
    const { resolution } = engine.resolve('tor/named', { die: 'success' })
    expect(resolution).toMatchObject({ entry: 'any', text: '6' })
    expect(() => engine.resolve('tor/named', {})).toThrow(/needs a die's name for "die"/)
  })

  it('roll in generators’ fields and inside texts', () => {
    const engine = createOracleEngine({ registry, random: shows([12, 11], [12, 12]) })
    expect(engine.resolve('tor/inline').resolution.text).toBe('Feat 0, then 12')
  })

  it('a die nobody declares is a problem of the pack', () => {
    const { diagnostics: problems } = loadPacks([
      ...files.slice(0, 1),
      {
        path: 'tor/t.yaml',
        content:
          'kind: table\nid: t\nroll: 1d(dice.nope)\nentries:\n  - { id: a, range: 1-6, result: A }\n',
      },
    ])
    expect(problems).toEqual([
      expect.objectContaining({
        severity: 'error',
        message: expect.stringContaining('Unknown die "dice.nope"'),
      }),
    ])
  })

  it('the player may give their dice one by one, read as the computer’s would be', () => {
    const asked: unknown[] = []
    const engine = createOracleEngine({ registry, random: shows() })
    const { resolution } = engine.resolve('tor/test', { rank: 2, tn: 14 }, undefined, {
      mode: 'tor/favoured',
      yours: (roll) => {
        asked.push(roll)
        return {
          dice: [
            [3, 11],
            [6, 6],
          ],
        }
      },
    })
    expect(asked[0]).toMatchObject({
      dice: '1d(dice.feat) + 2d(dice.success)',
      faces: { 'dice.feat': { id: 'tor/feat' }, 'dice.success': { id: 'tor/success' } },
    })
    // Favoured: two feat dice given, the 3 kept over the Eye; two tengwar.
    expect(resolution).toMatchObject({ entry: 'extraordinary', text: 'Extraordinary (15)' })
    expect(resolution.rolls![0]).toMatchObject({ byHand: true, total: 15 })
    // Dice that don't fit the roll are a mistake, said so.
    expect(() =>
      engine.resolve('tor/test', { rank: 2, tn: 14 }, undefined, {
        yours: () => ({ dice: [[13], [1, 1]] }),
      }),
    ).toThrow(/no face 13/)
  })
})
