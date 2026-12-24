import { z } from 'zod'

/**
 * Raw pack definitions as authors write them (YAML/JSON). Structural validation only;
 * cross-references, ranges and cycles are checked by the compiler.
 */

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'ids use lowercase letters, digits and dashes')
/** A definition reference: `kind.id`, `pack/kind.id`, or a template like `table.weather-{{season}}`. */
const ref = z.string().min(1)
const condition = z.record(z.string(), z.unknown())
const setValues = z.record(z.string(), z.unknown())
/**
 * Changes to the values a system declares, by their path as tables read them:
 * `{ party.stats.morale: -1, party.items.ration: '{{1d3}}', party.stats.fatigue: '=0' }`
 * (a number adds or subtracts, '=value' sets). The engine only fills in templates and
 * passes them on (`effects` in the result); the host applies them.
 */
// `true` / `false` set and clear a character's condition (`acting.conditions.wounded: true`);
// read as text, like every other change.
const effects = z.record(
  z.string(),
  z.union([z.number(), z.string(), z.boolean().transform((b) => String(b))]),
)

/** Single number or "a-b". */
const range = z.union([
  z.number().int(),
  z.string().regex(/^\s*-?\d+\s*(-\s*-?\d+\s*)?$/, 'ranges look like "3" or "2-5"'),
])

const entry = z
  .object({
    id: id.optional(),
    range: range.optional(),
    weight: z.number().positive().optional(),
    when: condition.optional(),
    unless: condition.optional(),
    result: z.string().optional(),
    table: ref.optional(),
    generator: ref.optional(),
    set: setValues.optional(),
    effects: effects.optional(),
    /** Stop the trip (or whatever rolled it) when this comes up, to let the player act. */
    pause: z.boolean().optional(),
    /** Whether this result is an important moment of play (shown up front), or not. */
    notable: z.boolean().optional(),
    once: z.boolean().optional(),
    maxOccurrences: z.number().int().positive().optional(),
    /**
     * Roll its own list that many more times ("roll twice"): `again: 2`, or
     * `{ times: 2, repeats: true }` to let a row come up more than once. Rows that roll again
     * are rolled anew, and so are repeats unless `repeats`.
     */
    again: z
      .union([
        z.number().int().positive(),
        z.object({ times: z.number().int().positive(), repeats: z.boolean().optional() }).strict(),
      ])
      .optional(),
  })
  .strict()
  .refine((e) => !(e.again && (e.table || e.generator)), {
    message: 'an entry rolls its own list again or delegates to another, not both',
  })
  .refine((e) => !(e.range !== undefined && e.weight !== undefined), {
    message: 'an entry has either a range or a weight, not both',
  })
  .refine((e) => !(e.table && e.generator), {
    message: 'an entry delegates to a table or a generator, not both',
  })

const common = {
  id,
  name: z.string().optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
}

/**
 * Ways of rolling a table that a system declares (`kind: roll-modes`): `modes` are offered
 * when rolling by hand; those in `modeWhen` / `modeUnless` apply by themselves when their
 * `when` condition holds and their `unless` one doesn't (a mode only in `modeUnless`
 * applies always but then).
 */
const rollModes = {
  modes: z.array(ref).optional(),
  modeWhen: z.record(ref, condition).optional(),
  modeUnless: z.record(ref, condition).optional(),
  /** Replaced by roll modes: kept only to tell authors what to write instead. */
  advantage: z.boolean().optional(),
}

/**
 * What a rolled list is rolled against: one comparison of its total with a number (or a
 * value it reads): `{ lte: '{{acting.values.stealth}}' }` is a roll-under, `{ gte: 8 }` a
 * roll to meet or beat. Its entries read `against.success`, `against.margin` and
 * `against.target`, and whoever shows the roll shows the number to beat.
 */
const against = z
  .object({
    lte: z.union([z.number(), z.string()]).optional(),
    lt: z.union([z.number(), z.string()]).optional(),
    gte: z.union([z.number(), z.string()]).optional(),
    gt: z.union([z.number(), z.string()]).optional(),
  })
  .strict()
  .refine((a) => Object.keys(a).length === 1, {
    message: 'against compares with one number: lte, lt, gte or gt',
  })

const tableBody = {
  roll: z.string().optional(),
  against: against.optional(),
  ...rollModes,
  clamp: z.boolean().optional(),
  onExhausted: z.enum(['reroll', 'next', 'none']).optional(),
  entries: z.array(entry).min(1, 'a table needs at least one entry'),
}

