import { validateCondition, type Condition } from '@open-tabletop/conditions'
import {
  bindDice,
  parseDice,
  possibleTotals,
  type AgainstOp,
  type DiceExpression,
  type DiceLookup,
} from '@open-tabletop/dice'
import {
  diceSchema,
  rollModesSchema,
  type CardDef,
  type Definition,
  type Entry,
  type Manifest,
  type Overlay,
} from '../definitions/schema'
import { imageUrl, type Diagnostic, type LoadedPack } from '../loader/load'
import {
  dynamicKind,
  findRef,
  isDynamicRef,
  refProblem,
  ROLLABLE_KINDS,
  type RefScope,
} from './refs'
import { foldSystemTexts } from './systemTexts'

export interface Ref {
  kind: 'table' | 'generator' | 'deck'
  /** Resolved full id (`pack/id`), or the reference as written for dynamic ones. */
  target: string
  dynamic: boolean
}

export interface CompiledEntry {
  /** Explicit entry id, or its index. Used for translations and once/max state. */
  key: string
  explicitId: boolean
  min?: number
  max?: number
  weight: number
  when?: Condition
  result?: string
  ref?: Ref
  set?: Record<string, unknown>
  /** Changes to declared values (`party.stats.morale: -1`), applied by the host. */
  effects?: Record<string, number | string>
  /** Comes up as `pause: true` in the result: the host stops to let the player act. */
  pause?: boolean
  /**
   * Comes up as `notable` in the result: the host shows it up front (`true`), or not even
   * what it sets off (`false`).
   */
  notable?: boolean
  /** Max times it may come up per session (once = 1). */
  limit?: number
  /** Its own list rolled that many more times, repeats rolled anew unless `repeats`. */
  again?: { times: number; repeats: boolean }
}

/** What a list is rolled against (`against:`): a number, or a template read when rolled. */
export interface Against {
  op: AgainstOp
  value: number | string
}

export interface EntryList {
  roll?: string
  /** Pre-parsed roll when it has no templates. */
  parsedRoll?: DiceExpression
  /** The number its roll is compared with; its entries need no range then. */
  against?: Against
  entries: CompiledEntry[]
}

interface Base {
  id: string // full id: pack/id
  localId: string
  pack: string
  file: string
  name?: string
  description?: string
  tags: string[]
}

/** Text in one or several languages. */
export type LocalizedText = string | Record<string, string>

/** A system's way of rolling (`kind: roll-modes`): the roll made `repeat` times, one kept. */
export interface RollMode {
  /** Full id: `pack/mode`. */
  id: string
  pack: string
  localId: string
  name?: LocalizedText
  description?: LocalizedText
  /** The whole roll made this many times. */
  repeat?: number
  /** Or this many more dice rolled, as many as before kept. */
  extra?: number
  /** Or a percentile die's tens and units swapped, when that's the total kept. */
  swap?: true
  keep: 'highest' | 'lowest' | 'middle'
  /** Full ids of the modes it cancels out with. */
  cancels: string[]
  /** When it applies by itself to every roll, whoever rolls read as `roller`. */
  when?: Condition
  /** Unless this holds. */
  unless?: Condition
}

/** A die of a pack's own (`kind: dice`), rolled as `2d(dice.feat)kh1`: its faces in order. */
export interface OwnDieDef {
  /** Full id: `pack/die`. */
  id: string
  pack: string
  localId: string
  name?: LocalizedText
  description?: LocalizedText
  tags: string[]
  /** Every face, from face 1: what it counts, its marks, what's drawn, its name. */
  faces: {
    value: number
    marks?: string[]
    show?: string
    name?: LocalizedText
  }[]
}

/** How a table or oracle may be rolled: modes offered by hand, and modes that apply alone. */
export interface WithRollModes {
  /** Full ids of the modes offered when rolling by hand, in order. */
  modes: string[]
  /** Full mode id → when it applies by itself. */
  modeWhen: Record<string, Condition>
  /** Full mode id → when it doesn't apply by itself (otherwise it does, unless in `modeWhen`). */
  modeUnless: Record<string, Condition>
}

export interface CompiledTable extends Base, EntryList, WithRollModes {
  kind: 'table'
  clamp: boolean
  onExhausted: 'reroll' | 'next' | 'none'
  /** Chosen by the player instead of rolled (the schema's `choose`). */
  choose?: { by?: string; score?: string }
  /** Whose roll it is, read as it's rolled (`'{{who}}'`). */
  by?: string
}

