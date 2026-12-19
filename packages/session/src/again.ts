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
  /**
   * Other rolls of the same check rolled again with it (`reroll: { dice: chosen }`: any dice
   * of one check, an action die and a challenge die), each by its number and its dice.
   */
  with?: DicePicked[]
}

/** The dice picked of one of a check's rolls, by its number (`DiceResult.n`). */
export interface DicePicked {
  roll: number
  /** From 0, in the order they're drawn; absent, all of them. */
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
  /** The definition it was rolled on (`pack/id`), its tags and the entry it came out on, and the check's event. */
  source: string
  tags?: string[]
  entry?: string
  event?: string
  /** The member it was rolled for (whose turn, or who acted), if anybody's. */
  who?: string
  /** Rolled with the player's own dice, the total given. */
  byHand: boolean
  /** What its roll was rolled against and how it came out, if the table says. */
  against?: RolledNode['against']
  /** What the check's result set (its row's values). */
  value?: Record<string, unknown>
  /** How many times it was rolled again already in this step (`roll.again`). */
  again: number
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
  // Each roll rolled again so far (its `ROLLED_AGAIN` lines name it), by check and number.
  const again = new Map<string, number>()
  for (const e of lines) {
    if (e.code !== 'ROLLED_AGAIN' || typeof e.data?.check !== 'string') continue
    const rolled = [e.data.roll, ...((e.data.also as unknown[] | undefined) ?? [])]
    for (const n of rolled) {
      const key = `${e.data.check}#${String(n)}`
      again.set(key, (again.get(key) ?? 0) + 1)
    }
  }
  for (const line of lines) {
    if (line.code !== 'ROLLED' || typeof line.data?.seed !== 'string') continue
    const check = line.data.seed
    const nodes = (line.data.rolls ?? []) as RolledNode[]
    const result = lines.find(
      (e) =>
        e.code === 'ORACLE_RESULT' && e.data?.seed === check && lineNumber(e) > lineNumber(line),
    )
    const value = result?.data?.value as Record<string, unknown> | undefined
    const whose = typeof line.data.who === 'string' ? line.data.who : undefined
    const event = typeof line.data.check === 'string' ? line.data.check : undefined
    const all = nodes.flatMap((node) =>
      (node.results ?? []).map((r) => ({ node, r })).filter(({ r }) => r.n !== undefined),
    )
    // Of those given by hand, only the last one, when this step is the one that took it.
    const lastHand = answered.has(check) ? all.findLast(({ r }) => r.byHand)?.r : undefined
    for (const { node, r } of all) {
      // A preset roll (`preset:`) wasn't rolled: nothing to roll again.
      if (r.preset || (r.byHand && r !== lastHand)) continue
      out.push({
        line: line.id,
        check,
        roll: r.n!,
        result: r,
        source: node.source,
        ...(node.tags && { tags: node.tags }),
        ...(node.entry !== undefined && { entry: node.entry }),
        ...(event !== undefined && { event }),
        // Whose its own field says (a defence rolled by the one attacked), else the check's.
        ...((r.by || whose) && { who: r.by || whose }),
        byHand: !!r.byHand,
        ...(node.against && node.depth === 0 && { against: node.against }),
        ...(value && { value }),
        again: again.get(`${check}#${String(r.n)}`) ?? 0,
      })
    }
  }
  return out
}

/**
 * A roll as a `reroll:` step's `when` / `unless` read it: `roll.table` (what was rolled), its
 * `roll.tags` and `roll.entry` (the row it came out on),
 * `roll.check` (the check's event), `roll.total`, `roll.dice`, `roll.label`, `roll.field` (the
 * generator's field that rolled it), `roll.who` (whose its field says, else the check's),
 * `roll.success` and `roll.margin` (when the table says what it's rolled against), and
 * `roll.result.*` (what the check's result set) and `roll.again` (how many times it was
 * rolled again already).
 */
export function rollFacts(roll: StepRoll): Record<string, unknown> {
  const against = roll.against
  return {
    table: roll.source,
    tags: roll.tags ?? [],
    ...(roll.entry !== undefined && { entry: roll.entry }),
    ...(roll.event !== undefined && { check: roll.event }),
    total: roll.result.total,
    dice: roll.result.expression,
    ...(roll.result.label !== undefined && { label: roll.result.label }),
    ...(roll.result.field !== undefined && { field: roll.result.field }),
    ...(roll.who !== undefined && { who: roll.who }),
    byHand: roll.byHand,
    ...(against && { success: against.success, margin: against.margin }),
    result: roll.value ?? {},
    again: roll.again,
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
