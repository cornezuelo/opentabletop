/**
 * Declarative conditions over plain context objects, safe for third-party packs
 * (nothing is ever evaluated as code).
 *
 *   { terrain: forest }                          equality
 *   { terrain: [forest, swamp] }                 membership
 *   { danger: { gte: 4 }, season: { not: winter } }
 *   { 'party.stats.pre': { gt: 0 } }             dotted paths
 *   { any: [{ weather: storm }, { lost: true }] }  all / any / not
 *   { danger: { gt: '{{party.stats.stealth}}' } }  a variable: another value of the context
 *   { party.stats.str: { gte: '{{1d20}}' } }       a roll
 *
 * Array context values (e.g. tags) match when they contain the expected value. A value
 * written as a whole `{{…}}` is a variable (the context's value with that name) or a roll
 * (dice, rolled by the `roller` the caller gives: see `@open-tabletop/variables`); a text
 * with some inside (`'help-{{params.move}}'`) reads with each written in its place.
 */
import {
  evaluate as evaluateValue,
  lookupIn,
  resolvePath,
  variableOf,
  type Roller,
} from '@open-tabletop/variables'

export { resolvePath }

export type Primitive = string | number | boolean | null

export interface Comparison {
  eq?: Primitive
  not?: Primitive | Primitive[]
  in?: Primitive[]
  /** A number, or a variable or roll (`'{{party.stats.stealth}}'`, `'{{1d20}}'`). */
  gt?: number | string
  gte?: number | string
  lt?: number | string
  lte?: number | string
  exists?: boolean
}

export type Matcher = Primitive | Primitive[] | Comparison

export type Condition =
  { all: Condition[] } | { any: Condition[] } | { not: Condition } | { [path: string]: Matcher }

const COMPARISON_KEYS = new Set(['eq', 'not', 'in', 'gt', 'gte', 'lt', 'lte', 'exists'])
const MAX_DEPTH = 32

export interface MatchOptions {
  /**
   * Rolls the dice a condition names (`'{{1d20}}'`); without it a roll reads nothing, and
   * never holds. Engines give one that rolls once per moment (`momentRoller`).
   */
  roller?: Roller
}

export function matches(
  condition: Condition | undefined,
  context: Record<string, unknown>,
  options: MatchOptions = {},
): boolean {
  return condition === undefined || evaluate(condition, context, options.roller, 0)
}

function evaluate(
  condition: Condition,
  context: Record<string, unknown>,
  roller: Roller | undefined,
  depth: number,
): boolean {
  if (depth > MAX_DEPTH) return false
  const inner = (c: Condition) => evaluate(c, context, roller, depth + 1)
  // Every key holds together: `all` / `any` / `not` beside values (`{ tags: market, any:
  // […] }`) are one more of them.
  return Object.entries(condition).every(([key, value]) => {
    if (key === 'all' && Array.isArray(value)) return (value as Condition[]).every(inner)
    if (key === 'any' && Array.isArray(value)) return (value as Condition[]).some(inner)
    if (key === 'not' && isObject(value) && !isComparison(value)) return !inner(value as Condition)
    return matchValue(resolvePath(context, key), value as Matcher, context, roller)
  })
}

/**
 * A written value as the condition means it: a whole variable or roll (`'{{…}}'`) reads
 * what it names, a text with some inside reads with each written in its place
 * (`'help-{{params.move}}'` → `help-strike`), anything else is itself.
 */
export function valueOf(
  written: unknown,
  context: Record<string, unknown>,
  roller?: Roller,
): unknown {
  return evaluateValue(written, lookupIn(context, roller))
}

/** A number, or a text that is one (`'2'`, `'-1.5'`); else undefined. */
function asNumber(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isNaN(v) ? undefined : v
  if (typeof v === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(v)) return Number(v)
  return undefined
}