export interface CompiledOracle extends Base, WithRollModes {
  kind: 'oracle'
  inputs: Record<
    string,
    { options: string[]; default?: string; label?: string; labels?: Record<string, string> }
  >
  clamp: boolean
  onExhausted: 'reroll' | 'next' | 'none'
  variants: Record<string, EntryList>
}

export interface CompiledField {
  name: string
  kind: 'table' | 'generator' | 'deck' | 'roll' | 'value'
  ref?: Ref
  /** A deck field: all its cards go back and it's shuffled before this draw. */
  shuffle?: boolean
  roll?: string
  parsedRoll?: DiceExpression
  /** A rolled field's roll modes that apply by themselves (as a table's). */
  modeWhen?: Record<string, Condition>
  modeUnless?: Record<string, Condition>
  /** A rolled field's label, shown as it's asked and beside its dice. */
  label?: string
  /** A rolled field's roller (`'{{foe}}'`), read as it's rolled. */
  by?: string
  /** A rolled field's preset (`'{{params.die}}'`): when it reads a number, not rolled. */
  preset?: string
  value?: unknown
  when?: Condition
  context?: Record<string, unknown>
  /** The list it's rolled for each of, and the name each one is read by. */
  each?: string
  as?: string
  /** Its card's place in a spread, `[column, row]`, and whether it lies across. */
  at?: [number, number]
  across?: boolean
}

export interface CompiledGenerator extends Base {
  kind: 'generator'
  fields: CompiledField[]
  template?: string
}

type FaceDef = NonNullable<CardDef['face']>

/** How a card looks (a deck's face with the card's own on it); see the schema's `cardFace`. */
export interface CardFace {
  image?: string
  corner?: string
  symbol?: string
  icon?: string
  pips?: [number, number]
  ink?: string
  turned?: Condition
}

export interface CompiledCard {
  face?: CardFace
  key: string
  count: number
  result?: string
  /** Its text when it comes out reversed. */
  reversed?: string
  ref?: Ref
  set?: Record<string, unknown>
  effects?: Record<string, number | string>
  pause?: boolean
  notable?: boolean
}

export interface CompiledDeck extends Base {
  kind: 'deck'
  cards: CompiledCard[]
  reshuffle: 'when-empty' | 'manual' | 'after-draw'
  /** The chance a card comes out reversed (a `reversible` deck), else absent. */
  reversible?: number
  /** Its cards' back, a pack's image (`<pack>/<path>`). */
  back?: string
}

export type Compiled = CompiledTable | CompiledOracle | CompiledGenerator | CompiledDeck

export interface Registry {
  definitions: Map<string, Compiled>
  packs: Map<
    string,
    {
      manifest: Manifest
      dependencies: string[]
      aliases: Record<string, string>
      /** Its OTD bundles (`*.otd.json`) by path in the pack, e.g. a system's maps. */
      bundles: string[]
      /** Its images by path in the pack (an SVG's text or a `data:` URL), see `packImage`. */
      images: Record<string, string>
    }
  >
  /** locale → full definition id → overlay. */
  overlays: Map<string, Map<string, Overlay[string]>>
  /** Per pack, definitions owned by other engines (travel-rules, bindings…), untouched. */
  extras: Map<string, LoadedPack['extras']>
  /** The roll modes packs declare (`kind: roll-modes`), by full id. */
  rollModes: Map<string, RollMode>
  /** The dice of their own packs declare (`kind: dice`), by full id. */
  dice: Map<string, OwnDieDef>
  diagnostics: Diagnostic[]
}

