import { describe, expect, it } from 'vitest'
import { onceRoller } from '@open-tabletop/variables'
import { sequence } from '@open-tabletop/random'
import {
  addedTo,
  applyCharacter,
  mainValue,
  blockedBy,
  boundsOf,
  characterFacts,
  createCharacter,
  lapseConditions,
  membersBlock,
  parseSheet,
  partySource,
  partyValue,
  readsWorld,
  settleCharacter,
  validatePartyFrom,
  displayOf,
  isTicked,
  shownAgainst,
  toneOf,
  tonesNow,
  valueParts,
  valuesNow,
  type CharacterState,
  rollAgain,
  startRolls,
  arrangeBuild,
  defaultBuild,
  arrayLeft,
  buildProblems,
  buildSpent,
  buildsOf,
} from './index'

// A sheet with made-up values: an Ironsworn-like momentum under a max that falls, a stress
// track, conditions that block, and relations with and without a number.
const raw = {
  kind: 'sheet',
  id: 'wanderer',
  name: 'Wanderer',
  values: {
    wits: { name: 'Wits', default: 2, min: 1, max: 3, group: 'stats' },
    health: { default: 5, min: 0, max: 5 },
    momentum: { default: 2, min: -6, max: '{{self.values.maxMomentum}}' },
    maxMomentum: { default: 10, min: 0, max: 10 },
    stress: { default: 0, min: 0, max: 9, track: true },
  },
  conditions: {
    wounded: { name: 'Wounded', blocks: ['actions.forced-march'] },
    hungry: { blocks: ['actions.rest', 'travel.move'] },
    dazed: { name: 'Dazed', lasts: 'rounds' },
    braced: { name: 'Braced', lasts: 'turns' },
    hidden: { name: 'Hidden', lasts: 'places' },
    steady: { name: 'Steady', lasts: 'minutes' },
  },
  relations: {
    bond: { name: 'Bond', value: { min: 0, max: 10 } },
    home: {},
  },
}

const { sheet, errors } = parseSheet(raw)
const kael = (): CharacterState =>
  createCharacter(sheet!, 'test/wanderer', { id: 'kael', name: 'Kael' })

describe('sheets', () => {
  it('a group may be shown folded', () => {
    const groups = { stats: { name: 'Stats', folded: true } }
    const { sheet } = parseSheet({ ...raw, groups })
    expect(sheet?.groups?.stats).toEqual({ name: 'Stats', folded: true })
    expect(parseSheet({ ...raw, groups: { stats: { folded: 'yes' } } }).sheet).toBeUndefined()
  })

  it('are read with their values, conditions and relations', () => {
    expect(errors).toEqual([])
    expect(Object.keys(sheet!.values)).toEqual([
      'wits',
      'health',
      'momentum',
      'maxMomentum',
      'stress',
    ])
  })

  it('explain what is wrong', () => {
    expect(
      parseSheet({ kind: 'sheet', id: 'x', values: { a: { max: '{{self.values.nope}}' } } }).errors,
    ).toEqual(['values.a.max: no value "nope" on this sheet'])
    expect(parseSheet({ kind: 'sheet', id: 'x', values: { a: { max: 'ten' } } }).errors).toEqual([
      "values.a.max: a number or '{{self.values.<id>}}'",
    ])
    // Another value of the sheet by its short name says which full one it meant.
    expect(
      parseSheet({ kind: 'sheet', id: 'x', values: { a: { max: '{{b}}' }, b: {} } }).errors,
    ).toEqual([
      "values.a.max: another value of this sheet is '{{self.values.<id>}}' (did you mean '{{self.values.b}}'?)",
    ])
    expect(parseSheet({ kind: 'sheet', id: 'x', values: { a: { track: true } } }).errors).toEqual([
      'values.a: display: boxes needs a max',
    ])
    expect(parseSheet({ kind: 'sheet', id: 'x', values: { a: { colour: 1 } } }).errors[0]).toMatch(
      /^values\.a/,
    )
  })
})

describe('how values are shown', () => {
  const looks = (values: Record<string, unknown>, relations: Record<string, unknown> = {}) =>
    parseSheet({ kind: 'sheet', id: 'x', values, relations }).errors

  it('reads every display, a track as boxes, and a number by default', () => {
    expect(
      looks({
        hp: {
          min: 0,
          max: '{{self.values.top}}',
          display: 'bar',
          tones: { 0: 'danger', 3: 'good' },
        },
        top: { default: 5, display: 'number' },
        load: { max: 6, display: 'of' },
        heart: { min: 1, max: 5, display: 'pips' },
        ritual: { max: 8, display: 'dial' },
        harm: { display: 'levels', levels: ['unhurt', { id: 'hurt', name: 'Hurt' }] },
        ducked: { min: 0, max: 1, display: 'check' },
        searched: { display: 'check' },
      }),
    ).toEqual([])
    expect(displayOf(sheet!.values.stress)).toBe('boxes')
    expect(displayOf(sheet!.values.wits)).toBe('number')
  })

  it('ticks a yes or no over its min', () => {
    expect(isTicked(0)).toBe(false)
    expect(isTicked(1)).toBe(true)
    expect(isTicked(-1, -1)).toBe(false)
    expect(isTicked(0, -1)).toBe(true)
  })

  it('says what a display needs', () => {
    expect(looks({ a: { display: 'bar' } })).toEqual([
      'values.a: display: bar needs a max (or an of)',
    ])
    expect(looks({ a: { display: 'levels' } })).toEqual([
      'values.a: display: levels needs its levels',
    ])
    expect(looks({ a: { levels: ['x'] } })).toEqual(['values.a.levels: only with display: levels'])
    expect(looks({ a: { display: 'levels', levels: ['d6', 'd6'] } })).toEqual([
      'values.a.levels: "d6" twice',
    ])
    expect(looks({ a: { max: 3, track: true, display: 'bar' } })).toEqual([
      'values.a: track: true is display: boxes, not bar',
    ])
    expect(looks({ a: { max: 3, display: 'bar', tones: { low: 'danger' } } })[0]).toMatch(
      /^values\.a\.tones/,
    )
    expect(looks({ a: { max: 3, display: 'bar', tones: { 0: 'red' } } })[0]).toMatch(
      /^values\.a\.tones/,
    )
    expect(looks({}, { bond: { value: { min: 0, display: 'pips' } } })).toEqual([
      'relations.bond.value: display: pips needs a max',
    ])
  })

  it('takes the tone of the highest threshold reached', () => {
    const tones = { 0: 'danger', 2: 'warning', 4: 'good' } as const
    expect([-1, 0, 1, 2, 3, 4, 9].map((v) => toneOf(tones, v))).toEqual([
      undefined,
      'danger',
      'danger',
      'warning',
      'warning',
      'good',
      'good',
    ])
    expect(toneOf(undefined, 3)).toBeUndefined()
  })

  it('takes a share of the max as it is now', () => {
    const tones = { 0: 'danger', '50%': 'warning', '75%': 'good' } as const
    // A max of 3: red at 0 and 1, amber at 2, green at 3.
    expect([0, 1, 2, 3].map((v) => toneOf(tones, v, 3))).toEqual([
      'danger',
      'danger',
      'warning',
      'good',
    ])
    // The same tones under a max of 6.
    expect([2, 3, 4, 5, 6].map((v) => toneOf(tones, v, 6))).toEqual([
      'danger',
      'warning',
      'warning',
      'good',
      'good',
    ])
    // Without a max, shares count for nothing.
    expect(toneOf(tones, 5)).toBe('danger')
    expect(
      parseSheet({ kind: 'sheet', id: 'x', values: { a: { tones: { '50%': 'good' } } } }).errors,
    ).toEqual(['values.a.tones: a share (50%) needs a max or an of'])
  })

  it('is shown against another value, never bounded by it', () => {
    const { sheet, errors } = parseSheet({
      kind: 'sheet',
      id: 'x',
      values: {
        capacity: { default: 8 },
        load: {
          default: 0,
          of: '{{self.values.capacity}}',
          display: 'of',
          tones: { 0: 'good', '100%': 'warning', '101%': 'danger' },
        },
        weight: { default: 0, tones: { 0: 'good', '{{self.values.capacity + 1}}': 'danger' } },
      },
    })
    expect(errors).toEqual([])
    const kael = createCharacter(sheet!, 'test/x', { id: 'kael', values: { load: 28, weight: 9 } })
    // 28 stays 28: `of` is no bound.
    expect(kael.values.load).toBe(28)
    expect(shownAgainst(sheet!, kael, 'load')).toBe(8)
    const tone = (v: number) => toneOf(sheet!.values.load.tones, v, 8)
    expect([0, 7, 8, 9, 28].map(tone)).toEqual(['good', 'good', 'warning', 'danger', 'danger'])
    // A threshold of the sheet's values, read now.
    const now = tonesNow(sheet!.values.weight.tones, kael.values)
    expect(now).toEqual({ 0: 'good', 9: 'danger' })
    expect([8, 9].map((v) => toneOf(now, v))).toEqual(['good', 'danger'])
  })

  it('says what an of and a threshold of values need', () => {
    const errors = (values: Record<string, unknown>) =>
      parseSheet({ kind: 'sheet', id: 'x', values }).errors
    expect(errors({ a: { of: 4, display: 'boxes' } })).toEqual([
      'values.a: display: boxes needs a max (of is shown only by of and bar)',
    ])
    expect(errors({ a: { of: '{{self.values.b}}', display: 'bar' } })).toEqual([
      'values.a.of: no value "b" on this sheet',
    ])
    expect(errors({ a: { tones: { '{{self.values.b}}': 'danger' } } })).toEqual([
      'values.a.tones: no value "b" on this sheet',
    ])
    expect(
      parseSheet({
        kind: 'sheet',
        id: 'x',
        relations: { bond: { value: { max: 3, tones: { '{{self.values.a}}': 'good' } } } },
      }).errors,
    ).toEqual(['relations.bond.value.tones: a whole number or a share (50%) here'])
  })
})

