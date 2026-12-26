import { createOracleEngine, formatDiagnostic, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import {
  makeMemberSteps,
  newMember,
  partyOf,
  startTableRoller,
  startTrip,
  stepTrip,
  travelSystems,
  type SessionState,
} from '@open-tabletop/session'
import type { TravelWorld } from '@open-tabletop/travel-engine'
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

  // Skill checks and saving throws (pp. 46-47), played as the trip's actions.
  const world: TravelWorld = {
    km: () => 10,
    place: () => ({ terrain: 'plains' }),
    neighbors: () => [],
    distance: () => 0,
    connections: () => [],
  }
  /** A hero of the array with Notice-0 (Wisdom 10, +0): untrained in the rest. */
  const hero = (id: string, values: Record<string, number> = {}) => {
    const m = newMember(partyOf(system), { id, name: id })
    m.values = { ...m.values, ...array, notice: 0, ...values }
    return m
  }
  /** An action taken by `acting`, answering what it asks; what the journal said and the day's values. */
  function play(
    seed: number,
    id: string,
    answers: Record<string, string>,
    members = [hero('eden')],
  ) {
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'en',
    }
    const { session } = startTrip({ system, location: 'a', members, time: 9 * 60 })
    let out = stepTrip(options, { ...session, acting: members[0].id } as SessionState, {
      type: 'action',
      id,
    })
    const entries = [...out.entries]
    const asked: string[] = []
    for (let i = 0; i < 12 && out.state.travel.waiting?.ask; i++) {
      const q = out.state.travel.waiting.ask
      asked.push(q)
      out = stepTrip(options, out.state, { type: 'resume', choice: answers[q] })
      entries.push(...out.entries)
    }
    // Each table rolled: its entry, total, the number against it and whose roll it was.
    const results = entries
      .filter((e) => e.code === 'ROLLED')
      .map((e) => {
        const roll = (
          e.data?.rolls as {
            entry: string
            results: { total: number }[]
            against?: { target: number }
          }[]
        )[0]
        return {
          entry: roll.entry,
          total: roll.results[0].total,
          target: roll.against?.target,
          who: e.data?.who,
        }
      })
    return { results, asked, today: { ...out.state.dayVars, ...out.state.travel.today } }
  }
  const check = { skill: 'notice', attribute: 'wis-mod', difficulty: '8', circumstances: '0' }

  it('a skill check: 2d6 + skill + attribute modifier, equal or over the difficulty', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const { results, today, asked } = play(i, 'skill-check', check)
      expect(asked).toEqual(['skill', 'attribute', 'difficulty', 'circumstances'])
      const r = results.at(-1)!
      expect(Number(today.dc)).toBe(8)
      expect(r.target).toBe(8)
      expect(today.check).toBe(r.entry)
      expect(r.entry).toBe(r.total! >= 8 ? 'success' : 'failure')
      expect(r.total).toBeGreaterThanOrEqual(2)
      expect(r.total).toBeLessThanOrEqual(12)
      seen.add(r.entry)
    }
    expect([...seen].sort()).toEqual(['failure', 'success'])
  })

  it('untrained is -1, and circumstances add up to +2 or -2', () => {
    for (let i = 0; i < 20; i++) {
      const trained = play(i, 'skill-check', check).results.at(-1)!.total!
      const untrained = play(i, 'skill-check', { ...check, skill: 'pilot' }).results.at(-1)!.total!
      const helped = play(i, 'skill-check', { ...check, circumstances: '2' }).results.at(-1)!.total!
      expect(untrained).toBe(trained - 1)
      expect(helped).toBe(trained + 2)
    }
  })

  it('an opposed check: the other side’s 2d6 + skill bonus to equal or beat, ties to the PC', () => {
    for (let i = 0; i < 20; i++) {
      const { results, today, asked } = play(i, 'skill-check', {
        ...check,
        difficulty: 'opposed',
        opponent: '2',
      })
      expect(asked).toContain('opponent')
      const [them, us] = results
      expect(them.total).toBeGreaterThanOrEqual(4)
      expect(Number(today.dc)).toBe(them.total)
      expect(us.target).toBe(them.total)
      expect(us.entry).toBe(us.total! >= them.total! ? 'success' : 'failure')
    }
  })

  it('a companion helps: their own check against the same difficulty, +1 on a success', () => {
    let aided = 0
    for (let i = 0; i < 30; i++) {
      const members = [hero('eden'), hero('randall', { notice: 2, 'wis-mod': 1 })]
      const answers = { ...check, helper: 'randall' }
      const { results, today, asked } = play(i, 'skill-check', answers, members)
      expect(asked).toContain('helper')
      const [help, own] = results
      expect(help.who).toBe('randall')
      expect(own.who).toBe('eden')
      expect(help.entry).toBe(help.total >= 8 ? 'success' : 'failure')
      if (help.entry === 'success') aided++
      // The helper's success adds 1 to the actor's own check, against the same difficulty.
      expect(today.aid).toBe(help.entry === 'success' ? 1 : 0)
      expect(own.target).toBe(8)
      expect(own.entry).toBe(own.total >= 8 ? 'success' : 'failure')
    }
    expect(aided).toBeGreaterThan(0)
  })

  it('a saving throw: a d20 equal or over the save', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      // Level 1, the better of Str and Con +0: Physical 15; a bonus of +2 makes it 13.
      const { results, today, asked } = play(i, 'saving-throw', { save: 'physical', bonus: '2' })
      expect(asked).toEqual(['save', 'bonus'])
      const r = results.at(-1)!
      expect(r.target).toBe(13)
      expect(r.entry).toBe(r.total >= 13 ? 'success' : 'failure')
      expect(today.save).toBe(r.entry)
      seen.add(r.entry)
    }
    expect([...seen].sort()).toEqual(['failure', 'success'])
  })

  it('a natural 1 always fails, a natural 20 always succeeds', () => {
    /** The save's table alone, for a save of `score`. */
    const save = (seed: number, score: number) =>
      createOracleEngine({ registry, random: seeded(seed) }).resolve(T('saving-throw'), {
        params: { save: 'physical', bonus: 0 },
        acting: { values: { physical: score } },
      }).resolution
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) {
      const easy = save(i, 1)
      const hard = save(i, 21)
      const die = easy.rolls[0].total
      expect(easy.entry).toBe(die === 1 ? 'natural-1' : 'success')
      expect(hard.entry).toBe(die === 20 ? 'natural-20' : 'failure')
      seen.add(easy.entry!).add(hard.entry!)
    }
    expect([...seen].sort()).toEqual(['failure', 'natural-1', 'natural-20', 'success'])
  })
})
