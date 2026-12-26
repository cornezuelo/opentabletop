import { createOracleEngine, formatDiagnostic, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import { makeMemberSteps, partyOf, startTableRoller, travelSystems } from '@open-tabletop/session'
import { engineFiles } from '@open-tabletop/pack-ui'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { describe, expect, it } from 'vitest'

/**
 * Stars Without Number: a personal-use pack (packs-private/, a private checkout), so these
 * skip elsewhere. They make heroes as the book does (Character Creation).
 */
const here = bundledPacks.some((p) => p.personal && p.root === 'stars-without-number')

describe.skipIf(!here)('Stars Without Number (personal use)', () => {
  const packs = bundledPacks.filter((p) =>
    ['core', 'azgaar-relief', 'stars-without-number'].includes(p.root),
  )
  const { registry, diagnostics } = loadPacks(engineFiles(packs))
  const systems = travelSystems(registry)
  const system = systems.systems.find((s) => s.id === 'stars-without-number')!

  it('loads without a problem', () => {
    expect(diagnostics.filter((d) => d.severity === 'error').map(formatDiagnostic)).toEqual([])
    expect(systems.problems).toEqual([])
    expect(system).toBeTruthy()
  })

  const oracle = createOracleEngine({ registry, random: seeded(1) })
  /** A hero made with these rows taken (by step, or `<step>>stars-without-number/<table>`). */
  const make = (rows: Record<string, string>, values?: Record<string, number>, seed = 's') =>
    makeMemberSteps(
      partyOf(system),
      { id: 'hero', ...(values && { values }) },
      { roll: startTableRoller({ oracle, sheet: system.sheet!.id, seed, rows }) },
    )
  const open = (m: ReturnType<typeof make>, id: string) =>
    m.steps.find((s) => 'id' in s.step && s.step.id === id)?.open
  const T = (id: string) => `stars-without-number/${id}`
  const array = { str: 7, dex: 14, con: 12, int: 11, wis: 10, cha: 9 }

  it('rolls the attributes in order, one of them then 14, with their modifiers', () => {
    for (let i = 0; i < 10; i++) {
      const m = make({ attributes: 'roll', fourteen: 'con' }, undefined, `r${i}`)
      const v = m.character.values
      expect(v.con).toBe(14)
      expect(v['con-mod']).toBe(1)
      for (const a of ['str', 'dex', 'int', 'wis', 'cha']) {
        expect(v[a]).toBeGreaterThanOrEqual(3)
        expect(v[a]).toBeLessThanOrEqual(18)
      }
      expect(open(m, 'fourteen')).toBe(true)
      expect(m.steps.find((s) => s.step.kind === 'build')?.open).toBe(false)
    }
    // 3 is -2, 4 to 7 -1, 8 to 13 +0, 14 to 17 +1, 18 +2.
    const mods = [3, 4, 7, 8, 13, 14, 17, 18].map(
      (n) => make({ attributes: 'array' }, { ...array, str: n }).character.values['str-mod'],
    )
    expect(mods).toEqual([-2, -1, -1, 0, 0, 1, 1, 2])
  })

  it('arranges the array instead, asking no 14', () => {
    const m = make({ attributes: 'array' }, array)
    expect(m.character.values).toMatchObject(array)
    expect(open(m, 'fourteen')).toBe(false)
    expect(m.steps.find((s) => s.step.kind === 'build')?.open).toBe(true)
  })

  it('gives the background’s free skill and its quick skills, any combat skill chosen', () => {
    const m = make(
      {
        attributes: 'array',
        background: 'barbarian',
        'skills-method': 'quick',
        [`skills-method>${T('any-combat')}`]: 'stab',
      },
      array,
    )
    const v = m.character.values
    expect([v.survive, v.notice, v.stab]).toEqual([0, 0, 0])
    expect([v.shoot, v.punch, v.talk]).toEqual([-1, -1, -1])
    expect(open(m, 'learning-1')).toBe(false)
    expect(open(m, 'roll-1')).toBe(false)
  })

  it('picks from Learning (no Any Skill), level-1 the second time, another skill the third', () => {
    const rows = { attributes: 'array', background: 'barbarian', 'skills-method': 'pick' }
    // Survive is the free skill: picked once more, level-1.
    const once = make({ ...rows, 'learning-1': 'barbarian-8', 'learning-2': 'barbarian-6' }, array)
    expect([once.character.values.survive, once.character.values.punch]).toEqual([1, 0])
    // A third time: any other under level-1.
    const third = make(
      {
        ...rows,
        'learning-1': 'barbarian-8',
        'learning-2': 'barbarian-8',
        [`learning-2>${T('other-skill')}`]: 'heal',
      },
      array,
    )
    expect([third.character.values.survive, third.character.values.heal]).toEqual([1, 0])
    const offered = third.steps.find((s) => 'id' in s.step && s.step.id === 'learning-1')!
    expect(offered.rolled?.rows?.map((r) => r.id)).not.toContain('barbarian-1x')
    // A dilettante's Any Skill rows only when rolling.
    const dil = make({ ...rows, background: 'dilettante' }, array)
    const ids = dil.steps.find((s) => 'id' in s.step && s.step.id === 'learning-1')!.rolled!.rows!
    expect(ids.map((r) => r.id)).not.toContain('dilettante-1')
    expect(ids.map((r) => r.id)).toContain('dilettante-3')
  })

  it('rolls three times on Growth or Learning, +2 Physical split as chosen', () => {
    const rows = {
      attributes: 'array',
      background: 'peasant',
      'skills-method': 'roll',
      'roll-1': 'growth',
      'roll-2': 'growth',
      'roll-3': 'learning',
    }
    let physical = 0
    for (let i = 0; i < 30; i++) {
      const m = make(
        { ...rows, [`roll-1>${T('physical')}`]: 'str-dex', [`roll-2>${T('physical')}`]: 'con' },
        array,
        `g${i}`,
      )
      for (const s of m.steps) expect(s.rolled?.error).toBeUndefined()
      const v = m.character.values
      // No novice skill above level-1.
      for (const id of ['exert', 'sneak', 'survive', 'fix', 'notice', 'trade', 'work', 'connect'])
        expect(v[id]).toBeLessThanOrEqual(1)
      const roll1 = m.steps.find((s) => 'id' in s.step && s.step.id === 'roll-1')!.rolled!
      if (roll1.choices?.some((c) => c.table === T('physical'))) {
        physical++
        expect(v.str).toBeGreaterThanOrEqual(8)
        expect(v.dex).toBeGreaterThanOrEqual(15)
      }
    }
    // The peasant's Growth has +2 Physical on 2-4.
    expect(physical).toBeGreaterThan(0)
  })

  it('makes a Warrior: attack bonus 1, more hit points, a combat focus', () => {
    const rows = {
      attributes: 'array',
      background: 'soldier',
      'skills-method': 'quick',
      class: 'warrior',
    }
    const m = make({ ...rows, focus: 'die-hard', 'focus-warrior': 'gunslinger' }, array)
    const v = m.character.values
    expect(v['attack-bonus']).toBe(1)
    expect(v.warrior).toBe(1)
    expect(open(m, 'focus-warrior')).toBe(true)
    expect(open(m, 'focus-expert')).toBe(false)
    expect(open(m, 'psychic-1')).toBe(false)
    expect(v.shoot).toBeGreaterThanOrEqual(0)
    // 1d6 + Con 12 (+0), +2 a Warrior, +2 Die Hard.
    expect(v['hp-max']).toBeGreaterThanOrEqual(5)
    expect(v['hp-max']).toBeLessThanOrEqual(10)
    expect(v.hp).toBe(v['hp-max'])
    // Saves at level 1: 16 - 1 - the better modifier.
    expect([v.physical, v.evasion, v.mental]).toEqual([15, 14, 15])
    expect(m.character.items?.map((i) => i.id).sort()).toEqual(
      expect.arrayContaining(['die-hard', 'gunslinger', 'warrior']),
    )
  })

  it('makes an Adventurer of two partial classes, a Partial Psychic with one discipline and Effort', () => {
    const rows = {
      attributes: 'array',
      background: 'scholar',
      'skills-method': 'quick',
      class: 'adventurer',
      'partial-1': 'partial-warrior',
      'partial-2': 'partial-psychic',
      'psychic-1': 'telepathy',
    }
    const m = make(rows, { ...array, wis: 14 })
    const v = m.character.values
    expect(v['attack-bonus']).toBe(1)
    expect(open(m, 'focus-warrior')).toBe(true)
    expect(open(m, 'psychic-1')).toBe(true)
    expect(open(m, 'psychic-2')).toBe(false)
    expect(v.telepathy).toBe(0)
    // 1 + telepathy 0 + Wisdom's +1.
    expect(v['effort-max']).toBe(2)
    const second = m.steps.find((s) => 'id' in s.step && s.step.id === 'partial-2')!
    expect(second.rolled?.rows?.map((r) => r.id)).not.toContain('partial-warrior')
  })

  it('makes an Expert of a non-combat focus, level 2 of the first one offered', () => {
    const rows = {
      attributes: 'array',
      background: 'technician',
      'skills-method': 'quick',
      class: 'expert',
      focus: 'tinker',
    }
    const m = make(rows, array)
    const offered = m.steps.find((s) => 'id' in s.step && s.step.id === 'focus-expert')!.rolled!
      .rows!
    const ids = offered.map((r) => r.id)
    expect(ids).toContain('tinker-2')
    expect(ids).not.toContain('tinker')
    expect(ids).not.toContain('gunslinger')
    expect(m.character.values['attack-bonus']).toBe(0)
  })
})
