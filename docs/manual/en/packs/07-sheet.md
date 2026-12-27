# Sheet

The **Sheet** tab edits the system's sheets, all optional (`kind: sheet`): **its characters'** (`sheet`), what each character has, **the party's own** (`partySheet`), what belongs to the whole party (morale, fatigue, hirelings…) in every trip, whoever travels, **each map's** (`mapSheet`), what a map keeps of its own (a dungeon's alarm, a domain's dice), and **each place's** (`placeSheet`), what a place remembers (a ruin delved, a room's trap). This page explains how sheets work, then each part of the tab, builds a company of three from nothing step by step and lists the usual mistakes. Help next to each field explains it, with examples.

## How sheets work

A sheet is a blank form: it says what a character has (Survival, Health, Dread…), with the bounds the system gives each number, and the conditions a character may have (wounded, lame). A **character** is that form filled in: Kael, with Survival 3 and Health 2, lame since this morning. The sheet is the only place this is declared: characters have no values of their own beside it.

- **Without a characters' sheet**, the party is played as a whole: its stats are numbers of the party ([Checks](06-checks.md)), and what it carries is its own sheet's (below).
- **With one**, a trip's **Party** tab has a **Characters** section where you add them ([Playing a trip](../travel/02-playing.md#characters)), and **the party is its members**, as the [Checks](06-checks.md) tab says: a party stat can be made of their values (the best Survival among them, how many they are), the party's items are theirs together (the rations everyone carries: what the trip eats is taken from them, evenly or in order, [below](#items)), and a condition one of them has can **block** something for the whole party (a lame companion: nobody marches).
- **Values keep within their bounds.** Effects never take a value past its **Min** and **Max**; a bound can be another value of the same sheet (Health up to Toughness), and when that one falls, the first falls with it; one made of others (Toughness from Might) is made first, so a change that raises both at once keeps what it gave. A value without bounds can go anywhere, below 0 too.
- **Some parts hold by themselves.** A value can be **made of others** (**Made of**: Wounds is Max health minus Health; Capacity is twice Might plus 4): nobody sets it, it follows them at once. A condition can **hold while** something is true (**Holds while**: Terrified while Dread is full; Seasick while the party travels by boat): nobody sets or clears it, it comes and goes by itself, and blocks what it lists while it holds. Both are worked out after every change (an effect, a result, a hand edit on the card, a step of the trip, a world turn), so a state is never late. On a character's card they're shown, not edited: the value's box and the condition's tick are greyed out, the condition in italics. **A state is a condition that holds by itself; something that happens once (a line, an effect, a pause) is an action**: don't write a state as an action at every moment.
- **Items** are what a character carries, each with how many: the sheet says what every item has (its fields) and where items go (its places), the [Items](08-items.md) tab lists what may be picked. Below: [Items](#items).
- **The party's own sheet** is one more character, the party itself, in every trip whoever travels: its values (morale, food, water) and its items (the stores of a party without characters) stay while characters join and leave, and a new trip starts with each value's **Starts at**. A party stat can be one of its values (`party: morale`): the stat and the value are the same number. What the party carries is either: a plain value of this sheet (`party.values.food`), or items (`party.items.ration`).
- **Each map's own sheet** is one more character, the map itself: each map has its own, kept by its campaign, and a trip reads and changes the one of the map it's on (`map.values.alarm`). A map starts with each value's **Starts at** the first time a trip plays on it (dice rolled for that map), and keeps what it has when the party leaves: a trip that comes back, or a new trip there, finds it as it was. A trip without a map (Travel) keeps one of its own.
- **Each place's own sheet** is the same for each place of a map (a cell, a room played as one place): a trip reads and changes the one of the place the party is on (`place.values.searched`, `place.conditions: trapped`), beside what the map says of that place (`place.terrain`, `place.tags`). A place starts with each value's **Starts at** (dice rolled for that place of that map, the same each time) and keeps what was changed when the party leaves: coming back, it's as it was. Only the places something changed are kept, by the campaign for each map. With it an action is taken once in each place: `unless: { place.values.searched: { gte: 1 } }`, and the action's step `place.values.searched: 1`.
- **Who an effect reaches** is written in its name: `party.members.values.health: -1` (everyone), `acting.values.health: -1` (whoever acts now, chosen in the trip), `roles.guide.…` (whoever holds a [journey role](06-checks.md#journey-roles)), `characters.kael.…` (one by id), `party.values.morale: -1` (the party's sheet), `map.values.alarm: 1` (the sheet of the map the party is on), `place.values.searched: 1` (the sheet of the place it's on). Conditions read them the same way (`characters.kael.conditions: lame`, `acting.values.survival: { gte: 2 }`).

![A characters' sheet and the characters made with it (Kael, Mara, Tobin), each with their own values and conditions; the party made of them: Survival is the best of those not wounded, the rations are everyone's together and what the trip eats is shared out among them, and a condition that blocks (Lame: travel.move) stops the whole party. Beside them, the party's own sheet: Morale, which the stat Morale is.](sheet-party.svg)

## The tab

With more than one sheet, a tab above the form chooses which (_the party_, _its characters_, _each map_, _each place_). When the system has [factions](09-factions.md), their sheet is edited here too, in a tab of its own (_faction · the factions_), unless it's one of these two. **New characters sheet**, **New party sheet**, **New map sheet** and **New place sheet** make a small one and name it in the system (`sheet:`, `partySheet:`, `mapSheet:`, `placeSheet:` in its **Overview**). Wherever a sheet is played (the trip's **Party** tab, a token's sheet in Map), it says which it is and whose system, with **Edit in Packs ↗** to come here. The YAML of a sheet: [Sheets](../technical/07-kinds.md#sheets).

- Its **Name** and **Description** (what the sheet is for).
- Its **Main value**, under the values: the one drawn beside a character's name where its whole sheet doesn't fit (a fight's cards, the party at a glance), as the value says it's shown; **The first with a max** (the default) takes the first value drawn against a max (a bar, boxes, ticks, `of`, a dial). Choose one to show another, even a plain number (the Grey Marches' foes' health, `main: health`; the Company's morale, `main: morale`, not its fodder).
- **Also at a glance**, beside it: more values said under the main one there, each as it's shown (a level by its name, a number as it is): a foe's rank under its track (Ironsworn's). Empty: only the main one.
- Its **Values**, each with an id, a name, the value it **Starts at** (a new character's: a number, dice rolled for each one, `{{3d6}}`, shown in Characters as it came up with **Roll again** ([A new character](../characters/01-getting-started.md#a-new-character)), or a value listed before it, `{{self.values.toughness}}`: health starting at a maximum rolled), **Min** and **Max** (a number, or another value in braces, `'{{self.values.toughness}}'`: as high as the character's Toughness; empty: no bound), how it's **Shown as** (with its **Levels** and **Tones**: [below](#how-values-are-shown)) and **Group**. A value **Made of** others has its formula there instead of **Starts at**: the sheet's values in braces, with `+ - * /`, brackets and `floor`, `ceil`, `round`, `min`, `max`, `abs` (`'{{self.values.might * 2 + 4}}'`; a minus between names takes spaces, `self.values.maxHealth - self.values.health`). Bounds take the same arithmetic (`'{{self.values.might * 2}}'`).
- **Each gain** and **Each loss**: how much an effect that adds to the value, or takes from it, really does, read from `change` (how much the effect writes, positive) and the character (`self.*`), never under 0. `'{{max(1, change - self.values.hardy)}}'` as **Each gain** of Fatigue: each point of Hardy takes one off whatever tires them, never below one. `'{{change + self.values.dread}}'` as **Each loss** of Nerve: every fright costs as much more as their Dread. Only effects that add or take away: one that sets (`'=0'`) and a hand edit on the card are as written. Not with **Made of**. Core's _Tough_ (each loss of health one less, at least one), the Grey Marches' Dread (one more each time while their nerve is down to a d4).
- Its **Numbers and points to give** ([below](#numbers-and-points-to-give)).
- The **Groups** values are shown in, in order, with their names: each group is a card of its own, as many side by side as fit.
- Its **Conditions**, each with what it **Blocks** for the whole party while someone has it: `travel.move` (moving on), one of the system's actions (`actions.forced-march`), a way of travelling (`modes.horse`) (the box suggests them). With **Holds while**, a [condition](../technical/08-conditions.md) as rows, it holds by itself while that does: it reads the character as `self.*` (`self.values.dread: { gte: 6 }`) and, on a trip, the world as tables see it (`trip.mode: boat`, `time.season: winter`). One that reads the world follows it on a trip; in the Characters app, away from any trip, it stays as it was last seen. With **Lasts** (**rounds** or **turns**) it's one given **for a while** in a fight: an effect gives it for a number of rounds (or of the character's own turns), `acting.conditions.dazed: 2` or `'{{1d4}}'`, counted down as each begins and gone when none is left or the fight ends; with **places**, for a number of places, fight or not: counted down as the party enters each (`party.conditions.hidden: 3` is gone as the third place from here is entered), for the party's sheet as for its characters'; with **minutes**, for some minutes of the trip's time, fight or not: counted down as time passes, marching, resting or waiting (`acting.conditions.steadied: 60` is an hour; a fight's rounds take no time); the character's card shows what's left (_2 left_, _1 h 15 left_), and conditions read it as `acting.left.dazed`. Core's _Staggered_ and the Grey Marches' _Rattled_ are such, Core's _Steadied_ and the Grey Marches' _Heartened_ last minutes; see [Kinds](../technical/07-kinds.md#sheets). **Told when gained** and **Told when lost** say how a fight and the journal tell it, in your words, `{{name}}` whoever it is (`{{name}} falls`: _The grey wolf falls_); empty, the generic _Grey wolf: Down_. The Grey Marches' foes fall, run and take the food in their own words; Core's _Staggered_ staggers. **Adds** says what it adds to the character's values while they have it (`dodge: -10`, `armor: 1`, or as much as something says, written with what it reads and read again as it changes: `'{{0 - 10 * map.values.howls}}'`, no dice): tables, conditions and the card read each value with it, within its bounds, and the value itself (what effects change) stays as it was, so it reads as before once the condition goes; the card shows what it reads now beside its base, marked up or down (_40 ↓30_), and a click on it shows why (_Base 40, Stoneskin −10, Now 30_; see [Its base and what it reads now](../characters/01-getting-started.md)). With **Lasts** for **places** it's a potion's effect for some rooms; for **minutes**, for some hours of the journey (Core's _Steadied_, +1 guard for an hour); with **Holds while**, a penalty while it holds: the Grey Marches' _Burdened_ takes a point off Stealth while the load is too much (`adds: { stealth: -1 }`). A value that bounds another (a max momentum, a max health) reads what's added to it too: a condition that lowers the max lowers the value under it, and keeps it from rising past it (the Grey Marches' _Wounded_, `adds: { maxHealth: -1 }`; a debility taking a point off a max momentum).
- Its **Items**: the fields every item has, its places and what fills them ([below](#items)).
- Its **Kinds of relation**, with the bounds of the number one carries (a bond from 0 to 3) and how it's **Shown as**: what a character may be tied to (another character, a place, a region), read where the party is (`place.related`).

Under the values, the **Preview** is a character made with the sheet as it is now, drawn as everywhere characters are shown: change a column and it changes; click its boxes, bars and dots to try them (nothing you do there is kept).

Values and conditions have a **Used by** column: the stats made of each value, the bounds that read it (Health's `{{self.values.toughness}}`), and the tables, actions and checks that read or change it on a character, on whoever holds a role or on the party ([Used by](04-overview.md#used-by)). So do the kinds of relation: where they're read, by their holders (`characters.mara.relations.home`) or towards a place (`place.relations.home`, who holds it to the cell entered).

Values, groups, conditions and kinds of relation each have a **Description (its help)**: what it is, in a sentence or two. Wherever the sheet is shown (a character's card, the party's, a faction's), its name has help (underlined with dots under the pointer) and clicking it shows that description first in the help column, before what the apps add (how tables read it, its bounds, what it blocks). Like names, it's written in the current language: the pack's own, or its translation file. The Grey Marches describe every part of theirs.

A group may be **Folded**: on a card it shows only the values play has changed (those that aren't as a new character has them; never those **made of** others, which the rules work out), with **+ N more** to see the rest. It suits a sheet with many numbers that are seldom looked at, and the numbers the rules keep count of as you play (reactions this round, what's in hand, an escort's pay): put those in a folded group of their own, and they show only while they're in play. The Grey Marches fold _Standing_ (a companion who has earned nothing yet shows nothing there) and _In play_; Core folds _In play_ (a duck this round, Tough).

What the party takes from its characters is said in [Checks](06-checks.md) (**From the sheets** on a party stat) and in its items ([below](#items): how what it spends is shared out).

## How values are shown

Each value says how it's drawn wherever a character is shown (a trip's **Party** tab, a token's sheet, a faction on the World panel, the Characters app), in its **Shown as** column. It changes nothing of how the value plays: tables and effects read and change the same number.

| Shown as | Looks like                                                                                             | For                                                  |
| -------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| (empty)  | a box with the number                                                                                  | anything; values without a max                       |
| `of`     | the number beside its max: **2 / 6**                                                                   | what's carried, what's left                          |
| `bar`    | a bar filled up to its max, with **−** and **+**                                                       | health, hit points, a pool that empties              |
| `boxes`  | boxes to tick, as many as its max                                                                      | stress, xp, a vow's progress                         |
| `ticks`  | boxes filled a tick at a time, four to a box (**Ticks a box**), its max in ticks, with **−** and **+** | a progress track (max 40: ten boxes), a slow clock   |
| `pips`   | round dots, as many as its max                                                                         | ratings from 1 to 5, a bond from 0 to 3              |
| `dial`   | a round clock with as many segments as its max                                                         | a faction's strength, a countdown                    |
| `levels` | a list of names to choose from                                                                         | harm (_Unhurt_ … _Dying_), how a faction regards you |
| `die`    | a die of its size, **d8**; with **Steps**, chosen from them                                            | a usage die, a die that steps up and down            |
| `check`  | one box, ticked or not: a click ticks it (its max, or 1) or clears it (its min, or 0)                  | a yes or no: once a round, used, searched            |

- **Ticks** count marks, drawn as strokes in a box (one, a cross, a cross and a line, a star): a value of 9 with max 40 is two full boxes and one tick in the third, of ten. **Ticks a box** makes a box take fewer (1 to 4). Clicking a box fills up to it; clicking the last full one empties it; **−** and **+** take or add one tick.
- **All but the empty one, `levels`, `die` and `check` need a Max**, a number or another value (a bar up to the character's Toughness grows and shrinks with it). Clicking a box, dot or segment sets the value to it; clicking the last filled one empties it; never below the **Min**.
- **Steps** are the only numbers a value may be, in place of a **Min** and a **Max**: `4, 6, 8` is a die of four, six or eight sides. An effect's `-1` takes it a step down (a d8 to a d6) and `+1` a step up, never past the first or the last; `'=7'` sets it to the step nearest. Tables roll it as it is: `roll: '1d{{map.values.exit}}'`, and read it as a number (`map.values.exit: 4`, at its last step). With **Shown as** `die` it's drawn as `d8`; with any other, as the number.
- **Levels** are names in order, each one a pill (Enter or a comma adds it): the first stands for the value's **Min** (0 without one), the next for one more, and so on. With Min `-3`, `hated, cold, wary, neutral, liked, trusted, beloved` makes −3 _Hated_ and 3 _Beloved_. Beyond the last one, the number is shown. Their names (and a description, shown in the value's help) are translated like the rest of the sheet, by id; a level without a name shows its id (`d8`).
- **Tones** colour the value from a number up, with the theme's colours: `good` (green), `warning` (amber), `danger` (red) and `accent` (the usual). `0: danger, 2: warning, 4: good` is red at 0 and 1, amber at 2 and 3, green from 4; `5: danger` only turns red at 5. A threshold can be a **share of the Max** instead, which follows a Max that changes: `0: danger, 50%: warning, 75%: good` is red under half, amber from half, green from three quarters (with Max 3: red at 0 and 1, amber at 2, green at 3; with Max 6: green from 5). Bars, boxes, dots, dials and numbers all take it; an empty bar keeps its tone on its frame.
- **Shown against** another value, when what it's measured by isn't its max: with `of` or `bar`, **Shown against** `'{{self.values.capacity}}'` draws a load as **9 / 8** and a bar full to the brim. It's never a bound (unlike a **Max**, the value goes past it), and the shares in **Tones** are shares of it: `0: good, 100%: warning, 101%: danger` is green under the capacity, amber at it, red over it.
- **A threshold of Tones can be another value**, in braces: `0: good, '{{self.values.capacity}}': danger` turns red from the capacity up, following it as it changes.
- **A kind of relation** with a number has its own **Shown as** (not `levels`): a bond from 0 to 3 as `pips`.

The Grey Marches use each one: skills as dots, health as a bar whose tone falls with it, the Company's fodder as `6 / 12`, a companion's load against their capacity (`9 / 8`, red), dread as boxes that turn red, the Company's legend as a progress track of ticks, nerve as a die that steps from d4 to d12, a bond as dots, and their factions' strength as a dial and reputation as named levels with tones, from _Hostile_ to _Sworn friends_ ([their page](../bundled/02-grey-marches.md)).

## Items

What items have in this system and where they go, all optional (a sheet without it still lets characters carry items by name and count). The items themselves are in the [Items](08-items.md) tab's catalogues, or written by hand on a character's card.

- **Fields of every item**: numbers each item has (slots, weight, uses, armour), with **Starts at**, **Min**, **Max** (or **Steps**, a die that steps: an armour's wear) and how they're **Shown as**, like values. **Runs out** makes reaching the min use one up (a torch's hours). Tables read them as `characters.<id>.items.<item>.<field>`.
- **Places**: where items may be (hands, body, belt, back…), each with **Tags** items fit by (`hand`, `worn`) and its **Room** (a number, or the sheet's values: `'{{self.values.might}}'`). Any body: a creature with three heads declares three places tagged `head`; an odd character can add places of its own on its card. A place may say what it **Takes** (a condition on the item: `item.tags: ability`, so gear never lands there), whether it's **Carried** (unticked: what's in it counts in no **Room in all**) and how it's **Shown as** (**cards**: each one a card with its description and fields). That's how a sheet keeps **abilities** (talents, knacks): a place that takes only them, not carried, shown as cards; Core's _Abilities_ is one.
- **What fills a place**: the field that says how much room an item takes (× how many); empty: one per item. A place may be **Measured by** a field of its own instead: hands filled by `hands` (how many hands a thing takes), the bags by `slots`, so a bow takes both hands but a single slot slung on the back (the Grey Marches').
- **Bundled by**: the field that says how many of one item share one unit of room: rations with `bundle: 3` take one slot for 1 to 3 and two for 4 to 6, so one more in a bundle not yet full takes no room; coins with `bundle: 100`. Empty: each takes its own. The Grey Marches' rations three to a slot, Core's five to a thing.
- **Over its room**: whether a place takes more than fits in it. **allow** (the default): its room is only shown, in red when it's over, and a condition says what being over means. **refuse**: nothing goes in that hasn't room left: the card offers no full place, a move there is refused, and what an effect gives with no room left anywhere is as **When it doesn't fit** says. Set on the sheet, it's every place's and the **Room in all**'s; each place may say otherwise in its own **Over its room** column, and a container in its catalogue (**Items** tab). A room that shrinks later (a capacity that falls) leaves what's there, shown over.
- **Room in all**: how much a character carries in all, besides each place's room: a number or the sheet's values in braces (`'{{self.values.capacity * 2}}'`), counted by **What fills a place** over everything it has, inside containers and in no place too. The card shows it (**Carried 9 / 16**); with **Over its room** `refuse`, nothing goes in past it. Tables read `acting.carried.used` and `.room`.
- **When it doesn't fit**: what becomes of what an effect gives with no room left for it, once as many as fit went in. **leave** (the default): left behind, and the journal says _no room left for 2, left behind_. **ask**: it waits on the character's card, marked, in no place, and a trip waits until the player drops something or moves it to a place. By hand, the card adds nothing that has no room.
- **Shared out**: how what the party spends or gains of an item is shared out among the characters of this sheet: **even** (the default: taken from whoever carries most, given to whoever carries least, one at a time) or **order** (the first character gives, or takes, all it can, then the next). On a trip, **Ask who gives** lets the player change it each time ([Playing](../travel/02-playing.md)).
- **Starts with**: what a new character of this sheet carries, from the system's catalogues (`ration` · `2`): a companion setting out with two rations. On the party's own sheet, what every new trip starts with (the stores of a party without characters).
- **Chosen as it's made**: what a new character chooses among a catalogue's entries, each choice a row: its **Name**, **From** (the catalogue), **Which** (a condition on each entry, read as `item.*`: `item.tags: weapon` for its weapons, `item.id: [rope, torch]` for those two), **How many** (different entries, 1 if empty) and **By default** (given by **Create now** to a character made step by step, or to one made where nobody chooses, and chosen to begin with). Characters' **New character** asks each choice in a step of its own, named as the choice, listing the entries; **Roll this step** chooses at random, and **Create now** takes the default ([A new character](../characters/01-getting-started.md#a-new-character)); what's chosen goes where it fits, as **Starts with**. A hero choosing a weapon: **From** `items.gear`, **Which** `item.tags: weapon`, **By default** `sword`. **Bought with** and **Price** make it bought, not given: each entry costs its **Price** (an item field, `item.price`), paid with a value of the character (`self.values.silver`, as the steps before left it), may be bought several times, and **How many** is then the most in all; what's spent comes off the value. A companion with a purse rolled as they're made: **Bought with** `self.values.purse`, **Price** `item.price`. **Asked when** and **Not asked when** ask it only of some characters, by what the steps before decided ([below](#tables-rolled-as-a-character-is-made-and-steps-that-depend-on-others)).
- **Values made of the items**: a value's **Made of** takes a map instead of a formula: `{ sum: items.slots }` (the load), `{ max: items.armour, where: { place.tags: worn } }` (the best armour worn), `{ count: items, where: { item.tags: light } }` (how many lights). `where` is a condition on each item (`item.tags`, `item.place`, `item.inside`, its fields) and the place it's in (`place.tags`).
- **Values the items add to**: a value kept like any other (effects change it, a level raises it) may also take what the items add while they count, its **Items add**, written the same way: `{ sum: items.stealth, where: { place.tags: worn } }` makes a Stealth of 2 read 3 while a cloak with `stealth: 1` is worn, and 2 again once it's in the bags. Tables, conditions and the card read both; the card's value keeps what it keeps, with what it reads now beside it, and a click says why (_Base 2, A fen-walker's cloak +1, Now 3_). Within the value's own min and max. The Grey Marches' fen-walker's cloak, Core's shield and its guard.

**The party's items** are its own sheet's and its characters' together: `party.items.ration.count` reads how many there are in all (every item of the system's catalogues is there, at `0` while nobody has one), and an effect on them (`party.items.ration: -3`) takes from the party's own first, then from the characters as **Shared out** says; a gain goes to the characters so (to the party's own sheet when it has none). To give one character something, name it: `acting.items.ration: 1`. To choose one of everything the party carries, whoever has it, a parameter lists `from: party.carried.keys` (each one by its key, read as `party.items[candidate]`), and an effect on `party.items[params.ware]` changes that one where it is. What hits `0` is told and seen as `trip.below: party.items.ration`.

On a character's card, the **Items** section groups them by place, each with how many, its fields drawn as declared and where to move it. The Grey Marches give their companions four places and a load against a capacity ([their page](../bundled/02-grey-marches.md)); a whole example: [Items](08-items.md#step-by-step-a-delver-s-kit).

## Step by step: a company of three

A company that crosses hills on foot: each companion has a Survival, a Toughness and a Health that can't go above it; the company carries its food between them; the party finds its way as well as its best companion who isn't wounded; scree on the hills may hurt and lame whoever leads, and nobody marches while someone is lame; nights without food hurt everyone and wear the company's morale down. Start from a new system: it begins as a copy of the Generic rules, with their party's sheet (Morale and Food) and no characters' sheet (their day, the march and the food eaten each night: see [Rules](05-rules.md)).

1. **Create it**: type _The Company_ under the system list and press **+**.
2. **The characters' sheet**: in **Sheet**, **New characters sheet**, and name it _Companion_. Under **Groups**, `skills` named _Skills_ and `body` named _Body_. Under **Values**, change its first value into `survival`, _Survival_, **Starts at** `1`, **Min** `0`, **Max** `5`, **Group** `skills`, and add `toughness` (_Toughness_, `3`, `1`, `6`, `body`), and `health` (_Health_, `3`, `0`, **Max** `'{{self.values.toughness}}'`, **Shown as** `bar`, `body`).
3. **Its conditions**: change its first condition into `wounded`, _Wounded_, blocking nothing, and add `lame`, _Lame_, **Blocks** `travel.move`.
4. **The party's sheet**: the tab _the party_ is the copy of the Generic rules': rename it _The Company_ and leave its values as they are: `morale` (_Morale_, **Starts at** `3`, **Min** `0`, **Max** `5`, **Shown as** `boxes`) and `food` (_Food_, `6`, **Min** `0`), the food the rules eat as each day ends.
5. **What the party takes from them**: in **Checks**, under **Party stats**, **Add a stat** _Survival_ with **From the sheets** `max: survival, unless: { conditions: wounded }, none: 0` (the best of those not wounded; nobody left: 0), and a stat _Morale_ with `party: morale`.
6. **Scree**: **Add a check**, with **Check** `SCREE`, named _Scree_. **When** `trip.place-enter`; **Only if** the rows `place.terrain` · **is** · `hills` and `party.stats.survival` · **is under** · `{{1d6}}` (a d6 above the party's Survival); no table; **Changes** the rows `acting.values.health` · `-1` and `acting.conditions.lame` · `true`.
7. **Hunger**: **Add a check**, with **Check** `HUNGER`, named _Hunger_. **When** `time.day-end`; **Only if** `trip.below` · **is** · `party.values.food`; **Changes** the rows `party.members.values.health` · `-1` and `party.values.morale` · `-1`.
8. **Try it**: in **Try it**, make a way of six cells: `plains`, `hills`, `hills`, `hills`, `plains`, `plains`. In the trip's **Party** tab, **Add a character** three times: _Kael_ with Survival `3`, _Mara_, and _Tobin_ with Toughness `4` and Health `4`. On The Company's card, set Food to `1`; choose Kael under **Acting**, and march day after day, waiting for the next morning each time the march stops.

**What you'll see.** Above the characters, **The Company**'s card with Morale as five boxes, three filled; each companion's Health is a bar, full. The party's Survival shows greyed out, `3`, Kael's; the Company's Food `1`. Tick Kael's **Wounded**: Survival falls to `1` (Mara's and Tobin's), and comes back when you untick it. Lower Tobin's Toughness to `2`: Tobin's Health falls to `2` with it. On the hills, each cell entered rolls a d6 against Survival (**Everything** shows it: _Scree doesn't come up_ with the roll, when it isn't above 3); when it comes up, the journal says what it did to whoever acts (_Kael: Health: 3 → 2_, _Kael: now Lame_), and the march stops: _Kael: Lame: the party can’t travel while it lasts_; **March** is greyed out, with Kael's Lame as the reason. Untick Kael's **Lame** and march on. The first night the party eats its last food (Food `0`); the second, there's nothing to eat: _Food can't go lower than 0_, _There is nothing left to eat._, everyone's Health one less (_Everyone: Health_) and the Company's Morale one less (two boxes left).

## The same in YAML

The two sheets, as the **YAML** tab shows them:

```yaml
# sheet.yaml
kind: sheet
id: sheet # step 2
name: Companion
values:
  survival: { name: Survival, default: 1, min: 0, max: 5, group: skills }
  toughness: { name: Toughness, default: 3, min: 1, max: 6, group: body }
  health:
    {
      name: Health,
      default: 3,
      min: 0,
      max: '{{self.values.toughness}}',
      display: bar,
      group: body,
    }
groups:
  skills: { name: Skills }
  body: { name: Body }
conditions: # step 3
  wounded: { name: Wounded }
  lame: { name: Lame, blocks: [travel.move] }
---
kind: sheet
id: party # step 4
name: The Company
values:
  morale: { name: Morale, default: 3, min: 0, max: 5, display: boxes }
  food: { name: Food, default: 6, min: 0 }
```

What the other steps add to the system, the Generic rules and their bindings (an excerpt: the rest stays as it was):

```yaml
# system.yaml (kind: system), named by steps 2 and 4
sheet: sheet.sheet
partySheet: sheet.party
---
# travel.yaml: the rules (kind: travel-rules)
checks:
  - event: SCREE # step 6
    name: Scree
    at: trip.place-enter
    when: { place.terrain: hills, party.stats.survival: { lt: '{{1d6}}' } }
    effects: { acting.values.health: -1, acting.conditions.lame: true }
  - event: HUNGER # step 7
    name: Hunger
    at: time.day-end
    when: { trip.below: party.values.food }
    effects: { party.members.values.health: -1, party.values.morale: -1 }
# … the Generic rules' day, terrains, ways, food and actions
---
# travel.yaml: the bindings (kind: bindings), step 5
stats:
  survival:
    name: Survival
    from: { max: survival, unless: { conditions: wounded }, none: 0 }
  morale: { name: Morale, from: { party: morale } }
```

The Grey Marches play with all of this and more (a Company sheet with morale, fatigue and hirelings; companions with skills, health under their max as a bar, dread as boxes, wounds, a sprained ankle and being saddle-sore; Survival, Stealth and Mouths made of them; rations as items they carry, eaten from the Company's stores first and then shared out; fodder as a value of the Company's; a guide and a lookout; homes that lift morale): their [page](../bundled/02-grey-marches.md) says where.

## Numbers and points to give

A sheet may give a new character numbers to arrange among some of its values as it's made, points to spread among them, or both, as many games make characters. **Numbers** (`2, 1, 1, 0`) are arranged one to each value, each number given once (an array; with fewer numbers than values, those given none stay as they start); **Points** (a point-buy) is how many to spread, each raising a value a step above where it starts: its number, with **Numbers**, else its **Starts at**. With both, the numbers are arranged first and the points raise them. **Among**, the values they go to (each starting from a number: not dice, not made of others); **At most** and **At least**, what any of them may be as it's made (empty: each value's own **Max** and **Min**, which still hold afterwards); **Below start**, how many may end below where they start (empty: any; `0`: none). Taking a value below its start gives a point back. Characters' **New character** asks for them in a step of their own (**Values**), right only once every number is placed and every point spent; **Roll this step** arranges and spreads them at random, and **Create now** takes the numbers in order with the points spread one by one ([A new character](../characters/01-getting-started.md#a-new-character)); values that start from them (`'{{1d6 + self.values.res}}'`: a health of a die plus a stat) are rolled afterwards, with them. Empty **Numbers** and **Points**: nothing to give.

**Added to what each starts with** adds a number to the value's **Starts at** instead of taking its place (+60 on a skill that starts at 10 is 70). **Numbers only some may take** names, for a number, the values that may take it (the +60 goes to a weapon); a number without any goes anywhere. **+ Another, in a step of its own** gives a second set, with its own **Step's name**, numbers and values: skills in one step, resistances in the next. A value is in one of them only.

```yaml
kind: sheet
id: hero
values:
  might: { name: Might, default: 0, max: 5 }
  wits: { name: Wits, default: 0, max: 5 }
  grace: { name: Grace, default: 0, max: 5 }
  health: { name: Health, default: '{{1d6 + self.values.might}}', min: 0 } # rolled after the points
build:
  points: 4 # four to spread among the three
  values: [might, wits, grace]
  max: 2 # none above 2 as it's made (5 later)
  min: -1 # none below -1
  lower: 1 # one may go below its start, giving a point back
```

An array alone, every number placed and nothing more (a character of two numbers high, one middling, two low):

```yaml
kind: sheet
id: wanderer
values:
  edge: { name: Edge, default: 1, max: 4 }
  grit: { name: Grit, default: 1, max: 4 }
  lore: { name: Lore, default: 1, max: 4 }
  guile: { name: Guile, default: 1, max: 4 }
  heart: { name: Heart, default: 1, max: 4 }
build:
  array: [3, 3, 2, 1, 1] # one to each, each once
  values: [edge, grit, lore, guile, heart]
```

Two steps, as percentile games do: allotments added to the skills' starting scores, the two highest only for weapons, and then one resistance higher than the other:

```yaml
kind: sheet
id: delver
values:
  blades: { name: Blades, default: 0, max: 80 }
  hammers: { name: Hammers, default: 0, max: 80 }
  dodge: { name: Dodge, default: 10, max: 80 }
  lore: { name: Lore, default: 0, max: 80 }
  stealth: { name: Stealth, default: 0, max: 80 }
  body: { name: Body, default: 20 }
  mind: { name: Mind, default: 20 }
build:
  - id: skills # what its translation is found by
    name: Skills
    array: [60, 40, 20, 10] # four numbers for five skills: one gets none
    adds: true # on top of what each starts with: dodge 10 + 20 = 30
    only: { 60: [blades, hammers], 40: [blades, hammers] }
    values: [blades, hammers, dodge, lore, stealth]
  - id: resistances
    name: Resistances
    array: [40] # one at 40, the other as it starts
    values: [body, mind]
```

The Grey Marches' companions arrange 1, 1, 0, 0 among their skills (the two they were trained in), then spread 2 points, none above 2 nor below the number they were given, a skill raised to 2 costing both (`cost: [1, 2]`).

Their second step is _What the years left_: 2, 1 and 1 added to their renown, dread and health, the 2 never to their health, asked after their cards are read ([below](#the-order-of-the-steps)), and not of the fen-born.

**Asked when** and **Not asked when** ask a step of numbers or points only of some characters, as a table's or a choice's ([below](#tables-rolled-as-a-character-is-made-and-steps-that-depend-on-others)): an array for those who chose to arrange one, the others rolling their values on a table. Give it its place in the [order](#the-order-of-the-steps), after the steps it reads. One not asked leaves its values as the steps before made them, and shows **Not asked** in New character.

```yaml
tables:
  method: { name: How the values are made, table: table.method, chosenOnly: true } # rows: rolled (each value '={{3d6}}'), array
build:
  id: array
  array: [14, 12, 11]
  values: [str, dex, con]
  when: { chosen.method: array } # only of one who chose the array
order: [name, tables.method, build.array]
```

**What each step costs** (`cost`) is for games where a higher rank costs more points: a list of what reaching each step costs, from 1 up, for all the values, or one row for some of them (a value, or a group of values), the rest a point a step. With `1, 2, 3, 5`, raising a skill from 0 to 2 costs 3, and from 3 to 4 costs 5; nothing goes past the last step priced as it's made (4 there), a step taken back gives back what it cost, and points that buy nothing more may be left (one point, when every step left costs two). In **New character**, **+** says what the next step costs (_One more (costs 3)_).

```yaml
kind: sheet
id: hero
groups: { skills: { name: Skills }, combat: { name: Combat } }
values:
  lore: { name: Lore, default: 0, max: 6, group: skills }
  song: { name: Song, default: 0, max: 6, group: skills }
  swords: { name: Swords, default: 0, max: 6, group: combat }
build:
  points: 10
  values: [lore, song, swords]
  cost: { skills: [1, 2, 3, 5], combat: [2, 4, 6] } # a skill to 4 at most, combat to 3
```

A value that starts from another (`default: '{{self.values.max-health}}'`) follows it to the end: what a later step adds to the maximum is there too, unless a step changed the value itself.

## The order of the steps

**Order of the steps** (`order`) changes the order **New character** asks them in, when the book makes characters in another: the steps listed first, in that order (each by its kind and id: `name`, `rolls`, `build.<id>`, `tables.<id>`, `items.choose.<id>`, `texts.<id>`), the rest after as usual. Points asked after a table or a choice **start from what those steps made**: a culture chosen first gives the skills their ranks, and the points of experience raise them from there (in **New character**, each value starts where the culture left it). Made where nobody chooses (a campaign's new player), they're spread as the sheet does by default, from there too.

```yaml
kind: sheet
id: hero
values:
  lore: { name: Lore, default: 0, max: 6 }
  song: { name: Song, default: 0, max: 6 }
tables:
  culture: { name: Culture, table: table.culture, chosenOnly: true } # its rows set the skills: self.values.lore: '=2'
build:
  id: experience
  name: Previous experience
  points: 4
  values: [lore, song]
order: [name, tables.culture, build.experience]
```

Core's characters write _What moves them_ right after their name (`order: [name, texts.goal]`); the Grey Marches' companions are told what the years left them after their cards are read at the inn, so it's added to what the cards said.

## Tables rolled as a character is made, and steps that depend on others

**Tables rolled as it's made** are tables a new character rolls as a step of its own (after its values and rolls, before its choices, unless the [order](#the-order-of-the-steps) says otherwise), each a row: **Name**, **Table** (one of the pack's, or of a pack it depends on) and its own **Asked when** / **Not asked when**. What comes up is written on the character by the result's effects on `self.*`: `self.items.shield: 1` (given where it fits), `self.values.might: 1` (or dice, `'{{1d3}}'`, rolled as it's made), `self.conditions.scarred: true`. Characters' **New character** shows what came up, **Roll this step** rolls it again, and the steps after it read what it gave. The player may also **choose a row** instead of rolling: the step lists those that hold now. **Only rolled** (`rolledOnly: true`) lists none.

A row may roll another table (its `table:`, what came up written into its text as `{{result}}`). When that table is **chosen** (`choose: true`, [Chosen, not rolled](../oracle/08-dice-and-templates.md#chosen-not-rolled)), it's the player's to choose, in the same step: New character lists its rows under what came up, one taken at random until the player picks another, and **Roll this step** rolls it all again. It's how a result asks something of its own: _+2 to a physical attribute_, split as the player likes; what a wanderer kept from the road.

**Asked when** and **Not asked when**, on a table or a choice, ask it only of some characters: a [condition](../technical/08-conditions.md) read on the character as the steps before made it (`self.values.survival: { gte: 2 }`, `self.items.shield.count: { gte: 1 }`) and what they chose (`chosen.calling: mystic`). A step not asked shows **Not asked** in New character, and gives nothing, not even its default; it's asked again as soon as it holds. Tables come before choices, each in the sheet's order, so a choice may read a table, and a later choice an earlier one.

```yaml
kind: sheet
id: wanderer
values:
  survival: { name: Survival, default: 1, max: 5 }
  silver: { name: Silver, default: '{{2d6}}', min: 0 }
tables:
  past: { name: Past, table: table.past } # its rows: effects on self.*
items:
  choose:
    kit:
      name: Kit
      from: items.gear
      where: { item.tags: [climbing, light] }
      unless: { self.items.shield.count: { gte: 1 } } # not of one whose past gave a shield
    knack:
      name: A knack
      from: items.knacks
      when: { self.values.survival: { gte: 2 } } # only of one at home in the wild
    market:
      from: items.gear
      buy: { with: self.values.silver, price: item.price } # paid with their own silver, each at its price
```

Core's characters roll their **Past** (a soldier keeps a shield, and chooses no kit; a wanderer chooses what the road left them, five rations or a rope); the Grey Marches' companions roll **Before the Company** after their skills (a pedlar's child chooses what they kept of the cart), and are asked _A knack from the wild_ only once their Survival comes to 2.

## Written as it's made

**Written as it's made** (`texts`) is what a character writes in its own words, each a row and a step of its own after the choices: **Name**, **Description** (what to write), **Suggested by** (a table, oracle or generator: **Suggest** in the step rolls it and writes what comes up, as often as asked, and the table reads the character made so far, `self.*`), **Lines** (1 if empty) and its own **Asked when** / **Not asked when**. What's written stays on the character's card, to be changed there; conditions read it as `self.texts.<id>`.

```yaml
kind: sheet
id: sworn
values:
  dread: { name: Dread, default: 0, max: 6 }
texts:
  vow: { name: Your vow, description: What you swore and still owe., suggest: table.vows }
  bonds: { name: Your bonds, description: 'Those who wait for you, one a line.', lines: 3 }
  seen:
    name: What you saw
    when: { self.values.dread: { gte: 1 } } # only of one who carries dread
```

Core's characters write _What moves them_; the Grey Marches' companions, _Why they joined_ (its table reads their dread and their Charisma) and, only with much dread, _What they saw_.

## Getting better: levels and ranks

**Getting better** (`advances`) is how a character of the sheet goes up a level, gains a rank or learns something, each a row: **Name**, **Description**, **Ready when** (a condition on the character, `self.*`), **Not while**, **Changes** (what it spends and gives first) and, under **Steps of…**, the same steps a new character has: points and numbers, tables, choices, what it writes. They start from the character as it is, after the changes: a point raises Might from what it is now, and a step may ask for the new level (`when: { self.values.level: 3 }`).

While it's ready, the character's card offers it, wherever the card is shown ([Characters](../characters/01-getting-started.md#getting-better)): nothing stops to ask, the player takes it when they like. One with no step to ask is simply taken.

**Experience spent** is points of a value (**Points of**, `with: self.values.xp`) in place of a number of **Points**: the step offers as many as the character has, takes those spread from it and keeps the rest for later; nothing has to be spent. **Rises at most** (`rise`) keeps each value to so many steps this time (a rank each), and **Above start** (`higher`) to so many of them raised (one of two, not both). With **What each step costs**, a rank dearer the higher it goes:

```yaml
kind: sheet
id: trained
values:
  skill-points: { name: Skill points, default: 0, min: 0 }
  swords: { name: Swords, default: 1, max: 6 }
  bows: { name: Bows, default: 0, max: 6 }
  valour: { name: Valour, default: 1, max: 6 }
  wisdom: { name: Wisdom, default: 1, max: 6 }
advances:
  train:
    name: Training
    when: { self.values.skill-points: { gte: 4 } } # the cheapest rank
    build:
      {
        with: self.values.skill-points,
        values: [swords, bows],
        cost: [4, 8, 12, 20],
        rise: 1,
        lower: 0,
      }
  grow:
    name: Valour or Wisdom
    when: { self.values.skill-points: { gte: 8 } }
    build:
      {
        with: self.values.skill-points,
        values: [valour, wisdom],
        cost: [0, 8, 12, 20],
        rise: 1,
        higher: 1,
        lower: 0,
      }
```

Two things steps can do, here and for a new character alike:

- **A table only chosen** (**Only chosen**, `chosenOnly: true`): nothing is rolled; the player takes one of its rows, those whose `when` holds on the character, and its effects are written on it. The steps after read which: `chosen.gain: art`. It's how you offer a class, an origin or a level's benefit.
- **Bettering something they have**: a choice **From** one of the sheet's places (`self.places.arts`) lists what the character has there, and **What choosing it does** changes the one chosen, named `entry`: `self.items[entry].power: 1`.

A choice offers only the entries whose **Needs** the character meets, and its **Which** may read the character too (`self.*`, with the entry as `candidate`).

```yaml
kind: sheet
id: seeker
values:
  xp: { name: Experience, default: 0, min: 0 }
  level: { name: Level, default: 1, min: 1 }
  might: { name: Might, default: 1, max: 5 }
  wits: { name: Wits, default: 1, max: 5 }
  health: { name: Health, default: 4, min: 0 }
items:
  fields: { power: { name: Power, default: 0 } }
  places: { arts: { name: Arts, tags: [art], takes: { item.tags: art }, carried: false } }
advances:
  level-up:
    name: Level up
    when: { self.values.xp: { gte: '{{self.values.level * 5}}' } } # 5 for the second level, 10 for the third…
    effects: { self.values.xp: '-{{self.values.level * 5}}', self.values.level: 1 }
    build: { points: 1, values: [might, wits], lower: 0 } # one point, on what they have now
    tables:
      gain: { name: What they gain, table: table.level-gain, chosenOnly: true } # rows: health, art, better
    choose:
      art:
        name: A new art
        from: items.arts
        where: { not: { 'self.items[candidate].count': { gte: 1 } } } # none they have already
        when: { chosen.gain: art }
      better:
        name: Which art grows
        from: self.places.arts # one they have…
        effects: { 'self.items[entry].power': 1 } # …stronger by one
        when: { chosen.gain: better }
```

Core's characters have the smallest (_Level up_: 3 experience, and _Tough_ at level 2); the Grey Marches' companions _Rise in the Marches' telling_, with a gain chosen among a table's rows, a knack among those they may learn and a deed to write.

## Common mistakes

- **Effects that change nobody.** `acting.…` reaches only whoever acts (**Acting**: the first member until another is chosen); in a party without characters, the journal says _Nobody is acting, so … changed nothing_. Write `party.members.…` for everyone.
- **A party stat you can't change.** A stat made of the characters (**From the sheets**) follows them and shows greyed out: change their values instead. Effects on it are overwritten as soon as the characters change; to lower the party's spirits, give the party a sheet and write `party.values.morale`.
- **Rations that go nowhere.** A gain of the party's items goes to its characters (by **Shared out**), or to its own sheet when it has none; an item no catalogue of the system has can't be given to someone who has none of it: add it to a catalogue ([Items](08-items.md)).
- **Food that never runs out.** The trip starts with each party value's **Starts at**; with none, it starts at 0, and with no **Min** it can go negative: give it the bounds your game has.
- **A condition that blocks nothing.** **Blocks** is written by full name: `travel.move`, `actions.forced-march`, `modes.horse`; a bare `march` or `horse` blocks nothing. The box suggests what the system has.
- **A bound written as a name.** `max: toughness` isn't another value: write `'{{self.values.toughness}}'`, in quotes (the system's problems say so).
- **Writing to what holds by itself.** An effect on a value **Made of** others, or on a condition with **Holds while**, changes nothing: the journal says _“Kael: Wounds” holds by itself…_. Change what it's made of (Health), or what the condition reads (Dread).
- **A minus without spaces.** `self.values.maxHealth-self.values.health` reads as one name (ids may hold a hyphen) and gives nothing: write `self.values.maxHealth - self.values.health`.
- **A state written as an action.** An action `on: trip.place-enter` that sets _Encumbered_ when the load is too high only looks at the next cell: between cells, and after a change by hand, the sheet is out of step. Give the condition a **Holds while** instead.
- **A load written as an action.** Adding up what's carried at each cell with an action is late and out of step: make the load a value **Made of** `{ sum: items.slots }`.
- **Boxes, a bar or a dial with no Max.** They're drawn up to the **Max** (`of` and a bar, or their **Shown against**), so the sheet's problems say so until it has one.
- **A load that stops at its capacity.** A **Max** of `'{{self.values.capacity}}'` keeps the load from ever showing more than it, but nothing stops more being carried: a load of 12 shows 8, and a condition _while the load is over the capacity_ never holds. Leave the load without a max and show it against the capacity with **Shown against**; to stop more going in, give the sheet that **Room in all** (or a place that room) with **Over its room** `refuse` ([limits to carrying](08-items.md#limits-to-carrying)). With **Shown as** `levels`, it needs its **Levels**.
- **Levels one off.** The first level is the **Min**: with Min `1`, `d4, d6, d8` makes 1 a d4. Without a Min, it's 0.
- **The wounded still counted.** `max: survival` counts everyone; to leave some out, add `unless: { conditions: wounded }`, and `none` for when nobody is left (otherwise 0).
- **A value that goes negative.** Without **Min**, effects take a value below 0. Give it the bounds your game has, or none when it really has none.
- **Characters from another system.** A trip takes characters made with its system's sheets: the party's **From the roster** lists those of its characters' sheet (and, on **The party**'s card, the roster's parties of its party sheet), and **Here**'s those of its characters' and its templates' sheets (creatures, NPCs); a character of another system stays in the roster.
