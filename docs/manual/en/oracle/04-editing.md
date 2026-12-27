# Editing

**Edit** (under **How it works**, on a definition's page) opens a form over the YAML file: it changes only what you touch and keeps comments and order. Bundled packs are read-only: make a copy first.

## A table of your own

**New ▾** in the header makes a **Table**, an **Oracle**, a **Generator** or a **Deck**: give it a name (a table can also be made from pasted text, a numbered list copied from a PDF, say) and it opens on its **Edit** tab, ready to fill in and roll from **Roll**, its sample results (_First result_…) written in the pack's base language. It goes into the pack open, if it's one of yours, or into another of yours you choose. With no pack of your own yet, one is made for it, _My tables_, and what you make next goes there too; rename it, export it or make more in the [Packs app](../packs/22-packs.md), where whole packs and systems are made.

**↶ ↷** in the header (or <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> or <kbd>Ctrl</kbd>+<kbd>Y</kbd> outside text boxes) undo and redo changes to your packs: form edits, new and deleted definitions, files and packs. Typing in the YAML editor counts as one change per pause; inside the editor, <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes the text itself. The history lasts while the page is open.

## Every definition

Name, description, **Tags** (words that sort it, any the pack chooses: `encounters`, `names`, `rules` for what the system's own rules roll; the list's **Filter** shows or hides them, see [Getting started](01-getting-started.md)) and, for tables and oracles, the **dice** (`1d6`, `2d6`, `d66`, `d%`, `1d6 + {{modifier}}`… empty = pick by weight) and its **roll modes**: only the modes it uses are listed (_Rolled plainly_ when none), **+ Roll mode** adds one of those its system declares (advantage…) and ✕ takes it away; each says whether it's **Offered by hand** and, once written or asked for with **+ By itself when** or **+ Unless**, the condition that applies it alone (`party.stats.explorer: { gte: 1 }`) and the one that stops it applying alone (`place.tags: lit`; written alone, the mode applies always but then). A mode of a pack it depends on (Core's advantage, written `roll-modes.advantage`) is found there. The description, here and in every form of a pack, grows with its text. For tables and oracles also:

- **Clamp totals** (on by default): a total below the lowest range takes the first entry, above the highest the last one, so modifiers never leave you without a result. Off, such a total gives nothing.
- **When exhausted**: what happens when the entry rolled has reached its limit (see below): **Roll again**, **Take the next one** still available, or **Nothing**.

