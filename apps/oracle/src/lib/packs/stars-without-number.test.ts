import { createOracleEngine, formatDiagnostic, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import { settleCharacter, valuesNow } from '@open-tabletop/character-engine'
import {
  applyResult,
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

  // Combat (pp. 49-53): heroes with armor and weapons Readied against the book's NPCs.
  /** Eden with these items, in the places they go (Readied first), and NPCs of these templates. */
  function armed(
    gear: Record<string, number>,
    values: Record<string, number> = {},
    foes: Record<string, number> = {},
  ): SessionState {
    const members = [hero('eden', { str: 12, hp: 8, 'hp-max': 8, ...values })]
    const { session } = startTrip({ system, location: 'a', members, time: 9 * 60 })
    const effects = {
      ...Object.fromEntries(
        Object.entries(gear).map(([id, n]) => [`characters.eden.items.${id}`, n]),
      ),
      ...Object.fromEntries(Object.entries(foes).map(([t, n]) => [`present.${t}`, n])),
    }
    return applyResult(
      { ...session, acting: 'eden', foesAtOnce: true } as SessionState,
      { effects },
      {},
      partyOf(system),
    )
  }
  const eden = (s: SessionState) => s.members!.find((m) => m.id === 'eden')!
  const now = (s: SessionState) =>
    valuesNow(system.sheet!.def, settleCharacter(system.sheet!.def, eden(s)).state)
  const opts = (seed: string) => ({
    system,
    world,
    oracle: createOracleEngine({ registry, random: seeded(seed) }),
    locale: 'en',
  })
  /** A fight played to its end, Eden attacking the first NPC here each turn with `weapon`. */
  function fight(start: SessionState, seed: string, weapon?: string) {
    const o = opts(seed)
    let done = stepTrip(o, start, { type: 'action', id: 'fight' })
    const entries = [...done.entries]
    for (let i = 0; i < 200 && done.state.encounter; i++) {
      const s = done.state
      if (s.travel.waiting) done = stepTrip(o, s, { type: 'resume' })
      else {
        const foe = s.present!.find((p) => p.at === s.travel.location)!.character.id
        done = stepTrip(o, s, {
          type: 'action',
          id: 'attack',
          with: { foe, circumstances: '0', fire: 'single', ...(weapon && { weapon }) },
        })
      }
      entries.push(...done.entries)
    }
    return { state: done.state, entries }
  }
  const rolls = (entries: { data?: Record<string, unknown> }[]) =>
    entries.flatMap(
      (e) =>
        (e.data?.rolls as { source: string; entry?: string; value?: unknown }[] | undefined) ?? [],
    )

  it('Armor Class: armor Readied or 10, a shield, Dexterity; primitive armor is 10 against firearms', () => {
    // Dexterity 14: +1.
    expect(now(armed({}))).toMatchObject({ ac: 11, 'ac-tech': 11, powered: 0 })
    expect(now(armed({ leather: 1 }))).toMatchObject({ ac: 14, 'ac-tech': 11 })
    // A shield over AC 15 armor: +1; alone, AC 13.
    expect(now(armed({ cuirass: 1, shield: 1 }))).toMatchObject({ ac: 17, 'ac-tech': 11 })
    expect(now(armed({ shield: 1 }))).toMatchObject({ ac: 14 })
    expect(now(armed({ 'combat-field-uniform': 1 }))).toMatchObject({ ac: 17, 'ac-tech': 17 })
    expect(now(armed({ 'assault-suit': 1 }))).toMatchObject({ ac: 19, powered: 1 })
    // Readied holds half the Strength: what doesn't fit is Stowed, and doesn't count.
    const s = armed(
      { 'combat-field-uniform': 1, 'mag-rifle': 1, 'woven-body-armor': 1 },
      { str: 6 },
    )
    expect(now(s).ac).toBe(17)
  })

  it('an attack: 1d20 + attack bonus + skill + modifier against AC; damage plus the modifier', () => {
    const engine = createOracleEngine({ registry, random: seeded('atk') })
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) {
      const r = engine.resolve(T('attack'), {
        params: { foe: 'k', weapon: 'laser-pistol', circumstances: 0, fire: 'single' },
        acting: {
          // Shoot-1, Dex +1, attack bonus 0: +3, and +1 for an energy weapon.
          values: {
            'attack-bonus': 0,
            shoot: 1,
            stab: -1,
            punch: -1,
            'str-mod': 0,
            'dex-mod': 1,
            warrior: 0,
          },
          conditions: {},
          items: {
            'laser-pistol': {
              name: 'Laser Pistol',
              count: 1,
              dice: 1,
              die: 6,
              plus: 0,
              str: 0,
              dex: 1,
              tl: 4,
              tags: ['gear', 'weapon', 'ranged', 'shoot', 'pierces', 'energy'],
            },
          },
        },
        characters: {
          k: { name: 'Thug', values: { ac: 14, hp: 9, 'hp-max': 9 }, tags: [], conditions: {} },
        },
      }).resolution
      const v = r.value as Record<string, unknown>
      const hit = v.hit as Record<string, unknown>
      const total = Number(/\((-?\d+) against AC 14\)/.exec(String(hit.text))![1])
      expect(hit.lands).toBe(total >= 14 ? 1 : 0)
      if (hit.lands === 1) {
        expect(Number(v.dealt)).toBe(Number(v.harm) + 1)
        expect(Number(v.harm)).toBeLessThanOrEqual(6)
      } else expect(v.grazed).toBeUndefined()
      seen.add(String(hit.lands))
    }
    expect([...seen].sort()).toEqual(['0', '1'])
  })

  it('a melee miss still does its Shock against an AC low enough; primitive armor is 10 against what pierces', () => {
    let n = 0
    const attack = (
      weapon: Record<string, unknown>,
      foe: Record<string, number>,
      key = 'medium-primitive',
    ) =>
      createOracleEngine({ registry, random: seeded(`shock-${n++}`) }).resolve(T('attack'), {
        params: { foe: 'k', weapon: key, circumstances: 0, fire: 'single' },
        acting: {
          values: {
            'attack-bonus': 0,
            stab: 0,
            shoot: 0,
            punch: -1,
            'str-mod': 1,
            'dex-mod': 0,
            warrior: 0,
          },
          conditions: {},
          items: { [key]: { name: 'Blade', count: 1, ...weapon } },
        },
        characters: {
          k: { name: 'Tribal', values: { hp: 20, 'hp-max': 20, ...foe }, tags: [], conditions: {} },
        },
      }).resolution.value as Record<string, unknown>
    const medium = {
      dice: 1,
      die: 6,
      plus: 1,
      shock: 2,
      'shock-ac': 13,
      str: 1,
      dex: 1,
      tl: 0,
      tags: ['gear', 'weapon', 'melee', 'stab'],
    }
    let grazes = 0
    for (let i = 0; i < 100; i++) {
      const low = attack(medium, { ac: 13 })
      if ((low.hit as { lands: number }).lands === 0) {
        // Shock 2 + Strength +1.
        expect(low.grazed).toBe(3)
        grazes++
      }
      const high = attack(medium, { ac: 14 })
      if ((high.hit as { lands: number }).lands === 0) expect(high.grazed).toBeUndefined()
      // A monoblade treats AC 16 primitive armor as 10.
      const adv = attack(
        { ...medium, tl: 4, tags: [...medium.tags, 'pierces'] },
        { ac: 16, primitive: 1 },
        'medium-advanced',
      )
      expect(adv.guard).toBe(10)
      expect(attack(medium, { ac: 16, primitive: 1 }).guard).toBe(16)
    }
    expect(grazes).toBeGreaterThan(0)
  })

  it('fights to the end: initiative 1d8 + Dex, NPCs attacking against AC, going down and breaking', () => {
    let won = 0
    let fell = 0
    let broke = 0
    for (let i = 0; i < 30; i++) {
      const start = armed(
        { 'medium-advanced': 1, 'security-armor': 1 },
        { stab: 1 },
        { 'gang-member': 2 },
      )
      const { state, entries } = fight(start, `gang-${i}`, 'medium-advanced')
      const codes = entries.map((e) => e.code)
      expect(codes).toContain('ENCOUNTER_STARTED')
      expect(codes).toContain('ENCOUNTER_ENDED')
      const sources = rolls(entries).map((r) => r.source)
      expect(sources).toContain(T('attack-roll'))
      if (sources.includes(T('morale')) && rolls(entries).some((r) => r.entry === 'break')) broke++
      const e = eden(state)
      if (e.conditions?.['mortally-wounded'] || e.conditions?.dead) fell++
      else if (!state.present?.some((p) => p.at === state.travel.location)) won++
      // Once over, nobody's left prone and the luck is back.
      expect(e.conditions?.['luck-spent']).toBeUndefined()
    }
    expect(won).toBeGreaterThan(10)
    expect(broke).toBeGreaterThan(0)
    expect(won + fell).toBeGreaterThan(20)
  })

  it('at zero hit points, mortally wounded; stabilized by Heal against 10 + the rounds; dead after six', () => {
    const o = opts('down')
    const two = (values: Record<string, number> = {}) => {
      const members = [
        hero('eden', { hp: 0, 'hp-max': 8 }),
        hero('randall', { heal: 1, 'int-mod': 1, ...values }),
      ]
      const { session } = startTrip({ system, location: 'a', members, time: 9 * 60 })
      return applyResult(
        { ...session, acting: 'randall', foesAtOnce: true } as SessionState,
        {
          effects: {
            'characters.eden.values.hp': '=0',
            'characters.eden.conditions.mortally-wounded': true,
          },
        },
        {},
        partyOf(system),
      )
    }
    const s = two()
    const down = s.members!.find((m) => m.id === 'eden')!
    expect(down.conditions?.['mortally-wounded']).toBeTruthy()
    let stable = 0
    let failed = 0
    for (let i = 0; i < 30; i++) {
      const out = stepTrip(opts(`st-${i}`), s, {
        type: 'action',
        id: 'stabilize',
        with: { whom: 'eden', tools: '8' },
      })
      const r = rolls(out.entries).find((x) => x.source === T('stabilize'))!
      const e = out.state.members!.find((m) => m.id === 'eden')!
      if (r.entry === 'stable') {
        stable++
        expect(e.conditions?.stabilized).toBeTruthy()
        expect(e.conditions?.['mortally-wounded']).toBeFalsy()
      } else failed++
    }
    expect(stable).toBeGreaterThan(0)
    expect(failed).toBeGreaterThan(0)
    // In a fight with nobody to stabilize them, they bleed a round at a time, dead after the sixth.
    let f = stepTrip(
      o,
      applyResult(
        s,
        {
          effects: {
            'present.apex-predator': 1,
            'characters.randall.values.hp-max': '=99',
            'characters.randall.values.hp': '=99',
          },
        },
        {},
        partyOf(system),
      ),
      { type: 'action', id: 'fight' },
    )
    for (let i = 0; i < 80 && f.state.encounter; i++) {
      if (f.state.travel.waiting) f = stepTrip(o, f.state, { type: 'resume' })
      else f = stepTrip(o, f.state, { type: 'action', id: 'total-defense' })
      if (f.state.members!.find((m) => m.id === 'eden')!.conditions?.dead) break
    }
    const e = f.state.members!.find((m) => m.id === 'eden')!
    expect(e.conditions?.dead).toBeTruthy()
    expect(e.values['wound-rounds']).toBe(6)
  })

  it('a stun baton only knocks out, up with one hit point as the fight ends; a night’s rest heals the level', () => {
    let out = 0
    for (let i = 0; i < 30; i++) {
      const start = armed({}, { hp: 1, 'hp-max': 8 }, { 'police-officer': 1 })
      const { state, entries } = fight(start, `cop-${i}`)
      const e = eden(state)
      if (entries.some((x) => String(x.data?.text ?? '').includes('knocked out'))) {
        out++
        expect(e.conditions?.['mortally-wounded']).toBeFalsy()
        expect(e.conditions?.unconscious).toBeFalsy()
        expect(e.values.hp).toBe(1)
      }
    }
    expect(out).toBeGreaterThan(0)
    const rested = stepTrip(opts('night'), armed({}, { hp: 3, 'hp-max': 8, level: 2 }), {
      type: 'action',
      id: 'sleep',
    })
    expect(eden(rested.state).values.hp).toBe(5)
  })

  it('a Warrior turns a miss into a hit, or negates a hit, once a scene; Total Defense +2 AC', () => {
    const engine = createOracleEngine({ registry, random: seeded('luck') })
    let lucky = 0
    for (let i = 0; i < 60; i++) {
      const r = engine.resolve(T('attack-roll'), {
        params: { circumstances: 0 },
        arm: { skill: -2, mod: 0 },
        energy: { n: 0 },
        fire: { n: 0 },
        guard: 30,
        acting: { values: { 'attack-bonus': 1, warrior: 1, 'luck-hit': 1 }, conditions: {} },
      }).resolution
      expect(r.entry).toBe('luck')
      lucky++
      const spent = engine.resolve(T('attack-roll'), {
        params: { circumstances: 0 },
        arm: { skill: -2, mod: 0 },
        energy: { n: 0 },
        fire: { n: 0 },
        guard: 30,
        acting: {
          values: { 'attack-bonus': 1, warrior: 1, 'luck-hit': 1 },
          conditions: { 'luck-spent': true },
        },
      }).resolution
      expect(spent.entry).toBe('miss')
    }
    expect(lucky).toBe(60)
    // Leather and Dexterity +1: AC 14, 16 while in Total Defense.
    const s = armed({ leather: 1 })
    expect(now(s).ac).toBe(14)
    const td = applyResult(
      s,
      { effects: { 'characters.eden.conditions.total-defense': 1 } },
      {},
      partyOf(system),
    )
    expect(now(td)).toMatchObject({ ac: 16, 'ac-tech': 13 })
  })

  it('powered armor stops anything under TL4; a Warrior negates a hit once; the mortally wounded die of any more', () => {
    /** An NPC's attack on Eden, with these values of theirs and of Eden's. */
    const blow = (
      seed: number,
      foe: Record<string, number>,
      pc: Record<string, number>,
      conditions = {},
    ) =>
      createOracleEngine({ registry, random: seeded(seed) }).resolve(T('foe-attack'), {
        encounter: { target: 'eden' },
        acting: {
          name: 'Bot',
          values: { atk: 30, dice: 1, die: 8, plus: 0, tl: 3, pierces: 1, stun: 0, ...foe },
          conditions: {},
        },
        characters: {
          eden: {
            name: 'Eden',
            values: { ac: 12, 'ac-tech': 12, hp: 8, powered: 0, warrior: 0, ...pc },
            tags: [],
            conditions,
          },
        },
      }).resolution.value as { hurt: { effects?: Record<string, unknown> }; dealt?: number }
    for (let i = 0; i < 20; i++) {
      // Atk +30 always hits.
      expect(blow(i, {}, {}).hurt.effects).toMatchObject({
        'characters[who].values.hp': `-${blow(i, {}, {}).dealt}`,
      })
      expect(blow(i, {}, { powered: 1 }).hurt.effects).toBeUndefined()
      expect(blow(i, { tl: 4 }, { powered: 1 }).hurt.effects).toBeDefined()
      expect(blow(i, {}, { warrior: 1, 'luck-negate': 1 }).hurt.effects).toEqual({
        'characters[who].conditions.luck-spent': 'true',
        'characters[who].values.luck-negate': '=0',
      })
      expect(blow(i, {}, {}, { 'mortally-wounded': true }).hurt.effects).toMatchObject({
        'characters[who].conditions.dead': 'true',
      })
    }
  })
})
