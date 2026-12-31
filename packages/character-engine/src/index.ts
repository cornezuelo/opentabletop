/**
 * Character sheets as data. A system's pack declares a sheet (`kind: sheet`): the values a
 * character has (with the bounds the system gives them, or none), how each is shown, the conditions a character may have (and what they block), and the kinds of
 * relation it may hold. This engine creates characters from a sheet, changes them within
 * their bounds and says what conditions and tables read of them. It knows no game.
 *
 * Some parts hold by themselves: a value made of others (`from:`) and a condition that
 * holds while its `when` does. Neither is written by hand or by effects; the engine settles
 * them after every change (`settleCharacter`), so whoever reads a character sees them.
 *
 * Pure functions: `(sheet, state, action) → { state, events }`; nothing here touches storage
 * or the UI, and rolls come from the roller the caller gives.
 */
import {
  changeValue,
  evaluate,
  lookupIn,
  momentRoller,
  namesIn,
  render,
  resolveChange,
  rollsIn,
  variableOf,
  type Bounds,
  type Roller,
  namedPath,
} from '@open-tabletop/variables'
import { matches, validateCondition, type Condition } from '@open-tabletop/conditions'
import { z } from 'zod'
import {
  addItem,
  changeItem,
  entryFacts,
  needsHold,
  identifyItem,
  itemEffect,
  itemsFacts,
  itemsFromErrors,
  itemFromCatalogue,
  itemsParts,
  itemsValue,
  moveItem,
  roomFor,
  placesOf,
  removeItem,
  settleLoose,
  sheetItemsErrors,
  type Catalogue,
  type ItemEvent,
  type ItemPart,
  type ItemLookup,
  type ItemState,
  type ItemsFrom,
  type OwnPlace,
  type Place,
  type SheetItems,
} from './items'
import type { Template } from './bestiary'
import { creationSteps, lateBuilds, stepRefs, type CreationStep } from './creation'

export * from './items'
export * from './bestiary'
export * from './creation'

/** A text a player reads, or the same in several languages (translations fold in as these). */
const text = z.union([z.string(), z.record(z.string(), z.string())])

/** A condition written in a definition (checked by `validateCondition` as the sheet is read). */
const conditionOf = z.custom<Condition>(
  (v) => typeof v === 'object' && v !== null && !Array.isArray(v),
  { message: 'a condition' },
)
/** Text in one or several languages: "Wits" or { en: Wits, es: Ingenio }. */
export type SheetText = z.infer<typeof text>
/**
 * A bound: a number, or the sheet's own values in `{{…}}` (`'{{self.values.maxHealth}}'`,
 * `'{{self.values.might * 2}}'`).
 */
const bound = z.union([z.number(), z.string().min(1)])

/**
 * How a number is shown: as itself (`number`, the default), with its max (`of`: `3 / 5`),
 * as a bar filled to its max, as boxes (stress, a vow's progress), rating dots (`pips`), a
 * round segmented clock (`dial`), the name of one of the sheet's `levels`, a die's size
 * (`die`: `d8`), boxes filled a tick at a time (`ticks`: a progress track, ten boxes of
 * four ticks for a max of 40) or a yes or no (`check`: one box, ticked when it's over its min).
 */
export const DISPLAYS = [
  'number',
  'of',
  'bar',
  'boxes',
  'ticks',
  'pips',
  'dial',
  'levels',
  'die',
  'check',
] as const
export type Display = (typeof DISPLAYS)[number]
/** The displays drawn up to a max, which the value must have. */
export const DISPLAYS_WITH_MAX: readonly Display[] = ['of', 'bar', 'boxes', 'ticks', 'pips', 'dial']
/** How many ticks a box of `display: ticks` takes when the value doesn't say (`ticks:`). */
export const TICKS_PER_BOX = 4
/** The theme's tones a value may take (never free colours, so they read in every theme). */
export const TONES = ['good', 'warning', 'danger', 'accent'] as const
export type Tone = (typeof TONES)[number]

/** A named level: an id (its name made readable, `d8`), or one with a name and a description. */
const level = z.union([
  z.string().min(1),
  z.object({ id: z.string().min(1), name: text.optional(), description: text.optional() }).strict(),
])
/** How a number looks: its display, its levels and its tones from a value up (`{ 0: danger, 50%: good }`). */
const looks = {
  display: z.enum(DISPLAYS).optional(),
  /** With `display: levels`, the names the value picks, from its min (or 0) up. */
  levels: z.array(level).min(1).optional(),
  /** With `display: ticks`, how many ticks fill a box (1 to 4; `TICKS_PER_BOX` if missing). */
  ticks: z.number().int().min(1).max(4).optional(),
  /**
   * A tone from each value up: `{ 0: danger, 2: warning, 4: good }`, from a share of its
   * max (`{ 0: danger, 50%: warning, 75%: good }`), which follows a max that changes, or
   * (on a sheet's values) from the sheet's other values (`'{{self.values.capacity}}': danger`).
   */
  tones: z
    .record(
      z
        .string()
        .regex(
          /^(-?\d+%?|\{\{.+\}\})$/,
          "a whole number, a share of its max (50%) or '{{self.values.<id>}}'",
        ),
      z.enum(TONES),
    )
    .optional(),
}

/** A value made of the items: a field's `sum` / `max` / `min`, or how many (`count: items`). */
const itemsFrom = z
  .object({
    sum: z.string().min(1).optional(),
    max: z.string().min(1).optional(),
    min: z.string().min(1).optional(),
    count: z.literal('items').optional(),
    where: z
      .custom<Condition>((v) => typeof v === 'object' && v !== null && !Array.isArray(v), {
        message: 'a condition',
      })
      .optional(),
  })
  .strict()

const value = z
  .object({
    name: text.optional(),
    description: text.optional(),
    /**
     * What a new character starts with: a number, or dice rolled for each one (`'{{3d6}}'`,
     * `'{{1d6+10}}'`), seeded by the character's id so it's the same however often it's made.
     */
    default: z
      .union([
        z.number(),
        z.string().regex(/^\s*\{\{[^}]+\}\}\s*$/, "a number, or dice in '{{…}}' ('{{3d6}}')"),
      ])
      .optional(),
    /**
     * Made of the sheet's other values, never set (`'{{self.values.might * 2 + 4}}'`), or of
     * the items (`{ sum: items.slots }`): kept up to date after every change, within its bounds.
     */
    from: z.union([z.string().min(1), itemsFrom]).optional(),
    /**
     * What the items add to it while they count (`{ sum: items.endurance, where: { place.tags:
     * worn } }`): read so by tables, conditions and the card, within its bounds, like what a
     * condition adds; the value itself (what effects change) stays as it was.
     */
    plus: itemsFrom.optional(),
    /**
     * How much an effect's gain (`gain`) or loss (`loss`) really is: an expression reading
     * `change` (how much, always positive) and the character as `self.*`, never under 0
     * (`'{{max(1, change - self.values.hardy)}}'`: one less, at least one). Only effects that
     * add or take away; one that sets (`'=3'`) and hand edits are as written.
     */
    gain: z.string().min(1).optional(),
    loss: z.string().min(1).optional(),
    min: bound.optional(),
    max: bound.optional(),
    /**
     * The only numbers it may be, its bounds (a die's sizes, `[4, 6, 8]`): an effect's `-1`
     * takes it a step down (a d8 to a d6), `'=N'` to the step nearest N.
     */
    steps: z.array(z.number()).min(2).optional(),
    /**
     * What it's shown against, never a bound (a load against a capacity): `display: of` and
     * `bar` draw it in place of the max, and shares in `tones` are shares of it.
     */
    of: bound.optional(),
    ...looks,
    /** Shown as boxes, `max` of them: the older form of `display: boxes`. */
    track: z.boolean().optional(),
    /** A heading the value is shown under (attributes, meters…); nothing else. */
    group: z.string().optional(),
  })
  .strict()

const condition = z
  .object({
    name: text.optional(),
    description: text.optional(),
    /** What it stops while a character has it: `actions.<id>`, `travel.move`, `modes.<id>`… */
    blocks: z.array(z.string().min(1)).optional(),
    /**
     * Holds by itself while this is true, never set by hand or by effects: the character as
     * `self.*` (`self.values.dread: { gte: 6 }`), and the world where there is one.
     */
    when: z
      .custom<Condition>((v) => typeof v === 'object' && v !== null && !Array.isArray(v), {
        message: 'a condition',
      })
      .optional(),
    /**
     * What keeps it off (an immunity): while this is true it isn't given, one already had goes,
     * and one that holds by itself doesn't. Read as `when` is.
     */
    unless: z
      .custom<Condition>((v) => typeof v === 'object' && v !== null && !Array.isArray(v), {
        message: 'a condition',
      })
      .optional(),
    /**
     * Takes a character off where it's only present (a trip's copies of a template), as soon
     * as it has this condition: killed, fled, bought off. Nothing for the party's own.
     */
    leaves: z.boolean().optional(),
    /**
     * Given for a while by an effect's number (`conditions.dazed: 2`, `'{{1d4}}'`): that many
     * of a fight's `rounds`, or of the character's own `turns`, counted down as they begin
     * (more given adds up); gone when none is left, or when the fight ends. `true` gives it
     * with no end.
     */
    lasts: z.enum(['rounds', 'turns', 'places', 'minutes']).optional(),
    /**
     * The moments that end it as they come (`until: encounter.end`, `actions.camp.done`,
     * `time.day-end`, or a list): gone by itself, whatever is left of it.
     */
    until: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]).optional(),
    /**
     * Keeps who gave it: each one acting as an effect gave it, read as `by.<id>` (a list of
     * ids), for a mark that helps only whoever left it.
     */
    givers: z.boolean().optional(),
    /**
     * What it adds to the character's values while it has it (`adds: { dodge: -10 }`): read
     * so by tables, conditions and the card, within each value's bounds; the value itself
     * (what effects change) stays as it was, and is itself again once the condition goes.
     * An amount may be written with what it reads (`'{{10 * map.values.howls}}'`, no dice):
     * read again each time conditions are settled, the amount kept on the character's
     * condition (`adds`), as last read where the world it reads isn't known.
     */
    adds: z.record(z.string(), z.union([z.number(), z.string().min(1)])).optional(),
    /**
     * How it's told when a character gains it and loses it, in the pack's words, `{{name}}`
     * the character's (`gains: '{{name}} falls'`). Absent: the generic _Name: Down_.
     */
    told: z.object({ gains: text.optional(), loses: text.optional() }).strict().optional(),
  })
  .strict()

/** A choice among a catalogue's entries (a sheet's `items.choose`, an advance's `choose`). */
const itemChoice = z
  .object({
    name: text.optional(),
    description: text.optional(),
    /**
     * The catalogue listed (`items.<catalogue>`), or what the character has in one of its
     * places (`self.places.<place>`), to change one of them (`effects`).
     */
    from: z.string().min(1),
    /**
     * Which of its entries, a condition on each (`item.tags`, `item.id`, its numbers; the
     * character as the steps before made it, `self.*`, and the entry's id, `candidate`).
     */
    where: conditionOf.optional(),
    /**
     * How many different ones are chosen (one by default); with `buy`, how many
     * things in all at most (absent: as many as it pays for).
     */
    count: z.number().int().positive().optional(),
    /**
     * Bought, not given: each entry's price (`price: item.price`, a field of the
     * entries) paid with a value of the character as made so far (`with:
     * self.values.silver`), taken from it; an entry may be bought several times.
     */
    buy: z
      .object({ with: z.string().min(1), price: z.string().min(1) })
      .strict()
      .optional(),
    /** What one made where nobody chooses is given: an entry's id, or several. */
    default: z.union([z.string().min(1), z.array(z.string().min(1))]).optional(),
    /**
     * Whether it's asked, read on the character as the steps before made it
     * (`self.*`) and what they chose (`chosen.<choice>`): absent, always.
     */
    when: conditionOf.optional(),
    /** Not asked while this holds (read as `when`). */
    unless: conditionOf.optional(),
    /**
     * What choosing each does, in place of giving it (`self.items[entry].power: 1`, the one
     * chosen named by `entry`).
     */
    effects: z.record(z.string().min(1), z.union([z.number(), z.string().min(1)])).optional(),
  })
  .strict()

/** What items have in this system, where they go and what fills a place. */
const sheetItems = z
  .object({
    /** The numbers every item has (slots, weight, uses…), each with its bounds and looks. */
    fields: z
      .record(
        z.string().min(1),
        z
          .object({
            name: text.optional(),
            description: text.optional(),
            default: z.number().optional(),
            min: bound.optional(),
            max: bound.optional(),
            /** The only numbers it may be, its bounds (an Integrity die's sizes, `[4, 6, 8]`). */
            steps: z.array(z.number()).min(2).optional(),
            ...looks,
            /** Reaching its min uses one up: the count goes down and the next starts again. */
            spent: z.boolean().optional(),
          })
          .strict(),
      )
      .optional(),
    /** Where items may be (hands, belt, pack…), each with its tags and its room; absent: one list. */
    places: z
      .record(
        z.string().min(1),
        z
          .object({
            name: text.optional(),
            description: text.optional(),
            tags: z.array(z.string().min(1)).optional(),
            room: bound.optional(),
            /** Whether it takes more than its room; absent: the sheet's `over`. */
            over: z.enum(['allow', 'refuse']).optional(),
            /**
             * What it takes, a condition on the item (`item.tags: ability`), besides where
             * the item fits; absent: anything that fits it.
             */
            takes: z
              .custom<Condition>((v) => typeof v === 'object' && v !== null && !Array.isArray(v), {
                message: 'a condition',
              })
              .optional(),
            /**
             * `false`: what's in it isn't carried (abilities, a stash left at home): it counts
             * in no total room.
             */
            carried: z.boolean().optional(),
            /** How it's shown: `list` (names and counts, the default) or `cards` (abilities). */
            display: z.enum(['list', 'cards']).optional(),
            /**
             * The field that measures what's in it, when it isn't the sheet's `size` (hands
             * filled by `slots`, bags by `weight`).
             */
            size: z.string().min(1).optional(),
          })
          .strict(),
      )
      .optional(),
    /** The field that says how much room an item takes (× its count); absent: one each. */
    size: z.string().min(1).optional(),
    /**
     * The field that says how many of one item share one unit of its size (light things ten
     * to a slot, coins a hundred): a stack takes its count over it, rounded up, × its size.
     */
    bundle: z.string().min(1).optional(),
    /**
     * How what the party spends or gains of an item (`party.items.ration: -3`) is shared out
     * among members of this sheet: `even` (taken from whoever has most, given to whoever has
     * least, one at a time; the default) or `order` (the first member first).
     */
    share: z.enum(['even', 'order']).optional(),
    /** What a new character of this sheet carries, from the system's catalogues: `{ ration: 2 }`. */
    start: z.record(z.string().min(1), z.number().int().positive()).optional(),
    /**
     * What a new character chooses among a catalogue's entries as it's made, each choice by
     * id (`weapon: { from: items.gear, where: { item.tags: weapon } }`): `count` of them (one
     * by default), and its `default`, given to one made where nobody chooses (a trip, a token).
     */
    choose: z.record(z.string().min(1), itemChoice).optional(),
    /**
     * Whether a place takes more than its room: `allow` (the room is only shown; the default)
     * or `refuse` (nothing goes in that hasn't room left). Each place may say otherwise; the
     * total `room` follows this one.
     */
    over: z.enum(['allow', 'refuse']).optional(),
    /**
     * How much a character carries in all, measured by `size` over every item (inside
     * containers and in no place too): a number or the sheet's values (`'{{self.values.capacity}}'`).
     */
    room: bound.optional(),
    /**
     * What becomes of an item given with no room left for it: `leave` (left behind; the
     * default) or `ask` (it waits in no place, and a trip waits, for the player to make room).
     */
    full: z.enum(['leave', 'ask']).optional(),
  })
  .strict()

