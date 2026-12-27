import { describe, expect, it } from 'vitest'
import { explain, matches, resolvePath, validateCondition, type Condition } from './index'

const ctx = {
  terrain: 'forest',
  danger: 4,
  season: 'autumn',
  lost: false,
  tags: ['ruins', 'haunted'],
  party: { stats: { pre: 2 } },
}

describe('matches', () => {
  it('handles equality, membership and missing conditions', () => {
    expect(matches(undefined, ctx)).toBe(true)
    expect(matches({ terrain: 'forest' }, ctx)).toBe(true)
    expect(matches({ terrain: 'desert' }, ctx)).toBe(false)
    expect(matches({ terrain: ['swamp', 'forest'] }, ctx)).toBe(true)
    expect(matches({ lost: false, danger: 4 }, ctx)).toBe(true)
  })

  it('a map holds the keys it has (the connections leaving a place, by kind)', () => {
    const place = { place: { connections: { door: { state: 'locked' }, road: {} } } }
    expect(matches({ 'place.connections': 'door' }, place)).toBe(true)
    expect(matches({ 'place.connections': ['gate', 'road'] }, place)).toBe(true)
    expect(matches({ 'place.connections': 'gate' }, place)).toBe(false)
    expect(matches({ 'place.connections': { not: 'door' } }, place)).toBe(false)
    expect(matches({ 'place.connections.door.state': 'locked' }, place)).toBe(true)
  })

  it('handles comparisons', () => {
    expect(matches({ danger: { gte: 4 } }, ctx)).toBe(true)
    expect(matches({ danger: { gt: 4 } }, ctx)).toBe(false)
    expect(matches({ danger: { gte: 2, lte: 5 } }, ctx)).toBe(true)
    expect(matches({ season: { not: 'winter' } }, ctx)).toBe(true)
    expect(matches({ season: { not: ['autumn', 'winter'] } }, ctx)).toBe(false)
    expect(matches({ season: { in: ['spring', 'autumn'] } }, ctx)).toBe(true)
    expect(matches({ weather: { exists: false } }, ctx)).toBe(true)
    expect(matches({ terrain: { gt: 1 } }, ctx)).toBe(false) // non-numbers never compare
  })

  it('compares a number written as text (a choice kept by a step) as a number', () => {
    const kept = { today: { dmg: '2', cut: '-1.5', mood: 'grim' }, params: { many: '3' } }
    expect(matches({ 'today.dmg': { gte: 1 } }, kept)).toBe(true)
    expect(matches({ 'today.dmg': { gt: 2 } }, kept)).toBe(false)
    expect(matches({ 'today.cut': { lt: -1 } }, kept)).toBe(true)
    expect(matches({ 'today.dmg': { lte: '{{params.many}}' } }, kept)).toBe(true)
    // Words still never compare, and equality is as written.
    expect(matches({ 'today.mood': { gte: 0 } }, kept)).toBe(false)
    expect(matches({ 'today.dmg': '2' }, kept)).toBe(true)
  })

  it('matches array values by containment (tags)', () => {
    expect(matches({ tags: 'haunted' }, ctx)).toBe(true)
    expect(matches({ tags: ['camp', 'ruins'] }, ctx)).toBe(true)
    expect(matches({ tags: 'camp' }, ctx)).toBe(false)
  })

  it('combines with all / any / not and reads dotted paths', () => {
    const c: Condition = {
      all: [
        { any: [{ terrain: 'desert' }, { 'party.stats.pre': { gte: 2 } }] },
        { not: { lost: true } },
      ],
    }
    expect(matches(c, ctx)).toBe(true)
    expect(matches({ not: { terrain: 'forest' } }, ctx)).toBe(false)
  })

  it('holds every key together: all / any / not beside values are one more of them', () => {
    const any = [{ season: 'winter' }, { danger: { gte: 4 } }]
    expect(matches({ tags: 'ruins', any } as Condition, ctx)).toBe(true)
    expect(matches({ tags: 'camp', any } as Condition, ctx)).toBe(false)
    expect(matches({ terrain: 'desert', not: { lost: true } } as Condition, ctx)).toBe(false)
    expect(matches({ terrain: 'forest', all: [{ danger: 4 }] } as Condition, ctx)).toBe(true)
    expect(matches({ terrain: 'forest', all: [{ danger: 5 }] } as Condition, ctx)).toBe(false)
  })

  it('never reads prototype properties', () => {
    expect(resolvePath(ctx, 'constructor')).toBeUndefined()
    expect(matches({ 'terrain.length': { gt: 0 } }, ctx)).toBe(false)
  })
})

