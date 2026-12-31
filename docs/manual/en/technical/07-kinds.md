# Kinds of definition

A pack is a folder of YAML (or JSON) files. Each file holds one or more **definitions**, separated by a line with `---`, and every definition says what it is with `kind:`. This page lists every kind, what it's for, who reads it and what it looks like. Each one is validated when the pack loads: a mistake shows in the Oracle app's **Problems**, with its file and line.

The kinds are a **fixed set**: each one is read by an engine that knows it, and a pack can't add kinds of its own (one the apps don't know is kept but nothing reads it). What a pack chooses freely is the content: its own tables, calendar, weather, roll modes, travel rules and stats, with the names and rules of its game.

| Kind           | What it is                                                                  | Read by                                                                       | How many per pack |
| -------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------- |
| `table`        | A list of results picked by dice or weight                                  | The Oracle; anything that rolls, when it names it (below)                     | Any               |
| `oracle`       | A table whose answers depend on a question (an input)                       | The Oracle; anything that rolls, when it names it (below)                     | Any               |
| `generator`    | Several rolls joined in one text                                            | The Oracle; anything that rolls, when it names it (below)                     | Any               |
| `deck`         | Cards drawn without putting them back                                       | The Oracle; anything that rolls, when it names it (it draws a card)           | Any               |
| `roll-modes`   | Ways of rolling a table several times and keeping one total                 | The Oracle (every roll)                                                       | One               |
| `dice`         | A die with faces of its own: what each counts, its marks, what's drawn      | The Oracle (rolls that name it: `2d(dice.feat)`)                              | Any               |
| `travel-rules` | How a trip works: speeds, terrains, actions, checks                         | Map Play, the Travel app                                                      | One per system    |
| `bindings`     | Which table answers each check of a trip, the party's stats                 | Map Play, the Travel app                                                      | One per system    |
| `calendar`     | Months, seasons, weekdays, moons and holidays                               | Trips, the world clock (Map's World panel, the Campaign app)                  | One per system    |
| `weather`      | Weather with memory: today's follows from yesterday's, per season           | Trips (a binding with `weather:`)                                             | Any               |
| `land`         | Terrain with memory: an empty cell's follows from the land around it        | Discovery (a binding with `land:`), Map's **Generate**                        | Any               |
| `sheet`        | What each of the party's characters has: values, conditions                 | Trips (the party's characters), the Packs app                                 | One per system    |
| `factions`     | The powers of its world: their land and their world turns                   | The world clock (Map's World panel, the Campaign app), the Packs app          | One per system    |
| `clocks`       | The progress clocks its world starts with, and what each does when full     | The world clock (Map's World panel, the Campaign app), the Packs app          | One per system    |
| `items`        | What its characters may carry: items with tags, numbers, places             | Characters' cards (trips, tokens, the Characters app), effects, the Packs app | Any               |
| `bestiary`     | Templates of characters (creatures, NPC types) that results make copies of  | Trips (those present: effects `present.<template>`)                           | Any               |
| `places`       | Templates of points of interest that results make on the party's cell       | Trips (effects `place.pois.<place>`), written on the map by Map               | Any               |
| `pieces`       | Shapes of cells a map grows with as the party goes                          | Map Play (**Through exits, piece by piece**)                                  |
| `style`        | How a map is drawn: paper, ground, art, shores, paths, floors, walls, names | Map (**Map settings → Style**)                                                | Any               |
| `system`       | A game system: which of the above it uses, and which packs                  | Every app that plays with a system: Map, Travel, Campaign, Characters, Packs  | Any               |

**Who reads what.** Tables, oracles, generators and decks are all things you can roll, and anything that rolls can roll any of them: the Oracle by hand, a trip's check or discovery when a binding names it (`resolve: deck.omens` draws a card), an action's `roll:` step (`roll: table.ruins`), an entry or card that rolls another (`table:`), a generator's field, a progress clock as it fills (`resolve:`) and a faction's world turn (`turn:`). **How many:** one of a kind that describes the whole system (its roll modes, travel rules, bindings, calendar, sheet: a system has one way of doing each), any number of the rest. A pack with several [systems](#systems) has one set for each, told apart by their ids. Weather models are many because a system may have several climates (the coast and the mountains, each bound to its own check).

Translations of names and texts go in `locales/<language>/` files with the same name, for every kind; the ones that aren't tables are keyed by kind and id (`calendar/marcher-reckoning:`): see [Translations](../packs/23-translations.md#rules-calendars-weather-and-roll-modes). The examples below are in the base language only.

## Tables

```yaml
kind: table
id: weather
name: Weather
roll: 1d6 # empty: pick by weight
modes: [roll-modes.advantage, roll-modes.disadvantage] # roll modes offered by hand
entries:
  - { id: clear, range: 1-3, result: Clear skies, set: { weather: clear } }
  - { id: storm, range: 4-6, result: Storm, table: table.storm-damage }
```

Entries have a `range` of totals (or a `weight`), a `result` text (which may be [styled](09-syntax.md#styled-texts): `'[**hostile**]{red}'`), and optionally `when` / `unless` (conditions), `set` (values the result gives), `table` / `generator` (roll another one), `once` / `maxOccurrences` (limits per session), `again` (rolls its own table that many more times, "roll twice": `again: 2`, the texts they give as `{{result}}`; a row that rolls again, or that came up already, is rolled anew, unless `again: { times: 2, repeats: true }`; not with `table` / `generator`), `effects` (changes to the party's values), `pause` (stop the trip when it comes up) and `notable` (`true`: an important moment of the trip, shown up front; `false`: never one, nor what it sets off: its pause, the fight it starts). The table may also have `against` (the number its roll is compared with, so its entries go by how it went: [Rolled against a number](../oracle/08-dice-and-templates.md#rolled-against-a-number)), `choose` (chosen by the player instead of rolled, and then no `roll`: `true`, or `{ by: '{{encounter.target}}', score: guard }`, who chooses and the value each entry sets that's shown beside it and taken highest by the computer: [Chosen, not rolled](../oracle/08-dice-and-templates.md#chosen-not-rolled)), `by` (whose roll it is, read as it's rolled, as a generator's rolled field says it: `by: '{{who}}'`; absent, whoever acts), `clamp`, `onExhausted`, `modes`, `modeWhen` and `modeUnless`, and, as every table, oracle, generator and deck, `tags`: words that sort it (`tags: [people, names]`), which the Oracle's and Map's **Filter** read; they mean nothing else, and `rules` is only our packs' habit for what their systems roll. Everything about them: [Editing](../oracle/04-editing.md) and [YAML](../packs/24-yaml-reference.md).

**What other tables see:** a table rolled from another (`table:`) gives its text as `{{result}}` and its `set` values to the trip and to later checks of the day (see [What tables see](04-what-tables-see.md)).

## Oracles

A table with one **input** (a question: the odds, the stakes…) and one list of entries per option of the input. The input can be chosen when rolling or come from a trip's bindings (`context: { odds: even }`). Each variant may have its own `roll`.

```yaml
kind: oracle
id: yes-no
inputs:
  odds: { options: [unlikely, even, likely], default: even }
roll: 1d6
variants:
  unlikely:
    { entries: [{ id: yes, range: 1, result: 'Yes' }, { id: no, range: 2-6, result: 'No' }] }
  even: { entries: [{ id: yes, range: 1-3, result: 'Yes' }, { id: no, range: 4-6, result: 'No' }] }
  likely: { entries: [{ id: yes, range: 1-5, result: 'Yes' }, { id: no, range: 6, result: 'No' }] }
```

## Generators

Fields rolled in order (each sees the ones before it), joined by a `template`. A field is a `table`, a `generator`, a `deck`, dice (`roll`) or a fixed `value`, and may have `when` / `unless` (rolled only then; otherwise empty) and its own `context`.

```yaml
kind: generator
id: npc
fields:
  name: { table: table.npc-names }
  might: { roll: 4d6kh3 }
template: '{{name}} (might {{might}})'
```

A `table`, `generator` or `deck` field may be rolled **once for each of a list**: `each:` names the list, read as it's rolled (`'{{party.fighters.ids}}'`, the party and its allies here; `'{{present.fighters.ids}}'`, the foes), and `as:` the name each one is read by (`each`, if it doesn't say), or the path of one that's already read: `as: encounter.target` lets a blow written for the one a foe's turn goes for hit each of you in turn. Their texts come one after another, and what each changes is done.

A `deck` field draws a card, which stays out as any drawn card does. With `shuffle: true`, every card goes back and the deck is shuffled before that draw: on the first field of a hand or a spread, it starts from the whole deck and never repeats a card. When its cards have [faces](#decks), a spread is laid on the table: `at: [column, row]` (from the top left, from 0) puts a field's card in its place, and `across: true` lays it across the card at the same place, turned a quarter (the cross of some tarot spreads); cards without `at` lie in a row after the others. Where they lie changes nothing of what they say.

```yaml
kind: generator
id: reading
fields:
  past: { deck: deck.omens, shuffle: true, at: [0, 0] }
  now: { deck: deck.omens, at: [1, 0] }
  crossing: { deck: deck.omens, at: [1, 0], across: true } # lies across `now`
  future: { deck: deck.omens, at: [2, 0] }
template: '{{past}}, {{now}} crossed by {{crossing}}, then {{future}}'
---
kind: deck
id: omens
face: { ink: black }
cards:
  - { id: crows, result: Crows, face: { symbol: '♣' } }
  - { id: storm, result: A storm, face: { symbol: '☈' } }
  - { id: sun, result: The sun, face: { symbol: '☀' } }
  - { id: moon, result: The moon, face: { symbol: '☾' } }
```

A `roll` field can take [roll modes](#roll-modes) of its own, `modeWhen` and `modeUnless` as a table does, used for **that roll alone** when their conditions hold (never offered by hand): two rolls compared, advantage on one of them.

```yaml
kind: generator
id: duel
fields:
  # Read either way round when whoever attacks has an edge; the defence rolls as it is.
  attack: { roll: d%, modeWhen: { core/roll-modes.either-way: { acting.values.edge: { gte: 1 } } } }
  defence: { roll: d% }
template: '{{attack}} against {{defence}}'
```

A `roll` field can also say **what it's for** and **whose roll it is**. `label` is a short name shown to whoever rolls it as it's asked (_Kael: roll 1d4 for Damage_) and in front of its dice once rolled, so a moment with several dice reads each as what it is (without one, a die of a moment rolled by several tables says its table's name); it's translated in the overlay's `labels:`, by field. `by` names whose roll it is, read as it's rolled (an id, usually from an earlier field: `'{{foe}}'`; a list, its first one): when that's a foe present and the player rolls only their own (**Who rolls the dice**: _I roll my own rolls_), the computer rolls it and never asks for it, nor marks it as the player's: the creature's defence in the player's attack. Rolling for the foes too, it's asked as the rest. It's also who `roller` is for the [roll modes](#roll-modes) every roll takes (a table says it the same way, its own `by`). A roll that is only a value (`roll: '{{harm-dice}}'`) rolls the dice that value holds when it's dice (a row's `harm-dice: 2d6kh1`), or that number: a row says what it deals, and the generator rolls it only once it lands (`when:`).

A `roll` field may also be **preset**: `preset` is read as it's rolled, and when it reads a number the roll isn't rolled, it comes out as that number (a single die shows that face), marked _preset_ beside its dice and in the journal; it's never asked of the player and never offered to roll again. When it reads anything else (nothing, an empty text, a word) the roll is rolled as ever. It's how an ability that sets a die before rolling is written (_preset your action die to 5_): the action passes the number on, and the generator rolls when it passes none.

```yaml
kind: generator
id: steady-check
fields:
  # Preset when the action passes a number (`with: { die: 5 }`), else rolled.
  die: { roll: 1d6, label: Your die, preset: '{{params.die}}' }
  total: { value: '{{die + params.skill}}' }
template: '{{total}}'
```

```yaml
kind: generator
id: swing
fields:
  foe: { value: '{{params.foe}}' }
  atk: { roll: 1d100, label: Your attack }
  # The foe's own roll: never asked of whoever rolls only their own.
  def: { roll: 1d100, label: Its defence, by: '{{foe}}' }
  # Rolled only once the blow lands: a die that comes to nothing isn't rolled.
  dmg: { roll: 1d6, label: Damage, when: { atk: { gt: '{{def}}' } } }
template: '{{atk}} against {{def}}'
```

**What other tables see:** each field by its name, inside the generator (`{{name}}`), and from a generator that rolls this one, as `{{npc.name}}`. What its tables set, change and pause reaches a trip (or whatever rolled it) as a table's does: their `set` values (its own fields win a name they share), their `effects` added up, and a `pause` in any of them stops the trip.

## Decks

Cards drawn without replacement until the deck is reshuffled (`reshuffle: when-empty`, `manual` or `after-draw`). A card can come in copies (`count`), roll a table, set values, have `effects`, `pause` and `notable`, like an entry.

```yaml
kind: deck
id: omens
reshuffle: when-empty # when-empty, manual or after-draw
cards:
  - { id: crows, result: Crows follow you all day, count: 3 } # three copies
  - { id: stranger, result: 'A stranger on the road: {{result}}', table: generator.npc }
  - { id: cache, result: 'A hunter’s cache', effects: { party.items.ration: 2 } }
  - { id: wyrm-sign, result: Scorched trees, set: { omen: wyrm }, pause: true }
```

Each card needs an `id` (translations and the drawn-cards record use it). **What tables see:** a card's `set` values, like an entry's; a table rolled by a card gives its text as `{{result}}`.

**Faces.** A card drawn is shown as a card (in the Oracle, in hands and spreads, in a trip's journal) when it has a `face`: a pack's picture (`image`, by its full name `<pack>/<path>`, a PNG, JPEG or WebP of a loaded pack), or a face drawn from its parts: `corner` (the index written in two corners, up to four characters), `symbol` (a sign drawn large in the middle), `icon` (a bundled icon in the middle, `game:anchor`), `pips` (a domino's two halves, 0 to 9 each) and `ink` (`red`, `black` or a colour, `#2a5d8f`). `turned` is a [condition](08-conditions.md): the card is drawn upside down when it holds on what the card set (with the table it rolled) and on what the draw sees (a clock, a trip's values); a reversed card (below) is upside down without it. A `face` on the deck is every card's; a card's own adds to it. A card without either is dealt in the Oracle with its words written on it, and told by its text alone elsewhere.

```yaml
kind: deck
id: fates
face: { ink: '#2a5d8f', turned: { world.clocks.doom: { gte: 4 } } } # every card's
cards:
  - { id: king, result: The king, face: { corner: K, symbol: '♚' } }
  - { id: tower, result: The tower, face: { icon: 'game:stone-tower' } }
  - { id: tile, result: 'Six and three', face: { pips: [6, 3], ink: black } }
```

**Either way up.** With `reversible`, a deck's cards come out upright or **reversed**, decided as each is drawn, as a tarot card: `reversible: true` is half each, `reversible: { chance: 0.25 }` one in four reversed (from `0`, never, to `1`, always). A reversed card is drawn upside down and reads its `reversed` text (its `result` when it has none); what it leads to sees `reversed: true` (`false` when it came out upright), so a table it rolls may choose by it (`when: { reversed: true }`), and the draw's result has it beside `card`. Only a reversible deck's cards may have a `reversed` text; translations give it in the overlay's `reversed:`, by card id.

```yaml
kind: deck
id: fortunes
reversible: true # half upright, half reversed
cards:
  - { id: sun, result: 'The Sun: joy', reversed: 'The Sun, reversed: joy delayed' }
  - { id: lamp, result: 'The Lamp, {{result}}', table: table.lamp }
---
kind: table
id: lamp
entries: # no dice: chosen among the rows that hold (here, one)
  - { result: a light that leads astray, when: { reversed: true } }
  - { result: a safe way home, unless: { reversed: true } }
```

**Its back.** `back:` gives a deck's cards a back of its own on the card table, where they lie face down before they're turned (an image of a pack, `back: my-pack/cards/back.webp`); without one, the table's own back.

A pack's own pictures go in its folder (`cards/fool.webp`) and are named with its id (`my-pack/cards/fool.webp`); see [Packs](../packs/22-packs.md).

## Oracle inputs

An oracle's input can have a `label` and `labels` for its options, shown instead of the ids and translated in `locales/`:

```yaml
inputs:
  odds:
    label: The odds
    options: [unlikely, even, likely]
    labels: { unlikely: Unlikely, even: Even, likely: Likely }
    default: even
```

## Roll modes

The ways a system rolls a table **several times and keeps one total**: advantage, disadvantage, or anything else (three rolls keeping the middle one…). The apps know none of them: a pack declares them, with their names, and its tables list the ones they use. One `roll-modes` definition per pack, with any number of modes. In the Packs app, a system's **Roll modes** tab edits its packs' with a form.

```yaml
kind: roll-modes
id: default
modes:
  advantage:
    name: Advantage
    description: Roll twice and keep the higher total.
    repeat: 2 # how many times the whole roll is made
    keep: highest # highest, lowest or middle (of an even count, the lower middle one)
    cancels: roll-modes.disadvantage # together, neither applies: a normal roll
  disadvantage: { name: Disadvantage, repeat: 2, keep: lowest }
```

Or `extra` instead of `repeat`: that many more **dice** are rolled and as many as before kept, so the roll's own dice decide. A made-up example:

```yaml
kind: roll-modes
id: edge
modes:
  edge: { name: Edge, extra: 1, keep: highest } # 2d6 becomes 3d6, the best two added
```

Or `swap: true`: a percentile die (`d%`, `d66`) is read either way round, its tens and units swapped when that gives the total kept (the highest or the lowest); a roll with no percentile die is rolled as it is. A made-up example, for rolling under a chance:

```yaml
kind: roll-modes
id: luck
modes:
  lucky: { name: Lucky, swap: true, keep: lowest } # a 73 can be read as 37
```

A table or oracle uses them with (a generator's `roll` field takes `modeWhen` and `modeUnless` too, for its roll alone: [Generators](#generators)):

- `modes: [roll-modes.advantage, roll-modes.disadvantage]`: offered when rolling by hand (the choice next to **Roll**).
- `modeWhen: { roll-modes.advantage: { party.stats.explorer: { gte: 1 } } }`: used by itself when the condition holds, also on a trip. A mode can be in `modeWhen` without being in `modes`.
- `modeUnless: { roll-modes.disadvantage: { place.tags: lit } }`: not used by itself when the condition holds. With `modeWhen` for the same mode, it applies when the first holds and this one doesn't (`modeWhen: { roll-modes.disadvantage: { timeOfDay: night } }` + this: at night, except where it's lit); alone, the mode is used always but then (a cursed table rolled with disadvantage `unless: { blessed: true }`).

A mode can also say, itself, when it applies **to every roll** (a table's, an oracle's, a generator's rolled field), whichever pack the roll is from: its own `when` and `unless`, read with **whoever rolls** as `roller` (the roll's `by` if it says, else whoever acts: their values, conditions, items, as `acting.*` reads them) and **what's rolled** as `rolled` (`rolled.id`, its kind and id: `table.strike`; `rolled.pack`; `rolled.tags`). A roll with nobody rolling (the Oracle by hand) never takes it. A made-up example: whoever is that worn out rolls every check worse, and checks are the tables tagged `check`:

```yaml
kind: roll-modes
id: weary
modes:
  weary:
    name: Weary
    repeat: 2
    keep: lowest
    when: { roller.values.fatigue: { gte: 16 }, rolled.tags: check }
    unless: { roller.conditions: rested } # alone, every roll but then
```

`roller` and `rolled` are read by a table's own `modeWhen` and `modeUnless` too. Core's disadvantage takes a Wounded member's strike (`when: { roller.conditions: wounded, rolled.pack: core, rolled.id: table.strike }`); the Grey Marches' _Quailing_ every roll of their nerve of one Terrified, unless their nerve is a d12.

When several apply (one chosen by hand plus some on their own), the ones that cancel each other drop out and the first of the rest is used (the one chosen by hand, then `modeWhen`'s order, then `modeUnless`', then the modes of every roll). Modes are referenced like tables, by their kind and id (`roll-modes.advantage`): the pack's own first, then its dependencies' (the Grey Marches use Core's `roll-modes.advantage`), or with the pack in front (`core/roll-modes.advantage`). Core declares advantage and disadvantage and the Grey Marches add _Carefully_ (three rolls, the middle one). The old `advantage: true` does nothing now and warns.

**What tables see:** nothing: modes aren't values; a table uses them through `modes`, `modeWhen` and `modeUnless`, and a mode with its own `when` / `unless` takes every roll it fits.

## Dice of their own

A die with **faces of its own**, for games whose dice aren't numbered from 1 up: a face that counts 0 (an eye), one that wins whatever the total (a rune), a sign beside a number. One definition per die. In the Packs app, a system's **Dice** tab edits them ([Dice](../packs/16-dice.md)). A made-up example:

```yaml
kind: dice
id: omen
name: Omen die
sides: 8 # faces numbered 1 to 8, each counting its number…
faces: # …unless it says otherwise, by its number
  1: { value: 0, marks: curse, show: '☠', name: the skull } # counts 0, marked
  8: { marks: [blessing, crown], show: '♛', name: the crown } # counts 8, two marks
```

- `value`: what the face adds to the total (absent, its number); keeping the highest or lowest goes by it.
- `marks`: a word or a list, counted by the tables that roll it as `dice.marks.<mark>` (how many of the dice kept show it).
- `show`: what's drawn on the face instead of its number (8 characters at most); `name`: the face in words, said where the player picks it.

A roll names it in brackets after the `d`, by its kind and id: `1d(dice.omen)`, `3d(dice.omen)kh2`, `1d(dice.omen) + 2d6`; another pack's with its pack in front (`d(other/dice.omen)`, a dependency); a value may name it (`d(dice.{{today.die}})`: the value is the die's id, and a roll without it fails saying so). Tables, oracles and generators roll them (their `roll`, a generator's fields, texts' `{{…}}`); a die no pack declares is a problem of the pack. A roll mode with `extra` adds one of the first term's dice. Translations: `dice/omen: { name: …, faces: { 1: { name: … } } }`.

**What tables see:** a table rolling them reads `roll` (their total), `dice.faces` (what the dice kept count) and `dice.marks.<mark>`.

## Travel rules

How a trip works: when trips start, the scale of their speeds (`hoursPerDay`), how the trip goes on by itself (`travel.onward`: an action and its parameters) and what the party does when it can't march (`travel.halt`), terrains and their speeds and whether they can be entered (`passable`: `false`, or `{ when, unless }` for a pass closed in winter or a lake crossed on the ice), water (the same), roads and rivers, ways of travelling (km per day, where they can go: `through`, and when they can be chosen: `when` / `unless`), weather that slows you down, its **values of the day** (`values`: `lost` with what it `blocks`: `travel.move`, one of its actions (`actions.forage`) or `modes.<id>`), the party's **actions** (only the ones it declares, all alike: march, camp, rest, foraging…; `when` / `unless`, `oncePerDay`, `follows` (only right after another), `params` (what is chosen when taking it, read as `{{params.<id>}}`), `on:` for those the system takes by itself at a moment or after another action (or several: a list), and their steps, `do`: `time`, `travel.move`, `travel.speed`, `travel.advance`, `effects`, `set`, `do` (with `with:`), `roll`) and the **checks**: what is rolled at a clock or a part of the calendar's day (the morning), on entering a cell, at the end of the day, with an action (camping, for example) or only by a step's `roll:`, and when (`when` / `unless`); a check may have `effects` of its own and `pause: true` (stop after it until **Continue**). A pack with travel rules is a **system** you can play in Map (Play → With rules) and the Travel app. In detail: [Connecting tables to maps and trips](../oracle/07-connecting.md) and the Packs app's [Rules](../packs/05-rules.md) and [Checks](../packs/06-checks.md) tabs.

Every key, in a small system (the comments say what each does):

```yaml
kind: travel-rules
id: default
travel:
  hoursPerDay: 8 # the hours a way's kmPerDay is marched in (the speed's scale)
  cellKm: 10 # km a cell, a hex or a square (the scale)
  diagonals: 1.5 # on squares, a step across a corner costs 1.5 steps (empty: none)
  cutCorners: false # a diagonal step never passes a corner it can't enter (the default)
  insideStep: 1 # a step inside a room takes a minute (empty: as any step; 0: none)
  start: '06:00' # when a new trip starts (a clock or a part of the day; empty: midnight)
  onward: { do: actions.march, with: { until: destination } } # how the trip goes on by itself
  halt: { at: '20:00', do: actions.camp } # from then on, a party that can't march camps by itself
modes: # ways of travelling
  foot: { name: On foot, kmPerDay: 24 }
  horse: { name: On horseback, kmPerDay: 40, unless: { trip.weather: snow } }
  boat:
    {
      kmPerDay: 50,
      through: { place.water: true },
      when: { any: [{ place.water: true }, { place.tags: ferry }] },
    }
terrains:
  plains: { multiplier: 1 }
  forest: { multiplier: 0.5 }
  peaks: { multiplier: 0.25, passable: { when: { time.season: summer } } }
  lake: { multiplier: 0.5, passable: { when: { time.month: [1, 12] } } } # frozen in deep winter
  crypt-floor: { name: Crypt floor, multiplier: 1 } # a terrain of its own, named for players
defaultTerrain: { multiplier: 1 } # speed × for terrains not listed
water: { passable: false } # water cells without a rule of their own
connections: # along a road or river; through a door drawn on the map
  road: { multiplier: 1.5 }
  river: { multiplier: 1, crossing: { name: Wading, extra: 60 } } # across it: an hour more
  door: { name: Door, extra: 10, passable: { unless: { connection.state: locked } } }
weather: # how each weather slows the march; where its when / unless hold on the place the party is in
  storm: { speed: 0, unless: { place.tags: underground } }
  heavy-rain: { speed: 0.5 }
values: # values of the day tables and actions set
  lost: { name: Lost, blocks: [travel.move] }
  snowbound: { blocks: [modes.horse] }
  torchlit: { name: By torchlight }
groups: # the party's buttons under their names, in this order
  time: { name: Time }
actions:
  camp:
    group: groups.time
    when: { party.values.food: { gte: 1 } } # otherwise the halt passes without it
    do:
      - { time: '06:00' }
      - { unless: { trip.below: party.values.food }, effects: { party.stats.fatigue: -1 } }
  rest:
    group: groups.time
    when: { time.hour: { gte: 6, lt: 20 } }
    do: [{ time: 120 }, { effects: { party.stats.fatigue: -1 } }]
  march: # moves while it holds (by day for 8 h, or by torchlight), as far as chosen
    params:
      until: { name: How far, choices: [destination, place, { id: 3, name: Three cells }] }
    when:
      {
        any:
          [
            { time.hour: { gte: 6, lt: 20 }, trip.marched: { lt: '{{system.hoursPerDay}}' } },
            { today.torchlit: true },
          ],
      }
    do: [{ travel.move: '{{params.until}}' }]
  night-march: # from 20:00, lights the torches and marches; its button hides by day
    when: { time.hour: { gte: 20 } }
    hideWhenUnavailable: true
    do:
      - { set: { torchlit: true } }
      - { effects: { party.stats.fatigue: 1 } }
      - { do: actions.march, with: { until: destination } }
  forage:
    oncePerDay: true
    unless: { trip.weather: storm }
    needs: { place.terrain: [forest, plains] } # off, saying why, where nothing grows
    nothing: 'nothing to forage on {terrain}' # the journal when no check applies
    do: [{ time: 180 }, { travel.speed: 0.5 }]
  # not a button; the food is a value of the party's sheet (`partySheet` in its system)
  eat: { on: time.day-end, do: [{ effects: { party.values.food: -1 } }] }
  # once for each character, each acting
  mend:
    { on: actions.rest.done, for: party.members, do: [{ effects: { acting.values.health: 1 } }] }
checks:
  - { event: WEATHER_CHECK_REQUIRED, at: '06:00' }
  - {
      event: NAVIGATION_CHECK_REQUIRED,
      name: Getting lost,
      at: '06:00',
      unless: { trip.connections: road },
    }
  - {
      event: ENCOUNTER_CHECK_REQUIRED,
      at: [trip.place-enter, actions.rest],
      when: { place.danger: { gte: 2 } },
    }
  - { event: FORAGE_CHECK_REQUIRED, at: actions.forage }
  - {
      event: HUNGRY_DAY,
      at: time.day-end,
      when: { trip.below: party.values.food },
      effects: { party.stats.fatigue: 1 },
    }
  - {
      event: SHRINE_CHECK_REQUIRED,
      at: trip.place-enter,
      when: { place.tags: shrine },
      pause: true,
    }
```

A step does one thing: `time` (minutes, a clock, `'14:00'`, or a part of the calendar's day, `time.meal.luncheon`: until it next comes), `travel.move` (along the route while time passes and the action's `when` / `unless` hold: `destination`, `hex`, a number of cells or a variable), `travel.speed` (the rest of today's moving), `travel.advance` (that many cells along the route at once, a number or a variable), `travel.mode` (another way of travelling, if it can be chosen), `effects`, `set`, `do` (another action, with `with:` its parameters and `by:` who takes it instead of whoever acts, a role's holder `roles.lookout` or a parameter's choice `params.healer`, or a world turn of the campaign, `do: world.turn`, played by the app), `roll` (a check, or something of the Oracle: `table.<id>`…; with `each: params.<id>`, as `effects` may have too, once for every one a parameter lists: the trip's list, or its own `choices`, those its `where:` keeps), `say` (a line in the journal), `pause` (`true` or a text: the trip waits for **Continue**), `ask` (one of the action's parameters, chosen by the player as the action goes; several of it with the parameter's `most:` and `least:`, see [Several at once](10-actions-and-steps.md#several-at-once)) `wait` (a condition, with `limit:` the most it waits) or `reroll` (`last` or `{ dice: chosen }`: first in an action that rolls again one of the last step's rolls, followed only by its price, `effects`, `set` and `say`, its `when` reading the roll as `roll.*`; see [Rolling again](10-actions-and-steps.md#rolling-again-reroll)); each step may have `when` / `unless`, and an `id` its translations name it by. Every step, with examples: [Actions and steps](10-actions-and-steps.md). An action's `params` each have `choices` (values, or `{ id, name, description }`) and maybe a `default` (else the first), a `detail` (a text shown beside each choice as it's asked, read for each as `candidate`: what it costs) and `optional: true` (always asked, with **Nothing** to end the action: [Buying and selling](10-actions-and-steps.md#buying-and-selling)); a `with:` gives a choice or a variable (`'{{params.until}}'`). An action's `on:` is `trip.place-enter`, `time.day-end`, a clock (`'06:00'`: as it strikes) or a part of the calendar's day (`time.meal.elevenses`: as it begins), while marching, waiting or asleep in camp (see [Divisions of the day](#calendars)), another action, `actions.camp`, or its end, `actions.camp.done`, one of its checks right after it's resolved, `checks.WEATHER_CHECK_REQUIRED`, one of the system's progress clocks filling, `world.clocks.<id>.full`, or a world turn of the campaign, `world.turn` (or a list). `travel.start` and the halt's `at` take a clock or a part (`halt: { at: time.meal.supper, do: actions.camp }`). A check's `at:` takes the same moments (or a list); without `at`, only a step's `roll:` rolls it. The checks of one moment are decided one by one, in the list's order, each just before it's rolled: its `when` / `unless` see what the ones before it set (the weather, values of the day, `effects`); one that pauses holds the rest of its moment until the player goes on. Values of the day last until the day ends (`lasts: day`, the only choice for now). `groups` are groups of the party's buttons (a `name` and `description` each), shown in a trip under their names in the order declared; an action joins one with `group: groups.<id>` (one the rules declare). Actions in no group stay as without groups: those that move first, the rest last. An action's `told` is how a fight tells a turn it was taken on, read once its steps are done, with what they chose (`'{{acting.name}} strikes {{characters[params.foe].name}}'`); what it did is told after it by itself, and without it, its name and whom it was taken on. A parameter listed by the trip (`from:`) given with the action (a foe's card clicked) isn't asked again by its `ask:` step while it's still one of those listed.

**Nothing the system doesn't declare.** There are no supplies in the rules: what the party carries is its sheet's values (`party.values.food`) or items (`party.items.ration`, its own and its characters' together), with their bounds; an action's later steps see what earlier ones changed of them. Without an action with a `travel.move` step, the party never moves along its route (a march without `when` moves whenever nothing else stops it: a value of the day, the weather, the way, day and night); without `onward`, the trip going on by itself only waits; without `halt`, a party that can't march just waits; without actions, there are none (no march, camp or rest of the engine's own); without `values`, there are none. What blocks `travel.move` blocks the actions that move too. A move a check stops on the way stays under way: going on (**Go on**) finishes it, then the steps after it. The **halt** (`travel.halt`): from its moment until the day ends, a party that isn't marching while the time moves on by itself (the world clock, a travel order while its way on can't be taken, **Wait to go on**) takes its action, once a day; when it can't (its `when` / `unless`, a value that blocks it), the journal says so and the time passes until the trip can go on.

Packs written for an older pack format aren't read (see [File formats](02-file-formats.md#packs)).

**What tables see:** the trip's facts (`place.terrain`, `trip.connections`, `trip.mode`, `time.day`, `time.season`, `trip.weather`, `yesterday.<value>`…) and the party (`party.stats.fatigue`, `party.values.food`, `party.items.ration.count`): the full list is in [What tables see](04-what-tables-see.md).

## Bindings

The other half of a system: which table (`resolve:`) or weather model (`weather:`) answers each check, with extra `context`; the party's **stats** (name, description, starting value) that tables read (`{{party.stats.charisma}}`), and which of them come from its characters (`from`); **reads**, names for the other values its tables read (`icon.guards`, `fordModifier`…); and **discovery** (which tables decide empty cells). In detail: [Connecting tables to maps and trips](../oracle/07-connecting.md).

```yaml
kind: bindings
id: default
stats: # the party's numbers, edited during the trip
  survival: { name: Survival, description: Added to foraging., default: 1 }
  hirelings: { name: Hirelings, default: 0, min: 0 }
  fatigue: { name: Fatigue, default: 0, min: 0 }
  # With characters in the party, made of theirs (the system's sheet): the best Pathfinding,
  navigation: { name: Navigation, default: 0, from: { max: pathfinding } }
  # or how many eat, leaving none out (without characters: 1, its default).
  mouths: { name: Mouths, default: 1, from: { count: true } }
roles: # journey roles the player gives the characters (read as roles.<id>)
  guide: { name: Guide, description: Leads the way. }
reads: # names for other values its tables read (shown in the roll panel and on the map)
  danger: { name: Danger, description: How dangerous the cell is. }
  icon.guards: { name: Guards }
discover: # tables that decide empty cells as the party travels
  terrain: { resolve: table.next-terrain } # or a land model: { land: land.default }
  contents: { resolve: table.hex-contents }
  piece: { resolve: table.next-piece, first: room, otherwise: dead-end, keepOpen: true } # see Pieces
  reveal: neighbors # or entered, or pieces
  foresee: [ENCOUNTER_CHECK_REQUIRED] # rolled already for a place seen ahead (place.ahead)
on: # per check event: what answers it
  WEATHER_CHECK_REQUIRED: { weather: weather.sky } # a weather model
  NAVIGATION_CHECK_REQUIRED: { resolve: table.getting-lost } # a table, oracle, generator or deck
  ENCOUNTER_CHECK_REQUIRED: { resolve: table.encounter, context: { timeOfDay: day } }
  FORD_CHECK_REQUIRED: { resolve: oracle.ford, context: { odds: even } } # an oracle's input
```

A check with no binding is written in the journal (with its `effects`, if it has any) and only stops the trip when it says `pause: true`.

**Stats from the characters** (`from`, when the system has a [sheet](#sheets)): while the party has characters, the stat is made of theirs, and effects on it are overwritten; while it has none, it's kept like any other, so the same system plays with or without characters. One of:

- `max: <value>` — the best among them; `min: <value>` — the worst; `sum: <value>` — all together; `count: true` — how many they are.
- `pick: <value>` — one character's: whoever the player chooses in the trip (**Rolls with**), the best when nobody is chosen. With **Ask at every roll** ticked in the trip, each check rolled on a table waits for the choice before rolling (the Grey Marches' Charisma: whoever does the talking).
- `party: <value>` — not the characters' but a value of the party's own sheet (`partySheet`), always: see [Sheets](#sheets).
- `when` / `unless` — only the characters this [condition](08-conditions.md) holds for, read with each one's values (`unless: { conditions: wounded }`, `when: { values.health: { gt: 0 } }`).
- `none` — what it is when no character counts (default 0).

**Journey roles** (`roles`): jobs the player gives the characters in a trip (lead the way, keep watch, forage…), each with a `name` and `description` for players. Checks, tables and actions read whoever holds one as `roles.<id>.…` (`roles.guide.values.pathfinding: { gte: 2 }`) and their effects reach them (`roles.lookout.values.health: -1`); with nobody in the role, what reads it doesn't hold and its effects change nothing.

**What tables see:** each stat by name (`{{party.stats.charisma}}`, `when: { party.stats.morale: { lte: 0 } }`) and the binding's `context` (`timeOfDay: night`).

## Calendars

The months of the year (with their days and seasons), weekdays, moons (cycle and phase) and holidays, and the year of day 1. Trips with that system date their journal with it, and tables see `time.month`, `time.year`, `time.weekday`, `time.moons.<moon>` (new, waxing, full, waning) and `time.holidays`. The world clock (Map's [World](../map/12-world.md) panel, the Campaign app) uses the calendar of the campaign's system. Without one, a plain calendar of days and four seasons is used (the Generic rules name Core's, `core/calendar.default`, which adds its parts of the day). In the Packs app, a system's **Calendar** tab edits it with a form (renaming a month carries its holidays and translations along).

```yaml
kind: calendar
id: marcher-reckoning
name: The Marcher reckoning
startYear: 412
months:
  - { id: thaw, name: Thaw, days: 30, season: spring }
  - { id: highsun, name: Highsun, days: 30, season: summer }
weekdays: [{ id: moonday, name: Moonday }]
moons: [{ id: pale, name: The Pale Moon, cycle: 28 }]
holidays: [{ id: midsummer, name: Midsummer, month: highsun, day: 15 }]
```

**What tables see:** `{{time.month}}` (the month's id), `{{time.year}}`, `{{time.weekday}}`, each moon's phase as `time.moons.<moon>` (`when: { time.moons.pale: full }`) and today's holidays as a list (`when: { time.holidays: midsummer }`), plus `time.season` from the month. Ids, not names: conditions compare ids, and the journal shows the names.

**Divisions of the day** (`divisions`): the ways the calendar divides the day, as many as the system wants (meals, watches, bells, prayers…), none if it declares none. Each one is keyed by its id and has either `parts` (each with an `id`, a `from` and optionally `until`, `name`, `description`, `tags` and `light`) or `every` (hours: numbered parts of equal length from midnight, 1, 2, 3…). Numbered parts read as numbers (`time.watch: 2`), whether written with `every` or as `parts` all named by whole numbers (`id: '2'`): the Packs app's **Split into equal parts…** writes them that way. A part lasts until the next one of its division starts, in the order of the day whatever order they're written in (the last one until the first, past midnight); `until` ends it earlier, leaving a gap with none of the division's parts. Tags mean only what a system's rules make of them. `light` says how lit the world is during a part, from `0` (pitch dark) to `1` (full daylight): a map in play is drawn that much darker, and the day bar over the map shades its hours with it; where parts of several divisions say it, the darkest counts, and a calendar that says none keeps the map as it's drawn (daylight). An id can't be a name the moment already has (`day`, `hour`, `minute`, `season`, `year`, `month`, `weekday`, `moons`, `holidays`, `tags`…). Map's [World](../map/12-world.md) panel moves time on to the next part of each division, or to a part chosen. Names are translated keyed by the ids (`divisions: { meal: { name: …, parts: { elevenses: { name: … } } } }`).

```yaml
kind: calendar
id: hearth-reckoning
months: [{ id: first, days: 30 }]
divisions:
  meal:
    name: Meals
    parts:
      - { id: breakfast, name: breakfast, from: '07:00' }
      - { id: elevenses, name: elevenses, from: '11:00', tags: [meal] }
      - { id: supper, name: supper, from: '21:00', tags: [meal, dark], light: 0.3 }
  watch:
    name: Watches
    parts: # only at night: the last one ends at 07:00
      - { id: first, from: '21:00' }
      - { id: middle, from: '01:00' }
      - { id: morning, from: '04:00', until: '07:00' }
  bell: { name: Bells, every: 0.5 }
```

## Weather models

Weather with memory (a Markov chain): per season, for each kind of weather, how likely each kind is tomorrow, so rain sets in for days and storms blow over. Each kind of weather has a name and the values it gives the day (`set: { fordModifier: -1 }`), like a table's result. A trip uses one when a binding says `weather: <model>` instead of `resolve:`; today's weather becomes `trip.weather` for later checks and the travel rules' speeds. In the Packs app, a system's **Weather** tab edits its models with a form: the kinds of weather, and per season a grid of weights from yesterday's weather to today's, with how often each kind comes up over many days.

```yaml
kind: weather
id: sky
states:
  clear: { name: Clear skies }
  rain: { name: Steady rain, set: { fordModifier: -1 } }
seasons:
  spring:
    start: clear # or weights: { clear: 2, rain: 1 }
    next:
      clear: { clear: 3, rain: 1 }
      rain: { rain: 2, clear: 1 }
```

A season can be a **hex flower** instead: 19 cells, five rows of 3, 4, 5, 4 and 3 kinds of weather, top to bottom. Each day 2d6 moves the weather one cell (by default 2–3 north-east, 4–5 east, 6–7 south-east, 8–9 south-west, 10–11 west, 12 north-west; `moves` changes it), so weather drifts to its neighbours; off the edge it comes back in on the far side (`edge: wrap`) or stays (`edge: stay`). A model may mix both, season by season.

```yaml
kind: weather
id: highland-skies
states:
  clear: { name: Clear }
  grey: { name: Overcast }
  snow: { name: Snow, set: { snowed-in: true } }
  storm: { name: Blizzard }
seasons:
  winter:
    flower:
      start: snow # the first day: the cell with it nearest the middle (absent: the middle)
      rows:
        - [storm, storm, snow]
        - [storm, snow, snow, snow]
        - [snow, snow, grey, grey, grey]
        - [grey, grey, clear, clear]
        - [clear, clear, clear]
      moves: { ne: '2-3', e: '4-5', se: '6-7', sw: '8-9', w: '10-11', nw: '12' } # the default
      edge: wrap
```

A campaign's world clock also rolls its own weather each day on its system's model while no trip is going on ([The world clock](../map/12-world.md#moving-time-on)).

**What tables see:** `{{trip.weather}}`, the id of today's weather (`rain`), and each value its state sets, by name (`{{today.fordModifier}}`, `when: { today.fordImpossible: true }`); the day after, the same values as `yesterday.weather`, `yesterday.fordModifier`. There's no `{{trip.weather.value}}`: the weather is its id, and its values are values of the day like any table's `set`.

The Grey Marches use every kind: see [The Grey Marches](../bundled/02-grey-marches.md#where-each-feature-is).

## Land models

Terrain with memory: for each terrain, how likely a cell **next to it** is to be each terrain, so land that's decided or generated grows coherent (forests stay forests, hills gather into ranges, water into lakes) instead of a patchwork. They're the weather models' chance tables, laid in space instead of time.

```yaml
kind: land
id: default
name: The lie of the land
next: # for each terrain, the weights of a neighbouring cell's terrain
  forest: { forest: 6, hills: 2, plains: 2 }
  hills: { hills: 4, mountains: 2, forest: 1 }
  mountains: { mountains: 5, hills: 3 }
  plains: { plains: 5, forest: 1, hills: 1 }
  lake: { lake: 5, plains: 1 }
start: { plains: 3, forest: 2 } # with no known neighbour
weights: { from: 2 } # the cell it's seen from counts twice (absent: as any other)
```

- **How a cell is decided:** the rows of all its **known neighbours** (painted, or decided already) are added up, and one terrain is picked by those weights. Two forest neighbours count the forest row twice; a cell between forest and hills leans to both. A terrain the model has no row for adds nothing. With no known neighbour it has a row for, `start`; if every weight is 0, the cell stays empty.
- **`weights: { from: N }`**: the cell it's seen from (the land the party stands on, in discovery) counts `N` times instead of once, so a trip into the unknown tends to follow its own land. Absent, every neighbour counts the same. Generating land has no such cell.
- Ids are the system's terrains (`place.terrain`); a model naming a terrain its system's travel rules don't list is a warning.
- **Where it's used**, once its system lists it (`land: [land.default]`): by **discovery**, when the bindings say `discover: { terrain: { land: land.default } }` instead of a table, or when the terrain table **hands over** to it (an entry with `set: { land: land.default }`: the table decides first, and the model the rest, see [Discovering the map](../oracle/07-connecting.md#7-discovering-the-map)); and by Map's **Generate**, which fills empty cells with it.
- It decides only the terrain: what a cell holds is still the contents table's job.

Translations: `name` and `description` in `locales/<language>/`, keyed `land/<id>`. Core's _The plain land_ is the smallest, and its _The caves_ the same under the ground; the Grey Marches' _The lie of the Marches_ counts the land you come from twice, and _The clans' galleries_ runs through rock on squares. A model works on any grid, with the terrains it names.

## Sheets

What each of the party's characters has, when a system plays them one by one (`sheet:` in its [system](#systems)). Trips then have a **Characters** section where you add them, choose who is acting and change their values; the party's stats can come from them ([bindings](#bindings): `from`), and the party's items are theirs together (`items.share`, below). PCs, companions, hirelings or enemies are all characters of a sheet.

```yaml
kind: sheet
id: companion
name: Companion
values: # numbers each character has, with the bounds the system gives them (none: no bound)
  survival: { name: Survival, default: 1, min: 0, max: 5, display: pips, group: skills } # 5 dots
  pathfinding: { name: Pathfinding, default: 0, min: 0, max: 3, group: skills }
  maxHealth: { name: Max health, default: 3, min: 1, max: 6, group: body }
  health: # another value as its bound; a bar, red under half its max, amber from half, green from three quarters
    {
      name: Health,
      default: 3,
      min: 0,
      max: '{{self.values.maxHealth}}',
      display: bar,
      tones: { 0: danger, 50%: warning, 75%: good },
      group: body,
    }
  water: { name: Water, default: 2, min: 0, max: 6, display: of } # 2 / 6
  nerve: { name: Nerve, default: 8, steps: [4, 6, 8, 10, 12], display: die } # d8; -1 makes it a d6
  dread: { name: Dread, default: 0, min: 0, max: 6, display: boxes } # 6 boxes
  vow: { name: A vow, default: 0, min: 0, max: 40, display: ticks } # ten boxes of four ticks
  harm: # a name for each value, from its min: 0 is Unhurt, 3 is Dying
    display: levels
    min: 0
    max: 3
    levels:
      [
        { id: unhurt, name: Unhurt },
        { id: bruised, name: Bruised },
        { id: wounded, name: Wounded },
        { id: dying, name: Dying },
      ]
  wounds: # made of other values, never set: it follows them
    { name: Wounds, from: '{{self.values.maxHealth - self.values.health}}', min: 0, group: body }
main: health # the value drawn beside the name where the whole sheet doesn't fit (a fight's cards, the party at a glance); absent: the first drawn against a max
glance: [harm] # more values said under it there, as the sheet draws them (a level's name, a number); absent: none
build: { points: 2, values: [survival, pathfinding], max: 2 } # points a new character spreads among them as it's made
groups: # the cards values are shown in, in this order
  skills: { name: Skills }
  body: { name: Body, folded: true } # folded: only what play has changed (never what's made of others), and a button for all
conditions: # states a character has or not, and what the party can't do while someone has one
  wounded: { name: Wounded, blocks: [actions.forced-march] } # an action of the system
  sprained: { name: Sprained ankle, blocks: [travel.move] } # marching
  saddle-sore: { name: Saddle-sore, blocks: [modes.horse] } # a way of travelling
  terrified: # holds by itself while dread is full
    { name: Terrified, when: { self.values.dread: { gte: 6 } }, blocks: [actions.night-march] }
  seasick: { name: Seasick, when: { trip.mode: boat } } # holds by itself, reading the world
  dazed: { name: Dazed, lasts: rounds } # given for some rounds of a fight
  hidden: { name: Hidden, lasts: places } # given for some places, counted down as each is entered
  steadied: { name: Steadied, lasts: minutes } # given for some minutes of the trip's time
  marked: { name: Marked, until: encounter.end, givers: true } # gone as the fight ends; keeps who gave it
  shielded: { name: Shielded, adds: { health: 1 } } # while it holds, health reads one more (its value unchanged)
relations: # kinds of relation a character may hold to anything with a reference
  bond: { name: Bond, value: { min: 0, max: 3, display: pips } } # with a number, as dots
  home: { name: Home }
```

- `values`: `default` (what a new character has, 0 if missing; or dice in braces rolled for each new character, `default: '{{3d6}}'`, the same however often the same character is made; or the values listed before it, `default: '{{self.values.toughness}}'`, so health starts at a maximum rolled for each one, or given by a template), `min` / `max` (a number, or the sheet's other values in braces, `'{{self.values.<id>}}'` or with [arithmetic](09-syntax.md#variables), `'{{self.values.might * 2}}'`: the value falls when that one does; each read as it reads now, with what conditions and items add to it, so a max a condition lowers, `adds: { maxMomentum: -1 }`, lowers the value too), `steps` (the only numbers it may be, its bounds in place of `min` / `max`, `steps: [4, 6, 8]`: an effect's `-1` takes it a step down, a d8 to a d6, `+1` a step up, never past the ends, `'=N'` to the step nearest N; a `default` is one of them; read and rolled as the number, `1d{{self.values.nerve}}`), `from` (a value **made of others**, `'{{self.values.maxHealth - self.values.health}}'`: never set by hand nor by effects, it follows them after every change, within its own `min` / `max`; only the sheet's values, no dice, no `default`, never made of itself; an effect on it changes nothing and the journal says so), `plus` (what the **items add** to a value kept like any other, while they count: written like `from` with items, `{ sum: items.stealth, where: { place.tags: worn } }`, its `where` reading each item, its place and the character as `self.*` as it's kept; read so by tables, conditions and the card, within its own `min` / `max`, like a condition's `adds`, while effects change what it keeps; taken where `where` doesn't let it in, it adds nothing; not with `from`), `gain` / `loss` (how much an effect that adds to it, or takes from it, really does: an expression in braces reading `change`, how much the effect writes, always positive, and the character as `self.*`, never under 0, so a gain never turns into a loss: `gain: '{{max(1, change - self.values.hardy)}}'`, one less, at least one; `loss: '{{change + self.values.dread}}'`; only effects that add or take away, never one that sets, `'=0'`, nor a hand edit on the card; not with `from`), `display` (how it's drawn: `number`, the default; `of`, the number and its max; `bar`; `boxes`; `ticks`, boxes filled a tick at a time, `ticks` to a box (1 to 4, 4 if missing), a progress track at `max: 40`; `pips`, round dots; `dial`, a round clock; `levels`, a name from `levels`; `die`, a die of its size, `d8`, chosen from its `steps` if it has them; `check`, one box for a yes or no, ticked while it's over its `min` (0 if missing), a click setting its `max` (1 if missing) or its `min`; all but `number`, `levels`, `die` and `check` need a `max`, and draw as many boxes, dots or segments as it; `of` and `bar` may take an `of` instead), `of` (what `of` and `bar` draw it against when that isn't its max, a number or the sheet's values in braces, `of: '{{self.values.capacity}}'`: never a bound, the value goes past it, and shares in `tones` are shares of it), `levels` (with `display: levels`: names in order, each an id or `{ id, name, description }`, the first for the value's `min` or 0; beyond them the number shows), `tones` (a colour from a value up, `{ 0: danger, 2: warning, 4: good }`, or from a share of its max as it is now, `{ 0: danger, 50%: warning, 75%: good }` (it needs a `max`), among `good`, `warning`, `danger` and `accent`; a threshold may also be the sheet's values in braces, `'{{self.values.capacity}}': danger`), `group` (one of `groups`, each a card). `track: true`, the older form, is `display: boxes`. How a value is shown changes nothing of how it plays. See [Sheet](../packs/07-sheet.md#how-values-are-shown).
- `build`: how a new character's values are made, one or a list of them, each a step (`name`, and an `id` its translation is found by; a value is in one only): `array` (numbers it arranges among the values, each once: as many as values, or fewer, those given none staying as they start; a standard array, `array: [3, 3, 2, 1, 1]`), `adds: true` (each number added to the value's `default`, instead of taking its place), `only` (for a number, the values that may take it: `only: { 60: [swords, axes] }`; every number must fit somewhere), `points` (how many it spreads among them, a point-buy; with `array`, raising the numbers arranged; at least one of the two), `values` (the values they go to, each with a number to start from: no dice, no `from`, no `steps`), `max` / `min` (what any of them may be as it's made; absent, each value's own bounds), `lower` (how many may end below their start, each giving a point back; absent, any), `higher` (how many may end above it; absent, any: `higher: 1`, one of two, not both), `rise` (how many steps any one may rise; absent, as far as its max: `rise: 1`, a rank each), `with` (points of a value of the character instead of `points`, `with: self.values.xp`: as many as it has at the step, those spent taken from it, the rest kept, nothing has to be spent; for an advance's experience spent, not with `points`, never one of its own `values` nor one made of others), `when` / `unless` (asked only when they hold, read as a table's step reads the steps before it, `chosen.method: array`: place it after them with `order`; one not asked leaves its values as those steps made them). Each point raises a value a step above its start: its number of the array, else its `default`. Characters' **New character** asks for them, and values whose `default` reads them (`'{{1d6 + self.values.res}}'`) are rolled after. A character made elsewhere (a trip, a token, a template) starts with the defaults. `cost`: what each step costs in points, for games where a higher rank costs more, a list from 1 up (`cost: [1, 2, 3, 5]`: reaching 1 costs 1, reaching 4 costs 5), or lists by a value's id or its group's (`cost: { skills: [1, 2, 3, 5], combat: [2, 4, 6] }`, the rest a point a step); none goes past the last step priced as it's made, one taken back gives back what it cost, and points that buy nothing more may be left. See [Sheet](../packs/07-sheet.md#numbers-and-points-to-give).
- `order`: the order a new character's steps are asked in, where it isn't the usual one (name, builds, rolls, tables, choices, texts): each step by its kind and id, `name`, `rolls`, `build` (a sheet's only build), `build.<id>` (one of a list, or `build.0` by its place), `tables.<id>`, `items.choose.<id>`, `texts.<id>`; those listed first, in that order, the rest after as usual. A build asked after a table, a choice or a text starts from the values those steps made (a culture's skills, then experience on top); one made where nobody chooses (a campaign's new player) has it spread by default from there. See [Sheet](../packs/07-sheet.md#the-order-of-the-steps).
- `tables`: tables rolled as a new character is made, by id, each a step of making it (after its `build` and its rolls, before its `items.choose`, in the sheet's order, unless its `order` says otherwise): `rolledOnly: true` (the player may not take one of its rows instead of rolling, as they may by default) or `chosenOnly: true` (nothing is rolled: one of its rows is taken, read after as `chosen.<id>: <row>`), `table` (the table, oracle or generator rolled, `table.<id>` of the sheet's pack or `<pack>/<id>`), `when` / `unless` (as a choice's, on the steps before it), `name` and `description`. What comes up is written on the character by its effects on `self.*`: `self.values.<id>` (a number, `'=N'`, or dice rolled as it's made, `'{{1d3}}'`), `self.items.<id>` (given where it fits) and `self.conditions.<id>`; other effects are left alone. The row reads the character as made so far (`self.*`, `chosen.*`). A table a row rolls (`table:`) that is chosen (`choose: true`) is the player's to choose in the same step, one at random until they do. **Roll this step** rolls it again; one made where nobody chooses rolls it too, wherever the Oracle is at hand (a trip, a token, a new campaign's players). `tables: { past: { name: Past, table: table.past } }`, with the table's rows `- { id: soldier, range: 1-2, result: 'A soldier', effects: { self.items.shield: 1 } }`.
- `conditions`: `blocks` lists what the whole party can't do while any of its characters has it: an action (`actions.<id>`), `travel.move`, or a way of travelling (`modes.<id>`). The trip says who has it. `when` makes it **hold by itself** while a [condition](08-conditions.md) does, never set or cleared by hand nor by effects (an effect on it changes nothing, and the journal says so): it reads the character as `self.*` (`self.values.dread: { gte: 6 }`, `self.conditions: wounded`, `self.tags`) and, on a trip, the world as tables see it (`trip.mode: boat`, `time.season: winter`, `place.terrain`…). It's settled after every change (an effect, a result, a hand edit on the card, a step of the trip, a world turn); one that reads the world follows it on the trip, and stays as last seen away from one (the Characters app). `unless` is an **immunity**: while that [condition](08-conditions.md) holds (read as `when` is), the one it's written on isn't given, one the character already had goes, and one that holds by itself doesn't (`poisoned: { unless: { self.tags: stone } }`; Core's _Staggered_, never while _Steeled_). A state is a condition with `when`; something that happens once (a line, an effect) is an [action](10-actions-and-steps.md). `leaves: true` takes a copy of a [template](#bestiaries) off those present as soon as it has the condition (by itself or by an effect); it does nothing to the party's own characters. `until` names the moments that end it as they come (`encounter.end`, `actions.camp.done` once the party has camped, `time.day-end`, `world.turn`… one, or a list: the first that comes), so nothing else needs to take it off: the Grey Marches' _Shaken_ lasts until the Company rests. With `givers: true` it keeps who gave it (whoever acted as each effect did), read as `by.<condition>`: a mark that helps only whoever left it (`'characters[params.foe].by.marked': '{{acting.id}}'`, the Grey Marches' _Sized up_). `lasts: rounds` (or `turns`) makes it one given **for a while** in a fight: an effect's number gives it for that many (`acting.conditions.dazed: 2`, `'{{1d4}}'`; given again they add up, `'=0'` ends it, `true` gives it with no end), counted down as each new round begins (or each of the character's own turns), gone when none is left and when the fight ends; `lasts: places` gives it for a number of places, fight or not, counted down as the party enters each one (on the party's own sheet too: `party.conditions.hidden: 3`); `lasts: minutes` gives it for some minutes of the trip's time, fight or not (a fight's rounds take none): counted down as time passes, marching, resting, waiting (`acting.conditions.steadied: 60`, an hour; `'{{60 * acting.values.level}}'`, an hour a level), and the card shows the time left (_1 h 15 left_); what's left is read as `characters.<id>.left.<condition>`. Not with `when`. `told: { gains, loses }` says how a fight and the journal tell it when someone gains it and loses it, in the pack's words (translated like its name), `{{name}}` that one's name: `told: { gains: '{{name}} falls' }`; without it, _Name: Condition_. `adds: { <value>: <number> }` adds to the character's values while it has it (`adds: { dodge: -10 }`): read so by tables, conditions and the card, within each value's bounds; the value itself (what effects change) stays as it was. Each key a value of this sheet. An amount may be written with what it reads, a whole `{{…}}` with no dice: `adds: { dodge: '{{0 - 10 * map.values.howls}}' }`; it's read again each time conditions are settled (with what tables see on a trip: the map, the place, the party), the amount kept on the character's condition, and stays as last read where that isn't known (a roster). Core's _Knows the ground_ (guard as much as the map was explored, two at most), the Grey Marches' _Among the restless dead_ (Stealth one less for each point of the map's unrest).
- `advances`: how its characters get better (a level, a rank), by id, each offered on their card while it holds: `when` / `unless` (on `self.*`), `effects` (on `self.*`, before its steps: `{ self.values.xp: -3, self.values.level: 1 }`), `name`, `description`, and the steps `build`, `tables`, `choose` (as `items.choose`) and `texts`, written as the sheet's own, starting from the character as it is. See [Sheet](../packs/07-sheet.md#getting-better-levels-and-ranks).
- `texts`: what a character writes in its own words as it's made, by id, each a step after its choices and kept on its card: `name`, `description`, `suggest` (a table, oracle or generator that suggests it, rolled on **Suggest**, reading the character made so far as `self.*`), `lines` (1 by default), `when` / `unless` (as a choice's). Read as `self.texts.<id>` (`characters.<id>.texts.<id>` on a trip). `texts: { vow: { name: Your vow, suggest: table.vows } }`.
- `items` (optional): what every item has and where it goes. `fields`: numbers each item has, like values (`default`, `min`, `max`, `steps` in their place for a die that steps, `display`, `levels`, `tones`; a bound may read the item's other fields, `max: '{{item.segments}}'`, so each item has its own: a clock of four or of ten), and `spent: true` for one that runs out (reaching its `min` uses one item up: the count goes down and the next starts again; it needs a `min`); never named like an item's own keys (`name`, `tags`, `count`, `place`…). `places`: where items may be, each with `tags` (what `fits` reads), `size` (the item field that measures what's in it, when it isn't the sheet's `size`: hands filled by `hands`, bags by `slots`), `room` (a number, or the sheet's values in braces), `over` (as the sheet's, for this place), `takes` (a condition on the item, `item.tags: ability`, besides its `fits`: what the place accepts), `carried: false` (what's in it counts in no `room` in all: abilities, a stash) and `display: cards` (shown as cards, each with its description and fields, instead of a list with counts). **Abilities** (talents, knacks, a Mastery's tiers) are items in such a place: a catalogue's entries tagged as such, given and taken by effects (`acting.items.tough: 1`), what they do written as values made of them (`from: { count: items, where: { item.id: tough } }`) and actions open while one is held. `size`: the field that fills a place's room (× how many; missing: one per item); a field an item doesn't carry (kept before it was declared) reads its `default`. `bundle`: the field that says how many of one item share one unit of its size (light things ten to a slot, coins a hundred): a stack takes its count over it, rounded up, × its size, so one more in a bundle not yet full takes no room (`bundle: bundle`, rations with `bundle: 3`). `over`: whether places (and `room`) take more than their room: `allow` (the default: the room is only shown) or `refuse` (nothing goes in that hasn't room left: a move there is refused, and what an effect gives goes to the first place it fits with room, then a container with room, then a place that allows more; what still has none is as `full` says); a room that shrinks later leaves what's there. `room`: how much a character carries in all (a number, or the sheet's values in braces, `room: '{{self.values.capacity * 2}}'`), measured by `size` over every item, inside containers and in no place too; refused past it with `over: refuse`, while each place keeps its own `over`. `full`: what becomes of what an effect gives with no room left for it, once as many as fit went in: `leave` (the default: left behind, with a journal line) or `ask` (it waits on the character's card in no place, and a trip waits until the player drops something or moves it to a place); a card never adds by hand what has no room. A gain of the party's goes to characters with room first, and to one whose sheet asks when nobody has any. `share`: how what the party spends or gains of an item is shared out among characters of this sheet: `even` (the default: taken from whoever carries most, given to whoever carries least, one at a time) or `order` (the first character first); a trip's **Ask who gives** lets the player change it each time. `start`: what a new character of this sheet carries, from the system's catalogues (`start: { ration: 2 }`); on the party's own sheet, what a new trip starts with. `choose`: what a new character chooses among a catalogue's entries as it's made, by choice id: `from` (the catalogue, `items.<id>`), `where` (a [condition](08-conditions.md) on each entry, read as `item.*`: its `id`, `tags` and numbers, with the character so far as `self.*` and the entry's id as `candidate`; absent, all of them; those whose `needs` the character doesn't meet aren't offered), `effects` (what choosing each does in place of giving it, the one chosen named `entry`: `{ 'self.items[entry].power': 1 }`; needed when `from` is what it has in one of its places, `self.places.<place>`), `count` (how many different ones, 1 if absent) and `default` (an entry's id or a list, no more than `count`: given by **Create now** as a character is made step by step (Characters' **New character**, a trip's **Add a character**, a token's sheet, a new campaign's players), or to one made where nobody chooses, and chosen to begin with; absent, nothing), `when` / `unless` (a [condition](08-conditions.md) on the steps before it: asked only while `when` holds and `unless` doesn't, read on the character as the steps before made it, `self.*`, and what they chose, `chosen.<choice>`; one not asked gives nothing, not even its `default`), `buy` (bought, not given: `with`, the value of the character it's paid with as the steps before left it, `self.values.<id>`, not one made of others, and `price`, the entries' field that says what each costs, `item.<field>`; an entry may be bought several times, `count` is then the most in all, and what's spent comes off the value; what it can't pay for isn't bought); `name` and `description` as any part's. `choose: { weapon: { from: items.gear, where: { item.tags: weapon }, default: sword } }`. Characters' **New character** asks for them, and what's chosen goes where it fits, as what `start` gives. A value can be **made of the items**: `from: { sum: items.slots }`, `{ max: items.armour, where: … }`, `{ min: … }`, `{ count: items }` (how many), `where` a condition on each item (`item.id`, `item.tags`, `item.place`, `item.within`, the place at the top, `item.inside`, in a container, its fields) and its place (`place.tags`). Tables read a character's items as `characters.<id>.items.<item>.count` (and the first one's fields, `….items.torch.uses`), `….items.tags` (every tag) `….places.<place>.used` / `.room` / `.keys` (the keys of the items right in it, one each: `mail`, `mail-2`) / `.slots` (laid out slot by slot, each key as many times as the room it takes: `'acting.items[acting.places.belt.slots[1]]': -1` loses what fills the first slot), one item by its key where it isn't its id (`….items.mail-2.wear`), how many are held unknown and known (`….items.flask.unknown`, `.known`), and `….carried.used` / `.room` (all it carries, against `room`) and `….carried.keys` (every item it holds by its key, wherever it is: a parameter's `from: acting.carried.keys` offers each one); effects change them, `acting.items.torch: -1`, `party.members.items.torch.uses: -1`, and one of them by its key (`acting.items[params.piece].wear: -1`), or hand it to another character (`acting.items[params.piece].to: '{{params.trader}}'`). See [Items](../packs/08-items.md) and the [catalogues](#item-catalogues).
- `relations`: what a character may be tied to, by reference (`character:mara`, `poi:<id>`, `region:<name>`, `hex:<col,row>`, a note…), each relation of one of these kinds, with a number when the kind has bounds (`value: { min, max }`, drawn with its own `display` and `tones`, all but `levels`). A trip reads them where the party is: `place.related` (who is tied to this cell, its region or a place in it) and `place.relations.<kind>`; Map draws them as threads from the party (**Play → Show relations**).
- Conditions and tables read each character as `characters.<id>.…`, the one acting now as `acting.…`, and the party's ids as `party.members`; effects change them (`party.members.values.health: 1`, `acting.conditions.wounded: true`). See [What tables see](04-what-tables-see.md#characters).
- Translated like any other kind, keyed `sheet/<id>`, by value, group, condition and relation (`values: { health: { name: Salud } }`), and levels by id (`values: { harm: { levels: { unhurt: Ileso } } }`).
- **The party's own sheet** (`partySheet:` in its [system](#systems)) is a sheet like this one for the party itself: what belongs to the whole party (morale, fatigue, hirelings…), in every trip whoever travels, while characters join and leave. Tables read it as `party.values.<id>`, `party.conditions` and `party.tags`; effects change it (`party.values.morale: -1`, `party.conditions.shaken: true`), within its bounds; a new trip starts with each value's `default`. What the party carries is a value of it (`party.values.food`), or items: `party.items.<item>` are its own and its characters' together (`party.items.ration.count`, every item of the catalogues there from 0; every one held by its key in `party.carried.keys`, for a parameter's `from:` to offer all of them, each read as `party.items[candidate]`), an effect on them (`party.items.ration: -3`) takes from its own first, then from the characters by their sheet's `share`, and a gain goes to the characters so (to its own when it has none); its conditions' `blocks` stop the whole party. A party stat can be one of its values (`stats: { morale: { from: { party: morale } } }`): the stat is that value, takes its bounds, and effects on `party.stats.morale` change the sheet. The trip shows its card above the characters.
- **Each map's own sheet** (`mapSheet:` in its [system](#systems)) is a sheet like this one for each map: what a map keeps of its own (a dungeon's alarm, a domain's dice, how stirred its dead are), whoever comes. Tables read the one of the map the party is on as `map.values.<id>`, `map.conditions` and `map.tags`; effects change it (`map.values.alarm: 1`), within its bounds; its conditions hold by themselves with `when` (`self.values.alarm: { gte: 3 }`). Each map has its own, kept by its campaign: a map starts with each value's `default` the first time a trip plays on it (rolled defaults, `'{{1d6}}'`, rolled for that map), and a trip that leaves and comes back, or a new trip there, finds it as it was left. A trip without a map (Travel) keeps one of its own. The trip shows its card in the **Party** tab, under the map's name for it (_This map_ without one).
- **Each place's own sheet** (`placeSheet:` in its [system](#systems)) is a sheet like this one for each place of a map (a cell, a room played as one place): what a place remembers (a ruin delved, a room's trap, a crypt left restless). Tables and conditions read the one of the place the party is on as `place.values.<id>` and `place.conditions` (beside what the map says of the place: `place.terrain`, `place.tags`, its values), and a check as a place is entered reads that place's; effects change it (`place.values.searched: 1`, `place.conditions.trapped: false`), within its bounds; its conditions hold by themselves with `when`. Its tags aren't read: a place's tags are the map's. A place starts with each value's `default` (rolled ones rolled for that place of that map, the same each time it's read); only the places something changed are kept, by the campaign for each map (a trip without a map keeps its own). An action taken once in each place: `unless: { place.values.searched: { gte: 1 } }`. The trip shows its card in the **Here** tab (_This place_ without a name).

```yaml
kind: sheet
id: dungeon
name: The dungeon
values:
  alarm: { name: Alarm, default: 0, min: 0, max: 3 }
  depth: { name: Depth, default: '{{1d6}}' } # rolled for each map
conditions:
  roused: { name: Roused, when: { self.values.alarm: { gte: 3 } } }
```

## Item catalogues

What a system's characters may carry (`items:` in its [system](#systems), a list: as many catalogues as it wants). On a character's card, **Add an item** offers them by name; effects give an item from them when a character has none yet. What every item has (its fields) and where it goes (places) are the [sheet](#sheets)'s `items:`.

```yaml
kind: items
id: gear
name: Gear
items:
  rope: { name: Rope, description: Fifty feet of hemp., tags: [climbing] }
  torch: { name: Torch, uses: 3, tags: [light] } # a number for a field of the sheet
  mail: { name: Mail shirt, slots: 2, armour: 2, fits: { place.tags: worn } } # only worn
  backpack: { name: Backpack, fits: { place.tags: back }, holds: { room: 6, tags: [pack] } }
  flask: # found unknown, used by the rules' Drink it
    { name: Healing draught, unknown: { name: A cloudy flask }, use: actions.drink }
```

- Each item, by an id effects and tables name it with (never `tags`, no dots): `name`, `description`, `tags`, a number for each field the sheet declares (missing: the field's `default`; a field the sheet doesn't declare is a warning), `fits` (a [condition](08-conditions.md) on the place, `place.id` and `place.tags`; missing: any place) `holds` (a container: `room`, how much fits inside, `tags`, what it is as a place, and `over`, `allow` or `refuse` as a sheet's place; missing: the sheet's) and `needs` (what a character needs to have it, a condition read with them as `self` and the entry as `item`: `self.values.level: { gte: 3 }`, `self.items.quick.count: { gte: 1 }`; an action listing the catalogue offers only those whose `needs` hold, and one given anyway is given, with a journal line), `unknown` (what it's held as while nobody knows what it is: a `name` and a `description` shown in place of its own; given so by `acting.items.<id>.unknown: 1`, identified by `….known: 1`) and `use` (one of the system's actions, `actions.<id>`, taken by the item's **Use** on a character's card in a trip, the character acting and the item read as `params.item`; held unknown, it's identified first; that action is no button of its own; an action the system lacks is a warning).
- A character keeps a copy of what an item had when it was taken, so it reads the same whatever packs are loaded (its tags too, which an effect may change for that one alone: `….items[params.blade].tags: '+hallowed'`, [Syntax](09-syntax.md#changing-the-party-effects)); an item written by hand has a name, how many, its tags and the sheet's defaults.
- Two catalogues with the same id: the first listed wins.
- Read by its id anywhere a value is read: `items.<catalogue>.<entry>.<field>` (`'{{items.gear.rope.price}}'`, `items.gear[params.ware].price`), what a shop that sells from it charges ([What tables see](04-what-tables-see.md#the-system-s-catalogues-items), [Buying and selling](10-actions-and-steps.md#buying-and-selling)).
- Translated keyed `items/<id>`, by item (`items: { rope: { name: Cuerda } }`).
- How it plays, with an example to follow: [Items](../packs/08-items.md).

## Bestiaries

Templates of characters that a system's results make copies of (`bestiary:` in its [system](#systems), a list: as many as it wants): creatures and NPC types (a guard, a bandit) alike. An effect `present.<template>: 3` makes three copies where the party is, each a character of the template's sheet rolling its own numbers; a trip keeps them as **those present**, beside the party, until they leave. Unique NPCs aren't templates: they're characters of the roster.

```yaml
kind: bestiary
id: beasts
name: Beasts
sheet: sheet.beast # every template's sheet, unless one names its own
behind: leave # copies the party leaves behind are gone (missing: they stay)
templates:
  wolf:
    name: Wolf
    tags: [beast, pack]
    values: { health: '{{1d4+1}}', bite: 1 } # each copy rolls its own
    actions: table.wolf-turn # what it does on its turn in a fight (missing: the system's)
    follows: { not: { acting.conditions: fed } } # comes along when the party moves on, unless fed
    token: { icon: 'game:wolf-head', kind: enemy } # how it's drawn on a map
  leader:
    like: wolf # a variant: the wolf's, and what changes
    name: Pack leader
    tags: [leader]
    values: { health: '{{2d4+2}}' }
  bandit:
    sheet: sheet.companion # an NPC type on the characters' own sheet
    name: Bandit
    names: table.names # each copy named from a table (missing: Bandit 1, Bandit 2 and so on)
    items: { knife: 1, ration: '{{1d2}}' } # from the system's catalogues
    conditions: [outlaw]
    behind: stay # this one stays where it was met
  chest:
    sheet: sheet.chest # a thing on a sheet of its own (its lock, its trap)
    name: Chest
    fights: false # a thing here, not a foe: no side of a fight
```

- Each template, by an id effects and tables name it with (never `all`, `count`, `tags`, `ids` or `fighters`, no dots): `name`, `description`, `sheet` (a [sheet](#sheets) of this pack or a dependency's; missing: the bestiary's), `values` (numbers, or `{{…}}` rolled for each copy; missing: the sheet's `default`), `conditions` and `tags` it starts with, `items` (how many of each, from the system's [catalogues](#item-catalogues), numbers or rolls; missing: the sheet's `items.start`), `names` (a table, oracle or generator rolled for each copy's name), `actions` (what a copy does on its turn in a [fight in turns](#fights): a table rolled for it, acting as it), `token` (how it's drawn on a map: `icon`, `kind`, one of `pc`, `npc` or `enemy`, and `color`; its `icon` is also its face on a fight's cards and order, else its initial), `behind`, `follows`, `fights`, `side` and `like`.
- `like`: a variant of another template of this bestiary: it takes that one's sheet, values, items, texts and token, and adds its tags and conditions; what it writes wins. A template that's a variant of itself is refused.
- `behind`: what becomes of copies once the party leaves their place: `stay` (the default: still there, and present again when the party comes back) or `leave` (gone, with a line in the journal, so the next visit rolls its encounter afresh). The bestiary's, unless a template says otherwise. A copy the player drags to another place on a map isn't left behind: it stays there.
- `follows`: whether copies go along with the party as it leaves their place (a chase): `true`, `false` (the default) or a [condition](08-conditions.md), read for each copy with it acting (`acting.*`: its conditions, values, tags) and the trip as it is on reaching the next place, before anything there is rolled (what lasts until another place, `lasts: places`, still holds). Those that follow are among those present there, with a journal line (_They follow you here: Grey wolf, Grey wolf 2_); the others are left behind, as `behind` says. So a system declares how to shake them off: by the way of travelling (`not: { trip.mode: riding }`), by a condition an action gives them at a cost (meat thrown to wolves: `not: { acting.conditions: fed }`) or one it gives the party (`not: { party.conditions: got-away }`). The bestiary's, unless a template says otherwise; a variant takes its template's. A copy the player drags away from the party follows nobody.
- `side`: whose side its copies are on, `foes` (those the party meets: the default) or `party`, its **allies** (a hound, a summoned creature, a hired sword). An ally goes along with the party wherever it goes (as `follows: true`, unless its own `follows` says otherwise: `follows: { place.region: { eq: Ashford Vale } }` rides along only there, and is left behind beyond), fights on its side in a [fight in turns](#fights) and plays its own turns by its `actions`. It's shown in **Here**, marked **Ally**, but isn't among those met: `present.*` (`present.count`, `present.ids`, `present.tags`, `present.fighters`, `present.highest`…) and `present.all` leave it out, and `party.allies.*` reads it (`party.allies.count`, `.ids`, `.tags`, `.conditions`, `.highest.values.<id>`, `.lowest.values.<id>`), effects reaching every ally as `party.allies.values.health: '=8'`; `present.<template>` (its copies) and `characters.<id>` still name it. Its facts say `side: party` (`acting.side`, `characters[target].side`); those met say `side: foes`. An ally that doesn't fight (`fights: false` too) is somebody in the party's care: marked **With you**, they go along, in `party.allies` but not in `party.allies.fighters` nor in a fight (Core's _Wanderer_). The bestiary's, unless a template says otherwise; a variant takes its template's.
- `played: true`: an ally's turns in a [fight in turns](#fights) are the **player's**, as a member's: the fight's actions, taken acting as it (its own values and items), instead of its `actions` table. Nothing for a foe.
- `copies`: whom a copy is **made as** (`'{{acting.id}}'`, whoever made it come): that character's values, items and tags as they are then, with the template's own over them. It needs the same `sheet` as theirs; without one found, it's made as any copy. With `side: party` and `played: true`, a double you play (Core's _Likeness_, the Grey Marches' _Double of mist_).
- `fights`: whether its copies fight (missing: they do). `fights: false` makes a **thing present that doesn't fight**: a chest, a trap, an altar, someone met who is no foe. It's among those present like any copy (its card in **Here**, `present.<template>`, `present.count`, `present.ids`, effects and actions aimed at it), but a [fight in turns](#fights) leaves it out (no turn, not on the foes' side), and `present.fighters` doesn't count it, so a system's fights and its _beset_ read `present.fighters.count` and a chest alone is no reason to fight. Actions aimed at one choose it among those here by a parameter (`chest: { from: present.ids, where: { 'characters[candidate].conditions': locked } }`) and change it (`'characters[params.chest].values.lock': '=0'`); its sheet's condition that `leaves` (_Opened_) takes it off once it's done with. A variant takes it from the template it's like; a roster character brought here keeps its template's.
- A copy is made once: later changes to the template don't touch copies already made. Its id is the template's (`wolf`, `wolf-2`, `wolf-3`), its name the template's, numbered from 1 when several come at once (_Wolf 1_, _Wolf 2_; one alone is _Wolf_), or rolled on `names`.
- A [sheet](#sheets) condition with `leaves: true` takes a copy off those present as soon as it has it: one that holds by itself (`down` with `when: { self.values.health: { lte: 0 } }`) or one an effect sets (`routed`).
- As a copy leaves those present (by such a condition, taken away by an effect, `present.foe: -1`, or left behind; not when the player takes it off), the moment `present.leave` comes, with it acting (`acting.*`), read as it was when it left: an action `on: present.leave` (or a check `at:`) searches what it carried, its condition saying how it went (`when: { acting.conditions: down }`), its tags and `acting.template` who it was. Core's _Search the fallen_, the Grey Marches' _Strip the fallen_.
- Tables, conditions and effects reach them as `present.*` and `characters.<id>.*`: [What tables see](04-what-tables-see.md#those-present-present), [Syntax](09-syntax.md#changing-the-party-effects).
- A template whose sheet isn't found is a problem; values and conditions its sheet doesn't declare, and items no catalogue of the system has, are warnings.
- A pack a map or campaign adds brings its bestiaries too, after the system's own.
- Translated keyed `bestiary/<id>`, by template (`templates: { wolf: { name: Lobo } }`).

## Places

Templates of points of interest that a system's results make on the party's cell (`places:` in its [system](#systems), a list: as many as it wants): ruins, shrines, camps, lairs. An effect `place.pois.<place>: 1` makes one there; on a map in the Map app it's written into the map as a point of interest that remembers what it was made from (**Made from**), with the template's tags added to its cell, as discovery writes what it finds; in a trip without a map (the Travel app) the journal notes it.

```yaml
kind: places
id: sites
name: Sites
places:
  ruins:
    name: Ruins
    description: '{{result}}' # the text of the result that makes it
    icon: game:castle-ruins # an icon of the map's
    tags: [ruins] # given to its cell: rules read them (place.tags: ruins)
  camp:
    name: Camp
    description: A camp of {{1d6+2}} travellers # rolled as it's made
    icon: game:campfire
    tags: [camp]
    fields: { fires: '{{1d3}}', kind: travellers } # the point of interest's fields
```

- Each place, by an id effects name it with (no dots): `name` (required), `description`, `icon` (a map icon's id, `game:<name>`, as Map's icon picker lists them), `tags` and `fields`.
- `description` and the `fields`' values may hold `{{…}}`: read from the result that makes the place (`{{result}}`, its `set` values, the trip's facts) and rolled (`{{1d6}}`), once, as it's made.
- `tags` go on the **cell**, not the point of interest: they're what conditions read (`place.tags: shrine`), as discovery's `set: { tags }`. Its `fields` stay on the point of interest, read on its cell as `place.poi.<field>`.
- A place is made once: later changes to its template don't touch places already made, and on the map it's yours to edit or remove like any other point of interest.
- Results make them with an effect: an entry's `effects: { place.pois.ruins: 1 }`, an action's step, a deck's card, or **discovery**'s contents (`discover.contents`), whose entry then makes the place instead of a plain point of interest from its text ([Discovering the map](../oracle/07-connecting.md#7-discovering-the-map)). The number says how many (`2`, `'{{1d2}}'`); a place nobody's catalogue has makes nothing, and the journal says so.
- A pack a map or campaign adds brings its catalogues of places too, after the system's own.
- Translated keyed `places/<id>`, by place (`places: { ruins: { name: Ruinas } }`).

## Pieces

Shapes of cells drawn in text, laid on empty cells as the party comes to them (`pieces:` in its [system](#systems), a list). What each part does, in plain words: [Pieces](../packs/25-pieces.md).

```yaml
kind: pieces
id: deep
name: The deep ways
grid: square # or hex: rows half a cell apart, marks two characters from each other
marks: # what each mark lays; a space lays nothing
  '.': stone-floor
pieces:
  passage:
    name: Passage
    cells: |
      A
      .
      .
      B
    exits: # each letter stands on the cell beyond the piece, next to one of its cells
      A: { kind: door, entry: true } # entry: it may be the way in (none says: any)
      B: { kind: door, tags: [narrow] }
  stairs:
    name: Stairs down
    cells: |
      A
      .
      B
    exits:
      A: { kind: door }
      B: { kind: way-in, newMap: { name: The deeper ways } } # a map of its own, made as it's laid
  crypt:
    name: Crypt
    room: true # played as one place
    tags: [crypt] # on its cells: place.tags
    fields: { danger: 2 } # on its cells or its room: place.danger
    contents: table.crypt-contents # rolled on coming in, instead of discover.contents
    turn: false # laid as drawn (by default it may be turned and mirrored)
    cells: |2
       A
      ...
      ...
    exits:
      A: { kind: door }
```

- `marks` and `cells` are required. A drawing's upper-case letters are exits and all must be declared under `exits`, each with its `kind` of connection; a letter must stand next to exactly one cell of the piece, which gives its direction.
- A first line that starts further in than the next needs `|2` after `cells:`, so YAML keeps its spaces.
- A piece with no exits is laid from any side.
- `exits` take `name`, `tags` and `fields` too: `C: { kind: hidden-path, fields: { state: hidden } }` is a way a check finds, and `B: { kind: door, fields: { state: barred } }` a door laid shut, kept so by its kind's `passable` until an action changes its state. Dice in a value are rolled as the piece is laid, each exit its own roll, kept on the map: `fields: { state: barred, bar: '{{1d3}}' }`.
- `exits:` beside `pieces:` (the catalogue's own) says what every exit of a kind has, unless the exit says otherwise: `exits: { door: { fields: { lock: '{{min(max(1d20 - 11, 0), 1)}}' } } }` rolls a lock for every door laid; an exit's own `fields` win a key they share.
- `newMap: true` (or `newMap: { name: … }`, the new map's name, translated like other texts): the exit leads into a map of its own, made when the piece is laid: a blank [sub-map](../map/13-sub-maps.md) drawn like the map, hanging from the piece's cell beside the letter, its way of the exit's `kind`; unnamed, it's called after the map above. It's never the way in, and leaves no connection beyond. [Pieces](../packs/25-pieces.md#an-exit-into-a-new-map).
- Bound as `discover.piece` in [bindings](#bindings): `piece: { resolve: table.next-piece, first: room, tries: 3, otherwise: dead-end, keepOpen: true }`, a table or deck whose results `set: { piece: <id> }`. `keepOpen` (`true`, or a condition on what the table sees, `{ pieces.total: { lt: 8 } }`, the map's own sheet too: `{ pieces.room: { lt: '{{map.values.rooms}}' } }`): while it holds, a piece that would leave no exit waiting anywhere on the map doesn't fit; `otherwise` is laid even so.
- Translated keyed `pieces/<id>`, by piece (`pieces: { passage: { name: Pasillo } }`).

## Factions

The powers of a system's world (`factions:` in its [system](#systems)): each a character of a [sheet](#sheets) (its values, conditions and relations) holding cells of a map, taking a turn on every **world turn**. In Map's World view they're brought onto a map, drawn and played ([Factions](../map/12-world.md#factions)).

```yaml
kind: factions
id: default
name: The powers of the realm
sheet: sheet.faction # the kind: sheet every faction is made with (this pack's, or pack/kind.id)
turn: table.faction-turn # what each one rolls on its turn: a table, oracle, generator or deck
every: 7 # days of the world clock between turns (absent or 0: only by hand)
factions:
  the-crown:
    name: The Crown
    color: '#c9a227' # its land on the map
    values: { strength: 4 } # starting values (the rest: the sheet's defaults)
    # Where it starts: every cell whose place holds this condition, on any map (a later
    # faction in the list takes a cell an earlier one wants).
    territory:
      any: [{ place.region: The Royal Vale }, { place.tags: royal-castle }]
  the-rebels:
    name: The Rebels
    color: '#8b1e1e'
    turn: core/table.faction-turn # a turn table of its own (here, Core's)
```

- A **turn table** sees the faction whose turn it is as `faction.*` (`faction.values.strength`, `faction.territory`: how many cells it holds, `faction.id`) and every faction as `factions.<id>.*`, besides the world clock's facts. Its entries' **effects** change the world: `faction.values.strength: 1`, `faction.conditions.at-war: true`, `factions.the-rebels.values.strength: -1` (another faction), `faction.territory: 1` (a cell more, from its border: nobody's land first, then a neighbour's) or `-1`, `world.clocks.the-siege: 1` (a [progress clock](#progress-clocks), by its id).
- Everywhere else (trips, hand rolls, discovery), `factions.<id>.*` and `place.faction` (the id of the faction that holds the cell) read them: [What tables see](04-what-tables-see.md). On a map with them, a trip's results change them too, and tick the world clock's progress clocks: `factions.fort-keld.values.reputation: 1`, `world.clocks.the-wyrm-wakes: 1` (the Grey Marches' toll and haunted lights).
- Translated keyed `factions/<id>`, by faction (`factions: { the-crown: { name: La Corona } }`). Core's `core/table.faction-turn` is a turn table for any game (it grows, holds, schemes or loses ground).

## Progress clocks

The progress clocks a system's world starts with (`clocks:` in its [system](#systems)): segments that fill as something advances (a threat, a plan, a season of raids), each with what becomes of it once full. What happens when one fills is the [world's rules'](#the-world-s-rules). They come with the world clock when it starts (Map's World panel, the Campaign app) ([Progress clocks](../map/12-world.md#progress-clocks)); trips, tables and faction turns fill them with effects, and conditions read them.

```yaml
kind: clocks
id: default
name: Threats of the realm
clocks:
  the-siege: # its id: how rules name it (world.clocks.the-siege)
    name: The siege of the capital
    description: The rebels dig in around the walls.
    segments: 8 # any number from 1
    filled: 2 # already filled when the world clock starts (absent: none)
    then: reset # once full: keep (the default), it stays full; reset, it starts over; remove, it goes away
  the-reprisals:
    name: Reprisals
    segments: 4
```

- **Filled by effects**, anywhere effects go: a trip's results and actions, a table rolled by hand on a map, a faction's turn, a world reaction. `world.clocks.the-siege: 1` fills a segment, `-2` empties two, `'=0'` sets it (empty), `'{{1d3}}'` rolls. **Read by conditions** and tables: `world.clocks.the-siege: { gte: 8 }` (full), `{{world.clocks.the-siege}}` in a text.
- Rules name a declared clock by **its id**, whatever the player renames it on the map; a clock made by hand on the map is named by its name in lowercase with dashes (_The Wyrm wakes_ is `the-wyrm-wakes`).
- **When it fills**, once, it's the moment `world.clocks.<id>.full`: the world's reactions on it happen (words on the timeline, a table rolled, effects on clocks and factions), then it stays full, starts over empty or goes away, as `then` says. The trip going on hears it too ([Moments of the world](../oracle/07-connecting.md#5-your-own-travel-system)).
- Translated keyed `clocks/<id>`, by clock (`clocks: { the-siege: { name: El asedio } }`). Core's `core/clocks.threat` is a clock for any game: the threat grows and starts over once full; Core's `core/world.threat` makes it strike with one of Core's twists.
- Pack format 8 wrote what happens when it fills in the clock (`onFull`); since format 9 it's a world reaction.

## The world's rules

What a system's world does by itself (`world:` in its [system](#systems)), with or without a trip going on: reactions written as a trip's actions are, each with the moments it comes at, its conditions and its steps. Played wherever the world moves (Map's World panel, the Campaign app, time moving under a trip). In the Packs app: its **World** tab ([World](../packs/11-world.md)). Every moment and the order they are played in: [What reacts to what](11-what-reacts-to-what.md).

```yaml
kind: world
id: default
name: How the realm moves
reactions:
  the-capital-falls: # its id: how another reaction brings it (world.reactions.the-capital-falls)
    name: The capital falls
    on: world.clocks.the-siege.full # as a clock fills
    do:
      - say: The capital falls. # a line on the timeline
      - roll: table.the-fall # a table, oracle, generator or deck: its text on the timeline, its effects applied
      - effects: { factions.the-crown.territory: -1, world.clocks.the-reprisals: 2 }
  news:
    on: world.turn # after every world turn
    do:
      - say: 'News of the realm (the siege: {{world.clocks.the-siege}}).'
  the-crown-breaks:
    on: { when: { factions.the-crown.values.strength: { lte: 0 } } } # once, as it turns true
    unless: { world.events: truce-day } # only while this doesn't hold (`when:` too)
    do:
      - effects: { factions.the-rebels.values.strength: 1 }
      - do: world.turn # a world turn at once
        when: { factions.the-rebels.conditions: at-war } # this step only while this holds
      - do: world.reactions.news # another reaction (with its own conditions)
  the-bridge:
    on: { when: { factions.the-crown.values.strength: { lte: 0 } } }
    params: # what it may ask the player
      who:
        name: Who takes the bridge?
        choices: [{ id: rebels, name: The Rebels }, { id: nobody, name: Nobody }]
    do:
      - pause: The bridge stands empty. # the world waits for Go on (or `pause: true`)
      - ask: params.who # the world waits for a choice
      - when: { params.who: rebels } # later steps read the answer
        effects: { factions.the-rebels.territory: 1 }
```

- **Moments** (`on:`, one or a list): `world.turn` (after every world turn), `world.clocks.<id>.full` (a clock filling, by its declared id or its name as an id), or a condition `{ when, unless }` on what the world shows (`world.clocks.*`, `world.events`, `factions.<id>.*`, `time.*`), coming once as it turns true and again only after it stopped holding.
- **Steps** (`do:`, in order, each one thing, each with its own `when` / `unless`): `say` (with `{{…}}`), `roll`, `effects` (clocks and factions; a faction's `territory` changes land on the map being played), `do` (`world.reactions.<id>` or `world.turn`), `pause` (`true` or a text: the world waits for **Go on**) and `ask` (`params.<id>`, one of the reaction's `params`, each with `name`, `description` and `choices` as an action's, without a `default`: the world waits for a choice, and later steps read it as `params.<id>`). A trip's steps (`time`, `travel.*`, `set`, `wait`, `with`) are refused: the world has no party.
- **Waiting**: a `pause` or an `ask` stops the world; the campaign keeps what waits and what was left (`waiting`), and nothing moves the world until the player answers; then what was left goes on, in order (the reaction's other steps, the moment's other reactions, a full clock's `then`, the turns that came due, the days still to move). A trip that skips pauses passes the world's too.
- **Order**: after anything that changes the world, its moments in the order they happened (each one's reactions in the order declared), then the conditions, checked again until nothing new turns true; moving time over several days looks at each day's start. The campaign keeps which conditions held (a campaign that kept nothing takes what holds as seen).
- **Loops**: reactions bringing each other through named moments or `do:` (a reaction on `world.turn` doing `world.turn`, two clocks' reactions filling each other) are refused when the pack loads; those that conditions make stop after 10 in a row, with a line on the timeline.
- Translated keyed `world/<id>`, by reaction, its steps by their `id` (`reactions: { the-capital-falls: { name: Cae la capital, do: { falls: { say: Cae la capital. } } } }`, with `id: falls` on the step: `say` and `pause`), its questions by theirs (`params: { who: { name: ¿Quién toma el puente?, choices: { rebels: Los rebeldes } } }`).

## Systems

A system names, in one place, what a game played with it uses: its travel rules, bindings, calendar, weather models, land models, sheets, item catalogues, bestiaries, places, factions, progress clocks and world rules, and the packs whose tables, oracles and decks it brings along. A campaign is played with one system, shared by its maps and trips: chosen for a Map map's campaign in **Map settings → Campaign → System** (its trips, its World panel's calendar and its Oracle panel use what the system brings), and by a trip in the Travel app on the system's page (a trip keeps the system it started with); both list them by name.

```yaml
kind: system
id: default
name: The Grey Marches
description: A haunted frontier, travelled on foot, on horseback or by cart.
travel: travel-rules.default # its travel rules (kind: travel-rules, id: default)
bindings: bindings.default # its bindings
calendar: calendar.marcher-reckoning # its calendar
sheet: sheet.companion # its characters' sheet
partySheet: sheet.company # the party's own sheet
mapSheet: sheet.this-place # each map's own sheet
placeSheet: sheet.place # each place's own sheet
factions: factions.default # the powers of its world
clocks: clocks.default # the progress clocks its world starts with
world: world.default # what its world does by itself
items: [items.gear] # what its characters may carry (item catalogues)
bestiary: [bestiary.marches] # the templates its results make copies of
places: [places.default] # the places its results make on the party's cell
pieces: [pieces.deep-barrows] # the pieces its maps may grow with
weather: [weather.sky] # the weather models its bindings may use
land: [land.default] # its land models: discovery's and Generate's
packs: [core] # packs whose tables it brings
maps: [maps/grey-marches.otd.json] # example maps, files of this pack
startMaps: [maps/unmapped-march.otd.json] # the maps new ones start from, files of this pack
style: core/parchment # the map style its new blank maps start in
```

- Every part is optional. Without `travel`, the system doesn't travel (Play and Travel say so; its world, oracle and factions still play), and any system can name Core's, `travel: core/travel-rules.default`, the **Generic rules** (with `calendar: core/calendar.default`, whose parts of the day they name, and `bindings: core/bindings.default` with `weather: [core/weather.default]`, which roll their weather check); without `bindings`, no table answers its checks (they're only written in the journal, and stop the trip only with `pause: true`) and the party has no stats; without `calendar`, the default one; without `weather`, its bindings can't name a weather model; without `land`, it has no land model to discover or generate with; without `clocks`, its world starts with no progress clocks (they can still be made by hand); without `partySheet`, the party has no sheet of its own; without `mapSheet`, maps keep no values of their own; without `sheet`, its party is played as a whole; without `bestiary`, its results make no copies of templates; without `places`, they make no places from templates. Core's own system, `core`, is the one a map plays when it chooses none: [the Generic rules](../bundled/01-core.md#the-generic-rules).
- Each part is a definition of this pack, by its kind and id (`travel: travel-rules.default`), or of a pack it depends on (`travel: core/travel-rules.slow`, with `core` in its `dependencies`). `packs` lists dependencies too; the system's own pack is always included.
- **Its id:** a system with `id: default` is chosen by its pack's id (`grey-marches`), any other by pack and id (`grey-marches/winter`). A pack may declare several, e.g. the same land in summer and in winter with other travel rules.
- `name` and `description` are what players read (the name is the pack's when missing); translate them in `locales/<language>/` keyed `system/<id>`, like the other kinds.
- `maps` lists **example maps** to play the system on: map files (`.otd.json`, what Map's **Save** writes) kept in this pack, by their path in it (usually a `maps/` folder). Map offers them under **Maps → Example maps**, and the system's **Overview** in the Packs app adds and removes them. Example maps whose files name the same campaign (`campaign` in the file) open in one campaign, sharing its world clock and factions: the Grey Marches' two maps. Map files in a pack aren't definitions: nothing else reads them.
- `startMaps` lists the **maps it's played on**, files of this pack likewise: each new map is a copy of one (what's drawn, its grid, scale, palette, style and how it's discovered), with ids and a campaign of its own, no map above it and no trip. Map lists them in **New map → Start from**; the first is offered as the system is chosen on an empty map, in Travel (**Play on a map**) and in Campaign's **New map in this campaign**. A file may be in both lists.
- **Older packs** that have travel rules but no `kind: system` keep working: they're a system named after the pack, with its travel rules, bindings and calendar, and every pack's weather and land models. Once a pack declares a system, only what it declares counts.
- A system travels as a whole: the Packs app's **Overview → Export as .zip** writes its pack with every pack it needs (the ones in `packs`, those its parts come from and their dependencies), and **Import a system (.zip)…** reads it back ([Taking it elsewhere](../packs/04-overview.md#taking-it-elsewhere)).

The Packs app writes one for every new system, edits it in the system's **Overview**, and declares an older pack's (**Declare it**). The Grey Marches declare theirs in `system.yaml`.

### Fights

A system whose fights go in turns, or in no turns at all on a stage of their own, says how with `encounter:` (absent: fights are played as a whole, with actions on [those present](#bestiaries)). It's an excerpt of a `kind: system`:

```yaml
encounter: # (in a kind: system, beside travel, sheet…)
  # Who acts first: by side, the party's or the foes' (`first`, the party if missing)…
  order: { by: side, first: party }
  # …or each one in the order of what it rolls, highest first: one value for all, or one
  # for each side (`acting.*` is the one rolling).
  # order: { by: participant, value: { party: '{{1d6 + acting.values.stealth}}', foes: '{{1d6 + acting.values.harm}}' } }
  # …read again as each round begins (`each: round`), once its moment is done: a stance chosen orders it.
  # order: { by: participant, value: '{{acting.values.stance}}', each: round }
  # …or no turns at all: the player acts whenever (see below).
  # order: { by: none }
  actions: [actions.strike, actions.shout, actions.fall-back] # what a member does on its turn
  free: { actions: [actions.shout], most: 1 } # those of them that don't end the turn, so many a round
  foes: table.foe-turn # what a foe does on its turn, unless its template says
  aim: party.members.random # whom a foe's turn goes for, chosen before it rolls
  aimWhere: { not: { 'characters[candidate].conditions': hidden } } # whom a turn may go for, each read as candidate
  allies: table.ally-turn # what one of the party's allies does on its turn, unless its template says
  alliesAim: present.fighters.spread # whom an ally's turn goes for, chosen before it rolls
  minutes: 1 # a round's length (absent: no time passes)
  ends: { present.fighters.count: 0 } # when it ends by itself, read after every turn: no foe left
  standoff: { closes: [actions.rest] } # with foes here and no fight, what can't be done
  skip: { acting.conditions: stunned } # when a turn is lost, read as each one begins
  turns: '{{1 + max(acting.values.extra, 0)}}' # how many turns each one takes in a round
  whole: true # a party with no characters fights as a whole, by its own sheet (absent: it waits for one)
  position: [{ condition: in-control, tone: good }, { condition: bad-spot, tone: danger }] # where each one stands, shown on the stage
  tracks: { where: { item.tags: objective }, main: progress, glance: [rank] } # the party's cards that are what a fight is for, each a track on the stage
```

- **It starts and ends by an effect**: `encounter: start` (an action's step, a check's or a table's result: _Fight_, an ambush) and `encounter: end` (_Fall back_, a parley). It ends by itself when `ends` holds, or when nobody is left on one side. The player can also start one by hand (**Start a fight**, with those present, in a system with no action of its own that does) or end it (**End the fight**), on the fight's stage in Travel, Map's Play and Campaign's scenes (a fight without a trip). Packs' **Overview** writes `encounter:` with a form.
- **Who takes part**: the party's members, its allies here that fight (copies of a template with `side: party`, [Bestiaries](#bestiaries); not one with `fights: false`), and those present at the party's place that fight (not those whose template says `fights: false`: a chest, a traveller). A party with no characters fights only if the system says so with `whole: true`, as a whole, by its own sheet (the foes' tables then hit what that sheet has: if a foe's blow takes `health`, the party's sheet needs one); without it, a fight asked for waits: nothing else goes on until a character joins the trip and fights it, or the player puts it aside (in a system with no characters' sheet there's nobody to wait for, and it doesn't start). Neither the Grey Marches nor Core say it: their fights are their characters'. Those who come during the fight join at the end of the next round; those who leave lose their turns.
- **Foes here and no fight going on** (a fight put aside, foes still weighing the party up): `standoff` says which of the system's actions wait meanwhile. Either the ones it closes, `standoff: { closes: [actions.camp] }`, or the only ones it leaves open, `standoff: { allows: [actions.fight, actions.march] }` (then every other button waits, the fight's own actions too, so nobody strikes out of turn). It holds while anyone who fights is here, unless its `when` says otherwise (`when: { present.conditions: hostile }`). It never stops the party walking on, nor what the system does by itself (`on:`), nor an item's **Use**. To have foes left behind attack as the party comes back, write an action of the moment: `on: trip.place-enter`, `when: { present.fighters.count: { gte: 1 }, trip.visits: { gte: 2 } }`, `encounter: start`.
- **The order** is read once, after the moment `encounter.start`: its actions may say which side goes first with an effect, `encounter.first: foes` (an ambush), over `first`. By participant, ties go to the party's side, and a side said first with `encounter.first` acts whole before the other, each in the order it rolled. With `each: round` it's read again as every round begins, once that round's moment (`encounter.round`) is done and what its actions asked is answered: what they did orders that round (a stance each one chose, a speed spent), and what's rolled is rolled anew. The Grey Marches roll it anew each round; The One Ring orders each round by the stance each hero chose.
- **A turn of the party's** waits for the player: whoever's turn it is is the one acting (`acting.*`), and only the actions in `actions` are open (with their own `when`, `needs` and `ask`); travelling and the rest wait until the fight is over. Taking one ends the turn once it's done. Outside a fight, those actions are as open as their `when` says: write `when: { encounter.round: { gte: 1 } }` for one only in fights.
- **Free actions**: those of `actions` that `free.actions` lists don't end the turn: whoever takes one goes on and takes another (a shout, a potion off the belt, then the blow). `free.most` says how many each member may take in a round, all of them together: a number, or one worked out (`'{{1 + max(acting.values.quickness, 0)}}'`), read acting as whoever's turn it is; absent, any number. With no more left, they're closed until the next round. A fight whose `ends` holds after one (the last foe fell to it) ends there. Core's _Dig deep_ and the Grey Marches' _Shout one down_ and _Shake it off_ are free.
- **What follows a turn**: an action with `follows:` (one of the fight's actions, `follows: actions.strike`) is offered right after it, as whoever took it, beside what it did, and takes no turn: the fight goes on without it (the next turn, or **Next** before a foe's), and it stays open until the player does anything else. It isn't listed in `actions`. Core's _Follow through_, the Grey Marches' _Drive it home_ ([Connecting](../oracle/07-connecting.md)).
- **Several turns a round**: `turns` is read acting as each one as a round begins (a value of its own, `acting.values.extra`, missing for those without it: `max(…, 0)` makes it 0); that one then takes that many turns in a row, each a turn of its own (its moment, its table, what lasts its turns counting down), and the fight's stage lists each. Absent: one each.
- **Another turn at once**: an effect, `encounter.next: acting` (or somebody's id, `encounter.next: '{{params.foe}}'`), gives one in the fight another turn right after the one going on, of its own (its moment, its table), that round alone. Core's _Press on_, the Grey Marches' _Seize the moment_.
- **Whom a turn may go for**: `aimWhere` is read for each one a turn might go for (a foe's `aim`, an ally's `alliesAim`) as `candidate`, the one whose turn it is acting; one it doesn't hold for (hidden, fallen) is passed over for the next. With nobody left, the turn goes for no one: `encounter.target` is missing, and `skip: { acting.side: foes, encounter.target: { exists: false } }` makes such a turn lost. Core and the Grey Marches leave the fallen alone.
- **A question on a foe's turn**: an action `on: encounter.turn` may `ask` the player something (do you spare it? whom does it spread to?); the foe's turn waits for the answer, then goes on. The Grey Marches' _Mercy_.
- **A turn lost**: as each turn begins, `skip` is read acting as whoever's turn it is; while it holds, that turn passes by itself (the journal says _Kael loses the turn_): no table is rolled for a foe, and a member's turn doesn't wait for the player. The moment `encounter.turn` still comes (what happens on every turn, bleeding, still happens). It's read before what was given until that one's turn counts down, so a condition with `lasts: turns` given `1` loses exactly one turn: _Taken by surprise_, Core's _Staggered_ foe, the Grey Marches' companion _Dragged down_ by a wolf.
- **A foe's turn** goes by itself: the actions `on: encounter.turn` happen, with `acting.*` the foe (`when: { encounter.side: foes }`); then, if it's still there, its table is rolled acting as it: its template's `actions` ([Bestiaries](#bestiaries)), else the system's `foes`; then the next turn comes. A result aims at someone with `set: { target: … }`, and its effects name them as `characters[target]`:

```yaml
kind: table
id: wolf-turn
roll: 1d6
entries:
  - { range: 1-2, result: '{{acting.name}} circles, snarling' }
  - range: 3-6
    set: { target: party.members.lowest.values.health } # the most hurt of them
    result: '{{acting.name}} goes for the weakest of you'
    effects: { 'characters[target].values.health': '-{{acting.values.bite}}' }
```

`target` takes a member's id, or one of the short forms: `party.members.random` (one of them, rolled), `party.members.all` (each of them: the result is played once for each, a line of the journal each, as below), `party.members.lowest.values.<id>` and `party.members.highest.values.<id>` (the one with the least or the most of a value, the first on a tie; the value itself is read as `party.lowest.values.<id>` / `party.highest.values.<id>`, and among those present as `present.lowest.values.<id>` / `present.highest.values.<id>`, see [What tables see](04-what-tables-see.md)). A party played as a whole (no members) is aimed at itself, through its party sheet (`characters[target]` is the party's sheet, so `characters[target].values.health` changes the party's `health`, if its sheet has one); with no party sheet either, nobody is aimed at, and those effects do nothing.

A result that sets `target` has its effects read once whoever it aims at is known, so they can read that one (`'-{{max(1d3 - characters[target].values.armour, 0)}}'`: 1d3 less the armour they wear), and their dice are rolled then, for each one aimed at: with `party.members.all`, each of the party takes their own roll. The Grey Marches' restless dead (_The restless dead's turn_) and Core's sweep (_A foe's turn_) show it.

- **More short forms**, for `target`, `aim` and `alliesAim`, over four groups: `party.members` (the party's members), `party.fighters` (its members, then its allies here that fight), `party.allies` (those allies alone: a blow gone astray) and `present.fighters` (those here that fight the party: not things, nor its allies), each `.random`, `.lowest.values.<id>`, `.highest.values.<id>` or `.spread`. **Spread** is one each: the first foe in the fight's order goes for the first of the party's side (its members first, then its allies), the second for the second, and so on; foes left over go for the members, round again (`party.fighters.spread`). From the other side, `present.fighters.spread` sends each of the party's side at the foe in its own place among them, or the next one standing if that one fell: with Kael, Mara and a hound against three wolves, wolf 1 goes for Kael, wolf 2 for Mara, wolf 3 for the hound, and the hound for wolf 3.
- **Whom a foe goes for, before it rolls** (`aim`): one of the party chosen as each foe's turn begins, by one of the short forms above that names one (`party.members.random`, `party.members.lowest.values.<id>`, `party.fighters.spread`…; never `party.members.all`). Its table, and every table or generator it leads to, read that one as `encounter.target`, so what it rolls can depend on them before the dice: `roll: '1d6 - {{characters[encounter.target].values.armour}}'` (their armour takes the roll down), a defence read in a generator's field, a resistance check under their own value; its effects name them as `characters[encounter.target]`. The journal says it with the turn (_Grey wolf's turn, at Mara_). A row's own `set: { target: … }` still aims after the roll, and may aim at someone else. The Grey Marches' _A foe's turn_ and Core's blow show it.

- **The party's allies** (a template with `side: party`: a hound, a summoned creature, a hired sword) are on its side but play their own turns, as a foe's are: the actions `on: encounter.turn` happen with `acting.*` the ally, then its template's `actions` is rolled acting as it, else the system's `allies`. Whom it goes for, chosen as its turn begins, is `alliesAim` (a short form of `present.fighters`), read as `encounter.target`. Before an ally's turn, as before a foe's, the fight waits for **Next**. `encounter.side` is `party` on its turn; `acting.side: party` tells an ally from a member (who has no `side`) and from a foe (`acting.side: foes`). Core's hound and the Grey Marches' outrider of the Vale show it. A foe may **change sides** in the middle of a fight (an effect `'characters[params.foe].side': party`: charmed, bought, talked round): from then on it's an ally like any other, whatever its template says, and if it does so as its own turn begins, that turn goes for its old friends; a fight that ends with no foe left ends with the last one won over. `side: foes` turns an ally on the party. Core's _Win it over_, the Grey Marches' _Mercy_ and _An oath broken_.
- **Moments**: `encounter.start`, `encounter.round` (each round's start), `encounter.turn` (each turn's start), `encounter.end`, for actions' `on:` and checks' `at:`. Conditions read `encounter.round`, `encounter.turn` (whose turn: an id), `encounter.side` (`party` or `foes`) and `encounter.order` ([What tables see](04-what-tables-see.md#an-encounter-encounter)).
- The journal says each part: _A fight begins_, _Round 2_, _Mara's turn_ (a foe's with whom it goes for: _Bandit's turn, at Kael_), _The fight is over_.
- **No turns** (`order: { by: none }`), for a game where only the players roll and what the foes do comes from how those rolls come out (a miss, a weak hit): no rounds, no order and no **Next**. Whoever acts (the trip's **Acting**) takes any of `actions` whenever nothing waits, as often as they like, and anything else that isn't travelling stays open too (on the stage under **All moves**); only travelling and what moves the trip on wait for the fight's end. Foes never act by themselves, and no time passes but what the actions take. `ends` is read after anything done. The moments are only `encounter.start` and `encounter.end`; conditions read `encounter.round` (always 1) and `encounter.order`, never `encounter.turn` nor `encounter.side`. A fight in no turns has no `turns`, `minutes`, `skip`, `free`, `foes`, `aim`, `allies` nor `alliesAim` (refused). The journal says what each one does (_Kira: Strike_) and the stage tells each in one piece. Ironsworn plays its fights so.
- **Where each one stands** (`position`): conditions of the characters' sheet, each with an optional tone (`good`, `warning`, `danger`, `accent`); the first a character has is its position, shown on the stage (at the top for whoever acts, and on its card) in its tone, never again among its conditions. A condition that holds by itself while a fight goes on stands for those without another: `bad-spot: { when: { encounter: { exists: true }, not: { self.conditions: in-control } } }`. Ironsworn's _In control_ and _Foe in control_.
- **The fight's tracks** (`tracks`): the party's cards (items of its sheet) that are what a fight is fought for, each with a track, for a game where you fight for an objective rather than against a foe's health: `where`, which cards, a condition read for each card one of the party holds (`item.tags: objective`, `item.about`); `main`, the field drawn as its track (a field with `display: ticks` is counted in boxes, _3/10_); `glance`, fields said by name beside it (a rank). On the stage, a card about someone here (`item.about`, set by an effect: `acting.items.objective.newest.about: '{{params.foe}}'`, [Syntax](09-syntax.md)) is drawn on that one's card; one about nobody here (escaping, protecting someone) is a card of its own, dashed, among the foes'. The actions of the fight that ask for one of the acting one's cards (a parameter `from: acting.places.objectives.keys`) are taken on the card itself, given that card. The system's `ends` says when the fight is over (`{ not: { party.items.tags: objective } }`: no objective left). Starforged's combat objectives.

### Other kinds of scene

Besides its fight (`encounter:`), a system may declare other kinds of scene under `scenes:`, each by an id: a chase, a contest, a scene challenge, any stretch of play with turns (or none), actions of its own and its own end. Each is written like `encounter:` (`order`, `actions`, `free`, `foes`, `ends`, `minutes`, `skip`, `position`, `tracks`…, all but `standoff`, which is the fight's) and adds a `name` (what the stage and the journal call it, translated in the pack's overlays like any text: `scenes: { chase: { name: Una persecución } }`) and an optional `description`.

```yaml
kind: system
id: my-rules
name: My rules
travel: travel-rules.my-rules
scenes:
  chase:
    name: A chase
    order: { by: side, first: party }
    actions: [actions.sprint, actions.hide]
    foes: table.pursuit # what the pursuers do on their turn
    ends: { any: [{ party.values.lead: { gte: 3 } }, { party.values.lead: { lte: 0 } }] }
```

- **Started** by an effect naming it, `encounter: chase` (`encounter: start` is the fight; `encounter: end` ends whichever goes on). Only one scene goes on at a time: starting a fight from a chase's end (`encounter: start` in an action `on: encounter.chase.end`) turns one into the other.
- **Its moments** are its own: `encounter.chase.start`, `encounter.chase.round`, `encounter.chase.turn`, `encounter.chase.end`, so what a fight's end does (experience, loot) doesn't happen after a chase. A condition `until: encounter.end` still lapses as any scene ends.
- **Which one goes on**: conditions read `encounter.scene`, the scene's id (`fight` in a fight): `when: { encounter.scene: chase }` keeps an action to the chase, and the rest of `encounter.*` reads as in a fight.
- **The foes' turns**: in a scene with a `foes` table, it is rolled on every foe's turn before what the foe's own template does.
- Its ids can't be `fight`, `start`, `end`, `round`, `turn`, `first`, `next` or `scene`, which the syntax uses.
- The stage shows it like a fight, headed with its name (_A chase, round 2_); the journal says _It begins: A chase_ and _Over: A chase, in round 3_.

## Map styles

How a map is drawn, never what it holds: Map's **Map settings → Style** offers every loaded pack's styles, and the map names the one it's drawn in. Core brings seven: **Schematic** (flat colours and a glyph per terrain, every cell with its coordinates), the look of every map without a style; **Parchment** (ink on old paper) and **Painted** (colours that melt into each other, art lit and shaded) and **Relief** (Painted's ground with mountains, hills and trees as pictures); and, for maps with floor, **Classic dungeon** (white floor, black walls, the rock hatched) and **Cave** (rough walls, stippled rock); and, for towns, **Village** (cobbled streets, buildings under tiled roofs). Choosing a style **copies** some of its settings into the map (its names', regions', coordinates' and glyphs' settings), which you then change freely in Map settings and the Terrain panel; the rest (the grid's line, the paper, the ground, the art, the shores, the paths' look, the floors, the walls, the roofs and how connections are drawn) is read from the style while the map is drawn, so a change to the style shows at once.

```yaml
kind: style
id: ink
name: Ink
description: A faint grid, no coordinates, trees and hills in ink.
grid: { color: '#3a2a1a', opacity: 0.15, coords: false } # the grid's line; cells' coordinates shown?
glyphs: 0 # terrains' glyphs, 0 (hidden) to 1
paper: '#efe3c4' # cells nothing is painted on
ground: { wash: 0.6, blend: 0.2, ragged: 0.3, grain: 0.3 }
texture: { image: my-art/paper.webp, opacity: 0.4, scale: 4 } # an image of a pack over the map
art:
  mode: ink # or painted
  ink: '#3b2a1a'
  terrains: # by terrain id: the painter that draws it, or images
    forest: conifers
    dense-forest: { painter: forest, density: 1.3 }
    hills: { painter: hills, size: 1.2 }
    mountains: { images: [my-art/mountain-1.svg, my-art/mountain-2.svg], size: 1.3 } # one a cell
    woods: { images: my-art/tree.png, count: 3, color: '#556b2f' } # three a cell, tinted
shores: { lines: 3, color: '#3b2a1a' }
paths: { wobble: 0.5, river: { color: '#3d6f96', width: 0.15 } }
floors: { color: '#ffffff', wash: 1, grid: 0.25 } # floor: white flagstones with a faint grid
walls: { color: '#1b1b1b', width: 0.14, outside: hatch, band: 0.4 } # the rock beyond hatched
roofs: { kind: none } # no roofs: floor and walls always seen (a town's: tiles, slate or thatch)
connections: # by the kind of connection or way, as the system names it
  door: door # a door in its wall
  ford: { symbol: ford, line: dashed, color: '#3d6f96' }
  way-in: stair # a way into or out of a sub-map, drawn as a stair on its cell
captions: # how each kind of name is drawn
  hexNames: { font: cinzel, size: 0.9 }
  regionNames: { font: cinzel, italic: false, color: '#5a3a1a', halo: true, haloColor: '#f4eedd' }
  tokenNames: { show: false } # not shown at all
regions: { fill: 0.08, border: 0.05, dashed: true, borderOpacity: 0.6 }
```

- Every key may be left out: what a style leaves out is the Schematic style's.
- `grid`: `color` (`#rrggbb`), `opacity` (0 to 1) and `coords` (`true` / `false`: the map's **Coordinates**).
- `paper`: the colour of cells nothing is painted on, and of the sheet under a map whose borders wander or blend.
- `ground`, each from 0 to 1: `wash` mixes each terrain's colour towards the paper's (0 as painted, `0.6` a light wash); `blend` softens the borders between terrains; `ragged` makes them wander off the cells' edges (the same way on both sides, so they never open a gap); `grain` lays the paper's grain over it all.
- `art`: what is drawn on each terrain's cells. `mode`: `ink` (lines over the terrain's colour) or `painted` (shapes lit on one side and shaded on the other); `ink`: the lines' colour; `terrains`: by terrain id, a **painter** (`forest: conifers`) or a painter with `density` (how many, 1 the usual, 0 to 3), `size` (how big, 0 to 3) and `color` (its own, instead of the terrain's). A terrain not named has no art. The painters: `grass`, `farmland`, `conifers`, `broadleaf`, `forest` (both kinds of tree, packed), `reeds`, `hills`, `mountains`, `peaks` (snow on top), `volcano`, `dunes`, `rocks`, `waves`, `cobbles` (rounded stones in rows, a paved street), `dots`. Or **images** of a pack instead of a painter: `images` (one, or a list: each cell takes one of them, always the same for that cell), named by the pack's id and the image's path in it (`my-art/hill.svg`, see [File formats → Images](02-file-formats.md#packs)), with `count` (how many a cell shows, 1 to 12, spread over it), `size` (1 about a cell wide) and `color` (a tint: the image's colours multiplied by it); a terrain has a painter or images, not both. Each cell's drawing is its own, and the same every time. An image no loaded pack has is a problem of the style, and nothing is drawn in its place.
- `texture`: an image of a pack laid over the whole map, repeated, and blended into it (multiplied: its light parts leave the map as it is, its dark ones darken it): a paper's, a canvas's or a parchment's texture. `image` (by its full name, as the art's), `opacity` (0 to 1, `0.5` the usual) and `scale` (how many cells wide a repeat is, above 0 up to 40, `4` the usual). An image that repeats without seams looks best.
- `shores`: where water (a terrain with **Water**) meets land, on the water's side: `lines` (0 to 5 lines along the shore, fainter further out; in `ink` mode, the coast inked too), `color` and `band` (0 to 1: a pale band of shallows).
- `paths`: `wobble` (0 to 1: roads, trails and rivers drawn by hand) and, for `river`, `road` and `trail`, their `color` and `width` (in cells).
- `floors`: cells of a terrain marked **Floor** (rooms, corridors): `color`, `wash` (0 to 1: how far the terrains' own colours give way to it, `1` all the floor's colour; water keeps its own) and `grid` (0 to 1: a grid drawn on floor alone, in the grid's colour; a style may hide the grid elsewhere with `grid.opacity: 0`).
- `walls`: the walls round floor and the ones drawn by hand: `color`, `width` (in cells, up to `0.5`), `outside` (what is drawn beyond them, on the side away from the floor: `none`, `hatch` (clusters of short strokes, as old modules draw rock), `shadow` (a shade fading away) or `stipple` (dots thick by the wall and thinning out, a cave's rock)) and `band` (0 to 1: how deep, in cells). Nothing is drawn on floor (the next room) or off the map. With `ground.ragged`, walls follow the same wandering edges: a cave.
- `roofs`: buildings seen from outside (a **building** is floor cells joined side by side, two houses wall to wall being two when each is its own room, a region played as one place): `kind` (`tiles`, `slate`, `thatch`, `plain`, or `none`, the usual: no roofs), `color` and `shadow` (0 to 1: the shadow a building casts). A gable over each rectangle of a building, its ridge along the longer side. A building opens (its floor and walls, inner doors, rooms' names, icons, cells' names, note markers and tokens seen) while the party stands in it or one of its cells is selected; hiding Map's **Roofs** layer opens them all. Under a closed roof, what the building holds isn't drawn, and its tokens can't be clicked.
- `connections`: by the kind of a [connection](../map/04-roads-and-rivers.md#connections) or a [way between maps](../map/13-sub-maps.md) (its id, as the system names it: `door`, `ford`, `way-in`), how it's drawn: a `symbol` alone (`door: door`) or with `line` and `color`. The symbols: `diamond` (a connection's usual look, in the middle of its line), `door` (a leaf in its wall, the wall going on to it), `arch` (an opening between two jambs), `bridge`, `ford` (stepping stones), `stair`, `ladder`, `mouth` (a cave's), `badge` (a way's usual look: a disc with an arrow down in, or up out) and `none`. `line`: `dashed` (the usual with a diamond), `solid` or `none` (the usual with any other symbol). A connection's symbol sits on the side its two cells share (a door in its wall), or midway between far places; a way's on its cell. `color`: absent, the art's ink (a diamond's usual purple). A kind the style doesn't name keeps the usual looks.
- `captions`, by kind (`hexNames`, `regionNames`, `tokenNames`): `show`, `font` (`fell`, `cinzel` or `sans`), `size` (1 the usual), `color` (absent: automatic), `italic`, `halo` and `haloColor`, as **Map settings → Map texts**.
- `regions`: `fill` and `borderOpacity` (0 to 1), `border` (in cells' sizes, 0 for none) and `dashed`, as **Map settings → Regions**.
- A map whose style isn't loaded is drawn in the Schematic one, and keeps naming its own.
- Edited in forms in the Packs app ([Map styles](../packs/21-map-styles.md)) and beside the map in **Map settings → Style → Edit**; **Make a copy** there makes a style of yours (in the pack `my-styles`) from a bundled one.
- Translated keyed `style/<id>` (`name`, `description`).