const relation = z
  .object({
    name: text.optional(),
    description: text.optional(),
    /** A relation of this kind carries a number (Hx, strings, a bond's progress), with bounds. */
    value: z
      .object({ min: z.number().optional(), max: z.number().optional(), ...looks })
      .strict()
      .optional(),
  })
  .strict()

/**
 * How a new character's values are made (a point-buy, an array, or both): with `array`, each
 * of the values takes one of its numbers, each number once (a standard array); with `points`,
 * each point raises one of them a step above its start (the number arranged, or its default),
 * and one taken below its start gives a point back. A sheet may have several, a list (skills
 * and resistances), each a step of its own.
 */
/** What reaching each step of a value costs in points, from 1 up (`[1, 2, 3, 5]`). */
const costSteps = z.array(z.number().int().min(0)).min(1)

const build = z
  .object({
    /** What tells it from the others of a list, for its translation (`locales/`). */
    id: z.string().min(1).optional(),
    /** What the step is called (absent: the app's own word). */
    name: text.optional(),
    /** How many points a new character spreads. */
    points: z.number().int().positive().optional(),
    /**
     * Points of a value of the character instead (`with: self.values.xp`, experience spent as
     * it gets better): as many as it has at the step, those spread taken from it, the rest
     * kept for later.
     */
    with: z
      .string()
      .regex(/^self\.values\.[^.\s]+$/)
      .optional(),
    /**
     * Numbers a new character arranges among the values, each once: as many as values, or
     * fewer (those given none stay at their start).
     */
    array: z.array(z.number()).min(1).optional(),
    /** Whether a number is added to the value's start (+60 to one skill); absent, it replaces it. */
    adds: z.boolean().optional(),
    /** Numbers of the array that only some of the values may take (`60: [swords, axes]`). */
    only: z
      .record(z.string().regex(/^-?\d+(\.\d+)?$/), z.array(z.string().min(1)).min(1))
      .optional(),
    /** The values they go to (each with a number to start from). */
    values: z.array(z.string().min(1)).min(1),
    /** The most any of them may be as it's made; absent, each value's own max. */
    max: z.number().optional(),
    /** The least any of them may be as it's made; absent, each value's own min. */
    min: z.number().optional(),
    /** How many of them may end below their start (absent: any). */
    lower: z.number().int().min(0).optional(),
    /** How many of them may end above their start (absent: any): one of two, not both. */
    higher: z.number().int().min(0).optional(),
    /** How many steps any of them may rise at most (absent: as far as its max): a rank each. */
    rise: z.number().int().positive().optional(),
    /**
     * What each step costs in points, for games where a higher rank costs more (`[1, 2, 3, 5]`:
     * reaching 1 costs 1, reaching 4 costs 5), none above the last one priced as it's made; or
     * a list for some values, by a value's id or its group's (`{ combat: [2, 4, 6] }`), the rest
     * a point a step. Absent: a point a step.
     */
    cost: z.union([costSteps, z.record(z.string().min(1), costSteps)]).optional(),
    description: text.optional(),
    /**
     * Asked only when what the steps before decided holds (`chosen.method: array`), as a
     * table's or a choice's; one not asked leaves its values as the steps before made them.
     */
    when: conditionOf.optional(),
    unless: conditionOf.optional(),
  })
  .strict()

export type SheetBuild = z.infer<typeof build>

/**
 * A table rolled as a new character is made (`tables.<id>`: where they come from, what befell
 * them), its result's `effects` written on the character (`self.values.might: 1`,
 * `self.items.rope: 1`, `self.conditions.scarred: true`); asked as `items.choose` is, by
 * `when` / `unless` on the steps before.
 */
const startTable = z
  .object({
    name: text.optional(),
    description: text.optional(),
    /** The table (or oracle, generator) rolled: `pack/id`, or `table.<id>` in the sheet's pack. */
    table: z.string().min(1),
    /** Only rolled: the player may not take one of its rows instead (they may, by default). */
    rolledOnly: z.boolean().optional(),
    /** Only chosen: the player takes one of its rows, nothing is rolled (a class, a benefit). */
    chosenOnly: z.boolean().optional(),
    when: conditionOf.optional(),
    unless: conditionOf.optional(),
  })
  .strict()

export type StartTable = z.infer<typeof startTable>

/**
 * Something a character has written (`texts.<id>`: a vow, a bond, where they come from, a
 * look): asked as it's made, after its choices (`when` / `unless` as theirs), with a table to
 * suggest it (`suggest`), and written on its card afterwards.
 */
const sheetText = z
  .object({
    name: text.optional(),
    description: text.optional(),
    /** A table, oracle or generator whose result suggests it (`table.<id>`, `<pack>/<id>`). */
    suggest: z.string().min(1).optional(),
    /** Lines to write it in (1, a line, by default). */
    lines: z.number().int().positive().optional(),
    when: conditionOf.optional(),
    unless: conditionOf.optional(),
  })
  .strict()

export type SheetWritten = z.infer<typeof sheetText>

/**
 * A way a character of the sheet gets better (`advances.<id>`: a level, a rank): ready while
 * its `when` holds on it (`self.*`), it spends and gives its `effects`, then goes through the
 * steps a new character does (numbers and points, tables, choices, what it writes), each
 * starting from the character as it is.
 */
const advance = z
  .object({
    name: text.optional(),
    description: text.optional(),
    when: conditionOf,
    unless: conditionOf.optional(),
    /** What it changes before its steps (`self.values.xp: -3`, `self.values.level: 1`). */
    effects: z.record(z.string().min(1), z.union([z.number(), z.string().min(1)])).optional(),
    build: z.union([build, z.array(build).min(1)]).optional(),
    tables: z.record(z.string().min(1), startTable).optional(),
    choose: z.record(z.string().min(1), itemChoice).optional(),
    texts: z.record(z.string().min(1), sheetText).optional(),
  })
  .strict()

export type SheetAdvance = z.infer<typeof advance>

export const sheetSchema = z
  .object({
    kind: z.literal('sheet'),
    id: z.string().min(1),
    name: text.optional(),
    description: text.optional(),
    values: z.record(z.string().min(1), value).default({}),
    conditions: z.record(z.string().min(1), condition).default({}),
    relations: z.record(z.string().min(1), relation).default({}),
    items: sheetItems.optional(),
    /** Points a new character spreads among some values as it's made (`build`), or a list of them. */
    build: z.union([build, z.array(build).min(1)]).optional(),
    /** Tables rolled as a new character is made, whose results give it things (`tables`). */
    tables: z.record(z.string().min(1), startTable).optional(),
    /** What a character has written (a vow, a bond), asked as it's made (`texts`). */
    texts: z.record(z.string().min(1), sheetText).optional(),
    /** How its characters get better (a level, a rank), step by step (`advances`). */
    advances: z.record(z.string().min(1), advance).optional(),
    /**
     * The order a new character's steps are asked in, where it isn't the usual one (name,
     * builds, rolls, tables, choices, texts): each step by its kind and id (`tables.culture`,
     * `build.experience`, `items.choose.weapon`, `texts.vow`; `name`, `rolls`, `build` for a
     * sheet's only build). Those not listed follow, in the usual order. A build after a table
     * or a choice starts from the values the steps before it made.
     */
    order: z.array(z.string().min(1)).min(1).optional(),
    /**
     * The value that says at a glance how a character is (health, stress): drawn beside its
     * name where there's no room for the whole sheet (a fight's cards). Absent: the first
     * value drawn against a max (a bar, boxes, ticks, `of`, a dial).
     */
    main: z.string().min(1).optional(),
    /**
     * More values said at a glance, under the main one, as the sheet draws them (a foe's rank,
     * its armour): where there's no room for the whole sheet. Absent: only the main one.
     */
    glance: z.array(z.string().min(1)).optional(),
    /** The headings values are shown under (`group:`), with their names; in this order. */
    groups: z
      .record(
        z.string().min(1),
        z
          .object({
            name: text.optional(),
            description: text.optional(),
            /** Shown folded: only its values that aren't as a new character has them, till unfolded. */
            folded: z.boolean().optional(),
          })
          .strict(),
      )
      .optional(),
  })
  .strict()

export type Sheet = z.infer<typeof sheetSchema>
/** A choice a new character makes among a catalogue's entries (the sheet's `items.choose`). */
export type ItemChoice = NonNullable<NonNullable<Sheet['items']>['choose']>[string]

/** What a choice gives a character made where nobody chooses: its `default`, as a list. */
export const choiceDefault = (choice: ItemChoice): string[] =>
  choice.default === undefined ? [] : [choice.default].flat()

/**
 * The entries of a catalogue a choice offers: those its `where` holds for, each read as
 * `item.*` (its id, tags and numbers) and `candidate` (its id), in the catalogue's order.
 */
export function choiceEntries(choice: ItemChoice, catalogue: Catalogue): string[] {
  return Object.entries(catalogue.items)
    .filter(
      ([id, entry]) =>
        !choice.where ||
        // One that looks at the character is read as it's made (`MadeStep.entries`).
        /"[^"]*\b(self|chosen)\./.test(JSON.stringify(choice.where)) ||
        matches(choice.where, { item: entryFacts(id, entry), candidate: id }),
    )
    .map(([id]) => id)
}

/** How many entries a choice takes: its `count`, one by default. */
export const choiceCount = (choice: ItemChoice): number => choice.count ?? 1

/**
 * Whether every choice has what it takes chosen: its `count` of the entries it offers (all
 * of them, when it offers fewer).
 */
export const choicesDone = (
  choices: { id: string; choice: ItemChoice; entries: string[] }[],
  chosen: Record<string, string[]>,
): boolean =>
  choices.every(
    (c) =>
      (chosen[c.id] ?? []).filter((e) => c.entries.includes(e)).length >=
      Math.min(choiceCount(c.choice), c.entries.length),
  )
export type SheetValue = z.infer<typeof value>

/** Reads a `kind: sheet` definition: the sheet, or the problems found (`path: message`). */
export function parseSheet(raw: unknown): { sheet?: Sheet; errors: string[] } {
  const parsed = sheetSchema.safeParse(raw)
  if (!parsed.success)
    return {
      errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'sheet'}: ${i.message}`),
    }
  const sheet = parsed.data
  const errors: string[] = []
  if (sheet.main !== undefined && !sheet.values[sheet.main])
    errors.push(`main: the sheet has no value "${sheet.main}"`)
  for (const [i, id] of (sheet.glance ?? []).entries())
    if (!sheet.values[id]) errors.push(`glance.${i}: the sheet has no value "${id}"`)
  for (const [id, v] of Object.entries(sheet.values)) {
    for (const key of ['min', 'max', 'of'] as const) {
      const b = v[key]
      if (typeof b === 'string')
        errors.push(
          ...ownErrors(sheet, b, `values.${id}.${key}`, "a number or '{{self.values.<id>}}'"),
        )
    }
    if (v.from !== undefined) {
      errors.push(
        ...(typeof v.from === 'string'
          ? ownErrors(
              sheet,
              v.from,
              `values.${id}.from`,
              "the sheet's values in '{{…}}' ('{{self.values.might * 2}}')",
            )
          : itemsFromErrors(v.from, sheet.items, `values.${id}.from`)),
      )
      if (v.default !== undefined)
        errors.push(`values.${id}.default: not with from (it is made of other values)`)
      if (v.plus !== undefined)
        errors.push(`values.${id}.plus: not with from (what it's made of says it all)`)
    }
    if (v.plus !== undefined)
      errors.push(...itemsFromErrors(v.plus, sheet.items, `values.${id}.plus`))
    for (const key of ['gain', 'loss'] as const)
      if (v[key] !== undefined && v.from !== undefined)
        errors.push(`values.${id}.${key}: not with from (effects never change it)`)
    if (v.steps) {
      for (const key of ['min', 'max', 'from'] as const)
        if (v[key] !== undefined)
          errors.push(`values.${id}.${key}: not with steps (they are its bounds)`)
      if (new Set(v.steps).size !== v.steps.length) errors.push(`values.${id}.steps: a step twice`)
      if (typeof v.default === 'number' && !v.steps.includes(v.default))
        errors.push(`values.${id}.default: one of its steps (${v.steps.join(', ')})`)
    }
    errors.push(...looksErrors(v, `values.${id}`, true))
    for (const key of Object.keys(v.tones ?? {}))
      if (key.startsWith('{{'))
        errors.push(...ownErrors(sheet, key, `values.${id}.tones`, "'{{self.values.<id>}}'"))
  }
  const builds = buildsOf(sheet)
  builds.forEach((b, i) => {
    errors.push(...buildErrors(sheet, b, Array.isArray(sheet.build) ? `build.${i}` : 'build'))
    for (const id of b.values)
      if (builds.findIndex((other) => other.values.includes(id)) < i)
        errors.push(`build.${i}.values: "${id}" is in another build`)
  })
  if (sheet.order) {
    const known = creationSteps({ ...sheet, order: undefined }).flatMap((s) => stepRefs(sheet, s))
    sheet.order.forEach((ref, i) => {
      if (!known.includes(ref)) errors.push(`order.${i}: no step "${ref}" (${known.join(', ')})`)
      else if (sheet.order!.indexOf(ref) !== i) errors.push(`order.${i}: "${ref}" twice`)
    })
  }
  const loop = fromCycle(sheet)
  if (loop) errors.push(`values.${loop[0]}.from: made of itself (${loop.join(' → ')})`)
  for (const [id, r] of Object.entries(sheet.relations))
    if (r.value) errors.push(...looksErrors(r.value, `relations.${id}.value`))
  for (const [id, v] of Object.entries(sheet.values))
    if (sheet.groups && v.group !== undefined && !(v.group in sheet.groups))
      errors.push(`values.${id}.group: no group "${v.group}" in groups`)
  if (sheet.items) {
    errors.push(
      ...sheetItemsErrors(sheet.items, (written, at) => {
        // An item field's bound may read the item's other fields too (`'{{item.segments}}'`).
        const field = /^items\.fields\.([^.]+)\./.exec(at)?.[1]
        const others = field
          ? Object.keys(sheet.items?.fields ?? {}).filter((f) => f !== field)
          : undefined
        return ownErrors(
          sheet,
          written,
          at,
          others
            ? "a number, '{{self.values.<id>}}' or '{{item.<field>}}'"
            : "a number or '{{self.values.<id>}}'",
          others,
        )
      }),
    )
    for (const [id, f] of Object.entries(sheet.items.fields ?? {}))
      errors.push(...looksErrors(f, `items.fields.${id}`))
  }
  for (const [id, c] of Object.entries(sheet.conditions)) {
    if (c.blocks?.some((b) => !b.trim())) errors.push(`conditions.${id}.blocks: empty entry`)
    if (c.when !== undefined) errors.push(...validateCondition(c.when, `conditions.${id}.when`))
    if (c.unless !== undefined)
      errors.push(...validateCondition(c.unless, `conditions.${id}.unless`))
    if (c.when !== undefined && c.lasts !== undefined)
      errors.push(`conditions.${id}.lasts: one that holds by itself (when) isn't given for a while`)
    for (const key of ['until', 'givers'] as const)
      if (c.when !== undefined && c[key] !== undefined)
        errors.push(`conditions.${id}.${key}: one that holds by itself (when) isn't given`)
    for (const [value, amount] of Object.entries(c.adds ?? {})) {
      if (!(value in sheet.values))
        errors.push(`conditions.${id}.adds.${value}: no value "${value}" in this sheet`)
      if (typeof amount === 'string')
        errors.push(...addsErrors(amount, `conditions.${id}.adds.${value}`))
    }
  }
  errors.push(...stepErrors(sheet))
  for (const [id, a] of Object.entries(sheet.advances ?? {})) {
    const path = `advances.${id}`
    for (const key of ['when', 'unless'] as const)
      if (a[key] !== undefined) errors.push(...validateCondition(a[key], `${path}.${key}`))
    for (const written of Object.keys(a.effects ?? {}))
      if (!written.startsWith('self.')) errors.push(`${path}.effects.${written}: one of self.*`)
    const as = advanceSheet(sheet, id)
    buildsOf(as).forEach((b, i) =>
      errors.push(
        ...buildErrors(as, b, Array.isArray(a.build) ? `${path}.build.${i}` : `${path}.build`),
      ),
    )
    errors.push(...stepErrors(as, `${path}.`, 'choose'))
  }
  for (const [id, p] of Object.entries(sheet.items?.places ?? {}))
    if (p.takes !== undefined)
      errors.push(...validateCondition(p.takes, `items.places.${id}.takes`))
  return errors.length ? { errors } : { sheet, errors }
}