describe('validateCondition', () => {
  it('accepts valid conditions', () => {
    expect(validateCondition({ danger: { gte: 4 }, any: [{ terrain: 'x' }] })).toEqual([])
  })

  it('explains invalid ones', () => {
    expect(validateCondition('forest')).toEqual(['when: must be an object'])
    expect(validateCondition({ danger: { between: [1, 2] } })).toEqual([
      'when.danger: unknown operator "between"',
    ])
    expect(validateCondition({ danger: { gte: 'four' } })).toEqual([
      'when.danger.gte: must be a number, or a variable or roll in {{…}}',
    ])
    expect(validateCondition({ any: [] })).toEqual(['when.any: must be a non-empty list'])
    expect(validateCondition({ all: [{ x: { in: [{}] } }] })).toEqual([
      'when.all[0].x.in: must be a list of plain values',
    ])
  })
})

describe('variables and rolls ({{…}})', () => {
  const context = {
    danger: 3,
    hour: 21,
    nightfall: 20,
    faction: 'clans',
    rival: 'clans',
    tags: ['ford', 'shrine'],
    wanted: ['shrine', 'ruin'],
    note: '$5',
    party: { stats: { stealth: 2, endurance: 5, fatigue: 5, str: 12 } },
  }

  it('compare with another value of the context', () => {
    expect(matches({ danger: { gt: '{{party.stats.stealth}}' } }, context)).toBe(true)
    expect(matches({ hour: { gte: '{{ nightfall }}' } }, context)).toBe(true)
    expect(matches({ 'party.stats.fatigue': { lt: '{{party.stats.endurance}}' } }, context)).toBe(
      false,
    )
    expect(matches({ faction: '{{rival}}' }, context)).toBe(true)
    expect(matches({ faction: { not: '{{rival}}' } }, context)).toBe(false)
    expect(matches({ faction: ['{{nobody}}', '{{rival}}'] }, context)).toBe(true)
    // A variable holding a list: any of its values.
    expect(matches({ tags: '{{wanted}}' }, context)).toBe(true)
  })

  it('never compare with what isn’t there or isn’t a number; other texts are themselves', () => {
    expect(matches({ danger: { gt: '{{nothing}}' } }, context)).toBe(false)
    expect(matches({ danger: { gt: '{{faction}}' } }, context)).toBe(false)
    expect(matches({ faction: '{{nothing}}' }, context)).toBe(false)
    expect(matches({ note: '$5' }, context)).toBe(true)
  })

  it('write themselves into a text with more around them', () => {
    const seen = { ...context, move: 'strike', stat: 'iron', tags: ['help-strike-iron', 'ford'] }
    expect(matches({ faction: 'the {{rival}}' }, context)).toBe(false)
    expect(matches({ tags: 'help-{{move}}-{{stat}}' }, seen)).toBe(true)
    expect(matches({ tags: 'help-{{move}}' }, seen)).toBe(false)
    expect(matches({ tags: ['help-{{move}}', 'help-{{move}}-{{stat}}'] }, seen)).toBe(true)
    expect(matches({ tags: { not: 'help-{{move}}-{{stat}}' } }, seen)).toBe(false)
    expect(matches({ tags: { in: ['{{nothing}}-iron'] } }, seen)).toBe(false)
    // A roll inside a text is rolled, once, by the roller given.
    expect(
      matches({ tags: 'help-strike-{{1d1}}' }, { tags: ['help-strike-4'] }, { roller: () => 4 }),
    ).toBe(true)
  })

  it('roll dice with the roller given, and never hold without one', () => {
    const condition = { 'party.stats.str': { gte: '{{1d20}}' } }
    expect(matches(condition, context, { roller: () => 12 })).toBe(true)
    expect(matches(condition, context, { roller: () => 13 })).toBe(false)
    expect(matches(condition, context)).toBe(false)
    // The roller sees the dice as written.
    const seen: string[] = []
    matches({ danger: { lt: '{{2d6+1}}' } }, context, {
      roller: (dice) => (seen.push(dice), 7),
    })
    expect(seen).toEqual(['2d6+1'])
  })

  it('are valid where a number goes', () => {
    expect(validateCondition({ danger: { gte: '{{party.stats.stealth}}' } })).toEqual([])
    expect(validateCondition({ danger: { gte: '{{1d20}}' } })).toEqual([])
    expect(validateCondition({ danger: { gte: '$party.stats.stealth' } })).toEqual([
      'when.danger.gte: must be a number, or a variable or roll in {{…}}',
    ])
  })
})

