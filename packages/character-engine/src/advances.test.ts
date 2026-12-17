import { describe, expect, it } from 'vitest'
import {
  advanceCharacter,
  advancesReady,
  createCharacter,
  lookupItems,
  parseSheet,
  type Catalogue,
  type RollStartTable,
  type Sheet,
} from './index'

const read = (raw: object): Sheet => {
  const { sheet, errors } = parseSheet({ kind: 'sheet', id: 'hero', ...raw })
  expect(errors).toEqual([])
  return sheet!
}

const catalogue = {
  items: {
    woods: { name: 'Woodwise', tags: ['knack'] },
    paths: { name: 'Pathfinder', tags: ['knack'], needs: { 'self.items.woods.count': { gte: 1 } } },
    late: { name: 'Late', tags: ['knack'], needs: { 'self.values.level': { gte: 5 } } },
  },
} as unknown as Catalogue
const items = lookupItems([{ id: 'p/knacks', def: catalogue }])
const offers = { knack: Object.keys(catalogue.items) }

const sheet = read({
  values: {
    xp: { default: 0 },
    level: { default: 1 },
    might: { default: 1, max: 3 },
    wits: { default: 1, max: 3 },
    health: { default: '{{1d6}}' },
  },
  items: { places: { knacks: { tags: ['knack'] } }, fields: { power: { default: 0 } } },
  advances: {
    level: {
      name: 'Level up',
      when: { 'self.values.xp': { gte: '{{self.values.level * 3}}' } },
      effects: { 'self.values.xp': '-{{self.values.level * 3}}', 'self.values.level': 1 },
      build: { points: 1, values: ['might', 'wits'], lower: 0 },
      tables: { benefit: { table: 'table.benefit', chosenOnly: true } },
      choose: {
        knack: {
          from: 'items.knacks',
          where: { not: { 'self.items[candidate].count': { gte: 1 } } },
          when: { 'chosen.benefit': 'knack' },
        },
        better: {
          from: 'self.places.knacks',
          effects: { 'self.items[entry].power': 1 },
          when: { 'chosen.benefit': 'better' },
        },
      },
      texts: { tale: { name: 'What they say' } },
    },
  },
})

const take =
  (row: string): RollStartTable =>
  () => ({ row, effects: { 'self.values.health': row === 'health' ? 2 : 0 } })

describe('a character getting better', () => {
  const hero = createCharacter(
    sheet,
    'p/hero',
    { id: 'ann', name: 'Ann', values: { xp: 7, might: 2, wits: 1, health: 4 } },
    items,
  )

  it('is ready while its condition holds', () => {
    expect(advancesReady(sheet, hero)).toEqual(['level'])
    expect(advancesReady(sheet, { ...hero, values: { ...hero.values, xp: 2 } })).toEqual([])
  })

  it('spends, spreads from what it has and keeps the rest', () => {
    const { character, steps } = advanceCharacter(sheet, hero, 'level', {
      values: { might: 3 },
      roll: take('health'),
      texts: { tale: 'Held the bridge' },
      items,
      offers,
    })
    expect(character.values).toEqual({ xp: 4, level: 2, might: 3, wits: 1, health: 6 })
    expect(character.texts).toEqual({ tale: 'Held the bridge' })
    expect(character.name).toBe('Ann')
    expect(steps.find((s) => 'id' in s.step && s.step.id === 'knack')?.open).toBe(false)
    expect(hero.values.xp).toBe(7)
    expect(advancesReady(sheet, character)).toEqual([])
  })

  it('offers what it may take now, and adds to what it has', () => {
    const first = advanceCharacter(sheet, hero, 'level', {
      roll: take('knack'),
      chosen: { knack: ['paths'] },
      items,
      offers,
    })
    const knack = first.steps.find((s) => 'id' in s.step && s.step.id === 'knack')
    expect(knack).toMatchObject({ open: true, entries: ['woods'] })
    // One it may not take isn't given.
    expect(first.character.items ?? []).toEqual([])
    const woods = advanceCharacter(sheet, hero, 'level', {
      roll: take('knack'),
      chosen: { knack: ['woods'] },
      items,
      offers,
    }).character
    const next = { ...woods, values: { ...woods.values, xp: 9 } }
    const second = advanceCharacter(sheet, next, 'level', {
      roll: take('knack'),
      chosen: { knack: ['paths'] },
      items,
      offers,
    })
    expect(second.character.items?.map((i) => i.id).sort()).toEqual(['paths', 'woods'])
  })

  it('betters one of the things it has', () => {
    const woods = createCharacter(sheet, 'p/hero', { id: 'ann', values: { xp: 3 } }, items)
    const had = advanceCharacter(sheet, woods, 'level', {
      roll: take('knack'),
      chosen: { knack: ['woods'] },
      items,
      offers,
    }).character
    const out = advanceCharacter(sheet, { ...had, values: { ...had.values, xp: 6 } }, 'level', {
      roll: take('better'),
      chosen: { better: ['woods'] },
      items,
    })
    expect(out.steps.find((s) => 'id' in s.step && s.step.id === 'better')?.entries).toEqual([
      'woods',
    ])
    expect(out.character.items).toHaveLength(1)
    expect(out.character.items![0]).toMatchObject({ id: 'woods', count: 1, fields: { power: 1 } })
  })
})

describe('what is wrong with an advance', () => {
  it('says where', () => {
    const { errors } = parseSheet({
      kind: 'sheet',
      id: 'x',
      values: { a: { default: '{{1d6}}' } },
      advances: {
        up: {
          when: { 'self.values.a': 1 },
          effects: { 'party.values.a': 1 },
          build: { points: 1, values: ['b'] },
          tables: { t: { table: 'table.t', rolledOnly: true, chosenOnly: true } },
          choose: { c: { from: 'self.places.knacks' } },
        },
      },
    })
    expect(errors).toEqual(
      expect.arrayContaining([
        'advances.up.effects.party.values.a: one of self.*',
        'advances.up.build.values.0: the sheet has no value "b"',
        'advances.up.tables.t: only rolled or only chosen, not both',
        'advances.up.choose.c.effects: what it does to the one chosen, already its own',
      ]),
    )
  })
})
