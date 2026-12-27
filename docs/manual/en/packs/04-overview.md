# Overview

The **Overview** tab is the system's own definition (`kind: system`, in `system.yaml`): what it's called, what it plays with and what it brings. A system of an older pack (travel rules and no `kind: system`) shows **Declare it** instead: it writes `system.yaml` naming what the system uses today, and plays the same.

## Name and description

Its **Name** and **Description**, as every app shows them (in the interface's language: the pack's own, or its translation).

## Its parts

- **Travel rules**, **Bindings** and **Calendar**: the ones it plays with, each chosen among this pack's (by id) and its dependencies' (`core/default`), listed by name when they have one, the id quiet beside it (_The Royal Reckoning_ `royal-reckoning`). **Open** goes to the tab that edits them; **Create** makes new travel rules (a copy of the Generic ones, naming Core's calendar too when the system has none and depends on Core) or empty bindings and names them.
- **Weather models**: the ones its bindings can name (`weather: weather.highland-skies`), each with its name and id. They're edited in [Weather](13-weather.md).
- **Land models**: the ones Map's **Generate land** and discovery can use (`land: [land.default]`), each with its name and id. They're edited in [Land](14-land.md).
- **Characters' sheet**, **The party's sheet**, **Each map's sheet**, **Factions**, **Clocks** and **World rules**: one each, chosen like the calendar among this pack's and its dependencies', so a system can take another's; **Open** goes to its page. **Bestiaries** and **Catalogues of places**, like item catalogues, are lists you tick.
- **Item catalogues** (`items:`, a list): what its characters may carry; made, chosen and edited in [Items](08-items.md), whose **New catalogue** adds one here.
- **Bestiaries** (`bestiary:`, a list): the creatures and kinds of people it can make; made, chosen and edited in [Bestiary](19-bestiary.md), whose **New bestiary** adds one here.
- **Catalogues of places** (`places:`, a list): the places its results can make on the party's cell; made, chosen and edited in [Places](20-places.md), whose **New catalogue of places** adds one here.
- **Catalogues of pieces** (`pieces:`, a list): the shapes its maps may grow with; made, chosen and edited in [Pieces](25-pieces.md).
- **Its maps' style** (`style:`): the [map style](21-map-styles.md) a new blank map of the system starts in, and a blank sub-map under one of its maps.

## Fights

**Its fights are played on a stage of their own**, ticked, writes `encounter:` in the system: a fight is played turn by turn, or in no turns, on a stage over the trip ([A fight in turns](../travel/02-playing.md#characters)). Unticked, fights are played as a whole, with the actions and tables that tell them. **A party without characters fights as a whole**, ticked, lets a trip with no characters fight by the party's own sheet; unticked, a fight waits until such a trip has a character, or the player puts it aside. **With foes here and no fight** says what can't be done while foes are in sight and nobody is fighting. The YAML: [Fights in turns](../technical/07-kinds.md#systems).

- **Who acts first**: **By side**, one side then the other (**The side that goes first**: the party, or the foes; an effect of `encounter.start` can say otherwise, after an initiative roll), or **Each one by what it rolls**, once as the fight begins, highest first: one roll for all (`{{acting.values.agility + 1d6}}`), or **One for each side**; with **Again each round** ticked, it's read anew as every round begins, once that round's moment is done, so what its actions did orders the round (a stance each one chose, a fresh roll). Or **No turns**: no rounds and no order, the player acting whenever with any of the fight's actions open now, for a game where only the players roll ([A fight in no turns](../travel/02-playing.md#characters)); what only turns have (a foe's turn, aims, minutes, free actions, a turn lost) is then hidden.
- **A foe's turn**: what a foe does on its turn, a table rolled for it, acting as it, for the foes whose template has no **On its turn** of its own ([Bestiary](19-bestiary.md)); its results aim at one of the party with `set: { target: party.members.random }` (or at each of them, `party.members.all`) and name them as `characters[target]`. Empty: a foe's turn is only its moment.
- **A foe aims at**: whom a foe's turn goes for, chosen as it begins, before anything is rolled (`party.members.random`, or the one with the least or most of a value: `party.members.lowest.values.health`); its tables read that one as `encounter.target`, so a defence or an armour can count before the dice ([Kinds](../technical/07-kinds.md#systems)). Empty: nobody is chosen beforehand.
- **An ally's turn**: what one of the party's allies does on its turn (a template whose **Side** is the party's, [Bestiary](19-bestiary.md)), a table rolled for it, acting as it, for the allies whose template has no **On its turn** of its own. An ally's turns play by themselves, as a foe's do.
- **An ally aims at**: whom an ally's turn goes for, chosen as it begins: `present.fighters.random` (one of the foes), `present.fighters.lowest.values.health` (the most hurt), `present.fighters.spread` (the foe in its own place among them); read as `encounter.target`. A foe may go for the allies too: `party.fighters.random`, `party.fighters.spread` (one each, members first) in **A foe aims at**.
- **Minutes a round takes**: so lights burn down and clocks move during a fight; empty, no time passes.
- **What a member does on its turn**: the system's actions ticked, the only ones open in a fight; taking one ends the turn, unless **Free action** is ticked beside it: that one leaves the turn to whoever takes it (a shout, then a blow). **Free actions a round, at most** says how many each may take, all of them together (`1`, or a value: `{{1 + max(acting.values.quickness, 0)}}`); empty, any number. A target is a parameter whose choices are those present (`from: present.ids`), in [Rules](05-rules.md).
- **Ends when**: a condition read after every turn (`present.fighters.count: 0`, no foe left; a thing that doesn't fight, a chest, isn't counted); empty, only an action's `encounter: end` or the player end it.
- **Anyone goes for**: whom a turn may go for, a condition read for each one as `candidate` (`not: { characters[candidate].conditions: hidden }`); one it doesn't hold for is passed over. Empty: anyone.
- **A turn is lost when**: a condition read as each turn begins, acting as whoever's turn it is (`acting.conditions: stunned`); while it holds, that turn passes by itself, its moment still said. Empty: no turn is lost.
- **Where each one stands**: conditions of the characters' sheet, each with a tone (**Good**, **Warning**, **Danger**, **Accent**), **+ Position** for another; the first one a character has is shown on the fight's stage as where it stands (_In control_ in green, _Foe in control_ in red), never again among its conditions. A condition that holds by itself while a fight goes on can be the position of those without another ([Kinds](../technical/07-kinds.md#systems)). Empty: none shown.
- **Cards that are the fight's tracks**: ticked, the party's cards that are what a fight is fought for (an objective), each with a track: **Which cards** (a condition on each card, `item.tags: objective`), **Its track** (the field drawn, a progress track counted in boxes) and **Said beside it** (a rank). On the stage each is drawn on the card of the foe it's about, else as a card of its own, dashed, with the moves that take one of those cards on it ([Kinds](../technical/07-kinds.md#systems)). Unticked: none shown.

## Other kinds of scene

**Other kinds of scene** (`scenes:`) are scenes the system plays on the fight's stage besides its fights: a chase, a contest, a scene challenge. **+ Kind of scene** adds one, a folded card with its name and how many actions it has; unfolded, its **Id** (what effects and conditions call it: `encounter: chase` starts it, `encounter.scene: chase` holds while it goes on, `on: encounter.chase.end` is taken when it's over; not `fight`, `start`, `end`, `round`, `turn`, `first`, `next` or `scene`), its **Name** (what the stage and the journal call it, translated as every text of the system), and the same fields a fight has (above), but for the standoff. Its moments are its own, so what follows a fight never follows it ([Other kinds of scene](../technical/07-kinds.md#systems)).

## Packs it brings

Its own always, and the dependencies you tick, whose tables come with it: a map playing it shows them in its Oracle panel. To bring another pack, add it to the dependencies in `pack.yaml`.

## Maps to play on

Maps prepared to play the system on (`startMaps:`), that new maps start from: a level's grid and scale with nothing drawn, discovered as you go; the keep a game always starts in… Make one in Map (its cells, scale, palette, style, and under **Play** how it's discovered), **Save** it, and add its file here. Each new map is a copy, in a campaign of its own and with no trip begun; the first in the list is the one offered by itself, when a player chooses the system on an empty map, in Travel and in Campaign. A map may be listed here and as an example.

## Example maps

Maps to play the system on, kept in its pack (`maps:`):

- **Open in Map →** opens one there as its **Maps → Example maps** would.
- **Add a map file…** copies a map file Map's **Save** wrote into the pack's `maps/` folder.
- **Remove** takes it out of the pack.

Maps whose files name the same campaign (saved from maps of one campaign) open in it together, sharing its world clock and factions.

## Find a name

A system names things in one place and uses them in many: a stat declared in Checks is read by tables, changed by actions and made of the characters' values. **Find a name** lists every place in the system's packs that uses a name, tables, oracles, generators and decks included, which no other tab shows. Type it as written (`pathfinding`) or by its full name (`party.stats.morale`, which also finds it where it's written short, `morale`); the box suggests every name the packs use.

Each line says how the place uses it, then which place it is and the part of it:

- **reads it**: a condition or a `{{…}}` (`when`, `modeWhen.advantage`, a table's `roll`);
- **changes it**: effects (`entries.bandits.effects`);
- **sets it**: `set`, a value of the day (`do[3].set`);
- **is made of it**: a party stat's **From the sheets**, or a value **Made of** it.

An action or a check opens its tab here; a table, oracle, generator or deck opens in the Oracle (↗). A name that nothing in the system declares, and that the apps don't give either (`hex.…`, `trip.…`, `time.…`), says so, with the names it looks like: often a typo (`pathfindng` for `pathfinding`).

What it doesn't see: what a map gives (a cell's or an icon's own values), what the apps read by themselves (the hours marched, for the day's march), and the ids of actions, ways of travelling or terrains used as values.

## Used by

The rows of what a system declares have a **Used by** column with the same lists: party stats and journey roles in [Checks](06-checks.md); ways of travelling, terrains, roads and rivers, kinds of weather, values of the day and each action in [Rules](05-rules.md); each [sheet](07-sheet.md)'s values, conditions and kinds of relation; [factions](09-factions.md); [clocks](10-clocks.md); the [calendar](12-calendar.md)'s months and parts of the day (a moment as one begins, `time.part.morning`, or a condition on it); and [roll modes](15-roll-modes.md) (the tables that offer each or take it by themselves). Besides reading, changing, setting or being made of something, a place may **name** it: an action taken by another's step (`do: actions.march`), a way of travelling a value blocks (`blocks: [modes.horse]`), a table another rolls (`roll: table.ruins`, a table entry's next table). A check has none: its moments take it, and its card says them. Its number is how many places use the row; press it to see them under the row. **–** means nothing uses it yet: often fine (a value only the player reads), sometimes a slip (a stat no table reads, a name written differently).

In the Grey Marches, the companions' **Pathfinding** (Sheet) shows two places: the party stat Navigation is made of it (the best among them), and the table _Do we get lost?_ reads the guide's (`roles.guide.values.pathfinding`, in its roll mode by itself: advantage).

## Taking it elsewhere

Your systems live only in this browser. To keep one safe, take it to another browser or give it to someone, the Overview ends with **Take it elsewhere**: it lists what the file holds and **Export as .zip** downloads it. The .zip holds every pack the system needs, each in its own folder: its own pack, the packs it brings, those its parts are written in and their dependencies, as far as they go. The Grey Marches' file, for instance, holds the Grey Marches and Core.

**New ▾ → Import a .zip…** reads such a file back and opens the system it brought (a pack's .zip too):

- packs you don't have are added to yours;
- packs already here and unchanged (a bundled Core, say) are left as they are;
- a pack you have in a different version is replaced only after asking: a user pack is overwritten, a bundled one gets your imported copy over it (**Revert to bundled** brings it back). **↶** undoes the whole import in one step.

A system that uses personal-use packs says so next to the button: keep that file for yourself. The file's layout is in [File formats](../technical/02-file-formats.md#packs).