describe('characters', () => {
  it('start with the sheet’s defaults, and what they’re given', () => {
    const c = createCharacter(sheet!, 'test/wanderer', { id: 'b', values: { wits: 3, luck: 1 } })
    expect(c.values).toEqual({
      wits: 3,
      health: 5,
      momentum: 2,
      maxMomentum: 10,
      stress: 0,
      luck: 1,
    })
    expect(c).toMatchObject({ sheet: 'test/wanderer', conditions: {}, tags: [], relations: [] })
  })

  it('change within their bounds, saying when one was reached', () => {
    const { state, events } = applyCharacter(sheet!, kael(), {
      type: 'change',
      effects: { 'values.health': -7, 'values.stress': 2, 'values.wits': '=3' },
    })
    expect(state.values).toMatchObject({ health: 0, stress: 2, wits: 3 })
    expect(events).toContainEqual({
      type: 'LIMIT_REACHED',
      character: 'kael',
      value: 'health',
      limit: 'min',
    })
    expect(events).toContainEqual({
      type: 'VALUE_CHANGED',
      character: 'kael',
      value: 'stress',
      from: 0,
      to: 2,
    })
  })

  it('take variables and rolls in their changes; a value without bounds goes anywhere', () => {
    const roller = onceRoller(sequence([0.99]))
    const { state } = applyCharacter(
      sheet!,
      kael(),
      { type: 'change', effects: { 'values.momentum': '+{{wits}}', 'values.luck': '-{{1d6}}' } },
      { roller },
    )
    expect(state.values.momentum).toBe(4)
    expect(state.values.luck).toBe(-6)
  })

  it('keep a value under a bound that is another value (momentum under its max)', () => {
    let c = applyCharacter(sheet!, kael(), {
      type: 'change',
      effects: { 'values.momentum': '=9' },
    }).state
    const { state, events } = applyCharacter(sheet!, c, {
      type: 'change',
      effects: { 'values.maxMomentum': -3 },
    })
    expect(boundsOf(sheet!, state, 'momentum')).toEqual({ min: -6, max: 7 })
    expect(state.values.momentum).toBe(7)
    expect(events.map((e) => e.type)).toEqual(['VALUE_CHANGED', 'VALUE_CHANGED'])
    c = applyCharacter(sheet!, state, { type: 'change', effects: { 'values.momentum': 5 } }).state
    expect(c.values.momentum).toBe(7)
  })

  it('get and lose conditions, which block what they say', () => {
    const { state, events } = applyCharacter(sheet!, kael(), {
      type: 'change',
      effects: { 'conditions.wounded': true },
      time: 600,
    })
    expect(state.conditions).toEqual({ wounded: { since: 600 } })
    expect(events).toEqual([{ type: 'CONDITION_SET', character: 'kael', condition: 'wounded' }])
    expect(blockedBy(sheet!, state, 'actions.forced-march')).toBe('wounded')
    expect(blockedBy(sheet!, state, 'travel.move')).toBeUndefined()
    const healed = applyCharacter(sheet!, state, {
      type: 'change',
      effects: { 'conditions.wounded': false },
    })
    expect(healed.state.conditions).toEqual({})
    expect(healed.events[0].type).toBe('CONDITION_CLEARED')
    // A condition the sheet doesn't name is still kept, and said.
    const odd = applyCharacter(sheet!, kael(), {
      type: 'change',
      effects: { 'conditions.cursed': true },
    })
    expect(odd.events.map((e) => e.type)).toEqual(['UNKNOWN_CONDITION', 'CONDITION_SET'])
  })

  it("get a condition for a while: rounds, turns or places, counted down, adding up, a fight's gone at its end", () => {
    const change = (c: CharacterState, effects: Record<string, number | string | boolean>) =>
      applyCharacter(
        sheet!,
        c,
        { type: 'change', effects },
        { roller: onceRoller(sequence([0.5])) },
      )
    let c = change(kael(), { 'conditions.dazed': 2, 'conditions.braced': 1 }).state
    expect(c.conditions).toEqual({ dazed: { left: 2 }, braced: { left: 1 } })
    expect(characterFacts(c).left).toEqual({ dazed: 2, braced: 1 })
    // Given again, it adds up; '=N' sets what's left; a roll too.
    expect(change(c, { 'conditions.dazed': 2 }).state.conditions.dazed.left).toBe(4)
    expect(change(c, { 'conditions.dazed': '=1' }).state.conditions.dazed.left).toBe(1)
    expect(change(c, { 'conditions.dazed': '{{1d4}}' }).state.conditions.dazed.left).toBe(5)
    // A new round counts the rounds down, a turn of its own the turns.
    let lapsed = lapseConditions(sheet!, c, 'rounds')
    expect(lapsed.state.conditions).toEqual({ dazed: { left: 1 }, braced: { left: 1 } })
    lapsed = lapseConditions(sheet!, lapsed.state, 'turns')
    expect(lapsed.state.conditions).toEqual({ dazed: { left: 1 } })
    expect(lapsed.events).toEqual([
      { type: 'CONDITION_CLEARED', character: 'kael', condition: 'braced' },
    ])
    // Given with no end, it stays; the fight over, the rest go.
    c = change(lapsed.state, { 'conditions.braced': true }).state
    c = change(c, { 'conditions.hidden': 3 }).state
    const over = lapseConditions(sheet!, c, 'end')
    // One counted by places outlasts the fight; a place entered counts it alone.
    expect(over.state.conditions).toEqual({ braced: {}, hidden: { left: 3 } })
    expect(lapseConditions(sheet!, over.state, 'places').state.conditions).toEqual({
      braced: {},
      hidden: { left: 2 },
    })
    // One counted in the trip's minutes outlasts the fight too, and passes by as many at once.
    c = change(over.state, { 'conditions.steady': 60 }).state
    expect(lapseConditions(sheet!, c, 'end').state.conditions.steady).toEqual({ left: 60 })
    const later = lapseConditions(sheet!, c, 'minutes', 45).state
    expect(later.conditions.steady).toEqual({ left: 15 })
    expect(lapseConditions(sheet!, later, 'minutes', 20).state.conditions.steady).toBeUndefined()
    // One that holds by itself isn't given for a while.
    expect(
      parseSheet({ ...raw, conditions: { odd: { when: { wits: 1 }, lasts: 'rounds' } } }).errors,
    ).toContain("conditions.odd.lasts: one that holds by itself (when) isn't given for a while")
  })

  it('hold tags and relations (bonds with a number within its bounds)', () => {
    let c = kael()
    const step = (action: Parameters<typeof applyCharacter>[2]) =>
      (c = applyCharacter(sheet!, c, action).state)
    step({ type: 'tag', tag: 'oathbound' })
    step({ type: 'relate', to: 'poi:ashford', kind: 'home' })
    step({ type: 'relate', to: 'character:brenna', kind: 'bond', value: 1 })
    step({ type: 'relate', to: 'character:brenna', kind: 'bond', value: 12 })
    expect(c.relations).toEqual([
      { to: 'poi:ashford', kind: 'home' },
      { to: 'character:brenna', kind: 'bond', value: 10 },
    ])
    expect(characterFacts(c)).toMatchObject({
      wits: 2,
      values: { wits: 2 },
      conditions: [],
      tags: ['oathbound'],
      relations: { home: ['poi:ashford'], bond: ['character:brenna'] },
      bonds: { bond: { 'character:brenna': 10 } },
    })
    const { state, events } = applyCharacter(sheet!, c, { type: 'unrelate', to: 'poi:ashford' })
    expect(state.relations).toHaveLength(1)
    expect(events).toEqual([
      { type: 'RELATION_REMOVED', character: 'kael', to: 'poi:ashford', kind: 'home' },
    ])
  })

  it('never change the state they were given', () => {
    const before = kael()
    const copy = structuredClone(before)
    applyCharacter(sheet!, before, { type: 'change', effects: { 'values.health': -1 } })
    applyCharacter(sheet!, before, { type: 'tag', tag: 'x' })
    expect(before).toEqual(copy)
  })
})