/** What's wrong with the steps a sheet asks (its choices, tables and texts), `at` written before each. */
function stepErrors(sheet: Sheet, at = '', choose = 'items.choose'): string[] {
  const errors: string[] = []
  for (const [id, c] of Object.entries(sheet.items?.choose ?? {})) {
    for (const key of ['when', 'unless'] as const)
      if (c[key] !== undefined)
        errors.push(...validateCondition(c[key], `${at}${choose}.${id}.${key}`))
    if (c.effects && c.buy)
      errors.push(`${at}${choose}.${id}.effects: what's bought is given (buy)`)
    if (c.from.startsWith('self.places.') && !c.effects)
      errors.push(`${at}${choose}.${id}.effects: what it does to the one chosen, already its own`)
    if (c.buy) {
      const paid = /^self\.values\.(.+)$/.exec(c.buy.with)?.[1]
      if (paid === undefined || !(paid in sheet.values))
        errors.push(
          `${at}${choose}.${id}.buy.with: a value of this sheet, 'self.values.<id>'${paid ? ` (no value "${paid}")` : ''}`,
        )
      else if (isMadeOf(sheet, paid))
        errors.push(
          `${at}${choose}.${id}.buy.with: "${paid}" is made of others, nothing is taken from it`,
        )
      if (!/^item\.[^.]+$/.test(c.buy.price))
        errors.push(`${at}${choose}.${id}.buy.price: a field of the entries, 'item.<field>'`)
    }
  }
  for (const [id, t] of Object.entries(sheet.tables ?? {})) {
    if (t.rolledOnly && t.chosenOnly)
      errors.push(`${at}tables.${id}: only rolled or only chosen, not both`)
    for (const key of ['when', 'unless'] as const)
      if (t[key] !== undefined)
        errors.push(...validateCondition(t[key], `${at}tables.${id}.${key}`))
  }
  for (const [id, t] of Object.entries(sheet.texts ?? {}))
    for (const key of ['when', 'unless'] as const)
      if (t[key] !== undefined) errors.push(...validateCondition(t[key], `${at}texts.${id}.${key}`))
  return errors
}

/**
 * What's wrong with a text that reads the sheet's own values (a bound, a `from`): a whole
 * `{{…}}`, no dice, and only `self.values.<id>` of this sheet; an item field's bound, also
 * `item.<field>` of the item's other fields (`itemFields`).
 */
function ownErrors(
  sheet: Sheet,
  written: string,
  at: string,
  expected: string,
  itemFields?: readonly string[],
): string[] {
  const expression = variableOf(written)
  if (expression === undefined) return [`${at}: ${expected}`]
  if (rollsIn(expression)) return [`${at}: no dice (it would change each time it's read)`]
  const errors: string[] = []
  for (const name of namesIn(expression)) {
    const field = itemFields && name.match(/^item\.(.+)$/)?.[1]
    if (field !== undefined && field !== null && itemFields) {
      if (!itemFields.includes(field))
        errors.push(`${at}: no other item field "${field}" (${itemFields.join(', ') || 'none'})`)
      continue
    }
    const own = name.match(/^self\.values\.(.+)$/)?.[1]
    if (own === undefined)
      errors.push(
        `${at}: another value of this sheet is '{{self.values.<id>}}'${name in sheet.values ? ` (did you mean '{{self.values.${name}}}'?)` : ''}`,
      )
    else if (!(own in sheet.values)) errors.push(`${at}: no value "${own}" on this sheet`)
  }
  return errors
}

/**
 * What's wrong with a condition's written amount (`adds`): a whole `{{…}}`, no dice (it's
 * read again each time conditions are settled).
 */
function addsErrors(written: string, at: string): string[] {
  const expression = variableOf(written)
  if (expression === undefined) return [`${at}: a number or a whole '{{…}}'`]
  if (rollsIn(expression)) return [`${at}: no dice (it would change each time it's read)`]
  return []
}

/** Whether a written amount reads the world (anything but `self.*`). */
const amountReadsWorld = (written: string): boolean =>
  namesIn(variableOf(written) ?? '').some((n) => !/^self(\.|$)/.test(n))

/**
 * What a condition the character has adds to a value now: what its written amount last
 * read (kept on the character), else the sheet's number.
 */
function conditionAmount(
  sheet: Sheet | undefined,
  state: CharacterState,
  c: string,
  id: string,
): number {
  const written = sheet?.conditions[c]?.adds?.[id]
  if (typeof written === 'number') return written
  return written === undefined ? 0 : (state.conditions[c]?.adds?.[id] ?? 0)
}

/** The values a value is made of (`from`), by id. */
function fromNames(def: SheetValue): string[] {
  const expression = typeof def.from === 'string' ? variableOf(def.from) : undefined
  if (expression === undefined) return []
  return namesIn(expression).flatMap((n) => n.match(/^self\.values\.(.+)$/)?.[1] ?? [])
}

/** A value made of itself, through others (`a → b → a`), if any. */
function fromCycle(sheet: Sheet): string[] | undefined {
  const state: Record<string, 'open' | 'done'> = {}
  const visit = (id: string, path: string[]): string[] | undefined => {
    if (state[id] === 'done') return undefined
    if (state[id] === 'open') return [...path.slice(path.indexOf(id)), id]
    state[id] = 'open'
    const def = sheet.values[id]
    for (const next of def ? fromNames(def) : []) {
      const loop = visit(next, [...path, id])
      if (loop) return loop
    }
    state[id] = 'done'
    return undefined
  }
  for (const id of Object.keys(sheet.values)) {
    const loop = visit(id, [])
    if (loop) return loop
  }
  return undefined
}

/** The values made of others, each after the ones it's made of. */
function fromOrder(sheet: Sheet): string[] {
  let order = orders.get(sheet)
  if (!order) orders.set(sheet, (order = orderFrom(sheet)))
  return order
}

/** Each sheet's order, worked out once: a sheet read doesn't change. */
const orders = new WeakMap<Sheet, string[]>()

function orderFrom(sheet: Sheet): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const visit = (id: string, depth: number) => {
    if (seen.has(id) || depth > Object.keys(sheet.values).length) return
    seen.add(id)
    const def = sheet.values[id]
    if (!def?.from) return
    for (const next of fromNames(def)) visit(next, depth + 1)
    out.push(id)
  }
  for (const id of Object.keys(sheet.values)) visit(id, 0)
  return out
}

/** A text of the sheet's own values as it reads now (a bound, a `from`), if a number. */
function readOwn(written: string, values: Record<string, number>): number | undefined {
  const n = evaluate(written, lookupIn({ self: { values } }))
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined
}

/** Whether a value is made of others (`from`), so nothing writes it. */
export const isMadeOf = (sheet: Sheet, id: string): boolean => sheet.values[id]?.from !== undefined

/** Whether a condition holds by itself (`when`), so nothing sets or clears it. */
export const holdsByItself = (sheet: Sheet, id: string): boolean =>
  sheet.conditions[id]?.when !== undefined

/**
 * Whether a condition's `when` or `unless` reads the world (anything but `self.*`): it's
 * settled only where there's a world, and stays as last seen elsewhere.
 */
export function readsWorld(sheet: Sheet, id: string): boolean {
  const { when, unless } = sheet.conditions[id] ?? {}
  return [when, unless].some(
    (c) => c !== undefined && conditionNames(c).some((n) => !/^self(\.|$)/.test(n)),
  )
}

/** Every name a condition reads: its keys and the `{{…}}` it compares with. */
function conditionNames(condition: unknown): string[] {
  if (typeof condition !== 'object' || condition === null) return []
  const out: string[] = []
  const texts = (v: unknown): void => {
    if (typeof v === 'string') {
      for (const m of v.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)) out.push(...namesIn(m[1]))
    } else if (Array.isArray(v)) v.forEach(texts)
    else if (typeof v === 'object' && v !== null) Object.values(v).forEach(texts)
  }
  for (const [key, value] of Object.entries(condition)) {
    if ((key === 'all' || key === 'any') && Array.isArray(value))
      value.forEach((c) => out.push(...conditionNames(c)))
    else if (key === 'not' && typeof value === 'object' && value !== null && !isComparison(value))
      out.push(...conditionNames(value))
    else {
      out.push(key)
      texts(value)
    }
  }
  return out
}

const COMPARISONS = ['eq', 'not', 'in', 'gt', 'gte', 'lt', 'lte', 'exists']
const isComparison = (v: object): boolean =>
  !Array.isArray(v) && Object.keys(v).some((k) => COMPARISONS.includes(k))

/**
 * The thresholds of a value's tones as they read now: the sheet's values in braces read
 * (`'{{self.values.capacity}}'` → `8`); numbers and shares as written. One that can't be
 * read is left out.
 */
export function tonesNow(
  tones: Record<string, Tone> | undefined,
  values: Record<string, number>,
): Record<string, Tone> | undefined {
  if (!tones || !Object.keys(tones).some((k) => k.startsWith('{{'))) return tones
  const out: Record<string, Tone> = {}
  for (const [key, tone] of Object.entries(tones)) {
    const at = key.startsWith('{{') ? readOwn(key, values) : key
    if (at !== undefined) out[String(at)] = tone
  }
  return out
}

/** What a value is shown against now: its `of` read, else its max. */
export function shownAgainst(sheet: Sheet, state: CharacterState, id: string): number | undefined {
  const of = sheet.values[id]?.of
  if (of === undefined) return boundsOf(sheet, state, id).max
  return typeof of === 'number' ? of : readOwn(of, state.values)
}

/** The displays drawn against a max: what a sheet's main value is by default. */
const MEASURED: readonly Display[] = ['bar', 'boxes', 'ticks', 'of', 'dial']

/**
 * The value that says at a glance how a character of this sheet is: its `main`, else its
 * first value drawn against a max; none when it has neither.
 */
export function mainValue(sheet: Pick<Sheet, 'main' | 'values'>): string | undefined {
  if (sheet.main !== undefined) return sheet.values[sheet.main] ? sheet.main : undefined
  return Object.entries(sheet.values).find(([, v]) => MEASURED.includes(displayOf(v)))?.[0]
}

/**
 * Whether a value drawn as a yes or no (`display: check`) is ticked: over its min (`0` when
 * it has none). Ticking it sets its max (`1` when it has none); clearing it, its min.
 */
export const isTicked = (value: number, min = 0): boolean => value > min

/** How a value of a sheet (or a relation's number) is shown; `track: true` is `boxes`. */
export function displayOf(def: { display?: Display; track?: boolean }): Display {
  return def.display ?? (def.track ? 'boxes' : 'number')
}

/**
 * The tone of a value from the `tones` it declares (the one of the highest threshold at or
 * under it), or none. A threshold written as a share (`50%`) is that share of its `max`
 * now; without a max it counts for nothing.
 */
export function toneOf(
  tones: Record<string, Tone> | undefined,
  value: number,
  max?: number,
): Tone | undefined {
  let best: { at: number; tone: Tone } | undefined
  for (const [key, tone] of Object.entries(tones ?? {})) {
    const at = key.endsWith('%')
      ? max === undefined
        ? undefined
        : (Number(key.slice(0, -1)) / 100) * max
      : Number(key)
    if (at !== undefined && at <= value && (!best || at > best.at)) best = { at, tone }
  }
  return best?.tone
}

/** The id of a named level, written alone or with its name. */
export const levelId = (level: string | { id: string }): string =>
  typeof level === 'string' ? level : level.id

/** What's wrong with how a value says it's shown. */
/** A sheet's builds, one or a list of them, in order (none: an empty list). */
export function buildsOf(sheet: Sheet): SheetBuild[] {
  if (!sheet.build) return []
  return Array.isArray(sheet.build) ? sheet.build : [sheet.build]
}

/** The build a value is made with, if any: a value is in one at most. */
const buildOf = (sheet: Sheet, id: string): SheetBuild | undefined =>
  buildsOf(sheet).find((b) => b.values.includes(id))

/** Whether a value may take a number of its build's array (`only`). */
export const mayTake = (b: SheetBuild, id: string, n: number): boolean =>
  b.only?.[String(n)]?.includes(id) ?? true

/**
 * The numbers of a build's array placed among its values, in the order given, each where it
 * may go (`only`): a number finding its values taken moves another along. Undefined when they
 * can't all be placed.
 */
export function placeArray(
  b: SheetBuild,
  order: readonly string[] = b.values,
): BuildArranged | undefined {
  const array = b.array ?? []
  const holds = new Map<string, number>()
  const place = (at: number, tried: Set<string>): boolean => {
    const may = order.filter((id) => mayTake(b, id, array[at]!))
    const free = may.find((id) => !holds.has(id))
    if (free !== undefined) {
      holds.set(free, at)
      return true
    }
    for (const id of may) {
      if (tried.has(id)) continue
      tried.add(id)
      if (place(holds.get(id)!, tried)) {
        holds.set(id, at)
        return true
      }
    }
    return false
  }
  if (!array.every((_, at) => place(at, new Set()))) return undefined
  return Object.fromEntries([...holds].map(([id, at]) => [id, array[at]!]))
}

