import { isOwnDie } from './own'
import type { DiceExpression, DiceResult, DiceTermResult, Term, TermResult } from './types'

/**
 * The dice a player rolled at their table, given one by one: for each term of dice in the
 * roll, in order, what each die showed (a die of a pack's own, its face's number from 1: the
 * Eye is 11; any other, its number). Numbers added are the roll's own.
 */
export interface GivenDice {
  dice: number[][]
}

/** Whether a value is dice given one by one (`{ dice: [[11], [6, 3]] }`), not a total. */
export const isGivenDice = (value: unknown): value is GivenDice =>
  typeof value === 'object' &&
  value !== null &&
  Array.isArray((value as GivenDice).dice) &&
  (value as GivenDice).dice.every((d) => Array.isArray(d) && d.every(Number.isInteger))

/**
 * The roll as the player's dice came out: what each die counts (a pack's own die, what its
 * face is worth), those its keep leaves out not counted, the total. The dice given must be as
 * many as the roll has, each a face the die has; else an error.
 */
export function rolledFrom(expression: DiceExpression, given: GivenDice): DiceResult {
  let at = 0
  const terms = expression.terms.map((term): TermResult => {
    if (term.kind === 'const') return term
    const shown = given.dice[at++]
    if (!shown || shown.length !== term.count)
      throw new Error(`Expected ${term.count} dice for the ${at}th dice of ${expression.source}`)
    const name = isOwnDie(term.sides) ? term.sides.die : `d${term.sides}`
    const own = isOwnDie(term.sides) ? term.sides.faces : undefined
    if (isOwnDie(term.sides) && !own) throw new Error(`The die "${name}" has no faces`)
    const rolls = shown.map((n) => {
      if (own) {
        const face = own[n - 1]
        if (!face) throw new Error(`The die "${name}" has no face ${n}`)
        return face.value
      }
      return n
    })
    const kept = keptOf(rolls, term.keep)
    const result: DiceTermResult = {
      kind: 'dice',
      sign: term.sign,
      sides: term.sides,
      rolls,
      kept,
      subtotal: kept.reduce((sum, i) => sum + rolls[i]!, 0),
      ...(own && { faces: [...shown] }),
    }
    return result
  })
  const total = terms.reduce(
    (sum, t) => sum + t.sign * (t.kind === 'const' ? t.value : t.subtotal),
    0,
  )
  return { expression: expression.source, terms, total, byHand: true }
}

/** A roll's dice, one by one, as `rolledFrom` takes them: a roll made on screen, given back. */
export function diceGiven(result: Pick<DiceResult, 'terms'>): GivenDice {
  return {
    dice: result.terms.flatMap((t) =>
      t.kind === 'dice' ? [isOwnDie(t.sides) && t.faces ? [...t.faces] : [...t.rolls]] : [],
    ),
  }
}

/**
 * Whether a roll (or a roll made) has dice of a pack's own, whose faces say more than a total
 * (their marks).
 */
export const hasOwnDice = (roll: { terms: readonly (Term | TermResult)[] }): boolean =>
  roll.terms.some((t) => t.kind === 'dice' && isOwnDie(t.sides))

function keptOf(
  rolls: number[],
  keep: { mode: 'highest' | 'lowest'; count: number } | undefined,
): number[] {
  const all = rolls.map((_, i) => i)
  if (!keep) return all
  const sorted = [...all].sort((a, b) =>
    keep.mode === 'highest' ? rolls[b]! - rolls[a]! : rolls[a]! - rolls[b]!,
  )
  return sorted.slice(0, keep.count).sort((a, b) => a - b)
}