describe('translated sheets', () => {
  it('reads texts in several languages, as translations fold them in', () => {
    const { sheet: translated, errors } = parseSheet({
      ...raw,
      name: { en: 'Wanderer', es: 'Errante' },
      values: { wits: { name: { en: 'Wits', es: 'Ingenio' } } },
    })
    expect(errors).toEqual([])
    expect(translated?.values.wits.name).toEqual({ en: 'Wits', es: 'Ingenio' })
  })
})

describe('a party of characters', () => {
  const band = () => [
    createCharacter(sheet!, 'test/wanderer', { id: 'kael', values: { wits: 3, health: 4 } }),
    createCharacter(sheet!, 'test/wanderer', { id: 'mara', values: { wits: 1, health: 1 } }),
    createCharacter(sheet!, 'test/wanderer', { id: 'pip', values: { wits: 2, health: 0 } }),
  ]

  it('makes party values of the members: best, worst, sum, how many', () => {
    const members = band()
    members[1].conditions = { wounded: {} }
    expect(partyValue(members, { max: 'wits' })).toBe(3)
    expect(partyValue(members, { min: 'wits' })).toBe(1)
    expect(partyValue(members, { sum: 'health' })).toBe(5)
    expect(partyValue(members, { count: true })).toBe(3)
    // Only those the conditions let in: the unwounded, the ones still standing.
    expect(partyValue(members, { count: true, unless: { conditions: 'wounded' } })).toBe(2)
    expect(partyValue(members, { max: 'wits', when: { health: { gt: 0 } }, none: -1 })).toBe(3)
    expect(partyValue([], { max: 'wits' })).toBe(0)
    expect(partyValue([], { max: 'wits', none: -1 })).toBe(-1)
  })

  it('says whose a party value is', () => {
    const members = band()
    members[1].conditions = { wounded: {} }
    expect(partySource(members, { max: 'wits' })).toEqual({ value: 3, members: ['kael'] })
    expect(partySource(members, { min: 'wits', unless: { conditions: 'wounded' } })).toEqual({
      value: 2,
      members: ['pip'],
    })
    expect(partySource(members, { sum: 'health' })).toEqual({
      value: 5,
      members: ['kael', 'mara', 'pip'],
    })
    expect(partySource(members, { count: true, unless: { conditions: 'wounded' } })).toEqual({
      value: 2,
      members: ['kael', 'pip'],
    })
    // Picked: the chosen one's, said so; nobody chosen, the best.
    expect(partySource(members, { pick: 'wits' }, 'mara')).toEqual({
      value: 1,
      members: ['mara'],
      chosen: true,
    })
    expect(partySource(members, { pick: 'wits' })).toEqual({ value: 3, members: ['kael'] })
    // Nobody counts: the system's `none`, nobody's.
    expect(partySource([], { max: 'wits', none: -1 })).toEqual({ value: -1, members: [] })
  })

  it('validates how a party value is made', () => {
    expect(validatePartyFrom({ max: 'wits' })).toEqual([])
    expect(validatePartyFrom({ count: true, when: { health: { gt: 0 } } })).toEqual([])
    expect(validatePartyFrom({ max: 'wits', sum: 'health' })).toHaveLength(1)
    expect(validatePartyFrom({ count: 2 })).toEqual(['from.count: true'])
    expect(validatePartyFrom({ average: 'wits' }).length).toBeGreaterThan(0)
  })

  it("says what members' conditions block, and who has them", () => {
    const members = band()
    members[1].conditions = { hungry: {} }
    members[2].conditions = { wounded: {}, hungry: {} }
    expect(membersBlock(() => sheet, members)).toEqual({
      'actions.rest': { value: 'hungry', who: 'mara' },
      'travel.move': { value: 'hungry', who: 'mara' },
      'actions.forced-march': { value: 'wounded', who: 'pip' },
    })
  })
})