/** What's wrong with one of a sheet's builds: values it hasn't, or that can't be spread. */
function buildErrors(sheet: Sheet, b: SheetBuild, path: string): string[] {
  const errors: string[] = []
  b.values.forEach((id, i) => {
    const v = sheet.values[id]
    const at = `${path}.values.${i}`
    if (!v) return errors.push(`${at}: the sheet has no value "${id}"`)
    if (b.values.indexOf(id) !== i) errors.push(`${at}: "${id}" twice`)
    if (v.from !== undefined) errors.push(`${at}: "${id}" is made of others (from), never set`)
    if (v.default !== undefined && typeof v.default !== 'number')
      errors.push(`${at}: "${id}" starts from a number to spread points on, not dice`)
    if (v.steps) errors.push(`${at}: "${id}" has steps; spread points on plain numbers`)
  })
  if (b.min !== undefined && b.max !== undefined && b.min > b.max)
    errors.push(`${path}.min: more than its max`)
  if (b.points === undefined && b.array === undefined && b.with === undefined)
    errors.push(`${path}: points to spread, an array to arrange, or both`)
  if (b.points !== undefined && b.with !== undefined)
    errors.push(`${path}.with: points of a value, or a number of points, not both`)
  const paid = spentValue(b)
  if (paid !== undefined) {
    const v = sheet.values[paid]
    if (!v) errors.push(`${path}.with: the sheet has no value "${paid}"`)
    else if (v.from !== undefined)
      errors.push(`${path}.with: "${paid}" is made of others (from), never spent`)
    if (b.values.includes(paid)) errors.push(`${path}.with: "${paid}" is one of its values`)
  }
  if (b.adds !== undefined && !b.array) errors.push(`${path}.adds: no array to add`)
  for (const [n, ids] of Object.entries(b.only ?? {})) {
    if (!b.array?.includes(Number(n))) errors.push(`${path}.only.${n}: not in its array`)
    for (const id of ids)
      if (!b.values.includes(id)) errors.push(`${path}.only.${n}: "${id}" isn't one of its values`)
  }
  if (b.cost && !Array.isArray(b.cost)) {
    const groups = new Set(b.values.map((id) => sheet.values[id]?.group))
    for (const key of Object.keys(b.cost))
      if (!b.values.includes(key) && !groups.has(key))
        errors.push(`${path}.cost.${key}: neither one of its values nor one of their groups`)
  }
  if (b.array && b.array.length > b.values.length)
    errors.push(`${path}.array: ${b.array.length} numbers for ${b.values.length} values`)
  else if (b.array && !placeArray(b))
    errors.push(`${path}.only: its numbers can't all be placed among the values that may take them`)
  return errors
}

/** Why the points a new character spreads (`build`) aren't right yet: one entry each. */
export type BuildProblem =
  | { code: 'ARRAY_LEFT'; left: number[] }
  | { code: 'POINTS_LEFT'; left: number }
  | { code: 'POINTS_OVER'; over: number }
  | { code: 'ABOVE_MAX'; value: string; max: number }
  | { code: 'BELOW_MIN'; value: string; min: number }
  | { code: 'TOO_MANY_LOWER'; lower: number }
  | { code: 'TOO_MANY_HIGHER'; higher: number }

/**
 * The numbers of the builds' arrays given to their values so far (`arranged`, by value), read
 * where they are: each value's start, the numbers not placed yet. Without an array, nothing.
 */
export type BuildArranged = Record<string, number>

/**
 * Where a value of a build starts (the number of the array it was given, in place of its
 * default or, with `adds`, on top of it), and the least and most it may be as it's made.
 */
export function buildRange(
  sheet: Sheet,
  id: string,
  arranged: BuildArranged = {},
  /** Where the values stand once the steps before the build made them (a build asked late). */
  starts?: Readonly<Record<string, number>>,
): { start: number; min?: number; max?: number } {
  const v = sheet.values[id]
  const b = buildOf(sheet, id)
  const own = starts?.[id] ?? (typeof v?.default === 'number' ? v.default : 0)
  const given = arranged[id]
  const start = given === undefined ? own : b?.adds ? own + given : given
  const bounds = (bound: unknown) => (typeof bound === 'number' ? bound : undefined)
  const min = b?.min ?? bounds(v?.min)
  // None above the last step it prices (`cost`).
  const priced = b && costOf(sheet, b, id)?.length
  const bound = b?.max ?? bounds(v?.max)
  // And none more than `rise` steps above where it starts.
  const most = b?.rise === undefined ? bound : Math.min(start + b.rise, bound ?? start + b.rise)
  const max = priced === undefined ? most : Math.min(priced, most ?? priced)
  return { start, ...(min !== undefined && { min }), ...(max !== undefined && { max }) }
}

/** The value a build's points are of (`with: self.values.xp` → `xp`), if any. */
export function spentValue(b: SheetBuild): string | undefined {
  return b.with?.slice('self.values.'.length)
}

/**
 * How many points a build spreads: its `points`, or those of the value it spends (`with`), as
 * the character has it at the step (`starts`, else the sheet's start for it).
 */
export function buildPoints(
  sheet: Sheet,
  b: SheetBuild,
  starts?: Readonly<Record<string, number>>,
): number {
  if (b.points !== undefined) return b.points
  const paid = spentValue(b)
  if (paid === undefined) return 0
  const start = sheet.values[paid]?.default
  return starts?.[paid] ?? (typeof start === 'number' ? start : 0)
}

/**
 * What reaching each step of one of a build's values costs (`cost`: its own list, its group's,
 * or the build's), from 1 up; undefined: a point a step.
 */
export function costOf(sheet: Sheet, b: SheetBuild, id: string): number[] | undefined {
  if (!b.cost) return undefined
  if (Array.isArray(b.cost)) return b.cost
  const group = sheet.values[id]?.group
  return b.cost[id] ?? (group !== undefined ? b.cost[group] : undefined)
}

/**
 * The points a value of a build spends going from `from` to `to` (given back going down): each
 * step its price (`cost`), a point a step without one or below 1.
 */
export function stepsCost(prices: readonly number[] | undefined, from: number, to: number): number {
  if (!prices) return to - from
  const price = (k: number) => (k < 1 ? 1 : (prices[k - 1] ?? prices[prices.length - 1]!))
  let n = 0
  for (let k = from + 1; k <= to; k++) n += price(k)
  for (let k = from; k > to; k--) n -= price(k)
  return n
}

/** What raising a value of a build one step more costs (`Infinity`: it may not go higher). */
export function nextStepCost(
  sheet: Sheet,
  b: SheetBuild,
  id: string,
  now: number,
  arranged: BuildArranged = {},
  starts?: Readonly<Record<string, number>>,
): number {
  const { max } = buildRange(sheet, id, arranged, starts)
  if (max !== undefined && now >= max) return Infinity
  return stepsCost(costOf(sheet, b, id), now, now + 1)
}

/** The numbers of a build's `array` not given to any value yet, in the array's order. */
export function arrayLeft(b: SheetBuild, arranged: BuildArranged = {}): number[] {
  const left = [...(b.array ?? [])]
  for (const id of b.values) {
    const n = arranged[id]
    if (n === undefined || !mayTake(b, id, n)) continue
    const at = left.indexOf(n)
    if (at >= 0) left.splice(at, 1)
  }
  return left
}

/**
 * Gives a value one of its build's array's numbers (`undefined`: takes back the one it has):
 * when none of that number is left, the value that holds one takes this value's number instead
 * (they swap; one it may not take goes back to those to place). The points raised on each stay
 * raised on its new start. A number the value may not take changes nothing.
 */
export function arrangeBuild(
  sheet: Sheet,
  arranged: BuildArranged,
  values: Record<string, number>,
  id: string,
  n: number | undefined,
): { arranged: BuildArranged; values: Record<string, number> } {
  const b = buildOf(sheet, id)
  if (!b || (n !== undefined && !mayTake(b, id, n))) return { arranged, values }
  const next = { ...arranged }
  const out = { ...values }
  const give = (key: string, number: number | undefined) => {
    const was = buildRange(sheet, key, arranged).start
    const raised = (values[key] ?? was) - was
    if (number === undefined) {
      delete next[key]
      delete out[key]
    } else {
      next[key] = number
      out[key] = buildRange(sheet, key, next).start + raised
    }
  }
  if (n !== undefined && arranged[id] !== n && !arrayLeft(b, arranged).includes(n)) {
    const holder = b.values.find((k) => k !== id && arranged[k] === n)
    const mine = arranged[id]
    if (holder) give(holder, mine !== undefined && mayTake(b, holder, mine) ? mine : undefined)
  }
  give(id, n)
  return { arranged: next, values: out }
}

/** How many points of a build the values given spend (a value under its start gives one back). */
export function buildSpent(
  sheet: Sheet,
  b: SheetBuild,
  values: Record<string, number>,
  arranged: BuildArranged = {},
  starts?: Readonly<Record<string, number>>,
): number {
  return b.values.reduce((n, id) => {
    const { start } = buildRange(sheet, id, arranged, starts)
    return n + stepsCost(costOf(sheet, b, id), start, values[id] ?? start)
  }, 0)
}

/**
 * Why the values given aren't a new character's build yet (numbers of its array not placed,
 * points left or too many spent, a value past what it may be as made, too many below their
 * start); empty when they're right. `arranged` is what each value was given of the array;
 * `builds`, which of the sheet's (all of them by default).
 */
export function buildProblems(
  sheet: Sheet,
  values: Record<string, number>,
  arranged: BuildArranged = {},
  builds: readonly SheetBuild[] = buildsOf(sheet),
  starts?: Readonly<Record<string, number>>,
): BuildProblem[] {
  return builds.flatMap((b) => {
    const problems: BuildProblem[] = []
    if (b.array) {
      const left = arrayLeft(b, arranged)
      const placed = b.values.filter((id) => arranged[id] !== undefined).length
      // A number placed that the array hasn't (or too many of one) is one too many.
      if (left.length > 0 || placed !== b.array.length) problems.push({ code: 'ARRAY_LEFT', left })
    }
    let lower = 0
    let higher = 0
    for (const id of b.values) {
      const { start, min, max } = buildRange(sheet, id, arranged, starts)
      const n = values[id] ?? start
      if (max !== undefined && n > max) problems.push({ code: 'ABOVE_MAX', value: id, max })
      if (min !== undefined && n < min) problems.push({ code: 'BELOW_MIN', value: id, min })
      if (n < start) lower++
      if (n > start) higher++
    }
    if (b.lower !== undefined && lower > b.lower)
      problems.push({ code: 'TOO_MANY_LOWER', lower: b.lower })
    if (b.higher !== undefined && higher > b.higher)
      problems.push({ code: 'TOO_MANY_HIGHER', higher: b.higher })
    const points = buildPoints(sheet, b, starts)
    const spent = buildSpent(sheet, b, values, arranged, starts)
    // With prices, points that buy nothing more may be left (one point, and every step costs two).
    const buys = (left: number) =>
      !b.cost ||
      b.values.some((id) => {
        const now = values[id] ?? buildRange(sheet, id, arranged, starts).start
        return nextStepCost(sheet, b, id, now, arranged, starts) <= left
      })
    // Points of a value (`with`) not spent are kept for later.
    if (spent < points && b.with === undefined && buys(points - spent))
      problems.push({ code: 'POINTS_LEFT', left: points - spent })
    if (spent > points) problems.push({ code: 'POINTS_OVER', over: spent - points })
    return problems
  })
}

/**
 * A character once what a build spread is taken from the value it spends (`with`), from where
 * its values started (`starts`, else the sheet's starts): as it was without one.
 */
function paidFor(
  sheet: Sheet,
  made: CharacterState,
  b: SheetBuild,
  starts?: Readonly<Record<string, number>>,
): CharacterState {
  const paid = spentValue(b)
  if (paid === undefined) return made
  const spent = buildSpent(sheet, b, made.values, {}, starts)
  if (!spent) return made
  return { ...made, values: { ...made.values, [paid]: (made.values[paid] ?? 0) - spent } }
}

/**
 * The values of builds that are right for a new character nobody spread by hand: each array's
 * numbers in the order of its values, then its points one by one among those that take them.
 * Undefined for a sheet without `build`.
 */
export function defaultBuild(
  sheet: Sheet,
  /** Where the values of a build asked late stand once the steps before it made them. */
  starts?: Readonly<Record<string, number>>,
): Record<string, number> | undefined {
  const builds = buildsOf(sheet)
  if (!builds.length) return undefined
  // A build asked late starts where the steps before it leave its values: without them, it's
  // left to its step (makeCharacter spreads it there by default).
  const late = starts ? [] : lateBuilds(sheet)
  let values: Record<string, number> = {}
  for (const [at, b] of builds.entries()) {
    if (late.includes(at)) continue
    const arranged = placeArray(b) ?? {}
    for (const id of b.values) values[id] = buildRange(sheet, id, arranged, starts).start
    // A value's points (`with`) are its own to spend: by default, kept.
    const points = b.with !== undefined ? 0 : buildPoints(sheet, b, starts)
    for (let moved = true; moved && buildSpent(sheet, b, values, arranged, starts) < points;) {
      moved = false
      for (const id of b.values) {
        const { max } = buildRange(sheet, id, arranged, starts)
        const next = { ...values, [id]: values[id]! + 1 }
        if (max !== undefined && next[id]! > max) continue
        if (buildSpent(sheet, b, next, arranged, starts) > points) continue
        values = next
        moved = true
      }
    }
  }
  return values
}

function looksErrors(
  v: {
    display?: Display
    track?: boolean
    max?: unknown
    of?: unknown
    tones?: Record<string, Tone>
    levels?: (string | { id: string })[]
    ticks?: number
  },
  at: string,
  own = false,
): string[] {
  const errors: string[] = []
  const display = displayOf(v)
  const against = v.max ?? v.of
  if (v.track && v.display && v.display !== 'boxes')
    errors.push(`${at}: track: true is display: boxes, not ${v.display}`)
  if (DISPLAYS_WITH_MAX.includes(display) && against === undefined)
    errors.push(
      `${at}: display: ${display} needs a max${own && (display === 'of' || display === 'bar') ? ' (or an of)' : ''}`,
    )
  else if (v.max === undefined && v.of !== undefined && display !== 'of' && display !== 'bar')
    errors.push(`${at}: display: ${display} needs a max (of is shown only by of and bar)`)
  if (against === undefined && Object.keys(v.tones ?? {}).some((k) => k.endsWith('%')))
    errors.push(`${at}.tones: a share (50%) needs a max${own ? ' or an of' : ''}`)
  if (!own && Object.keys(v.tones ?? {}).some((k) => k.startsWith('{{')))
    errors.push(`${at}.tones: a whole number or a share (50%) here`)
  if (display === 'levels' && !v.levels) errors.push(`${at}: display: levels needs its levels`)
  if (v.levels && display !== 'levels') errors.push(`${at}.levels: only with display: levels`)
  if (v.ticks !== undefined && display !== 'ticks')
    errors.push(`${at}.ticks: only with display: ticks`)
  const ids = (v.levels ?? []).map(levelId)
  const twice = ids.find((id, i) => ids.indexOf(id) !== i)
  if (twice) errors.push(`${at}.levels: "${twice}" twice`)
  return errors
}

/** A relation from a character to anything with a reference (`character:id`, `poi:id`…). */
export interface Relation {
  to: string
  kind: string
  value?: number
}