/**
 * A table the player chooses a row of instead of rolling it (a defence chosen as a foe
 * attacks): its rows are the choices whose conditions hold, the table's `name` the question.
 * `by` names who chooses (`'{{who}}'`), for the host to know whether it's the player's;
 * `score` names a value each row sets (`guard`), shown beside it and taken highest by the
 * computer when it chooses (none: the first row that holds).
 */
const choose = z.union([
  z.literal(true),
  z.object({ by: z.string().optional(), score: z.string().optional() }).strict(),
])

export const tableSchema = z
  .object({
    kind: z.literal('table'),
    ...common,
    ...tableBody,
    choose: choose.optional(),
    /**
     * With `roll`: whose roll it is, read as it's rolled (`'{{who}}'`), as a generator's
     * rolled field says it; absent, whoever acts.
     */
    by: z.string().min(1).optional(),
  })
  .strict()
  .refine((t) => t.choose === undefined || t.roll === undefined, {
    message: 'a table that is chosen (choose) has no roll',
  })
  .refine((t) => t.by === undefined || t.roll !== undefined, {
    message: 'only a table that rolls says whose roll it is (by)',
  })

export const oracleSchema = z
  .object({
    kind: z.literal('oracle'),
    ...common,
    inputs: z.record(
      z.string(),
      z
        .object({
          options: z.array(z.string()).min(1),
          default: z.string().optional(),
          /** Shown instead of the input id, e.g. "Odds". */
          label: z.string().optional(),
          /** Shown instead of option ids, e.g. { very-unlikely: Very unlikely }. */
          labels: z.record(z.string(), z.string()).optional(),
        })
        .strict(),
    ),
    roll: z.string().optional(),
    against: against.optional(),
    ...rollModes,
    clamp: z.boolean().optional(),
    onExhausted: z.enum(['reroll', 'next', 'none']).optional(),
    variants: z.record(
      z.string(),
      z.object({ entries: z.array(entry).min(1), roll: z.string().optional() }).strict(),
    ),
  })
  .strict()

const field = z
  .object({
    table: ref.optional(),
    generator: ref.optional(),
    deck: ref.optional(),
    /** With `deck`: every card goes back and the deck is shuffled before this draw. */
    shuffle: z.boolean().optional(),
    roll: z.string().optional(),
    /** With `roll`: roll modes that apply to this roll alone when their conditions hold. */
    modeWhen: z.record(ref, condition).optional(),
    modeUnless: z.record(ref, condition).optional(),
    /**
     * With `roll`: what it's for, shown to the player as it's asked and beside its dice once
     * rolled (_Your attack_, _Its defence_); absent, only the generator's name.
     */
    label: z.string().min(1).optional(),
    /**
     * With `roll`: whose roll it is, read as it's rolled (`'{{foe}}'`): the host may roll it
     * itself when that one isn't the player's (a foe's defence); a list (`'{{present.ids}}'`),
     * its first one's; absent, whoever rolls the rest.
     */
    by: z.string().min(1).optional(),
    /**
     * With `roll`: a value read as it's rolled (`'{{params.die}}'`); when it reads a number,
     * the roll isn't rolled: it comes out as that number (a die preset to 5), shown as preset,
     * never asked of the player nor rolled again. Anything else, and it's rolled as ever.
     */
    preset: z.string().min(1).optional(),
    value: z.unknown().optional(),
    when: condition.optional(),
    unless: condition.optional(),
    context: setValues.optional(),
    /**
     * With `table`, `generator` or `deck`: rolled once for each of a list read as it's rolled
     * (`'{{party.fighters.ids}}'`), each one read as `as` (a name, or a path:
     * `encounter.target`; absent, `each`).
     */
    each: z.string().min(1).optional(),
    as: z.string().min(1).optional(),
    /** Where its card lies in a spread, `[column, row]` from the top left (none: in a row). */
    at: z.tuple([z.number(), z.number()]).optional(),
    /** Its card lies across the one at its place (the Celtic cross's second card). */
    across: z.boolean().optional(),
  })
  .strict()
  .refine(
    (f) =>
      [f.table, f.generator, f.deck, f.roll, f.value].filter((x) => x !== undefined).length === 1,
    {
      message: 'a field needs exactly one of table, generator, deck, roll or value',
    },
  )
  .refine(
    (f) =>
      f.each === undefined || [f.table, f.generator, f.deck].some((source) => source !== undefined),
    { message: 'only a field that rolls a table, a generator or a deck goes over a list (each)' },
  )
  .refine((f) => f.as === undefined || f.each !== undefined, {
    message: 'as names each one of a list (each)',
  })
  .refine((f) => f.shuffle === undefined || f.deck !== undefined, {
    message: 'only a field that draws from a deck can shuffle it',
  })
  .refine((f) => (f.modeWhen === undefined && f.modeUnless === undefined) || f.roll !== undefined, {
    message: 'only a field that rolls takes roll modes (modeWhen, modeUnless)',
  })
  .refine((f) => (f.label === undefined && f.by === undefined) || f.roll !== undefined, {
    message: 'only a field that rolls takes a label or whose roll it is (by)',
  })
  .refine((f) => f.preset === undefined || f.roll !== undefined, {
    message: 'only a field that rolls can be preset',
  })