Descriptions (of tables, oracles, generators and decks, and of a travel system's checks, actions and stats) can use **basic Markdown**: a blank line starts a new paragraph, `**bold**`, `_italics_`, `` `code` ``, lists (`- item`), quotes (`> …`) links to the web (`[text](https://…)`) and a colour or underlining (`[text]{red}`, [Styled texts](../technical/09-syntax.md#styled-texts)). Nothing else: HTML and images written in a pack show as text, since packs can come from anyone. In YAML, write a long description as a block: `description: |-` and the text indented below it. The Grey Marches' descriptions use it: a paragraph saying what each one is for, then **Shows:** with what it teaches.

## Tables

**Against**, under the dice, makes the table a roll against one number: **at or under**, **under**, **at or over** or **over**, and the number (`4`, or a value read when rolled: `{{acting.values.stealth}}`, with suggestions). Whoever rolls is told what it needs, and the entries go by how it went (`against.success: true` in **Only if**) and need no range ([Rolled against a number](08-dice-and-templates.md#rolled-against-a-number)). **nothing (by ranges)** leaves it as usual.

**Whose roll**, under it, says whose roll the table's is, read as it's rolled (`{{who}}`, `{{encounter.target}}`): it's who **roller** is in a roll mode's conditions (below), and a foe's roll is the computer's when the player rolls only their own. Empty: whoever acts. A companion resisting a foe's spell in the foe's turn is theirs, not the foe's.

**Chosen, not rolled** makes the table one the player chooses an entry of instead of rolling it (a defence chosen as a foe attacks), with **Who chooses** (`{{encounter.target}}`: one of the party is asked, a foe or an ally present chooses by the computer) and **Score** (a value each entry **Sets**, shown beside each choice, the highest the computer's): [Chosen, not rolled](08-dice-and-templates.md#chosen-not-rolled). Such a table has no dice.

Each **entry** has:

- an **id** (needed for translations and once-only entries; **Give entries ids** fills them in),
- a **range** of totals (`3` or `2-5`; none in a table rolled **Against** a number, unless it's for some totals only), or a **weight** when the table has no dice (how likely it is compared to the others: [Without dice: weights](08-dice-and-templates.md#without-dice-weights)),
- the **result** text, which may hold dice (`{{1d6}} wolves`) and context values (`{{time.season}}`), and be styled: `**bold**`, `_italics_`, a colour or underlining (`[**hostile**]{red}`, `[friendly]{green}`; see [Styled texts](../technical/09-syntax.md#styled-texts)),
- **then roll**: another table or generator rolled after it, whose result is added.

Add, duplicate, move and remove entries. **Number 1–N** gives them consecutive ranges and sets the dice to match.

**⋯** on a row opens its conditions, values and limits (rows that have some say so under their text):

- **Only if**: the entry can only come up when the context matches, built as rows of what it reads · comparison · value, e.g. `place.terrain` **is** `forest`, `time.season` **is one of** `autumn, winter`, `place.danger` **is at least** `3`, `place.tags` **is** `landmark` (the cell has that tag); **All of these** or **Any of these** joins them. Empty: always. When no entry matches, the table gives nothing. The keys a table can read are in [What tables see](../technical/04-what-tables-see.md), and every way of comparing them (`not`, `lt`, `exists`, `any`…) in [Conditions](../technical/08-conditions.md).
- **Unless**: the entry can't come up when this matches, e.g. `timeOfDay` **is** `night` (the Grey Marches' Vale patrol, with the context its binding gives). With **Only if** too, both are checked.
- **Sets**: values the entry gives when it comes up, one row each (a name and its value), e.g. `weather` · `storm` and `lost` · `true`, or `count` · `{{2d6}}`. The result text, later tables and generator fields, and the trip read them (see [Connecting tables](07-connecting.md)).
- **Only once** / **At most**: how many times the entry can come up in a session (the Oracle's **New session** resets them).
- **Roll the table again** / **May repeat**: the entry rolls this same table that many more times and gives what each roll gives, one after another (a book's _roll twice_): write `{{result}}` in its **Result** where they go (`Roll twice: {{result}}`). An entry that rolls again is rolled anew if it comes up, and so is one that came up already, unless **May repeat** is ticked (a system that says "if they're the same, make it worse"). Not with **Then roll**.
- **Changes**: what the entry changes in a trip's party, one row each (`party.stats.morale` · `-1`, `party.values.food` · `2`, `party.items.ration` · `1`; `=3` sets it), with suggestions of the system's stats, its party sheet's values and its items. See [effects](07-connecting.md).
- **Pause**: when the entry comes up during a trip, the trip stops after the roll until you press **Continue** (`pause: true`; rolled by hand it does nothing). A deck's cards have the same **⋯**, with **Sets**, **Changes**, **Pause** and **Important**.
- **Important**: whether the result is an important moment of a trip, shown up front (in the card at the foot of the map, the way or the scene) and not only in the journal: **As usual** (only when what it does is: a pause, a fight, a place made, a clock filled), **Yes** (`notable: true`: an omen that matters) or **No** (`notable: false`: never, nor what it sets off; its pause still waits in the trip's panel). A table with a row marked **Yes** is one whose roll is yours when a trip's **Rolls** is **I roll my own rolls** ([Rolling yourself](../travel/02-playing.md#rolling-yourself)).

**YAML**, beside each, shows it as the pack writes it, for what rows can't say (a group inside a group, `not` of a whole condition): a condition written so stays YAML, and nothing written there is lost.

## Oracles

An **input** (its id, a **label** to show, and its **options**, each with a label) and, for each option, its own list of entries. Renaming an option renames its list. An option without entries yet says so, with **Create them** to start its list. The **default** option is the one selected when rolling.

## Generators

**Fields** are rolled in order (one from a table, a generator or a deck may go **Once for each of** a list, under **Conditions and context**: a blast that takes everyone); each (**Add field**) has a name and comes **From** a table, a generator, a deck, dice or a fixed value, and later fields can use earlier ones. A deck's field has **Shuffle first**: every card goes back before that draw, so a hand or a spread starts from the whole deck; and **On the table**, a **Column** and a **Row** where its card lies when the spread is shown, and **Across** to lay it over the card at the same place. The **template** writes the result: click a `{{field}}` chip to add it. **Conditions and context**, under each field: **Only if** / **Unless** as rows (the field is rolled only then; otherwise it stays empty, e.g. _Delving a ruin_'s trap only when `place.danger` **is at most** `2`) and **Context**, a row per value given to the table or generator it rolls (`timeOfDay` · `night`, `danger` · `3`). A dice field has **Roll modes** there too: each of the system's modes with its **by itself when** / **unless** rows, used for that field's roll alone (advantage on an attack, the defence rolled as it is; see [Generators](../technical/07-kinds.md#generators)), and **Whose roll** (`by`: `'{{foe}}'`, a foe's own roll, never asked of a player who rolls only their own), and **Preset to** (`preset: '{{params.die}}'`: when it reads a number, the roll comes out as that number, not rolled; see [Generators](../technical/07-kinds.md#generators)). A dice field has **What it rolls for** under its dice (`label`: _Your attack_, _Damage_): shown as it's asked and beside its dice.

## Decks

**Cards** (**Add card**) with an id, the number of **copies**, a text and an optional table or generator; and when to **reshuffle** (when the deck runs out, only by hand, or after every draw). **Its back** is the picture on the back of its cards on the card table (an image of a pack; empty, the table's own). **Either way up** says whether its cards come out upright or reversed as they're drawn, as a tarot card: **Never**, **Half each**, or **Another chance** (a percentage reversed); then each card has a second text, ↻ **Reversed text**, said when it comes out reversed (empty, its usual text), and a reversed card is drawn upside down. A table the card rolls sees which way it came (`when: { reversed: true }`): see [Kinds of definition](../technical/07-kinds.md#decks). **How its cards look** (folded above the cards) is every card's face, and **Its face** (under **⋯** on a card's row) the card's own, added to it: a **Picture** of a pack, or an **Index**, a **Sign** or an **Icon**, **Pips** for a domino and an **Ink**, and **Upside down when**, a condition as rows; beside them, the card **As it looks** ([Kinds of definition](../technical/07-kinds.md#decks)).

## What the forms don't edit

Deeply nested conditions (`any`, `all`, `not`), are easier in the YAML. See [YAML reference](../packs/24-yaml-reference.md).
