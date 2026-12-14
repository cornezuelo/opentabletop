import { randomInt, shuffled, type RandomSource } from '@open-tabletop/random'
import {
  arrangeBuild,
  buildProblems,
  buildRange,
  buildSpent,
  choiceCount,
  rollsAtStart,
  type BuildArranged,
  type ItemChoice,
  type Sheet,
} from './index'

/**
 * One step of making a character, in the order it's made (docs/BACKLOG.md, _A character made
 * step by step_): its name, its sheet's `build` (the array arranged, the points spread), the
 * values it rolls as it starts, each of its sheet's `tables` and each of its `items.choose`.
 */
export type CreationStep =
  | { kind: 'name' }
  | { kind: 'build' }
  | { kind: 'rolls'; values: string[] }
  | { kind: 'table'; id: string }
  | { kind: 'choose'; id: string }

/** The values of a sheet whose start is dice, in the sheet's order. */
export function rolledAtStart(sheet: Sheet): string[] {
  return Object.entries(sheet.values).flatMap(([id, v]) => (rollsAtStart(v.default) ? [id] : []))
}

/**
 * The steps of making a character of a sheet, from what the sheet asks: a name, its build,
 * its rolls, each table it rolls, then each choice among the catalogues, in the sheet's order
 * (a table or a choice may be asked only after what the steps before decided: its `when`).
 * A sheet that asks nothing but a name has that step alone.
 */
export function creationSteps(sheet: Sheet): CreationStep[] {
  const rolls = rolledAtStart(sheet)
  return [
    { kind: 'name' },
    ...(sheet.build ? [{ kind: 'build' as const }] : []),
    ...(rolls.length ? [{ kind: 'rolls' as const, values: rolls }] : []),
    ...Object.keys(sheet.tables ?? {}).map((id) => ({ kind: 'table' as const, id })),
    ...Object.keys(sheet.items?.choose ?? {}).map((id) => ({ kind: 'choose' as const, id })),
  ]
}

/**
 * A build at random that's right for the sheet: the array's numbers dealt among its values
 * in a random order, then its points given one at a time to a value that may still take one,
 * none past its most. Undefined for a sheet without `build`.
 */
export function randomBuild(
  sheet: Sheet,
  random: RandomSource,
): { values: Record<string, number>; arranged: BuildArranged } | undefined {
  const b = sheet.build
  if (!b) return undefined
  let arranged: BuildArranged = {}
  let values: Record<string, number> = {}
  const order = shuffled(random, b.values)
  ;(b.array ?? []).forEach((n, i) => {
    const id = order[i]
    if (id !== undefined) ({ arranged, values } = arrangeBuild(sheet, arranged, values, id, n))
  })
  for (const id of b.values) values[id] ??= buildRange(sheet, id, arranged).start
  const points = b.points ?? 0
  while (buildSpent(sheet, values, arranged) < points) {
    const open = b.values.filter((id) => {
      const { max } = buildRange(sheet, id, arranged)
      return max === undefined || values[id]! < max
    })
    if (!open.length) break
    const id = open[randomInt(random, 0, open.length - 1)]!
    values = { ...values, [id]: values[id]! + 1 }
  }
  return { values, arranged }
}

/** Whether a build at random came out right (it always should; a sheet asking the impossible may not). */
export const buildDone = (
  sheet: Sheet,
  built: { values: Record<string, number>; arranged: BuildArranged },
): boolean => buildProblems(sheet, built.values, built.arranged).length === 0

/**
 * What a choice that buys (`buy`) takes at random: an entry it can still pay for, again and
 * again, until nothing more is paid for, its `count` is reached, or a dozen things are bought.
 */
export function randomPurchase(
  choice: ItemChoice,
  entries: readonly string[],
  budget: number,
  price: (entry: string) => number,
  random: RandomSource,
): string[] {
  const out: string[] = []
  let left = budget
  const most = choice.count ?? 12
  while (out.length < most) {
    const can = entries.filter((e) => price(e) <= left)
    if (!can.length) break
    const entry = can[randomInt(random, 0, can.length - 1)]!
    out.push(entry)
    left -= price(entry)
    // Free ones end it, or it would go on to its most.
    if (price(entry) <= 0 && can.every((e) => price(e) <= 0)) break
  }
  return out
}

/** What a choice among a catalogue takes at random: as many as it takes of those it offers. */
export function randomChoice(
  choice: ItemChoice,
  entries: readonly string[],
  random: RandomSource,
): string[] {
  return shuffled(random, entries).slice(0, choiceCount(choice))
}
