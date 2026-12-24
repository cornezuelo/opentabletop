/** Parsed dice expression: a signed sum of terms. */
export interface DiceExpression {
  source: string
  terms: Term[]
}

export type Term = DiceTerm | ConstTerm

export interface DiceTerm {
  kind: 'dice'
  sign: 1 | -1
  count: number
  /**
   * Number of faces, or 'F' (Fudge: -1/0/+1) or 'd66' (tens and units on two d6), or a die
   * of a pack's own (`d(dice.feat)`), by its name; its faces once bound (`bindDice`).
   */
  sides: number | 'F' | 'd66' | OwnDie
  /** Keep the highest/lowest N dice, if any. */
  keep?: { mode: 'highest' | 'lowest'; count: number }
  /**
   * Exploding dice (`d6!`, `d6!1`): a die showing its highest face is rolled again and
   * added, at most this many times (`EXPLODE_MAX` for a plain `!`).
   */
  explode?: number
}

/**
 * A die a pack declares by its faces (`kind: dice`): `2d(dice.feat)` names it as written, and
 * `faces` are there once the roll is bound to the dice its packs declare (`bindDice`).
 */
export interface OwnDie {
  /** Its name: as written in the roll (`dice.feat`), its full id once bound (`tor/feat`). */
  die: string
  faces?: DieFace[]
}

/** One face of a die of a pack's own, in order (the first is face 1). */
export interface DieFace {
  /** What it adds to the total (the Eye of a feat die: 0). */
  value: number
  /** What it shows besides its number, counted by `dice.marks` (`eye`, `rune`, `tengwar`). */
  marks?: string[]
  /** What's drawn on it, if not its number: a short text or a symbol. */
  show?: string
  /** Its name, said where it's picked or told (_the Eye_). */
  name?: string
}

/** The dice of a pack's own a roll may name, by the name it's written with (`dice.feat`). */
export type DiceLookup = (name: string) => { id: string; faces: DieFace[] } | undefined

export interface ConstTerm {
  kind: 'const'
  sign: 1 | -1
  value: number
}

export interface DiceTermResult {
  kind: 'dice'
  sign: 1 | -1
  sides: DiceTerm['sides']
  /** Every die rolled, in order. */
  rolls: number[]
  /** Indices into `rolls` of the dice that count. */
  kept: number[]
  subtotal: number
  /** Exploding dice: each die's faces in the order rolled (`[6, 6, 2]` for a 14). */
  chains?: number[][]
  /**
   * Dice of a pack's own: which face each die showed, from 1 (`rolls` holds what each counts:
   * the Eye, face 11, counts 0). Their marks and what's drawn are the die's (`sides.faces`).
   */
  faces?: number[]
}

export interface ConstTermResult {
  kind: 'const'
  sign: 1 | -1
  value: number
}

export type TermResult = DiceTermResult | ConstTermResult

export interface DiceResult {
  expression: string
  terms: TermResult[]
  total: number
  /** Rolled several times (a system's roll mode): the totals not kept, in order. */
  discarded?: { terms: TermResult[]; total: number }[]
  /** Rolled by the player with dice of their own, the total given: no terms. */
  byHand?: true
  /** Not rolled: preset to its total by what rolled it (a generator's field's `preset`). */
  preset?: true
  /** What it was rolled for, when its roller says (a generator's field: _Your attack_). */
  label?: string
  /** Whose roll it was, when its roller says (a generator's field's `by`: a character's id). */
  by?: string
  /** The generator's field that rolled it, by its id (`def`), when one did. */
  field?: string
  /**
   * Its number among the rolls of one resolution, in the order they were made (from 0), when
   * its roller counts them (the Oracle's): how a host names one of them to roll it again.
   */
  n?: number
}

export class DiceSyntaxError extends Error {
  constructor(
    message: string,
    public expression: string,
    public position: number,
  ) {
    super(`${message} at position ${position} in "${expression}"`)
  }
}