describe('what holds by itself', () => {
  // A made-up sheet: a capacity made of might, a load set by hand, wounds made of health,
  // a state while over the capacity, one when dread is full, and one that reads the world.
  const { sheet } = parseSheet({
    kind: 'sheet',
    id: 'porter',
    values: {
      might: { default: 2, min: 0, max: 5 },
      capacity: { from: '{{self.values.might * 2 + 4}}' },
      load: { default: 0, min: 0 },
      maxHealth: { default: 4 },
      health: { default: 4, min: 0, max: '{{self.values.maxHealth}}' },
      wounds: { from: '{{self.values.maxHealth - self.values.health}}', min: 0 },
      half: { from: '{{floor(self.values.capacity / 3)}}' },
      dread: { default: 0, min: 0, max: 3 },
    },
    conditions: {
      encumbered: {
        when: { 'self.values.load': { gt: '{{self.values.capacity}}' } },
        blocks: ['actions.forced-march'],
      },
      terrified: { when: { 'self.values.dread': { gte: 3 } } },
      // Holds while another state that holds by itself does.
      shaking: { when: { 'self.conditions': 'terrified' } },
      cold: { when: { 'time.season': 'winter', 'self.values.health': { lt: 3 } } },
      wounded: {},
    },
  })
  const porter = () => createCharacter(sheet!, 'p/porter', { id: 'bran' })

  it('makes values of others, in order, from the start', () => {
    const p = porter()
    expect(p.values).toMatchObject({ capacity: 8, wounds: 0, half: 2 })
    const stronger = applyCharacter(sheet!, p, {
      type: 'change',
      effects: { 'values.might': 1, 'values.health': -3 },
    })
    expect(stronger.state.values).toMatchObject({ capacity: 10, half: 3, wounds: 3 })
    expect(stronger.events).toContainEqual({
      type: 'VALUE_CHANGED',
      character: 'bran',
      value: 'capacity',
      from: 8,
      to: 10,
    })
  })

  it('keeps a value made of others within its bounds', () => {
    const healed = applyCharacter(sheet!, porter(), {
      type: 'change',
      effects: { 'values.maxHealth': -3 },
    })
    // Health follows its max down to 1; wounds are 1 - 1 = 0, never below its min.
    expect(healed.state.values).toMatchObject({ health: 1, wounds: 0 })
  })

  it('sets and clears a condition while its when holds, with when it began', () => {
    const loaded = applyCharacter(sheet!, porter(), {
      type: 'change',
      effects: { 'values.load': 9 },
      time: 600,
    })
    expect(loaded.state.conditions.encumbered).toEqual({ since: 600 })
    expect(blockedBy(sheet!, loaded.state, 'actions.forced-march')).toBe('encumbered')
    const lighter = applyCharacter(sheet!, loaded.state, {
      type: 'change',
      effects: { 'values.might': 1 },
    })
    expect(lighter.state.conditions.encumbered).toBeUndefined()
    expect(lighter.events).toContainEqual({
      type: 'CONDITION_CLEARED',
      character: 'bran',
      condition: 'encumbered',
    })
  })

  it('settles conditions that read other conditions holding by themselves', () => {
    const scared = applyCharacter(sheet!, porter(), {
      type: 'change',
      effects: { 'values.dread': 3 },
    })
    expect(Object.keys(scared.state.conditions).sort()).toEqual(['shaking', 'terrified'])
  })

  it('refuses effects on what holds by itself, and says so', () => {
    const tried = applyCharacter(sheet!, porter(), {
      type: 'change',
      effects: { 'values.capacity': 5, 'conditions.terrified': true, 'conditions.wounded': true },
    })
    expect(tried.state.values.capacity).toBe(8)
    expect(tried.state.conditions).toEqual({ wounded: {} })
    expect(tried.events.filter((e) => e.type === 'NOT_WRITABLE')).toEqual([
      { type: 'NOT_WRITABLE', character: 'bran', path: 'values.capacity' },
      { type: 'NOT_WRITABLE', character: 'bran', path: 'conditions.terrified' },
    ])
  })

  it('settles what reads the world only with a world; without one it stays as last seen', () => {
    expect(readsWorld(sheet!, 'cold')).toBe(true)
    expect(readsWorld(sheet!, 'encumbered')).toBe(false)
    const hurt = applyCharacter(sheet!, porter(), {
      type: 'change',
      effects: { 'values.health': -2 },
    })
    expect(hurt.state.conditions.cold).toBeUndefined()
    const winter = settleCharacter(sheet!, hurt.state, { world: { time: { season: 'winter' } } })
    expect(winter.state.conditions.cold).toEqual({})
    // No world (a roster): kept as it was, even if health came back.
    const healed = applyCharacter(sheet!, winter.state, {
      type: 'change',
      effects: { 'values.health': 2 },
    })
    expect(healed.state.conditions.cold).toEqual({})
    const spring = settleCharacter(sheet!, healed.state, { world: { time: { season: 'spring' } } })
    expect(spring.state.conditions.cold).toBeUndefined()
  })

  it('refuses from and bounds that are not the sheet own values, dice and cycles', () => {
    const errors = (values: Record<string, unknown>) =>
      parseSheet({ kind: 'sheet', id: 'x', values }).errors
    expect(errors({ a: { from: 'a * 2' } })).toEqual([
      "values.a.from: the sheet's values in '{{…}}' ('{{self.values.might * 2}}')",
    ])
    expect(errors({ a: { from: '{{1d6 + 1}}' } })).toEqual([
      "values.a.from: no dice (it would change each time it's read)",
    ])
    expect(errors({ a: { from: '{{self.values.b * 2}}' } })).toEqual([
      'values.a.from: no value "b" on this sheet',
    ])
    expect(
      errors({ a: { from: '{{self.values.b}}' }, b: { from: '{{self.values.a + 1}}' } }),
    ).toEqual(['values.a.from: made of itself (a → b → a)'])
    expect(errors({ a: { from: '{{self.values.b}}', default: 2 }, b: {} })).toEqual([
      'values.a.default: not with from (it is made of other values)',
    ])
    expect(errors({ a: { max: '{{self.values.b * 2}}' }, b: { default: 3 } })).toEqual([])
    expect(
      parseSheet({ kind: 'sheet', id: 'x', conditions: { c: { when: { a: { gt: [] } } } } }).errors
        .length,
    ).toBeGreaterThan(0)
  })

  it('reads a bound made with arithmetic', () => {
    const { sheet: s } = parseSheet({
      kind: 'sheet',
      id: 'x',
      values: { b: { default: 3 }, a: { default: 9, max: '{{self.values.b * 2}}' } },
    })
    const c = createCharacter(s!, 'x/x', { id: 'c' })
    expect(boundsOf(s!, c, 'a')).toEqual({ max: 6 })
    expect(c.values.a).toBe(6)
  })
})