export const generatorSchema = z
  .object({
    kind: z.literal('generator'),
    ...common,
    fields: z.record(z.string(), field),
    template: z.string().optional(),
  })
  .strict()

/**
 * How a card looks when it's drawn (docs/oracle-engine.md, _Cards with faces_): a picture of a
 * pack, or a face drawn from its parts; `turned` (a condition on what the card set) draws it
 * upside down. A deck's `face` is every card's, each card's own adding to it.
 */
const cardFace = z
  .object({
    /** A pack's image, `<pack>/<path>` (`core/cards/tarot/fool.webp`). */
    image: z.string().min(1).optional(),
    /** The index in its corners (`K`, `7`, `A`). */
    corner: z.string().max(4).optional(),
    /** A sign drawn large in its middle (`♠`, `ᚠ`). */
    symbol: z.string().max(4).optional(),
    /** A bundled icon in its middle (`game:sailboat`). */
    icon: z.string().optional(),
    /** A domino's two halves, each its number of pips (0–9). */
    pips: z.tuple([z.number().int().min(0).max(9), z.number().int().min(0).max(9)]).optional(),
    /** Its ink: `red`, `black`, or a colour (`#2a5d8f`). */
    ink: z
      .string()
      .regex(/^(red|black|#[0-9a-fA-F]{6})$/, 'red, black or a colour like #2a5d8f')
      .optional(),
    /** Drawn upside down when this holds on what it set and what the draw sees (`reversed: true`). */
    turned: condition.optional(),
  })
  .strict()

const card = z
  .object({
    face: cardFace.optional(),
    id,
    result: z.string().optional(),
    /** Its text when it comes out reversed (a deck that's `reversible`); without one, `result`. */
    reversed: z.string().optional(),
    table: ref.optional(),
    generator: ref.optional(),
    set: setValues.optional(),
    effects: effects.optional(),
    pause: z.boolean().optional(),
    notable: z.boolean().optional(),
    count: z.number().int().positive().optional(),
  })
  .strict()

export const deckSchema = z
  .object({
    kind: z.literal('deck'),
    ...common,
    /** Every card's look; a card's own `face` adds to it. */
    face: cardFace.optional(),
    /** Its cards' back on the card table, a pack's image (`<pack>/<path>`); none: the table's own. */
    back: z.string().min(1).optional(),
    cards: z.array(card).min(1, 'a deck needs at least one card'),
    reshuffle: z.enum(['when-empty', 'manual', 'after-draw']).optional(),
    /**
     * Its cards come out either way up, decided as each is drawn: `true` half each, or the
     * chance of coming out reversed (`{ chance: 0.25 }`). A reversed card is drawn upside down,
     * reads its `reversed` text and sets `reversed: true` (else `false`) for what it leads to.
     */
    reversible: z
      .union([z.boolean(), z.object({ chance: z.number().min(0).max(1) }).strict()])
      .optional(),
  })
  .strict()
  .refine((d) => d.reversible || d.cards.every((c) => c.reversed === undefined), {
    message: 'only a reversible deck has cards with a reversed text',
  })

export const definitionSchema = z.discriminatedUnion('kind', [
  tableSchema,
  oracleSchema,
  generatorSchema,
  deckSchema,
])

/**
 * The pack format the apps read today: what a pack's syntax means. A pack says which one
 * it was written for (`format` in pack.yaml; absent: today's); a pack of an older format
 * isn't read (for now: nobody else writes packs yet). Bump it whenever
 * the same syntax would mean something else.
 *
 * 1. The first one.
 * 2. A check that no table resolves stops the trip only with `pause: true` (in 1, a
 *    check with neither a table nor effects always stopped it).
 * 3. Travel rules have no built-in day: no `day:` (dawn, nightfall, the night's action),
 *    no `day-start`, `daylight`, `time: dawn`, no camp, rest or march nobody declares and
 *    no `lost` (in 2, rules had them all); `travel.start` and `travel.halt` instead.
 * 4. Marching is an action like the rest: actions move the party with a `travel.move`
 *    step, take parameters (`params`, `do:` with `with:`), and the trip goes on by itself
 *    with `travel.onward`; `speed` and `advance` steps are `travel.speed` and
 *    `travel.advance` (in 3, `actions.march` only said when the built-in march held).
 * 5. Every reference names what it is: moments, blocks and what actions name by their
 *    full name (`trip.hex-enter`, `actions.march`, `modes.horse`), a sheet's own values as
 *    `{{self.values.<id>}}`, and references to a pack's definitions by their kind, the
 *    pack first (`table.ruins`, `core/table.twists`, `roll-modes.advantage`,
 *    `sheet.companion`); in 4 they were bare ids.
 * 6. The checks of a moment are decided one by one, in the rules' order, each seeing what
 *    the ones before it set (in 5, all at once as the moment came).
 * 7. A step's `roll:` holds the rest of its action until it's resolved, so the steps after
 *    it see its result (in 6, it was resolved once the action ended); only the values a
 *    system declares last the day (in 6, any name ending in `Modifier` or `Impossible` too).
 * 8. The party's supplies are its sheet's values or items (`party.values.food`,
 *    `party.items.ration`): the travel rules' `resources` and the bindings' `resources`
 *    (`carried`) are gone, and what hit a bound today is named in full (`trip.below:
 *    party.values.food`; in 7, by its id: `trip.below: food`).
 * 9. What happens when a progress clock fills is the world's reactions'
 *    (`on: world.clocks.<id>.full` in `kind: world`); a clock keeps only `then` (in 8,
 *    `onFull` with its words, table, effects and `then`).
 * 10. What an effect gives with no room left for it, where a sheet refuses more, is left
 *    behind, or waits for the player to make room (`items.full: ask`); in 9, it was kept
 *    in no place.
 * 11. Where the party is is a place, whatever the map: `place.*` (`place.terrain`,
 *    `place.tags`, `place.pois.<id>`, `{{place.danger}}`), the moment `trip.place-enter`, a
 *    `travel.move` to the next `place`, the total `trip.places` (in 10: `hex.*`,
 *    `trip.hex-enter`, `hex`, `trip.hexes`).
 * 12. What joins two places is a connection: travel rules' `connections:` (road, river,
 *    door…) and `trip.connections` (in 11: `edges:` and `trip.edges`).
 * 13. A kind of connection's time adds to the step, `extra` minutes (in 12, `minutes`
 *    replaced the step's time).
 * 14. A cell's km, a hex's or a square's, is `travel.cellKm` (in 13: `travel.hexKm`).
 */
export const PACK_FORMAT = 15

export const manifestSchema = z
  .object({
    id,
    /** The pack format it was written for (see PACK_FORMAT); absent: today's. Older ones aren't read. */
    format: z.number().int().positive().optional(),
    name: z.union([z.string(), z.record(z.string(), z.string())]).optional(),
    version: z.string().regex(/^\d+\.\d+\.\d+/, 'versions use semver, e.g. 1.0.0'),
    locale: z.string().min(2),
    license: z.string().optional(),
    attribution: z.string().optional(),
    dependencies: z.record(z.string(), z.string()).optional(),
    aliases: z.record(z.string(), z.string()).optional(),
  })
  .strict()

/** Translation overlay: per definition id, only text. Structure always comes from the base locale. */
export const overlaySchema = z.record(
  z.string(),
  z
    .object({
      name: z.string().optional(),
      description: z.string().optional(),
      template: z.string().optional(),
      entries: z.record(z.string(), z.string()).optional(),
      cards: z.record(z.string(), z.string()).optional(),
      /** Deck cards' reversed texts, by card id. */
      reversed: z.record(z.string(), z.string()).optional(),
      /** Generator fields' fixed texts: { trap: ' Una trampa guarda la entrada.' }. */
      fields: z.record(z.string(), z.string()).optional(),
      /** Generator rolls' labels, by field: { atk: Tu ataque }. */
      labels: z.record(z.string(), z.string()).optional(),
      /** Oracle input labels: { odds: { label: Probabilidad, labels: { even: Igualada } } }. */
      inputs: z
        .record(
          z.string(),
          z
            .object({
              label: z.string().optional(),
              labels: z.record(z.string(), z.string()).optional(),
            })
            .strict(),
        )
        .optional(),
    })
    .strict(),
)

export type Entry = z.infer<typeof entry>
export type TableDef = z.infer<typeof tableSchema>
export type OracleDef = z.infer<typeof oracleSchema>
export type GeneratorDef = z.infer<typeof generatorSchema>
export type FieldDef = z.infer<typeof field>
export type DeckDef = z.infer<typeof deckSchema>
export type CardDef = z.infer<typeof card>
export type Definition = z.infer<typeof definitionSchema>
export type Manifest = z.infer<typeof manifestSchema>
export type Overlay = z.infer<typeof overlaySchema>

/** Text in one or several languages: "Advantage" or { en: Advantage, es: Ventaja }. */
const text = z.union([z.string(), z.record(z.string(), z.string())])

/**
 * `kind: roll-modes`: a system's ways of rolling a table's whole roll several times and
 * keeping one total, e.g. advantage (2, the highest) or "steady" (3, the middle one); a die
 * more, the best kept (`extra`); or a percentile die read either way round (`swap`).
 */
export const rollModesSchema = z
  .object({
    kind: z.literal('roll-modes'),
    id: id.optional(),
    modes: z.record(
      id,
      z
        .object({
          name: text.optional(),
          description: text.optional(),
          /** How many times the whole roll is made (2 or more). */
          repeat: z.number().int().min(2).optional(),
          /** Instead, how many more dice are rolled, as many as before kept (`2d6` → `3d6kh2`). */
          extra: z.number().int().min(1).optional(),
          /** Instead, a percentile die's (`d%`, `d66`) tens and units swapped if it's better. */
          swap: z.literal(true).optional(),
          /** Which total (or which dice, with `extra`) is kept. */
          keep: z.enum(['highest', 'lowest', 'middle']),
          /** Modes that, when both apply, cancel each other out (e.g. advantage and disadvantage). */
          cancels: z.union([ref, z.array(ref)]).optional(),
          /**
           * When it applies by itself to every roll (a table's, an oracle's, a generator's
           * rolled field), whoever's roll it is read as `roller` (the field's `by`, else
           * `acting`): `when: { roller.values.exhaustion: { gte: 16 } }`.
           */
          when: condition.optional(),
          /** Unless this holds (with `when`, or alone: then always but this). */
          unless: condition.optional(),
        })
        .strict()
        .refine((m) => [m.repeat, m.extra, m.swap].filter((x) => x !== undefined).length === 1, {
          message: 'a roll mode has one of repeat, extra or swap',
        })
        .refine((m) => (m.extra === undefined && !m.swap) || m.keep !== 'middle', {
          message: 'extra dice and swapped digits keep the highest or the lowest',
        }),
    ),
  })
  .strict()

export type RollModesDefinition = z.infer<typeof rollModesSchema>

/** One face of a die of a pack's own: what it counts, its marks, what's drawn, its name. */
const dieFace = z
  .object({
    /** What it adds to the total; absent, its number (face 4 counts 4). */
    value: z.number().optional(),
    /** What it shows besides its number, counted by `dice.marks` (`eye`, `tengwar`). */
    marks: z.union([id, z.array(id)]).optional(),
    /** What's drawn on it, if not its number: a short text or a symbol. */
    show: z.string().min(1).max(8).optional(),
    /** Its name, said where it's picked or told (_the Eye_). */
    name: text.optional(),
  })
  .strict()

/**
 * `kind: dice`: a die of a pack's own, by its faces, rolled as `2d(dice.feat)kh1`. `sides`
 * faces numbered from 1, each counting its number unless `faces` says otherwise (by number).
 */
export const diceSchema = z
  .object({
    kind: z.literal('dice'),
    id,
    name: text.optional(),
    description: text.optional(),
    tags: z.array(z.string()).optional(),
    /** How many faces (2 to 100). */
    sides: z.number().int().min(2).max(100),
    /** The faces that differ from their number, by number (`11: { value: 0, marks: eye }`). */
    faces: z.record(z.string().regex(/^[1-9][0-9]*$/), dieFace).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d.faces ?? {}).every((n) => Number(n) <= d.sides), {
    message: "a face is numbered from 1 to the die's sides",
  })

export type DiceDefinition = z.infer<typeof diceSchema>
