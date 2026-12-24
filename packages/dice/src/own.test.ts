import { describe, expect, it } from 'vitest'
import { sequence } from '@open-tabletop/random'
import {
  bindDice,
  bounds,
  diceFacts,
  diceGiven,
  diceText,
  DiceSyntaxError,
  distribution,
  isDiceRoll,
  isGivenDice,
  ownDiceOf,
  parseDice,
  possibleTotals,
  roll,
  rolledFrom,
  rollWith,
  type DieFace,
} from './index'

/** Unit-interval values that make randomInt(1, n) return the given faces. */
const faces = (n: number, ...values: number[]) => sequence(values.map((v) => (v - 1 + 0.5) / n))

/** A feat die: 1–10, the Eye (11) counts 0, the rune (12) counts 12. */
const feat: DieFace[] = [
  ...Array.from({ length: 10 }, (_, i) => ({ value: i + 1 })),
  { value: 0, marks: ['eye'], show: '👁', name: 'Eye' },
  { value: 12, marks: ['rune'], show: 'ᚱ', name: 'Rune' },
]
/** A success die: 1–6, the 6 marked. */
const success: DieFace[] = [
  ...Array.from({ length: 5 }, (_, i) => ({ value: i + 1 })),
  { value: 6, marks: ['tengwar'] },
]
const lookup = (name: string) =>
  name === 'dice.feat'
    ? { id: 'tor/feat', faces: feat }
    : name === 'dice.success'
      ? { id: 'tor/success', faces: success }
      : undefined

describe('dice of a pack’s own', () => {
  it('are written by their name and bound to their faces', () => {
    const parsed = parseDice('2d(dice.feat)kh1 + 3d(dice.success)')
    expect(parsed.terms[0]).toMatchObject({
      count: 2,
      sides: { die: 'dice.feat' },
      keep: { mode: 'highest', count: 1 },
    })
    expect(ownDiceOf(parsed)).toEqual(['dice.feat', 'dice.success'])
    expect(isDiceRoll('1d(dice.feat)')).toBe(true)
    const bound = bindDice(parsed, lookup)
    expect(bound.terms[0]).toMatchObject({ sides: { die: 'tor/feat', faces: feat } })
  })

  it('refuse a die nobody declares, and a pack’s die that explodes', () => {
    expect(() => bindDice(parseDice('1d(dice.nope)'), lookup)).toThrow(DiceSyntaxError)
    expect(() => parseDice('1d(dice.feat)!')).toThrow(DiceSyntaxError)
    expect(() => parseDice('1d()')).toThrow(DiceSyntaxError)
    // Unbound, it can't be rolled.
    expect(() => roll('1d(dice.feat)', sequence([0.5]))).toThrow()
  })

  it('roll their faces, counting what each face is worth', () => {
    const bound = bindDice(parseDice('1d(dice.feat) + 2d(dice.success)'), lookup)
    // The Eye (11), then 6 and 3.
    const r = roll(bound, sequence([(11 - 0.5) / 12, (6 - 0.5) / 6, (3 - 0.5) / 6]))
    expect(r.total).toBe(0 + 6 + 3)
    expect(r.terms[0]).toMatchObject({ rolls: [0], faces: [11] })
    expect(r.terms[1]).toMatchObject({ rolls: [6, 3], faces: [6, 3] })
    expect(diceFacts(r).marks).toEqual({ eye: 1, tengwar: 1 })
    expect(diceText(r)).toBe('1d(dice.feat) + 2d(dice.success) → 9  [👁] [6, 3]')
  })

  it('keep the highest by what faces are worth: the rune over a 10, a 1 over the Eye', () => {
    const favoured = bindDice(parseDice('2d(dice.feat)kh1'), lookup)
    const rune = roll(favoured, faces(12, 10, 12))
    expect(rune.total).toBe(12)
    expect(diceFacts(rune).marks).toEqual({ rune: 1 })
    const ill = bindDice(parseDice('2d(dice.feat)kl1'), lookup)
    const eye = roll(ill, faces(12, 1, 11))
    expect(eye.total).toBe(0)
    // Only the dice kept count their marks.
    expect(diceFacts(eye).marks).toEqual({ eye: 1 })
    expect(diceFacts(roll(favoured, faces(12, 1, 11))).marks).toEqual({})
  })

  it('take one more and keep the best in a roll mode (favoured)', () => {
    const bound = bindDice(parseDice('1d(dice.feat) + 2'), lookup)
    const r = rollWith(bound, faces(12, 11, 7), { extra: 1, keep: 'highest' })
    expect(r.terms[0]).toMatchObject({ rolls: [0, 7], kept: [1] })
  })

  it('give their chances and bounds by the faces', () => {
    const bound = bindDice(parseDice('1d(dice.feat)'), lookup)
    expect(bounds(bound)).toEqual({ min: 0, max: 12 })
    expect(possibleTotals(bound)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12])
    const dist = distribution(bound)!
    expect(dist.get(11)).toBeUndefined()
    expect(dist.get(0)).toBeCloseTo(1 / 12)
    // Two faces worth the same add up their chances.
    const coin = bindDice(parseDice('1d(dice.coin)'), () => ({
      id: 'x/coin',
      faces: [{ value: 0 }, { value: 0 }, { value: 1 }],
    }))
    expect(distribution(coin)!.get(0)).toBeCloseTo(2 / 3)
  })
})

describe('dice given one by one', () => {
  it('come out as the player’s dice showed, kept as the roll keeps', () => {
    const bound = bindDice(parseDice('2d(dice.feat)kh1 + 2d(dice.success) + 1'), lookup)
    const r = rolledFrom(bound, {
      dice: [
        [11, 12],
        [6, 6],
      ],
    })
    expect(r).toMatchObject({ total: 12 + 12 + 1, byHand: true })
    expect(r.terms[0]).toMatchObject({ rolls: [0, 12], kept: [1], faces: [11, 12] })
    expect(diceFacts(r).marks).toEqual({ rune: 1, tengwar: 2 })
    // A roll made on screen, given back as its dice.
    expect(diceGiven(r)).toEqual({
      dice: [
        [11, 12],
        [6, 6],
      ],
    })
    expect(isGivenDice({ dice: [[1]] })).toBe(true)
    expect(isGivenDice(3)).toBe(false)
  })

  it('refuse dice that don’t fit the roll', () => {
    const bound = bindDice(parseDice('1d(dice.feat) + 2d6'), lookup)
    expect(() => rolledFrom(bound, { dice: [[13], [1, 2]] })).toThrow()
    expect(() => rolledFrom(bound, { dice: [[1], [1]] })).toThrow()
    expect(rolledFrom(bound, { dice: [[4], [1, 2]] }).total).toBe(7)
  })
})
