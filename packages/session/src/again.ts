import type { DiceResult } from '@open-tabletop/dice'
import type { ResolveOptions } from '@open-tabletop/oracle-engine'
import type { JournalEntry, SessionState } from './index'
import type { RolledNode } from './journal'

/**
 * Rolling again (an action's `reroll:` step, docs/rerolls.md): a host that keeps its steps
 * plays its last step again from where it began, every roll as it came but the one rolled
 * again. For that, it gives the checks of a step it plays their randomness (`StepRolls`), each
 * by its seed and each of its rolls by its number: what it drew is kept, and given back as
 * the step is played again.
 */

/** One of a step's rolls rolled again: which, and which of its dice. */
export interface RollAgain {
  /** The check whose roll it is, by its seed (its `ROLLED` line's `seed`). */
  check: string
  /** Which of the check's rolls, by its number (`DiceResult.n`). */
  roll: number
  /** Which of its dice (from 0, in the order they're drawn); absent, all of them. */
  dice?: number[]
}

/** The randomness of the checks of a step played by a host that keeps its steps. */
export interface StepRolls {
  /** What a check rolls with, by its seed: its randomness and each of its rolls'. */
  check: (seed: string) => Pick<ResolveOptions, 'random' | 'rolling'>
  /** Whether a check's roll is rolled again now (what was foreseen of it is rolled anew). */
  again: (seed: string) => boolean
}

/** A roll of the last step, as `reroll:` steps read it (`roll.*`) and the player picks it. */
export interface StepRoll {
  /** Its journal line (`ROLLED`) and the check's seed. */
  line: string
  check: string
  /** Its number in the check's roll (`DiceResult.n`), and the roll itself. */
  roll: number
  result: DiceResult
  /** The definition it was rolled on (`pack/id`), and the check's event. */
  source: string
  event?: string
  /** The member it was rolled for (whose turn, or who acted), if anybody's. */
  who?: string
  /** Rolled with the player's own dice, the total given. */
  byHand: boolean
  /** What its roll was rolled against and how it came out, if the table says. */
  against?: RolledNode['against']
  /** What the check's result set (its row's values). */
  value?: Record<string, unknown>
}

/** The number of a journal line (`j12` → 12). */
const lineNumber = (e: Pick<JournalEntry, 'id'>) => Number(e.id.slice(1))

/**
 * The rolls of a trip's last step: those of its journal's lines from `since` (the number of
 * its first line) that a host can roll again (each check's, with its seed). A roll the player
 * gave by hand is only the last one they gave, while the step answered it (`answered`: the
 * seeds of the checks it waited for).
 */
export function stepRolls(
  session: Pick<SessionState, 'journal'>,
  since: number,
  answered: ReadonlySet<string> = new Set(),
): StepRoll[] {
  const lines = session.journal.filter((e) => lineNumber(e) >= since)
  const out: StepRoll[] = []
  for (const line of lines) {
    if (line.code !== 'ROLLED' || typeof line.data?.seed !== 'string') continue
    const check = line.data.seed
    const nodes = (line.data.rolls ?? []) as RolledNode[]
    const result = lines.find(
      (e) =>
        e.code === 'ORACLE_RESULT' && e.data?.seed === check && lineNumber(e) > lineNumber(line),
    )
    const value = result?.data?.value as Record<string, unknown> | undefined
    const who = typeof line.data.who === 'string' ? line.data.who : undefined
    const event = typeof line.data.check === 'string' ? line.data.check : undefined
    const all = nodes.flatMap((node) =>
      (node.results ?? []).map((r) => ({ node, r })).filter(({ r }) => r.n !== undefined),
    )
    // Of those given by hand, only the last one, when this step is the one that took it.
    const lastHand = answered.has(check) ? all.findLast(({ r }) => r.byHand)?.r : undefined
    for (const { node, r } of all) {
      if (r.byHand && r !== lastHand) continue
      out.push({
        line: line.id,
        check,
        roll: r.n!,
        result: r,
        source: node.source,
        ...(event !== undefined && { event }),
        ...(who !== undefined && { who }),
        byHand: !!r.byHand,
        ...(node.against && node.depth === 0 && { against: node.against }),
        ...(value && { value }),
      })
    }
  }
  return out
}

/**
 * A roll as a `reroll:` step's `when` / `unless` read it: `roll.table` (what was rolled),
 * `roll.check` (the check's event), `roll.total`, `roll.dice`, `roll.label`, `roll.who`,
 * `roll.success` and `roll.margin` (when the table says what it's rolled against), and
 * `roll.result.*` (what the check's result set).
 */
export function rollFacts(roll: StepRoll): Record<string, unknown> {
  const against = roll.against
  return {
    table: roll.source,
    ...(roll.event !== undefined && { check: roll.event }),
    total: roll.result.total,
    dice: roll.result.expression,
    ...(roll.result.label !== undefined && { label: roll.result.label }),
    ...(roll.who !== undefined && { who: roll.who }),
    byHand: roll.byHand,
    ...(against && { success: against.success, margin: against.margin }),
    result: roll.value ?? {},
  }
}

/** A roll's dice, in the order they're drawn (`RollAgain.dice`), when each is one draw. */
export function rollDice(result: DiceResult): number[] | undefined {
  if (result.byHand || result.discarded?.length) return undefined
  const faces: number[] = []
  for (const term of result.terms) {
    if (term.kind !== 'dice') continue
    // An exploding die or a d66 draws more than once: the roll is rolled again whole.
    if (term.chains || term.sides === 'd66') return undefined
    faces.push(...term.rolls)
  }
  return faces
}
