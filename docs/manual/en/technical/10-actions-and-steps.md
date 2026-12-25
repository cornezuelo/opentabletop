# Actions and steps

Everything the party does on a trip is an **action** of its system: marching, camping, resting, foraging, crossing a river. The engine has none of its own. Each action says **when** it can be taken (`when` / `unless`, `oncePerDay`), **who** takes it (the player with a button, the system by itself at a moment: `on:`, or an item's **Use**, `use: actions.<id>` on a catalogue's entry: then it's no button, whoever holds the item acts and its steps read the item as `params.item`, its key, `acting.items[params.item].count: -1` spending it; see [Items](../packs/08-items.md#how-items-work)) and **what it does**: a list of **steps** (`do:`), done in order. This page gathers every step, with an example of each and a whole system at the end that uses them all. The rest of an action (its parameters, its checks, the halt, the way the trip goes on by itself) is in [Your own travel system](../oracle/07-connecting.md#5-your-own-travel-system); the YAML of the whole kind in [Kinds of definition](07-kinds.md#travel-rules).

In the Packs app each action is a card in **Rules → Actions**, and each step a card of its own in **What it does**: a choice of what it does (_Pass time_, _Move_, _Take another action_…) and that kind's fields, its own **Only when** / **Not when** as rows, and **YAML** to write it as here (`time: 180`). See [Rules](../packs/05-rules.md#actions).

The world has reactions of its own, written the same way but without a party: their steps are `say`, `roll`, `effects` (clocks and factions), `do` (another reaction, `world.reactions.<id>`, or a world turn, `world.turn`), `pause` and `ask` (the world waits for the player, nothing moving it until answered). See [The world's rules](07-kinds.md#the-world-s-rules). Which moments a trip and the world hear, and in which order: [What reacts to what](11-what-reacts-to-what.md).

## Every step at a glance

| Step                                       | What it does                                                                            | Time passes    | Stops the trip for the player    |
| ------------------------------------------ | --------------------------------------------------------------------------------------- | -------------- | -------------------------------- |
| `time: 180`                                | three hours pass (or until a clock, or a part of the day)                               | yes            | no                               |
| `travel.move: destination`                 | moves along the route while the action's conditions hold                                | yes            | a check may stop it on the way   |
| `travel.speed: 0.5`                        | the rest of today's moving at half speed                                                | no             | no                               |
| `travel.advance: 1`                        | one cell along the route at once                                                        | no             | a check may stop it              |
| `travel.mode: modes.boat`                  | travel another way from now on                                                          | no             | no                               |
| `effects: { party.stats.fatigue: 1 }`      | changes the party, its characters, the world                                            | no             | no                               |
| `set: { lost: true }`                      | gives a value of the day                                                                | no             | no                               |
| `do: actions.forage`                       | takes another action (with `with:` its parameters)                                      | as that action | as that action                   |
| `do: world.turn`                           | brings a world turn of the campaign, played by the app                                  | no             | no                               |
| `roll: checks.ENCOUNTER_CHECK_REQUIRED`    | rolls a check now (or `roll: table.ruins`: a table of the Oracle)                       | no             | as the check says (or the entry) |
| `{ roll: table.wear, each: params.piece }` | rolls it (or does `effects:`) once for every one a parameter lists, or chose several of | no             | as each entry says               |
| `{ do: actions.watch, by: roles.lookout }` | takes that action with another acting in it: a role's holder, a parameter's choice      | as that action | as that action                   |
| `{ do: actions.mend, each: params.piece }` | takes that action once for every one, its `with:` read as that one                      | as that action | as that action, each time        |
| `say: The porters sing`                    | writes a line of the system's own in the journal                                        | no             | no                               |
| `pause: The ferry is on the far bank`      | the trip waits, saying so, until **Continue**                                           | no             | **yes**                          |
| `ask: params.how`                          | the trip waits for the player to choose a parameter's value                             | no             | **yes**                          |
| `wait: { today.ferry: true }`              | time passes until a condition holds, at most until its `limit`                          | yes            | no                               |
| `reroll: last`                             | rolls again one of the last step's rolls (after what it gives, before what it costs)    | as the step    | as the step                      |

Every step may have its own `when` / `unless` (it only happens when they hold) and an `id` (to translate what it says). Nothing else goes in a step: each does exactly one of the things above, and the pack shows a problem at that line otherwise.

## Time: `time`

`time: 180` lets 180 minutes pass. `time: '14:00'` lets time pass until that clock next strikes; `time: time.part.morning` (a part of the calendar's day, `<division>.<part>`) until it next begins. Everything on the way happens as it comes: the checks and actions of each moment (`at: '12:00'`, `on: time.part.night`), and every day that ends on the way ends with its `time.day-end` actions and checks. What comes up on the way stops the step there, as it stops a march: a night encounter at 23:00 is played at 23:00, and once it's resolved (and **Continue** pressed, if it pauses) the rest of the night passes; the moments after it see what it did. Camping is often just `time: time.part.morning`.

## Moving

- `travel.move: destination` moves the party along its route, minute by minute, while the action's own `when` / `unless` still hold: a march by day stops as night falls. It goes as far as it says: `destination`, `hex` (the next one), a number of cells (`3`), or a variable (`'{{params.until}}'`: what its parameter says). A check that needs the player stops it on the way; **Go on** goes on with it, then with the steps after it.
- `travel.speed: 0.5` makes the rest of today's moving half as fast (`1.5`: faster; `0`: no more moving today). It multiplies the weather's speed and any earlier `travel.speed` of the day (a weather at `0.5` and this: a quarter).
- `travel.advance: 2` moves the party two cells (or legs of a way) along its route at once, no time passing: progress by moves instead of marching. A variable too: `'{{party.stats.rank}}'`. See _Journeys by moves_ in [Your own travel system](../oracle/07-connecting.md#5-your-own-travel-system).
- `travel.mode: modes.boat` changes the way of travelling (one of the system's `modes`, or a variable: `'{{params.by}}'`), if it can be chosen now: its own `when` / `unless` hold and no value of the day blocks it. Otherwise nothing changes. With a destination, the route is planned again for the new way (the fastest), and the journal says so ("Now travelling: By boat").

## Changing things: `effects` and `set`

- `effects: { party.stats.fatigue: 1, party.values.food: -1 }` changes the party like a table's effects do: a number adds or takes away, `'=0'` sets, `'-{{party.stats.mouths}}'` takes as many as another value, `'+{{1d3}}'` a roll; a key and its value may both name what the action's parameters chose, in brackets (`'acting.items[params.item][params.skill]': '{{acting.items[params.item].choose}}'`: the item chosen gives the Skill chosen what it holds). A change past a value's `min` / `max` stops there, and later steps see it in `trip.below` / `trip.above`, by its full name (`trip.below: party.values.food`). What one step changes, the next sees: the party's stats, its sheet's values and its items (`party.items.ration.count`), and the values, things' fields and conditions of whoever acts (`acting.conditions.wounded: true`, then a step `when: { acting.conditions: wounded }`: a second wound read as one), and the things anyone holds once a step gives, takes, hands over or tags one (`acting.items.sword: 1`, then a parameter `from: acting.carried.keys` lists it; `'acting.items[params.thing].tags': '+hallowed'`, then `when: { 'acting.items[params.thing].tags': hallowed }`; Core's **Drink it** tells when it was the last draught, the Grey Marches' **Lay it on the altar** what the thing is now). Conditions that hold by themselves (`when:` on the sheet) are worked out again once the action's changes are made, after a step that changes things, or after a roll or a question on the way, not between two other steps that follow each other. Characters (`party.members.values.health: 1`, `acting.conditions.wounded: false`), factions and clocks too: see [What results can change](04-what-tables-see.md).
- `set: { lost: true }` gives a value of the day the system declares (`values:`): it lasts until the day ends, and blocks what it lists while it holds.

## Other actions and checks: `do` and `roll`

- `do: actions.forage` takes another action, if its conditions hold (otherwise nothing happens); they see the action taking it as `trip.doing`, so one meant only to be taken by others (a roll every move makes) says `when: { trip.doing: { exists: true } }` with `hideWhenUnavailable`, and is no button. `{ do: actions.march, with: { until: place } }` gives it the values of its parameters. An action that takes another is how a forced march marches: `[{ travel.speed: 1.5 }, { do: actions.march }]`.
- `do: world.turn` brings a world turn of the campaign now: every faction's turn, then the world's reactions to it, as a turn due with time. The trip doesn't play it (its rules don't know the world): the app it plays in does, and the journal says what the factions did; without a campaign whose system declares factions, nothing happens. It takes no `with:`, and it's the only thing of the world a step can do. See [World turns](../oracle/07-connecting.md#5-your-own-travel-system).
- `roll: checks.ENCOUNTER_CHECK_REQUIRED` rolls a check now: every check with that event whose conditions hold, whatever its `at`. The rest of the action waits until it's resolved (and for **Continue**, if it pauses), as it does for its own moment's checks: the steps after it see what it set (`{ when: { today.loot: true }, … }`).
- `roll: table.ruins` rolls something of the Oracle instead (a table, `oracle.<id>`, `generator.<id>`, `deck.<id>`; another pack's as `core/table.twists`), with no check or binding around it: the rest of the action waits for it like a check, its result goes to the journal by the table's name, its `set` values and `effects` reach the trip, and an entry with `pause: true` stops it until **Continue**. What it rolls sees the action's parameters (`params.<id>`, an answer just asked included), so one table can test whichever skill was chosen (`acting.values[params.skill]`, see [Conditions](08-conditions.md#variables-and-rolls); the Grey Marches' _Scout ahead_), and the action under way as `trip.doing`, so one table can serve several actions, a row for each (`when: { trip.doing: fire-bolt }`). With `each: params.<id>`, a parameter listed by the trip (`from:`), it's rolled once for every one that parameter lists now, the parameter being each in turn: one roll for every piece of armour worn (`piece: { from: acting.places.body.keys }`, the keys of what's right in that place), its effects naming that piece as `acting.items[params.piece].wear: -1`; with none listed, nothing is rolled (the Grey Marches' _Mind the mail_). An `effects:` step takes `each:` too, its changes made once for each (`{ effects: { 'characters[params.foe].values.health': -1 }, each: params.foe }`). For a parameter the player chose several of (`most:`, [below](#several-at-once)), it goes over those chosen. A parameter with its own `choices` works the same, and its `where:` keeps only those it holds for, each as `candidate`: `skill: { choices: [bladed, dodge, stealth], where: { acting.conditions: '{{candidate}}' } }` with `each: params.skill` rolls once for each skill marked (a condition named as the skill). A name that isn't something to roll is a problem when the pack loads. The Grey Marches' _Delve the ruin_: `[{ time: 180 }, { roll: generator.ruin-delve }]`; their _Fish_ rolls its check after two hours and says so when nothing bit: `[{ time: 120 }, { roll: checks.FISHING_CHECK_REQUIRED }, { when: { today.skunked: true }, say: … }]`.

## Talking to the player: `say`, `pause` and `ask`

- `say: The porters sing as they walk.` writes that line in the journal, as the system's own words. Values in it are read at that moment: `say: 'Across, with {{party.values.food}} food left.'` writes "Across, with 4 food left.". Use it for colour, or to say why something happened (`{ when: { trip.below: party.values.food }, say: There is nothing left to eat. }`).
- `pause: true` stops the trip there. The trip panel shows the action waiting, with **Continue**; until it's pressed nothing moves the trip on (marching, waiting and the other actions are greyed out, saying why), though the destination, the way of travelling, the characters and the party's sheet can still be changed by hand. **Continue** goes on with the rest of the action's steps at once, and then with whatever the pause stopped (a march an action took on the way, see below). With a text instead of `true` (`pause: The ferry is on the far bank.`), the waiting box and the journal say it.
- `ask: params.how` stops the trip the same way, but to ask: the waiting box shows the action's parameter `how` (its `name` as the question, its `description` as its help) and a button for each of its `choices` (their names, their descriptions on hover). Choosing one is going on: the steps after it read the answer as `params.how`, so they can branch with their own conditions (`when: { params.how: swim }`). With a `where:`, only the choices it holds for are offered, each read as `candidate` (`skill: { choices: [survival, stealth], where: { 'acting.values[candidate]': { lt: 3 } } }`, the skills not at 3 yet; choices that are numbers are compared as numbers: how many to spend, `spend: { choices: [1, 2, 3], where: { party.values.torches: { gte: '{{candidate}}' } } }`, those you have); with only one left it's that one, and nothing is asked; with none, nothing is asked either and the steps after find it unset. The Grey Marches' _A companion rises_ offers only the skills not at their top. The parameter must be one of the action's own; its button doesn't offer it (it's asked as the action goes), and whatever it was given (a `with:`, its `default`) is what's chosen if the player gives nothing; one of its choices given with the action itself (`with:`, a choice made before taking it) isn't asked at all. A parameter's choices can also be **listed by the trip** as it's asked, instead of written: `foe: { from: present.ids }` offers a button for each of those here now (by name), `from: party.members` for each of the party's characters, `from: place.connections.door.ids` for each door leaving the place (by its name, else its kind and the side it leaves by: _Door (north)_), `from: place.connections.door.near` only those at hand, touching the cell the party stands on (in a room, the door it's by). With **only one** listed by the trip, it's that one: nothing is asked (one door at hand, one character), unless the parameter says `optional: true` (always asked, with **Nothing** besides; and its `detail:` shows a text beside each choice: [Buying and selling](#buying-and-selling)). With **none** listed, an action that asks for it before its steps change anything isn't offered (_Nothing here to take it on_; with `hideWhenUnavailable`, hidden): the door actions of a room appear by the door. Asked later, or by a step with its own `when` / `unless` (a foe asked only for a spell that needs one: it may never be asked), nothing is asked and the steps after it find the parameter unset. What the one acting holds is listed by its keys, each piece on its own: `from: acting.places.hands.keys`, what's right in a place (the weapons in hand); `from: acting.carried.keys`, everything it holds wherever it is (and another's, `from: 'characters[params.trader].carried.keys'`), `where:` keeping those that matter (`'acting.items[candidate].magic': 1`, a magic item not attuned yet). `from: items.knacks` lists **a catalogue's entries** instead (each read as `item.*`: its id, tags and numbers), those whose own `needs` don't hold for the one acting left out, read with what the steps before it changed (a level gained just before choosing what it brings); these are always asked, even when only one is left. `where:` keeps only those listed it holds for, each read as `candidate` (and an entry as `item`): `who: { from: party.members, where: { 'characters[candidate].values.health': { gte: 1 } } }` offers only those still standing, `knack: { from: items.knacks, where: { item.tags: knack } }` only the catalogue's knacks. Such a parameter is only chosen by `ask:`, has no default, and the one chosen is read in brackets: `characters[params.foe].values.health: '-{{1d6}}'` ([Conditions](08-conditions.md#variables-and-rolls); the Grey Marches' _Strike one down_). **Someone new as the answer**: a parameter of whom, among those here (`from: present.…`, choosing one), may say `meet: true`: as it's asked, the player may also bring someone new (**＋ Someone new**: made then from one of the system's templates, named and changed before they come, or a character of the roster), who comes among those present and is the one chosen. Such a step is asked even with nobody listed, or only one (never taken for the player), and the action is open with nobody here: `foe: { name: Against whom?, from: present.fighters.ids, meet: true }` (Core's _Pick a fight_, the Grey Marches' _Call out_, Ironsworn's _Enter the Fray_).

```yaml
params:
  how:
    name: How do you cross?
    description: The current is strong after the rains.
    choices:
      - { id: swim, name: Swim across, description: Quick, but you get soaked. }
      - { id: ferry, name: Wait for the ferry }
do:
  - { ask: params.how }
  - { when: { params.how: swim }, effects: { party.stats.fatigue: 1 } }
  - { when: { params.how: ferry }, wait: { today.ferry: true }, limit: '18:00' }
… # an excerpt of an action
```

**A pause on the way.** When an action the system takes by itself pauses, asks or waits for a roll (one with `on: trip.place-enter`, say a toll at a bridge, or `on: '23:00'` in the middle of a camp), it stops whatever was going on as well: the march that entered the cell stays under way, the camp's night waits. The checks of its moment come once it's done, so they see what it changed. **Continue** (or the choice) goes on with the toll's steps, then with the march, as far as it was going. When two steps would wait at once (two actions at the same moment), the first waits, and the second asks after it.

## Several at once

A parameter with `most:` lets its `ask:` choose **several**, up to that many: a number, or one worked out as it's asked (`'{{ceil(acting.values.level / 2)}}'`, half the level of whoever acts, rounded up; a fraction is rounded down). The player clicks each one, chosen or let go, then **Continue**. `least:` says how many must be chosen (`1` if missing; `0`, none is fine; the same as `most:`, exactly that many).

```yaml
actions:
  volley:
    name: Loose a volley
    params:
      foe: { name: At whom?, from: present.fighters.ids, most: 3 }
    do:
      - { ask: params.foe }
      - { roll: table.arrow, each: params.foe }
      # …
```

The parameter is then **the list** of those chosen: a step with `each: params.foe` is done once for each, reading that one as `params.foe`; a condition reads the list (`when: { params.skill: bow }`, bow is among them). It isn't asked when there's nothing to decide: nobody to choose (the list is empty), or no more than must be chosen anyway (they all are). One given with the action (a foe's card clicked) comes chosen already; a list given with `with:` isn't asked, if it's as many as it takes. Core's _Swing wide_ (two foes, a change for each) and the Grey Marches' _Lay about_ (as many as the companion's rank and one more, a roll for each) do it.

## An action for each one

A `do:` step with `each:` takes another action once for every one a parameter lists (or chose), one after another: what that action asks is asked again each time, so one question can go to each of several things in turn. `with:` gives it the one in turn (`'{{params.clock}}'`). Stopped on the way (the action waits for an answer), the rest come once it's answered.

```yaml
actions:
  take-stock:
    name: Take stock
    params:
      clock: { name: Which clock, from: world.clocks.ids }
    do:
      - { do: actions.clock-moves, each: params.clock, with: { clock: '{{params.clock}}' } }
  clock-moves:
    name: A clock moves on?
    # Only taken by another action, never a button of its own.
    when: { trip.doing: { exists: true } }
    hideWhenUnavailable: true
    params:
      clock: { name: Which clock, from: world.clocks.ids }
      moves: { name: Does it move on?, choices: ['yes', 'no'] }
    do:
      - { say: '{{world.clocks.names[params.clock]}} stands at {{world.clocks[params.clock]}}.' }
      - { ask: params.moves }
      - { when: { params.moves: 'yes' }, effects: { 'world.clocks[params.clock]': 1 } }
```

`world.clocks.ids` lists every progress clock of the campaign's world, those the system declares and those made by hand in the World panel; `world.clocks.names[…]` and `world.clocks.segments[…]` read one's name and size ([What tables see](04-what-tables-see.md#the-world-world-and-factions)). An effect on `world.clocks[params.clock]` fills (or empties) that one, in the campaign. Core's _Take stock_ is this example; the Grey Marches' _Hear the news_ asks of each threat that has begun to stir whether the Company pays to spread the warning.

## Taken by another: `by:`

A `do:` step with `by:` has someone other than whoever acts now take the action: it's played with **them** acting, so everything in it that says `acting` is them: its conditions (`when: { acting.values.survival: { gte: 2 } }`), its effects (`acting.conditions.bleary: 240` lands on them), what its rolls read and the roll modes that come by themselves, and whose roll it is (the dice tray and the journal name them). Once it's done, whoever acted goes on with the steps after it. `by:` names one of the party (or of those present):

- `roles.lookout`: whoever holds that journey role ([Checks → Journey roles](../packs/06-checks.md#journey-roles)), the night watch kept by the lookout, whoever the player has acting;
- `params.healer`: the one a parameter of this action chose (listed `from: party.members`, with a `where:` keeping those who can), asked just before;
- `characters.kael`: one character by id;
- a variable that gives an id: `'{{roles.guide.id}}'`, `'{{today.target}}'`.

With **nobody** there (a role nobody holds, a parameter left unset) the action isn't taken, and the journal says so (_Keep the watch: nobody to take it (Lookout)_). The action's line in the journal starts with its name (_Mara: Keep the watch_).

```yaml
actions:
  tend:
    name: Tend the wounded
    params:
      healer:
        name: Who tends them?
        from: party.members
        where: { 'characters[candidate].values.survival': { gte: 2 } }
    do:
      - { ask: params.healer }
      - { time: 60 }
      - { do: actions.bind-wounds, by: params.healer }
  bind-wounds:
    name: Bind the wounds
    # Only taken by another action, never a button of its own.
    when: { trip.doing: { exists: true } }
    hideWhenUnavailable: true
    do:
      - { say: '{{acting.name}} binds the wounds.' }
      - { effects: { party.members.conditions.wounded: false } }
… # an excerpt of the travel rules' actions
```

With one who can, nobody is asked; with nobody, the action isn't offered. Core's _A breather_ is the smallest (a companion you choose catches their breath); the Grey Marches' _Tend the wounded_ is this example, and their _Camp_ has the lookout keep the watch (`{ do: actions.keep-watch, by: roles.lookout }`), rolling under the lookout's Stealth.

## Buying and selling

Nothing in the tools knows money or prices: a system says what an item costs (a field of its sheet's items, `price`, each entry of its catalogue with its own) and what pays for it (a value, `party.values.coins`, or an item, `party.items.coin`), and trading is an action like any other. Four pieces make it read well:

- **A catalogue's entry, by its id**: `items.<catalogue>.<entry>.<field>` reads an entry's numbers and tags anywhere a value is read (`'{{items.gear.rope.price}}'`), and in brackets the one a parameter chose: `items.gear[params.ware].price`. A shop that sells from the catalogue itself lists it (`from: items.gear`) and pays that.
- **What someone else carries**: a parameter lists another's things as it lists yours, `from: 'characters[params.trader].carried.keys'` (each read as `characters[params.trader].items[candidate]`). The trader is a copy of a template that doesn't fight, its wares its `items:`. What the whole party carries, whoever has it, is `from: party.carried.keys` (each read as `party.items[candidate]`).
- **Handed over**: `'characters[params.trader].items[params.ware].to': acting` moves that one thing (one of a pile) to whoever acts, its fields, what's inside it and its being unknown kept; `'acting.items[params.ware].to': '{{params.trader}}'` the other way. It goes where it fits on the other, as anything given. To somebody who isn't here, nothing moves. `party.items.rope.to: …` is given by whoever holds one.
- **What each choice costs**, beside it as it's asked: the parameter's `detail:`, a text read for each one as `candidate` (`'{{items.gear[candidate].price}} silver'`), translated like its name. And `optional: true`: always asked, even when only one is listed (one alone is otherwise taken without asking), with **Nothing** besides, which ends the action there, its steps after it undone (the journal says _What do you buy? → nothing_).

```yaml
params:
  trader: { name: From whom?, from: present.ids, where: { 'characters[candidate].template': trader } }
  ware:
    name: What do you buy?
    optional: true
    from: 'characters[params.trader].carried.keys'
    where: { 'characters[params.trader].items[candidate].price': { gte: 1, lte: '{{party.values.coins}}' } }
    detail: 'price {{characters[params.trader].items[candidate].price}}'
do:
  - { ask: params.trader }
  - { ask: params.ware }
  - { effects: { party.values.coins: '-{{characters[params.trader].items[params.ware].price}}' } }
  - { effects: { 'characters[params.trader].items[params.ware].to': acting } }
… # an excerpt of an action: Core's Buy
```

With one trader here, nobody is asked whom; what he carries, each with its price, is. Selling is the same the other way: `from: acting.carried.keys` (or `party.carried.keys`, anything the party carries), half the price (`'{{floor(acting.items[params.ware].price / 2)}}'`), and `.to` the trader, or `-1` to a market that takes it. Core's _Buy_ and _Sell_ are this at its smallest (its _Sell_ takes anything the party carries); the Grey Marches' pedlar haggles (his price less the haggler's Charisma) and takes relics, and their market sells from the catalogue (`from: items.gear`, paid `items.gear[params.ware].price`) and won't.

## Waiting for something: `wait` and `limit`

`wait: { today.ferry: true }` lets time pass until its condition holds, minute by minute, living everything on the way like `time:` does (the moments' checks and actions, the day ending). `limit:` is required: the most it waits, written like `time:` (minutes from now, `'18:00'`, `time.part.night`). If the condition already holds, no time passes; if it never does, the wait ends at the limit. The steps after it can tell which by asking the same condition again.

What can make it hold: the time itself (`time.hour: { gte: 14 }`, `time.part: [afternoon, evening]`), and anything the moments on the way change: an action `on: '12:00'` that sets a value of the day (`set: { ferry: true }`), a check whose result sets one. What doesn't change while waiting: the host's values that only change between your clicks.

## Rolling again: `reroll`

An action with a `reroll` step rolls again one of the rolls of the trip's last step, for a price: the steps after it. The steps before it, if any, are what it gives the roll played again: done before the step is played again, so the new roll reads them (a +1, a value of the day a table adds). It's how a system writes a Fate Point, a point of Luck, pushing a roll, trying again harder.

```yaml
# In the travel rules' actions (an excerpt: the sheet declares luck)
luck:
  name: Luck
  when: { acting.values.luck: { gte: 1 } } # who may pay: one with Luck left
  do:
    - { reroll: last, when: { roll.who: '{{acting.id}}' } } # one's own rolls only
    - { effects: { acting.values.luck: -1 } }
```

- **Never a button**: the trip offers it under the last step's rolls it may roll again (**↻ Luck**), each roll the player picks; see [Rolling again](../travel/02-playing.md#rolling-again).
- `reroll: last`: the whole roll again. `reroll: { dice: chosen }`: the player picks which of its dice (the others stay as they came), and may pick dice of the check's other rolls at once (an action die and a challenge die, each its own roll); a roll that isn't plain dice (a d66, a roll mode's two rolls, dice that exploded) is rolled whole.
- **What it sees**: its `when` / `unless` read the roll as `roll.*`: `roll.who` (whom it was rolled for: a character's id, absent for the party as a whole), `roll.table` (what was rolled, with its pack: `grey-marches/ruins`), `roll.check` (the check it was rolled for, if any), `roll.total`, `roll.dice` (its dice, `2d6`), `roll.label`, `roll.tags` (its table's), `roll.entry` (the entry it came out on), `roll.field` (the generator's field that rolled it), `roll.again` (how many times it was rolled again already: `roll.again: 0` for once each), `roll.result` (what its result gave), `roll.byHand`, and for a roll against a number, `roll.success` and `roll.margin`. With the rest of what an action sees: the action's own `when` says who may pay (`acting.*`), and `roll.who` whether it's theirs. See [What tables see](04-what-tables-see.md#the-roll-rolled-again-roll).
- **Who pays**: whoever the roll was rolled for, if they're one of the party's; else whoever acts. Never a foe, even one whose sheet has the same value: on a foe's turn the party's roll (a defence) is theirs, the foe's is nobody's.
- **What happens**: first the steps before `reroll`, if any, as whoever pays (a `say` among them is told before the step played again); then the step is played again from where it began, every other roll falling as before and this one anew; then the steps after `reroll`, as whoever pays, written in the journal with what the roll was and is (`ROLLED_AGAIN`). Before and after it, only `effects`, `set` and `say`. It takes no turn in a fight and closes nothing.
- **What it gives the roll**: a step before `reroll` changes what the step played again reads. A value of the day is the plainest: `{ set: { heave: 1 } }` before it, a table rolling `'1d6 + {{today.heave}}'` (a missing value counts as 0 there; in arithmetic, `max(today.heave, 0)`), and the action that rolls it setting it back to 0 after its roll, so it helps that roll only. Rolled again a second time, what each gave is given again.
- **A roll given by hand** is rolled again by hand: the step goes back to where it was asked, and the player gives it again.
- Once in its action; no `on:`, `for:` or `follows:` (nothing takes it by itself). Several such actions may offer the same roll: the player chooses which pays.

The Grey Marches' **Fortune** is the Company's, spent by whoever acts on a roll against a number that failed, picking the dice: `{ reroll: { dice: chosen }, when: { roll.success: false } }`, then `party.values.fortune: -1` and a line that says so. Their **Look again** gives the roll something: a scouting of yours that failed, `{ set: { effort: 1 } }` and a line before `reroll` (the scouting rolls under the skill `+ max(today.effort, 0)`), the Company's fatigue after it. Core's **Heave** is the smallest: `{ set: { heave: 1 } }`, then a chest forced again with `1d6 + {{today.heave}}`, for 1 health.

## A step's condition, and its `id`

- `when` / `unless` on a step make it happen only when they hold: `{ unless: { trip.below: party.values.food }, effects: { party.stats.fatigue: -1 } }` (a fed night). They see what the action's conditions see, plus `params.<id>` (its parameters), `trip.below` / `trip.above` (what hit a bound during the action), `trip.doing` (the action under way) and `trip.moment` (when the system took it).
- `id` names a step so its texts can be translated: in `locales/<language>/`, a step is found by its `id` in its action's `do` (`actions: { grumble: { do: { sulk: { say: … } } } }`), and only `say` and `pause` texts are translated. See [Translations](../packs/23-translations.md#rules-calendars-weather-and-roll-modes).

## A whole example: a river crossing

A tiny system whose only interesting action is crossing a river: the player chooses how (`ask`), waits for the ferry that comes at noon (`wait`, with an action the system takes at `'12:00'` that sets the value it waits for) or builds a raft (three hours, then `travel.mode`), the journal says how it went (`say`, reading the food left, a value of the party's sheet) and the trip waits for the player before going on (`pause`).

```yaml
kind: system
id: default
travel: travel-rules.river-crossing
partySheet: sheet.party
---
kind: sheet
id: party
values:
  food: { name: Food, default: 5, min: 0 }
---
kind: travel-rules
id: river-crossing
travel:
  hoursPerDay: 8
  start: '06:00'
  onward: { do: actions.march, with: { until: destination } }
  halt: { at: '20:00', do: actions.camp }
terrains: { plains: { multiplier: 1 } }
modes:
  foot: { name: On foot, kmPerDay: 30 }
  # Only once there's a raft (a value of the day).
  raft: { name: By raft, kmPerDay: 60, when: { today.raft: true } }
values:
  ferry: { name: The ferry is here }
  raft: { name: A raft is built }
actions:
  march:
    name: March
    params: { until: { choices: [destination, place] } }
    when: { time.hour: { gte: 6, lt: 20 } }
    do: [{ travel.move: '{{params.until}}' }]
  camp:
    name: Camp
    do: [{ time: '06:00' }]
  # The ferry comes at noon: not a button, the system takes it then.
  horn:
    on: '12:00'
    do: [{ set: { ferry: true } }]
  cross:
    name: Cross the river
    params:
      how:
        name: How do you cross?
        choices:
          - { id: ferry, name: Wait for the ferry }
          - { id: raft, name: Build a raft }
    do:
      - { ask: params.how }
      - { when: { params.how: ferry }, wait: { today.ferry: true }, limit: '18:00' }
      - { when: { params.how: raft }, time: 180 }
      - { when: { params.how: raft }, set: { raft: true } }
      - { when: { params.how: raft }, travel.mode: modes.raft }
      - { id: over, say: 'Ready to cross, {{party.values.food}} food left.' }
      - { pause: true }
```

What you see in the trip, starting at 08:00 with 5 food:

1. **Cross the river**: the trip stops and asks "How do you cross?", with **Wait for the ferry** and **Build a raft** (the journal: "Cross the river: How do you cross? (choose to go on)").
2. **Wait for the ferry**: the time goes to 12:00, when the horn sets **The ferry is here**; the journal says "How do you cross? → Wait for the ferry", then "Ready to cross, 5 food left.", and the trip waits again (the pause), with **Continue**.
3. **Build a raft** instead: three hours pass (11:00), the way of travelling becomes **By raft** ("Now travelling: By raft"), then the same line and the same pause.

## Advancement: experience, levels and abilities

Nothing in the tools knows experience or levels: they're values of the character's [sheet](../packs/07-sheet.md) (`xp`, `level`, whatever your game calls them), earned by actions taken by themselves and spent on the character's card, and an ability is an item in a place of abilities (a place that `takes` only those, not carried, shown as cards). An action and the sheet's `advances` make the whole loop:

```yaml
# In the travel rules' actions (an excerpt: the sheet declares xp and level, items.yaml a Tough ability)
victory: # after a fight with no foe left, each one standing gains 1
  on: encounter.end
  for: party.members
  when: { present.fighters.count: 0, acting.values.health: { gte: 1 } }
  do:
    - { effects: { acting.values.xp: 1 } }
```

```yaml
# In the characters' sheet (an excerpt)
advances:
  level-up: # ready at 3 experience, which it spends
    when: { self.values.xp: { gte: 3 } }
    effects: { self.values.xp: -3, self.values.level: 1 }
    choose:
      ability: # at level 2, an ability to learn
        from: items.gear
        where: { item.tags: ability }
        when: { self.values.level: 2 }
```

- **What earns it** is any moment your rules hear: a fight's end (`encounter.end`), a place entered (`trip.place-enter`), a check's result (an effect `acting.values.xp: 50` in a table's row).
- **A threshold** is the advance's `when`, read on the character: while it holds, its card offers it ([Getting better](../packs/07-sheet.md#getting-better-levels-and-ranks)), and paying the experience back (`-3`) ends it until the next level. The trip doesn't stop to ask. What must happen at once, wanted or not, is still a reaction for each member (`on: { when: …, for: party.members }`).
- **What a level gives** can be fixed (its `effects`) or chosen, step by step: points to spread, a table's rows only chosen (a benefit), an entry of a catalogue (`from: items.<catalogue>`), its `needs:` checked as it's offered ([Kinds](07-kinds.md#item-catalogues)).
- **An ability switched on and off** is an item with a field of its own (`active`), set by one action (`'characters[params.who].items.night-eyes.active': '=1'`) and cleared by another, read while it's on in a value made of it (`where: { item.id: night-eyes, item.active: 1 }`) that the rules read like any other: the Grey Marches' _Night eyes_ ([Items](../packs/08-items.md)).
- A step's `when` reads the character as it was when the action began: read what the step before changed in the next action (a reaction to the value it changed), not in the same one.

Core's _Victory_ and _Level up_ are this loop at its smallest.

## Common mistakes

- **Two things in one step**: `{ time: 60, effects: { … } }` is two steps; write them one after the other.
- **`wait` without `limit`** (or `limit` without `wait`): the pack shows a problem; a wait always says the most it waits.
- **`reroll` twice in an action**, or another step around it that isn't `effects`, `set` or `say`: the pack shows a problem; before it goes only what it gives the roll, after it only its price.
- **`ask` for something that isn't a parameter of the action**: declare it first, with its choices, in the action's `params`.
- **A `wait` for something nothing changes**: a value only the player changes by hand, or a stat, won't change while waiting; the wait just runs to its limit.
- **`travel.mode` to a way that can't be chosen there** (a boat inland): nothing changes. Give the way's `when` the place where it can be boarded, or set the value it needs first (as the raft above).
- **A `pause` the player never sees coming**: say why (`pause: The bridge is down.`), or `say` it just before.

The Grey Marches use every step: **Take the ferry** (Brenna's ferry over the Saltmere) asks how to pay, waits for her afternoon crossing, says what's left, takes to the boat and pauses; **Go ashore** changes the way back; the hirelings' grumbling says so in the journal. See [The Grey Marches](../bundled/02-grey-marches.md).
