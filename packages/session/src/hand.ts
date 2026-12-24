import { bounds, isGivenDice, type GivenDice } from '@open-tabletop/dice'
import type { DrawnCard, WantedChoice, WantedDraw, WantedRoll } from '@open-tabletop/oracle-engine'
import type { Roller } from '@open-tabletop/variables'

/** A roll of the player's: its dice, what rolls them and, for an effect aimed at someone, whom. */
export type HandRoll = WantedRoll & { target?: string }

/**
 * What the player gave for each of their rolls, draws and choices, in order: a total, their
 * dice one by one (a roll with dice of a pack's own: `{ dice: [[11], [6, 3]] }`), a card, the
 * key of a row chosen, or `null` (a roll the computer's).
 */
export type Given = number | GivenDice | DrawnCard | string | null

/**
 * A roll the player hasn't given yet: the step stops there until they roll it. A draw from a
 * deck waits the same way (`draw`), its `roll` naming the deck alone; and a choice of a row of
 * a table chosen (`choice`), its `roll` naming the table.
 */
export class Wanted extends Error {
  constructor(
    readonly roll: HandRoll,
    readonly draw?: WantedDraw,
    readonly choice?: WantedChoice,
  ) {
    super(
      choice
        ? `Waiting for the player's choice in ${choice.table}`
        : draw
          ? `Waiting for the player's draw from ${draw.deck}`
          : `Waiting for the player's roll of ${roll.dice}`,
    )
  }
}

/**
 * Whether a roll has any chance in it: more than one total can come of it (`1d1`, a plain
 * number: none). One that can't be read is taken to have it.
 */
export function hasChance(dice: string): boolean {
  try {
    const { min, max } = bounds(dice)
    return min !== max
  } catch {
    return true
  }
}

/**
 * The player's rolls for one check (`rollWay`), in the order they're made: the totals given so
 * far (`null`, one the computer rolled), then, while the player rolls (`asks`), a stop at the
 * next one (`Wanted`); otherwise the computer rolls the rest (undefined). A roll without
 * chance (`hasChance`) is never the player's: it's not asked for, nor counted among theirs.
 */
export interface Hand {
  /** A roll: its total, or the player's dice one by one (`GivenDice`), or the computer's. */
  next(roll: HandRoll): number | GivenDice | undefined
  /**
   * A row of a table chosen: the one the player chose, or a stop at it (`Wanted`) when the
   * choice is theirs, or the computer's (undefined).
   */
  choice(choice: WantedChoice): string | undefined
  /** A draw from a deck: the card the player drew, or a stop at it (`Wanted`), or the computer's. */
  card(draw: WantedDraw): DrawnCard | undefined
  /** A copy going on from where this one is, to look ahead without using it. */
  fork(): Hand
}

export function handOf(
  given: readonly Given[],
  asks: boolean,
  from = 0,
  /**
   * Whether a choice is the player's to make (by who chooses, the table's `by`); absent, the
   * computer makes them all.
   */
  chooses?: (by: string | undefined) => boolean,
  /**
   * Whether a roll that says whose it is (`WantedRoll.by`: a foe's defence) is the player's;
   * absent, every roll is.
   */
  ours?: (by: string) => boolean,
): Hand {
  let at = from
  return {
    next(roll) {
      if (!hasChance(roll.dice)) return undefined
      // Somebody else's (a foe's), rolled by the computer: never asked, nor counted.
      if (roll.by !== undefined && ours && !ours(roll.by)) return undefined
      // A choice given after it: this roll was the computer's.
      if (typeof given[at] === 'string') return undefined
      if (at < given.length) {
        const total = given[at++]
        return typeof total === 'number' || isGivenDice(total) ? total : undefined
      }
      if (asks) throw new Wanted(roll)
      return undefined
    },
    card(draw) {
      // A deck with one card left has nothing to choose.
      if (draw.cards.length < 2 && draw.reversible === undefined) return undefined
      if (typeof given[at] === 'string') return undefined
      if (at < given.length) {
        const card = given[at++]
        return card !== null && typeof card === 'object' && !isGivenDice(card) ? card : undefined
      }
      if (asks) throw new Wanted({ dice: '', source: draw.deck }, draw)
      return undefined
    },
    choice(choice) {
      if (typeof given[at] === 'string') return given[at++] as string
      if (at < given.length || !chooses?.(choice.by)) return undefined
      throw new Wanted({ dice: '', source: choice.table }, undefined, choice)
    },
    fork: () => handOf(given, asks, at, chooses, ours),
  }
}

/**
 * The dice of effects read by the host (`'-{{1d3}}'` on whom a result aims at) from the
 * player's hand, else rolled by `otherwise`.
 */
export function handRoller(
  hand: Hand,
  roll: Omit<HandRoll, 'dice'>,
  otherwise: Roller | undefined,
): Roller {
  return (dice) => totalOf(hand.next({ ...roll, dice: dice.trim() })) ?? otherwise?.(dice)
}

/**
 * A roll given as a total, for what reads only totals (an effect's dice): dice given one by
 * one are only for rolls of the Oracle's, which read their faces; there, the computer's.
 */
export function totalOf(given: number | GivenDice | undefined): number | undefined {
  return typeof given === 'number' ? given : undefined
}