describe('a value bounded by one made of others', () => {
  it('keeps what it gained when the same change raises its bound', () => {
    const { sheet } = parseSheet({
      kind: 'sheet',
      id: 'hopeful',
      values: {
        heart: { default: 2 },
        'hope-max': { from: '{{self.values.heart + 2}}' },
        hope: { default: 0, min: 0, max: '{{self.values.hope-max}}' },
      },
    })
    const made = createCharacter(sheet!, 'test/hopeful', { id: 'ana' })
    // Heart 2 → 5 and Hope 7 together: Hope's bound is 7 once Heart is read, not the old 4.
    const both = settleCharacter(sheet!, { ...made, values: { ...made.values, heart: 5, hope: 7 } })
    expect(both.state.values['hope-max']).toBe(7)
    expect(both.state.values.hope).toBe(7)
    // Past the new bound, still kept within it.
    const over = settleCharacter(sheet!, { ...made, values: { ...made.values, heart: 5, hope: 9 } })
    expect(over.state.values.hope).toBe(7)
  })
})

describe('values that start rolled', () => {
  const { sheet: rolled, errors } = parseSheet({
    kind: 'sheet',
    id: 'rolled',
    values: {
      might: { default: '{{3d6}}' },
      wits: { default: '{{3d6}}' },
      health: { default: '{{1d6+10}}', min: 0 },
      luck: { default: 2 },
    },
  })

  it('roll their dice for each new character, the same for the same one', () => {
    expect(errors).toEqual([])
    const a = createCharacter(rolled!, 'test/rolled', { id: 'a' })
    expect(a.values.health).toBeGreaterThanOrEqual(11)
    expect(a.values.health).toBeLessThanOrEqual(16)
    expect(a.values.luck).toBe(2)
    expect(createCharacter(rolled!, 'test/rolled', { id: 'a' }).values).toEqual(a.values)
    // Each value rolls its own dice, and each character its own.
    const many = Array.from({ length: 20 }, (_, i) =>
      createCharacter(rolled!, 'test/rolled', { id: `c${i}` }),
    )
    expect(new Set(many.map((c) => c.values.might)).size).toBeGreaterThan(3)
    expect(many.some((c) => c.values.might !== c.values.wits)).toBe(true)
    // What it's given wins over the dice.
    expect(
      createCharacter(rolled!, 'test/rolled', { id: 'a', values: { might: 18 } }).values.might,
    ).toBe(18)
  })

  it('may read the values before them: health starting at a maximum rolled, or given', () => {
    const { sheet, errors: problems } = parseSheet({
      kind: 'sheet',
      id: 'foe',
      values: {
        toughness: { default: '{{2d6}}' },
        health: { default: '{{self.values.toughness}}', min: 0, max: '{{self.values.toughness}}' },
      },
    })
    expect(problems).toEqual([])
    const made = Array.from({ length: 10 }, (_, i) =>
      createCharacter(sheet!, 'test/foe', { id: `f${i}` }),
    )
    for (const c of made) expect(c.values.health).toBe(c.values.toughness)
    expect(new Set(made.map((c) => c.values.health)).size).toBeGreaterThan(2)
    // Given (a template's), it's read too.
    expect(
      createCharacter(sheet!, 'test/foe', { id: 'x', values: { toughness: 7 } }).values,
    ).toMatchObject({
      toughness: 7,
      health: 7,
    })
  })

  it('are kept as rolled, shown while still that, and rolled again', () => {
    const { sheet } = parseSheet({
      kind: 'sheet',
      id: 'foe',
      values: {
        toughness: { default: '{{2d6}}' },
        health: { default: '{{self.values.toughness}}', min: 0, max: '{{self.values.toughness}}' },
        luck: { default: 2 },
      },
    })
    const made = createCharacter(sheet!, 'test/foe', { id: 'kael' })
    // Only what rolled dice: health reads it, luck is a number.
    expect(made.rolled).toEqual({ toughness: made.values.toughness })
    expect(startRolls(sheet!, made)).toEqual([
      { id: 'toughness', dice: '2d6', value: made.values.toughness },
    ])
    // Rolled again: new dice, and health starting again from them; the rest as it was.
    const seeds = ['a', 'b', 'c', 'd', 'e'].map((seed) =>
      rollAgain(sheet!, { ...made, values: { ...made.values, luck: 5 } }, seed),
    )
    for (const again of seeds) {
      expect(again.values.health).toBe(again.values.toughness)
      expect(again.values.luck).toBe(5)
      expect(again.rolled).toEqual({ toughness: again.values.toughness })
    }
    expect(new Set(seeds.map((c) => c.values.toughness)).size).toBeGreaterThan(1)
    // Once something changed what it rolled (a trip, an edit), it's no longer offered.
    expect(startRolls(sheet!, { ...made, values: { ...made.values, toughness: 99 } })).toEqual([])
    // Given (a template's), nothing was rolled.
    expect(createCharacter(sheet!, 'test/foe', { id: 'x', values: { toughness: 7 } }).rolled).toBe(
      undefined,
    )
  })

  it('are dice in {{…}} or numbers, never other words', () => {
    expect(
      parseSheet({ kind: 'sheet', id: 'x', values: { a: { default: 'ten' } } }).errors.length,
    ).toBeGreaterThan(0)
  })
})

describe('a sheet’s main value', () => {
  it('its `main`, else the first value drawn against a max; one it doesn’t have is a problem', () => {
    const read = (raw: Record<string, unknown>) => parseSheet({ kind: 'sheet', id: 's', ...raw })
    const plain = read({
      values: {
        might: {},
        health: { max: 6, display: 'bar' },
        stress: { max: 3, display: 'boxes' },
      },
    })
    expect(mainValue(plain.sheet!)).toBe('health')
    expect(
      mainValue(
        read({ main: 'might', values: { might: {}, health: { max: 6, display: 'bar' } } }).sheet!,
      ),
    ).toBe('might')
    expect(mainValue(read({ values: { might: {} } }).sheet!)).toBeUndefined()
    expect(read({ main: 'luck', values: { might: {} } }).errors).toEqual([
      'main: the sheet has no value "luck"',
    ])
  })
})

