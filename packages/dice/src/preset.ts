import type { DiceExpression, DiceResult } from './types'

/**
 * A roll that isn't rolled: it comes out as `total` (a die preset to 5). A single plain die
 * (`1d6`, `d10`) shows that face; any other roll only its total. Marked `preset`.
 */
export function presetRoll(expression: DiceExpression, total: number): DiceResult {
  const [term] = expression.terms
  const oneDie =
    expression.terms.length === 1 &&
    term?.kind === 'dice' &&
    term.sign === 1 &&
    term.count === 1 &&
    typeof term.sides === 'number' &&
    !term.keep &&
    term.explode === undefined
  return {
    expression: expression.source,
    terms: oneDie
      ? [{ kind: 'dice', sign: 1, sides: term.sides, rolls: [total], kept: [0], subtotal: total }]
      : [],
    total,
    preset: true,
  }
}

/** A value read as a preset (`preset:`): a number, or a text that is one; else none. */
export function presetValue(value: unknown): number | undefined {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN
  return Number.isFinite(n) ? n : undefined
}