function matchValue(
  valueIn: unknown,
  matcher: Matcher,
  context: Record<string, unknown>,
  roller: Roller | undefined,
): boolean {
  const is = (expected: unknown) => equals(valueIn, valueOf(expected, context, roller))
  if (Array.isArray(matcher)) return matcher.some(is)
  if (!isObject(matcher)) return is(matcher)
  const c = matcher as Comparison
  if (c.exists !== undefined && (valueIn !== undefined && valueIn !== null) !== c.exists)
    return false
  if ('eq' in c && !is(c.eq)) return false
  if ('not' in c) {
    const excluded = Array.isArray(c.not) ? c.not : [c.not!]
    if (excluded.some(is)) return false
  }
  if (c.in && !c.in.some(is)) return false
  const numeric = ['gt', 'gte', 'lt', 'lte'].some((k) => k in c)
  if (numeric) {
    // A number written as text (a choice's id, `'2'`, kept by a step) compares as one;
    // anything else that isn't a number never compares.
    const value = asNumber(valueIn)
    if (value === undefined) return false
    const bound = (written: unknown) => asNumber(valueOf(written, context, roller))
    for (const [op, holds] of [
      ['gt', (b: number) => value > b],
      ['gte', (b: number) => value >= b],
      ['lt', (b: number) => value < b],
      ['lte', (b: number) => value <= b],
    ] as const) {
      if (!(op in c) || c[op] === undefined) continue
      const b = bound(c[op])
      if (b === undefined || !holds(b)) return false
    }
  }
  return true
}

/**
 * Equality, where an array context value matches if it contains the expected value, a map
 * (`place.connections`, by kind) if it has the expected key, and an expected list (a
 * reference to one) if it holds the value.
 */
function equals(value: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) return expected.some((e) => equals(value, e))
  if (Array.isArray(value)) return value.some((v) => v === expected)
  if (isObject(value)) return typeof expected === 'string' && Object.hasOwn(value, expected)
  return value === expected
}

/** An operator of a pair: what it asks of the value it reads. */
export type Operator = 'eq' | 'in' | 'not' | 'gt' | 'gte' | 'lt' | 'lte' | 'exists'

/**
 * One pair of a condition that made it fail, for telling a player why: the value it read
 * at `path` (undefined: nothing there), and what it asked (`op` and the value asked, its
 * variables and rolls read). `negated`: the pair held but mustn't (inside a `not`, or an
 * `unless`).
 */
export interface FailedPair {
  path: string
  value: unknown
  op: Operator
  asked: unknown
  negated?: boolean
  /**
   * The branches of one `any` that all failed, numbered alike: any one of them would have
   * done (said "… or …", not as if all were needed).
   */
  either?: number
}

/**
 * Why a condition doesn't hold: the pairs that failed (every failing branch of an `any`;
 * of a `not`, the pairs inside it that held). Empty when it holds. The same rolls as
 * `matches`, from the same `roller`.
 */
export function explain(
  condition: Condition | undefined,
  context: Record<string, unknown>,
  options: MatchOptions = {},
): FailedPair[] {
  if (condition === undefined) return []
  const anys = { next: 0 }
  return reasons(condition, context, options.roller, false, 0, anys)
}

/**
 * The pairs that make `condition` come out as it shouldn't: with `negated` false, those
 * that fail it; with `negated` true (under a `not`), those that make it hold.
 */
function reasons(
  condition: Condition,
  context: Record<string, unknown>,
  roller: Roller | undefined,
  negated: boolean,
  depth: number,
  anys: { next: number },
): FailedPair[] {
  if (depth > MAX_DEPTH) return []
  const holds = evaluate(condition, context, roller, depth)
  if (holds !== negated) return []
  const inner = (c: Condition, flip = false) =>
    reasons(c, context, roller, flip ? !negated : negated, depth + 1, anys)
  const out: FailedPair[] = []
  for (const [key, value] of Object.entries(condition)) {
    const part = { [key]: value } as Condition
    // A key that does what the whole should: not a reason.
    if (evaluate(part, context, roller, depth + 1) !== negated) continue
    if ((key === 'all' || key === 'any') && Array.isArray(value)) {
      const pairs = (value as Condition[]).flatMap((c) => inner(c))
      // An `any` failing: each of its branches would have done (under a `not`, an `all`).
      const either = (key === 'any') !== negated && pairs.length > 1 ? ++anys.next : undefined
      out.push(...pairs.map((p) => (either && p.either === undefined ? { ...p, either } : p)))
      continue
    }
    if (key === 'not' && isObject(value) && !isComparison(value)) {
      out.push(...inner(value as Condition, true))
      continue
    }
    const read = resolvePath(context, key)
    const [op, asked] = askedOf(value as Matcher, read, context, roller, negated)
    out.push({ path: key, value: read, op, asked, ...(negated && { negated: true }) })
  }
  return out
}

