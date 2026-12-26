import { randomInt, shuffled, type RandomSource } from '@open-tabletop/random'
import {
  buildPoints,
  buildProblems,
  buildRange,
  buildSpent,
  buildsOf,
  choiceCount,
  nextStepCost,
  placeArray,
  rollsAtStart,
  type BuildArranged,
  type ItemChoice,
  type Sheet,
} from './index'

/**
 * One step of making a character, in the order it's made (docs/BACKLOG.md, _A character made
 * step by step_): its name, each of its sheet's builds (`build`: the array arranged, the points spread), the
 * values it rolls as it starts, each of its sheet's `tables` and each of its `items.choose`.
 */
export type CreationStep =
  | { kind: 'name' }
  | { kind: 'build'; at: number }
  | { kind: 'rolls'; values: string[] }
  | { kind: 'table'; id: string }
  | { kind: 'choose'; id: string }
  | { kind: 'write'; id: string }

/** The values of a sheet whose start is dice, in the sheet's order. */
export function rolledAtStart(sheet: Sheet): string[] {
  return Object.entries(sheet.values).flatMap(([id, v]) => (rollsAtStart(v.default) ? [id] : []))
}

/**
 * The steps of making a character of a sheet, from what the sheet asks: a name, its builds,
 * its rolls, each table it rolls, each choice among the catalogues, then what it writes
 * (`texts`), in the sheet's order
 * (a table or a choice may be asked only after what the steps before decided: its `when`).
 * A sheet that asks nothing but a name has that step alone.
 */
export function creationSteps(sheet: Sheet): CreationStep[] {
  const rolls = rolledAtStart(sheet)
  const usual: CreationStep[] = [
    { kind: 'name' },
    ...buildsOf(sheet).map((_, at) => ({ kind: 'build' as const, at })),
    ...(rolls.length ? [{ kind: 'rolls' as const, values: rolls }] : []),
    ...Object.keys(sheet.tables ?? {}).map((id) => ({ kind: 'table' as const, id })),
    ...Object.keys(sheet.items?.choose ?? {}).map((id) => ({ kind: 'choose' as const, id })),
    ...Object.keys(sheet.texts ?? {}).map((id) => ({ kind: 'write' as const, id })),
  ]
  if (!sheet.order) return usual
  // Those the sheet orders first, as it orders them; the rest after, as usual.
  const refs = usual.map((s) => stepRefs(sheet, s))
  const first = sheet.order.flatMap((ref) => {
    const at = refs.findIndex((r) => r.includes(ref))
    return at >= 0 ? [at] : []
  })
  const ordered = [...new Set(first)]
  return [...ordered.map((at) => usual[at]!), ...usual.filter((_, at) => !ordered.includes(at))]
}

/**
 * The names a sheet's `order` knows a step by: `name`, `rolls`, `build.<id>` (or its place in
 * the list, `build.0`; `build` for a sheet's only one), `tables.<id>`, `items.choose.<id>`,
 * `texts.<id>`.
 */
export function stepRefs(sheet: Sheet, step: CreationStep): string[] {
  if (step.kind === 'name' || step.kind === 'rolls') return [step.kind]
  if (step.kind === 'table') return [`tables.${step.id}`]
  if (step.kind === 'choose') return [`items.choose.${step.id}`]
  if (step.kind === 'write') return [`texts.${step.id}`]
  const id = buildsOf(sheet)[step.at]?.id
  return [
    ...(Array.isArray(sheet.build) ? [] : ['build']),
    `build.${step.at}`,
    ...(id !== undefined ? [`build.${id}`] : []),
  ]
}

/**
 * The builds of a sheet asked after a table, a choice or a text (its `order`), or only when
 * something holds (`when` / `unless`): they start from the values the steps before them made,
 * so their values are given at their step, not first (and not at all when it isn't asked).
 */
export function lateBuilds(sheet: Sheet): number[] {
  const steps = creationSteps(sheet)
  const firstOther = sheet.order
    ? steps.findIndex((s) => s.kind === 'table' || s.kind === 'choose' || s.kind === 'write')
    : -1
  const all = buildsOf(sheet)
  return steps.flatMap((s, i) =>
    s.kind === 'build' &&
    ((firstOther >= 0 && i > firstOther) ||
      all[s.at]?.when !== undefined ||
      all[s.at]?.unless !== undefined)
      ? [s.at]
      : [],
  )
}

/**
 * One of a sheet's builds at random (`at`; the first by default), right for the sheet: the
 * array's numbers dealt among its values in a random order, then its points given one at a
 * time to a value that may still take one, none past its most. Undefined for a sheet without it.
 */
export function randomBuild(
  sheet: Sheet,
  random: RandomSource,
  at = 0,
  /** Where its values stand once the steps before it made them (a build asked late). */
  starts?: Readonly<Record<string, number>>,
): { values: Record<string, number>; arranged: BuildArranged } | undefined {
  const b = buildsOf(sheet)[at]
  if (!b) return undefined
  const arranged = placeArray(b, shuffled(random, b.values)) ?? {}
  let values = Object.fromEntries(
    b.values.map((id) => [id, buildRange(sheet, id, arranged, starts).start] as const),
  )
  const points = buildPoints(sheet, b, starts)
  for (let spent = 0; (spent = buildSpent(sheet, b, values, arranged, starts)) < points;) {
    // Those that may go a step higher with the points left (what it costs, `cost`).
    const open = b.values.filter(
      (id) => nextStepCost(sheet, b, id, values[id]!, arranged, starts) <= points - spent,
    )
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