export interface CharacterState {
  id: string
  /** The sheet's full id (`pack/id`). */
  sheet: string
  name?: string
  values: Record<string, number>
  /**
   * The conditions the character has, each with when it began (game time), if known, and
   * how many rounds or turns are left of one given for a while (`lasts`).
   */
  conditions: Record<
    string,
    {
      since?: number
      left?: number
      by?: string[]
      /** What its written `adds` read the last time conditions were settled, by value. */
      adds?: Record<string, number>
    }
  >
  tags: string[]
  relations: Relation[]
  /** What it has (absent: nothing), in the order shown. */
  items?: ItemState[]
  /** What it has written, by its sheet's `texts` (a vow, a bond); absent: nothing. */
  texts?: Record<string, string>
  /** Places of its own, besides its sheet's (an odd creature's), by id. */
  places?: Record<string, OwnPlace>
  /** The template it's a copy of: its id and the bestiary's full id (`pack/id`). */
  template?: { id: string; from: string }
  /**
   * How it's drawn small (its face in a fight, its token): a bundled icon's id
   * (`game:wolf-head`); absent, its template's, else its initial.
   */
  token?: { icon: string }
  /**
   * Its portrait, by the id of a picture in the user's image library (docs/character-pictures.md):
   * shown on its card and, where it's drawn small, instead of its token's icon.
   */
  picture?: string
  /**
   * What it rolled as it was made, by value (a start of dice: `default: '{{3d6}}'`): shown,
   * and rolled again, while its values are still what they rolled (`startRolls`).
   */
  rolled?: Record<string, number>
}

/** Whether a value's start rolls dice (`'{{3d6}}'`), not only reads others. */
export const rollsAtStart = (start: number | string | undefined): start is string =>
  typeof start === 'string' && rollsIn(start.replace(/^\{\{|\}\}$/g, ''))

/** A value's start: its number, its dice rolled (seeded by `key`), or 0. */
function startOf(
  start: number | string | undefined,
  key: string,
  /** The values it starts beside, read as `self.values.*` (`'{{self.values.toughness}}'`). */
  values: Record<string, number> = {},
): number {
  if (typeof start !== 'string') return start ?? 0
  const n = resolveChange(start, { self: { values } }, momentRoller(key))
  return typeof n === 'number' ? n : 0
}

/**
 * What a table rolled as a character is made came up with (`RollStartTable`): its text, and
 * its effects on the character (`self.values.might: 1`, `self.items.rope: 1`); `error` when it
 * couldn't be rolled.
 */
export interface StartRolled {
  text?: string
  /** The row that came up, or that the player took (its id). */
  row?: string
  /** The rows there were, for the player to take one instead (absent: it's only rolled). */
  rows?: { id: string; text: string }[]
  /**
   * The chosen tables (`choose:`) its row led to, each the player's to choose in the same step:
   * its key (`<step>>pack/table`, where the host keeps the player's row), its rows and the one
   * taken (the player's, else one at random).
   */
  choices?: {
    key: string
    table: string
    /** The table's name, in the language asked. */
    name?: string
    rows: { id: string; text: string }[]
    row: string
  }[]
  effects: Record<string, number | string>
  error?: string
}

/**
 * Rolls one of a sheet's `tables` for a character being made (the host's: engines don't roll
 * each other's tables), seeing it as the steps before made it (`self`, `chosen`).
 */
export type RollStartTable = (
  id: string,
  table: StartTable,
  context: { self: Record<string, unknown>; chosen: Record<string, string[]> },
) => StartRolled | undefined

/** One step of making a character as it went: whether it was asked, and what a table rolled. */
export interface MadeStep {
  step: CreationStep
  /**
   * A choice's entries the character may take now (its `where` and their `needs`, read on it as
   * the steps before made it), when the host says which there are (`MakeOptions.offers`).
   */
  entries?: string[]
  /** Whether it was asked (its `when` / `unless` on the steps before). */
  open: boolean
  rolled?: StartRolled
  /**
   * A choice that buys (`buy`): what the value paid with had (`budget`), what was spent, and
   * whether more was chosen than it pays for (`over`: those past it aren't bought).
   */
  buy?: { budget: number; spent: number; over: boolean }
  /**
   * A build asked after a table or a choice (the sheet's `order`): its values as the steps
   * before it made them, where its points start from.
   */
  starts?: Record<string, number>
}

/** What an entry costs to a choice that buys (its `buy.price` field; 0 without one). */
export function entryPrice(choice: ItemChoice, entry: string, items?: ItemLookup): number {
  const field = choice.buy?.price.replace(/^item\./, '')
  const n = field === undefined ? undefined : items?.(entry)?.item[field]
  return typeof n === 'number' && Number.isFinite(n) ? n : 0
}

/** The value a choice that buys pays with (`buy.with: self.values.<id>`). */
export const paidWith = (choice: ItemChoice): string | undefined =>
  /^self\.values\.(.+)$/.exec(choice.buy?.with ?? '')?.[1]

/** Whether a step's `when` / `unless` let it be asked, read on what was made before it. */
function stepOpen(
  def: { when?: Condition; unless?: Condition },
  context: Record<string, unknown>,
): boolean {
  if (def.when !== undefined && !matches(def.when, context)) return false
  return !(def.unless !== undefined && matches(def.unless, context))
}

/**
 * Effects on `self.*` as the character takes them: the names in brackets read (`[entry]`), what's
 * written worked out on what's seen (`'-{{self.values.level * 3}}'`), its dice rolled.
 */
const selfEffects = (
  effects: Record<string, number | string>,
  seen: Record<string, unknown>,
  roller: Roller,
): Record<string, number | string> =>
  Object.fromEntries(
    Object.entries(effects).flatMap(([written, change]) => {
      const path = (written.includes('[') && namedPath(seen, written)) || written
      if (!path.startsWith('self.')) return []
      const now = resolveChange(change, seen, roller)
      return [[path.slice('self.'.length), typeof now === 'number' ? now : String(now)]]
    }),
  )

/**
 * What a choice offers a character as it is now: its catalogue's entries (`listed`) its
 * `where` keeps and whose `needs` it meets, or what it has in the place named; undefined when
 * nobody says what's in the catalogue.
 */
function choiceOffers(
  sheet: Sheet,
  made: CharacterState,
  choice: ItemChoice,
  listed: readonly string[] | undefined,
  items: ItemLookup | undefined,
  context: Record<string, unknown>,
): string[] | undefined {
  const place = /^self\.places\.(.+)$/.exec(choice.from)?.[1]
  const ids =
    place !== undefined
      ? [...new Set((made.items ?? []).filter((i) => i.place === place).map((i) => i.id))]
      : listed
  return ids?.filter((id) => {
    const item = items?.(id)?.item
    if (!item) return place !== undefined && choice.where === undefined
    if (
      choice.where !== undefined &&
      !matches(choice.where, { ...context, item: entryFacts(id, item), candidate: id })
    )
      return false
    return place !== undefined || needsHold(sheet.items, made, id, item)
  })
}

/** A new character with the sheet's defaults (a value without one starts at 0), then `init`. */
export function createCharacter(
  sheet: Sheet,
  sheetId: string,
  init: Partial<CharacterState> & { id: string },
  /** The system's catalogues: a new character without items gets the sheet's `items.start`. */
  items?: ItemLookup,
  /**
   * What was chosen for each of the sheet's `items.choose`, by its id (entries' ids); a
   * choice not here gives its `default`.
   */
  chosen?: Record<string, string[]>,
  /** Rolls the sheet's `tables` (absent: none is rolled). */
  roll?: RollStartTable,
): CharacterState {
  return makeCharacter(sheet, sheetId, init, { items, chosen, roll }).character
}

/** How a character is made step by step (`makeCharacter`). */
export interface MakeOptions {
  /** The system's catalogues: a new character without items gets the sheet's `items.start`. */
  items?: ItemLookup
  /** What was chosen for each of the sheet's `items.choose`; a choice not here gives its `default`. */
  chosen?: Record<string, string[]>
  /** Rolls the sheet's `tables` (absent: none is rolled). */
  roll?: RollStartTable
  /** Each choice's entries in its catalogue, to tell which it may take (`MadeStep.entries`). */
  offers?: Record<string, readonly string[]>
  /** Already made, getting better (an advance): given things on top of those it has. */
  again?: boolean
  /**
   * Made where nobody chooses (with the sheet's defaults): a build asked late (`order`) that
   * nobody spread is spread as the sheet does by default, from where the steps before left it.
   * Absent: its points stay unspent, as any build nobody spread.
   */
  whole?: boolean
  /**
   * What its starting rolls are rolled with (as `rollAgain` rolls them); absent, the sheet's
   * and the character's ids: the same for the same character.
   */
  seed?: string
}

/**
 * A new character made step by step (`creationSteps`): its values (the build's and the rolls'
 * given in `init`), what it starts with, then each table and choice in order, each asked only
 * if its `when` / `unless` holds on the character as the steps before made it (`self.*`) and
 * what they chose (`chosen.<choice>`); with each step, whether it was asked and what it rolled.
 */
export function makeCharacter(
  sheet: Sheet,
  sheetId: string,
  init: Partial<CharacterState> & { id: string },
  { items, chosen, roll, seed, offers, again, whole }: MakeOptions = {},
): { character: CharacterState; steps: MadeStep[] } {
  // A build asked after a table or a choice gives its values at its step, from where the steps
  // before it left them: until then, they're as the sheet starts them.
  const late = new Set(lateBuilds(sheet))
  const builds = buildsOf(sheet)
  const given: Record<string, number> = { ...init.values }
  for (const at of late) for (const id of builds[at]!.values) delete given[id]
  // In the sheet's order, each default reading the values given and those before it
  // (`default: '{{self.values.toughness}}'`: health starting at a maximum rolled).
  const values: Record<string, number> = { ...given }
  const rolled: Record<string, number> = {}
  for (const [id, v] of Object.entries(sheet.values)) {
    // Dice are rolled once for each character, the same for the same one (its id).
    const key = seed !== undefined ? `${seed}|${id}` : `${sheetId}|${init.id}|${id}`
    values[id] = given[id] ?? startOf(v.default, key, values)
    if (given[id] === undefined && rollsAtStart(v.default)) rolled[id] = values[id]
  }
  let made: CharacterState = {
    sheet: sheetId,
    conditions: {},
    tags: [],
    relations: [],
    ...(Object.keys(rolled).length && { rolled }),
    ...init,
    values: { ...values, ...given },
  }
  // What it starts with: the sheet's, from the catalogues (one nobody has is left out), in
  // the room its values give it (made of others, worked out first).
  settle(sheet, made, [], {})
  const fresh = init.items === undefined || !!again
  if (fresh && !again && items)
    for (const [id, count] of Object.entries(sheet.items?.start ?? {}))
      itemEffect(sheet.items, made, id, count, items, [])
  settle(sheet, made, [], {})
  // What it rolled, as it reads once settled (within its bounds), before the steps after it
  // change it (a purse spent at the market).
  if (made.rolled) {
    const values = made.values
    made.rolled = Object.fromEntries(Object.keys(made.rolled).map((id) => [id, values[id]!]))
  }
  // Those that start from others, not rolled (a health starting at its maximum), as they start.
  const full = Object.entries(sheet.values).flatMap(([id, v]) =>
    typeof v.default === 'string' && !rollsAtStart(v.default) && init.values?.[id] === undefined
      ? [{ id, start: v.default, was: made.values[id] }]
      : [],
  )
  const steps: MadeStep[] = []
  const so: Record<string, string[]> = {}
  for (const step of creationSteps(sheet)) {
    if (step.kind === 'build' && late.has(step.at)) {
      // Its points start from the values as made so far; what was spread is theirs from here.
      settle(sheet, made, [], {})
      // Not asked (its `when` / `unless` on the steps before): its values stay as they are.
      if (!stepOpen(builds[step.at]!, { self: characterFacts(made, sheet), chosen: { ...so } })) {
        steps.push({ step, open: false })
        continue
      }
      const ids = builds[step.at]!.values
      // And the value it spends (`with`), as many points as it has here.
      const paid = spentValue(builds[step.at]!)
      const starts = Object.fromEntries(
        [...ids, ...(paid !== undefined ? [paid] : [])].map((id) => [id, made.values[id] ?? 0]),
      )
      steps.push({ step, open: true, starts })
      // Nobody spread it: one made where nobody chooses (`whole`) has it spread as the sheet
      // does by default; otherwise unspent, as any build nobody spread.
      const own = ids.some((id) => init.values?.[id] !== undefined)
        ? init.values!
        : whole
          ? (defaultBuild({ ...sheet, build: builds[step.at]!, order: undefined }, starts) ?? {})
          : {}
      made = { ...made, values: { ...made.values } }
      for (const id of ids) if (own[id] !== undefined) made.values[id] = own[id]
      made = paidFor(sheet, made, builds[step.at]!, starts)
      continue
    }
    if (step.kind === 'build') {
      steps.push({ step, open: true })
      made = paidFor(sheet, made, builds[step.at]!)
      continue
    }
    if (step.kind !== 'choose' && step.kind !== 'table' && step.kind !== 'write') {
      steps.push({ step, open: true })
      continue
    }
    settle(sheet, made, [], {})
    const context = { self: characterFacts(made, sheet), chosen: { ...so } }
    if (step.kind === 'write') {
      // What it wrote comes with it (`init.texts`); one not asked is left out.
      const def = sheet.texts?.[step.id]
      const open = !!def && stepOpen(def, context)
      steps.push({ step, open })
      if (!open && made.texts && step.id in made.texts) {
        const texts = { ...made.texts }
        delete texts[step.id]
        made = { ...made, texts }
        if (!Object.keys(texts).length) delete made.texts
      }
      continue
    }
    if (step.kind === 'choose') {
      const choice = sheet.items?.choose?.[step.id]
      const open = !!choice && stepOpen(choice, context)
      if (!open || !choice) {
        steps.push({ step, open })
        continue
      }
      let entries = chosen?.[step.id] ?? choiceDefault(choice)
      const may = choiceOffers(sheet, made, choice, offers?.[step.id], items, context)
      if (may) entries = entries.filter((e) => may.includes(e))
      const offered = may && { entries: may }
      const paid = paidWith(choice)
      if (paid !== undefined) {
        // Bought in order while what it pays with lasts; what's past it isn't.
        const budget = valuesNow(sheet, made)[paid] ?? 0
        let spent = 0
        const bought: string[] = []
        for (const entry of entries.slice(0, choice.count ?? entries.length)) {
          const price = entryPrice(choice, entry, items)
          if (spent + price > budget) continue
          spent += price
          bought.push(entry)
        }
        const over = bought.length < entries.length
        steps.push({ step, open, ...offered, buy: { budget, spent, over } })
        entries = bought
        if (spent)
          made = applyCharacter(sheet, made, {
            type: 'change',
            effects: { [`values.${paid}`]: -spent },
          }).state
      } else steps.push({ step, open, ...offered })
      so[step.id] = entries
      if (choice.effects) {
        for (const entry of entries)
          made = applyCharacter(
            sheet,
            made,
            {
              type: 'change',
              effects: selfEffects(
                choice.effects,
                { ...context, entry },
                momentRoller(`${seed ?? init.id}|choose.${step.id}.${entry}`),
              ),
            },
            { items },
          ).state
        continue
      }
      if (fresh && items)
        for (const entry of entries) itemEffect(sheet.items, made, entry, 1, items, [])
      continue
    }
    const table = sheet.tables?.[step.id]
    const open = !!table && stepOpen(table, context)
    if (!open || !table || !roll) {
      steps.push({ step, open })
      continue
    }
    const out = roll(step.id, table, context)
    steps.push({ step, open, ...(out && { rolled: out }) })
    // Read by the steps after as what's chosen is (`chosen.calling: mystic`).
    if (out?.row !== undefined) so[step.id] = [out.row]
    const effects = selfEffects(
      out?.effects ?? {},
      context,
      momentRoller(`${sheetId}|${init.id}|tables.${step.id}`),
    )
    if (Object.keys(effects).length)
      made = applyCharacter(sheet, made, { type: 'change', effects }, { items }).state
  }
  settle(sheet, made, [], {})
  // What the steps after raised them from (a maximum an ability raises) raises them too, unless
  // a step changed them itself.
  const raised = full.filter(({ id, was }) => made.values[id] === was)
  if (raised.length) {
    const now = { ...valuesNow(sheet, made) }
    for (const { id, start } of raised)
      made.values[id] = now[id] = startOf(start, `${sheetId}|${init.id}|${id}`, now)
    settle(sheet, made, [], {})
  }
  return { character: made, steps }
}