describe('a condition somebody is immune to (unless)', () => {
  const { sheet, errors } = parseSheet({
    kind: 'sheet',
    id: 'immune',
    values: { fear: { default: 0 } },
    conditions: {
      poisoned: { unless: { any: [{ 'self.tags': 'stone' }, { 'self.conditions': 'warded' }] } },
      warded: {},
      afraid: { when: { 'self.values.fear': { gte: 1 } }, unless: { 'self.tags': 'stone' } },
      frozen: { unless: { 'place.hot': true } },
    },
  })
  const make = (tags: string[] = []) => createCharacter(sheet!, 'test/immune', { id: 'ana', tags })
  const change = (s: CharacterState, effects: Record<string, boolean | number>) =>
    applyCharacter(sheet!, s, { type: 'change', effects })

  it('is not given, nor holds by itself', () => {
    expect(errors).toEqual([])
    const stone = change(make(['stone']), { 'conditions.poisoned': true, 'values.fear': 2 })
    expect(stone.state.conditions).toEqual({})
    expect(stone.events.some((e) => e.type === 'CONDITION_SET')).toBe(false)
    expect(change(make(), { 'conditions.poisoned': true }).state.conditions).toHaveProperty(
      'poisoned',
    )
  })

  it('goes as the immunity comes', () => {
    let s = change(make(), { 'conditions.poisoned': true }).state
    const done = change(s, { 'conditions.warded': true })
    s = done.state
    expect(Object.keys(s.conditions)).toEqual(['warded'])
    expect(done.events).toContainEqual({
      type: 'CONDITION_CLEARED',
      character: 'ana',
      condition: 'poisoned',
    })
  })

  it('one that reads the world waits for it', () => {
    const s = change(make(), { 'conditions.frozen': true }).state
    expect(s.conditions).toHaveProperty('frozen')
    const there = settleCharacter(sheet!, s, { world: { place: { hot: true } } }).state
    expect(there.conditions).toEqual({})
  })

  it('says what is wrong in it', () => {
    expect(
      parseSheet({ kind: 'sheet', id: 'x', conditions: { a: { unless: { b: { huh: 1 } } } } })
        .errors.length,
    ).toBeGreaterThan(0)
  })
})

describe('a condition that adds to values while it holds (adds)', () => {
  const { sheet, errors } = parseSheet({
    kind: 'sheet',
    id: 'adds',
    values: {
      dodge: { default: 40, min: 0, max: 80 },
      armor: { default: 1, min: 0 },
    },
    conditions: {
      stoneskin: { adds: { armor: 1, dodge: -10 }, lasts: 'places' },
      quick: { adds: { dodge: 50 } },
    },
  })

  it('reads the values with it, within their bounds, and leaves them as they were', () => {
    expect(errors).toEqual([])
    let s = createCharacter(sheet!, 'test/adds', { id: 'ana' })
    s = applyCharacter(sheet!, s, { type: 'change', effects: { 'conditions.stoneskin': 3 } }).state
    const facts = characterFacts(s, sheet) as { values: Record<string, number>; dodge: number }
    expect(facts.values).toMatchObject({ dodge: 30, armor: 2 })
    expect(facts.dodge).toBe(30)
    expect(s.values).toMatchObject({ dodge: 40, armor: 1 })
    expect(addedTo(sheet, s, 'dodge')).toBe(-10)
    // Within the value's bounds: 40 - 10 + 50 is 80, its max.
    s = applyCharacter(sheet!, s, { type: 'change', effects: { 'conditions.quick': true } }).state
    expect(valuesNow(sheet, s).dodge).toBe(80)
    // Gone, the value is itself again.
    s = applyCharacter(sheet!, s, {
      type: 'change',
      effects: { 'conditions.stoneskin': false, 'conditions.quick': false },
    }).state
    expect(valuesNow(sheet, s)).toMatchObject({ dodge: 40, armor: 1 })
  })

  it('says why a value reads so: its base, each condition adding, and the bound that held it', () => {
    let s = createCharacter(sheet!, 'test/adds', { id: 'ana' })
    expect(valueParts(sheet!, s, 'dodge')).toEqual({ now: 40, base: 40, adds: [], plus: [] })
    s = applyCharacter(sheet!, s, { type: 'change', effects: { 'conditions.stoneskin': 3 } }).state
    expect(valueParts(sheet!, s, 'dodge')).toEqual({
      now: 30,
      base: 40,
      adds: [{ condition: 'stoneskin', amount: -10 }],
      plus: [],
    })
    // 40 − 10 + 50 is 80, its max: said, and so is the max that holds it when it passes.
    s = applyCharacter(sheet!, s, { type: 'change', effects: { 'conditions.quick': true } }).state
    expect(valueParts(sheet!, s, 'dodge').held).toBeUndefined()
    s = applyCharacter(sheet!, s, { type: 'change', effects: { 'values.dodge': 20 } }).state
    expect(valueParts(sheet!, s, 'dodge')).toEqual({
      now: 80,
      base: 60,
      adds: [
        { condition: 'stoneskin', amount: -10 },
        { condition: 'quick', amount: 50 },
      ],
      plus: [],
      held: { which: 'max', at: 80 },
    })
  })

  it('lowers a bound that reads the value it adds to: momentum under a max each debility lowers', () => {
    const debts = parseSheet({
      kind: 'sheet',
      id: 'debts',
      values: {
        momentumMax: { default: 10, min: 0 },
        reset: { default: 2, min: 0 },
        momentum: { default: 2, min: -6, max: '{{self.values.momentumMax}}' },
      },
      conditions: {
        wounded: { adds: { momentumMax: -1, reset: -1 } },
        shaken: { adds: { momentumMax: -1, reset: -1 } },
        cursed: { adds: { momentumMax: -1, reset: -1 } },
      },
    }).sheet!
    let s = createCharacter(debts, 'test/debts', { id: 'ana' })
    s = applyCharacter(debts, s, { type: 'change', effects: { 'values.momentum': 8 } }).state
    expect(s.values.momentum).toBe(10)
    s = applyCharacter(debts, s, { type: 'change', effects: { 'conditions.wounded': true } }).state
    // Its max reads 9 now, so momentum falls to it; and can't rise past it.
    expect(s.values.momentum).toBe(9)
    expect(boundsOf(debts, s, 'momentum').max).toBe(9)
    s = applyCharacter(debts, s, {
      type: 'change',
      effects: { 'conditions.shaken': true, 'conditions.cursed': true },
    }).state
    expect(s.values.momentum).toBe(7)
    // The reset: 2, then 1, then 0 however many more (its min).
    expect(valuesNow(debts, s).reset).toBe(0)
    s = applyCharacter(debts, s, { type: 'change', effects: { 'conditions.cursed': false } }).state
    expect(boundsOf(debts, s, 'momentum').max).toBe(8)
  })

  it('names only values of its sheet', () => {
    const { errors } = parseSheet({
      kind: 'sheet',
      id: 'bad',
      values: { dodge: { default: 1 } },
      conditions: { odd: { adds: { parry: 1 } } },
    })
    expect(errors).toContain('conditions.odd.adds.parry: no value "parry" in this sheet')
  })

  it('adds an amount written with what it reads, read again as the world changes', () => {
    const { sheet: cursed, errors } = parseSheet({
      kind: 'sheet',
      id: 'cursed',
      values: { dodge: { default: 40, min: 0 }, wounds: { default: 2, min: 0 } },
      conditions: {
        // Held by itself while the map says so, by as much as the map says.
        howled: {
          when: { 'map.values.howls': { gte: 1 } },
          adds: { dodge: '{{0 - 10 * map.values.howls}}' },
        },
        // Given, and reading only the character: read wherever it's settled.
        aching: { adds: { dodge: '{{0 - self.values.wounds}}' } },
      },
    })
    expect(errors).toEqual([])
    let s = createCharacter(cursed!, 'test/cursed', { id: 'ana' })
    s = settleCharacter(cursed!, s, { world: { map: { values: { howls: 2 } } } }).state
    expect(s.conditions.howled.adds).toEqual({ dodge: -20 })
    expect(valuesNow(cursed, s).dodge).toBe(20)
    expect(valueParts(cursed!, s, 'dodge').adds).toEqual([{ condition: 'howled', amount: -20 }])
    // Out of the world (a roster), as last read.
    s = settleCharacter(cursed!, s).state
    expect(valuesNow(cursed, s).dodge).toBe(20)
    s = settleCharacter(cursed!, s, { world: { map: { values: { howls: 1 } } } }).state
    expect(valuesNow(cursed, s).dodge).toBe(30)
    s = settleCharacter(cursed!, s, { world: { map: { values: { howls: 0 } } } }).state
    expect(s.conditions).toEqual({})
    expect(valuesNow(cursed, s).dodge).toBe(40)
    s = applyCharacter(cursed!, s, { type: 'change', effects: { 'conditions.aching': true } }).state
    expect(valuesNow(cursed, s).dodge).toBe(38)
  })

  it('refuses a written amount with dice, or not a whole {{…}}', () => {
    const { errors } = parseSheet({
      kind: 'sheet',
      id: 'bad',
      values: { dodge: { default: 1 } },
      conditions: { a: { adds: { dodge: '{{1d4}}' } }, b: { adds: { dodge: 'lots' } } },
    })
    expect(errors).toEqual([
      "conditions.a.adds.dodge: no dice (it would change each time it's read)",
      "conditions.b.adds.dodge: a number or a whole '{{…}}'",
    ])
  })
})