describe('why a condition fails', () => {
  const context = {
    trip: { marched: 8, weather: 'storm' },
    time: { tags: ['dark'] },
    party: { stats: { stealth: 1 } },
    place: { danger: 3 },
  }

  it('names the pairs that failed, with what they read and what they asked', () => {
    expect(
      explain({ 'trip.marched': { lt: 8 }, 'trip.weather': ['clear', 'rain'] }, context),
    ).toEqual([
      { path: 'trip.marched', value: 8, op: 'lt', asked: 8 },
      { path: 'trip.weather', value: 'storm', op: 'in', asked: ['clear', 'rain'] },
    ])
  })

  it('reads variables and rolls in what was asked, and says nothing when it holds', () => {
    expect(explain({ 'trip.marched': { lt: '{{party.stats.stealth}}' } }, context)).toEqual([
      { path: 'trip.marched', value: 8, op: 'lt', asked: 1 },
    ])
    expect(explain({ 'place.danger': { gte: 3 } }, context)).toEqual([])
    expect(explain(undefined, context)).toEqual([])
  })

  it('every failing branch of an any, and the pairs that held inside a not', () => {
    expect(
      explain(
        { any: [{ 'trip.weather': 'clear' }, { 'place.danger': { lt: 2 } }], 'place.danger': 3 },
        context,
      ),
    ).toEqual([
      // Alternatives, numbered alike: either would have done.
      { path: 'trip.weather', value: 'storm', op: 'eq', asked: 'clear', either: 1 },
      { path: 'place.danger', value: 3, op: 'lt', asked: 2, either: 1 },
    ])
    // Two anys: two sets of alternatives; a pair beside them is needed by itself.
    expect(
      explain(
        {
          any: [{ 'trip.weather': 'clear' }, { 'place.danger': 1 }],
          'trip.marched': { lt: 8 },
          all: [{ any: [{ 'time.tags': 'day' }, { 'place.danger': 0 }] }],
        },
        context,
      ).map((p) => [p.path, p.either]),
    ).toEqual([
      ['trip.weather', 1],
      ['place.danger', 1],
      ['trip.marched', undefined],
      ['time.tags', 2],
      ['place.danger', 2],
    ])
    // An `unless` is a `not`: the pair that held, negated.
    expect(explain({ not: { 'time.tags': 'dark', 'place.danger': 9 } }, context)).toEqual([])
    expect(explain({ not: { 'time.tags': 'dark' } }, context)).toEqual([
      { path: 'time.tags', value: ['dark'], op: 'eq', asked: 'dark', negated: true },
    ])
  })
})
