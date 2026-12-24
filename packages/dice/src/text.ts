import { isOwnDie } from './own'
import type { DiceResult } from './types'

/**
 * A roll as one line of text, the same in any language: the expression, its total, each
 * die (`~3~` for one not kept) and the totals a roll mode didn't keep, e.g.
 * `2d6+1 → 8  [3, 4] +1` or `2d20kh1 → 17  [~5~, 17]  (9)`; what it was for first, when its
 * roller said (`Your attack: 1d100 → 84  [84]`).
 */
export function diceText(r: DiceResult): string {
  const parts = r.terms.map((term) =>
    term.kind === 'dice'
      ? `[${term.rolls
          .map((v, i) => {
            // An exploding die shows each face it rolled: `6+6+2`.
            // A die of a pack's own shows what's drawn on its face (`Eye`), else what it counts.
            const own =
              isOwnDie(term.sides) && term.faces ? term.sides.faces?.[term.faces[i] - 1] : undefined
            const die =
              term.chains?.[i] && term.chains[i].length > 1
                ? term.chains[i].join('+')
                : (own?.show ?? v)
            return term.kept.includes(i) ? die : `~${die}~`
          })
          .join(', ')}]`
      : `${term.sign < 0 ? '−' : '+'}${term.value}`,
  )
  // Rolls not kept (a roll mode); older histories kept a single one.
  const discarded = r.discarded === undefined ? [] : [r.discarded].flat()
  const others = discarded.length ? `  (${discarded.map((d) => d.total).join(', ')})` : ''
  const label = r.label ? `${r.label}: ` : ''
  return `${label}${r.expression} → ${r.total}  ${parts.join(' ')}${others}`
}