describe('what the items add to a value while they count (plus)', () => {
  const withPlus = parseSheet({
    kind: 'sheet',
    id: 'plus',
    values: {
      endurance: {
        default: 20,
        min: 0,
        plus: { sum: 'items.endurance', where: { 'place.tags': 'worn' } },
      },
      dodge: {
        default: 70,
        min: 0,
        max: 80,
        plus: { sum: 'items.dodge', where: { 'place.tags': 'worn' } },
      },
    },
    items: {
      fields: { endurance: {}, dodge: {} },
      places: { body: { tags: ['worn'] }, bags: { tags: ['bag'] } },
    },
    conditions: { quick: { adds: { dodge: 5 } } },
  }).sheet!
  const belt = (place: string, fields: Record<string, number>) => ({
    type: 'addItem' as const,
    item: { id: 'belt', count: 1, place, fields },
  })

  it('is refused when it is not a way of counting items', () => {
    const bad = parseSheet({
      kind: 'sheet',
      id: 'bad',
      values: {
        a: { plus: { sum: 'items.nothing' } },
        b: { from: '{{self.values.a}}', plus: { sum: 'items.endurance' } },
      },
      items: { fields: { endurance: {} } },
    })
    expect(bad.errors).toContain(
      'values.a.plus.sum: no item field "nothing" on this sheet (items.fields)',
    )
    expect(bad.errors).toContain("values.b.plus: not with from (what it's made of says it all)")
  })

  it('reads the value with what the items worn add, and keeps it as it was', () => {
    let s = createCharacter(withPlus, 'test/plus', { id: 'ana' })
    s = applyCharacter(withPlus, s, belt('body', { endurance: 10 })).state
    s = applyCharacter(withPlus, s, belt('bags', { endurance: 5 })).state
    expect(valuesNow(withPlus, s).endurance).toBe(30)
    // Every one held, by its key, wherever it is (a parameter's `from: acting.carried.keys`).
    expect((characterFacts(s, withPlus) as { carried: { keys: string[] } }).carried.keys).toEqual(
      s.items!.map((i) => i.key),
    )
    expect(
      (characterFacts(s, withPlus) as { values: Record<string, number> }).values.endurance,
    ).toBe(30)
    expect(s.values.endurance).toBe(20)
    expect(addedTo(withPlus, s, 'endurance')).toBe(10)
    // Effects change what's kept; what the belt adds stays on top.
    s = applyCharacter(withPlus, s, { type: 'change', effects: { 'values.endurance': 5 } }).state
    expect(s.values.endurance).toBe(25)
    expect(valuesNow(withPlus, s).endurance).toBe(35)
    // Taken off (into the bags), nothing is added.
    const worn = s.items!.find((i) => i.place === 'body')!
    s = applyCharacter(withPlus, s, { type: 'moveItem', key: worn.key, place: 'bags' }).state
    expect(valuesNow(withPlus, s).endurance).toBe(25)
  })

  it('says each item adding, with what conditions add, and the bound that held it', () => {
    let s = createCharacter(withPlus, 'test/plus', { id: 'ana' })
    s = applyCharacter(withPlus, s, belt('body', { dodge: 20 })).state
    s = applyCharacter(withPlus, s, { type: 'change', effects: { 'conditions.quick': true } }).state
    const parts = valueParts(withPlus, s, 'dodge')
    expect(parts).toMatchObject({
      now: 80,
      base: 70,
      adds: [{ condition: 'quick', amount: 5 }],
      plus: [{ id: 'belt', count: 1, amount: 20 }],
      held: { which: 'max', at: 80 },
    })
  })
})