/**
 * The operator of a pair that decided it, with what it asked: the first that failed (or,
 * negated, the first that held); a plain value is `eq`, a list `in`.
 */
function askedOf(
  matcher: Matcher,
  value: unknown,
  context: Record<string, unknown>,
  roller: Roller | undefined,
  negated: boolean,
): [Operator, unknown] {
  const read = (written: unknown) =>
    Array.isArray(written)
      ? written.map((w) => valueOf(w, context, roller))
      : valueOf(written, context, roller)
  if (Array.isArray(matcher)) return ['in', read(matcher)]
  if (!isObject(matcher)) return ['eq', read(matcher)]
  const ops = Object.keys(matcher).filter((k) => COMPARISON_KEYS.has(k)) as Operator[]
  const decided = ops.find(
    (op) =>
      matchValue(value, { [op]: (matcher as Comparison)[op] } as Matcher, context, roller) ===
      negated,
  )
  const op = decided ?? ops[0]
  return [op, read((matcher as Comparison)[op as keyof Comparison])]
}

/** Structural validation for pack loading. Returns human-readable problems (empty = valid). */
export function validateCondition(condition: unknown, at = 'when'): string[] {
  return check(condition, at, 0)
}

function check(condition: unknown, at: string, depth: number): string[] {
  if (depth > MAX_DEPTH) return [`${at}: nested too deeply`]
  if (!isObject(condition)) return [`${at}: must be an object`]
  const entries = Object.entries(condition)
  if (entries.length === 0) return [`${at}: is empty`]
  const errors: string[] = []
  for (const [key, value] of entries) {
    if (key === 'all' || key === 'any') {
      if (!Array.isArray(value) || value.length === 0)
        errors.push(`${at}.${key}: must be a non-empty list`)
      else value.forEach((c, i) => errors.push(...check(c, `${at}.${key}[${i}]`, depth + 1)))
    } else if (key === 'not' && isObject(value) && !isComparison(value)) {
      errors.push(...check(value, `${at}.not`, depth + 1))
    } else {
      errors.push(...checkMatcher(value, `${at}.${key}`))
    }
  }
  return errors
}

function checkMatcher(matcher: unknown, at: string): string[] {
  if (isPrimitive(matcher)) return []
  if (Array.isArray(matcher))
    return matcher.every(isPrimitive) ? [] : [`${at}: lists may only contain plain values`]
  if (!isObject(matcher)) return [`${at}: unsupported value`]
  const errors: string[] = []
  for (const [op, value] of Object.entries(matcher)) {
    if (!COMPARISON_KEYS.has(op)) errors.push(`${at}: unknown operator "${op}"`)
    else if (
      ['gt', 'gte', 'lt', 'lte'].includes(op) &&
      typeof value !== 'number' &&
      variableOf(value) === undefined
    )
      errors.push(`${at}.${op}: must be a number, or a variable or roll in {{…}}`)
    else if (op === 'in' && !(Array.isArray(value) && value.every(isPrimitive)))
      errors.push(`${at}.in: must be a list of plain values`)
    else if (op === 'exists' && typeof value !== 'boolean')
      errors.push(`${at}.exists: must be true or false`)
  }
  return errors
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isComparison(value: unknown): boolean {
  return (
    isObject(value) &&
    Object.keys(value).length > 0 &&
    Object.keys(value).every((k) => COMPARISON_KEYS.has(k))
  )
}

function isPrimitive(value: unknown): value is Primitive {
  return value === null || ['string', 'number', 'boolean'].includes(typeof value)
}