/** The advances a character may take now (a sheet's `advances` whose `when` holds), in order. */
export function advancesReady(sheet: Sheet, state: CharacterState): string[] {
  const all = Object.entries(sheet.advances ?? {})
  if (!all.length) return []
  const context = { self: characterFacts(state, sheet) }
  return all.flatMap(([id, a]) => (stepOpen(a, context) ? [id] : []))
}

/** An object without some of its keys. */
function without<T extends object, K extends keyof T>(of: T, keys: readonly K[]): Omit<T, K> {
  const out = { ...of }
  for (const key of keys) delete out[key]
  return out
}

/**
 * The sheet an advance's steps are read on: the character's own, its steps the advance's, each
 * value starting at what it is now (without a character, at 0: to check what it asks).
 */
export function advanceSheet(sheet: Sheet, id: string, state?: CharacterState): Sheet {
  const a = sheet.advances?.[id]
  const now = state ? state.values : {}
  const rest = without(sheet, ['build', 'tables', 'texts', 'advances', 'order'])
  const items = without(sheet.items ?? ({} as NonNullable<Sheet['items']>), ['start', 'choose'])
  return {
    ...rest,
    values: Object.fromEntries(
      Object.entries(sheet.values).map(([key, v]) => [
        key,
        v.from === undefined ? { ...v, default: now[key] ?? 0 } : v,
      ]),
    ),
    ...(a?.build && { build: a.build }),
    ...(a?.tables && { tables: a.tables }),
    ...(a?.texts && { texts: a.texts }),
    ...((sheet.items || a?.choose) && {
      items: { ...items, ...(a?.choose && { choose: a.choose }) },
    }),
  } as Sheet
}

/** A character once an advance's `effects` are its own (what it spends, the level), before its steps. */
export function advancePaid(
  sheet: Sheet,
  state: CharacterState,
  id: string,
  items?: ItemLookup,
  seed = state.id,
): CharacterState {
  const effects = sheet.advances?.[id]?.effects
  if (!effects) return state
  return applyCharacter(
    sheet,
    state,
    {
      type: 'change',
      effects: selfEffects(
        effects,
        { self: characterFacts(state, sheet) },
        momentRoller(`${seed}|advances.${id}`),
      ),
    },
    { items },
  ).state
}

/**
 * A character getting better (`advances.<id>`): its effects, then its steps as a new
 * character's (`makeCharacter`) on the character as it is, with what was spread (`values`),
 * chosen and written; with how each step went.
 */
export function advanceCharacter(
  sheet: Sheet,
  state: CharacterState,
  id: string,
  {
    values,
    texts,
    ...options
  }: MakeOptions & { values?: Record<string, number>; texts?: Record<string, string> } = {},
): { character: CharacterState; steps: MadeStep[] } {
  const paid = structuredClone(advancePaid(sheet, state, id, options.items, options.seed))
  const was = without(paid, ['rolled'])
  return makeCharacter(
    advanceSheet(sheet, id, paid),
    paid.sheet,
    {
      ...was,
      values: { ...paid.values, ...values },
      ...((paid.texts || texts) && { texts: { ...paid.texts, ...texts } }),
    },
    { ...options, again: true },
  )
}

/** One value a character rolled as it was made: its dice as the sheet writes them, and what came up. */
export interface StartRoll {
  id: string
  dice: string
  value: number
}

/**
 * What a character rolled as it was made, while its values are still that (nothing has
 * changed them since: no trip, no edit): empty once one has changed, or with nothing rolled.
 */
export function startRolls(sheet: Sheet, state: CharacterState): StartRoll[] {
  const rolled = Object.entries(state.rolled ?? {})
  if (rolled.some(([id, n]) => state.values[id] !== n)) return []
  return rolledAsMade(sheet, state)
}

/** What a character rolled as it was made, whatever has changed its values since. */
export function rolledAsMade(sheet: Sheet, state: CharacterState): StartRoll[] {
  const rolled = Object.entries(state.rolled ?? {})
  return rolled.flatMap(([id, value]) => {
    const start = sheet.values[id]?.default
    return typeof start === 'string' ? [{ id, dice: start.replace(/^\{\{|\}\}$/g, ''), value }] : []
  })
}

/**
 * Its starting rolls rolled again (**Roll again**, seeded by `seed`): each value that rolled
 * as it was made rolls anew, and those whose start reads them (`'{{self.values.toughness}}'`)
 * start again from the new ones; the rest stays as it is.
 */
export function rollAgain(sheet: Sheet, state: CharacterState, seed: string): CharacterState {
  const values = { ...state.values }
  const rolled: Record<string, number> = {}
  for (const [id, v] of Object.entries(sheet.values)) {
    if (typeof v.default !== 'string') continue
    if (rollsAtStart(v.default)) {
      if (!(id in (state.rolled ?? {}))) continue
      values[id] = startOf(v.default, `${seed}|${id}`, values)
      rolled[id] = values[id]
    } else values[id] = startOf(v.default, `${seed}|${id}`, values)
  }
  const made: CharacterState = { ...state, values }
  settle(sheet, made, [], {})
  // As they read once settled (within their bounds).
  made.rolled = Object.fromEntries(Object.keys(rolled).map((id) => [id, made.values[id]!]))
  return made
}

/**
 * A copy of a template (docs/bestiary.md): a new character of its sheet with the template's
 * values, conditions, tags and items, each `{{…}}` read with `roller` and `context`
 * (so each copy rolls its own: `health: '{{2d4}}'`); what the template leaves out takes the
 * sheet's defaults, and its items the sheet's `items.start`.
 */
export function copyOf(
  sheet: Sheet,
  sheetId: string,
  template: Template,
  init: { id: string; name?: string; from: string },
  options: {
    roller?: Roller
    context?: Record<string, unknown>
    items?: ItemLookup
    /** Whom it's made as (the template's `copies`), with the same sheet. */
    as?: CharacterState
  } = {},
): CharacterState {
  const seen = options.context ?? {}
  const as = options.as?.sheet === sheetId ? options.as : undefined
  const read = (written: number | string): number | undefined => {
    const change = resolveChange(written, seen, options.roller)
    if (typeof change === 'number') return change
    const set = Number(change.replace(/^=/, ''))
    return Number.isFinite(set) ? set : undefined
  }
  const values = Object.fromEntries(
    Object.entries(template.values).flatMap(([id, w]) => {
      const n = read(w)
      return n === undefined ? [] : [[id, n]]
    }),
  )
  const made = createCharacter(
    sheet,
    sheetId,
    {
      id: init.id,
      ...(init.name !== undefined && { name: init.name }),
      values: { ...as?.values, ...values },
      conditions: Object.fromEntries(template.conditions.map((c) => [c, {}])),
      tags: [...new Set([...(as?.tags ?? []), ...template.tags])],
      ...(as ? { items: structuredClone(as.items ?? []) } : template.items && { items: [] }),
      template: { id: template.id, from: init.from },
    },
    options.items,
  )
  if (!template.items) return made
  const changes = Object.fromEntries(
    Object.entries(template.items).map(([id, w]) => [`items.${id}`, w]),
  )
  return applyCharacter(sheet, made, { type: 'change', effects: changes }, options).state
}

export type CharacterAction =
  /**
   * Changes, in the effects' syntax: `values.health: -1` (a number adds, `'=3'` sets,
   * `'-{{1d3}}'` a roll, `'+{{other}}'` a variable), `conditions.wounded: true` / `false`.
   */
  | { type: 'change'; effects: Record<string, number | string | boolean>; time?: number }
  | { type: 'tag' | 'untag'; tag: string }
  /** Adds the relation, or changes its value if it's there (`value` adds, like an effect). */
  | { type: 'relate'; to: string; kind: string; value?: number | string }
  | { type: 'unrelate'; to: string; kind?: string }
  /** An item, from a catalogue (`itemFromCatalogue`) or by hand; to its place or the first it fits. */
  | {
      type: 'addItem'
      item: Omit<ItemState, 'key' | 'fields'> & { fields?: Record<string, number> }
    }
  /** Takes an item out, with whatever is inside it. */
  | { type: 'removeItem'; key: string }
  /**
   * To a place (the sheet's, its own, or a container's key), or out of every place; with a
   * `count`, only that many of the stack.
   */
  | { type: 'moveItem'; key: string; place?: string; count?: number }
  /** An item's count or fields (a number adds, `'=N'` sets), its name or tags, by hand. */
  | {
      type: 'editItem'
      key: string
      count?: number | string
      fields?: Record<string, number | string>
      name?: string | null
      tags?: string[]
      /** Its own picture (a library picture's id); `null` takes it away. */
      picture?: string | null
      /** Identified by hand: held unknown no more. */
      known?: true
    }
  /** A place of its own, added or changed; `null` takes it away (what was in it stays, in no place). */
  | { type: 'setPlace'; id: string; place: OwnPlace | null }

export type CharacterEvent =
  | { type: 'VALUE_CHANGED'; character: string; value: string; from: number; to: number }
  | { type: 'LIMIT_REACHED'; character: string; value: string; limit: 'min' | 'max' }
  | { type: 'CONDITION_SET' | 'CONDITION_CLEARED'; character: string; condition: string }
  /** What a condition held adds, written with what it reads, read anew as something else. */
  | { type: 'CONDITION_CHANGED'; character: string; condition: string }
  | { type: 'TAGGED' | 'UNTAGGED'; character: string; tag: string }
  | { type: 'RELATION_ADDED' | 'RELATION_REMOVED'; character: string; to: string; kind: string }
  | {
      type: 'RELATION_CHANGED'
      character: string
      to: string
      kind: string
      from: number
      value: number
    }
  | { type: 'UNKNOWN_CONDITION'; character: string; condition: string }
  /** An effect on a value made of others or a condition that holds by itself: not done. */
  | { type: 'NOT_WRITABLE'; character: string; path: string }
  | ItemEvent

export interface ApplyOptions {
  /** Rolls the dice an effect names (`'-{{1d3}}'`); none: a roll changes nothing. */
  roller?: Roller
  /** More values variables may name, besides the character's own facts. */
  context?: Record<string, unknown>
  /**
   * The world conditions that hold by themselves may read (`time.season`, `trip.mode`…);
   * none: those that read it stay as they were, and only the character's own are settled.
   */
  world?: Record<string, unknown>
  /** The system's catalogues, for effects that give an item the character has none of. */
  items?: ItemLookup
}

/** The value of the same sheet a bound names (`'{{self.values.maxHealth}}'` → `maxHealth`). */
export function ownValue(bound: unknown): string | undefined {
  return variableOf(bound)?.match(/^self\.values\.(.+)$/)?.[1]
}

/**
 * The bounds of a value now: its numbers, or the values its variables name, each read as it
 * reads now, with what its conditions and items add (a max momentum each debility lowers).
 */
export function boundsOf(sheet: Sheet, state: CharacterState, id: string): Bounds {
  const def = sheet.values[id]
  if (!def) return {}
  const read = (b: number | string | undefined): number | undefined =>
    typeof b === 'number'
      ? b
      : b === undefined
        ? undefined
        : readOwn(b, addedValues(sheet, state, b))
  if (def.steps) {
    const steps = [...def.steps].sort((a, b) => a - b)
    return { min: steps[0], max: steps.at(-1)!, steps }
  }
  const min = read(def.min)
  const max = read(def.max)
  return { ...(min !== undefined && { min }), ...(max !== undefined && { max }) }
}

/**
 * An effect's change as the value takes it: a gain through its `gain`, a loss through its
 * `loss` (read with `change`, how much, and the character as `self`), never turned the other
 * way round. A change that sets, or one the value doesn't adjust, is as it came.
 */
function adjusted(
  sheet: Sheet,
  state: CharacterState,
  id: string,
  change: number | string,
  options: ApplyOptions,
): number | string {
  const n =
    typeof change === 'number'
      ? change
      : /^[+-]?\d+(\.\d+)?$/.test(change.trim())
        ? Number(change)
        : undefined
  if (n === undefined || n === 0) return change
  const written = n > 0 ? sheet.values[id]?.gain : sheet.values[id]?.loss
  if (written === undefined) return change
  const context = { ...options.context, change: Math.abs(n), self: characterFacts(state, sheet) }
  const out = resolveChange(written, context, options.roller)
  if (typeof out !== 'number' || !Number.isFinite(out)) return change
  return Math.sign(n) * Math.max(0, out)
}

