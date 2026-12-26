# Syntax

Everything a pack can write, in one place: each piece of syntax, where it goes, every form it takes and an example that works, with a link to the page that explains it at length. Packs are plain data: nothing here runs code, so a pack from anyone is safe to load.

In the apps this page is one click away: **Syntax** at the top of the help column. Click an example in `code` there and it goes into the text box or YAML editor you were in, where the cursor was.

## Values: `key: value`

Most boxes and most of the YAML are `key: value` pairs.

| Write                                 | Means                                                   |
| ------------------------------------- | ------------------------------------------------------- |
| `place.terrain: forest`               | a word                                                  |
| `place.danger: 3`, `today.lost: true` | a number, a yes/no                                      |
| `place.terrain: [forest, hills]`      | a list                                                  |
| `place.danger: { gte: 3 }`            | a value inside another (here, a comparison)             |
| `count: '{{2d6}}'`                    | a [variable or roll](#variables), in quotes (see below) |

- **In a form's box**, write the pairs without braces, separated by commas: `place.terrain: forest, place.danger: { gte: 3 }`. A box that can't be read turns red and isn't saved. Where a form builds a condition as rows, its **YAML** button shows this box.
- **In YAML**, the same between braces on one line (`when: { place.terrain: forest }`) or one pair per indented line.
- **Quotes** (`'…'`) keep a text as text. YAML gives a few characters a meaning of their own, so a text that has them must go in quotes, or YAML reads something else:
  - **starting with `{`**: YAML opens a value inside another, so every variable or roll needs quotes: `count: '{{2d6}}'`, not `count: {{2d6}}`; `gte: '{{system.hoursPerDay}}'`, not `gte: {{system.hoursPerDay}}`;
  - **`: ` inside** (a colon and a space): YAML takes it for a new key: `result: 'Ambush: two wolves'`;
  - **` #` inside** (a space and a hash): YAML takes the rest for a comment and drops it: `result: 'Door #3'`;
  - **starting with `- `** (a dash and a space): YAML takes it for an item of a list: `result: '- nothing -'`.

  A quote inside a quoted text is written twice: `'The guard''s dog'`. When in doubt, quote: it never hurts. Forms do it for you.

- **Dotted names** reach inside a value: `party.stats.morale`, `party.values.food`, `party.items.ration.count`, `yesterday.lost`, `time.moons.ember`, `place.icon.guards`, `token.might`, `around.lake`. Every name a table can read: [What tables see](04-what-tables-see.md).
- **Full names and short names**: each fact of the map, the trip and the world has a full name by where it comes from, and most a short one: `place.terrain` / `terrain`, `time.season` / `season`, `system.hoursPerDay` / `hoursPerDay`, `trip.day` / `tripDay`, `world.events` / `events`; the trip so far only by its full names (`trip.km`, `trip.hours`, `trip.taken.camp`, `trip.spent.food`…); also `party.*`, `today.*`, `yesterday.*`, `from.*`, `around.*`. Both read the same value; a full name can't be hidden by a stat with the same name. The list: [Full names and short names](04-what-tables-see.md#how-to-read-this-page).

## Ids and references

- **Ids** use lowercase letters, digits and dashes: `getting-lost`, `npc-roles`.
- **References** to a definition say what it is: its `kind`, as the definition writes it, then its id: `table.weather`, `oracle.ford`, `generator.npc`, `deck.omens`, `roll-modes.advantage`, `sheet.companion`, `calendar.marcher-reckoning`, `weather.sky`, `travel-rules.default`, `bindings.default`, `factions.default`, `clocks.default`. Another pack's goes after its id and a slash: `core/table.twists` (the pack must be one of its `dependencies`). One a variable picks keeps its kind first: `'table.weather-{{time.season}}'`. A reference without its kind (`weather`) isn't read: the problem says which one was meant (`write table.weather`).
- Where a field rolls something (an entry's or card's `table:` / `generator:`, a binding's `resolve:`, a faction's `turn:`, a step's `roll:` in an action or a world reaction), it may be a table, an oracle, a generator or a deck: the kind says which (`table: generator.npc`, `resolve: oracle.ford`).
- A pack's `aliases` give another name to a reference: `aliases: { table.twist: core/table.twists }`, then `table: table.twist`.
- Entries and cards have ids too, for translations and once-only entries.
- **Inside a system**, what its rules name is written by its full name, `subsystem.id`, so it always says what it is: a moment (`trip.place-enter`, `time.day-end`, a part of the day `time.part.morning`, a clock of the world filling `world.clocks.<id>.full`), an action (`actions.camp`), a check (`checks.ENCOUNTER`), a way of travelling (`modes.horse`), moving on (`travel.move`), a parameter of the action (`params.how`). The values a condition compares stay short, since its key already says what they are: `trip.connections: road`, `place.terrain: forest`.

## Dice

In a table's or oracle's `roll`, a generator field's `roll`, and inside texts as `{{…}}`. More: [Dice, variables and context](../oracle/08-dice-and-templates.md).

| Write                        | Rolls                                                                               |
| ---------------------------- | ----------------------------------------------------------------------------------- |
| `1d6`, `3d8`, `d20`          | N dice of M sides, added (`dM` is `1dM`)                                            |
| `d%`, `d100`                 | 1 to 100                                                                            |
| `d66`                        | two d6 as tens and units: 11 … 66                                                   |
| `4dF`                        | Fudge dice, −4 to +4                                                                |
| `2d6+1`, `1d6+1d4`, `1d20-2` | sums and differences                                                                |
| `4d6kh3`, `2d20kl1`          | keep the highest 3, keep the lowest 1                                               |
| `1d6!`, `1d6!1`              | exploding: a 6 rolls again (at most once)                                           |
| `1d6 + {{place.danger}}`     | plus a value (missing counts as 0; a number written as text, `'2'`, is that number) |
| `{{today.dice}}d6`, `0d6`    | as many dice as a value says; none at all (`0d6`) adds 0                            |
| `1d{{party.values.tension}}` | a die of the size a value says                                                      |
| `2d(dice.feat)kh1`           | dice of a pack's own ([`kind: dice`](07-kinds.md#dice-of-their-own))                |

Without `roll`, a table picks by `weight` (1 if none) among the entries whose `when` / `unless` hold: `{ weight: 3, result: pilgrim }`. Several holding at once are picked among at random (not simply the first), so a table that works something out (one row for each case) writes each row's condition so that only one holds.

## Ranges

An entry's `range` is the totals it covers: `3`, `2-5`, `-1` (a total below zero), `11-16` with `d66`. Ranges can't overlap; with **clamp** (`clamp: true`, the default) a total below the lowest takes the first entry and above the highest the last.

## Variables

`{{name}}` is a **variable**: the value with that name. `{{2d6}}` is a **roll**. Inside a text, each is written in its place; a value that is a whole `'{{…}}'` is what it names (a number stays a number, a list a list). More: [Dice, variables and context](../oracle/08-dice-and-templates.md#variables-in-texts).

| Write                               | Is                                                                                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `{{2d6}}`                           | a roll: `'{{2d6}} wolves'` → "7 wolves"                                                                                             |
| `{{time.season}}`                   | a variable: a value of the context                                                                                                  |
| `{{npc.role}}`                      | a part of a value                                                                                                                   |
| `{{acting.values[params.skill]}}`   | the part another value names ([more](08-conditions.md#variables-and-rolls))                                                         |
| `{{party.allies.ids[pick]}}`        | one of a list by its place, from 1 ([more](08-conditions.md#variables-and-rolls))                                                   |
| `{{party.members.count}}`           | how many a list holds ([more](08-conditions.md#variables-and-rolls))                                                                |
| `{{items.gear[params.ware].price}}` | a number of an entry of the system's catalogues, by its id ([What tables see](04-what-tables-see.md#the-system-s-catalogues-items)) |
| `{{result}}`                        | the text of the table an entry rolled next (`table:`)                                                                               |
| `{{roll}}`                          | in a table's entries, the total of its own roll                                                                                     |
| `{{field}}`                         | a generator's field, in its template                                                                                                |

**Arithmetic.** Inside the braces, numbers, values and dice can be added, taken away, multiplied and divided, with brackets and the functions `floor`, `ceil`, `round` (to a whole number down, up, nearest), `min`, `max` (the smallest or largest of several, leaving out a value that's missing: `max(map.values.exit, 4)` is 4 where there's no map) and `abs`. Ids may hold a hyphen (`night-march`), so a minus between two names takes spaces: `a - b`. A value that isn't a number, or a division by 0, gives nothing. Arithmetic, never logic: for _if_, write a [condition](08-conditions.md).

| Write                                              | Is                                           |
| -------------------------------------------------- | -------------------------------------------- |
| `'{{self.values.might * 2 + 4}}'`                  | twice a value, plus 4                        |
| `'{{self.values.maxHealth - self.values.health}}'` | one value minus another (spaces around −)    |
| `'{{floor(party.stats.mouths / 2)}}'`              | half, rounded down                           |
| `'{{max(party.stats.survival, 1)}}'`               | at least 1                                   |
| `'-{{1d6 + place.danger}}'`                        | in an effect: takes away a roll plus a value |

A missing value shows as nothing. Variables work in results, generator templates and fixed fields, card texts, `set` and `effects` values, references, [conditions](08-conditions.md#variables-and-rolls) (`gte: '{{party.stats.stealth}}'`, `gte: '{{1d20}}'`: a roll is the same all through a moment), and a check action's **When nothing applies** (`{terrain}`, with single braces there).

## Conditions

When something applies. The same syntax everywhere: `when` (must hold) and `unless` (must not). Full reference: [Conditions](08-conditions.md).

| Write                                                    | Holds when                                  |
| -------------------------------------------------------- | ------------------------------------------- |
| `place.terrain: forest`                                  | it's exactly that                           |
| `place.terrain: [forest, hills]`                         | it's any of them                            |
| `place.tags: landmark`                                   | a list (tags, holidays) contains it         |
| `time.season: { not: summer }`                           | it's anything else (or missing)             |
| `place.danger: { gte: 3 }`                               | `gt`, `gte`, `lt`, `lte`: a number compared |
| `place.danger: { gte: 2, lte: 4 }`                       | every comparison holds                      |
| `trip.weather: { in: [rain, storm] }`                    | the same as a list                          |
| `place.region: { exists: false }`                        | it's missing (`true`: it's there)           |
| `place.danger: { gt: '{{party.stats.stealth}}' }`        | a variable: compared with another value     |
| `party.stats.wits: { gte: '{{1d20}}' }`                  | a roll: under the wits (once a moment)      |
| `{ place.terrain: forest, timeOfDay: night }`            | every pair holds                            |
| `any: [{ trip.connections: road }, { trip.mode: boat }]` | one of them holds                           |
| `all: [{ place.tags: ford }, { place.tags: toll }]`      | all of them (one name twice)                |
| `not: { timeOfDay: night }`                              | the condition inside doesn't                |

**Where they go:**

| Where                                    | Keys                                                                                                                                                               |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| table and oracle entries                 | `when`, `unless`                                                                                                                                                   |
| generator fields                         | `when`, `unless`                                                                                                                                                   |
| roll modes used by themselves            | `modeWhen`, `modeUnless` (by mode id), on a table, an oracle or a generator's `roll` field; a mode's own `when`, `unless` (every roll, with `roller` and `rolled`) |
| party stats from the characters (`from`) | `when`, `unless` (read for each character)                                                                                                                         |
| a step that waits                        | `wait` (with `limit`)                                                                                                                                              |
| travel checks                            | `when`, `unless`                                                                                                                                                   |
| actions, and each of their steps         | `when`, `unless`                                                                                                                                                   |
| ways of travelling                       | `when`, `unless` (chosen), `through` (where it goes)                                                                                                               |
| terrains and water                       | `passable: { when, unless }`                                                                                                                                       |

## Setting values: `set`

On a table entry or deck card: values the result gives, read by the result's text, by the table it rolls next, by later generator fields and by the trip. Any name: `set: { weather: storm, lostModifier: -1, count: '{{2d6}}' }`.

What a trip does with them ([Connecting](../oracle/07-connecting.md#4-results-the-trip-understands)):

- `weather: <id>`: today's weather.
- A **value of the day** the system declares (`lost: true`, `lostModifier: -1`): it holds for the rest of the day and **blocks** what it lists, if anything. `false` clears it (`set: { refusing: false }`).
- Any other name lasts only for that roll (its text, the table it rolls next).
- The next day, today's values are read as `yesterday.<name>`.

An action's step takes `set` too: `{ set: { lost: true } }`.

## Changing the party: `effects`

On entries, cards, checks and action steps. Each key is a value the system declares, by its path; each value says how it changes:

| Write                                                                                                 | Does                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `party.values.food: -1`                                                                               | takes 1 away                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `party.stats.morale: 2`                                                                               | adds 2                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `party.stats.fatigue: '=0'`                                                                           | sets it to 0                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `party.values.food: '{{1d3+1}}'`                                                                      | adds a roll                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `party.items.ration: '-{{party.stats.mouths}}'`                                                       | takes away as many as another value says: of the party's items, its own first, then its characters' as their sheet shares them out                                                                                                                                                                                                                                                                                                    |
| `party.stats.morale: '={{party.stats.charisma}}'`                                                     | sets it to another value                                                                                                                                                                                                                                                                                                                                                                                                              |
| `party.values.food: '-{{1d3}}'`                                                                       | takes away a roll (in a trip, the same all through the moment)                                                                                                                                                                                                                                                                                                                                                                        |
| `party.members.values.health: 1`                                                                      | adds 1 to every character of the party                                                                                                                                                                                                                                                                                                                                                                                                |
| `party.values.morale: -1`, `party.conditions.shaken: true`                                            | the party's own sheet (its `partySheet`)                                                                                                                                                                                                                                                                                                                                                                                              |
| `map.values.alarm: 1`, `map.conditions.roused: true`                                                  | the own sheet of the map the party is on (its system's `mapSheet`), kept for that map                                                                                                                                                                                                                                                                                                                                                 |
| `place.values.searched: 1`, `place.conditions.trapped: false`                                         | the own sheet of the place the party is on (its system's `placeSheet`), kept for that place of that map                                                                                                                                                                                                                                                                                                                               |
| `characters.kael.values.health: -1`                                                                   | takes 1 from one character, by id                                                                                                                                                                                                                                                                                                                                                                                                     |
| `acting.conditions.wounded: true`                                                                     | the character acting now gets a condition (`false` clears it); one that `lasts`, a number: `acting.conditions.dazed: 2`, two rounds (or places, or minutes)                                                                                                                                                                                                                                                                           |
| `roles.lookout.values.health: -1`                                                                     | whoever holds a journey role                                                                                                                                                                                                                                                                                                                                                                                                          |
| `acting.items.torch: -1`, `characters.kael.items.rope: 2`                                             | one item fewer (from the last ones first; at 0 it's gone), or more (from the system's [catalogues](07-kinds.md#item-catalogues) when it has none)                                                                                                                                                                                                                                                                                     |
| `acting.items.flask.unknown: 1`, `party.items.flask.unknown: 1`                                       | one more held [unknown](../packs/08-items.md#how-items-work), shown by its entry's `unknown` name (the party's: to whoever holds one unknown already, else the first who carries things); `-1` one fewer of them                                                                                                                                                                                                                      |
| `acting.items.flask.known: 1`                                                                         | one held unknown identified (never a new one): from then on it's the item it is; `'=N'` until N are known                                                                                                                                                                                                                                                                                                                             |
| `party.members.items.torch.uses: -1`                                                                  | a field of each one's first torch (nothing for whoever has none); a field that runs out uses one up at its min                                                                                                                                                                                                                                                                                                                        |
| `party.items.mail: 1, party.items.mail.newest.wear: -1`                                               | a field of the newest one, the one just given (written after it): a piece found worn down, not the one already worn; taken apart from a pile it joined                                                                                                                                                                                                                                                                                |
| `acting.items[params.piece].wear: -1`, `acting.items.mail-2: -1`                                      | one item by its key (named by a parameter, or written): a field of that one alone (a die's step down, for a field with `steps`), or that one taken away                                                                                                                                                                                                                                                                               |
| `acting.items[params.weapon].place: pack`, `acting.items.torch.place: hands`                          | moves one thing to another place of its carrier's (a weapon knocked out of a hand), by its key or its id: the system's word, so it needn't fit there, but there must be room; one of a pile                                                                                                                                                                                                                                           |
| `acting.items[params.blade].tags: '+hallowed'`, `party.items.mail.newest.tags: '+cursed -rusty'`      | one thing's own tags (by its key, or the newest given): `+tag` (or a bare word) adds, `-tag` takes away, `'=a b'` sets them all; words apart, variables read (`'+blessed-{{params.skill}}'`); read wherever tags are, kept apart from like ones, told in the journal ([Items](../packs/08-items.md#how-items-work))                                                                                                                   |
| `acting.items.objective.newest.about: '{{params.foe}}'`, `acting.items[params.goal].about: ''`        | whom one thing is about (an objective against a foe, a bond with someone): a character's id, read as `item.about` and `items.<id>.about`; a fight's stage draws a card that's one of its tracks on that one's card ([Kinds](07-kinds.md#systems)); `''` about nobody                                                                                                                                                                  |
| `'characters[params.trader].items[params.ware].to': acting`, `acting.items.rope.to: '{{params.who}}'` | hands one thing (one of a pile) to another character: one of those here, a member, `acting`; its fields and what's inside it kept, put where it fits on them. Nobody of that id here: nothing moves ([Buying and selling](10-actions-and-steps.md#buying-and-selling))                                                                                                                                                                |
| `faction.territory: 1`, `faction.values.strength: -1`                                                 | in a faction's turn table: its land, its values                                                                                                                                                                                                                                                                                                                                                                                       |
| `world.clocks.the-siege: 1`                                                                           | ticks a progress clock (a faction's turn, a world reaction, or a trip's result on a map); `'=0'` sets it                                                                                                                                                                                                                                                                                                                              |
| `present.wolf: 3`, `present.wolf: '{{wolves}}'`                                                       | makes copies of a [template](07-kinds.md#bestiaries) where the party is (those present), each rolling its own; `-1` takes the last away, `'=0'` all of them                                                                                                                                                                                                                                                                           |
| `present.wolf.values.health: -2`, `present.all.conditions.routed: true`                               | every copy of one template here, or every copy met here (not the party's allies); one copy by its id: `characters.wolf-2.values.health: -2`                                                                                                                                                                                                                                                                                           |
| `party.allies.values.health: '=8'`                                                                    | every one of the party's allies here (copies of a template with `side: party`)                                                                                                                                                                                                                                                                                                                                                        |
| `'characters[params.foe].side': party`, `acting.side: foes`                                           | one of those present changes sides: won over, it's one of the party's allies, beside it in a fight and going along with it; `foes`, and it turns on the party ([The party's allies](07-kinds.md#systems))                                                                                                                                                                                                                             |
| `place.pois.ruins: 1`                                                                                 | makes a [place](07-kinds.md#places) on the party's cell from its template: on a map, a point of interest with its tags on the cell; without one, a line in the journal                                                                                                                                                                                                                                                                |
| `place.ways.way-in: 1`                                                                                | makes a way of that kind of connection from the party's place into a new map: on a map, a blank [sub-map](../map/13-sub-maps.md) drawn like it, hanging from the party's cell, named after it (_Below …_); without one, a line in the journal                                                                                                                                                                                         |
| `place.ahead: 2`                                                                                      | sees what lies ahead without going: the two nearest places nobody has decided yet (through the exits still to cross on a map laid piece by piece, else the empty cells around) are decided now, and the checks that the bindings' [`discover.foresee`](07-kinds.md#bindings) lists are rolled already for each, told in the journal and kept for when the party enters. On a map that isn't being discovered, or without one, nothing |
| `encounter.next: acting`, `encounter.next: '{{params.foe}}'`                                          | in a [fight in turns](07-kinds.md#systems), gives whoever it names another turn right after the one going on; nothing out of one, or for somebody not in it                                                                                                                                                                                                                                                                           |
| `encounter: start`, `encounter: chase`, `encounter: end`, `encounter.first: foes`                     | starts a [fight in turns](07-kinds.md#systems) (or [another kind of scene](07-kinds.md#systems), by its id), ends the one going on, or says which side goes first (from `encounter.start`'s actions); only in a system with `encounter:`                                                                                                                                                                                              |
| `characters[target].values.health: -2`, with `set: { target: party.members.random }`                  | whoever the result aims at: a member's id, or a short form, `party.members.random`, `party.members.all` (each, in turn), `party.members.lowest.values.<id>`, `party.members.highest.values.<id>`, the same of `party.fighters` (its allies too), `party.allies` (its allies alone) and `present.fighters` (the foes), and `.spread` (one each) ([a foe's turn](07-kinds.md#systems))                                                  |

Those a result makes or takes away (`present.wolf: 3`) come first, whatever their place among its effects: what the same result does to those present (`present.all.conditions.hostile: false`, written in a table it rolls) reaches the ones it just made. A change stops at the value's `min` / `max`; what hit one that day is seen afterwards as `trip.below` / `trip.above` (lists of full names: `trip.below: party.values.food`). Without bounds a value may go anywhere, negative too. Characters' values stop at their sheet's bounds; effects on characters do nothing while the party has none, and `acting.…` nothing while nobody acts (the journal says so). See [Characters](04-what-tables-see.md#characters).

## Moments

When a check is rolled (`at:`) or an action is taken by the system itself (`on:`). One moment, or several as a list (`[trip.place-enter, actions.rest]`); conditions and tables see which one as `trip.moment`.

| Moment                                                                                      | When                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a clock (`'06:00'`)                                                                         | as it strikes, marching, waiting or asleep in camp                                                                                                                                                  |
| a part of the day (`time.part.morning`)                                                     | as the calendar's part begins, the same way                                                                                                                                                         |
| `trip.place-enter`                                                                          | entering each cell                                                                                                                                                                                  |
| `time.day-end`                                                                              | as each day ends, camping or not (actions first, then checks)                                                                                                                                       |
| an action (`actions.camp`)                                                                  | when the party takes that action, before its steps (a check that waits holds them)                                                                                                                  |
| an action's end (`actions.forage.done`)                                                     | once its steps are done                                                                                                                                                                             |
| a check (`checks.WEATHER_CHECK_REQUIRED`)                                                   | right after it's resolved (after **Continue**, if it paused), before the next checks of its moment                                                                                                  |
| a clock of the world filling (`world.clocks.<id>.full`)                                     | as one of the campaign's progress clocks fills, whatever fills it                                                                                                                                   |
| a world turn (`world.turn`)                                                                 | after a world turn of the campaign, whatever brought it (time, a hand, a step's `do: world.turn`)                                                                                                   |
| a fight's moments (`encounter.start`, `encounter.round`, `encounter.turn`, `encounter.end`) | in a [fight in turns](07-kinds.md#systems): as it begins, as each round and each turn begins (whoever's turn it is acting), as it ends; another kind of scene's are its own (`encounter.chase.end`) |
| one of those present leaving (`present.leave`)                                              | as a [copy of a template](07-kinds.md#bestiaries) leaves those present (fallen, run off, taken away, left behind), with it acting, as it was when it left                                           |
| a condition turning true (`{ when: { party.values.morale: { lte: 0 } } }`)                  | once, as it turns true, whatever changed it; again only after it stopped holding                                                                                                                    |

A check without `at` is rolled only by a step (`roll:`); an action without `on` is a button. Every moment, who hears it and in which order they come when several happen at once: [What reacts to what](11-what-reacts-to-what.md).

**The world's reactions** ([The world's rules](07-kinds.md#the-world-s-rules)) come at moments of their own: `world.turn` (after every world turn), `world.clocks.<id>.full` (a clock filling) and conditions turning true (`{ when: { world.events: market-day } }`), looked at after anything that changes the world and at each day's start on the way.

**A moment written as a condition** (a reaction): `on: { when: …, unless: … }` (or `at:`), alone or in a list beside named moments. It's looked at after every change of a trip (a step, an effect, a result, a change by hand), reading what tables see, and comes there and then. What already holds when a trip starts comes on its first step; a trip saved before reactions existed takes what holds then as already seen. With `for: party.members` it's looked at for each member, read and played with that member as `acting`. With `lost: <value>` (or `gained:`), a value by its full name (`on: { lost: acting.values.sanity, for: party.members }`), it comes instead **each time that value goes down** (or up), however it changed, at every change, while its `when` / `unless` hold; what a value is when first seen (a trip starting, a member joining) is only noted. Reactions that keep setting each other off stop after 10 in a row. More: [Moments written as conditions](../oracle/07-connecting.md#5-your-own-travel-system).

## Steps of an action

An action's `do:` is a list of steps, in order; each does one thing and may have its own `when` / `unless`.

| Step                                                                                           | Does                                                                                                                                              |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `time: 120`                                                                                    | 120 minutes pass                                                                                                                                  |
| `time: '14:00'`                                                                                | until it next strikes                                                                                                                             |
| `time: time.meal.luncheon`                                                                     | until a part of the calendar's day next starts                                                                                                    |
| `travel.move: destination`                                                                     | moves along the route while its conditions hold                                                                                                   |
| `travel.move: '{{params.until}}'`                                                              | as far as its parameter says (`place`, `3`…)                                                                                                      |
| `travel.speed: 0.5`                                                                            | the rest of today's moving at half speed                                                                                                          |
| `effects: { party.stats.fatigue: -1 }`                                                         | changes the party                                                                                                                                 |
| `set: { lost: true }`                                                                          | gives a value of the day                                                                                                                          |
| `do: actions.forage`                                                                           | takes another action, if its conditions hold                                                                                                      |
| `{ do: actions.march, with: { until: place } }`                                                | another action, with its parameters                                                                                                               |
| `{ do: actions.watch, by: roles.lookout }`                                                     | another action, taken by another (a role's holder, `params.<id>`)                                                                                 |
| `roll: checks.ENCOUNTER_CHECK_REQUIRED`                                                        | rolls a check now (or `roll: table.ruins`: a table of the Oracle)                                                                                 |
| `{ roll: table.wear, each: params.piece }`                                                     | rolls it once for every one a parameter listed by the trip lists                                                                                  |
| `travel.advance: 1`                                                                            | moves one cell along the route, no time passing                                                                                                   |
| `travel.mode: modes.boat`                                                                      | travels another way, if it can be chosen now                                                                                                      |
| `say: The porters sing`                                                                        | a line of the system's own in the journal                                                                                                         |
| `pause: true`                                                                                  | the trip waits for **Continue** (or a text)                                                                                                       |
| `ask: params.how`                                                                              | the player chooses the parameter `how` now                                                                                                        |
| `{ ask: params.foe }`, with `foe: { from: present.ids, most: 2 }`                              | the player chooses several, up to two: `params.foe` is the list                                                                                   |
| `ware: { from: items.gear, optional: true, detail: '{{items.gear[candidate].price}} silver' }` | always asked, with a text beside each choice and **Nothing** to end the action ([Buying and selling](10-actions-and-steps.md#buying-and-selling)) |
| `foe: { from: present.fighters.ids, meet: true }`                                              | whom, among those here, or someone new the player brings as it's asked                                                                            |
| `{ effects: { … }, each: params.foe }`                                                         | changes done once for each of them                                                                                                                |
| `{ do: actions.clock-moves, each: params.clock, with: { clock: '{{params.clock}}' } }`         | that action once for each, asking what it asks each time ([An action for each one](10-actions-and-steps.md#an-action-for-each-one))               |
| `{ wait: { today.ferry: true }, limit: '18:00' }`                                              | time passes until it holds, at most the limit                                                                                                     |
| `{ id: song, say: … }`                                                                         | names a step for its translations                                                                                                                 |
| `{ unless: { trip.below: party.values.food }, effects: { … } }`                                | only when its condition holds                                                                                                                     |

Marching is an action with a `travel.move` step, checked as the party moves: its `when` / `unless` (none: whenever nothing else stops it; by day for 8 hours: `when: { time.hour: { gte: 6, lt: 20 }, trip.marched: { lt: '{{system.hoursPerDay}}' } }`). An action's `params` are what is chosen when taking it: `params: { until: { choices: [destination, place, 3] } }`, read as `{{params.until}}`. How the trip goes on by itself, `travel: { onward: { do: actions.march, with: { until: destination } } }`. The halt, `travel: { halt: { at: '20:00', do: actions.camp } }`, is what a party that can't march does while the time moves on by itself. Every step, with examples: [Actions and steps](10-actions-and-steps.md). Besides `do`, an action has `name`, `description`, `params`, `when` / `unless`, `on`, `oncePerDay: true`, `hideWhenUnavailable: true` (its button hides while it can't be taken) and `nothing` (what the journal says when none of its checks apply). Full: [Your own travel system](../oracle/07-connecting.md#5-your-own-travel-system).

## What blocks: `blocks`

A value of the day lists what can't be done while it holds: `travel.move` (no more moving on), an action (`actions.camp`, `actions.forage`) or a way of travelling (`modes.horse`). Each by its full name: what it is, then its id. `values: { snowbound: { blocks: [modes.horse] } }`. A character's condition on a [sheet](07-kinds.md#sheets) blocks the same way while any character of the party has it: `conditions: { sprained: { blocks: [travel.move] } }`; the trip says who.

## The party's characters: `from` and `share`

In bindings, when the system has a sheet: a stat made of the characters' values, `from: { max: survival }` (also `min`, `sum`, or `count: true`, with `when` / `unless` on each character and `none` for when none counts), only while the party has characters. On the sheet, how what the party spends or gains of an item is shared out among them, `items: { share: even }` (or `order`), and what a new character carries, `items: { start: { ration: 2 } }`. Journey roles: `roles: { guide: { name: Guide } }`, read as `roles.guide.…`. See [Bindings](07-kinds.md#bindings).

## Speeds

Travel rules multiply speeds: a terrain's or road's `multiplier` (`0.5` half, `1` normal, `1.5` faster), a weather's `speed` (`0` no travel), a way of travelling's `kmPerDay` (or its `minutes` a step), a connection's `extra` minutes (added to the step), and `defaultTerrain` for terrains not listed. Clock times are written `'06:00'` (quoted), durations in minutes.

## Limits and stops

| Write                                         | On                     | Does                                                            |
| --------------------------------------------- | ---------------------- | --------------------------------------------------------------- |
| `once: true`                                  | entries                | comes up once a session                                         |
| `maxOccurrences: 3`                           | entries                | at most 3 times a session                                       |
| `again: 2`                                    | entries                | its table rolled twice more ("roll twice"), repeats rolled anew |
| `again: { times: 2, repeats: true }`          | entries                | the same, a row may come up twice                               |
| `onExhausted: reroll / next / none`           | tables, oracles        | what an exhausted entry does                                    |
| `pause: true`                                 | entries, cards, checks | the trip stops for **Continue**                                 |
| `notable: true / false`                       | entries, cards         | an important moment up front, or never                          |
| `oncePerDay: true`                            | actions                | once a day                                                      |
| `for: party.members`                          | actions with `on:`     | once for each member, each acting                               |
| `reshuffle: when-empty / manual / after-draw` | decks                  | when cards go back                                              |

## Descriptions

Descriptions take basic Markdown: a blank line between paragraphs, `**bold**`, `_italics_`, `` `code` ``, lists (`- item`), quotes (`> …`) and web links (`[text](https://…)`); and the [styled texts](#styled-texts) below (`[text]{red}`); nothing else, HTML included, is shown as text. In YAML, a long one goes as a block: `description: |-` and the text indented below.

**Tags** sort what is rolled: `tags: [people, names]` on a table, oracle, generator or deck, any words the pack chooses, which the Oracle's and Map's **Filter** show or hide (`rules`, in our packs, for what a system rolls itself).

## Styled texts

What a pack writes to be shown in play (an entry's or a card's **result**, a generator's template, a step's `say`, a description) can be styled, so a result reads at a glance:

- `**bold**` and `_italics_`, as in descriptions;
- `[text]{colour}`: the text in brackets in a colour, `red`, `orange`, `yellow`, `green`, `blue`, `purple` or `grey` (the theme's, readable on the apps' panels);
- `[text]{underline}`: underlined;
- several at once, separated by spaces, and with Markdown inside: `[**Ambush!**]{red underline}`.

```yaml
kind: table
id: reaction
roll: 2d6
entries:
  - { id: hostile, range: 2-5, result: '[**hostile**]{red}' }
  - { id: wary, range: 6-8, result: '[wary]{orange}' }
  - { id: friendly, range: 9-12, result: '[friendly]{green}' }
```

Variables are filled first, so a span may hold one (`[{{1d6}} wolves]{red}`), and a result that takes another's (`They are {{result}}`) keeps its colours. In YAML, a text that starts with `[` goes in quotes. Colours are names, never codes, so they read well whatever the theme; a name that isn't one of these (`[text]{crimson}`) shows the text without a style, and the pack's problems warn about it when it's loaded.

Where it shows: the Oracle's results and history, a trip's journal and its important moments, the cards drawn, the rows of a roll's table, Campaign's **Log**. Where it's dropped: a card's name read aloud, a result added to a cell as a point of interest, the command line, and exports: the log's **Markdown** keeps bold and italics and drops the colours (a notes app has none), **Lonelog** is plain text.

## Translations

Never inline: a pack's texts are written once in its base language, and translations go in `locales/<lang>/<file>` overlays, keyed by id. See [Translations](../packs/23-translations.md).

Every kind of definition, with a whole example: [Kinds of definition](07-kinds.md).
