import { describe, expect, it } from 'vitest'
import { seeded } from '@open-tabletop/random'
import {
  buildProblems,
  creationSteps,
  parseSheet,
  randomBuild,
  randomChoice,
  rolledAtStart,
  type ItemChoice,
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