/** What a character's change does: a new state and what happened, in order. */
export function applyCharacter(
  sheet: Sheet,
  input: CharacterState,
  action: CharacterAction,
  options: ApplyOptions = {},
): { state: CharacterState; events: CharacterEvent[] } {
  const state = structuredClone(input)
  const events: CharacterEvent[] = []
  const who = state.id
  switch (action.type) {
    case 'change': {
      // Variables are read before anything changes, as travel effects do.
      const seen = { ...options.context, ...characterFacts(state, sheet) }
      for (const [path, written] of Object.entries(action.effects)) {
        const [scope, ...rest] = path.split('.')
        const id = rest.join('.')
        if (scope === 'items') {
          if (!id || typeof written === 'boolean') continue
          // Whom it's about is a word (a character's id), and its tags words: their variables
          // read as text.
          const change = /(^|\.)about$/.test(id)
            ? render(String(written).replace(/^\s*=/, ''), lookupIn(seen, options.roller))
            : /(^|\.)tags$/.test(id)
              ? render(String(written), lookupIn(seen, options.roller))
              : resolveChange(written, seen, options.roller)
          itemEffect(sheet.items, state, id, change, options.items, events)
          continue
        }
        if (
          (scope === 'conditions' && holdsByItself(sheet, id)) ||
          (scope === 'values' && isMadeOf(sheet, id))
        ) {
          events.push({ type: 'NOT_WRITABLE', character: who, path })
          continue
        }
        if (scope === 'conditions') {
          if (!sheet.conditions[id])
            events.push({ type: 'UNKNOWN_CONDITION', character: who, condition: id })
          const had = state.conditions[id]
          // Immune to it (`unless`): not given. One that reads the world may go as it's settled.
          const { unless } = sheet.conditions[id] ?? {}
          if (
            !had &&
            unless !== undefined &&
            matches(unless, { ...options.context, self: characterFacts(state, sheet) })
          )
            continue
          /** Who gives it, kept with those who did before (`givers`). */
          const giver =
            sheet.conditions[id]?.givers &&
            (options.context?.acting as { id?: unknown } | undefined)?.id
          const by =
            typeof giver === 'string' ? { by: [...new Set([...(had?.by ?? []), giver])] } : {}
          // One that lasts a while, given a number of rounds or turns: added to what's left.
          const lasting = sheet.conditions[id]?.lasts !== undefined && typeof written !== 'boolean'
          const n = lasting ? resolveChange(written, seen, options.roller) : undefined
          if (n !== undefined && written !== 'true' && written !== 'false') {
            const left =
              typeof n === 'string' ? Number(n.slice(1)) : (had ? (had.left ?? 0) : 0) + n
            if (left > 0) {
              if (!had) events.push({ type: 'CONDITION_SET', character: who, condition: id })
              state.conditions[id] = {
                ...(had ?? (action.time !== undefined ? { since: action.time } : {})),
                ...by,
                left,
              }
            } else if (had) {
              delete state.conditions[id]
              events.push({ type: 'CONDITION_CLEARED', character: who, condition: id })
            }
            continue
          }
          const on = written === true || written === 'true' || written === 1
          if (on && had && by.by) state.conditions[id] = { ...had, ...by }
          else if (on && !had) {
            state.conditions[id] = {
              ...(action.time !== undefined && { since: action.time }),
              ...by,
            }
            events.push({ type: 'CONDITION_SET', character: who, condition: id })
          } else if (!on && had) {
            delete state.conditions[id]
            events.push({ type: 'CONDITION_CLEARED', character: who, condition: id })
          }
          continue
        }
        if (scope !== 'values' || !id || typeof written === 'boolean') continue
        const change = adjusted(
          sheet,
          state,
          id,
          resolveChange(written, seen, options.roller),
          options,
        )
        const from = state.values[id] ?? 0
        const { to, limit } = changeValue(from, change, boundsOf(sheet, state, id))
        state.values[id] = to
        if (to !== from) events.push({ type: 'VALUE_CHANGED', character: who, value: id, from, to })
        if (limit) events.push({ type: 'LIMIT_REACHED', character: who, value: id, limit })
      }
      break
    }
    case 'tag':
    case 'untag': {
      const has = state.tags.includes(action.tag)
      if (action.type === 'tag' && !has) {
        state.tags.push(action.tag)
        events.push({ type: 'TAGGED', character: who, tag: action.tag })
      } else if (action.type === 'untag' && has) {
        state.tags = state.tags.filter((t) => t !== action.tag)
        events.push({ type: 'UNTAGGED', character: who, tag: action.tag })
      }
      break
    }
    case 'relate': {
      const kind = sheet.relations[action.kind]
      const bounds = kind?.value ?? {}
      const existing = state.relations.find((r) => r.to === action.to && r.kind === action.kind)
      if (!existing) {
        const start =
          action.value === undefined
            ? undefined
            : changeValue(
                0,
                resolveChange(action.value, characterFacts(state), options.roller),
                bounds,
              ).to
        state.relations.push({
          to: action.to,
          kind: action.kind,
          ...(start !== undefined && { value: start }),
        })
        events.push({ type: 'RELATION_ADDED', character: who, to: action.to, kind: action.kind })
      } else if (action.value !== undefined) {
        const from = existing.value ?? 0
        const change = resolveChange(action.value, characterFacts(state), options.roller)
        const { to } = changeValue(from, change, bounds)
        existing.value = to
        if (to !== from)
          events.push({
            type: 'RELATION_CHANGED',
            character: who,
            to: action.to,
            kind: action.kind,
            from,
            value: to,
          })
      }
      break
    }
    case 'unrelate': {
      const gone = state.relations.filter(
        (r) => r.to === action.to && (action.kind === undefined || r.kind === action.kind),
      )
      state.relations = state.relations.filter((r) => !gone.includes(r))
      for (const r of gone)
        events.push({ type: 'RELATION_REMOVED', character: who, to: r.to, kind: r.kind })
      break
    }
    case 'addItem':
      addItem(sheet.items, state, action.item, events)
      break
    case 'removeItem':
      removeItem(state, action.key, events)
      break
    case 'moveItem':
      moveItem(sheet.items, state, action.key, action.place, events, action.count)
      break
    case 'editItem': {
      const item = state.items?.find((i) => i.key === action.key)
      if (!item) break
      if (action.name !== undefined) {
        if (action.name === null || !action.name.trim()) delete item.name
        else item.name = action.name
      }
      if (action.tags !== undefined) {
        if (action.tags.length) item.tags = [...action.tags]
        else delete item.tags
      }
      if (action.picture !== undefined) {
        if (action.picture) item.picture = action.picture
        else delete item.picture
      }
      for (const [field, change] of Object.entries(action.fields ?? {}))
        changeItem(sheet.items, state, action.key, field, change, events)
      if (action.count !== undefined)
        changeItem(sheet.items, state, action.key, 'count', action.count, events)
      if (action.known) identifyItem(state, action.key, events)
      break
    }
    case 'setPlace': {
      const places = { ...state.places }
      if (action.place) places[action.id] = { ...action.place }
      else {
        delete places[action.id]
        for (const item of state.items ?? []) if (item.place === action.id) delete item.place
      }
      if (Object.keys(places).length) state.places = places
      else delete state.places
      break
    }
  }
  settleLoose(sheet.items, state)
  settle(sheet, state, events, {
    world: options.world,
    time: action.type === 'change' ? action.time : undefined,
  })
  return { state, events }
}

/**
 * The character with what holds by itself up to date: values made of others (`from`), each
 * value within bounds that may have moved, and conditions that hold while their `when`
 * does (read with the character as `self` and the `world`, if given; without one, those
 * that read the world stay as they were). `time` is when a condition set now began.
 */
export function settleCharacter(
  sheet: Sheet,
  input: CharacterState,
  options: { world?: Record<string, unknown>; time?: number } = {},
): { state: CharacterState; events: CharacterEvent[] } {
  // Only its values and conditions change (`settle`): the rest is shared with what came.
  const state = { ...input, values: { ...input.values }, conditions: { ...input.conditions } }
  const events: CharacterEvent[] = []
  settle(sheet, state, events, options)
  return { state, events }
}

/** Whether a value made of items asks anything of the character (`self.*`) to count them. */
const readsSelf = (from: ItemsFrom): boolean =>
  from.where !== undefined && /\bself\./.test(JSON.stringify(from.where))

/** Whether a value's bounds read a value made of others (`max: '{{self.values.hope-max}}'`). */
const boundsReadingMade = new WeakMap<Sheet, Set<string>>()
function boundReadsMade(sheet: Sheet, id: string): boolean {
  let known = boundsReadingMade.get(sheet)
  if (!known) {
    const made = Object.keys(sheet.values).filter((v) => sheet.values[v].from !== undefined)
    known = new Set(
      Object.keys(sheet.values).filter((v) => {
        const { min, max } = sheet.values[v]
        const text = [min, max].filter((b) => typeof b === 'string').join(' ')
        return made.some((m) =>
          new RegExp(`\\bvalues\\.${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b(?!-)`).test(text),
        )
      }),
    )
    boundsReadingMade.set(sheet, known)
  }
  return known.has(id)
}

/** `settleCharacter` in place. */
function settle(
  sheet: Sheet,
  state: CharacterState,
  events: CharacterEvent[],
  options: { world?: Record<string, unknown>; time?: number },
): void {
  const who = state.id
  // The character's facts, read again only once a value or a condition has changed.
  let known: Record<string, unknown> | undefined
  const facts = () => (known ??= characterFacts(state, sheet))
  let places: Place[] | undefined
  const placesNow = () => (places ??= placesOf(sheet.items, state))
  const write = (id: string, to: number) => {
    const from = state.values[id] ?? 0
    if (to === from) return
    state.values[id] = to
    known = undefined
    places = undefined
    events.push({ type: 'VALUE_CHANGED', character: who, value: id, from, to })
  }
  const bounded = (first = false) => {
    // A value whose bound is another value (momentum under its max) stays within it; at first
    // only those whose bound reads no value made of others, which isn't made yet (a Shadow
    // under a maximum Hope raised by the same change would lose what it gained).
    for (const id of Object.keys(sheet.values))
      if (!first || !boundReadsMade(sheet, id))
        write(id, changeValue(state.values[id] ?? 0, 0, boundsOf(sheet, state, id)).to)
  }
  bounded(true)
  for (const id of fromOrder(sheet)) {
    const from = sheet.values[id].from!
    const made =
      typeof from === 'string'
        ? readOwn(from, state.values)
        : itemsValue(
            from as ItemsFrom,
            state.items ?? [],
            placesNow(),
            // The character's facts only for a `where` that reads them: costly, and read often.
            readsSelf(from as ItemsFrom) ? facts() : {},
          )
    if (made !== undefined) write(id, changeValue(made, 0, boundsOf(sheet, state, id)).to)
  }
  // And what's bounded by a value made of others.
  bounded()
  // Conditions that hold by themselves, again while one of them changes another's say.
  const own = Object.keys(sheet.conditions).filter(
    (id) =>
      (holdsByItself(sheet, id) || sheet.conditions[id].unless !== undefined) &&
      (options.world !== undefined || !readsWorld(sheet, id)),
  )
  for (let pass = 0; pass <= own.length; pass++) {
    const seen = { ...options.world, self: facts() }
    let moved = false
    for (const id of own) {
      const { when, unless } = sheet.conditions[id]
      const holds =
        (when === undefined ? !!state.conditions[id] : matches(when, seen)) &&
        !(unless !== undefined && matches(unless, seen))
      if (holds && !state.conditions[id]) {
        state.conditions[id] = options.time !== undefined ? { since: options.time } : {}
        events.push({ type: 'CONDITION_SET', character: who, condition: id })
        moved = true
      } else if (!holds && state.conditions[id]) {
        delete state.conditions[id]
        events.push({ type: 'CONDITION_CLEARED', character: who, condition: id })
        moved = true
      }
    }
    // What the conditions it has add, where written with what they read, read again.
    for (const id of Object.keys(state.conditions)) {
      const written = Object.entries(sheet.conditions[id]?.adds ?? {}).filter(
        (e): e is [string, string] =>
          typeof e[1] === 'string' && (options.world !== undefined || !amountReadsWorld(e[1])),
      )
      if (!written.length) continue
      const had = state.conditions[id].adds ?? {}
      const now: Record<string, number> = { ...had }
      for (const [value, amount] of written) {
        const n = evaluate(amount, lookupIn(seen))
        now[value] = typeof n === 'number' && Number.isFinite(n) ? n : 0
      }
      if (written.some(([value]) => now[value] !== had[value])) {
        state.conditions[id] = { ...state.conditions[id], adds: now }
        events.push({ type: 'CONDITION_CHANGED', character: who, condition: id })
        moved = true
      }
    }
    if (!moved) break
    known = undefined
  }
}

/**
 * What conditions given for a while are counted down by (`lasts`), a fight over (`end`), or a
 * moment that came (`until:actions.camp.done`), which ends those lasting until it.
 */
export type LapseUnit = 'rounds' | 'turns' | 'places' | 'minutes' | 'end' | `until:${string}`

/** The moments that end a condition (its `until`), as a list. */
export const endsAt = (c: { until?: string | string[] } | undefined): string[] =>
  c?.until === undefined ? [] : typeof c.until === 'string' ? [c.until] : c.until

/**
 * Conditions given for a while (`lasts`) counted down (a new round begins: `rounds`; the
 * character's own turn: `turns`; a place entered: `places`; the trip's time passing:
 * `minutes`, `by` of them), each gone when none is left; or those of a fight's rounds and
 * turns all gone, the fight over (`end`). Those given with no end stay.
 */
export function lapseConditions(
  sheet: Sheet,
  input: CharacterState,
  unit: LapseUnit,
  by = 1,
): { state: CharacterState; events: CharacterEvent[] } {
  const events: CharacterEvent[] = []
  let state = input
  for (const [id, c] of Object.entries(input.conditions)) {
    if (unit.startsWith('until:')) {
      if (!endsAt(sheet.conditions[id]).includes(unit.slice('until:'.length))) continue
      if (state === input) state = structuredClone(input)
      delete state.conditions[id]
      events.push({ type: 'CONDITION_CLEARED', character: input.id, condition: id })
      continue
    }
    const lasts = sheet.conditions[id]?.lasts
    if (lasts === undefined || c.left === undefined) continue
    // A fight over ends what lasts its rounds and turns, not places nor the trip's time.
    if (unit === 'end' ? lasts === 'places' || lasts === 'minutes' : unit !== lasts) continue
    if (state === input) state = structuredClone(input)
    const left = unit === 'end' ? 0 : c.left - by
    if (left > 0) state.conditions[id] = { ...c, left }
    else {
      delete state.conditions[id]
      events.push({ type: 'CONDITION_CLEARED', character: input.id, condition: id })
    }
  }
  return { state, events }
}

/**
 * A character's values as they read now: each one with what its conditions add while it has
 * them (`adds:`), within its bounds. Without a sheet, or no condition adding, its own.
 */
export function valuesNow(sheet: Sheet | undefined, state: CharacterState): Record<string, number> {
  const adding: [string, number][] = Object.keys(state.conditions).flatMap((c) =>
    Object.keys(sheet?.conditions[c]?.adds ?? {}).map((id): [string, number] => [
      id,
      conditionAmount(sheet, state, c, id),
    ]),
  )
  for (const [id, def] of Object.entries(sheet?.values ?? {})) {
    if (!def.plus) continue
    const n = plusParts(sheet!, state, def.plus).reduce((sum, p) => sum + p.amount, 0)
    if (n) adding.push([id, n])
  }
  if (!sheet || !adding.length) return state.values
  const out = { ...state.values }
  for (const [id, n] of adding) out[id] = (out[id] ?? 0) + n
  for (const id of new Set(adding.map(([id]) => id)))
    out[id] = changeValue(out[id], 0, boundsOf(sheet, state, id)).to
  return out
}

/**
 * Each item that adds to a value now (its `plus`), with what it adds. Its `where` reads the
 * item, its place and the character as kept (`self.values`, its conditions and tags), never
 * what the items add, so no value is made of itself.
 */
function plusParts(sheet: Sheet, state: CharacterState, plus: ItemsFrom): ItemPart[] {
  // Nothing held has any of it: no need to look where each thing is.
  if (plus.sum !== undefined && plus.sum !== 'items.count') {
    const field = plus.sum.replace(/^items\./, '')
    if (!state.items?.some((i) => i.fields[field])) return []
  }
  const self = {
    ...state.values,
    id: state.id,
    values: state.values,
    conditions: Object.keys(state.conditions),
    tags: [...state.tags],
  }
  return itemsParts(plus, state.items ?? [], placesOf(sheet.items, state), self).filter(
    (p) => p.amount !== 0,
  )
}

/**
 * The character's values with what its conditions and items add to each, not held by their
 * bounds (which may read these): what another value's bound reads
 * (`bound`).
 */
function addedValues(sheet: Sheet, state: CharacterState, bound: string): Record<string, number> {
  const out = { ...state.values }
  // Only those the bound names (each asks every item): all of them when it can't be told.
  const named = namesIn(variableOf(bound) ?? '').map((n) => /^self\.values\.([\w-]+)$/.exec(n)?.[1])
  const read = named.length && named.every((id) => id !== undefined) ? named : undefined
  for (const id of read ?? Object.keys(sheet.values)) {
    const n = addedTo(sheet, state, id)
    if (n) out[id] = (out[id] ?? 0) + n
  }
  return out
}