const TEMPLATE = /\{\{/

/** Compiles loaded packs into an immutable registry and reports semantic problems. */
export function compilePacks(loaded: LoadedPack[], diagnostics: Diagnostic[] = []): Registry {
  const registry: Registry = {
    definitions: new Map(),
    packs: new Map(),
    overlays: new Map(),
    extras: new Map(),
    rollModes: new Map(),
    dice: new Map(),
    diagnostics,
  }
  foldSystemTexts(loaded, diagnostics)
  for (const pack of loaded) {
    registry.extras.set(pack.manifest.id, pack.extras)
    const deps = Object.keys(pack.manifest.dependencies ?? {})
    registry.packs.set(pack.manifest.id, {
      manifest: pack.manifest,
      dependencies: deps,
      aliases: pack.manifest.aliases ?? {},
      bundles: pack.bundles,
      images: pack.images,
    })
  }
  for (const pack of loaded) {
    for (const dep of Object.keys(pack.manifest.dependencies ?? {}))
      if (!registry.packs.has(dep))
        diagnostics.push({
          severity: 'error',
          message: `Missing dependency "${dep}"`,
          pack: pack.manifest.id,
        })
  }

  compileRollModes(loaded, registry, diagnostics)
  compileDice(loaded, registry, diagnostics)

  // First pass: register ids so references can be resolved in any order.
  const raw = new Map<string, { definition: Definition; pack: string; file: string }>()
  for (const pack of loaded)
    for (const { definition, file } of pack.definitions) {
      const id = `${pack.manifest.id}/${definition.id}`
      if (raw.has(id)) {
        diagnostics.push({
          severity: 'error',
          message: `Duplicate id "${definition.id}"`,
          pack: pack.manifest.id,
          file,
        })
        continue
      }
      raw.set(id, { definition, pack: pack.manifest.id, file })
    }

  for (const [id, { definition, pack, file }] of raw) {
    const ctx = new CompileContext(registry, raw, pack, file, definition.id, diagnostics)
    registry.definitions.set(id, ctx.compile(id, definition))
  }

  detectCycles(registry, diagnostics)
  compileOverlays(loaded, registry, diagnostics)
  return registry
}

class CompileContext {
  constructor(
    private registry: Registry,
    private raw: Map<string, { definition: Definition }>,
    private pack: string,
    private file: string,
    private localId: string,
    private diagnostics: Diagnostic[],
  ) {}

  compile(id: string, d: Definition): Compiled {
    const base: Base = {
      id,
      localId: d.id,
      pack: this.pack,
      file: this.file,
      name: d.name,
      description: d.description,
      tags: d.tags ?? [],
    }
    switch (d.kind) {
      case 'table':
        return {
          ...base,
          kind: 'table',
          ...this.rollModes(d),
          clamp: d.clamp ?? true,
          onExhausted: d.onExhausted ?? 'reroll',
          ...this.entryList(d.roll, d.entries, 'entries', d.against),
          ...(d.choose && { choose: d.choose === true ? {} : d.choose }),
          ...(d.by && { by: d.by }),
        }
      case 'oracle': {
        const variants: Record<string, EntryList> = {}
        const declared = Object.values(d.inputs)[0]?.options ?? []
        for (const [name, variant] of Object.entries(d.variants)) {
          if (declared.length && !declared.includes(name))
            this.warn(`variants.${name}`, `Variant "${name}" is not one of the input options`)
          variants[name] = this.entryList(
            variant.roll ?? d.roll,
            variant.entries,
            `variants.${name}.entries`,
            d.against,
          )
        }
        for (const option of declared)
          if (!variants[option])
            this.error('variants', `Missing variant for input option "${option}"`)
        if (Object.keys(d.inputs).length !== 1)
          this.error('inputs', 'An oracle has exactly one input that selects the variant')
        for (const [name, input] of Object.entries(d.inputs))
          for (const option of Object.keys(input.labels ?? {}))
            if (!input.options.includes(option))
              this.warn(`inputs.${name}.labels.${option}`, `Label for unknown option "${option}"`)
        return {
          ...base,
          kind: 'oracle',
          ...this.rollModes(d),
          inputs: d.inputs,
          clamp: d.clamp ?? true,
          onExhausted: d.onExhausted ?? 'reroll',
          variants,
        }
      }
      case 'generator':
        return {
          ...base,
          kind: 'generator',
          template: d.template,
          fields: Object.entries(d.fields).map(([name, f]): CompiledField => {
            const at = `fields.${name}`
            if (f.when) this.conditions(f.when, `${at}.when`)
            if (f.unless) this.conditions(f.unless, `${at}.unless`)
            const each = f.each !== undefined && { each: f.each, as: f.as ?? 'each' }
            if (f.table)
              return {
                name,
                kind: 'table',
                ref: this.ref('table', f.table, at),
                when: applies(f),
                context: f.context,
                ...each,
              }
            if (f.generator)
              return {
                name,
                kind: 'generator',
                ref: this.ref('generator', f.generator, at),
                when: applies(f),
                context: f.context,
                ...each,
              }
            if (f.deck)
              return {
                name,
                kind: 'deck',
                ref: this.ref('deck', f.deck, at),
                ...(f.shuffle && { shuffle: true }),
                ...(f.at && { at: f.at }),
                ...(f.across && { across: true }),
                when: applies(f),
                context: f.context,
                ...each,
              }
            if (f.roll !== undefined) {
              const { modeWhen, modeUnless } = this.rollModes({
                modeWhen: f.modeWhen,
                modeUnless: f.modeUnless,
              })
              return {
                name,
                kind: 'roll',
                ...this.roll(f.roll, `${at}.roll`),
                ...(Object.keys(modeWhen).length && { modeWhen }),
                ...(Object.keys(modeUnless).length && { modeUnless }),
                ...(f.label !== undefined && { label: f.label }),
                ...(f.by !== undefined && { by: f.by }),
                ...(f.preset !== undefined && { preset: f.preset }),
                when: applies(f),
                context: f.context,
              }
            }
            return {
              name,
              kind: 'value',
              value: f.value,
              when: applies(f),
              context: f.context,
            }
          }),
        }
      case 'deck':
        return {
          ...base,
          kind: 'deck',
          reshuffle: d.reshuffle ?? 'when-empty',
          ...(d.back && { back: d.back }),
          ...(d.reversible && {
            reversible: d.reversible === true ? 0.5 : d.reversible.chance,
          }),
          cards: d.cards.map((c: CardDef, i): CompiledCard => ({
            ...((d.face || c.face) && { face: this.face(d.face, c.face, `cards[${i}].face`) }),
            key: c.id,
            count: c.count ?? 1,
            result: c.result,
            ...(c.reversed !== undefined && { reversed: c.reversed }),
            ref: c.table
              ? this.ref('table', c.table, `cards[${i}]`)
              : c.generator
                ? this.ref('generator', c.generator, `cards[${i}]`)
                : undefined,
            set: c.set,
            effects: c.effects,
            ...(c.pause && { pause: true }),
            ...(c.notable !== undefined && { notable: c.notable }),
          })),
        }
    }
  }

  /** A card's face: the deck's with the card's own on it, its `turned` checked as a condition. */
  private face(deck: FaceDef | undefined, own: FaceDef | undefined, at: string): CardFace {
    const { turned, ...face } = { ...deck, ...own }
    if (turned) this.conditions(turned, `${at}.turned`)
    return { ...face, ...(turned && { turned: turned as Condition }) }
  }

  private entryList(
    roll: string | undefined,
    entries: Entry[],
    at: string,
    written?: Partial<Record<AgainstOp, number | string>>,
  ): EntryList {
    const rolled: { roll?: string; parsedRoll?: DiceExpression } =
      roll !== undefined
        ? this.roll(roll, at === 'entries' ? 'roll' : at.replace(/\.entries$/, '.roll'))
        : {}
    const against = written && this.against(written, roll)
    const compiled = entries.map((e, i): CompiledEntry => {
      const where = `${at}[${i}]`
      if (roll !== undefined && e.weight !== undefined)
        this.error(where, 'Rolled tables use ranges, not weights')
      // Rolled against a number, its entries go by `against.*`: a range is theirs to add.
      if (roll !== undefined && e.range === undefined && !against)
        this.error(where, 'Missing range (the table has a roll)')
      if (roll === undefined && e.range !== undefined)
        this.error(where, 'Ranges need a roll on the table')
      if (e.when) this.conditions(e.when, `${where}.when`)
      if (e.unless) this.conditions(e.unless, `${where}.unless`)
      const [min, max] =
        e.range !== undefined
          ? parseRange(e.range)
          : against
            ? [-Infinity, Infinity]
            : [undefined, undefined]
      if (min !== undefined && max !== undefined && min > max)
        this.error(`${where}.range`, `Range ${min}-${max} is reversed`)
      return {
        key: e.id ?? String(i),
        explicitId: e.id !== undefined,
        min,
        max,
        weight: e.weight ?? 1,
        when: applies(e),
        result: e.result,
        ref: e.table
          ? this.ref('table', e.table, where)
          : e.generator
            ? this.ref('generator', e.generator, where)
            : undefined,
        set: e.set,
        effects: e.effects,
        ...(e.pause && { pause: true }),
        ...(e.notable !== undefined && { notable: e.notable }),
        limit: e.once ? 1 : e.maxOccurrences,
        ...(e.again !== undefined && {
          again:
            typeof e.again === 'number'
              ? { times: e.again, repeats: false }
              : { times: e.again.times, repeats: e.again.repeats ?? false },
        }),
      }
    })
    const ids = compiled.filter((e) => e.explicitId).map((e) => e.key)
    for (const dup of ids.filter((id, i) => ids.indexOf(id) !== i))
      this.error(at, `Duplicate entry id "${dup}"`)
    if (rolled.parsedRoll) this.checkCoverage(rolled.parsedRoll, compiled, at)
    return { ...rolled, ...(against && { against }), entries: compiled }
  }

  /** `against:`: one comparison, with a number or a template read when rolled. */
  private against(
    written: Partial<Record<AgainstOp, number | string>>,
    roll: string | undefined,
  ): Against | undefined {
    if (roll === undefined) {
      this.error('against', 'A table rolled against a number needs a roll')
      return undefined
    }
    const [op, value] = Object.entries(written)[0] as [AgainstOp, number | string]
    if (typeof value === 'string' && !TEMPLATE.test(value) && !Number.isFinite(Number(value)))
      this.error(`against.${op}`, `"${value}" is not a number nor a value in {{…}}`)
    return { op, value }
  }

  /** Overlapping unconditional ranges are errors; unreachable entries and gaps are warnings. */
  private checkCoverage(roll: DiceExpression, entries: CompiledEntry[], at: string): void {
    const unconditional = entries.filter((e) => !e.when && e.min !== undefined)
    for (let i = 0; i < unconditional.length; i++)
      for (let j = i + 1; j < unconditional.length; j++) {
        const a = unconditional[i]
        const b = unconditional[j]
        if (a.min! <= b.max! && b.min! <= a.max!)
          this.error(at, `Ranges of entries "${a.key}" and "${b.key}" overlap`)
      }
    const totals = possibleTotals(roll)
    if (!totals) return
    for (const e of entries)
      if (e.min !== undefined && !totals.some((t) => t >= e.min! && t <= e.max!))
        this.warn(at, `Entry "${e.key}" can never come up with ${roll.source}`)
    if (entries.some((e) => e.when)) return
    const missing = totals.filter((t) => !unconditional.some((e) => t >= e.min! && t <= e.max!))
    if (missing.length) this.warn(at, `No entry for roll results: ${summarize(missing)}`)
  }

  private roll(roll: string, at: string): { roll: string; parsedRoll?: DiceExpression } {
    // Templates ({{pre}}, {{min(party.stats.roped, 1)}}, a die's size: `1d{{tension}}`) are
    // filled with numbers at runtime; validate with 1.
    const probe = roll.replace(/\{\{[^}]*\}\}/g, '1')
    try {
      const parsed = parseDice(probe)
      // Dice of a pack's own (`d(dice.feat)`) are bound to their faces now, unless a
      // template builds the roll: then when it's rolled.
      return TEMPLATE.test(roll)
        ? { roll }
        : { roll, parsedRoll: bindDice(parsed, diceLookup(this.registry, this.pack)) }
    } catch (error) {
      this.error(at, (error as Error).message)
      return { roll }
    }
  }

  private ref(kind: Ref['kind'], ref: string, at: string): Ref {
    if (isDynamicRef(ref)) {
      // Built when rolled: only what it names can be checked now.
      const named = dynamicKind(ref)
      if (!ref.startsWith('{{') && !ROLLABLE_KINDS.includes(named as never))
        this.error(
          at,
          `"${ref}" doesn't say what it names: write its kind first (table.${ref.replace(/^[a-z0-9-]+\//, '')})`,
        )
      return { kind, target: ref, dynamic: true }
    }
    const scope = this.scope((k, id) => this.raw.get(id)?.definition.kind === k)
    const target = findRef(scope, ref)
    if (!target) {
      this.error(at, refProblem(scope, ref, kind, ROLLABLE_KINDS))
      return { kind, target: ref, dynamic: false }
    }
    if (kind === 'deck' && this.raw.get(target)?.definition.kind !== 'deck')
      this.error(at, `"${ref}" is not a deck`)
    return { kind, target, dynamic: false }
  }

  /** Where this pack's references are looked for. */
  private scope(has: RefScope['has']): RefScope {
    return refScope(this.registry, this.pack, has)
  }

  private conditions(condition: unknown, at: string): void {
    for (const problem of validateCondition(condition, at)) this.error(at, problem)
  }

  /** `modes`, `modeWhen` and `modeUnless`: references to roll modes, and their conditions. */
  private rollModes(d: {
    modes?: string[]
    modeWhen?: Record<string, unknown>
    modeUnless?: Record<string, unknown>
    advantage?: boolean
  }): WithRollModes {
    if (d.advantage !== undefined)
      this.warn(
        'advantage',
        '"advantage" no longer does anything: declare the ways of rolling in a "kind: roll-modes" definition and list them in "modes" (e.g. modes: [advantage, disadvantage])',
      )
    const scope = this.scope(hasRollMode(this.registry))
    const mode = (ref: string, at: string): string | undefined => {
      const id = findRef(scope, ref)
      if (!id) this.error(at, refProblem(scope, ref, 'roll mode', ['roll-modes']))
      return id ?? undefined
    }
    const modes = (d.modes ?? []).flatMap((ref, i) => mode(ref, `modes[${i}]`) ?? [])
    const conditional = (key: 'modeWhen' | 'modeUnless') => {
      const out: Record<string, Condition> = {}
      for (const [ref, condition] of Object.entries(d[key] ?? {})) {
        const id = mode(ref, `${key}.${ref}`)
        this.conditions(condition, `${key}.${ref}`)
        if (id) out[id] = condition as Condition
      }
      return out
    }
    return { modes, modeWhen: conditional('modeWhen'), modeUnless: conditional('modeUnless') }
  }

  private error(at: string, message: string): void {
    this.diagnostics.push({
      severity: 'error',
      message,
      pack: this.pack,
      file: this.file,
      at: `${this.localId}.${at}`,
    })
  }

  private warn(at: string, message: string): void {
    this.diagnostics.push({
      severity: 'warning',
      message,
      pack: this.pack,
      file: this.file,
      at: `${this.localId}.${at}`,
    })
  }
}

/**
 * One condition for `when` and `unless` together: the first must hold and the second
 * mustn't (either may be missing). Engines then check a single `when`.
 */
function applies(d: { when?: unknown; unless?: unknown }): Condition | undefined {
  const when = d.when as Condition | undefined
  const unless = d.unless as Condition | undefined
  if (!unless) return when
  return when ? { all: [when, { not: unless }] } : { not: unless }
}

/** Reads every pack's `kind: roll-modes` into the registry, then resolves their `cancels`. */
function compileRollModes(loaded: LoadedPack[], registry: Registry, diagnostics: Diagnostic[]) {
  const pending: { mode: RollMode; cancels: string[]; file: string }[] = []
  for (const pack of loaded)
    for (const extra of pack.extras) {
      if (extra.kind !== 'roll-modes') continue
      const parsed = rollModesSchema.safeParse(extra.data)
      if (!parsed.success) {
        for (const issue of parsed.error.issues)
          diagnostics.push({
            severity: 'error',
            message: issue.message,
            pack: pack.manifest.id,
            file: extra.file,
            at: ['roll-modes', ...issue.path.map(String)].join('.'),
          })
        continue
      }
      for (const [localId, m] of Object.entries(parsed.data.modes)) {
        const id = `${pack.manifest.id}/${localId}`
        if (registry.rollModes.has(id))
          diagnostics.push({
            severity: 'error',
            message: `Duplicate roll mode "${localId}"`,
            pack: pack.manifest.id,
            file: extra.file,
          })
        const mode: RollMode = {
          id,
          pack: pack.manifest.id,
          localId,
          name: m.name,
          description: m.description,
          ...(m.repeat !== undefined && { repeat: m.repeat }),
          ...(m.extra !== undefined && { extra: m.extra }),
          ...(m.swap && { swap: true as const }),
          keep: m.keep,
          cancels: [],
          ...(m.when && { when: m.when as Condition }),
          ...(m.unless && { unless: m.unless as Condition }),
        }
        for (const key of ['when', 'unless'] as const)
          if (m[key] !== undefined)
            for (const problem of validateCondition(m[key], `roll-modes.${localId}.${key}`))
              diagnostics.push({
                severity: 'error',
                message: problem,
                pack: pack.manifest.id,
                file: extra.file,
                at: `roll-modes.${localId}.${key}`,
              })
        registry.rollModes.set(id, mode)
        const cancels = m.cancels === undefined ? [] : [m.cancels].flat()
        pending.push({ mode, cancels, file: extra.file })
      }
    }
  for (const { mode, cancels, file } of pending)
    for (const ref of cancels) {
      const scope = refScope(registry, mode.pack, hasRollMode(registry))
      const target = findRef(scope, ref)
      if (target) mode.cancels.push(target)
      else
        diagnostics.push({
          severity: 'error',
          message: refProblem(scope, ref, 'roll mode', ['roll-modes']),
          pack: mode.pack,
          file,
          at: `roll-modes.modes.${mode.localId}.cancels`,
        })
    }
}

/** Reads every pack's `kind: dice` into the registry: each die's faces, from face 1. */
function compileDice(loaded: LoadedPack[], registry: Registry, diagnostics: Diagnostic[]) {
  for (const pack of loaded)
    for (const extra of pack.extras) {
      if (extra.kind !== 'dice') continue
      const parsed = diceSchema.safeParse(extra.data)
      const problem = (message: string, at?: string) =>
        diagnostics.push({
          severity: 'error',
          message,
          pack: pack.manifest.id,
          file: extra.file,
          ...(at && { at }),
        })
      if (!parsed.success) {
        for (const issue of parsed.error.issues)
          problem(issue.message, ['dice', ...issue.path.map(String)].join('.'))
        continue
      }
      const d = parsed.data
      const id = `${pack.manifest.id}/${d.id}`
      if (registry.dice.has(id)) problem(`Duplicate die "${d.id}"`)
      const faces = Array.from({ length: d.sides }, (_, i) => {
        const own = d.faces?.[String(i + 1)]
        const marks = own?.marks === undefined ? [] : [own.marks].flat()
        return {
          value: own?.value ?? i + 1,
          ...(marks.length > 0 && { marks }),
          ...(own?.show && { show: own.show }),
          ...(own?.name && { name: own.name }),
        }
      })
      registry.dice.set(id, {
        id,
        pack: pack.manifest.id,
        localId: d.id,
        ...(d.name && { name: d.name }),
        ...(d.description && { description: d.description }),
        tags: d.tags ?? [],
        faces,
      })
    }
}

/** Whether a die of a pack's own has this full id (`pack/id`), for `d(dice.feat)`. */
const hasDie =
  (registry: Registry): RefScope['has'] =>
  (kind, id) =>
    kind === 'dice' && registry.dice.has(id)

/**
 * The dice of their own a roll written in `pack` may name (`dice.feat`, `tor/dice.feat`), as
 * its dice see them: the full id and the faces (names in the language asked, else the base).
 */
export function diceLookup(registry: Registry, pack: string, locale?: string): DiceLookup {
  const scope = refScope(registry, pack, hasDie(registry))
  return (name) => {
    const target = findRef(scope, name)
    const die = target ? registry.dice.get(target) : undefined
    if (!die) return undefined
    const named = (t: LocalizedText | undefined) =>
      t === undefined
        ? undefined
        : typeof t === 'string'
          ? t
          : (t[locale ?? ''] ?? Object.values(t)[0])
    return {
      id: die.id,
      faces: die.faces.map(({ name, ...face }) => {
        const said = named(name)
        return { ...face, ...(said && { name: said }) }
      }),
    }
  }
}

/** Whether a roll mode has this full id (`pack/id`), for references to roll modes. */
const hasRollMode =
  (registry: Registry): RefScope['has'] =>
  (kind, id) =>
    kind === 'roll-modes' && registry.rollModes.has(id)

/** Where references written in `pack` are looked for: its aliases and dependencies. */
export function refScope(
  registry: Registry,
  pack: string,
  has: RefScope['has'] = (kind, id) => registry.definitions.get(id)?.kind === kind,
): RefScope {
  const info = registry.packs.get(pack)
  return { pack, aliases: info?.aliases, dependencies: info?.dependencies, has }
}

/**
 * Resolves a reference written in `pack` (`table.ruins`, `core/table.twists`) to the full
 * id of what it names (`pack/id`): aliases, then the pack named, or the pack's own and its
 * dependencies'. Null when nothing of that kind has that id.
 */
export function resolveRef(
  registry: Registry,
  pack: string,
  ref: string,
  has?: RefScope['has'],
): string | null {
  return findRef(refScope(registry, pack, has), ref)
}

function parseRange(range: number | string): [number, number] {
  if (typeof range === 'number') return [range, range]
  const match = /^\s*(-?\d+)\s*(?:-\s*(-?\d+)\s*)?$/.exec(range)!
  const min = Number(match[1])
  return [min, match[2] !== undefined ? Number(match[2]) : min]
}

function summarize(values: number[]): string {
  return values.length > 8
    ? `${values.slice(0, 8).join(', ')}… (${values.length})`
    : values.join(', ')
}

function detectCycles(registry: Registry, diagnostics: Diagnostic[]): void {
  const edges = (c: Compiled): string[] => {
    const refs: (Ref | undefined)[] =
      c.kind === 'table'
        ? c.entries.map((e) => e.ref)
        : c.kind === 'oracle'
          ? Object.values(c.variants).flatMap((v) => v.entries.map((e) => e.ref))
          : c.kind === 'generator'
            ? c.fields.map((f) => f.ref)
            : c.cards.map((card) => card.ref)
    return refs.filter((r): r is Ref => !!r && !r.dynamic).map((r) => r.target)
  }
  const state = new Map<string, 'visiting' | 'done'>()
  const visit = (id: string, path: string[]): void => {
    if (state.get(id) === 'done') return
    if (state.get(id) === 'visiting') {
      const cycle = [...path.slice(path.indexOf(id)), id]
      const def = registry.definitions.get(id)
      diagnostics.push({
        severity: 'error',
        message: `Circular reference: ${cycle.join(' → ')}`,
        pack: def?.pack,
        file: def?.file,
      })
      return
    }
    state.set(id, 'visiting')
    const def = registry.definitions.get(id)
    if (def)
      for (const next of edges(def)) if (registry.definitions.has(next)) visit(next, [...path, id])
    state.set(id, 'done')
  }
  for (const id of registry.definitions.keys()) visit(id, [])
}

function compileOverlays(
  loaded: LoadedPack[],
  registry: Registry,
  diagnostics: Diagnostic[],
): void {
  for (const pack of loaded) {
    for (const [locale, overlays] of Object.entries(pack.overlays)) {
      const byId = registry.overlays.get(locale) ?? new Map()
      registry.overlays.set(locale, byId)
      for (const { overlay, file } of overlays) {
        for (const [localId, texts] of Object.entries(overlay)) {
          const id = `${pack.manifest.id}/${localId}`
          const def = registry.definitions.get(id)
          if (!def) {
            diagnostics.push({
              severity: 'warning',
              message: `Translation for unknown definition "${localId}"`,
              pack: pack.manifest.id,
              file,
            })
            continue
          }
          const known = new Set(entryKeys(def))
          for (const key of [
            ...Object.keys(texts.entries ?? {}),
            ...Object.keys(texts.cards ?? {}),
            ...Object.keys(texts.reversed ?? {}),
          ])
            if (!known.has(key))
              diagnostics.push({
                severity: 'warning',
                message: `Translation for unknown entry "${key}" of "${localId}"`,
                pack: pack.manifest.id,
                file,
              })
          const fields = def.kind === 'generator' ? def.fields : []
          for (const key of Object.keys(texts.fields ?? {}))
            if (!fields.some((f) => f.name === key && typeof f.value === 'string'))
              diagnostics.push({
                severity: 'warning',
                message: `Translation for "${key}" of "${localId}", which isn't a generator field with a text value`,
                pack: pack.manifest.id,
                file,
              })
          for (const key of Object.keys(texts.labels ?? {}))
            if (!fields.some((f) => f.name === key && f.label !== undefined))
              diagnostics.push({
                severity: 'warning',
                message: `Translation for the label of "${key}" of "${localId}", which isn't a generator roll with a label`,
                pack: pack.manifest.id,
                file,
              })
          if (Object.keys(texts.entries ?? {}).length && entryKeysWithoutId(def) > 0)
            diagnostics.push({
              severity: 'warning',
              message: `"${localId}" has entries without an id; they can't be translated`,
              pack: pack.manifest.id,
              file,
            })
          byId.set(id, { ...byId.get(id), ...texts })
        }
      }
    }
  }
}

function entryKeys(def: Compiled): string[] {
  if (def.kind === 'table') return def.entries.filter((e) => e.explicitId).map((e) => e.key)
  if (def.kind === 'oracle')
    return Object.values(def.variants).flatMap((v) =>
      v.entries.filter((e) => e.explicitId).map((e) => e.key),
    )
  if (def.kind === 'deck') return def.cards.map((c) => c.key)
  return []
}

function entryKeysWithoutId(def: Compiled): number {
  if (def.kind === 'table') return def.entries.filter((e) => !e.explicitId).length
  if (def.kind === 'oracle')
    return Object.values(def.variants)
      .flatMap((v) => v.entries)
      .filter((e) => !e.explicitId).length
  return 0
}

/**
 * An image of the loaded packs by its full name, `<pack id>/<path in the pack>`
 * (`my-art/relief/mountain.svg`), as a URL an `<img>` or a texture can load; undefined when
 * no loaded pack has it.
 */
export function packImage(registry: Pick<Registry, 'packs'>, ref: string): string | undefined {
  const cut = ref.indexOf('/')
  if (cut < 0) return undefined
  const content = registry.packs.get(ref.slice(0, cut))?.images?.[ref.slice(cut + 1)]
  return content === undefined ? undefined : imageUrl(content)
}

/** Every image of the loaded packs by its full name (`<pack id>/<path>`), sorted. */
export function packImages(registry: Pick<Registry, 'packs'>): string[] {
  return [...registry.packs]
    .flatMap(([id, pack]) => Object.keys(pack.images ?? {}).map((path) => `${id}/${path}`))
    .sort()
}
