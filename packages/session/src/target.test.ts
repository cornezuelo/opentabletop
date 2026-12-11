import { describe, expect, it } from 'vitest'
import { aimed, chooseTarget, isTargetForm, targetsOf } from './target'

const member = (id: string, health: number) =>
  ({ id, values: { health } }) as unknown as NonNullable<
    Parameters<typeof chooseTarget>[1]['members']
  >[number]

describe('whom a result aims at', () => {
  const s = { members: [member('kael', 5), member('mara', 2), member('odo', 5)] }

  it('the one with the least or the most of a value, the first on a tie', () => {
    expect(chooseTarget('party.members.lowest.values.health', s, () => 1)).toBe('mara')
    expect(chooseTarget('party.members.highest.values.health', s, () => 1)).toBe('kael')
    expect(chooseTarget('party.members.lowest.values.wits', s, () => 1)).toBeUndefined()
  })

  it('one of them rolled, an id kept as written, the party as a whole, or nobody', () => {
    expect(chooseTarget('party.members.random', s, () => 3)).toBe('odo')
    expect(chooseTarget('party.members.random', s, () => 1)).toBe('kael')
    expect(chooseTarget('mara', s, () => 1)).toBe('mara')
    expect(chooseTarget('party.members.random', {}, () => 1)).toBeUndefined()
    // A party played as a whole is aimed at through its own sheet.
    const whole = { party: member('party', 4) }
    expect(chooseTarget('party.members.random', whole, () => 1)).toBe('party')
    expect(chooseTarget('party.members.lowest.values.health', whole, () => 1)).toBe('party')
    expect(isTargetForm('party.members.random')).toBe(true)
    expect(isTargetForm('kael')).toBe(false)
  })

  it('one of its allies here alone', () => {
    const ally = (id: string) => ({ character: member(id, 3), at: 'a', side: 'party' })
    const with2 = {
      ...s,
      present: [ally('hound'), ally('crow'), { character: member('wolf', 3), at: 'a' }],
      travel: { location: 'a' },
    } as unknown as Parameters<typeof chooseTarget>[1]
    expect(chooseTarget('party.allies.random', with2, () => 2)).toBe('crow')
    expect(chooseTarget('party.allies.random', s, () => 1)).toBeUndefined()
    expect(isTargetForm('party.allies.random')).toBe(true)
  })

  it('everyone: each member, the party as a whole, or nobody', () => {
    expect(targetsOf('party.members.all', s, () => 1)).toEqual(['kael', 'mara', 'odo'])
    expect(targetsOf('party.members.all', { party: member('party', 4) }, () => 1)).toEqual([
      'party',
    ])
    expect(targetsOf('party.members.all', {}, () => 1)).toEqual([undefined])
    expect(targetsOf('party.members.random', s, () => 2)).toEqual(['mara'])
    expect(isTargetForm('party.members.all')).toBe(true)
  })

  it('with nobody to aim at, the effects on the target are left out', () => {
    const value = {
      target: 'party.members.random',
      effects: { 'characters[target].values.health': -1, 'party.stats.morale': -1 },
    }
    expect(aimed(value, 'kael')).toEqual({ ...value, target: 'kael' })
    expect(aimed(value, undefined)).toEqual({ effects: { 'party.stats.morale': -1 } })
    expect(
      aimed({ target: 'x', effects: { 'characters[target].values.health': -1 } }, undefined),
    ).toEqual({})
  })
})