/** Each condition the character has that adds to a value now, with what it adds. */
function conditionAdds(
  sheet: Sheet | undefined,
  state: CharacterState,
  id: string,
): { condition: string; amount: number }[] {
  return Object.keys(state.conditions).flatMap((c) => {
    const amount = conditionAmount(sheet, state, c, id)
    return amount ? [{ condition: c, amount }] : []
  })
}

/** What a value's conditions and items add to it now (0: nothing), to say on a card why it reads so. */
export function addedTo(sheet: Sheet | undefined, state: CharacterState, id: string): number {
  const plus = sheet?.values[id]?.plus
  return (
    conditionAdds(sheet, state, id).reduce((sum, a) => sum + a.amount, 0) +
    (plus ? plusParts(sheet!, state, plus).reduce((sum, p) => sum + p.amount, 0) : 0)
  )
}

/**
 * Why a value reads what it does, in parts (docs/value-breakdown.md): `base`, what's kept on
 * the character; `made`, what makes a value made of others (each value its formula reads,
 * or each item that counts, with the formula or the way of counting); `adds`, each condition
 * adding to it now; `held`, the bound that kept it; `now`, what tables read. One place, so
 * a value shown and its breakdown never disagree.
 */
export interface ValueParts {
  now: number
  base: number
  made?: {
    /** A formula's text (`self.values.maxHealth * 2 + 2`), or how items are counted. */
    formula?: string
    how?: 'sum' | 'max' | 'min' | 'count'
    /** Values the formula reads (`kind: value`, with what each is) or items that count. */
    parts: (
      | { kind: 'value'; id: string; amount: number }
      | { kind: 'item'; key: string; id: string; count: number; amount: number }
    )[]
  }
  adds: { condition: string; amount: number }[]
  /** Each item adding to it now (its `plus`), with what it adds. */
  plus: ItemPart[]
  /** The bound that held it, when what it adds up to passes one. */
  held?: { which: 'min' | 'max'; at: number }
}

export function valueParts(sheet: Sheet, state: CharacterState, id: string): ValueParts {
  const def = sheet.values[id]
  const base = state.values[id] ?? 0
  const now = valuesNow(sheet, state)[id] ?? base
  const adds = conditionAdds(sheet, state, id)
  const plus = def?.plus ? plusParts(sheet, state, def.plus) : []
  const out: ValueParts = { now, base, adds, plus }
  const from = def?.from
  if (typeof from === 'string')
    out.made = {
      formula: variableOf(from) ?? from,
      parts: fromNames(def!).map((v) => ({ kind: 'value', id: v, amount: state.values[v] ?? 0 })),
    }
  else if (from !== undefined) {
    const f = from as ItemsFrom
    out.made = {
      how:
        f.count !== undefined
          ? 'count'
          : f.sum !== undefined
            ? 'sum'
            : f.max !== undefined
              ? 'max'
              : 'min',
      parts: itemsParts(
        f,
        state.items ?? [],
        placesOf(sheet.items, state),
        characterFacts(state, sheet),
      ).map((p) => ({ kind: 'item', ...p })),
    }
  }
  const sum = base + adds.reduce((n, a) => n + a.amount, 0) + plus.reduce((n, p) => n + p.amount, 0)
  if ((adds.length || plus.length) && sum !== now) {
    const { min, max } = boundsOf(sheet, state, id)
    if (min !== undefined && now === min && sum < min) out.held = { which: 'min', at: min }
    else if (max !== undefined && now === max && sum > max) out.held = { which: 'max', at: max }
  }
  return out
}

/**
 * What conditions and tables read of a character: `values.<id>` (and each value by its
 * own name, with what its conditions add, `valuesNow`), `conditions` (a list of the ones it has), `tags`, `relations` by
 * kind (`relations.bond: [character:kael, poi:ashford]`), with each one's number as
 * `bonds.<kind>.<to>`, and its `items` and `places` (see `itemsFacts`; the sheet gives its
 * places and what fills them).
 *
 * With a sheet, kept by what the character is (a trip's step reads the same one hundreds of
 * times): what it gives is shared, never to be changed.
 */
export function characterFacts(state: CharacterState, sheet?: Sheet): Record<string, unknown> {
  if (!sheet) return readFacts(state)
  let kept = factsKept.get(sheet)
  if (!kept) factsKept.set(sheet, (kept = new Map()))
  const key = JSON.stringify(state)
  const known = kept.get(key)
  if (known) return known
  const facts = readFacts(state, sheet)
  // The oldest goes: only those of the trip's last steps are read again.
  if (kept.size >= FACTS_KEPT) kept.delete(kept.keys().next().value!)
  kept.set(key, facts)
  return facts
}

/** How many characters' facts are kept for each sheet. */
const FACTS_KEPT = 64
/** The facts read last, by sheet and by what the character is (never by which object it is). */
const factsKept = new WeakMap<Sheet, Map<string, Record<string, unknown>>>()

function readFacts(state: CharacterState, sheet?: Sheet): Record<string, unknown> {
  const byKind: Record<string, string[]> = {}
  const numbers: Record<string, Record<string, number>> = {}
  for (const r of state.relations) {
    ;(byKind[r.kind] ??= []).push(r.to)
    if (r.value !== undefined) (numbers[r.kind] ??= {})[r.to] = r.value
  }
  const values = valuesNow(sheet, state)
  return {
    ...values,
    id: state.id,
    ...(state.name !== undefined && { name: state.name }),
    values: { ...values },
    conditions: Object.keys(state.conditions),
    // What's left of those given for a while (`left.dazed: 2`).
    left: Object.fromEntries(
      Object.entries(state.conditions).flatMap(([id, c]) =>
        c.left !== undefined ? [[id, c.left]] : [],
      ),
    ),
    // Who gave those that keep it (`by.marked: [kael]`).
    by: Object.fromEntries(
      Object.entries(state.conditions).flatMap(([id, c]) => (c.by ? [[id, [...c.by]]] : [])),
    ),
    tags: [...state.tags],
    // What it wrote (`self.texts.vow`), as conditions may ask whether it's there.
    texts: { ...state.texts },
    relations: byKind,
    bonds: numbers,
    ...itemsFacts(sheet?.items, state),
  }
}

/** The condition a character has that blocks `what` (an action, `travel`…), if any. */
export function blockedBy(sheet: Sheet, state: CharacterState, what: string): string | undefined {
  return Object.keys(state.conditions).find((id) => sheet.conditions[id]?.blocks?.includes(what))
}

/**
 * A party value made of its members' (`from` in a system's party stats): the best (`max`),
 * the worst (`min`) or the `sum` of one of their values, or how many they are (`count`),
 * among the members its `when` / `unless` let in (each read with the member's facts).
 * `none` is what it is when no member counts (0 unless the system says otherwise). Or one
 * value of the party's own sheet (`party`), kept in step with it by the integration layer.
 */
export interface PartyFrom {
  /** A value of the party sheet: the stat is that value (`from: { party: morale }`). */
  party?: string
  /**
   * One character's value, the one the player chooses (who rolls); nobody chosen: the best
   * (as `max`). The choice is the integration layer's: `partyValue` takes it as `chosen`.
   */
  pick?: string
  max?: string
  min?: string
  sum?: string
  count?: boolean
  when?: Condition
  unless?: Condition
  none?: number
}

/** Problems of a `from` (empty: fine), each `<path>: message`. */
export function validatePartyFrom(raw: unknown, at = 'from'): string[] {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    return [`${at}: expected { max | min | sum | party: <value> } or { count: true }`]
  const from = raw as Record<string, unknown>
  const errors: string[] = []
  const ways = (['max', 'min', 'sum', 'count', 'party', 'pick'] as const).filter(
    (k) => from[k] !== undefined,
  )
  if (ways.length !== 1)
    errors.push(
      `${at}: one of max, min, sum, pick (a value of the members), count: true, or party (a value of the party sheet)`,
    )
  for (const k of ['max', 'min', 'sum', 'pick'] as const)
    if (from[k] !== undefined && (typeof from[k] !== 'string' || !from[k]))
      errors.push(`${at}.${k}: the id of a value of the members' sheet`)
  if (from.party !== undefined && (typeof from.party !== 'string' || !from.party))
    errors.push(`${at}.party: the id of a value of the party sheet`)
  if (from.party !== undefined)
    for (const k of ['when', 'unless', 'none'] as const)
      if (from[k] !== undefined) errors.push(`${at}.${k}: not with party (it is one value)`)
  if (from.count !== undefined && from.count !== true) errors.push(`${at}.count: true`)
  if (from.none !== undefined && typeof from.none !== 'number') errors.push(`${at}.none: a number`)
  for (const k of ['when', 'unless'] as const)
    if (from[k] !== undefined) errors.push(...validateCondition(from[k], `${at}.${k}`))
  for (const k of Object.keys(from))
    if (!['max', 'min', 'sum', 'count', 'party', 'pick', 'when', 'unless', 'none'].includes(k))
      errors.push(`${at}: unknown key "${k}"`)
  return errors
}

/** The party value `from` makes of these members. */
export function partyValue(
  members: CharacterState[],
  from: PartyFrom,
  /** For `pick`: the member the player chose (absent, or not among them: the best). */
  chosen?: string,
): number {
  return partySource(members, from, chosen).value
}

/**
 * Where a party value comes from, so it can be shown: the value, and the members it was
 * made of. `max`, `min` and `pick` name the member whose value it is (the first of equals);
 * `sum` and `count` every member counted; none when nobody counts (`none`'s value). `chosen`
 * is set when it's the chosen member's (`pick`).
 */
export function partySource(
  members: CharacterState[],
  from: PartyFrom,
  chosen?: string,
): { value: number; members: string[]; chosen?: true } {
  const counted = members.filter((m) => {
    const seen = characterFacts(m)
    return matches(from.when, seen) && !(from.unless && matches(from.unless, seen))
  })
  if (from.count) return { value: counted.length, members: counted.map((m) => m.id) }
  if (from.pick !== undefined) {
    const one = members.find((m) => m.id === chosen)
    if (one) return { value: one.values[from.pick] ?? 0, members: [one.id], chosen: true }
  }
  const id = from.max ?? from.min ?? from.sum ?? from.pick
  if (id === undefined || !counted.length) return { value: from.none ?? 0, members: [] }
  const numbers = counted.map((m) => m.values[id] ?? 0)
  if (from.sum !== undefined)
    return { value: numbers.reduce((a, b) => a + b, 0), members: counted.map((m) => m.id) }
  const value =
    from.max !== undefined || from.pick !== undefined ? Math.max(...numbers) : Math.min(...numbers)
  return { value, members: [counted[numbers.indexOf(value)].id] }
}

/**
 * How what the party spends or gains of an item is shared out among its members: `even`
 * takes from whoever has most and gives to whoever has least, one at a time; `order` takes
 * from (and gives to) the first member first.
 */
export type Share = 'even' | 'order'

/**
 * The members after the party's count of item `id` changed by `delta` (what they carry
 * between them), shared out by `share`; what no member had to give, or (of a gain) room for, stays
 * undone (`left`): a gain nobody has room for goes to members whose sheet asks (`full: ask`).
 * A gain to a member without the item comes from the system's catalogues (`items`).
 * `moved` is what each member gave (negative) or took, by id.
 */
export function shareItems(
  sheets: (state: CharacterState) => Sheet | undefined,
  members: CharacterState[],
  id: string,
  delta: number,
  share: Share = 'even',
  options: { items?: ItemLookup; time?: number } = {},
): {
  members: CharacterState[]
  events: CharacterEvent[]
  left: number
  moved: Record<string, number>
} {
  // Only members whose sheet has items take part.
  const open = members.filter((m) => sheets(m)?.items !== undefined)
  const has = new Map(open.map((m) => [m.id, countOf(m, id)]))
  const moved = new Map<string, number>()
  const up = delta > 0
  let left = Math.abs(delta)
  // What each member has room for, of a gain (a sheet that refuses what doesn't fit).
  const room = new Map(open.map((m) => [m.id, up ? roomOf(sheets(m)?.items, m, left) : 0]))
  const move = (who: string, n: number) => {
    has.set(who, has.get(who)! + (up ? n : -n))
    moved.set(who, (moved.get(who) ?? 0) + (up ? n : -n))
    if (up) room.set(who, room.get(who)! - n)
    left -= n
  }
  const shareAmong = (pool: CharacterState[], roomy: boolean) => {
    const can = (m: CharacterState) => (up ? (roomy ? room.get(m.id)! : Infinity) : has.get(m.id)!)
    if (share === 'order') {
      for (const m of pool) {
        if (left <= 0) break
        const n = Math.min(left, can(m))
        if (n > 0) move(m.id, n)
      }
      return
    }
    while (left > 0) {
      const able = pool.filter((m) => can(m) > 0)
      if (!able.length) break
      // Taking: whoever has most; giving: whoever has least (the first of equals).
      const pick = able.reduce((best, m) =>
        (up ? has.get(m.id)! < has.get(best.id)! : has.get(m.id)! > has.get(best.id)!) ? m : best,
      )
      move(pick.id, 1)
    }
  }
  shareAmong(open, true)
  // A gain nobody has room for: members whose sheet asks take it anyway, to make room for.
  if (up && left > 0)
    shareAmong(
      open.filter((m) => sheets(m)?.items?.full === 'ask'),
      false,
    )
  const events: CharacterEvent[] = []
  const out = members.map((m) => {
    const change = moved.get(m.id)
    const sheet = sheets(m)
    if (!change || !sheet) return m
    const done = applyCharacter(
      sheet,
      m,
      {
        type: 'change',
        effects: { [`items.${id}`]: change },
        ...(options.time !== undefined && { time: options.time }),
      },
      { items: options.items },
    )
    events.push(...done.events)
    return done.state
  })
  return { members: out, events, left, moved: Object.fromEntries(moved) }

  function roomOf(items: SheetItems | undefined, m: CharacterState, n: number): number {
    const mine = m.items?.find((i) => i.id === id && !i.loose)
    if (mine) return roomFor(items, m, { ...mine, place: undefined, count: n })
    const found = options.items?.(id)
    return found
      ? roomFor(items, m, itemFromCatalogue(items, found.catalogue, id, found.item, n))
      : n
  }
}

/** How many of item `id` a character has, all of them together. */
export const countOf = (state: CharacterState, id: string): number =>
  (state.items ?? []).filter((i) => i.id === id).reduce((n, i) => n + i.count, 0)

/**
 * What the members' conditions block for the party (`blocks` on the sheet): each thing
 * blocked (an action's id, `travel`, `mode.<id>`) with the first member's condition that
 * blocks it.
 */
export function membersBlock(
  sheets: (state: CharacterState) => Sheet | undefined,
  members: CharacterState[],
): Record<string, { value: string; who: string }> {
  const out: Record<string, { value: string; who: string }> = {}
  for (const m of members) {
    const sheet = sheets(m)
    if (!sheet) continue
    for (const id of Object.keys(m.conditions))
      for (const what of sheet.conditions[id]?.blocks ?? []) out[what] ??= { value: id, who: m.id }
  }
  return out
}