describe('points spread as a character is made (build)', () => {
  const raw = {
    kind: 'sheet',
    id: 'hero',
    values: {
      might: { default: 0, min: -1, max: 5 },
      wits: { default: 0, min: -1, max: 5 },
      grace: { default: 0, min: -1, max: 5 },
      // Rolled after the points, reading them.
      health: { default: '{{1d6 + self.values.might}}', min: 0 },
    },
    build: { points: 3, values: ['might', 'wits', 'grace'], max: 2, lower: 1 },
  }
  const sheet = parseSheet(raw).sheet!

  it('counts the points spent, one under its start giving one back', () => {
    expect(buildSpent(sheet, buildsOf(sheet)[0]!, { might: 2, wits: 1 })).toBe(3)
    expect(buildSpent(sheet, buildsOf(sheet)[0]!, { might: 2, wits: 2, grace: -1 })).toBe(3)
  })

  it('says what is still wrong, and nothing once it is right', () => {
    expect(buildProblems(sheet, {})).toEqual([{ code: 'POINTS_LEFT', left: 3 }])
    expect(buildProblems(sheet, { might: 3 })).toEqual([
      { code: 'ABOVE_MAX', value: 'might', max: 2 },
    ])
    expect(buildProblems(sheet, { might: 2, wits: 2, grace: 1 })).toEqual([
      { code: 'POINTS_OVER', over: 2 },
    ])
    expect(buildProblems(sheet, { might: 2, wits: 2, grace: 1, health: 9 })).toHaveLength(1)
    expect(buildProblems(sheet, { might: 2, wits: 2, grace: -1 })).toEqual([])
    // Each value's own min where the build gives none.
    expect(buildProblems(sheet, { might: 2, wits: 2, grace: -2 })).toContainEqual({
      code: 'BELOW_MIN',
      value: 'grace',
      min: -1,
    })
  })

  it('allows only so many below their start', () => {
    // One below its start gives a point back: two would give two, but only one may.
    const one = parseSheet({ ...raw, build: { ...raw.build, points: 1, max: 3 } }).sheet!
    expect(buildProblems(one, { might: 2, wits: -1 })).toEqual([])
    expect(buildProblems(one, { might: 3, wits: -1, grace: -1 })).toEqual([
      { code: 'TOO_MANY_LOWER', lower: 1 },
    ])
  })

  it('makes the character with them, what reads them rolled after', () => {
    const made = createCharacter(sheet, 'p/hero', { id: 'kael', values: { might: 2, wits: 1 } })
    expect(made.values.might).toBe(2)
    const plain = createCharacter(sheet, 'p/hero', { id: 'kael' })
    // The same die (seeded by the id), with Might added.
    expect(made.values.health).toBe(plain.values.health! + 2)
  })

  it('builds a new character nobody spread by hand: the array in order, then the points', () => {
    const arr = parseSheet({
      ...raw,
      build: { array: [2, 1, 0], values: ['might', 'wits', 'grace'] },
    }).sheet!
    expect(defaultBuild(arr)).toEqual({ might: 2, wits: 1, grace: 0 })
    const points = parseSheet({ ...raw, build: { points: 3, values: ['might', 'wits'] } }).sheet!
    const built = defaultBuild(points)!
    expect(buildProblems(points, built)).toEqual([])
    expect(defaultBuild({ ...points, build: undefined })).toBeUndefined()
  })

  it('arranges an array among the values, each number once, then the points on top', () => {
    const arr = parseSheet({
      ...raw,
      build: { array: [2, 1, 0], values: ['might', 'wits', 'grace'] },
    }).sheet!
    expect(arrayLeft(buildsOf(arr)[0]!, {})).toEqual([2, 1, 0])
    expect(buildProblems(arr, {}, {})).toEqual([{ code: 'ARRAY_LEFT', left: [2, 1, 0] }])
    let at = arrangeBuild(arr, {}, {}, 'might', 2)
    at = arrangeBuild(arr, at.arranged, at.values, 'wits', 1)
    expect(arrayLeft(buildsOf(arr)[0]!, at.arranged)).toEqual([0])
    // Giving Grace the 2 already placed swaps it: Might takes what Grace had (nothing yet).
    const swapped = arrangeBuild(arr, at.arranged, at.values, 'grace', 2)
    expect(swapped.arranged).toEqual({ wits: 1, grace: 2 })
    at = arrangeBuild(arr, at.arranged, at.values, 'grace', 0)
    expect(at.values).toEqual({ might: 2, wits: 1, grace: 0 })
    expect(buildProblems(arr, at.values, at.arranged)).toEqual([])
    // Then swapping two placed ones: each takes the other's.
    const back = arrangeBuild(arr, at.arranged, at.values, 'grace', 2)
    expect(back.arranged).toEqual({ might: 0, wits: 1, grace: 2 })
    // No points to spread: raising one is too many.
    expect(buildProblems(arr, { ...at.values, wits: 2 }, at.arranged)).toEqual([
      { code: 'POINTS_OVER', over: 1 },
    ])
    // With points too, they raise the numbers arranged, and stay raised as they swap.
    const both = parseSheet({
      ...raw,
      build: { array: [2, 1, 0], points: 1, values: ['might', 'wits', 'grace'], max: 3 },
    }).sheet!
    const raised = { ...at.values, grace: 1 }
    expect(buildSpent(both, buildsOf(both)[0]!, raised, at.arranged)).toBe(1)
    expect(buildProblems(both, raised, at.arranged)).toEqual([])
    // Might takes Grace's 0, Grace Might's 2 with the point it had: 3.
    expect(arrangeBuild(both, at.arranged, raised, 'might', 0).values).toEqual({
      might: 0,
      wits: 1,
      grace: 3,
    })
  })

  it('refuses an array of more numbers than values, or no build at all', () => {
    expect(
      parseSheet({ ...raw, build: { array: [2, 1, 1, 0], values: ['might', 'wits', 'grace'] } })
        .errors,
    ).toEqual(['build.array: 4 numbers for 3 values'])
    expect(parseSheet({ ...raw, build: { values: ['might'] } }).errors).toEqual([
      'build: points to spread, an array to arrange, or both',
    ])
  })

  it('refuses a build on values it cannot spread', () => {
    const { errors } = parseSheet({
      ...raw,
      build: { points: 1, values: ['might', 'health', 'luck', 'might'] },
    })
    expect(errors).toEqual([
      'build.values.1: "health" starts from a number to spread points on, not dice',
      'build.values.2: the sheet has no value "luck"',
      'build.values.3: "might" twice',
    ])
  })
})

describe("a value's gains and losses adjusted (gain, loss)", () => {
  const { sheet: adjusting, errors: problems } = parseSheet({
    kind: 'sheet',
    id: 'adjusting',
    values: {
      hardy: { default: 1, min: 0 },
      dread: { default: 0 },
      // One less of each gain, at least one.
      fatigue: { default: 0, min: 0, gain: '{{max(1, change - self.values.hardy)}}' },
      // Each loss, as much more as the dread.
      nerve: { default: 10, min: 0, loss: '{{change + self.values.dread}}' },
      // Every gain 10 less, never turned into a loss.
      xp: { default: 0, min: 0, gain: '{{change - 10}}' },
    },
  })
  const made = () => createCharacter(adjusting!, 'adjusting', { id: 'kael' })
  const change = (state: CharacterState, effects: Record<string, number | string>) =>
    applyCharacter(adjusting!, state, { type: 'change', effects }).state

  it('reads', () => expect(problems).toEqual([]))

  it('a gain goes through gain, a loss through loss, each reading how much and the character', () => {
    let kael = change(made(), { 'values.fatigue': 3, 'values.dread': 2 })
    expect(kael.values.fatigue).toBe(2)
    expect(change(kael, { 'values.fatigue': 1 }).values.fatigue).toBe(3)
    kael = change(kael, { 'values.nerve': -1 })
    expect(kael.values.nerve).toBe(7)
    // A loss of fatigue and a gain of nerve aren't adjusted: each value says which it takes.
    expect(change(kael, { 'values.fatigue': -1 }).values.fatigue).toBe(1)
    expect(change(kael, { 'values.nerve': '{{2}}' }).values.nerve).toBe(9)
  })

  it('never turns a gain into a loss, and leaves what sets a value as written', () => {
    const kael = change(made(), { 'values.xp': 5 })
    expect(kael.values.xp).toBe(0)
    expect(change(kael, { 'values.xp': 25 }).values.xp).toBe(15)
    expect(change(kael, { 'values.xp': '=25' }).values.xp).toBe(25)
    expect(change(kael, { 'values.nerve': '=3' }).values.nerve).toBe(3)
  })

  it('is refused on a value made of others', () => {
    const { errors } = parseSheet({
      kind: 'sheet',
      id: 'x',
      values: { a: { default: 1 }, b: { from: '{{self.values.a}}', gain: '{{change}}' } },
    })
    expect(errors).toEqual([expect.stringContaining('values.b.gain')])
  })
})
