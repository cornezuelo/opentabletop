import {
  DiceSyntaxError,
  type DiceExpression,
  type DiceLookup,
  type DiceTerm,
  type DieFace,
  type OwnDie,
} from './types'

/** Whether a term's dice are a pack's own (`d(dice.feat)`), not numbered ones. */
export const isOwnDie = (sides: DiceTerm['sides']): sides is OwnDie =>
  typeof sides === 'object' && sides !== null

/** The names of the dice of a pack's own a roll uses, as written, each once. */
export function ownDiceOf(expression: DiceExpression): string[] {
  const names = expression.terms.flatMap((t) =>
    t.kind === 'dice' && isOwnDie(t.sides) ? [t.sides.die] : [],
  )
  return [...new Set(names)]
}

/**
 * The roll with each die of a pack's own given its faces, from the dice its packs declare.
 * A name `lookup` doesn't know is an error, as any other mistake in a roll.
 */
export function bindDice(expression: DiceExpression, lookup: DiceLookup): DiceExpression {
  if (!expression.terms.some((t) => t.kind === 'dice' && isOwnDie(t.sides))) return expression
  const terms = expression.terms.map((term) => {
    if (term.kind !== 'dice' || !isOwnDie(term.sides) || term.sides.faces) return term
    const found = lookup(term.sides.die)
    if (!found || found.faces.length === 0) {
      const at = expression.source.toLowerCase().indexOf(term.sides.die)
      throw new DiceSyntaxError(
        `Unknown die "${term.sides.die}"`,
        expression.source,
        Math.max(at, 0),
      )
    }
    return { ...term, sides: { die: found.id, faces: found.faces } }
  })
  return { ...expression, terms }
}

/** The faces of a die of a pack's own, once bound; an error if it isn't. */
export function facesOf(die: OwnDie): DieFace[] {
  if (!die.faces?.length) throw new Error(`The die "${die.die}" has no faces: bind it first`)
  return die.faces
}

/** How many of each mark the faces show (`{ eye: 1, tengwar: 2 }`). */
export function countMarks(faces: DieFace[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const face of faces) for (const mark of face.marks ?? []) out[mark] = (out[mark] ?? 0) + 1
  return out
}
