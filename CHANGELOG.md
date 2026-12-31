# Changelog

What changes in each release of OpenTabletop, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/) for the whole repository (see [docs/RELEASING.md](docs/RELEASING.md)). Work not yet released goes under **Unreleased**.

## [Unreleased]

## [0.107.1] - 2026-12-31

### Fixes

- **Bars show their colour on a phone**: a character's bars (health and the like) looked empty on a touch screen, their fill and their − and + pushed out of sight; on a computer they were cut short too.

## [0.107.0] - 2026-12-31

### Apps

- **Fights go faster**: in systems with big sheets, a step of a fight takes less than half the time it did.
- **The last grey buttons**: the few still in the browser's own look (adding a step or an action in Packs, filling the land in Map, undo and redo, − and + as a character is bought or built…) look like the rest.
- **Who acts, explained**: in the party at a glance, the tooltip of the one outlined says they act now and where that's changed.
- **Somebody you take along**: one of those present on the party's side who doesn't fight is marked **With you**: they go where the party goes, and fights leave them out.
- **What a change by hand sets off reaches the world**: when a change made by hand on a trip (a value, where the party stands) triggers one of the system's own actions, what that does to the world's clocks and factions is now kept, in Map and in Travel.

### Packs

- **The Grey Marches**: something to do with everybody met on the road. **Talk to them** (a rumour, the road ahead, a day's food, or a cold shoulder), and an action for each thing they may want: somebody lost is shown the way or taken along to safety, a pilgrim walked to a shrine, news told (it holds back one of the world's threats), a deserter answered, a song sung for a cordial, one thing bought. Whoever you escort walks with you.
- **Tracks worth looking for** (the Grey Marches): a fresh trail can be followed to whoever left it, unawares: wolves in their den or outlaws at their camp, to fall on, rob or leave be, or somebody lost. Camp there instead, and what left it comes at night.
- **The hours after the march**: once the day's march is done, the journal says how many hours of light are left (the Grey Marches and Core), and the Marches' **Forage for food** says it costs no march by then.
- **Core**: exploring may find a _Wanderer_, who goes along with the party as far as a landmark.

### Formats

- `side: party` with `fights: false`: an ally who only goes along. `party.allies.*` now counts them; `party.allies.fighters.count` and `.ids` are those who fight.

## [0.106.0] - 2026-12-31

### Apps

- **Labels plain until you point at them**: a label with help no longer has a dotted underline at rest (everything was underlined, so nothing stood out); the underline shows under the pointer or focus, and stays on a touch screen. Click it or press F1 in its field to read its help, as before.
- **Buttons that say which one matters**: the same looks in every app: the main one filled with gold, the others outlined, small ones in gold words, deleting in red. Buttons that used to show the browser's grey (and looked disabled though they worked: **Roll the rest**, **Create now**, **Write a page**, an item's **Add**…) are plain outlined buttons now.
- **A sheet's numbers read as text**: a character's plain numbers are figures, not form boxes; − and + show beside one under the pointer (always on a touch screen), and a click on it types a new one (Enter keeps it, Escape doesn't).
- **A character reads like a sheet** (Characters, and every place a character's sheet shows: a trip's Party tab, a map's token, the fight): its face and name on top with one quiet line (its sheet, where it plays) and its buttons, the rest under **⋯**, how it's made folded at the bottom; what needs you (an advance ready, what it rolled) under the name; at a glance on the left its main value as a big bar, its conditions as chips (**+ Condition** finds one to add, **✕** takes it away) and what it has written as text; its values as rows under each group's heading, the groups flowing in columns, a folded group with **+ N more**; its items one line each (a click opens one: its numbers, Move to, Drop it), the empty places on one line; relations and items added on demand. One column on a phone.
- **A yes or no drawn as a box** (`display: check`): a value that's only yes or no (once a round, used, searched) is one box ticked or not, a click ticking it (its max, or 1) or clearing it (its min, or 0); chosen in Packs' **Shown as**. Every yes or no of our packs uses it (Core's Explored, Luck and once-a-round duck; the Grey Marches' Delved; Ironsworn's and Starforged's).
- **Working values out of sight until they're in play**: a folded group of a character's sheet shows only what play has changed, never values worked out from others; every system's bookkeeping (reactions this round and what's in hand in the Grey Marches, the Company's escort and a chase's lead, Core's duck this round and Tough, Ironsworn's and Starforged's bonus to the next roll) lives in a folded _In play_ group, shown only while it's in play.
- **Tabs that keep their row**: where tabs don't fit (Map's Play panel, a narrow window), those that fit stay and the rest go under **More ▾**, no more a dropdown in their place.
- **Choices drawn as the rest of the page**: a value's named levels, a die's size, a relation's kind and where an item goes open our own list (arrows, Enter, typing finds one), not the browser's; a place an item can't go shows greyed with why (_No room left there_, _It doesn't go there_).
- **The Oracle reads in the order you use it**: a table's page is its name, what it's for, the context and **Roll**, and the result, scrolling as a whole (a long description no longer squeezes **Roll** into a sliver); its rows under **The table** and the rest (the description for pack makers, id, file, what rolls it, **Edit**…) under **How it works**, both folded. The context says names, not keys (_Danger_, _Season_, _The Ember Moon_ for `place.danger`, `time.season`, `time.moons.ember`). The list puts your favorites first, then the packs of the system you play, Core and the rest folded, leaves out packs with nothing to roll, and draws each kind (a die, a question, a cog, cards). Opened on nothing, it shows your favorites, what you rolled last and your system's packs. _Rolled by: 1 place_, not _1 places_.
- **A trip's choices drawn as the rest of the page**: in Map's Play and Travel every list (the way of moving, how far to march, an action's choices, who acts, who rolls, roles, a way's terrains, the trip and its campaign, pace, stops…) opens our own list; a way of moving that can't be chosen stays there, greyed, saying why in words (_the place isn't on water, or the terrain is Plain, not Coast_). Reasons say yes-or-no facts as sentences and a tag of the day by the parts of the day that have it (_it isn't the grey hour or night now_, not _dark_), and alternatives with _or_. The map fits under the trip's strip instead of behind it; the Play panel's head no longer cuts _What you do_; a greyed **March** keeps its word; the warning about a trip without characters no longer shows when the map brings its party, and offers **Make a character** as a button.
- **Campaign reads like the rest**: moving time on is one row of small buttons, **Until…** our own list that moves on as soon as a part is chosen (also in Map's World panel), with no more **Go**; the campaign's head like a character's: its name, one quiet line with its system (a link to it in Packs), and **✎ Note** in place of an empty box the whole width; the **Timeline** tab is now **Where → The world only** in the **Log** (old links to it open the log so), and **Lately** in the Overview leads there, without a second box for notes; **What's missing to play** counts the characters a map of the campaign brings of its own, so the example campaign no longer says it has none; every choice (the game, from the roster, the example map, the land's map, a month, an event's repeat) in our own list
- **Packs reads more easily**: a description grows with its text instead of a box three lines tall cut mid-line (every form of a pack, and the Oracle's); a table's **Roll modes** lists only those it uses, each with what it has (**Offered by hand**, its conditions once written or asked for with **+ By itself when** / **+ Unless**, ✕), and **+ Roll mode** adds another, no more every mode with two empty rows of conditions; a mode from a pack it depends on (Core's advantage) is now found there, so its conditions show; a system's parts by name, their id quiet beside them, in our own list; systems and packs listed under **Yours** and **Bundled** instead of a tag on each that cut their names; a system's tabs, in a narrow window, our own list in their groups
- **Characters and Notes read like the rest**: the roster's list shows each character's main value as a thin bar under its name (red when low), so who's hurt shows at a glance; Characters' welcome is two short lines with **New character** as its main button; Notes' welcome says to type `[[` to link before any syntax; the making step by step's buttons (**Roll the rest**, **Create now**, **Roll this step**…) in the theme's looks, no more grey; every choice of Characters (the system and sheet to make one with, its campaign, the list's campaign, a party's new member) and a page's campaign in Notes in our own list
- **A click on the party goes where it should**: a click on the Company or a character at the top of a trip's panel (or on a token on the map) shows the head of their card right under the trip's buttons; it stopped short of the Company's, at the end of a long card, or behind the buttons

## [0.105.0] - 2026-12-26

### Apps

- **Night falls on the map**: in Map's Play the map darkens as the light falls where the trip stands, as much as the system's calendar says (a part of the day's new `light`, from 0 dark to 1 daylight; **Light** in Packs' Calendar); the strip over the map shows **the day as a bar**: today and tomorrow, dark and light, a stretch for each cell the party was in, in its terrain's colour, and the time now, moving as a march is told.

- **The card at the map's foot**: in Map's Play what happens now is a card at the foot of the map, where the eye is while the party moves: the line being told, an important moment, a roll of yours, a check or question waiting and, once a step is all told, the step summed up (what it was and how long, its story, everything it changed). A step that takes hours (a night in camp) is now told an hour at a time, the map darkening and dawning with the clock, and the map glides after the party's token when it nears an edge. The option is now **A step is told**.
- **The trip's panel, uncluttered**: the party at a glance on top, then **What you do** with the way of travelling and ↶ (Undo step) small in its head, then the tabs, the journal's search, filter and export (⤓) in one line.
- **A result that asks something, as a character is made**: a table's row that leads to a table chosen by the player asks it in the same step of the step-by-step making (one at random until you pick); a step of numbers or points may be asked only of some characters (`when` / `unless`, as a table's), with its fields in Packs. Core's wanderer chooses what the road left them; the Grey Marches' pedlar's child what they kept of the cart, and the fen-born aren't asked what the years left.
- **Points never spent beyond by hand**: in a character's points to spread, **+** stops when the points left don't pay for one more step, its tooltip saying why; _too many_ only shows when an earlier step changed where the values start.
- **A character's steps done in green**: in the step-by-step making of a character, a step done is marked in green (✓), as one gone wrong is in red (a step not asked stays grey); the **Rolls** step's explanation no longer shows its Markdown's asterisks.
- **Travel and scenes played like the map**: in Travel the way is drawn where a map would be while a trip is played (its cells as tiles in their terrain's colour, the way walked lit, the route ahead dashed, the party's token), with the strip and the day's bar over it, the card of what happens now at its foot and night falling on it; the way's cells are folded under it (**Edit the way**). A scene in Campaign shows its place the same way (its terrain, who is there), with the trip's panel beside it; a scene's strip has the day's bar too.
- **How much stops**: one choice in a trip's Options (only what needs you, pauses too, or every important moment) in place of **Skip pauses** and **Stop at every important moment**.

### Packs

- **Core** and **the Grey Marches**: their evenings and nights (and the Marches' grey hour) darken the map in play.

### Fixes

- **Why you can't march, where you look**: when the main button can't be pressed (the day's march spent), the reason is now right under its group of buttons, not after every group (out of sight in a system with many), and the card that sums up the step says it too (_March: Not possible now: …_).
- **The day's bar on a phone**: its hours no longer run into the days' names; a narrow bar shows the days and midday.
- **A number written as text in a roll**: a roll that adds a value holding a number written as text (an action's choice whose id is `'2'`) adds that number, where it used to fail with _needs a number_.
- **A question asked once**: a pause that asks something no longer shows the question twice in the card (once in the moment, once with its choices).

## [0.104.1] - 2026-12-26

### Fixes

- The release of 0.104.0 stopped at its checks (a test of a personal-use pack failed where that pack isn't present), so it was never published; 0.104.1 is the same version, released.

## [0.104.0] - 2026-12-26

### Apps

- **Fixed**: a condition comparing a number written as text (a choice whose id is `'2'`, or a value of the day set from one) with `gte`, `lt`… never held; it compares as the number it is.
- **Steps see the things just given**: an action's steps after one that gives, takes, hands over or tags an item see it so (a parameter `from: acting.carried.keys` lists the one just given; `when: { 'acting.items[params.thing].tags': hallowed }` reads the tag just put on), and the conditions that hold by themselves are worked out again then.
- **An item's own tags**: an effect may change one item's tags while it's held (`acting.items[params.blade].tags: '+hallowed'`, `party.items.mail.newest.tags: '+cursed'`, `-cursed` to take one away, `'=a b'` to set them all): read wherever tags are, kept apart from like ones (it no longer piles with plain ones), told in the journal; Packs' item **Tags** help says so.
- **Experience spent getting better**: a character's points to spread may be those of one of its values (`build: { with: self.values.xp }`, **Points of** in Packs): the step offers as many as it has, takes what's spread from it and keeps the rest; and a step may let each value rise only so far (`rise: 1`, a rank each, **Rises at most**) and only so many of them rise (`higher: 1`, one of two, **Above start**).
- **A fight's order read again each round**: ordered by what each one rolls, a fight may read the order anew as every round begins (`order: { by: participant, value: …, each: round }`; **Again each round** in Packs' fight form), once that round's moment is done, so what its actions did orders the round: a stance each one chose, a fresh roll.
- **How many a list holds**: `.count` after a list (`party.members.count`, `acting.conditions.count`) reads how many it holds, in conditions and in written values (`'{{floor(party.members.count / 3)}}'`).
- **An action taken by another**: an action's step can have someone other than whoever acts take an action, acting in it (`do: actions.keep-watch, by: roles.lookout`; also the one a parameter chose, `by: params.healer`, or a character): its rolls, roll modes and effects are theirs, and the journal names them; with nobody in the role, it isn't taken and the journal says so. **Taken by** in Packs' step form. The steps after one that changes a character by id (`characters[params.who].conditions.wounded: false`, its values) now see the change, as they did for whoever acts.
- **Points that cost more the higher the rank**: a sheet's points to spread may say what reaching each step costs (`cost: [1, 2, 3, 5]`, or by value or group: `{ skills: [1, 2, 3, 5], combat: [2, 4, 6] }`; **What each step costs** in Packs' sheet form); **New character**'s **+** says what the next step costs, nothing goes past the last step priced, and points that buy nothing more may be left.
- **The steps in an order of their own**: a sheet may ask a new character's steps in another order (`order: [name, tables.culture, build.experience]`; **Order of the steps** in Packs): points asked after a table or a choice start from what those steps gave (a culture's skills, then experience on top), and a character made where nobody chooses (a campaign's new player) has them spread by default from there.

### Packs

- **Core**'s _Drink it_ says when it was the last draught; **the Grey Marches**' _Lay it on the altar_ tells what the thing is now.
- **The Grey Marches**: the restless dead's mail may come with a barrow-curse (_Grave-chill_, Survival −1 while carried), lifted at a wayside shrine by **Lay it on the altar**, which otherwise hallows a weapon, so its blows are hallowed. **Core**: the fallen's dented shield is never bought by a trader.
- **Core**'s characters may spend experience on a point of Guard (_Train your guard_), and **the Grey Marches**' companions pay a master from their own purse for a rank in one skill (_Learn from a master_).
- **The Grey Marches**: a fight's order is rolled anew each round, and the _Shieldwall_ braces one more for each three companions in the Company.
- **The Grey Marches**: the lookout keeps the night watch at camp (_The night watch_, under their Stealth: one who nods off wakes _Bleary-eyed_), and **Tend the wounded** asks which companion of Survival 2 or more does it, whoever acts. **Core**: _A breather_ for a companion you choose.
- **Core**'s characters write _What moves them_ right after their name; **the Grey Marches**' companions are told _What the years left_ after their cards are read at the inn, and a skill raised to 2 costs both their points.

### Fixes

- A value of the party (or a place's, the map's, a character's) bounded by another, changed by a step and set to that bound by the next in the same action, was cut to the bound as the action began (a pool set to its new maximum read the old one); it's read again at each step.
- A value bounded by one made of others (a Shadow under a maximum Hope) was cut to the old bound when the same change raised it (more Heart and more Shadow at once lost the Shadow gained); it's read against the new one.
- An item that doesn't carry one of its sheet's fields (given before the field was declared, or without it) read nothing there in conditions and tables (`acting.items.sword.keen`); it reads the field's default now, as the room it takes already did.
- A count of dice written as 0 (`{{today.dice}}d6`, a skill of rank 0) broke the roll; it rolls no dice now, adding 0.
- An effect's value read a trip's facts only by their short names: `'={{trip.routeLeft}}'` changed nothing; full names (`trip.*`, `time.*`) are read there too, as in conditions.
- An action that only another action takes (`when: { trip.doing: { exists: true } }`) wasn't taken when a reaction (`on: { when: … }`) took it; it is now.
- A new character's choice that offers nothing yet (what it offers depends on a step not decided) showed as done (✓); it now says _Nothing to choose yet_.
- **−** in points to spread let a value go below where it starts when the sheet allows none (or no more) to; it stops there now.
- A button that can't be pressed now looks it (dimmed) in every app; most looked just like the others.
- A new character's step that betters something it chose just before (a choice **From** one of the sheet's places, `from: self.places.gear`, as its manual page says) was refused by the sheet's check; it's read now.
- A condition given to (or taken from) whoever acts in one of an action's steps wasn't seen by the steps after it, as its values are (a second wound read as the first); it is now.

## [0.103.0] - 2026-12-24

### Apps

- **Dice of their own**: a pack declares dice with faces of their own (`kind: dice`: what each face counts, its marks, what's drawn on it, its name), rolled by any table, oracle or generator as `2d(dice.feat)kh1 + 3d(dice.success)`; tables read how many dice kept show a mark (`dice.marks.<mark>`); roll modes with extra dice add one and keep by what the faces count. The dice tray draws them with their faces; rolling your own asks for each die's face. Packs has a **Dice** tab to make them.
- **A die named by a value**: a roll may take its die of a pack's own from a value (`d(dice.{{today.die}})`), so an action can throw other dice in other states.

### Packs

- **Core**: the _Fate die_ (a ✕ snag, a ★ boon) and _A twist of fate_, which reads it.
- **The Grey Marches**: _Cast the bones_ at a shrine: three knucklebones (a crescent, a sun, an ember) read by their faces before their total, one more for the _Devout_ (renown 2 or more).

## [0.102.0] - 2026-12-24

### Apps

- **Other kinds of scene**: besides its fights, a system may declare other scenes played on the same stage (`scenes:` in its system; **Other kinds of scene** on Packs' Overview): a chase, a contest, a scene challenge, each with its own name, actions, turns (or none), foes' table and end. An effect starts one by its id (`encounter: chase`); conditions read which goes on as `encounter.scene`; each has moments of its own (`encounter.chase.end`), so what a fight's end does never follows it. The stage and the journal say its name (_A chase, round 2_).
- **An action for each one**: a step that takes another action may do it once for every one a parameter lists (`each:` on a `do:` step; **For each** on its card in Packs, with **the one in turn** among what it gives), asking what that action asks each time.
- **The world's clocks, one by one**: actions may list every progress clock of the campaign's world, those made by hand too (`from: world.clocks.ids`), read each one's name and size (`world.clocks.names[…]`, `world.clocks.segments[…]`) and how many there are (`world.clocks.count`), and fill or empty the one chosen (`world.clocks[params.clock]: 1`); the question names each clock by its name.
- **A thing's own size**: an item field's bound may read the item's other fields (`max: '{{item.segments}}'`), so each one has its own (a clock of four, another of ten).
- Fixed: a step now reads what a step before it in the same action changed on the one acting (a value, a field of their things): a clock filled, then read full. What an action changed in the world after a question (a clock filled once answered) now reaches the campaign, and is told after the answer in the journal; so do a table's changes written with brackets (`world.clocks[params.clock]`).

### Packs

- **Ironsworn: Starforged**, bundled: Shawn Tomkin's game of science fiction as a whole system on Ironsworn's rolls (the character, every move, vows, connections, expeditions, fights for objectives, scene challenges, campaign and tension clocks, the 87 assets), every oracle of its Reference Guide and an example sector map, in Spanish and English (CC BY 4.0); and **Starforged — Launching your campaign**, the Rulebook's truths, your character's start and starship, an inciting incident and a starting sector made step by step (CC BY-NC-SA 4.0), a pack of its own. See the manual's _Bundled packs_ → _Ironsworn: Starforged_.
- **Core's contest** (_A contest_: **Challenge**, **Push**, **Give in**, the party's **Lead**) and **the Grey Marches' chase** (_A chase_: **Run for it**, **Sprint**, **Drop a ration**, **Go to ground**, **Turn and fight**; caught, it becomes a fight).
- **Core's _Take stock_**: every progress clock of the campaign in turn, asking whether it moves on. **The Grey Marches' _Hear the news_**: at Ashford's market or an inn, word of each threat that has begun to stir, and 2 silver to spread the warning and hold it back a segment.

## [0.101.0] - 2026-12-20

### Apps

- **What a fight is fought for, on the stage**: a system may say which of the party's cards are a fight's tracks (`encounter.tracks`: which cards, the field drawn as the track, those said beside it; **Cards that are the fight's tracks** in Packs' fights): on the stage each is drawn on the card of the one it's about, its rank and its track counted in boxes, with the moves that take one of those cards on it; one about nobody here is a card of its own, dashed. A card may be about someone (`items.<id>.about`, read as `item.about`), set by an effect. Effects' keys in brackets read the day's values too (`characters[today.rival]`).
- **Someone new to face**: an action that asks whom, among those here, may let the player bring someone new as the answer (`meet: true` on its parameter; **Someone new may come** in Packs' parameters): beside those here, **＋ Someone new** opens **Who comes?**, where **New** makes them from one of the system's templates and lets you change them before they come (their name, 🎲 rolled when the template has names, picture, values, gear, written texts) and **Known** brings a character of the roster made for the system; during a fight the stage has the same button for one who joins, at a fight in no turns' table at once. **Core**'s _Pick a fight_ and **the Grey Marches**' _Call out_ show it; **Ironsworn**'s _Enter the Fray_ now asks against whom (its foes rolled on the Ironlanders' names, with **Notes** to write).
- **A fight in no turns**: a system may play its fights with no rounds and no order (`encounter.order: { by: none }`), for games where only the players roll: whoever acts takes any of the fight's moves whenever, on the same stage, each move told there in one piece. On top, where whoever acts stands (`position`: conditions of the sheet in a tone, _In control_ / _Foe in control_), and on each foe's card its track, its rank, what it carries, what it is folded, and the moves that fit now; the fight's other moves and **All moves** in the centre. **Ironsworn**'s fights play so, opened by Enter the Fray. A sheet may say more values at a glance under its main one (`glance`, **Also at a glance** in its form): a foe's rank.
- **A roll preset**: a generator's roll may be preset by a value (`preset: '{{params.die}}'`; **Preset to** in its form): when it reads a number the roll isn't rolled, its die shows that number marked _preset_ (_fijado_), the journal says so, and it's never asked of the player nor offered to roll again. **Core**'s _A contest_ takes a `steady` number for your roll; in the **Grey Marches**, a ruin whose place on the map gives its `danger` is that dangerous when delved, not rolled.
- **Rolling again with something given to the roll**: an action that rolls again may have steps before its `reroll:` (`effects`, `set`, `say`), done before the step is played again, so the new roll reads them: a +1, trying harder. **Core**'s _Heave_ forces a chest that held again, +1, for 1 health; the **Grey Marches**' _Look again_ rolls a failed scouting again with +1 to the skill, for the Company's fatigue.

### Fixes

- **Ironsworn**'s moves on a vow (Reach a Milestone, Fulfill Your Vow, Forsake Your Vow…) are no longer offered with no vow sworn.

## [0.100.0] - 2026-12-19

### Packs

- A choice among everything the party carries, whoever has it: `from: party.carried.keys`, each read as `party.items[candidate]`, and an effect on `party.items[params.ware]` changes that very one where it is (a second pile by its key too). **Core**'s _Sell_ and the **Grey Marches**' _Sell at the market_ take anything the party carries, not only what whoever acts has.

### Fixes

- Playing is faster again with values made of items on a sheet (a count of what's held): they no longer work out all of the character's facts each time unless their `where` reads them, and a trip's totals of the actions taken are made once until they change.

- An item given when one of its kind was already held joins it only if it's alike, as fresh: a **Grey Marches** mail found worn no longer makes the next mail worn too, and in **Ironsworn** a second vow sworn no longer starts with the first one's progress. A piece chosen by its key (a vow fulfilled or forsaken, a ware sold, a flask drunk, an item used, a fragment crumbled) is the one that goes, not the last of its kind (Core, the Grey Marches, Ironsworn).

## [0.99.0] - 2026-12-18

### Apps

- **Roll twice**: a table's row may roll the same table again that many times (`again: 2`; **Roll the table again** in its form), telling what each roll gives after its own text and putting together what they change; a row that rolls again, or one that came up already, is rolled anew unless the row lets it repeat (`again: { times: 2, repeats: true }`; **May repeat**).

### Packs

- **Ironsworn**'s rows that say _roll twice_ (Pay the Price, a settlement's trouble, a character's goal, the mystic backlash, plot twists) roll their table twice more by themselves. **Core**'s _Motive_ is now and then two at once; a **Grey Marches** hoard now and then holds two finds in one, their silver added up.

### Fixes

- **Ironsworn**'s moves rolled on supply (Make Camp, and assets that roll it) count the party's supply again: the roll came out as if the action were 10.
- **Packs**' conditions as rows (and a step's values) keep a choice written as text that looks like a number or `true` / `false` (`'2'`, a list `'2', '3'`): it shows quoted in its box and is written back as text, where saving the form turned it into a number that no longer matched the choice.
- Two of **Ironsworn**'s Spanish oracle rows (a combat action, a plot twist) no longer end with the page footer of the book they were taken from.

## [0.98.0] - 2026-12-17

### Apps

- **Rolling again, read closer**: a way of rolling again may ask how many times the roll was rolled again already (`roll.again: 0`, once each), its table's tags (`roll.tags: check`), the row it came out on (`roll.entry`) and the generator's field that rolled it (`roll.field`); a defence rolled against a foe's attack counts as the defender's roll. Picking dice, the dice of all the rolls of one check are shown together and may be picked at once (an action die and a challenge die). In **Ironsworn**, the assets that _reroll any dice_ (by their moves; once per fight; one time only; after a miss) and Forge a Bond's are offered under the move's roll, each die named (action die, challenge die 1 and 2).
- **Rolling again**: a system may let you roll again one of the last step's rolls, for a price (a `reroll:` step; **Roll again** in Packs): a **↻** button under the roll, on Map, in Travel and in Campaign's scenes, asking which roll and, if the system lets you pick, which dice. The step is played again from where it began with only that roll anew, the price paid after it, told in the journal; no turn taken in a fight; a roll you gave by hand is given again. Core's characters have a point of **Luck** for their own rolls; the Grey Marches' Company has **Fortune**, for a roll against a number that failed, won at the shrine and lost to the haunted lights.
- **Undo step**: a trip's last step taken back, up to 20, on Map, in Travel and in Campaign's scenes (**↶ Undo step**, or Ctrl+Z while playing): the time it took, its rolls, what it changed on the party, the map it discovered, the campaign's clock, factions and decks, and its lines in the journals. It asks first when the step changed the campaign's world.
- **Levels and ranks gained step by step**: a sheet says how its characters get better (`advances`; **Getting better** in Packs): when it's ready, what it spends and the steps it asks, the ones a new character has. The character's card offers it (**↑ Level up**) in Characters, on a trip and on a map token, taken when you like: trips no longer stop to ask. Core's _Level up_ and the Grey Marches' rank work this way.
- **A step that's a choice among written options** (a class, an origin, a level's benefit): a sheet's table only chosen (`chosenOnly: true`), read by the steps after it (`chosen.<table>`); choices offer only what the character may take (an entry's `needs`), and may better something it has (`from: self.places.<place>` with `effects`).
- **Choosing instead of rolling as a character is made**: a table's step of **New character** lists its rows under what came up, to take one instead (_Or choose one yourself_); a sheet may say a table is only rolled (`rolledOnly: true`; **Only rolled** in Packs).
- **Skills, resistances and starting scores shared out as many games do**: a sheet's `build` may be a list, each a step of its own with its name; numbers may be **added** to what each value starts with (`adds: true`), be fewer than the values, and be kept for some of them (`only: { 60: [swords, axes] }`). A value that starts at another (health at its maximum) follows it when a later step raises it. Packs' sheet form edits all of it.
- **Written as a character is made**: a sheet may ask for things in the character's own words (`texts`: a vow, a bond, why they joined; **Written as it's made** in Packs), each a step with a table to **Suggest** it, kept at the top of the character's card. Core's _What moves them_, the Grey Marches' _Why they joined_ and _What they saw_, Ironsworn's background vow and bonds.
- **Buying as a character is made**: a choice may be bought, not given (`buy: { with: self.values.silver, price: item.price }`; **Bought with** and **Price** in Packs' sheet form): **New character** lists each thing with its price and **−** / **+**, what's left of what pays for it above them, and takes what's spent off that value. In **Core**, **Supplies** bought with a character's own **Coins** (rolled as they're made); in the **Grey Marches**, **From the market**, with a companion's own **Purse** (2d6 silver).
- **Tables rolled as a character is made, and steps that depend on others**: a sheet may roll tables as a new character is made (`tables:`; **Tables rolled as it's made** in Packs' sheet form), each a step of **New character** (wherever one is made) showing what came up, its results written on the character (`self.items.shield: 1`, `self.values.dread: '{{1d3}}'`); a table or a choice may be asked only of some, by what the steps before decided (`when` / `unless` on `self.*` and `chosen.*`; **Asked when** / **Not asked when**), shown **Not asked** meanwhile. In **Core**, a character's **Past** (a soldier keeps a shield and chooses no kit); in the **Grey Marches**, **Before the Company** (a fen-walker's cloak, a Keld veteran's mail, a hunter's bow, dread…) and **A knack from the wild**, asked only of one whose Survival came to 2.

## [0.97.0] - 2026-12-14

### Apps

- **The same steps wherever a character is made**: a trip's **Add a character** (Travel, Map's Play), a token's **Give it a sheet** and **Make step by step** beside a new player when starting a campaign open the step-by-step wizard over the page. A character half made in Characters is kept as a **draft** as it goes, listed at the top of the list, to go on where it was left (or **Throw the draft away**).

## [0.96.0] - 2026-12-14

### Apps

- **A character made step by step**: Characters' **New character** goes through what the system's sheet asks, one step at a time (its name, the values it gives, what it rolls, each thing it chooses), the steps at the left with what each decided (any to go back to), the step in the middle with the sheet's words, and the sheet at the right taking shape. **Roll this step**, **Roll the rest** (a whole character at random) and **Create now** (the defaults for the rest); its rolls are seen, and rolled again, before it's made.

## [0.95.0] - 2026-12-13

### Apps

- **Buying and selling**: a catalogue's entries read by their id anywhere a value is read (`items.gear.rope.price`, `items.gear[params.ware].price`); one thing handed to another character, its fields and what's inside it kept (`'characters[params.trader].items[params.ware].to': acting`); a parameter listing what someone else carries (`from: 'characters[params.trader].carried.keys'`); a text beside each choice as it's asked (`detail:`, what it costs; **Beside each choice** in Packs' parameters) and choices always asked with **Nothing** to end the action (`optional: true`; **Always asked, with Nothing**); choices of things held named as the things in the trip and the journal. In **Core**, a _Trader_ found exploring, the party's coins and the gear's prices: _Buy_ and _Sell_ (half). In the **Grey Marches**, prices in silver, a pedlar met on quiet roads with wares of his own (a silver off for each point of Charisma past 1, relics bought) and the market's stalls on market day (from the catalogue, no relics).
- **Each time a value is lost or gained**: a moment may come every time a value goes down or up, however it changed (`on: { lost: acting.values.sanity, for: party.members }`, or `gained:`; **Each time a value** in Packs' action and check forms), its `when` / `unless` saying only while it may come. Core's _Hard lessons_ gives a Wounded member 1 experience each time they lose health; in the **Grey Marches**, _Fear takes hold_: each time a companion's dread grows, their nerve die against it, or the Company loses heart.
- **A condition that adds as much as something says**: what a condition adds to a value may be written with what it reads (`adds: { guard: '{{min(map.values.explored, 2)}}' }`, no dice), read again each time conditions are settled, so a curse may grow with the map or the party; out of a trip it stays as last read. Core's _Knows the ground_ (guard as many times as the map was explored, two at most), the Grey Marches' _Among the restless dead_ (Stealth one less for each point of the map's unrest).
- **A roll mode for every roll of whoever rolls**: a roll mode may say itself when it applies to every roll (its own `when` / `unless`; **Every roll when** / **Unless** in Packs' roll modes form), read with whoever rolls as `roller` and what's rolled as `rolled` (its `id`, `pack`, `tags`); a table may say whose roll it is too (`by`; **Whose roll** in its form), as a generator's rolled field does, and a foe's roll is the computer's when you roll your own. In **Core**, a Wounded member strikes at disadvantage; in the **Grey Marches**, a wolf lunges at a companion, who rolls their nerve to keep their feet (_Hold your ground_), and a Terrified one rolls it twice and keeps the lower (_Quailing_), unless their nerve is a d12.
- **A place read slot by slot**: `places.<place>.slots` lists what fills each slot in order (`acting.places.belt.slots[1]`), so a die can pick a slot and an effect lose what's in it by its key; brackets inside brackets are checked as written. In the Grey Marches, the ford's current may tear what hangs in a slot of the leader's belt.
- **A place measured its own way, and things bundled**: a sheet's place may count what's in it by a field of its own (**Measured by**: hands by how many hands a thing takes, bags by its slots), and things may share a unit of room (**Bundled by**: rations three to a slot, coins a hundred); a field an item doesn't carry reads its default. The Grey Marches' hunting bow (both hands, one slot slung) and rations three to a slot; Core's rations five to a thing carried.
- **A value's gains and losses adjusted** (`gain` / `loss` on a sheet's value; **Each gain** / **Each loss** in Packs' sheet form): how much an effect that adds to it, or takes from it, really does, read from how much (`change`) and the character, never turned the other way (`'{{max(1, change - self.values.hardy)}}'`). Core's _Tough_ now also takes one off each loss of health (at least one); in the Grey Marches, dread fills one more each time while nerve is down to a d4.
- **One of a list by its place**: a list read by a place in brackets, counting from 1 (`party.allies.ids[pick]`, with `pick` rolled `1d{{party.allies.count}}`), so a table picks one of the party's allies at random and goes on with it. In the **Grey Marches**, a blow that rolls a 1 in the dark glances off one of the allies riding along (**A blow astray**).
- **What may follow an action** (`follows:`; **Right after** in Packs' action form): an action offered only right after another, by whoever took it and with its choices (the foe struck), beside what it did and taking no turn; play goes on without it until you do anything else. Core's _Follow through_ and the Grey Marches' _Drive it home_ (after a foe stumbles under your blow).
- **Each die says what it's for**: a generator's roll may have a name (`label`; **What it rolls for** in its form, translated under `labels`), said as it's asked of you (_Kael: roll 1d4 for Damage_) and in front of its dice in the moment and the fight's turn; a moment rolled by several tables names each die by its table otherwise. A roll may say **whose** it is (`by`; **Whose roll**): a foe's own roll (its defence) is the computer's when you roll only your own. Conditions told as a sentence (_Kael: now Restrained_, _Kael: no longer Restrained_). A short table's rows, in a fight's turn, are cut to their names when long. Core's **A contest** names its two rolls; the **Grey Marches**' **A blow** gains the foe's own **footing** (a 1, it stumbles for 1 more).
- **A fight that can't be ignored**: in a system whose fights are its characters', one that comes up with no characters on the trip waits (**Add a character**, or **Put it aside**) instead of being dropped, the trip with it; a trip that would start with none says so first. A system says what can't be done with foes here and no fight going on (`standoff`; **With foes here and no fight** in Packs), as Core and the **Grey Marches** do.
- **Starting a campaign** goes from choosing the game to playing it: what, who and where, all already set, and **Play**. A campaign with no trip going on says **what's missing to play** in its Overview. A new trip takes the campaign's characters along, in Map too, without asking.
- **Somebody always acts**: with characters on a trip, the first acts until another is chosen (nothing to choose with only one); **Acting: Nobody** is gone.
- **A new character joins the campaign you're playing**: **Campaign** in New character and in a template's page. Opening a character of another campaign lists it, marked, without changing the **Campaign** filter.
- **A system says which map it's played on** (`startMaps`; **Maps to play on** in Packs' Overview): prepared maps that new ones start from, in Map's **New map**, offered as the system is chosen on an empty map, in Travel (**Play on a map**) and in Campaign's new maps. The **Grey Marches** bring an unmapped march and the Deep Barrows.
- **Choices in the middle of a roll**: a table can be chosen by the player instead of rolled (`choose:`, **Chosen, not rolled** in its form), each choice with its number; as a foe attacks, the fight stops and asks the one it attacks how they react (**Choose for me** and **Always choose for me** behind **⋯**; **The computer makes my choices** in **Preferences**).
- **Free actions** in fights: actions that don't end the turn, so many a round (`encounter.free`; **Free action** beside an action in Packs' Overview), marked on their buttons.
- **Conditions that last until a moment** (`until:`: the end of the fight, until the party camps, the day's end…) and that **keep who gave them** (`givers:`), in a sheet's form; **whom a fight's turns may go for** (`encounter.aimWhere`: nobody strikes one hidden or fallen); a question asked as a foe's turn begins no longer costs that foe its turn.
- **An ally you play**: a bestiary template whose turns in a fight are yours (`played`), and one made as whoever calls it (`copies`): a double, with their values and gear. **Immunities**: a condition says what keeps it off (`unless`). **A roll for each of a list**: a generator's field with `each:`, so a blast rolls for everyone. Each in its form in Packs.
- **Things moved by the rules**: an effect moves what a character carries to another place (`items.<id>.place`: a weapon knocked out of a hand, a torch drawn). The **Grey Marches**' **A light to hand**. A result may aim at one of the party's allies (`party.allies.random`).
- **Another turn at once**: an effect gives whoever it names another turn right after the one going on (`encounter.next`). Core's **Press on**, the **Grey Marches**' **Seize the moment**.
- **Fights go faster**: each turn takes about half the time to work out, most of all with characters who carry a lot and long journals.
- **Folded groups** on a character's sheet (`folded`): only the values that aren't as they start, and a button for all of them; a box in a sheet's form.
- **Seeing ahead**: an effect decides the nearest places of a discovering map without going (`place.ahead`), and the checks a system foresees (`discover.foresee`) are rolled for them already. Core's **Explore** sees one; so does good scouting in the **Grey Marches**.
- **Changing sides**: an effect makes a foe one of the party's allies, or turns an ally on it (`characters[params.foe].side: party`), in a fight too; whoever does so as its turn begins goes for its old friends.
- **Choosing several**: an action may ask for several at once (`most:` / `least:` on its parameter, **At most** and **At least** in Packs): click each, on the foes' cards in a fight or in the box, then **Continue**; `each:` goes over those chosen, on a roll or on a change. An action done to every foe here is taken from the fight's bar, no longer aimed at one.
- **Variables inside a condition's text**: a condition's value with a variable inside reads with it written in its place (`acting.items.tags: 'help-{{params.move}}'`), as `set:` and texts already did; only a whole `'{{…}}'` was read before.

### Packs

- **Ironsworn**, bundled: Shawn Tomkin's game as a whole system (the character, every move, vows, journeys, bonds, fights without turns, the 78 assets), its oracles and an example map of the Ironlands, in Spanish and English (CC BY 4.0); and **Ironsworn — Your world**, the rulebook's truths and regions' impressions (CC BY-NC-SA 4.0), a pack of its own. See the manual's _Bundled packs_ → _Ironsworn_.
- **Core**: a foe's blow asks how you take it: as it comes, or ducking once a round for one more guard.
- **Core**: **Dig deep**, a free action: a point of morale for a guard until your next turn. **The Grey Marches**: **Size one up**, **Mercy** for an outlaw on its last legs; **Shout one down** and **Shake it off**, free actions too.
- **Core**: **Call your likeness**, your double in a fight; a foe's sweep lets each of you choose how to take it. **The Grey Marches**: **Call up the mist**, a companion's double in the dark; nobody behind a shield is rattled.
- **Core**: **Win it over**, a foe at 1 health on your side for 2 morale. **The Grey Marches**: an outlaw begging for mercy may swear itself to the Company, and break its oath once the silver is gone.
- **Core**: **Swing wide**, a blow at two foes. **The Grey Marches**: **Lay about**, a blow at as many as a companion's rank and one more.
- **The Grey Marches**: a blow that lands asks how the companion meets it: whole, ducking aside (their Stealth turned aside) or on a shield (Shieldwall); each reaction in a round turns aside less, more so while rattled.
- **The Grey Marches**: the map of the Hollow Hills found in a hoard is now kept as gear; scouting by the lie of the land with it, the d6 is rolled twice and the lower kept (_Well equipped_).

### Fixes

- **Trips**: what comes up as a place is entered reads those present there (`present.*`), no longer those of the place just left.
- **Trips**: a parameter's choices that are numbers are compared as numbers in its `where:` (how many to spend, of those there are); none was offered before.
- **Oracle**: **Context** asks for the values a table reads in its conditions' values (`gt: '{{challenge}}'`) and in worked-out values (`{{floor(…)}}`), and for those its own conditions read though an entry passes them on with `set:`; such a table rolled by hand said nothing.
- **Trips**: a choice listed from a catalogue reads the action's parameters in its `where:` when it's asked; they were missing then, so it could list nothing.
- **Trips**: what an action's step rolls sees the action under way (`trip.doing`), as the manual said; it was missing, so one table couldn't serve several actions.

## [0.94.0] - 2026-12-04

### Apps

- **Numbers to arrange as a character is made**: a sheet may give a new character a set of numbers to arrange among some values, one each (`3, 2, 2, 1, 1`), alone or before the points it spreads. Characters' **New character** shows each value with the numbers as buttons, a number another value has swapping them; Packs' sheet form has **Numbers** beside **Points**.
- **A max that conditions lower**: a value bounded by another (health under its max, momentum under a max momentum) reads that one with what conditions and items add to it: a condition that takes a point off the max takes the value down to it.

### Packs

- **The Grey Marches**: a new companion arranges 1, 1, 0, 0 among their skills (the two they were trained in), then spreads their 2 points.
- **The Grey Marches**: a wounded companion's max health is one less until they're tended, and their health falls to it.

### Fixes

- **Trips**: an action's `set:` step reads its variables (`'{{today.result}}'`); it kept them as written.
- **Trips**: an action taken by another's step sees that one under way (`trip.doing`) in its own conditions.

## [0.93.0] - 2026-12-04

### Apps

- **Weather that doesn't reach everywhere**: a system's rules say where each weather slows the march (**Only when** / **Not when** in Packs' **Rules → Weather**, a condition on the place the party is in): a storm that stops travel outside need not stop a party underground.
- **Pieces kept open by the map's own sheet**: a map laid piece by piece may stay open until a value of the map says (the rooms it was rolled to have), not only a number of pieces.

### Packs

- **The Grey Marches**: no weather above slows the Company in the Deep Barrows. **Core**: a storm doesn't reach indoors.

### Fixes

- **Pieces**: what a room's contents leave on the place (a crypt left restless, a value of the place) is the room's, not the cell first stepped in: coming back into the room, it's read again.

## [0.92.0] - 2026-12-03

### Apps

- **Choosing as a character is made**: a sheet may have a new character choose among a catalogue's entries (a weapon, two things of a kit): Characters' **New character** lists them, with what each is, and waits until each choice is made; what's chosen is in its items. A character made on a trip or a token gets what the sheet gives by default. Packs' **Sheet** edits them under **Chosen as it's made**.

- **Conditions that last some time of the journey**: a sheet's condition may last minutes of the trip's time (`lasts: minutes`), counted down as the party marches, rests or waits, fight or not; the character's card shows the time left (_1 h 15 left_). Packs' sheet form offers it.
- **Packs**: a table or condition reads an item of the system's catalogues that nobody holds with its catalogue's tags and numbers (`party.items[params.spell].level`).

### Packs

- **The Grey Marches**: the hedge-witches' cordial also leaves whoever drinks it _Heartened_, +1 Survival for four hours. **Core**: the healing draught leaves them _Steadied_, +1 guard for an hour.
- **The Grey Marches**: a new companion chooses two of a rope, a torch and a backpack (a rope and a torch when made on a trip). **Core**: a rope or a torch.
- **The Grey Marches**: as a companion rises, only the skills not at their top yet are offered; with one left, it's taken without asking.

### Fixes

- **Trips**: an action whose question is asked only when something holds (a foe, for what needs one) is no longer greyed out when that question would list nothing.
- **Trips**: tables read an item nobody holds as 0 during a trip too (`party.items.<item>.count`), not only in the trip panel's previews.
- **Trips**: a question whose choices are kept by a condition (`where:`) offers only those; it offered all of them.

## [0.91.0] - 2026-12-03

### Apps

- **Dragging with a finger**: a character's items between their places, and Packs' cards whose order matters (checks, actions and their steps, factions, ways of travelling…) and ordered tags, move by their handle ⠿ with a finger as with the mouse: a copy follows the finger, the list scrolls by itself near its edges, and the places an item doesn't fit are dimmed. On a touch screen the handle is a finger's size.

## [0.90.1] - 2026-12-03

### Fixes

- **Trips**: an action whose first question lists a catalogue's entries (buying, learning an ability) is offered while there's something to choose; it was greyed out, as if there were nothing.

## [0.90.0] - 2026-12-03

### Apps

- **Map with your fingers**: a finger on a token drags it (the party too, walking there on a trip), as the mouse does; elsewhere it still drags the map.
- **Packs on a phone**: a form's fields one under another wherever two don't fit (on a phone or a narrow panel, in the Oracle's editors too); lists that are a table on a wide screen become folded cards, and tables read across (weather and land models, a calendar's months) scroll sideways inside their box; nothing in Packs is wider than the screen any more.
- **Travel on a phone**: on a trip, what you play comes first (the day, the actions, the journal and the party), the way under it, once the way has more than one cell.
- **Characters, Campaign and Notes on a phone**: tapping the entry already open in a list (in every app) shows it, instead of nothing; a character's boxes, dots, bars and an item's buttons a finger's size, an item's fields in one row; a long filter by tags folded to the first dozen and **+N**; a note read in one scroll, what links to it under the page; less room kept for scrollbars on a touch screen.

## [0.89.0] - 2026-12-03

### Apps

- **On a phone**: every app shows one thing at a time, chosen in tabs at the bottom (the list or what's open; in the Oracle **Tables**, **Roll** and **History**), and what you choose opens at once; nothing is wider than the screen any more, and the help slides up from the bottom. The Oracle's **Roll** stays at the bottom of the screen, under your thumb, and its history no longer pushes what you roll out of sight. On a tablet, the list beside what's open, and the help (and the Oracle's history) over them.
- **Map with your fingers**: two fingers pinch to zoom and drag the map; one finger drags it, or paints with the tools that paint. On a phone the map has the whole width, its tools a row under it, its panel a sheet below; messages show at the top, clear of the buttons. The Manual on a phone: its contents or the page, in tabs.

## [0.88.1] - 2026-11-28

### Fixes

- **The Oracle's card table**: a deck's draw keeps one card in play, the one before it going to **Discards** (no longer three in a row, like a hand); opening another deck gives it a table of its own, never dealing onto the cards of the one before; and a card without a face (a deck of your own with words only) is dealt and turned over with its words written on it, where it used to deal nothing.

## [0.88.0] - 2026-11-28

### Apps

- **Packs and the Oracle**: a new table, oracle, generator, deck or part of a system, and a row added in a form (a month, a place, a piece…), is written with its sample texts in the pack's base language (_Primer resultado_ in a Spanish pack), not always in English.

## [0.87.0] - 2026-11-28

### Apps

- **The table in the page**: the Oracle's **Roll** and **Draw** play on a table in the page itself, never a dialog opened and closed for each roll (Map's Oracle panel too, as narrow as the panel). The dice lie where they fell until the next roll; click the table, or throw the dice across it, to roll again. A deck's cards stay on the table, the last three in sight and the one before on **Discards**, until it's shuffled, and **Shuffle** gathers them and riffles there; a spread is dealt face down and turned there. The Oracle never waits for your hand (**Who rolls the dice** is for trips and scenes); the result card shows what came up without drawing the dice or the cards again.
- **Dice with body**: a d6 and a Fudge die roll as cubes in 3D, a d2 as a coin, landing on the face rolled; the other dice keep their light from above as they turn; a die's face changes as it turns over, no longer flickering.

## [0.86.0] - 2026-11-28

### Apps

- **Oracle**: **New ▾** makes a table, oracle, generator or deck of your own and opens it to fill in and roll, without going to Packs; with no pack of yours yet, one is made for it (_My tables_).

## [0.85.0] - 2026-11-28

### Apps

- **Notes**: pages show pictures of the image library: **Picture** over the text chooses one (with a caption), and a picture dropped or pasted on the text is kept in the library and shown where it fell; read, each is the page's width at most with its caption under it, and under the text being written each shows small. The campaign's **Log** notes take them too. Exporting as .md files puts them in a `pictures` folder the pages name, and importing keeps them in the library again (once). **Your images…** says which pages and Logs show each picture.
- **Notes**: a bar over the text writes Markdown for you: bold, italics, struck out, headings (a menu, each at its size), lists, quotes, a link to a page or the game's (Ctrl+K, the selection kept as its text) or to a website, a picture, a table, and **? Markdown** (F1) showing the summary in the help column; each pressed again takes its format off, with its keys in its tooltip and in **Keyboard shortcuts**. The campaign's **Log** notes have it too. Links to websites show ↗.

### Formats

- **Notes**: a page's picture is written `![caption](picture:<id>)`, a reference to the image library.

## [0.84.1] - 2026-11-27

### Fixes

- **Cards on the table**: a card no longer shows through the one over it when the pointer is on it (the Celtic cross's crossing card).

## [0.84.0] - 2026-11-27

### Apps

- **Cards on the table**: the Oracle's **Draw** plays the draw on a card table, as **Roll** throws dice: the deck face down with the cards it has left; click it, or drag its top card where you want it, and the card is dealt and turned over (upside down when reversed). A hand or a spread is dealt face down to its places and turned card by card, or all at once. While the computer draws, it deals and turns by itself; a card the computer drew for an important moment of a trip is dealt the same way before the moment is told. A deck gathered for a draw, or by **Shuffle**, is seen: the cards drawn go back face down and it's riffled. A swish of paper is heard (**Sounds on the table**, once _Dice knock on the table_; **Dice and cards move**, once _Dice tumble as they're rolled_).
- **Your own draws**: when you roll your own (**Who rolls the dice**), a trip's draw from a deck waits for you as a roll does (the Grey Marches' omens at dawn): **Draw** deals it on the card table; behind **⋯**, **Choose the card I drew…** (a deck of your own, and whether it came out reversed), **Draw it for me** and **Let the computer roll from now on**.
- **Packs and the Oracle**: a deck's form has **Its back**, **Either way up** (never, half each, or another chance) and, when on, a **Reversed text** for each card.

### Packs

- **Core**: _A contest_ says who wins (_63 against 41: you win_).
- **Core**: the tarot's cards come out upright or reversed as they're drawn, each with its own reversed meaning (no more a roll of _Which way up_, which is gone).
- **The Grey Marches**: one hedge-witch's card in four comes out reversed, saying its reversed text; the Lantern reversed leads the Company astray (−1 morale instead of +1); the hedge-witch's cards have a back of their own.

### Formats

- **Packs**: a deck's `reversible` (`true`, or `{ chance: 0.25 }`): its cards come out upright or reversed as they're drawn, a reversed one upside down, saying its `reversed` text (overlays' `reversed:`), and what it leads to sees `reversed: true`. A deck's `back`: a pack's image for its cards' back on the card table. Nothing older changes meaning.

## [0.83.0] - 2026-11-27

### Apps

- **Styled texts**: results, cards, a trip's journal and important moments, the rows of a roll's table and Campaign's **Log** show what a pack writes in **bold**, _italics_, a colour or underlined; the Oracle's forms say how in a result's help. Exports keep bold and italics (Markdown) or none (Lonelog, the command line).

### Packs

- **Core**: the poker deck's red cards say their suit in red.
- **The Grey Marches**: each reaction in its colour (hostile in bold red… eager to help in underlined green), the Wyrm's omen in bold red, rumours in italics.

### Formats

- **Packs**: styled spans in any text, `[text]{red}`, `[text]{green underline}` (colours `red`, `orange`, `yellow`, `green`, `blue`, `purple`, `grey`, and `underline`); a name that isn't one is warned about when the pack loads. Nothing older changes meaning.

## [0.82.0] - 2026-11-27

### Apps

- **Notes**: the first time it opens with no pages, a **Welcome to Notes** page in General, a cheat sheet of what it's for, the Markdown it reads and its links; the manual has a summary of Markdown too.
- **Map**: opening the Grey Marches' example map adds their example pages to its campaign in Notes, those it hasn't yet (before, only Notes' **⋯** added them).
- **Characters**: when a system gives new characters points to spread among their values, **New character** asks for them (each value with − and +, the points left, what may not be) and makes the character once they're all spent; what the sheet rolls from them (a health from a stat) is rolled after. **Points to spread** in the Packs app's sheet form.

### Packs

- **The Grey Marches**: a new companion spreads 2 points among their skills, none above 2.

### Formats

- **Packs**: a sheet's `build` (`points`, `values`, `max`, `min`, `lower`): points a new character spreads among some values as it's made. Nothing older changes meaning.

## [0.81.0] - 2026-11-26

### Packs

- **Core**: **Call the hound** brings a hound that runs with the party, fights on its side and bites on its own turns; foes may go for it too. **The Grey Marches**: with a patrol of the Vale here and the Vale thinking well of the Company, **Ask for an outrider**: one rider comes along while the Company is in the Vale's lands, fighting at its side, each foe set against one of them.
- **Core**: a foe that fell may leave a dented shield, a step down its wear. **The Grey Marches**: the restless dead may leave a rusted mail shirt, a step down its wear die.
- **Core**: a shield carried adds 1 to its carrier's new **Guard**, and each foe's blow loses that much. **The Grey Marches**: a hoard's rare prize may be a fen-walker's cloak, +1 Stealth while worn.

### Formats

- **Packs**: a bestiary's template may be on the party's side (`side: party`): its copies are the party's **allies**, going along with it, fighting on its side and playing their own turns (`encounter.allies`, `encounter.alliesAim`). They're `party.allies.*`, not among `present.*`. New ways to aim: `party.fighters` (members and allies) and `present.fighters` (the foes), each `.random`, `.lowest…`, `.highest…` and `.spread` (one each). **Side**, **An ally's turn** and **An ally aims at** in the Packs app; **Ally** in a trip's Here. Nothing older changes meaning.

- **Packs**: an effect may change the newest item given (`party.items.mail: 1, party.items.mail.newest.wear: -1`): a piece found worn down, while the one already worn stays as it is. Nothing older changes meaning.
- **Packs**: a sheet's value may take what the items add while they count (`plus: { sum: items.stealth, where: { place.tags: worn } }`), on top of what it keeps: a cloak worn adds its Stealth, and it's gone once the cloak is in the bags; the card's value says why it reads so. **Items add** in the Packs app's sheet form. Tables read every item a character holds by its key (`acting.carried.keys`), so an action may ask which one, wherever it is. Nothing older changes meaning.

### Fixes

- **Trips**: a check sees what the checks before it, at the same moment, set on the place's own sheet: a room marked as a lair as it's entered skips the encounter check after it there (before, it read the room as it was when the moment came).

## [0.80.0] - 2026-11-26

### Apps

- **Campaign**: the Log's notes are written and read as pages of Notes: typing `[[` suggests the campaign's pages and the things of your games, a link opens its page in Notes (or makes it in the campaign, when it isn't written yet) and a thing of the games shows its name and opens in its app. `Ctrl+Enter` saves a note, `Esc` leaves it.
- **Notes and Campaign**: icons where they say what they do: **Read** and **Edit** a page are an eye and a pencil, the pages in **Linked here** and **Not linked** have a page's sign and the Log a campaign's, **Link** is a chain; in the Log, **A note here** is a pencil with a plus, **End the session** has a square and **Export** is a download arrow.
- **Every app**: every search box shows a magnifier.

## [0.79.0] - 2026-11-26

### Apps

- **Notes**, a new app: your own notes in Markdown, kept in this browser, by campaign (and **General**), with folders; links between pages (`[[Old Tobin]]`, to a heading, with another text) and into the games (`[[character:kael]]`, `[[map:<id>#0608]]`, `[[faction:<campaign>/<id>]]`, `[[campaign:<id>]]`), suggested as you type `[[`; beside each page what links to it (pages and the campaign's Log), what of the game it names or points at it, and where its title is written unlinked (**Link**); a search; renaming moves the links; **Export** as a .zip of .md files (for Obsidian or SilverBullet) and **Import** them back.
- **Every app**: **Preferences → Notes app** has **OpenTabletop Notes**, the default: a character's, cell's, place's, faction's or campaign's note opens its page there (made if it doesn't exist yet, linking back to the thing), and **✎** writes one while the note is empty.
- **Campaign**: deleting a campaign keeps its pages of Notes, in General.

### Packs

- **The Grey Marches**: example pages for Notes (the campaign's front page, Ashford, the ferry, Hollow Gate, Brenna the ferrywoman, the Iron Clans; in English and Spanish), and the example map's notes point at them.

### Formats

- **Backups**: they keep the pages of Notes (older backups have none).

## [0.78.0] - 2026-11-26

### Apps

- **Campaign**: a **Log** tab, the campaign's journal: every moment of its trips and scenes (on its maps, in Travel, its own scenes), kept as it's played, so it stays when the trip is deleted; the world's lines, what you rolled by hand in the Oracle, and your own notes, written anywhere in it; by **session** (**Start a session** / **End the session**) and by day; **Show** (the story, the rules, everything), **Played in**, a search and **Export** as Markdown.
- **Campaign**: the Log's **Export ▾** also writes it in [Lonelog](https://lonelog.org/), the notation of solo logs: sessions and days as scenes, actions (`@`), rolls against a number (`d:`), tables' results (`tbl:`), what came of them (`=>`), the world's clocks (`[Clock:…]`), your notes as prose between them.
- **Map, Travel and Campaign**: a campaign's **Timeline** is the world's only: a trip's arrivals, places found and encounters no longer go there (they're in the Log).
- **Every app that shows a trip**: a moment that begins with checks that didn't come up is named by the one that did (_Shrine_, not _Toll doesn't come up…_).

### Formats

- **Backups**: they keep the campaigns' journals (older backups have none).

## [0.77.0] - 2026-11-20

### Packs

- **Core**: every deck has its faces: the tarot with the 1909 Rider–Waite–Smith pictures (public domain), upside down when reversed; the poker and Spanish decks, the Lenormand, the runes and the dominoes drawn; the Celtic cross laid as on the table. **The Grey Marches**: the omens, the hedge-witch's cards and the way down drawn with their icons, the hedge-witch's reading laid out, its cards upside down while the Wyrm is close to waking.

### Formats

- **Packs**: a card's or a deck's `face` (`image`, `corner`, `symbol`, `icon`, `pips`, `ink`, `turned`); a generator's deck field's `at` and `across`. Nothing older changes meaning.

### Apps

- **Oracle, Travel and Map**: cards are drawn as cards: a card drawn shows its face beside what it says, a hand lies in a row and a spread as on the table (the Celtic cross as a cross and a staff), and a trip's journal draws them small beside their line. A reversed tarot card is upside down.
- **Oracle and Packs**: a deck's form has **How its cards look** and each card **Its face** (a pack's picture, or an index, a sign, an icon, a domino's pips, an ink, and **Upside down when**), with the card as it looks; a generator's deck field has **On the table** (column, row, across).

- **Every app**: pictures are kept **whole**, in their own proportions (a landscape, a full-length figure upright), up to 2048 px, no longer cut to a square of 512; **Frame the face** chooses the square shown where a picture is small (lists, a fight's cards and order, a trip's Party tab, a map's token).
- **Map**: a cell and a point of interest have a **picture** (in the cell's panel, and in Play over the trip while the party stands there); **Map settings → Picture under the map** puts a picture under the cells (a real map, a scan with its own grid), fitted by hand (size, moved by hundredths of a cell) with the cells made see-through over it, in exports and prints too.
- **Characters, Travel and Map**: a character's card shows its picture whole, beside its values (or above them when it's wide), a click shows it full size.

- **Every app**: **Your images…** in the app switcher shows the image library on its own: every picture you added, those nothing uses apart (**Not used**), renamed, tagged or deleted there, each with what uses it (**Used by**: a character, an item it holds, a trip, a map, a pack's item or template); deleting a picture anywhere says first what uses it.

## [0.76.0] - 2026-11-20

### Apps

- **Map**: images you import (icons, terrain symbols, tokens' icons) are kept in your image library too, so every map offers them under **Custom**; choosing one copies it into the map, whose file still carries it. Maps you open add their images to the library the same way. **Delete custom icon** is now **Remove it from this map**: the library keeps it.

## [0.75.0] - 2026-11-20

### Apps

- **Map**: a token with a sheet has a **portrait** (chosen from the image library; one placed from the bestiary shows its template's picture) and **Show its picture**, which draws it with the portrait in place of its icon, clipped to its disc, on the map and in exports and prints.
- **Map, Characters and every app's Export…**: files carry their pictures: a map saved, characters exported and an export .zip bring the portraits, banners and items' pictures they use, and opening or importing them adds those to your image library.

### Formats

- **OTD**: a bundle's `images`, the image library's pictures its data names, each a data URL with its name, size, tags and use; the export .zip's `images/`.

## [0.74.0] - 2026-11-20

### Apps

- **Characters, Travel and Map**: a party has a **banner** on top of its sheet, where a character has its portrait, chosen from the image library the same way (framed wide); it goes with the party to its trips and flies over the party's band in a fight.
- **Packs, Characters, Travel and Map**: pictures for items and templates: **Its picture** on an item of a catalogue (Packs' **Items**) and on a template (Packs' **Bestiary**, or its page in Characters), yours and kept in this browser, not in the pack, so bundled ones can have one too; an item's row shows it (or one of its own, chosen on the row), and a template's copies have it as their face in fights and lists unless they have a portrait of their own.

## [0.73.0] - 2026-11-20

### Apps

- **Characters**: a character's **portrait**, the square beside its name: a click opens the **image library**, shared by every app (your pictures, searched by name or tag, named and tagged), where **Upload an image…**, a picture dropped or pasted, is framed first (dragged, zoomed, turned, flipped, with a preview) and kept shrunk. The portrait is the character's face in the roster's list, on a fight's cards and in the round's order, and on its card in a trip's **Party** tab.

## [0.72.0] - 2026-11-20

### Apps

- **Map**: a step on a trip takes about half as long, and no longer slows down as the journal grows: Play copied the whole trip (its journal too) each time it only looked at it, several times a step.
- **Characters**: a character whose values are made of their items (armour, load) is worked out faster after each step.
- **Every app**: **Keyboard shortcuts** (the keyboard in the top bar, or the <kbd>?</kbd> key) lists the app's keys by what they're for, and the ones every app shares; a button's tooltip shows its key as keys' caps (_Undo_ <kbd>Ctrl</kbd>+<kbd>Z</kbd>).
- **Dice**: a roll against a number says what it needs: _You need 4 or less_ on the dice table and on a roll waiting for you, then _Success_ or _Failure_ as the dice stop; the Oracle's result card and a trip's journal say how it went (_Against 4: Success_).
- **Oracle and Packs**: a table's **Against** (under its dice): the number its roll is compared with (at or under, under, at or over, over), so its entries go by how it went and need no range.
- **Oracle**: a table whose dice read a value only a trip or a map has (a die's size: a map's Finds die, a piece's wear) asks for it, its box marked, and **Roll** waits for it instead of failing; rows that read the table's own roll (`dice.doubles`, `against.success`) are no longer greyed out as impossible.
- **Characters**: a new character shows what its sheet rolled for it (_Rolled as it was made: Max health (1d3+2): 5_) with **Roll again**, while it plays nowhere and nothing has changed those values.
- **Dice**: the Oracle's **Roll** throws its dice across the table, by themselves to watch while the computer rolls (a click, **Skip** or <kbd>Space</kbd> shows the result at once); in a trip, the computer's roll behind an important moment is thrown the same way before the moment is told.
- **Map**: a tool with keys of its own lists them at the foot of its panel (**Keys of Terrain**, folded to a line, its state remembered): drawing with the keyboard, the brush's size, finishing a line… <kbd>?</kbd> now shows the shortcuts; Help is the **?** button.

### Packs

- **Core**, **the Grey Marches**: their dice of a map's or a piece's value no longer pretend to be a d4 with nothing to read (`max(…, 4)` gone); the Grey Marches' worn-out armour throws away the piece its roll was for, not another of its kind (`acting.items[params.piece].count: -1`, `.count` now accepted in effects).
- **Core** and **the Grey Marches**: _Against the odds_, _Scouting ahead_ and the locks are rolled against their number (`against:`), so you're told what you need; a table's new `against:` key, and `against.success`, `against.margin` and `against.target` for its entries.

## [0.71.0] - 2026-11-19

### Apps

- **Characters**: a value's base and what it reads now side by side: the box edits the base, and when a condition adds to it what it reads now is beside it, larger, marked ↓ / ↑ (it was a link under it, _Reads 3 now_); a value made of others is a number after an _ƒ_, no longer a greyed box. A click on either opens a small sum beside it (_Base 1 · Burdened −1 · Now 0_) in place of sentences unfolded under the value.
- **Dice**: a die in your hand, before it's thrown, says what it is in the middle, where its number will be (_d6_), no longer written small under the face.
- **Map**: walking on a trip is quicker on a slow computer: a step by key took about twice as long, mostly planning a way that looked through every cell of a sub-map beside the party (a town, a barrow) it would never go into; zooming no longer draws every text again at each turn of the wheel, only once it stops; the example maps open a little sooner.

### Packs

- **Core**: **Trouble on the road** rolls how many foes come (`1d3!1`, a 3 brings another 1d3), so the dice shown are the foes; it rolled a `1d1` that always came up 1 and hid the real roll inside.
- **The Grey Marches**: _A parting blow_ has no roll of its own (it rolled a `1d1`): it always falls on its one result.

## [0.70.1] - 2026-11-19

### Apps

- **Every app** starts faster: the bundled packs' YAML is read when the apps are built, not each time one opens (on a slow laptop, about a second less), and the manual is read only once it's opened or searched.
- **Map** opens a map faster: the map is drawn once as its icons come, not once for each icon, and no longer drawn twice when the map opened has another style.

## [0.70.0] - 2026-11-19

### Apps

- **Dice**: a table's roll is drawn as the dice it asked for, and what its row rolled inside it after, smaller, under _in the result_ (a foe's `1d6`, then its `1d3` of harm), in fights, the journal and the Oracle's result; the Oracle throws only the dice asked for. A `1d6` no longer looks like two dice.
- **Dice**: every die drawn as a real solid, lit from above, what it is written small on it when large: a d3 as a d6, a d5 as a d10, a d2 as a coin (none round any more); while they tumble, their faces turn only through those they have (a d3 showed up to 6).
- **Characters**: why a value reads what it does: under it, _Reads 3 now ↓_ when a condition adds to it, _How it's made_ for one made of others; a click unfolds the sums (_Stealth 3 = 4 − 1 Burdened_, _Load 5 = Rope 2 (×2) + Mail shirt 2_, _Capacity 12 = Max health 5 × 2 + 2_). A fight's cards and the party at a glance show the value as it reads now, marked ↑ / ↓ (they showed it without what conditions add).

## [0.69.0] - 2026-11-19

### Apps

- **Fights**: why something happened on a turn is seen: the dice a system's rule rolled in its own condition (a foe's nerve, 2d6 against its Morale) are drawn under the rule's name; the last turn beside the closing card no longer repeats what the card says; a roll you made is marked _your roll_ (it said _rolled by hand_ of dice thrown on the table too); why something can't be done reads plainly for lists (_the place isn't tagged ferry_, not _the place's tags is nothing, not ferry_).
- **The Grey Marches**: a foe's blow says its harm as a companion's does (_The bandit lands a blow: 2 harm_), the wolves', the restless dead's and a parting blow's too.
- **Fights**: anyone's **whole sheet** from their card: the small **☰** in a card's corner shows it in the log's column (what they are, every value, condition, item and tag), and **×** brings the log back.
- **Fights**: those who went keep their faces on the closing card (they showed initials); the step that ended a fight isn't told again in the trip's panel after **Continue**; a reaction taken for each companion says who it changed (_Kael: Renown +1_, not _Whoever acts_); a way of travelling that can't be taken says why without code marks.
- **Packs**: foes that **follow the party** when it moves on (a chase): a bestiary's or a template's `follows`, always or while a condition holds, read with each one acting (**Follows the party** in the Bestiary tab). Those that follow come along to the next place (_They follow you here_); the rest are left behind as before.

### Packs

- **The Grey Marches**: wolves and bandits follow the Company while they mean harm, so falling back and marching on leaves it beset again at the next place; bandits can't keep up with horses, and **Throw them meat** (two rations) leaves the wolves gorging, no longer hostile, and behind.
- **The Grey Marches**: a foe whose nerve breaks is named (_The bandit loses its nerve_, then _turns tail and flees_), and a blow no longer adds _A blow, aimed at one of them_ to each turn.
- **Core**: **Get away** now costs a day's food, and the foes stay behind; **Run** is free, but they follow.

## [0.68.0] - 2026-11-19

### Apps

- **Trips on a map**: in a room (a region played as one place) the party keeps its cell. A step across the room takes a step's time, as the system reckons any step, and enters nothing: only crossing its edge is entering a place (its checks, its encounters). Doors inside a room work as any door. Clicking a cell of the room walks there; **clicking a door** walks to its side of it and opens the trip's panel.
- **Packs**: what's at hand where the party stands: `place.connections.<kind>.near`, the connections touching its cell (a parameter's `from: place.connections.door.near`), and `place.at.*`, the cell's own values in a room (`place.at.bar: 1`). **Minutes a step inside a room** in Rules (`travel.insideStep`; `0` for a system that counts time by room).
- **Packs**: a choice the trip lists with only one to choose (one door at hand, one character) is that one, not asked; with none, an action that asks for it first isn't offered (_Nothing here to take it on_).
- **Map**: a new dungeon or town of hexes is at a site's scale (3 m a cell), as one of squares is.

### Packs

- **The Grey Marches**: in Ashford, the Wet Ferret has a bar (**Stand a round**, only by it: a silver each, morale +1, once a day) and a cellar behind a locked door inside the inn (**Pick the lock**, only at the door). **Force the door** is on the barred door at hand.

### Fixes

- **Trips**: a table's effect setting one chosen connection to a word (`'place.connections[params.door].state': open`) was dropped.

## [0.67.0] - 2026-11-19

### Apps

- **Packs**: a condition can add to values while it holds (**Adds**, `adds: { dodge: -10 }`): tables, conditions and the card read the value with it, the value itself unchanged; the card says what it reads now.
- **Packs**: one connection leaving the place can be chosen and changed alone (`from: place.connections.door.ids`, `'place.connections[params.door].state': open`), shown by its name or its kind and side (_Door (north)_); a piece's exit values may roll dice as it's laid (`lock: '{{1d20}}'`, each exit its own), and a catalogue of pieces says what every exit of a kind has (**What exits of each kind have**, `exits:`).
- **Packs**: an item named by its key tells what it is (`acting.items[params.item].id`), so one action an item's **Use** takes can serve several items and tell them apart.

### Packs

- **The Grey Marches**: a Burdened companion's Stealth reads one less.
- **The Grey Marches**: **Force the door** asks which barred door to break open, only that one opens, and each door's bar is rolled as it's laid: the heaviest is always heard.
- **The Grey Marches**: **Drink it** rolls _The cordial drunk_ only for the cordial, ready for anything else drunk.

## [0.66.0] - 2026-11-18

### Apps

- **Packs**: an item of a catalogue can be held unknown (**Unknown as**, `unknown: { name, description }`): given so (`acting.items.<id>.unknown: 1`), it's shown and told by what it looks like until it's identified (`acting.items.<id>.known: 1`, using it, or its **?** button on the card); tables read `items.<id>.unknown` and `.known`.
- **Packs**: an item can have a **Use** (`use: actions.<id>`): on a character's card in a trip, a **Use** button takes that action with them acting and the item as `params.item`; used unknown, it's identified first and the journal says what it was. Such an action is no button of its own.

### Packs

- **The Grey Marches**: the hedge-witches' cordial is an item, found in a hoard or a grave-goods chest as _A stoppered flask_: **Taste a flask** (Survival) knows it, its **Use** drinks it (fatigue gone, or one flask in six turned, +1). The hedge-witch met on the road brews one instead of easing fatigue.
- **Core**: an opened chest also gives whoever opens it _A strange potion_, a healing draught once drunk.

## [0.65.0] - 2026-11-16

### Apps

- **Packs**: a template can be a thing that doesn't fight (**Fights** → **No: a thing**, `fights: false`): a chest, a trap, someone met who is no foe. It's among those present with its card and the actions aimed at it, but a fight leaves it out (no turn, not a foe), and `present.fighters.count` (and `.ids`) counts only those who fight; `present.count` still counts everyone.
- **Trips**: **Start a fight** is offered only while someone who fights is here.

### Packs

- **The Grey Marches**: a crypt of the Deep Barrows may hold a **grave-goods chest**, its lock and its poisoned needle rolled as it's found: **Look it over** (Survival) draws the needle or is pricked by it, **Pick it** (Stealth against its lock; a fumble springs the needle), **Break it open** (noisy, as forcing a door), **Open it**, and what it held is rolled (_In the chest_). Travellers and the Vale's riders no longer take a side in a fight. Fights, **Stand and fight**, **Drive them off** and **Buy them off** count only those who fight.
- **Core**: **Explore** may find a **locked chest** (on a 5): **Force it**, then **Open it** for a day's food. **Fight**, **Beset** and **Victory** count only those who fight.

## [0.64.0] - 2026-11-16

### Apps

- **Packs**: a system can have a sheet for each place (**New place sheet**, **Each place's sheet** in its **Overview**, `placeSheet:`): what a place remembers (a ruin delved, a room's trap), read and changed on a trip as `place.values.<id>` and `place.conditions` of the place the party is on (a check entering a place reads that place's), kept by the campaign for each place of each map; an action taken once in each place is `unless: { place.values.searched: { gte: 1 } }`.
- **Trips** (Travel, Map, Campaign): the **Here** tab shows **This place**, the sheet of the place the party is on, editable on its card like the map's.

### Packs

- **The Grey Marches**: **Delve the ruin** is once in each ruin, not once a day: a ruin delved stays delved. A crypt of the Deep Barrows whose sleeper woke stays **restless**: entering it again, _The dead rise again_ is rolled. The map's own sheet is called _This map_.
- **Core**: **Explore** is once in each place.

### Formats

- **Campaigns** (version 9) keep each map's places' own sheets (`placeSheets`); a map saved as a file keeps its places' in `ext.map.placeSheets`.

## [0.63.0] - 2026-11-16

### Apps

- **Those present**: several copies of a template that come at once are numbered from 1 (_Wolf 1_, _Wolf 2_); one alone is still _Wolf_.
- **Conditions** read the conditions of those present: `present.conditions: hostile` holds while one of them is hostile. Those a result makes (`present.wolf: 3`) come before its other effects, so a table it rolls can change them at once.

### Packs

- **The Grey Marches**: wolves, bandits and the rest met **wary**, **willing to talk**, **friendly** or **eager to help** no longer keep the Company _Beset_: every foe starts _Hostile_ and a reaction other than hostile takes it off, so the Company can talk, pass by or leave; **Stand and fight** makes them hostile again.
- **The Grey Marches**: bandits and the Vale's riders are named _Bandit 1_, _Bandit 2_…, not each a name of their own; travellers keep theirs.
- **The Grey Marches**: bandits are drawn as a cowled outlaw, not a cloaked figure that looked like a witch on a broom; a traveller as a walker with a staff (its boot wasn't among the bundled icons, so it had none); the Hollow Hills' guarded tomb has its tombstone again.

### Fixes

- **Map**: dragging the party's token in Play no longer drags those present on its hex with it: they stay where they are, and the party walks there once dropped (if it can).

## [0.62.0] - 2026-11-16

### Apps

- **Packs**: a condition can last a number of places (**Lasts** → **places**): given with a number, it's counted down as the party enters each place, fight or not, and gone at none (`lasts: places`); the party's own sheet's too, read as `party.left.<condition>`.
- **Fights**: with turns by what each one rolls, a side said first (`encounter.first`) now acts whole before the other, each in the order it rolled.

### Packs

- **The Grey Marches**: **Look for tracks** says what left fresh tracks (wolves in the woods and on the heath, outlaws in the hills and the marsh) and leaves the Company **Forewarned** in that place: a fight begun there starts with its companions' turns.
- **The Grey Marches**: **Scout ahead**, the way clear, leaves the Company **Scouted**: entering the next place, _Who goes there?_ is rolled **Warned**, twice and the friendlier kept.
- **The Grey Marches**: _Gave ground_ lasts one place by itself; **Ground left behind** is gone. **Core**: _Getting away_ the same, and **Away** is gone.

### Fixes

- **Map**: each step of a trip is two to three times faster: a route no longer works out each cell's room and walls again for every neighbour it looks at, and a step no longer redraws the whole map (only the party and those present). On a map with rooms (the Grey Marches' Ashford), a step took over a second on a slow machine.
- **Map**: **Start a trip** from Play without rules (the party placed first) started the trip but left Play without rules, so nothing seemed to happen; it's shown now.

## [0.61.0] - 2026-11-16

### Apps

- **Characters**: a character can have a token of its own (**Token** on its card, an icon of the bundled ones), its face in a fight; the Grey Marches' Kael, Mara and Old Tobin come with one.
- **Travel**: a system's page is the way and **Start a trip with …** under it; the trip's settings are one line above (_its trip · campaign · season_) with **Change…**; under a system the trip open is always one of it (its latest, or a new one to start); the systems' badges sit under their names.
- **Trips** (Travel, Map, Campaign): those present and this place's sheet have a tab of their own, **Here**, counting who's here; each character in **Party** is a card folded to one line (face, name, main value, conditions), **Unfold all** / **Fold all**; the party's stats fold under _Stats, and where they come from_. Tabs that don't fit draw closer together before turning into a list.
- **Map**: Play with no trip is one card, what's missing, the system and season and **Start a trip**, with **Or play without rules** under it and the settings folded; the strip's place centres the map on the party.
- **Those present**: a copy's card says what it is, its template's name beside its own and the template's description, as a token clicked on the map in Play opens it.
- **Rolling yourself**: a roll inside a result (how much silver, how many wolves) says the row it belongs to, what's still to roll as `…` (_A purse: … silver_).
- **Fights**: each one's face, on their card and in the round's order, is their template's token icon (a wolf's head), a copy's number at its edge; with none, their initial as before.
- **Oracle**: a table's entries that can't come up with the context given (a night's encounter by day, rolled from Map) are folded under the list, _3 more that can't come up here_; the rest, and the one rolled, stay in sight.
- **Fights**: while an action on a foe is armed, the cards it can be aimed at are outlined and a line says to click one; a click elsewhere on the stage makes them beckon (or, with none armed, the turn's choices).

### Packs

- **The Grey Marches**: **Drive them off** is a roll that can fail, and only outside a fight: 2d6 and the Survival of whoever acts against the firmest foe's Morale; over it they all run, otherwise the fight begins (with no companions, the Company loses heart and they stay). It no longer harms them.
- **The Grey Marches**: **Tend the wounded** also gives each companion back 1d2 health.
- **Core**: **Strike** is a fight's action only.
- **Core**: its foe has a token, crossed swords, on a map and as its face in a fight.
- **The Grey Marches**: in the Deep Barrows, looking for a crypt's crack is told in a crypt's words (dust and old bones, a cold draught), not the Barrow-road's heather and cairns.

### Fixes

- **Map**: a piece laid as the party steps in is read whole at once by what's rolled on entering: a room with its values, its exits and what they are. Before, a way hidden in a room just laid (the Deep Barrows' _A crack behind the bones_) was never looked for until the party left and came back, so it seemed it could never be crossed.
- **Map**: in Play, on a map being discovered, a connection or a way into another map isn't drawn or listed until its ground is discovered; a way down left by an earlier trip no longer shows from the start.

## [0.60.1] - 2026-11-15

### Packs

- **The Grey Marches**: **Strike one down** is a fight's action only; with foes here and no fight, it's **Stand and fight**, **Drive them off**, **Buy them off** or leaving.
- **The Grey Marches**: **The pack breaks** as its leader goes; a lone wolf put here by hand no longer runs at once.

### Fixes

- **Map**: **New trip** on a map whose campaign has another trip going on asks to pause that one first; before, the trip started with its party not drawn until the first step.
- A new character of a trip is named _Character_ (_Character 2_…), not left with a lower-case id in every sentence about it.
- A panel with tabs too wide for it no longer scrolls sideways by a pixel (Map's Play panel).

## [0.60.0] - 2026-11-15

### Travel and Map

- **The fight's stage reads at a glance**: each side its band and its colour (the party in gold, the foes in red); larger cards, each with a face (an initial in a disc), that keep their place and size the whole fight; the round's order as a strip of faces on top, in place of numbers on the cards.
- **Three marks in a fight**: who acts is lifted and ringed, who the turn is aimed at has a dashed ring, who was just changed shakes once with the change large on the card. Who has acted has a check; no card is faded but that of one who went.
- **One who fell or fled stays on the table** to the fight's end, struck, with how they went; and the cards stay under the closing card, so how the fight left everyone is in sight.
- **Aim at a card**: on your turn, an action done to a foe is chosen in the turn's bar and the foe's whole card is the button; with one such action it's chosen already, so a blow is still one click.
- A roll you made yourself is drawn as a die showing your total, in the turn and in the fight's log, whose rolls are small dice now.

### Fixes

- In a fight, a foe whose turn its system took (its nerve broke) is told in the system's words; before, it _did nothing_, going for someone, right over _turns tail and flees_.
- One who left a fight keeps the name it had (_Bandit 2 turns tail and flees_), not its template's.

## [0.59.0] - 2026-11-15

### Travel and Map

- **A fight's turn is told in one piece**: who does what to whom, its dice under what each is for (and, for a short table, what each total gives, the row it fell on lit), then what it left, large (_2 harm, steel_, _Bandit: Health 2 → 0_, _The bandit falls_, each said once), the rest folded under **And 3 more**. While a turn waits for your roll nothing is said of what it hasn't done; the log is a line a turn under its round.
- **Your roll in a fight is thrown on the stage**, not in a dialog over it: the dice wait on a table in the turn, a click or a throw rolls them, and their total is taken as they stop.
- **One button to roll**: **Roll**; the total of your own dice, **Roll it for me** and **Let the computer roll from now on** are behind **⋯**. With a roll mode every die is thrown (advantage's two), those not kept fading.
- **A fight ends with its closing card**: in which round, who went, what it left of those still here, what its end did, and **Continue**.
- With **I roll my own rolls**, what a turn sets off by itself (the spoils of one who fell) is the computer's; a roll with no chance in it (`1d1`) is never asked.
- **No more raw ids in a fight**: a foe's roll by hand names its table (_The restless dead's turn_), and the journal names the moments of a fight, a world turn and a clock filling in words.
- **Health as a bar on a fight's cards**: a main value that is a plain number with a top is drawn as a bar with its count (`2 / 5`), not said in words.
- **A party without characters doesn't fight**, unless its system says so (`encounter.whole: true`, **A party without characters fights as a whole** in Packs): a fight asked for doesn't start and the journal says why; the fight buttons say it first.

### Packs

- **The Grey Marches**: a companion who fell (_Wounded_) loses their turns, and a fight ends when none is left standing: **The Company is overcome** (a morale less, free to crawl away).
- **The Grey Marches**: while a foe is here the Company is **Beset**: no marching away, camping, resting, foraging, looking for tracks, scouting, fishing or delving until it deals with them or falls back (**Fall back** lets it march away). Foes are tagged `foe`. **Drive them off** and **Tend the wounded** work again for a party without companions when foes are present.
- **Core**: the party is **Beset** while anyone is here (no moving on, exploring, camping or resting); **Get away** slips away from them. **Fight** needs characters.

## [0.58.0] - 2026-11-14

### Travel and Map

- **Who rolls the dice** has four ways: **The computer rolls**, **I roll my own rolls** (the party's turns in a fight, a check that stops the trip, a table that can give an important result: the foes' turns are the computer's), **I roll for the foes too** and **I roll everything**. _What matters_ chosen before is now _my own rolls_.
- **A throw tells what came of it**: the dice table says what a roll is for before it's thrown, and after **Use** stays to tell what happened (_The grey wolf falls_) until **Continue**.
- **I roll everything** takes in an action's own dice too (_Drive them off_'s 1d3): the action waits for your total, nothing of it done, then plays with it.
- **A fight is a stage of its own**: it takes the whole screen while it lasts (over the trip, the map or the scene): the round and whose turn on top, the foes' cards across and the party's below, the turn in the middle (what's rolled and why, the dice, what it did) and the whole fight's log in a column at the right. **See behind** puts it aside for a moment. Map's panel no longer widens in a fight.

### Fixes

- Map's **Choose…** takes you to what the trip waits for in the panel (your roll, the question, the fight), marked for a moment; before, with the panel open, it did nothing.
- The dice table covers everything, Map's button that hides the panel too.
- In a fight, the party's buttons (**Strike one down**, **Fall back**) no longer show twice.
- Dice you threw don't tumble again in the journal or the Oracle's result.
- A fighter's health (or any main value that isn't a bar) reads as a number, not as a box to type in.
- Names, never ids, in a fight: a foe going for the party played as a whole says _the party_; one who fell keeps its name; those a table brings are named in the UI's language.

## [0.57.0] - 2026-11-14

### Oracle

- **Dice thrown in the Oracle**: when you roll your own dice (**Who rolls the dice** in Preferences), **Roll** puts the result's dice in your hand on a table in the middle of the screen: throw them, and **See the result** once they stop.

### Travel and Map

- A roll of yours has **Roll** (throwing the dice on screen) up front, the total of your own dice beside it.

## [0.56.0] - 2026-11-14

### Travel and Map

- **Who rolls the dice is a preference**: in **Preferences** (every app), the same for every trip and scene, saved ones too; **Rolls** in a trip's Options and beside a fight's title change it. Until you choose, the first fight asks **Who rolls the dice?**

### Fixes

- In a fight, an action on the card of a foe that has acted (**Strike one down**) looked greyed out though it could be clicked; only the card fades now.

### Packs

- **The Grey Marches' Night eyes**: a knack switched on and off (**Open** / **Close the night eyes**): while open, a night march burns no torch of theirs, but costs them a step of nerve.
- **Kinds of damage in the Grey Marches**: a blow is hallowed with the Sword of Keld in hand, fire with a torch in the dark, steel otherwise; wolves fear fire, the restless dead shrug off steel and fear the hallowed, the Ember Hunt and the Wyrm don't burn.

## [0.55.0] - 2026-11-14

### Travel and Map

- **Rolling yourself, the dice inside a result too**: with **Rolls** on what matters or everything, every roll with dice a result makes is yours, one after another: the table's, then a blow's damage (for each one it aims at), a table it leads to, dice in its text. Each card says what came up so far and whom the roll is for, and nothing of the result happens until the last; a roll with a roll mode says so (_with Advantage_), and **Roll** on screen rolls it that way. **Roll it for me** rolls just that one.
- A foe's turn says whom it goes for (_Bandit's turn, at Mara_), when its system chooses it beforehand.
- **The fight, played on the cards**: on a character's turn, what's done to a foe is on its card (**Strike** on the wolf's card), one click and it's done; the rest is in a bar under the turn, and the party's other buttons hide while the fight lasts. The turn just played is told up front in one sentence (_Kael strikes at the grey wolf_ · _Grey wolf: Health 4 → 1_ · _The grey wolf falls_), with its dice rolling. A roll of yours waits inside the fight, **Rolls** is beside the fight's title, and the log is the whole fight, scrolling. In Map, the strip says whose turn it is.
- **Dice you can watch roll**: a roll just made tumbles and bounces for a moment, its faces turning, and the total shows once it settles.
- **Throw your own dice**: **Roll** on a roll of yours opens a table in the middle of the screen: drag the dice and let go (or click) and they fly, bounce off the edges and each other and roll to a stop, their faces turning, then **Use** the total. Each bounce knocks on the table (**Dice knock on the table**, in Preferences).
- What a step did to a foe reads as words (_Pack leader: Down_), never as `characters.pack-leader.conditions.down`.

### Campaign

- **Trips and scenes**, a page of the manual: what each is for (a trip goes somewhere, a scene stays where it is), which to use and what they share; linked from Travel, Map's Play, Campaign's scenes and the Oracle.

### Packs

- **For each over written choices**: a roll step's `each:` (Packs' **For each**) goes over a parameter's own choices too, and its `where:` (**Only those**) keeps only those it holds for: once for each skill marked, say.
- **The Grey Marches' advancement**: each companion earns **Renown** (a fight won, the rite of the Ember Moon, the last tomb) and rises a **Rank** at three times it, choosing one more health, a skill or a **Knack**: _Woodwise_, _Pathfinder_ and _Shieldwall_ (a new action in fights).
- **Core's advancement**: a fight won gives each one standing 1 **Experience**; at 3, a **Level**; at level 2, **Tough**. The manual's _Actions and steps_ explains how a system builds experience, levels and abilities.
- **Told in your words** (`told:`): a condition says how it's gained and lost (`told: { gains: '{{name}} falls' }`), an action how a fight tells its turn (`told: '{{acting.name}} strikes {{characters[params.foe].name}}'`); Packs' **Told when gained** / **Told when lost** and **Told in a fight**. The Grey Marches' and Core's strikes and conditions are told so.
- **Whom a foe goes for, before it rolls** (`aim:` in a system's `encounter:`; Packs' **A foe aims at**): one of the party chosen as each foe's turn begins, read by its table and every table it leads to as `encounter.target`, so a defence or an armour counts before the dice. The Grey Marches' _A foe's turn_ is rolled less the armour of whom it goes for; Core's blow lands on the one its turn chose.

### Fixes

- A rule played for one companion that stopped to ask something (a choice, a pause) forgot who it was for when it went on; it now stays theirs until it's done.
- A roll naming a value by a part in brackets (`characters[encounter.target].values.armour`) rolls in the Oracle without a trip, the missing value counting 0.

## [0.54.0] - 2026-11-14

### Travel and Map

- **A march, place by place**: a step that goes through several places is told one after another: in Map the party's token moves cell by cell along its route, its trail behind it; in Travel the party moves along the way; what happened in each place comes as it's entered, with the clock following it, and an important moment on the way waits for **Continue**. While it's told the trip's buttons wait; **Tell it all** shows the rest at once. **A march is told** (Options): **Quickly, place by place** (the default), **Slowly** or **At once**, as before.
- **The party at a glance**: under the buttons, the party in small cards (its own sheet and each character, with its main value, what the last step did to it and its conditions; who acts outlined); a card clicked shows the whole sheet in the Party tab.
- **Buttons in groups**: a system may show the party's buttons in groups, each under its name; without groups, nothing changes.

### Packs

- **Groups of buttons** (`groups:` in the travel rules, an action's `group: groups.<id>`; Packs' **Groups of buttons** and an action's **Group**). The Grey Marches' buttons are _On the road_, _Rest and camp_, _Here_ and _In the fight_; Core's camp and rest are under _Time_.
- The Grey Marches' Company shows its morale where the whole sheet doesn't fit (`main: morale`), not its fodder.

### Fixes

- A fight's card can be picked by clicking its health bar too.

## [0.53.0] - 2026-11-13

### Travel and Map

- **Rolling yourself**: **Rolls**, in a trip's Options, says who rolls its dice: **The computer rolls** (as before), **I roll what matters** (a fight's rolls, the party's and the foes', a check that stops the trip, a table that can give an important result) or **I roll everything**. A roll of yours waits in a card that says who rolls what and why: type the total of your own dice and **Apply**, or **Roll** them on screen, or **Roll it for me**; **Let the computer roll from now on** turns it back. A new trip starts with the last way chosen. It replaces **Roll the foes by hand**.

## [0.52.0] - 2026-11-13

### Travel and Map

- **The fight view**: everyone in a fight is a card, the party's side and the foes' apart, in the order of play: each one's main value as its sheet draws it (health as a bar), what just happened to it (_−2_), its conditions with what's left; the one acting large, those who acted faded, the fallen struck through. Whom to strike is chosen by clicking a foe's card (in Map, its token too), and the fight's moments are told under the cards, with their dice. Map's panel widens by itself while a fight lasts.
- **The foes' turns one at a time**: when a foe has acted and another foe acts next, the fight waits for **Next** (in the fight panel, and in Map's strip), so each turn is read; **Foes' turns at once** (Options), or **Skip pauses**, plays them on without stopping.

### Packs

- **A sheet's main value** (`main:`, Packs' **Main value**): the value drawn beside a character's name where the whole sheet doesn't fit (a fight's cards); by default the first drawn against a max. The Grey Marches' companions and foes show their health.

### Oracle

- **Dice you can see**: a result's dice are drawn, each as its shape with its face (d4 to d20, d%, Fudge, d66 as two d6), those a keep leaves out faded, exploding faces chained, then what's added and the total, a roll mode's other rolls small beside it. A roll just made tumbles for a moment: **Dice tumble as they're rolled** in **Preferences** (every app) turns it off, and so does the system's reduce motion.

### Travel

- A moment of the journal shows each result with the dice it was rolled with, drawn as in the Oracle; the important moment up front shows them large. Trips played before kept their dice only as text.

## [0.51.0] - 2026-11-13

### Map

- **Important moments up front**: when your last step ends on something that matters (a pause, a fight starting or ending, someone gaining a condition, a place made, a clock filled, something coming due in the world, a result its system marks as important), the strip over the map tells it in full, with **Continue** when the trip waits, else × to put it away. Going down into another map is one too (_You go into The Barrow-halls_), where before only a toast said so.

### Travel

- **The journal tells moments**: each step (a march, an action, a pause answered, a fight's turn) is one moment under its title (_March · 8 h_), with what happened, what it changed as labels (_Ration −1_) and, in **The story** (now the journal's default), the rules behind it folded under **Why**; older moments fold to their title. The important moment the last step ended on shows at the top of the trip, in Travel and in Campaign's scenes. **Stop at every important moment** (Options) makes each wait for **Continue**.

### Packs

- **Important results**: a table's entry or a deck's card may say it's an important moment (`notable: true`), or that it isn't, nor what it sets off (`notable: false`); Packs' entry and card forms: **Important**. Core's stairs down are one; the Grey Marches' haunted lights and the Wyrm's omen are, and the shrine's quiet hour isn't.

## [0.50.0] - 2026-11-13

### Map

- **Play opens on the trip**, whatever tool or panel was open; with no trip yet, **New trip** stands out.
- **The strip over the map reads as a story**: the trip's facts above (the weather in the system's words, no longer its id), and below the last step's story lines, the newest brightest, instead of the journal's newest rules line.

### Campaign

- **Playing ▾ takes you to the campaign chosen**: Map opens its map where its trip goes on (else its map changed last), Travel its trip going on (else its newest), Campaign its page; with none there, its Maps or Trips in Campaign. Before, Map and Travel could leave you on a map or trip of another campaign.
- **Deleting a campaign with what's in it**: **Delete** names its maps, trips and scenes and offers **Delete it all**, instead of asking you to move or delete each first; its characters stay in the roster. A map or trip deleted this way closes where it's open in another window.

### Fixes

- Map: a fight met as a room is laid (an encounter on entering it) no longer ends as soon as it starts: those it brings are in the room with the party.
- Play's tabs (Travel, Map, Campaign's scenes) no longer turn into a list when the Journal counts what's new: the count is a badge whose room is always kept.
- Characters: the bestiary's **Make a character** and **Make copies** look like the rest of the buttons.
- Map's Play: one of those present (an encounter's foes) clicked on the map is selected, outlined as the party is, with Select too; a click elsewhere selects the party again.

## [0.49.0] - 2026-11-13

### Characters

- **Choosing from a catalogue**: a parameter can list a catalogue's entries (`from: items.knacks`) and keep only those a condition holds for (**Only those**, `where:`, which works on any list the trip gives: `party.members`, `present.ids`); an entry's **Needs** (`needs:`) leaves it out for whoever doesn't meet it, read with what happened just before (a level gained), and the journal says when one is given anyway.
- **Abilities as things held**: a place of a sheet can say what it **Takes** (a condition on the item), whether it's **Carried** (unticked, it counts in no room in all) and be **Shown as cards**, so a sheet keeps abilities (talents, knacks) as items of their own catalogue; a character's card shows them as cards. Core's characters have a place _Abilities_ and one ability, _Tough_ (one more health at most).

### Map

- **Walking with the keys** steps onto the cell that way, never another round a corner; a room laid under the party takes it in, so keys no longer jump; a room entered by key is entered on the cell ahead; and a step refused says whether a wall or the system's rules (a terrain it can't cross, a shut door) stop it. While the trip waits (a check, a pause, a fight) the party no longer moves across its room either.

### Packs

- **An action for each member**: `for: party.members` beside an action's `on:` takes it once for each of the party's characters, each acting, instead of once with whoever acts then (Packs: **For each member**). The Grey Marches' **Mind the mail** now looks over every companion's mail after a fight, whoever's turn ended it; Core's new **Mend** gives each member still standing 1 health back after a rest.
- **A blow at everyone**: a result's `set: { target: party.members.all }` lands on each of the party in turn, a line of the journal each; the effects of a result that aims at someone are read once it's known whom, so they can read that one's values (`characters[target].values.armour`) and roll their dice for each. Core's foes sweep at all of you on a 6; the Grey Marches' restless dead have a turn of their own, the chill of the grave over the whole Company, less for whoever wears armour.
- **One of those present leaving**: a new moment, `present.leave`, for actions' `on:` and checks' `at:`, as a copy of a template leaves those present (fallen, run off, taken away, left behind), the one leaving acting as it was when it left (`acting.conditions: down`, `acting.tags`, `acting.template`, what it carried). Core's **Search the fallen** (_What the fallen carry_); the Grey Marches' **Strip the fallen** (_What the fallen leave_: an outlaw's purse and rations, the bandit chief's hoard, the grave goods of the dead).

## [0.48.0] - 2026-11-13

### Packs

- **Gear that wears**: an item's field may be a die that steps (`steps: [4, 6, 8]`, `display: die`), each item its own (an armour's wear, d8 to d4); one item is told from another of the same by its key (`acting.items.mail-2.wear`, `places.<place>.keys`), and an action's `roll:` step goes **once for each** one a parameter listed by the trip lists (`each: params.piece`, `from: acting.places.body.keys`). Packs: **Steps** on an item field, **For each** on a roll step. Core's shield dents when a foe's blow lands; the Grey Marches' mail shirt has a wear die, and **Mind the mail** rolls _Wear and tear_ for each piece worn after a fight.
- **Turns lost**: a system's fights say when a turn is lost (`skip:` in `encounter:`, read as each turn begins, `acting.conditions: stunned`); that turn passes by itself, its moment still said, and the journal says so. Packs' Overview: **A turn is lost when**. Core's staggered foe loses its turn (no more _The foe reels_ row); the Grey Marches' wolves drag the weakest down on a 6, and that companion loses their next turn (_Dragged down_).
- **Several turns a round**: a fight's `turns:` says how many turns each one takes in a round, one after another (`'{{1 + acting.values.extra}}'`); the fight panel shows each.
- Names in brackets may hold brackets of their own (`present[characters[params.foe].template].count`, how many of that foe's kind are here); a copy of a template knows its `template`.
- `min` and `max` in `{{…}}` leave out a value that's missing (`max(map.values.exit, 4)` is 4 where there's no map).

## [0.47.0] - 2026-11-12

### Packs

- **The most and the least of a value in a group**: `present.highest.values.<id>` / `present.lowest.values.<id>` among those present (the sharpest foe's Mind), `party.highest.values.<id>` / `party.lowest.values.<id>` among the party's characters (the clumsiest one's Stealth), in conditions, variables and effects; suggested where conditions are written. Core's **Fight** says how tough the toughest foe is; the Grey Marches' **Fall back** costs the clumsiest companion a parting blow when the fiercest foe outdoes them (_A parting blow_).

- **Roll modes on one roll of a generator**: a `roll` field takes `modeWhen` / `modeUnless` as a table does, used for that roll alone (advantage on an attack, the defence rolled as it is). Packs' generator form: **Roll modes** under a dice field. Core's _A contest_ (your d% against theirs, yours with advantage when you have the edge); the Grey Marches' **Strike one down** rolls _A blow_, with disadvantage in the dark and advantage on a foe left alone.

- **Conditions given for a while** in a fight: a sheet's condition with `lasts: rounds` (or `turns`) is given by an effect's number (`acting.conditions.dazed: 2`, `'{{1d4}}'`), counted down as each round (or the character's own turn) begins, and gone when none is left or the fight ends; read as `characters.<id>.left.<condition>`. Packs' sheet form: **Lasts**; a character's card says what's left. Core's foes are _Staggered_ by a glancing blow (_A strike_) and reel on their turn; the Grey Marches' heavy blows leave a companion _Rattled_ for 1d2 rounds, their own blows worse meanwhile.

### Fixes

- A table's result (a check's, or one rolled by an action) that starts or ends a fight, or says which side goes first (`encounter: start`, `encounter.first: foes`), now does: only actions' own effects did.
- Packs: an effect on a value only those present have (`characters[params.foe].values.health`, `acting.…`, when the characters' sheet has none) is no longer flagged as undeclared: the bestiary's sheets are checked too.

## [0.46.0] - 2026-11-12

### Apps

- Travel and Map's Play: a **fight panel** while a fight in turns goes on (the round, who acts in order and on which side, whose turn it is, **End the fight**), only the fight's actions shown meanwhile; **Start a fight** starts one by hand with those present. Packs' Overview: **Fights in turns**, a form for `encounter:` (who acts first, the actions of a turn, a round's minutes, when it ends).

- Campaign: **Scenes**, fights (or any moment) without a trip: a scene takes the campaign's cast (the party in it without a trip, with its members, and the other characters of the system's sheet), those it faces are added from the bestiary or the roster, it plays with the trip's panel and the fight panel, its time moves the world's clock, and **End the scene** gives the cast back. **End the fight** waits while the trip waits for an answer.

- Oracle: **Open a scene ↗** under a result that brings people (`present.<template>: n`), in a campaign: a new scene of it in Campaign with them.

- Fights: **Roll the foes by hand**, an option of the trip (Travel, Map, Campaign's scenes): each foe's turn waits for the total you rolled for its table (or **Roll it for me**), and its row happens as if the system had rolled it; the journal marks it _(by hand)_. The Oracle engine takes a top-level roll's total (`total` in `resolve`'s options).

- Fights: a party played as a whole (no members) takes a foe's blow on its own party sheet; copies added by hand or brought into a scene are named in the app's language; a scene's **Party** tab no longer shows a map's sheet.

### Packs

- **Fights in turns** (`encounter:` in `kind: system`): an effect starts one (`encounter: start`) and ends it (`encounter: end`); who acts goes by side (`order: { by: side }`, an ambush saying `encounter.first: foes`) or by what each one rolls (`by: participant`, one value for all or one for each side); on a character's turn only the system's fight actions are open, the foes' turns go by themselves (`on: encounter.turn`, with the foe as `acting`), each round takes its `minutes`, and `ends` closes it. New moments `encounter.start`, `.round`, `.turn`, `.end` and facts `encounter.*`; the journal tells it round by round. Core's **Fight** and **Strike**; the Grey Marches' **Stand and fight**, **Fall back** and **Nerve breaks**.

- **Foes that act**: on a foe's turn in a fight, its template's table (`actions: table.wolf-turn` in the bestiary) or the system's (`encounter.foes`) is rolled acting as it; a result aims at one of the party with `set: { target: party.members.random }` (or `party.members.lowest.values.<id>` / `highest`), its effects naming them as `characters[target]`. Packs: **On its turn** on a template, **A foe's turn** in the Overview. Core's foes strike one of you; the Grey Marches' wolves go for the most hurt, the rest swing at anyone.

- Pieces: an exit into a **new map** (`newMap: true`, or `{ name: … }`): laying its piece makes a blank sub-map under it, drawn like the map, taken with **Go in ↗** and laid piece by piece in turn. Packs' pieces form: **New map**. Core's _Stairs down_ lead to a level below; the Grey Marches' _A stair further down_ to _The deeper barrows_.

- Sheets: **values that step** (`steps: [4, 6, 8]`): the only numbers a value may be, a die's sizes; an effect's `-1` takes it a step down (a d8 to a d6), `'=N'` to the step nearest. Shown as a die (`display: die`, **d8**), chosen from its steps. Packs' sheet form: **Steps**. The Grey Marches' Nerve is one (d4 to d12; saved companions' nerve becomes the nearest die); Core's maps have a **Finds die**, a d6 that drops to a d4 once a landmark is found.

- A part of a name **named by another value**, in brackets: `acting.values[params.skill]` is the skill a parameter names, in conditions and variables, so one table tests whichever skill an action asked for; what an action's `roll:` step rolls now sees its `params`. The Grey Marches: **Scout ahead**, by stealth or by the lie of the land, and _Scouting ahead_, one table for both.

- Sheets: a value **shown as ticks** (`display: ticks`): boxes filled a tick at a time, four to a box (or `ticks: 1`–`4`), a progress track at max 40. Packs' sheet form: **Ticks a box**. The Grey Marches: the Company's **Legend**, a tick for the rite of the Ember Moon, a box for the last tomb.

- A result can make **a way into a new map** where the party stands (`place.ways.<kind>: 1`): on a map, a blank sub-map under the party's cell. The Grey Marches: under the king of the last tomb, a way further down.

- An action's parameter can take its choices **from the trip** as it's asked (`from: present.ids`, `from: party.members`), each shown by name, and effects can name the one chosen in brackets (`characters[params.foe].values.health: -1`). Packs' parameters: **listed by the trip**. The Grey Marches: **Strike one down**, one foe of those here, chosen.

### Fixes

- Oracle: a table whose die's size is a value of the trip (`1d{{map.values.exit}}`), rolled by hand where that value isn't, says which value it needs instead of failing on a die of 0 sides.
- What a place's contents change when the party comes in (those present, the party's values, a way on) now reaches the trip: only the places they made did, so a crypt's sleeper never woke.
- Map: on a map laid piece by piece, going through a way into a sub-map no longer tries to lay a piece on the other map's place, which stopped the party at the way.

## [0.45.0] - 2026-11-12

### Apps

- Map and Travel: a system's **sheet of each map** (`mapSheet`) shows in the trip's **Party** tab as the map's own card (_This map_), edited like the party's; each map's is kept by the campaign (campaigns v8) and in the map's file.
- Packs: **Each map's sheet** in a system's Overview, and **New map sheet** in Sheet.
- Map: in Play, **W A S D** walk the party as the arrows do; in a room, a key steps one cell (no time passes, the room being one place), and a step onto a door or a corridor out of it is a step of the trip.

### Packs

- **Values kept per map** (`mapSheet: sheet.<id>` in `kind: system`): a sheet each map has of its own, read and changed on a trip as `map.values.<id>`, `map.conditions`, `map.tags`, within its bounds, its rolled starts rolled for each map; a trip that leaves and comes back finds it as it was. Core's _This map_ counts Explore; the Grey Marches' _This place_ keeps how stirred each map's dead are (Force the door stirs them, and once they stir the noise is always heard).
- The Grey Marches: nobody gets lost in Ashford: the village is a region with a value (`settled`), which Getting lost and Lost in the dark leave out.

### Fixes

- Map: sent to a cell of a room (a house, a hall), the party stands on that cell once there, not at the door it came in by; in the room already, it steps across at once.
- Map: placing the party in **Simple** mode, or switching to **With rules**, while another trip of the campaign goes on asks to pause it first; the party was put where it wasn't drawn, and then appeared with its whole trail.
- Map: a party that can't move on (lost for the day, a check waiting, a rule of the system) says why when dragged or walked with the keys, instead of staying put in silence.

## [0.44.0] - 2026-11-07

### Apps

- Map: a paused trip says so in the strip over the map, outlined, with **Continue** (or **Choose…**), and a message when the trip's panel isn't in sight.

### Fixes

- Map: the strip over the map says what happened before arriving (a piece laid, a check), not _Destination reached_ every time.

## [0.43.0] - 2026-11-07

### Apps

- Map: the strip over the map says what happened last, the journal's newest line, instead of _You've arrived_ again and again.
- Map: **New trip** with no party on the map says to place it first.

### Packs

- Sheets: a value may start rolled (`default: '{{3d6}}'`), for each new character; the Grey Marches roll a companion's Max health, Core the party's food.
- Pieces: **Kept open** (`keepOpen`), always or while a condition holds: a piece that would close the place by chance is drawn again. Core's rooms never close by themselves, and the Deep Barrows not before the last tomb.
- Dice that explode: `1d6!` rolls a 6 again and adds it, `1d6!1` at most once.
- Tables read what their dice show: `dice.doubles` (two dice alike, or a percentile die's 11, 22… 00) and `dice.faces`.
- Roll modes: `swap`, a percentile die read either way round (a 73 as 37), the better kept; in Packs' form as **Either way**.
- Core: _Against the odds_, rolling under a chance in a hundred with doubles, and the _Either way_ roll mode; _Trouble on the road_ brings more foes on a 3.
- The Grey Marches: a hoard finds a hidden cache on doubles, its silver on dice that explode, and _A lucky search_ reads it either way.
- The Grey Marches: the Deep Barrows have barred doors: **Force the door** opens them, and the noise may bring _The restless dead_, as a crypt's sleeper does.

### Fixes

- Map: laying a room on a map laid piece by piece no longer zooms the view out; it only moves when the room falls out of sight.

## [0.42.0] - 2026-11-07

### Apps

- Map: on a trip the party walks: dragging its token or pressing an arrow key takes it there by the map's ways, never through a wall.
- Map: **Go in** and **Go out** take the way at once, instead of only setting it as the destination.
- Map: a campaign has one party, drawn only where its trip is.
- Map: a map that's discovered by playing says so when blank, with **Start playing**; a map laid piece by piece shows its first piece as soon as the party stands on it, and marks the exits nobody has crossed.
- Map: **March** is off once the party has arrived.
- Map: on a map laid piece by piece, the party can't be sent across what nobody has opened yet: a route ends past an exit.

- Trips: a check on entering a place reads what was just discovered there (a piece, a terrain).

### Packs

- Roll modes: `extra` dice, a die more with the best or worst kept, besides repeating the whole roll; in Packs' form.
- Tables: a roll may take its die's size from a value (`1d{{party.values.tension}}`).
- The Grey Marches: the Deep Barrows no longer find land's ruins and landmarks, omens or getting lost underground; marching says "one cell" (also in Core).

## [0.41.0] - 2026-11-07

### Apps

- Every app: headings follow one scale, always bigger than the text they head, and the small labels of side menus look alike.
- Map: **New map** asks for a name, cells and scale, with **Start from** (Blank, Dungeon, Town) as a shortcut; a blank map has every terrain. Sub-maps are made in the same dialog, from **New map** too, and a map you have can hang from a cell.
- The Grey Marches: the system names a village's terrains, and _A village of the Marches_ is a new land model.
- Map and Packs: **pieces** (`kind: pieces`): a map played **Through exits, piece by piece** grows where the party goes, on squares or hexes, with a **Pieces** tab in Packs.
- The Grey Marches: _The Deep Barrows_, a map under the Barrow-halls laid from a deck. Core: _Rooms and passages_, on squares and hexes.
- Packs: a system may name the style its blank maps start in (**Its maps' style** in the Overview).
- Map: draw with the keyboard in the Terrain tool: arrows extend a corridor, R a room, D a door.
- Map: a faction's land is painted with the new **Factions** tool (L) in Edit; **World** is only in Play.
- Packs: a pack's images have their own section, and **Images** in the left column stays lit when chosen.
- Core: cards to draw: poker, Spanish, tarot, Lenormand, runes and dominoes, with hands and readings (_Poker hand_, _Three-card reading_, _Celtic cross_…).
- The Grey Marches: _A hedge-witch's reading_, three cards whose effects reach the party and the Wyrm's clock.
- Oracle and Packs: a generator's field can draw from a deck, and **Shuffle first** starts it from the whole deck, so a hand never repeats a card.
- Characters: a character opened that the list leaves out, like one just made from a template, moves the **Campaign** filter to show it.

## [0.40.0] - 2026-11-07

### Apps

- Systems is now **Packs**, at `/packs/`, the app that edits every pack. Its test trips start afresh. The manual's pages of the bundled packs are under **Bundled packs**.
- Packs: the left column shows **Systems** or **Packs**, every pack a tree of what it holds, with its page, files as YAML and a search; **New ▾** makes systems, packs and definitions and imports a .zip.
- Packs: a system's pages are listed down the side, in groups, instead of two rows of tabs.
- Oracle: it's for rolling now: packs are made, imported and their files edited in Packs, with **Open in Packs ↗** on a pack; **Edit** stays on a definition.
- Packs: land models for any map: terrains added from the palette's groups, a preview on hexes or squares, and **New land model** from open land, caves or a town. Map's **Generate land** adds to the palette what a model names and it lacks.
- Packs: forms for what was YAML only: discovery and other values read (**Checks**), a system's sheets, factions, clocks, world and lists (**Overview**), every part's description, and `pack.yaml`.
- Packs: **New ▾ → Definition…** makes every kind, and a definition can be duplicated, copied to another pack and deleted.
- Packs: a definition has its own page, with its form, its YAML and who rolls it, also when no system uses it.

### Packs

- Core: _The caves_; the Grey Marches: _The clans' galleries_, a land model of what lies under the land.

## [0.39.0] - 2026-11-06

### Apps

- Travel: a way's terrains are listed in Map's palette groups, and the season to start in follows the season of the open trip.
- Map and Travel: the journal says what a place is and how the party came in (_Entered 0302 (rubble, door)_), and the trip's status the time spent on the way to the next cell, when one takes longer than a march.
- Map and Travel: an action can say what it needs before it's played: its button stays disabled, saying why (who acts, where it can work), instead of failing after.
- Map and Travel: bringing a roster party to a trip with others on it asks whether they stay; on a map, its company no longer stays unannounced.
- Map, Travel and Campaign: **Day** says which: _Day 3 of the trip_, _Day 93 of the world_.
- Map: **Tree of maps**, a panel of the top bar with every map joined to the open one and each way between them, its two cells a click away.
- Map: **Select** picks what's on top, a token, a label, a region's name or a connection, and the panel shows it; a second click goes down to the cell.
- Characters: a party in a campaign without a trip keeps its list of members open; whoever joins comes to the campaign, and whoever leaves goes.

### Packs

- Core: **Explore** says what its idea is for before rolling it.
- Core: a **Landmark** shelters a camp, a value of the place the rules read.
- The Grey Marches: someone met on the road is really there, among those present, and may ask for an escort to Fort Keld: **Take the escort**, and they pay at the gate. Hoards pay in silver, and the Wet Ferret's rounds and feasts cost it.
- The Grey Marches: **silver**, the Company's purse: **Take the ferry** can pay Brenna's fare with it, each of you, and **Take rooms at the inn** buys a night at the Wet Ferret, on the frontier and in Ashford.
- The Grey Marches: **Forage for food** says first where nothing grows, and **Tend the wounded** and **Drive them off** that someone has to act.
- The Grey Marches: **Look for tracks**, an hour reading the ground: where the place is dangerous you learn what passed, and where it isn't, that nothing did.

### Formats

- Packs: `needs` in an action, a condition that leaves its button in sight, disabled, saying why.
- Packs: rules read the values of what stands on a place: `place.poi.<value>` and `place.tokens.<value>`.

### Fixes

- Map: a way to a map not open here no longer gives the cell's raw key.

## [0.38.0] - 2026-11-06

### Apps

- Map: in a window under 1100 px the panel floats over the map, folded until a tool, a panel or a cell needs it. On a phone its sheet can take most of the window, and the bar's actions are one ⋯ menu.
- Map: under the map, the coordinate of the cell under the pointer and the zoom in %, with − and +; **Fit** moved there from the top bar.
- Map: the cell panel shows what a cell holds, with small buttons for the rest (**+ Notes**, **+ Tag**…). In Play it's to read: going back to Edit changes it.
- Map: **Edit | Play** at the top. In Play the toolbar keeps only what play uses and the editing tools' keys do nothing; <kbd>P</kbd> goes back and forth, to the tool you were using. What both have stays when you switch: Select with its cell, the World, the Oracle. The tools are grouped by what they're for, and both bars share one set of icons.
- Map and Travel: the trip's panel puts what you do first. The buttons and the way of travelling stay in sight while the rest scrolls, with one scroll for everything; the main button stands out, and says why when it can't be pressed. The Journal is the first tab and marks your last step, replacing **What just happened**. What's set once a trip moved to a new **Options** tab.
- Map: where the trip stands is a strip over the map, and the side panel can be widened by dragging its edge.
- Map: a browser with no maps yet is greeted over the empty map: **New map**, a file, the examples, or start on it.
- Map: the open map's name is always in the top bar, and a click on it opens Map settings. Every side panel has the same head. The cell panel gives one coordinate; its id is in the coordinate's help.
- Map: a new map nobody has changed isn't kept any more, so it leaves no "Untitled" behind, and **New map** doesn't ask about saving it.

### Fixes

- Map: a link to an example no longer asks about "your copy" in a browser that has none, and the start of the app doesn't run twice when the map's campaign becomes the one played.
- Map: **Select** on a token shows the cell it stands on.
- Map and Travel: a trip whose campaign's clock went on without it now asks what the party did: **Live it** (it waits, and a world turn played elsewhere is told in its journal) or **Skip it** (it's on that date just as it was, and only the world has changed). Map's trip used to stay behind the campaign's date.
- The Grey Marches: **Word on the road** says why morale falls.
- Travel: on a way without a map, **Gate** and **River** work as on a map: Core's gate starts shut until **Open the gate**, and a river alone is crossed, unless a road or something else ticked with it takes the party over.
- Map and Travel: a trip that camped through a wait from the World panel could leave Play unable to open for good. The journal and its export now read in time order, on trips already saved too.
- Map and Travel: waiting at the journey's end no longer tells the arrival again every day, and an arrival is stamped when the party got there.
- Map: a way out in a room is offered from the room, so a trip can leave the Barrow-halls by its stair. **New trip** on a map whose trip went on elsewhere starts one there, after asking.
- Map: an example sub-map opened alone (the Barrow-halls, the old mine, Ashford) plays the Grey Marches and has the maps above it, so its ways out lead somewhere and name them. An example left as it came opens without asking.
- Map and Travel: a duration a moment short of the hour no longer reads "1 h 60".
- Map and Travel: clearer journal. Those present go by their names, not ids; a value at its limit says it stopped there, and a healing with nothing to heal only shows in the detail; a march's stop reads in hours; a blocked way says which; a camp with effects no longer says nothing happened.
- Characters and Campaign: the system chosen for a new character or campaign is the one offered next, in any app.
- Campaign and Map: the Timeline is newest first by when things happened.

## [0.37.0] - 2026-11-05

### Apps

- Map and Systems: **map styles drawn with images**. A style may draw a terrain with images of a pack instead of a painter (several for one terrain, each cell taking one; how many a cell shows, their size and a tint), and lay an image over the whole map as a **texture** (a paper's, a vellum's), with its strength and repeat. The style form has both: **images (below)** among the painters, with the loaded packs' images suggested and shown small, and the **Texture** card.
- Oracle: **images in packs**. **+ Image** adds SVG, PNG, WebP or JPEG files to a pack of yours (up to 512 KB each), listed with its files, each small; a pack's .zip carries them as image files, and importing one reads them back. The command line's `validate` reads them too.

### Packs

- **Azgaar's relief icons**, a new bundled pack of images alone: the relief icons of Azgaar's Fantasy Map Generator (MIT), its _colored_ and _illustrated_ sets (mountains, hills, trees, dunes, swamps, volcanoes).
- Core: the **Relief** style, Painted's ground with the land's relief as Azgaar's pictures. Core now depends on Azgaar's relief icons.
- The Grey Marches: their own **Engraved atlas** style (an ink wash on vellum, the relief engraved as Azgaar's illustrated icons, a vellum's texture of the pack's own over the map); the Hollow Hills are drawn in it.

### Formats

- Packs: images (`.svg`, `.png`, `.webp`, `.jpg`, `.jpeg`) as files of a pack, named in styles by the pack's id and their path (`my-art/relief/hill.svg`); a style's `art.terrains.<terrain>.images` and `count`, and its `texture` (`image`, `opacity`, `scale`).

## [0.36.0] - 2026-11-05

### Apps

- Map: **names moved by hand**. With **Select**, drag a cell's or a region's name where you want it: it stays there and stops placing itself; its panel says **Moved by hand**, and **Place by itself** puts it back. Free labels are dragged with Select too. Maps v38.
- Map: **cells' names place themselves**: under their cell, or above it when another name, a free label, an icon, a connection's diamond or a way is already there.

### Formats

- Maps v38: a cell's or a region's `nameOffset`, where its name was moved by hand.

## [0.35.0] - 2026-11-05

### Apps

- Map and Systems: **map styles edited in forms**. **Map settings → Style → Make a copy** makes a style of yours from the map's (in your pack _My map styles_) and draws the map in it; **Edit** opens its form under the picker, every part of it (paper and grid, ground, art by terrain, shores, roads and rivers, floors, walls, connections, names, regions) as a folded card, and the map shows each change at once. Systems lists every pack's styles under **Map styles**, with the same form, **Make a copy** and **Remove**; a map open in another tab follows the changes.
- Map: **towns, their buildings under their roofs**. **New map → Town**: squares of 3 m, the Town palette (cobbles, yards, gardens, wooden and stone floors) with grass, trees and water, drawn in Core's new **Village** style. In a style with roofs, each building (floor cells joined side by side; two houses wall to wall are two when each is its own room) is seen from outside under its roof, a gable over each rectangle of it, with its shadow; what it holds (inner doors, rooms' names, icons, cells' names, note markers, tokens) isn't seen or clicked until it opens, while the party is in it or one of its cells is selected. The new **Roofs** layer opens them all. Maps v37.
- Map: editing a map's style redraws the map without moving the view.

### Packs

- Core: the **Village** style, the Town terrains' speeds in the Generic rules.
- The Grey Marches: **Ashford** up close, the market village as a town under its hex: the Wet Ferret with its kitchen and guest rooms, the smithy, houses wall to wall, the miller's L-shaped house, cottages, the market square and its well.

### Formats

- Packs: a style's `roofs` (`kind`: `tiles`, `slate`, `thatch`, `plain`, `none`; `color`; `shadow`) and the painter `cobbles`.
- Maps v37: the **Roofs** layer (`layers.roofs`).

## [0.34.0] - 2026-11-05

### Apps

- Map: **connections and ways drawn as what they are**. A style says how each kind of connection or way between maps is drawn: a door in its wall, an arch, a bridge, a ford's stepping stones, a stair, a ladder, a cave's mouth (or the usual dashed line with a diamond, and the badge). Core's Classic dungeon draws doors and stairs, Cave a cave's mouth, Parchment and Painted bridges and fords; one a trip can't cross now is barred.

### Packs

- The Grey Marches: the Barrow-halls' doors drawn in their walls and the stair down, the old mine's mouths and its shaft's ladder, Stonewater Ford's stepping stones.

### Formats

- Packs: a style's `connections`, by kind: `symbol` (`diamond`, `door`, `arch`, `bridge`, `ford`, `stair`, `ladder`, `mouth`, `badge`, `none`), `line` (`dashed`, `solid`, `none`) and `color`.

## [0.33.0] - 2026-11-05

### Apps

- Map: **dungeons drawn as dungeons**. A style decides how floor and walls look: the floor's own colour with a grid on it alone, the walls' colour and width, and what lies beyond them (hatching, a shadow or a cave's stipple); walls follow a style's ragged borders. Core brings **Classic dungeon** (white floor, black walls, the rock hatched by hand) and **Cave** (rough walls, stippled rock).

### Packs

- Core: the **Classic dungeon** and **Cave** styles. The Grey Marches: the Barrow-halls drawn as a Classic dungeon, the old clan mine as a Cave.

### Formats

- Packs: a style's `floors` (`color`, `wash`, `grid`) and `walls` (`color`, `width`, `outside`: `none`, `hatch`, `shadow`, `stipple`; `band`).

### Fixes

- Map: the **Fit the map** and **Regions** buttons showed as empty squares where the font lacked their symbols; now drawn as line icons like the others.
- Map: **Open** on a way into or out of a sub-map selects and centres the cell it arrives at on the other map, instead of only opening it.

## [0.32.0] - 2026-11-05

### Apps

- Map: **styles**. How a map is drawn is its style, chosen in **Map settings → Style** from every loaded pack's (`kind: style`): the grid's line, the terrains' glyphs, the cells' coordinates, the names and the regions. Choosing one copies its settings into the map, which changes them freely after (Ctrl+Z puts the previous look back). Maps v36.

- Map: **beautiful maps**. Core brings two new styles besides Schematic: **Parchment** (a hexcrawl in ink on old paper: washed colours, mountains, trees, hills, reeds and waves drawn in ink, borders that wander and blend, the coast inked with ripples, roads and rivers that wobble) and **Painted** (colours melting into each other, art lit on one side and shaded on the other, pale shallows along the shores, a paper grain). Each cell's drawing is its own and the same every time; both hide the cells' coordinates, still in the cell's panel and the line under the map.

### Packs

- Core: the **Schematic** style, today's look, the one a map without a style is drawn in; **Parchment** and **Painted**, with art for every terrain of the natural palette.
- The Grey Marches: the frontier is drawn in **Parchment**, the Hollow Hills in **Painted**.

### Formats

- Packs: a new kind, `kind: style` (Kinds of definition: **Map styles**): the grid, glyphs, names and regions, the paper, the ground (`wash`, `blend`, `ragged`, `grain`), the art by terrain (a painter per terrain id, in `ink` or `painted`), the shores and the paths.

## [0.31.0] - 2026-11-05

### Apps

- Systems: where a faction **starts** is a condition on the cell (**Starts on**: `place.region: The Vale`, `place.tags: fort`, `any: […]`), on any map its factions are brought to, instead of regions by name and cells on one example map; a cell two factions want goes to the later one.

### Packs

- The Grey Marches: **the Hollow Hills are a sub-map of the frontier**, entered at Fort Keld and at Hollow Gate (no time of their own: the same land drawn closer); opening the frontier brings them along with their own sub-maps, and a trip goes in and out (routes go through them when quicker). Each map keeps its own factions' land.
- The Grey Marches: Fort Keld's garrison starts on the cell tagged `garrison`, the Iron Clans on the Hollow Hills and the cells tagged `clan-watch` (their watch-cairn), on any map.

### Formats

- Pack format 15: a faction's `territory` is a condition on the cell (`{ place.region: The Vale }`), instead of `regions:`, `map:` and `hexes:` (File formats says how to rewrite it).

### Fixes

- Map: moving a map to another campaign takes its sub-maps (theirs too) with it; they stayed in the old campaign, which then was never removed.

## [0.30.0] - 2026-11-05

### Apps

- Map opens with the **Select** tool, so a first click on the map shows a cell instead of painting it.
- Map: **ways between maps read at a glance**: drawn above the places' icons as an orange badge with an arrow down (into a sub-map) or a blue one with an arrow up (out to the map above), instead of a dark arch hidden behind the icon; the line under the map says where the cell under the pointer leads (_↓ Into The Barrow-halls_), and the cell's panel lists each way with the same arrow, the cell it arrives at and its kind.
- Map: **regions' names don't collide**: drawn above connections and ways, each placed where it covers no other name, label, icon, connection or way and stays on the map, and shrunk to fit a region narrower than it (the Barrow-halls' rooms had names over names).
- Systems, Map and Travel: a system **names its own terrains** (Systems → Rules → Terrains: **Name**; `terrains.<id>.name` in a pack, translated in `locales/`), shown in Map's palette, the cell's panel, the journal and Travel's way unless the map's palette names the terrain itself. Travel's way also shows the names a system gives its kinds of connection.

### Packs

- The Grey Marches' manual page says what every piece of its four example maps is for (each region, place, point of interest, connection, way, token and creature) and what it sets moving in play.

- The Grey Marches: the Barrow-halls' and the old mine's terrains (barrow floor, mine gallery, rubble, black water) were named in English inside the maps, and stayed so in Spanish; now the system names them, in both languages.

### Fixes

- Map: an example map whose campaign isn't here joins, without asking, the campaign a trip in Travel started by itself when that's the only one of its system here (a message says so); with campaigns you made, it still asks.
- Map: once an example map joined one of your campaigns (a campaign of the same system, such as the one a trip in Travel plays in), every other example of its campaign asked again; now they join the same one without asking.

## [0.29.0] - 2026-11-04

### Apps

- Map: **those present on the map are picked**: in Play a click on one's token opens the trip's **Party** tab with its card unfolded in **Here**, and a drag moves it in the trip, to another cell or room (the journal says so; put away from the party it stays there). Travel's and Map's **Here** unfold those left behind elsewhere into their cards too.
- Map: a **Walls** tool (<kbd>W</kbd>) draws walls by hand on cells' sides, on any map of hexes or squares: a click near a side, a drag along several, a right click takes them off. Trips never cross them, as floor's walls, unless a connection is drawn across (a gate, a door); a **Walls** layer shows, hides or locks them. Maps v35.
- Map, Systems and every trip: **rivers that are crossed**. A step into a river's cell from off it, where no road, trail or connection (a ford, a bridge) takes the party over, crosses the river: what that does is the system's, a kind of connection's **crossing** (Systems → Rules → Connections: **Crossing it**, **Crossing: extra minutes**, **Crossing closed when**; `connections.river.crossing` in a pack), and conditions read it as `trip.crossing: river`. Routes go by a bridge or ford when that's quicker.

### Packs

- The Grey Marches: the Barrow-halls' corridor has its two side-niches bricked up by walls drawn by hand.
- Core: wading a river takes an hour more. The Grey Marches: half a day, impossible on a day of storm, and a **Wading** check on the ford's oracle in deep water; a trip from Ashford eastwards now goes by Keld Bridge or the ford.

### Fixes

- Map: those present made in a room (a region played as one place) weren't drawn on the map; they're drawn where the party stands in it, or on the room's cell.

## [0.28.0] - 2026-10-31

### Apps

- Map: **regions inside regions**. A region's **Inside** chooses the region it lies inside (the Deepwood inside the Greywood, an altar inside a chapel): its cells are in both, the outer one's values hold inside unless the inner one sets its own, and `place.region` names every region a cell is in, innermost first, so `place.region: The Greywood` holds in its heart too. A room inside a room is a place of its own, with a wall between them unless a door is drawn. The Regions panel lists each region under its own, the line under the map names them all, and deleting a region hands its cells to the one it lay inside. Maps v33.
- Map: **Played as one place (a room)** (it was **One place**) says what it changes on a trip, with an example: one step in, its checks once, tables reading the room.
- Every app: `{{…}}` of a list writes its items with commas.
- Map: **sub-maps with several ways**, crossed in by one and out by another (a tunnel, a mine under the mountains). **Another way into…** in a cell's panel adds one from there; each way has its own entrance and kind in the sub-map's **Map settings**, and **Remove this way**. A route to a place beyond goes through a sub-map when that's quicker, walking it cell by cell; the trip keeps heading there when it goes on in the other map. **Go in ↗** / **Go out ↗** show in the Play panel too where the party stands, and a way is drawn as a dark arch with steps (down, or a chevron up) instead of a small ring. Maps v34.
- Every app and the manual say **cell** (in Spanish, **casilla**) for a map's cell, on maps of hexes and of squares alike; "hex" is left only for the shape (a hexcrawl, Map settings → Cells → **Hexes**, orientation, hex flowers).

### Packs

- The Grey Marches: the Greywood's danger is regions inside regions, the Deepwood (3) inside it and its heart (4) inside the Deepwood, instead of each cell's own value; the Barrow-halls' chief's tomb has a room inside it, the grave-niche (danger 5), behind a sealed slab.
- The Grey Marches: **the old clan mine**, a fourth example map, a sub-map under the Hollow Hills' mountains with three ways (its mouth, a shaft on the mountainside, the Windhole, and the east adit at Hollow Gate): galleries quicker than the hills above, so a trip to Hollow Gate from the mouth goes through it, beside the Barrow-road over land. New `shaft` connections (half an hour on a rope, no horses or carts) and `mine-gallery` terrain.

## [0.27.0] - 2026-10-31

### Apps

- Map: **maps of squares**. **Map settings → Cells** chooses hexes or squares, and everything works on both (terrain, regions, roads and rivers, icons, tokens, connections, trips, printing and export). A new sub-map is made of squares. Maps v32.
- Map: **dungeons**. A terrain marked **Floor** in the palette is a structure's floor: walls are drawn by themselves wherever it meets what isn't floor, and trips never cross them; a connection drawn across a wall is a door. A region marked **One place (a room)** is played as one place (`area:<id>`: one step in, its name, values and tags), with a wall between rooms that touch.
- Map: **New** asks what kind of map: a **hexcrawl** or a **dungeon** (squares of 3 m and a new **Dungeon** palette: stone and cave floors, rubble, pools, solid rock); a new sub-map is a dungeon too. The Generic rules walk the dungeon terrains.
- Map: <kbd>Shift</kbd>+drag with the terrain brush or regions paints a rectangle (a room at once).
- Systems and every trip: **diagonal steps** on maps of squares are the system's rule: **Diagonal step** in Systems' Rules (`travel.diagonals`: none when empty, or what a step across a corner costs in steps along a side: `1`, `1.5`, `1.41`) and **Cut corners** (`travel.cutCorners`: may it pass a corner it can't enter).

### Packs

- Core: diagonal steps cost one step (`diagonals: 1`); the Grey Marches: a step and a half (`diagonals: 1.5`), never cutting corners.
- The Grey Marches: the Barrow-halls are a dungeon on squares: floor with its walls, three rooms (the barrow stair, the long barrow, the chief's tomb) and a bronze door (`door`, a minute more, shut while `barred`).

### Formats

- Pack format 14: the travel rules' scale is `travel.cellKm`, the km a cell measures, a hex or a square (`travel.hexKm` in format 13). Packs of format 13 aren't read: rename it. Core, the Grey Marches and the manual are moved. A map's scale is `cellKm` too (maps v32, Travel's trips v12: moved by themselves).

### Fixes

- Map: the journal, the checks waiting and the world clock named a place by its coordinates only (_Landmark at 0507: waiting_); they say its name too (_Landmark at The clan watch-cairn (0507)_), and a room by its name.

## [0.26.0] - 2026-10-30

### Apps

- Map: **sub-maps**. A hex can lead into a map of its own (a dungeon under a hill, a town): **New sub-map here** in the hex's panel makes one in the same campaign; **Maps** lists sub-maps under their map, a sub-map's bar says where it hangs (_The Hollow Hills › The Barrow-halls_), and its **Map settings** its entrance and the kind of the way in. On a trip, **Go in ↗** heads through the way: a step of a kind the system names (what it costs and does), and the trip goes on in the sub-map, which opens (the same trip, journal and time); **Go out ↗** brings it back. Maps v30.
- Travel, Map and Systems: **what a kind of connection does** is the system's: `extra` minutes (a step through it takes them on top of its usual time: a ford, an hour more), `passable` with **Open when** / **Closed when** (a locked door: the route goes round it, or up to it and stops there), and its `name`. Conditions read the step's connection as `connection.*` (its kind, tags, values and its state in this trip); an effect `connection.state: open` changes it in the trip, never on the map, and the journal says so. A way of travelling may take `minutes` a step instead of `kmPerDay` (rooms, points).
- Travel, Map and Systems: **the connections leaving the party's place**, by kind, are read as `place.connections` (`place.connections: door`; `place.connections.door.state: locked`), and an effect `place.connections.<kind>.<key>` changes them in the trip (a hidden path found where it starts). Conditions: a group by name holds when it has that name.
- Map: **connections in play**: one the trip going on can't cross now is greyed with its diamond crossed out, and its panel says under **In the trip going on** whether it can be crossed and what the trip changed of it.
- Map: a **Connections** tool (**C**) joins two places with a connection of a kind the system names (a bridge, a gate, a tunnel between two far hexes, which become neighbours), with a name, tags and values; trips read its kind as `trip.connections`. One between far hexes measures the hexes between its ends (or its own **Length**) at its kind's speed, never the terrain's. Connections have their own layer in Layers. Maps v29.
- Every app: the apps' names are in the interface's language (in Spanish: Mapa, Campaña, Personajes, Oráculo, Viajes, Sistemas, Manual), in the switcher, each app's bar, the window's title, the texts and the manual; the Hexmapper is called **Map**.
- Map: its address is `…/map/` (`…/hexmapper/` sends you on, keeping the link to a map or hex; a Hexmapper installed for offline use opens Map once online: install Map again for its own icon).

### Packs

- Core: a **gate** (`connections: gate`, ten minutes more, shut while its state says so) and **Open the gate**. The Grey Marches: a **ford** kind (an hour more, impassable on a storm day), drawn as Stonewater Ford on the Hollow Hills map; the ford's check also comes up crossing a drawn ford. The Grey Marches' **Barrow-halls**, a sub-map under the Hollow Hills (a third example map, kept beside them), entered by a `way-in` (ten minutes more); Core's `way-in` (five). The Grey Marches' **Barrow-road**, a hidden path from the Barrow-halls to Hollow Gate that can't be followed until the **Hidden path** check finds it.

### Formats

- Pack format 13: a kind of connection's time **adds** to the step: `extra` minutes (in format 12, `minutes` replaced the step's time). Packs of format 12 aren't read: rename it. Core and the Grey Marches are moved.
- Pack format 11: where the party is is a **place**, whatever the map: `place.*` in conditions and tables (`place.terrain`, `place.tags`, `{{place.danger}}`), `place.pois.<id>` in effects, the moment `trip.place-enter`, `travel.move: place` and `trip.places` (in format 10, `hex.*`, `hex.pois.<id>`, `trip.hex-enter`, `hex`, `trip.hexes`). Packs of format 10 aren't read: rewrite those names. Core, the Grey Marches and the manual are moved.
- Pack format 12: what joins two places is a **connection**: the travel rules' `connections:` (roads, rivers; in format 11, `edges:`) and `trip.connections` in conditions (in 11, `trip.edges`). Packs of format 11 aren't read: rename those two. Core, the Grey Marches and the manual are moved; Systems' **Roads and rivers** is now **Connections**. Travel's saved ways are read the same (trips v11).
- Saved trips (Map's and Travel's) say **places** where they said hexes: their journal's lines of a place entered, an action taken, a destination reached or a check waiting, and their totals (**So far** now sums each step's km). Map's maps v28; Travel's trips are read the same; nothing to do by hand.
- Map's files keep its data in `ext.map` (`ext.hexmapper` before: still read). This browser's maps and campaigns, Map's settings and the roster's characters playing on a map move to Map's names when an app first opens, as do backups made before; nothing to do by hand. Campaigns v7.

## [0.25.0] - 2026-10-30

### Apps

- Characters, Travel and the Hexmapper: **parties in the roster**. A system's party sheet (the Grey Marches' Company) can be kept in the roster with its **members**, and carried from trip to trip as it is (3 rations left, 3 rations at the next start). **New character** makes a party when the system has a party sheet; its page lists its **Members** (added and taken out while it plays nowhere; a character is in one party at a time) and offers **Split the party**: who goes, and what each side keeps of each value and item (**=**, **½**), the new party starting as any new one. On a trip, **The party**'s card has **Keep in the roster** and **From the roster** (its members come with it), kept in step like characters. Export… asks for a party's members with it.
- Characters and Campaign: **a quick game** is a campaign without a trip. A character or party's **In a campaign** puts it in one (a party with its members, asking before taking any from a trip): the campaign's **Characters** tab lists it, Characters' **Campaign** filter finds it there, and Travel's new trip in that campaign offers to bring its party.
- Hexmapper, Travel and Systems: **places from results**. A system's catalogues of places (`kind: places`) are templates of points of interest; an effect `hex.pois.<place>: 1` (a table, an action, a discovered hex's contents) makes one on the party's hex: in the Hexmapper a point of interest with the template's name, text, icon and fields that says **Made from** its template, its tags on the hex; in Travel a line in the journal. Systems' new **Places** tab edits them.
- Every app: what takes a while shows it. A button busy with its work (creating a campaign, opening a map or an example, exporting a PNG or PDF, a backup, importing or exporting, starting a trip, moving the world's time on, a world turn) turns in place of its label and can't be pressed twice; Campaign says it's reading your campaigns while it does, and a restore says it's under way.
- Every app: dialogs, their buttons, plain buttons, one-line cards (Campaign's maps, trips and characters, a party's members) and labelled facts look the same everywhere; a dialog's main button is filled.

### Packs

- The Grey Marches: discovery's ruins, wayside shrines and the dragon's lair are made from _Places of the Marches_ (with icons, and the tags that let you delve a ruin or hold the rite at a shrine). Core: **Explore** may find a **Landmark** (on a 6), from Core's one-place catalogue; a new system made in Systems brings it along.

### Fixes

- Systems: a system of yours couldn't be deleted; **⋯ → Delete this system** beside its name deletes it (its whole pack, asking first, undoable). And **Duplicate**, beside any system's name (the Generic rules, the Grey Marches, yours), makes an independent system of yours from it: a new pack with everything the original's has, its example maps playing the duplicate; the original never changes. It replaces **Edit a copy** in Systems.
- Travel and the Hexmapper: the party's items on **The party**'s card showed their ids (`ration`) instead of their names, and couldn't be chosen from the system's catalogues.
- Travel: a trip's campaign of its own kept the name of the system it was first opened with (_Generic rules_) after the trip was played with another one; it follows the trip's name now (renamed, or another system), until the campaign is renamed by hand.
- Every app: **Playing** in the bar didn't hear a campaign renamed or kept by the same page (only by other tabs), and kept showing its old name.
- Every app: after the last map of a campaign was removed in the Hexmapper (or a campaign deleted anywhere), **Playing** in the bar kept naming it by its id, and **Open in Campaign** opened nothing; it says **No campaign** now, and a campaign without a name shows as **Untitled campaign**.
- Every app: the **Playing** menu lists **Open in Campaign**, **New campaign** and **Play in no campaign** first, then the other campaigns.

## [0.24.0] - 2026-10-29

### Apps

- Every app: **Playing: <campaign> ▾** in the bar says which campaign you're playing, the same in every app, with **Open in Campaign ↗**, the other campaigns and **New campaign ↗**. It follows what you open: a map in the Hexmapper, a trip going on in Travel or a campaign in Campaign makes theirs the one you're playing; in the Oracle and Characters you choose it there (or **Play in no campaign**).
- Hexmapper: it starts on a map of the campaign you're playing, and **Maps** lists your maps by campaign, that one first. Travel: it starts on that campaign's latest trip, and **Trip** lists the trips by campaign.
- Characters: **Campaign** above the list shows the characters playing in the campaign you're playing by default, with **All campaigns** and **No campaign**.
- Oracle: hand rolls go to the campaign you're playing (chosen in **Playing**), instead of a choice of its own; the campaign it rolled in before becomes the one you're playing if there was none.

## [0.23.0] - 2026-10-29

### Apps

- Campaign is where play starts: the site's root opens it, it's first in the app switcher, and it opens the campaign you were playing (or **Start your campaign** when there's none). A new campaign asks for the day it starts, and comes with its world clock going and the system's factions in (unless unticked).
- Campaign: an **Overview** tab first (today with moving time on, the trip going on with **Continue ↗**, what comes next, progress clocks, the latest of the timeline, how many maps, trips, characters and factions); **Maps and trips** split into **Maps** and **Trips**, as cards, with **New map / New trip in this campaign ↗** (the Hexmapper or Travel opens with one already in it) and **Add an existing one…** (it's brought over there, asking which world stays); a **Characters** tab with the roster characters playing in it; **Delete** moved into a **⋯** menu; the campaigns list says each one's system and date; the page uses the screen's width.
- The app switcher links to the source code, to report a problem and to what's new (they were on the root page).

- Systems and Characters: templates are edited in Systems only, like sheets. Systems' **Bestiary** shows them as folded cards (search, **Unfold all**), each unfolding to the whole template editor laid out by its sheet: a box per value, its conditions, tags, items, variant, names and token. Characters shows a template as it is, with **Make a character**, **Make copies** and its copies, and **Edit in Systems ↗**, which opens the template there, unfolded; **New template ↗** opens Systems' Bestiary. A template's `present.<id>` is explained where it's shown: how tables and effects make and read its copies.

## [0.22.0] - 2026-10-29

### Apps

- Characters: the left column has two tabs, **Characters** and **Bestiary**, alike: grouped by system, then by sheet when a system has several (companions and foes), with a search and a **filter by tag** (a variant has its template's tags); the Bestiary's own system picker and list are gone, and **New template** asks for the system and a name. `TagFilter` (ui-kit) is the shared filter.
- Characters' Bestiary: a template's view says its system and sheet; **Make a character** makes one, named by the template's generator if it has one (a bandit comes as _Brenna_), and opens it; **Make copies** makes several; how many the roster has made from it shows under them, with **Delete them all**. A token's kind reads PC, NPC or Enemy.
- Oracle, Systems and Characters: the notice on a bundled pack is one shared piece (pack-ui's `PackNotice`), and explains in the help column what **Edit a copy** does.
- Characters, Travel and the Hexmapper: a character's **Tags**, and a template's, suggest those its system's characters and templates already use (and, on a trip, its characters'), so the same word is written the same everywhere and the lists' filter by tag finds them.
- Travel and the Hexmapper: a creature or NPC made in the Characters app can be played: the **Here** box's **From the roster** brings it to the party's place as one of those present (linked, read by tables and rules like the others), and a token's **From the roster** offers it too.

### Fixes

- Hexmapper: a token placed from the bestiary showed its card with the sheet of the system's characters instead of its own (a wolf with a companion's values); it uses its own sheet now.
- Systems: a system with a pack (every bundled one) opened blank since v0.21.0: its **Bestiary** tab was listed twice. The tabs come from one ordered list now, each once, with a test.
- Characters: a copy of a template on a sheet of its own (a Grey Marches wolf) is listed with its system and edited like any character, instead of under **Other sheets**, read-only; its view says what it was **Made from**, with a link to the template in the Bestiary.
- Characters' Bestiary: translated names and descriptions no longer show as `[object Object]`, and editing a template writes its texts in the language being edited (the pack's translation file when it isn't the pack's own) and only what changed, instead of writing every translation into the template.

## [0.21.0] - 2026-10-29

### Apps

- Characters: a **Bestiary** lists a system's templates, **makes copies in the roster** (independent, each with its own rolls) and edits them in a pack of your own (a bundled pack is copied first); the template editor (`TemplateEditor`) lives in `character-ui`.
- Systems: a **Bestiary** tab edits a system's bestiaries (templates with their sheet, variant, values, conditions, items, names and token); **New bestiary** starts one on the system's characters' sheet. Manual: Systems' Bestiary page, en/es.

## [0.20.0] - 2026-10-29

### Apps

- Travel, Hexmapper: **the Here box** in the Party tab lists those present as folded cards grouped by template (_×4_), editable by hand, with **×** to take one off, **Keep in the roster** and **Add from the bestiary**; the packs a campaign or map adds now bring their bestiaries to the system.
- Hexmapper: in Play, those present are **drawn on their hexes** from the trip (never written into the map): past six on a hex, one token per template with **×N**, then a **+N** chip; **Draw copies apart** turns it off, and selecting a hex lists everything on it under **Here**. In Edit, tokens can be **placed from the bestiary**, with a sheet rolled for each; the Grey Marches' example map has the Wyrm's lair made that way.

## [0.19.0] - 2026-10-29

### Apps

- Travel, Hexmapper: **those present**: a result can bring characters made from the system's templates where the party is, each rolling its own values (_4 grey wolves, their leader among them_); the journal says who comes (_Here now: …_) and who goes (fallen, routed, or left behind when the system says so). Tables, conditions and effects read and change them (`present.count`, `present.<template>.count`, `present.all.values.health: -1`, `characters.wolf-2.…`). The trip panel's **Here** box and their tokens on the map come next.

### Packs

- **The Grey Marches**: _Who walks the Marches_, a bestiary (grey wolves and their pack leader, bandits and their chief, the Ember Hunt's riders, the Greywood Wyrm, the Vale's riders) on a new **Foe** sheet; the encounters make them, **Drive them off** and **Buy them off** deal with them, and **The pack breaks** once its leader falls. Wolves, bandits and riders left behind are gone, so a hex visited again rolls its encounter afresh; the Wyrm stays in its wood.
- **Core**: a bestiary of one template, **Foe**, and **Trouble on the road**, a table that makes them; the Character sheet's **Down** takes a foe off those present.

### Formats

- Packs: a new kind, **`kind: bestiary`** (templates of characters: `sheet`, `values` rolled per copy, `like`, `names`, `items`, `token`, `behind: stay | leave`), named by a system's `bestiary:`; sheet conditions take `leaves: true`; effects `present.<template>`. Saved trips and maps keep those present (`present` in the trip), with no format change: older ones simply have none.

## [0.18.0] - 2026-10-29

### Apps

- Every app: **Export…** and **Import…** in the app switcher, beside backups: choose what goes, as a tree with ticks (your packs, campaigns with their maps and trips, the roster's characters). What a ticked thing needs and isn't ticked (a pack's dependency, a map's or trip's campaign, the pack of a system or sheet, a trip's characters) is said under **Left out**, with **Add what's missing**; a copy of a personal-use pack is marked. Importing shows the same tree: **New** ticked, **Already here** left alone, **Replaces yours** only if ticked (asked first); nothing else here is removed.

### Packs

- **Names**, a new bundled pack of name generators for any game: **Someone's name** (northern, southern, fair folk, invented from syllables, modern, or any) and **What's it called?** (villages, inns, landmarks that fit their hex's terrain, starships, worlds), each part a generator and tables of its own, tagged `names` and by what they name and their setting for the Oracle's **Filter**; in English and Spanish.

### Formats

- **Exports** (`opentabletop-export-<date>.zip`, version 1): `opentabletop-export.json`, each pack in `packs/<id>/` (the Oracle's **Import .zip** reads them) and one JSON file per map, campaign, trip and character, each in its own versioned format.

## [0.17.0] - 2026-10-29

### Apps

- Characters, Travel, Hexmapper, Systems: **a room in all**: a sheet's **Room in all** (`items.room: '{{self.values.capacity * 2}}'`) counts everything a character carries, containers' contents too, refused past it with **Over its room** `refuse`; the card shows **Carried 9 / 16**, tables read `self.carried.used` and `.room`.
- Characters, Travel, Hexmapper, Systems: **what doesn't fit**, the sheet's **When it doesn't fit**: what an effect gives goes in as far as it fits, place after place, and the rest is left behind (`leave`, the default, said in the journal) or waits on the card, marked, while the trip waits for the player to drop something or move it to a place (`ask`). A card adds nothing by hand that has no room; what the party gains goes first to whoever has room.
- Systems: **Max** and **Made of** say that a cap on a load hides what's carried, and point to **Shown against** and **Over its room**; Items' page shows the four ways to limit carrying.
- Travel, Hexmapper, Systems: **a trip brings a world turn, and hears one**: an action's step `do: world.turn` (**Take another action, or a world turn** → **A world turn**) has the campaign's factions take their turn now, and the world react to it; an action's **By itself at** and a check's **When** take `world.turn`, after every world turn, whatever brought it. The trip's journal tells each world turn played while it goes on (**World turn:** and what each faction did), and says **nothing happens** without a campaign with factions.
- Campaign, Hexmapper, Travel, Systems: **the world waits for you**: a reaction of the world may pause (`pause:`) or ask (`ask: params.<id>`, a **Question** of the reaction's, its steps reading the answer). **The world waits: …** shows in the World panel, the Campaign app (every tab) and the trip, with **Go on** or the choices; nothing moves the world or the trip until it's answered, then the rest goes on (the reaction's other steps, the moment's other reactions, a full clock's end, the turns due, the days still to move). **Skip pauses** skips the world's pauses too. Systems' World tab has **Pause**, **Ask** and **Questions**.
- Manual: **What reacts to what**, a technical page with every moment a trip or the world reacts to, who hears each, and the order everything is played in when several happen at once (in a trip's step, in the world, and between the two), with a whole example and the usual mistakes.
- Hexmapper: **Generate land**: the Terrain tool's **Generate land** fills the map's empty hexes (and a region's panel, **Generate its empty hexes**, the region's) with a **land model** of the map's system, growing outwards from what you painted, seeded (the same seed draws the same land, 🎲 another), one undo step.
- Systems: a **Land** tab edits a system's land models: a grid of what each terrain's neighbours become, where nothing is known, how much the hex it's seen from counts, the mix over many hexes and a patch of land grown from the model; the Overview lists them (`land:`). Manual: Systems → Land (Roll modes, Try it and YAML renumbered 15–17).

### Packs

- Core: **The plain land** (`land.yaml`), a land model for the Generic rules: plains, farmland, forests, hills rising into mountains, lakes and marshes. The Grey Marches: **The lie of the Marches** (`land.yaml`, the land you come from counting twice), handed over to by _The land ahead_ east of the Hollow Hills.
- The Grey Marches: a companion carries at most twice their capacity in all, and what's found with no room left waits on their card (the Sword of Keld with full hands). Core: a character carries ten things in all.
- The Grey Marches: **Carry the news**, in a market town once a trip, brings a world turn; **Word on the road** hears every one (morale −1 while the Iron Clans are at war).
- The Grey Marches: the garrison's mutiny pauses the world, and Fort Keld falling asks who takes the bridge road (the Iron Clans or the Vale, who gain strength and land). Core: the threat striking waits for you to take in its twist.

### Formats

- Packs: **`kind: land`**, terrain with memory: for each terrain, how likely a hex next to it is to be each terrain (`next`, `start`, `weights: { from }`), listed by a system's `land:`; discovery may use one (`discover.terrain: { land: land.<id> }`) or a terrain table hand over to one (`set: { land: land.<id> }`). New keys: older packs are read as before.
- **Pack format 10**: where a sheet refuses more, what an effect gives with no room left is left behind or waits for room (`items.full`); in format 9 it was kept in no place. New keys `items.room` and `items.full`. Core, the Grey Marches and Kal-Arath moved to it.
- Campaigns (format 6): a moment waiting for the trip going on names what it's heard by (`at`), so world turns wait for it too; older campaigns are migrated. What the world waits for is kept in the campaign (`waiting`).
- Packs: `pause:` and `ask:` steps and `params:` in world reactions (`kind: world`); they were refused before, so nothing old changes meaning.

## [0.16.0] - 2026-10-24

### Apps

- Oracle, Hexmapper: **Filter** the list of what you roll by kind and by the tags packs give their definitions: a click on a tag shows only what has it, a second only what hasn't it (`−rules` leaves what you'd roll by hand), a third forgets it; this browser remembers it, in both apps. The Oracle's editor has **Tags**.
- Travel, Hexmapper: **Ask who gives**, a trip's choice: what the party spends of its items (or gains) and takes from its characters is shared out by the system's rule at once, and the trip waits for you to keep that or say who gives (or takes) how many; the journal says who gave what.

### Packs

- Core and the Grey Marches: every table, oracle, generator and deck is tagged with what it's about, and `rules` where the system rolls it itself.
- **The world reacts by itself** (`kind: world`, named by `world:` in a system; pack format 9): reactions at a world turn (`world.turn`), a clock filling (`world.clocks.<id>.full`) or a condition turning true (a faction's value, an event's day), with steps that say a line on the timeline, roll a table, change clocks and factions, or bring another reaction or a world turn. They play wherever the world moves (the Hexmapper's World panel, the Campaign app, time moving under a trip), day by day through long jumps; loops are refused when a pack loads, and stopped after 10 in a row while playing. What a clock does when it fills moved there: a clock keeps only `then` (format 8's `onFull` is refused, with what to write instead). Systems has a **World** tab, and a clock's **When full** lists and adds its reactions. The Grey Marches' _How the Marches move_ (the threats, news after every world turn, Fort Keld falling, market day in Ashford); Core's _The threat strikes_ (`core/world.threat`).

## [0.15.0] - 2026-10-23

### Apps

- Characters, Travel, Hexmapper, Systems: **items move by dragging** their handle (⠿) onto another place of the card (with Shift held, only one of a stack); places an item doesn't fit, or hasn't room in, are dimmed while dragging.
- Characters, Travel, Hexmapper, Systems: **a place may refuse what doesn't fit**: a sheet's `items.over: refuse` (or a place's, or a container's `holds.over`) takes nothing that hasn't room left; the card offers no full place, and what an effect gives with no room left goes to a container with room or stays in no place, said in the journal. `allow`, the default, keeps the room only shown. Systems' **Sheet → Items** and **Items** tab have **Over its room**.
- Characters, Systems: **a value shown against another** (`of: '{{self.values.capacity}}'`, **Shown against**): `display: of` and `bar` draw it as `9 / 8` without bounding it, and `%` tones are shares of it; a tone's threshold may be the sheet's values (`'{{self.values.capacity}}': danger`).

### Packs

- The Grey Marches: a companion's **Load** is shown against their **Capacity** (amber at it, red over it); hands, body, belt and back take no more than their room (the body now holds 2, a mail shirt), and the backpack may be crammed.

## [0.14.0] - 2026-10-23

### Apps

- Travel, Hexmapper, Systems, Characters: **what the party carries is its sheet's or its characters'**, never a list of supplies of the rules. Food, water or torches are values of the party's sheet (`party.values.food`, starting at their **Starts at**) or items (`party.items.ration`: the party's own and its characters' together, taken from the party's own first, then from whoever carries most, or in order, as the sheet's **Shared out** says; a gain goes to the characters). A sheet says what a new character carries (**Starts with**, from the catalogues; on the party's sheet, what a new trip starts with). An action's later steps see what earlier ones changed of them, and what hit a bound is named in full (`trip.below: party.values.food`); **So far** counts what the party's values and items spent and gained. The trip's **Supplies** section, Systems' **Rules → Supplies** and **Checks → Supplies the members carry** are gone; a new system comes with a copy of the Generic rules' party sheet (Morale and Food).

### Packs

- Core: the Generic rules' food is a value of the party's sheet (`party.values.food`, 6 for a new trip).
- The Grey Marches: rations are items: the Company's stores (six) and each companion's (two for a new one, the example maps' as they had them), eaten from the stores first, then from whoever carries most; fodder is a value of the Company's sheet (`6 / 12`).
- Kal-Arath: its rations are a value of a party sheet of its own.

### Formats

- **Pack format 8**: the travel rules' `resources` and the bindings' `resources` (`carried`, `share`) are gone; a sheet's `items` take `share` and `start`; `trip.below` / `trip.above` and `trip.spent` / `trip.gained` name things in full (`party.values.food`, `party.items.ration`). Core, the Grey Marches and Kal-Arath moved to it.
- Maps (version 27) and Travel's trips (version 10): a trip's old supplies move to the party sheet's values of the same id (a supply its characters carried is lost).

## [0.13.0] - 2026-10-23

### Apps

- Travel, Hexmapper: **Skip pauses**, a choice under the trip's buttons to play everything by itself: whatever would stop the trip (a check or a result that pauses, an action's `pause:` step) is written in the journal and the trip goes on; questions still wait.

- Characters, Travel, Hexmapper, Systems: **parts of a sheet that hold by themselves**. A value can be **made of others** (`from: '{{self.values.maxHealth - self.values.health}}'`) and a condition can **hold while** something is true (`when: { self.values.dread: { gte: 6 } }`, or the world on a trip: `trip.mode: boat`); nobody sets them, they follow at once after every change (an effect, a hand edit, a trip's step, a world turn), are shown but not edited on the card, and an effect on them changes nothing (the journal says so). Systems' **Sheet** tab has **Made of** and **Holds while**. The Grey Marches' Wounds, _Terrified_, _Seasick_ and a faction _Broken_ at strength 0; Core's Harm and _Down_.
- Travel, Hexmapper, Systems: **moments written as conditions** (reactions): an action's `on:` or a check's `at:` may be `{ when: … }`, which comes once as the condition turns true, whatever changed it (a table, an action, a hand edit), and again only after it stopped holding; `for: party.members` looks at each member, who acts in it; reactions that keep setting each other off stop after 10. Systems' **As this turns true**. The Grey Marches' hirelings desert as morale reaches 0, a companion falls as their health does, an omen comes as the Wyrm's clock reaches 4; Core's _Despair_.
- Characters, Travel, Hexmapper, Systems: **items**. A character carries items, each with how many and the numbers its system gives every item (slots, weight, uses that run out…), in the places its sheet declares for any body (hands, body, a pack; items fit them by tags) or inside a container; picked from the system's catalogues or written by hand, moved, changed and dropped on the card, which groups them by place with the room each one has. A value can be made of them (`from: { sum: items.slots }`, `{ max: items.armour, where: { place.tags: worn } }`); effects give, spend and take them (`acting.items.torch: -1`, `party.members.items.torch.uses: -1`), tables and conditions read them (`acting.items.tags: light`, `characters.kael.places.pack.used`), and the journal says when one is used up. Systems: a new **Items** tab for the catalogues, and the **Sheet** tab's **Items** (fields, places, what fills a place). The Grey Marches' companions carry gear (a rope that helps at the ford, torches that burn on night marches, a backpack, a mail shirt; a load against a capacity, _Burdened_ while over it; the Sword of Keld from a hoard); Core has a small catalogue.
- **Arithmetic in `{{…}}`**, wherever variables are read: `+ - * /`, brackets and `floor`, `ceil`, `round`, `min`, `max`, `abs` (`'{{self.values.might * 2 + 4}}'`, `'-{{1d6 + hex.danger}}'`); a minus between names takes spaces, as ids may hold a hyphen.

### Formats

- **New kind `items`** (item catalogues, named by a system's `items:`), a sheet's `items:` (fields, places, `size`) and a value `from:` written as a map over the items. Characters keep their items (and places of their own) in OTD's `ext.character`. Nothing old changes meaning.
- Systems' manual pages after **Sheet** moved one number on (a new **Items** page is 08).
- **Pack format 7**: an action's `roll:` step now holds the rest of the action until it's resolved (and for **Continue**, if it pauses), so the steps after it see what it rolled; before, it was resolved once the action ended. Core, the Grey Marches and Kal-Arath moved to it (they had no step after a roll).
- **Only the values a system declares last the day** (with the day's weather): a result's names ending in `Modifier` or `Impossible` no longer do by their name alone; declare them in the rules' `values`. The Grey Marches and Kal-Arath declare theirs and read them by their full names (`today.fordModifier`).
- **New moments** for a check's `at:` or an action's `on:`: `actions.<id>.done`, once an action's steps are done, and `checks.<event>`, right after a check is resolved (before the next checks of its moment, which see what its actions changed). Actions the system takes entering a hex now see what that moment's checks see: the hex left (`from.*`) and the stretch walked. Loops through checks and actions are refused when the pack loads.

### Fixes

- Travel, Hexmapper, Oracle: **fatigue is no longer named by the apps**: a value is named by the system that declares it (or by its id), as any other; the roll panel no longer names values that no longer exist (`party.fatigue`, `short`, `camping`).
- Travel, Hexmapper: **what comes up while time passes stops the trip where it comes**, in camp or waiting as on the march: a night encounter at 23:00 is played at 23:00, and the night passes after it, so the rest of the night sees what it did; before, the camp went on till dawn and the encounter was seen then. An action the system takes by itself waits for its rolls like any other, and the checks of its moment come once it's done.
- Travel, Hexmapper: **what a generator's tables set, change and pause now reaches the trip**, as a table's does (the Grey Marches' _Delve the ruin_: a guardian like the Ember Hunt now stops the trip and costs morale); before, a generator's fields kept it to themselves.
- Manual: the technical pages reviewed for consistency: every example by its full name (`hex.danger`, `trip.moment`, roll modes as `roll-modes.advantage`, which the short form no longer reads), the lists of kinds, dictionaries, installable apps and moments complete, world values said to come from the campaign (Travel's trips too), and `travel.speed` said to multiply the weather's speed, not add to it.

## [0.12.0] - 2026-10-23

### Apps

- Systems: **an action's parameters as rows**: each one's id, name, choices as pills you drag into order (the first is the default) and default, with **YAML** for the rest; pills of any list can be made draggable (ui-kit's `TagInput reorder`).
- Systems: **Used by** for a sheet's kinds of relation too: where each is read, by whoever holds it or towards a place (`hex.relations.home`).
- Hexmapper, Travel, Campaign: **a trip's highlights in the timeline**: arrivals (_The party reaches 0707_), places found, checks that stopped the trip (an encounter) and characters who left the party (said in the journal too) reach the campaign's timeline too, a short line each, so the campaign keeps a story of its trips; the journal keeps the full detail.
- Systems: **cards in order where order decides something**: checks, ways of travelling, factions and actions show their place (_1._, _2._…) and move with a handle (⠿, dragged onto another card) or ↑ ↓, as steps do; each list's help says what its order decides.
- Systems: **an action's reading, shorter**: an unfolded action starts with a line of who takes it and how (_With its button · once a day · choosing How far_), then its **Only when** and **Not when** each on a line (a condition with groups said short), leaving the steps to their cards; folded, its line says who and its first steps (_…and 3 more_); steps say changes by name (_Change: Fatigue −1_, _Everyone: Health +1_) instead of paths.
- Systems: **lists as pills**: a check's **When**, an action's **By itself at** and every list of the forms (what a value of the day or a condition **Blocks**, a value's levels, a faction's regions and hexes, a roll mode's cancels, a part of the day's tags) show each item as a pill with its × to take it out; typing adds one (Enter or a comma; a space for a faction's hexes, `15,9`), Backspace in the empty box takes the last one, and the suggestions come grouped by what they start with (`time`, `trip`, `actions`…).
- Oracle: **Rolled by** under each definition: the actions, checks, clocks, tables and generators that roll it, in every system that brings its pack, each a link to where it's edited.
- Systems: **Used by** for ways of travelling, terrains, roads and rivers, kinds of weather, actions, factions, roll modes, months and parts of the day: what reads them, and what **names** them (another action's step, a value that blocks a way, a table another rolls).
- Hexmapper, Campaign: the **Timeline** says what it keeps: the world's story (events come due wherever the party is), while the trip's doings go to its journal.
- Characters, Travel, Hexmapper: **tags as pills** everywhere: a character's tags, a way's hexes in Travel and a hex's tags in the Hexmapper use the same pills as Systems (Enter or a comma adds one, × takes it out, suggestions grouped).
- Oracle: **conditions and values as rows**: a deck's cards get **⋯** too (what they set, change and whether they pause); a table entry's **Only if** / **Unless**, a roll mode's **by itself when** / **unless** and a generator field's conditions are built as rows (what it reads · comparison · value), like Systems'; an entry's **Sets** and **Changes** and a field's **Context** are rows of a name and a value. **YAML** is one click away for what rows can't say. The help texts use the full names (`hex.danger`, `time.part`).
- Systems: **steps dragged into place**: each step's card has a handle (⠿); drag it onto another step to move it there (↑ and ↓ still move it one place).
- Systems: **an action read as a whole**: an unfolded action's card starts with the whole action in words, who takes it, when it can be taken and each step with its condition (_With its button, only when time.tags is not dark, once a day: pass 3 h; then speed ×0.5 the rest of the day._).
- Systems: **fields that go together share a line** in the folded cards: a terrain's **Open when** and **Closed when** side by side with **Passable** after them; a way of travelling's **Only when** and **Not when**; a sheet value's and a kind of relation's **Min** and **Max**; a clock's segments and filled first; a faction's **Map** and **Hexes**.

### Packs

- The Grey Marches: _A stormy dawn_ is an action right after the weather's check, and _Out of the Greywood_ an action entering a hex; getting lost isn't rolled on a stormy dawn; foraging is rolled once its three hours are done, and fishing by a step after its two hours, which says so when nothing bit.
- The Grey Marches: **an omen at each dawn on the road**: a new check, _Omens_, draws a card of _Omens of the road_ every morning until the party reaches its destination; drawn cards stay out until the deck runs out, kept in the campaign's Oracle with the draws made by hand.
- Core: **weather for the Generic rules**: _The plain sky_, a weather model for any setting (clear, cloudy, rain, storm, and snow in winter, today's following yesterday's), rolled by a **Weather** check each morning; rain slows the march to ×0.75, a storm or snow to ×0.5. Campaigns with the Generic rules roll it day by day on their world clock, and a new system in Systems starts with the check bound to it.

### Fixes

- Spanish texts: a map's tokens are called **token** everywhere (the Hexmapper's sheet help, the manual), no longer _ficha_, which is a card; the Systems app keeps its name (**Editar en Systems ↗**).
- Travel, Hexmapper: a check of an action's own moment that pauses (a night encounter as the camp begins) now **holds the rest of the action**: the encounter is played at nightfall and the night passes after **Continue**, instead of the camp going on to dawn first.
- Travel, Hexmapper: a check waiting for you that came up on an earlier day (a night encounter as the camp began, the camp gone on till dawn) didn't say so, and its line wasn't in the day the trip was on; the box now says the day and time it came up.
- The Grey Marches: discovering the land ahead from hills or mountains could make a **canyon**, a terrain their rules don't know; it's heath now.

## [0.11.0] - 2026-10-22

### Apps

- Hexmapper, Campaign: **Stop the world clock** is now **Remove the world clock**: it never paused the clock, it forgets it (its date, events, clocks and timeline).
- Systems: **every long list as folded cards**: ways of travelling, terrains, a sheet's values and relations, factions, clocks and weather kinds come as cards like actions and checks (name, id and what they say in one line; fields in two columns when unfolded; a search when there are many). Their conditions (**Only through**, **Only when**, **Open when**, **Closed when**) are built as rows, and their maps (a clock's **Changes**, a faction's starting values, what a weather sets, a value's tones) are rows of a name and a value. Short lists (roads and rivers, supplies, values of the day, a sheet's conditions) stay a table.
- Systems: **actions and checks as folded cards, with a search**: Rules → Actions and Checks list their cards folded, each with its name, id and what it does in one line; a click unfolds one, **Unfold all** / **Fold all** do every card, and a search box finds the cards holding every word typed (in names, ids, moments, steps, tables, conditions). Both cards now lay their fields out in the same two columns.
- Systems: **Checks built as rows**: a check's **Only if** / **Skip if** are conditions as rows (what it reads · comparison · value), like actions'; its **Changes** and **Extra context** are rows of a name and a value, suggested from the system, with **YAML** one click away for what rows can't say. A step's changes and values of the day use the same rows. Each check's fields line up in two columns.
- Manual: **Systems → Clocks explained from nothing**: how progress clocks work (they come with the world clock; anything with effects fills them, and a click; what happens when one fills, in a chain; the trip hears it; conditions read it) with a picture of a clock filling, a spreading fever built step by step (a swamp check fills it, it rolls a twist and fills the roads' clock, word of it reaches the trip, a barrier when the roads close) with what you'll see, the YAML and the usual mistakes. And Hexmapper → World: **Without the world clock**, what a trip keeps without it and what only the world clock brings (removing it forgets it).

### Fixes

- Hexmapper: **travelling to a hex with a token on it** (the Grey Marches' dragon): in Play, a click anywhere on that hex grabbed the token and never set the destination; now a click on a token (without dragging it) selects it and is a click on its hex too. Dragging still moves it.
- Hexmapper, Campaign: the World panel's **Events** form read _actions.at_ (_actions.a las_ in Spanish) instead of _at_, and its rows didn't wrap, so a narrow side panel scrolled sideways.

## [0.10.0] - 2026-10-22

### Packs

- The Grey Marches: **a die that steps**: each companion's **Nerve** is a die from d4 to d12 (`display: levels`); the rite at a shrine steps it up, the Wyrm waking down.

### Fixes

- Systems: **opening Rules (or any tab with many texts) took seconds** with the UI in another language than the pack's (Spanish on the Grey Marches: over 2 s): each text box read the whole translation file again; now it's read once (about 0.1 s now: the pack's language was also read again for each box).
- Sheets: **a number typed past its max stayed in its box** (Rations `9 / 6` though the value was 6): the box now shows the value as it is; and number boxes' arrows stop at its bounds.
- Sheets: **tones as a share of the max**: `tones: { 0: danger, 50%: warning, 75%: good }` follows a max that changes, and an empty bar keeps its tone on its frame; the Grey Marches' health uses it (it only turned red at 0, when the bar was empty).

## [0.9.0] - 2026-10-22

### Apps

- Systems, Characters, Hexmapper, Travel, Campaign: **nicer sheets: each value says how it's shown**: a sheet's value (and a kind of relation's number) is drawn as its sheet says, `display:` `number`, `of` (**2 / 6**), `bar`, `boxes`, `pips` (round dots), `dial` (a round clock) or `levels` (a name from a list: _Unhurt … Dying_, `d4 … d12`), with `tones` that colour it from a value up (`{ 0: danger, 2: warning, 4: good }`); each group of a sheet is a card of its own. Systems' **Sheet** tab chooses them (**Shown as**, **Levels**, **Tones**) with a **Preview** to try. The Grey Marches show every one (skills as dots, health as a bar, a faction's strength as a dial and its reputation from _Hostile_ to _Sworn friends_); Core's health is a bar. `track: true` still reads, as `display: boxes`.

- Hexmapper, Travel, Campaign: **Play, redesigned**: **New trip** is one line (System · season · New trip) instead of a framed box; the trip's tabs have plain headings inside, no folds; **Rolls with** moved into the Party tab, under **Acting**; **Export** at the top of the Journal tab; tabs never wrap onto a second row: when they don't fit (the World panel in the Hexmapper's side panel), they become a choice of the same tabs.

- Hexmapper, Travel, Systems' Try it: **a journal that keeps everything, with a filter**: the journal now also keeps what happens behind (each roll's dice and the row or card it chose, the weather's roll, every check that didn't come up and why, the moments of the day some check or action names, each value before and after, the routes planned). The Journal tab's **Show** chooses **The story**, **And the rules** (as before) or **Everything**; it can leave out kinds of lines (trip, Oracle, world, characters, notes) and search them, remembered per browser; **Export** writes what the filter shows. **What just happened** never shows the detail.

- Hexmapper, Travel, Campaign: **campaigns easier to tell apart**: opening an example map whose campaign this browser doesn't have, while it has campaigns of the same name or system, asks whether to join one of them or start its own; a new campaign never takes a name another has (it gets a number, _The Grey Marches (2)_); opening a map says which campaign it's in and which maps and trips are in it too. The Campaign app's manual explains how campaigns come to be and how to merge two.

- Campaign: **factions striped on the minimap too**: Factions' small map draws each faction's land as the Hexmapper does, diagonal stripes of its colour and a dashed frontier over the terrain's colour, instead of painting the hexes in the faction's colour (which mixed with the terrain's); the legend's swatches are striped to match.

- Systems: **actions edited visually**: in **Rules → Actions** each step is a card, folded to what it does in words (_Pass 3 h_, _Take March (until: hex)_) with its condition beside it; open, a choice of what it does and that kind's own fields (a time, a way of travelling, an action and its parameters, a check, rows of changes…). **Only when** / **Not when** (the action's and each step's) and a step's wait are built as rows of _what it reads · comparison · value_, joined by **All of these** or **Any of these**, with facts suggested by full name and values from the system; **YAML** on each card and each condition shows the text as before, and conditions rows can't show stay YAML, unchanged.

- Packs, Systems, Hexmapper, Travel: **a step rolls a table, and trips hear the world's clocks**: an action's step can roll something of the Oracle directly (`roll: table.ruins`, a generator, an oracle or a deck), with no check or binding around it: its result goes to the journal by its name, its values and changes reach the trip, and a pause in its entry stops it. A system's progress clock filling is a moment its trips hear (`world.clocks.<id>.full`), for an action's **By itself at** or a check's **When**: when what the trip did fills it, those actions and checks happen. Systems suggests both. The Grey Marches: **Delve the ruin** (rolls _Delving a ruin_) and **The Wyrm wakes** (when the haunted lights fill its clock); Core's Generic rules: **Explore** (rolls the Prompt).

- Hexmapper, Travel, Campaign, Systems: **trips hear every clock that fills, by hand too**: a progress clock filling by any means (a click on the World panel, a table rolled by hand, a world turn, the Campaign app) is heard by the trip going on in the campaign: at once in the same app, or on its next step in another, its journal saying **In the world: … filled** before what the system does then. Clocks made by hand can be named too, by their name in lowercase with dashes (`world.clocks.the-wyrm-wakes.full`); the Systems app warns, instead of refusing, that the system declares no such clock. Campaigns keep the moments waiting for their trip (format v4).

- Packs, Hexmapper, Travel, Systems: **the checks of one moment come one by one (pack format 6)**: in the order the rules list them, each one's **Only if** / **Skip if** is read just before it's rolled, so it sees what the checks before it set (the weather just rolled, a value of the day, their changes): at dawn, a check after the weather's that reads `trip.weather` sees today's weather, not yesterday's. A check that pauses holds the rest of its moment until **Continue**. Packs of format 5 aren't read; Core, the Grey Marches and Kal-Arath are moved. The Grey Marches: **A stormy dawn** (fatigue +1 when the dawn's weather is a storm).

- Manual: **Systems → Rules explained from nothing**: how a trip moves (its moments, the march, how long a hex takes) with a picture of a day of the Generic rules, a desert caravan built step by step (camels, water with a Max, a value of the day that leaves the camels behind, a salt flat closed in spring, an oasis) with what you'll see in the trip, and the usual mistakes.

- Hexmapper, Travel, Systems' Try it: **a new trip's supplies respect their bounds**: a trip used to start with 6 of each supply even past its **Max** (water with Max 3 started at 6); now 6, or as many as its **Min** and **Max** allow.

- Hexmapper, Travel, Systems' Try it: **clearer stops**: a value of the day that leaves the way of travelling behind (deep snow and the horses) says so and to choose another way, instead of _no more travel today_; a march with nowhere it can go says there's no route, instead of _No destination set_.

- Manual: **Systems → Checks explained from nothing**: how a check works (its moment, its conditions read just before it, its changes, its table and context, what stops the trip) with a picture of one moment's checks, a stretch of wolf country built step by step (hunger at the day's end, wolves by day and at night on one table with a different context, old stones that pause) with what you'll see in the trip, and the usual mistakes.

- Manual: **Systems → Sheet explained from nothing**: how sheets work (a character is the sheet filled in; the party made of its members: stats from their values, supplies they carry, conditions that block everyone; bounds, also another value; the party's own sheet; whom an effect reaches) with a picture of a sheet, its characters and the party, a company of three built step by step (Survival from the best not wounded, rations shared out, scree that lames whoever leads, hunger that hurts everyone and wears morale down) with what you'll see in the trip, the YAML and the usual mistakes. Kinds no longer shows an old way of writing a bound (`'{{name}}'`; it is `'{{self.values.<id>}}'`).

- Manual: **Systems → Factions explained from nothing**: how factions work (a sheet and land; the system says how they start, the campaign and its maps keep them; a world turn, faction by faction in order, each rolling its turn table and changing itself, the others, land and clocks; turns by hand or every so many days; land grown and lost hex by hex, nobody's first; what the rest of the world reads and changes) with a picture of one world turn, a border feud built step by step (the Wardens on Core's table, the Reavers on their own rolled with their Strength, robbers on their land who grow bolder with every traveller robbed) with what you'll see on the map and in the trip, the YAML and the usual mistakes.

- Systems: **the factions' sheet is edited in the Sheet tab**, in a tab of its own beside the party's and the characters' (before, only in the YAML).

- Hexmapper, Travel, Campaign: **a trip or a full clock can set a faction's condition** (`factions.the-crown.conditions.at-war: true`); before, only their values changed.

- Hexmapper, Travel, Systems' Try it: **an action's journal line says what it did**: an action no check is rolled at now tells its changes (_Eat (Food −1)_, before only _Eat_); an action whose checks all stayed away says the system's **When nothing applies** again (the Grey Marches' _nothing to forage on Hills_), which never showed; and **Everything** rounds the hours it reads (_8.01_, not _8.01111111111095_).

## [0.8.0] - 2026-10-20

### Apps

- Manual: **Systems → Weather explained from nothing**: how weather with memory works, chance tables and hex flowers read in plain words, a valley's weather built step by step with what you'll see in the trip, the usual mistakes, and a picture of a hex flower and how the day walks on it. The manual can show pictures now.

## [0.7.0] - 2026-10-20

### Apps

- All apps: **links in the theme's colour**, visited or not, with hover and focus (no more browser blue and purple).

- Hexmapper, Travel: **the Party tab, polished**: **Acting** folds with the characters; **Roles**, **Stats** and a sheet's groups are headings of their own; the Grey Marches' Company (morale, fatigue, hirelings, endurance) and companions, and the Generic rules' sheets, say what each value means in their system.

- Travel, Hexmapper: **why a march stopped, in the journal**: when a march (or any action, the halt, a way of travelling) stops or can't be taken because its rule doesn't hold, the journal line and the button's tooltip say which part failed and what it read (_“March” stops here: the day’s march (hours) is 8: it needs under 8; By torchlight doesn’t hold_).

- Packs: **the Grey Marches' encounters stop the trip, and come less often**: every encounter with someone to deal with (a patrol, wolves, bandits, a traveller, the Ember Hunt) pauses the trip; _Who goes there?_ first rolls whether anybody is about (a d6 over the hex's danger), so nobody comes two times in three in the Hollow Hills and the Greywood's edge.

- Hexmapper, Travel: **a check that waits says where**: its journal line and the waiting box name the hex it came up in (_Landmark at The Grey Stones: waiting for you_).

- Hexmapper, Travel: **What just happened, newest first**, as the Journal: what stopped the trip is right under the buttons.

- Campaign, Hexmapper: **notes on each faction**: its page in your notes app (↗ opens it) and a short note of yours, kept by the campaign, edited in the Campaign app's **Factions** and the Hexmapper's World → **Factions**, and carried by a map's file.

- Hexmapper: **regions and factions told apart on the map**: factions are drawn as a political map does, diagonal stripes of their colour and a dashed frontier, over the regions' flat tint and solid border; the layer being worked on comes forward (with the Regions tool, factions fade; with the World panel open, regions fade); the region the Regions tool paints, or the faction whose brush is on, is outlined (light, with a dark halo) and the rest of the map dimmed; hovering a hex says under the map what holds it (_Region: … · Faction: …_).

- Packs, Systems: **pack format 5: every reference names what it is** (`subsystem.id`): moments (`at: trip.hex-enter`, `on: time.day-end`, a part of the day `time.part.morning`, an action `actions.camp`), what values and conditions block (`blocks: [travel.move, actions.forage, modes.horse]`), the actions taken (`do: actions.march`, the halt and the way on too), checks rolled (`roll: checks.ENCOUNTER`), parameters asked (`ask: params.how`), ways of travelling changed to (`travel.mode: modes.boat`), and `time:` / `limit:` / `travel.start` up to a part (`time.part.morning`); conditions see `moment` by the full name too. A sheet's bound that is another of its values is `{{self.values.<id>}}` (`max: '{{self.values.maxHealth}}'`). The bundled packs, the manual and the apps' help now write every fact by its full name (`hex.terrain`, `trip.weather`, `time.season`, `party.stats.survival`); short names are still read. Values compared in conditions stay short (`trip.edges: road`). **References to a pack's definitions say their kind**, the pack first when it's another's: `table: table.ruins`, `table: generator.npc`, `resolve: oracle.ford`, `modes: [roll-modes.advantage]`, a system's `travel: travel-rules.default`, `sheet: sheet.companion`, `weather: [weather.sky]`, a faction's `turn: core/table.faction-turn`, `aliases: { table.twist: core/table.twists }`; the Oracle's and Systems' editors, pickers and YAML suggestions write them so. A short name in a format-5 pack says which one it meant (`write table.ruins`), or what the definition is when the kind is wrong. Packs of format 4 aren't read (File formats says what changed); Core, the Grey Marches and Kal-Arath are moved, and saved trips waiting on a check keep their moment.

- Packs, Hexmapper, Travel, Systems: **more steps for actions**: `say` (a line of the system's own in the journal, its `{{…}}` read then), `pause` (the trip waits, saying why, until **Continue**; then the rest of the action, and a march it stopped, go on), `ask` (the trip asks the player to choose one of the action's parameters, a button per answer; later steps branch on it, and its button no longer offers it), `travel.mode` (travel another way, if it can be chosen; the route is planned again) and `wait` (time passes until a condition holds, at most until its `limit`). Steps can have an `id`, so what they say is translated. The Grey Marches' **Take the ferry** at Brenna's ferry uses them all (and **Go ashore**); Core's Eat says when the food ran out. A new manual page, **Actions and steps**, gathers every step with examples and a whole system that plays.

- Systems: **where a name is used**: the rows of what a system declares (party stats and journey roles, supplies, values of the day, each sheet's values and conditions, clocks) have a **Used by** column: how many places in the system's packs read, change, set or are made of it, and, pressed, which, each linking to its tab or to the Oracle for tables, oracles, generators and decks. **Find a name**, on the Overview, finds any name as written or by its full name, and says when nothing declares it, with the names it looks like (a typo). The guide's Pathfinding, read by _Do we get lost?_, now shows up under the Sheet's Pathfinding. In Travel and the Hexmapper's Play, the help of a party stat, a supply or a journey role says what reads and what changes it (_Read by: Do we get lost?_).

- Hexmapper, Travel: **the party in one place**: Play's **Party** tab shows **The party** first, its sheet with the party stats under it, each saying where it comes from (_Kael’s Pathfinding, the highest_; _Brenna’s Charisma (Rolls with)_; _how many: Kael, Brenna_), then its characters, then its supplies; the loose **Stats** section is gone. Every sheet (the party's, the characters', a token's) says which it is and whose system, with **Edit in Systems ↗**. The party token keeps no fields of its own (nothing read them; maps saved with some lose them): its panel in Tokens opens Play → Party.

- Campaign: **a campaign that can't be deleted says why**: the maps and trips still in it, by name.

- Packs: **the Grey Marches' second example map, the Hollow Hills**: the hills around Hollow Gate up close (3 km a hex), in the same campaign as the Marches' map: one world clock, the factions shared, the Iron Clans holding land on both maps (the Hills by region, their watch-cairn by `map:`); a trail past a landmark, a ford and a shrine to the Barrow-halls. Core's page says what a campaign gets with the Generic rules.

- Hexmapper: **example maps of one campaign open in it**: an example whose file names a campaign this browser keeps (another example map of it) joins it without asking, its world kept; **Start fresh** restarts the campaign's world only when nothing else is in it.

- Hexmapper: **the World panel in tabs**, as Play's: **Now** (the date, moving time on), **Events**, **Clocks**, **Timeline** and **Factions**, the one chosen remembered in this browser; each faction is a line with its colour, its land and its brush (**✎**), its sheet folded under it. **Open in Campaign ↗** above the tabs, and in Travel's trip room, the Oracle's **Campaign** and a roster character's **Where it plays** in Characters (which now names the campaign of that map or trip).

- **Campaign**, a new app: the campaigns this browser keeps, the worlds your maps and trips share. Make one (a name and a system), rename it and link its page in your notes app; its **World** tab plays its world clock without a map (the date, moving time on, events, progress clocks, the world's weather: the same clock as the Hexmapper's World panel, and every map and trip of the campaign sees it move at once); **Timeline** shows what happened, newest first; **Maps and trips** lists the Hexmapper maps and Travel trips in it, with links to open them and the trip going on. A campaign is deleted only when nothing is in it. Links: `#/campaign/<id>`, `#/campaign/<id>/<tab>`.

- Campaign: **Factions**, a tab of their own: each faction's card and sheet, their land as a small map of one of the campaign's maps (chosen when there are several; by default the one a trip plays on), **Paint in the Hexmapper ↗**, **World turn** and **Turns by themselves**, their land changing on that map (the Hexmapper takes it at once if it's open). **Bring in its factions** works with no map too (only their sheets), and **Give them their starting land here** gives a map that joined the campaign after them the land its system starts them with. Moving time on in **World** plays the turns that come due on that map. `#/campaign/<id>/factions/<faction>` opens one.

- Hexmapper: **maps share campaigns**: **Map settings → Campaign** says which campaign the map is in (**Its own**, or another kept in this browser, a map's or a Travel trip's), names its other maps and trips, and renames it. Moving a map to another campaign asks which world stays when both have one (a world clock, factions, Oracle rolls): the campaign's (the map keeps the land of its factions) or the map's, which takes its place; the campaign it leaves is deleted if nothing else is in it. Travel's trips join campaigns the same way. **The system and packs are the campaign's**, shared by its maps and trips: changing them in Map settings or with a new trip asks first when others are in it; a trip going on keeps its own. Opening a file whose campaign this browser has asks whether to **join it**, **replace it** or **keep it apart**. Maps (v25) hand their system and packs to their campaign (v3) when they open.

- Oracle: **roll in a campaign**: **Campaign**, at the top of the history, chooses where hand rolls keep their decks, once-only results and history: the Oracle's own (**No campaign**, as before) or a campaign's (a Hexmapper map's, a Travel trip's), shared with its maps and trips.

- Travel: **trips play in campaigns**: **Campaign**, above the system, chooses the world a trip happens in: one of its own (as before), or a Hexmapper map's. In a map's campaign the trip's days are its world clock (a new trip starts on its date, events and holidays coming due go to the journal), its tables read the campaign's clocks, events and factions and change them, and its checks roll on the campaign's Oracle. **One trip at a time** in a campaign, in either app: playing one where another played last asks to pause it, and the party waits until the campaign's clock if it went on. Saved trips (v9) each get a campaign of their own; campaigns (v2) remember which trip played last.

- Hexmapper: a progress clock filled by a trip's result (`world.clocks.<id>: 1`) keeps what its table drew: the trip's Oracle state no longer overwrites the full clock's roll (its deck draws and once-only entries were forgotten).

- Packs: **a faction's starting hexes are on one map**: `territory: { map: maps/frontier.otd.json, hexes: ['15,9'] }` gives them only on that example map of the pack (they were given on any map with those coordinates, somewhere else entirely); its regions still start on any map that has them. `hexes` without `map` is refused with a message saying so. Systems' Factions tab has **On the map**; the Grey Marches' Fort Keld names its example map.

- Hexmapper: **every map belongs to a campaign**, the world it's played in: its world clock and weather, the factions' sheets and the Oracle are the campaign's, the land each faction holds stays on the map. For now each map has a campaign of its own (maps sharing one, and the Campaign app, come next); maps saved before (map format v24) make theirs with what they had, and play on as before. A map's file carries its campaign; a campaign changed in another window or app shows up on the open map. Backups (v2) include the campaigns; older backups still restore.

- Hexmapper: **a map open in two windows stays the same in both** (or changed by another app): what was played elsewhere (a trip, the world clock, factions, the Oracle) shows up and Undo keeps working; a map edited elsewhere is shown as it was saved there, with a notice, and Undo starts again. Before, the window that saved last overwrote the other's changes.

- Travel, Hexmapper: **characters from the roster**: a trip's **Characters** take roster characters (**From the roster**) and keep their own (**Keep in the roster**); linked ones are written back to the roster after every step and edit, and catch up with what the Characters app changed (the journal says so). A token's sheet can be a roster character too (a recurring NPC). A character travels in one place at a time; taking it elsewhere asks first. Travel opens a trip from a link (`#/trip/<id>`).

- **Characters**, a new app: your roster, the characters this browser keeps, of any system. Make one with a system's characters' sheet, edit its values, conditions, tags and relations, link its page in your notes app, duplicate, delete, and export or import characters as `.otd.json` (a map's party too). Backups include the roster, and **Add to mine** joins it, keeping the newer copy of each character.

- **Marching is an action like the rest (pack format 4)**: nothing about moving is built in any more. An action moves the party with a `travel.move` step, along the route while time passes and its conditions hold (`march: { do: [{ travel.move: destination }] }`); actions take **parameters** (`params: { until: { choices: [destination, hex, 3] } }`, read as `{{params.until}}`), chosen beside their button in the trip panel and given by a `do:` step's `with:`; the trip goes on by itself (the World clock, a travel order) with the action `travel.onward` names (`onward: { do: march, with: { until: destination } }`). The steps `speed` and `advance` are `travel.speed` and `travel.advance`. The trip panel's **Travel** and **1 hex** buttons are gone: its buttons are the system's actions, the moving ones first, each with its choices (**March** · to the destination / one hex / three hexes); a check that stops a march on the way leaves it under way, and **Go on** finishes it (and the rest of what the action does). **Wait for the next march** is **Wait to go on**. Packs of format 3 aren't read: our packs (Core, the Grey Marches) are at format 4, and the Grey Marches' forced march and night march now march too. Systems' **Rules** tab has **Goes on by itself with**, and its actions **Parameters**.

- **The Generic rules are Core's system**, data instead of code: Core has a `kind: system` (`core`: its travel rules, a plain calendar whose day has parts, the night tagged `dark`, and its characters' and party's sheets, translated in its overlays). A map that chooses no system plays it, as before; maps and Travel's trips that played the built-in rules play Core's (map format v22, trips v7). Its rules name parts of the day instead of hours (march while it isn't `dark`, camp from the night until the morning). **A system without travel rules doesn't travel**: the Hexmapper's Play says so and starts no trip (its world, oracle and factions still play), and Travel doesn't list it; a system whose pack isn't loaded is no longer played with the Generic rules in its place. Systems shows Core's system read-only like any bundled one (its **YAML** is its files); **New system** starts from a copy of its rules and names Core's calendar (the pack depends on Core); **New sheet**, **New party sheet** and **New calendar** start with made-up rows (`value-1`) and the calendar with parts of the day. Health, Wounded and Morale are no longer named by the apps: packs name their own. Kal-Arath names Core's calendar and its parts of the day.

- Hexmapper: the World view's **Factions** say what a faction is and where its land comes from (**Their land**: where the system says it starts, painted by hand, won and lost on world turns); a button's help sits beside it (**What it does**), so reading about **World turn** no longer runs one. Systems' **Factions** tab says the land it gives is where they start, the map's from then on.

- Travel, Hexmapper: **what just happened, beside the buttons**: under the trip's buttons, a box shows the journal lines of the last step (a march's hexes and checks, what an action changed), replaced at each step; the rest of the panel is a tab at a time, **Party** (supplies, stats, the party's sheet, characters), **Journal** and **So far**, the one chosen remembered by this browser. Maps (v23) and Travel's saved trips (v8) keep where the last step starts.

- Travel, Hexmapper: **the trip panel's sections fold** by their heading (**Supplies**, **Stats**, **The party**, **Characters**, **So far**, **Journal**), remembered by this browser; the status, a check waiting for **Continue** and the buttons never do.

- Systems: **a description for every part**, shown as its help where players meet it: the Sheet tab's values, groups, conditions and kinds of relation (and the sheet itself), ways of travelling, supplies, factions and clocks have a **Description (its help)** column, translatable like names. Characters' cards show their groups' and relations' descriptions, the World view a faction's, and the trip panel the chosen way of travelling's.

- Systems: **the divisions of the day as a strip** of the day in the Calendar tab, each part a stretch in its colour; **Every N hours** is gone from the form: **Split into equal parts…** writes the numbered rows to rename or adjust (a division written with `every` shows its parts and can be written as rows). Parts all named 1, 2, 3… read as numbers, like `every`'s.

- Systems: **a weather hex flower is drawn as hexes**, coloured by kind of weather: pick one under **Paint with** and click cells to give them it; a compass shows where each 2d6 total moves the day, and the help explains the walk with an example.

- Travel, Hexmapper: the apps no longer name ways of travelling, supplies, actions or values a system leaves unnamed (`foot`, `food`, `camp`, `lost`…): the system's own names are shown, or the id made readable.

### Fixes

- Systems: a system's **YAML** tab no longer edits the files of another pack it brings (Core's roll modes…): they show read-only, saying whose they are. The notice of packs not read shows **Delete** in red.

## [0.6.1] - 2026-10-18

### Fixes

- A pack of yours in an older pack format can be **deleted** from the notice that lists it (**Delete**, after **Download .zip** to keep it), and an older copy of a bundled pack no longer marks the bundled one as having an **update**.

## [0.6.0] - 2026-10-18

### Apps

- **Packs of an older format don't just vanish**: the Oracle, Travel and Systems lists say which of yours aren't read (**Not read: written for an older pack format**), with **Download .zip** to keep each one; a copy of yours of a bundled pack in an older format no longer hides the bundled one (Core, the Grey Marches), which is used meanwhile.
- A definition writes its texts in its pack's language only: a text in several languages in the file itself (`name: { en: …, es: … }`) is a problem of the pack (translations go in `locales/`; the pack's own name in `pack.yaml` still may).
- **No built-in day, camp or rest (pack format 3)**: travel rules no longer have dawn and nightfall (`day:`), a `day-start` moment, `daylight`, or a camp, rest, march and `lost` nobody declares. A system says when trips start (`travel.start`), when the party can march (`actions.march`; without it, whenever nothing else stops it), and what it does when it can't (**the halt**, `travel.halt: { at: '20:00', do: camp }`: from then on, a party that isn't marching while the time moves on by itself takes it, or the journal says why not); checks and actions may come at a clock (`at: '06:00'`) as at a part of the day. **Packs of an older format aren't read** for now (the apps say so): bring them to format 3. The Systems app's **Update** (format 1) and **Convert** (supplies used per day) are gone, and with them the older forms they converted: `perDay`, `consumes`, `eat: day`, an action's `minutes` / `speed` / `fatigue` / `effects` columns, `allowedTerrains`, a calendar's `watchHours` (Calendar's **Hours per watch**: write `divisions: { watch: { every: 4 } }`), and a table result's `set: { resources, stats, fatigue }` (write `effects`). Our packs (Core, the Grey Marches) are at format 3: the Grey Marches name their day by parts (`travel.start: part.morning`, the halt at `part.night`, `time.tags: dark`). Systems' **Rules** tab has **Trips start** and **Halt** (the older day only for older packs); the Calendar tab loses Dawn and Nightfall, and the Hexmapper's World panel **Until dawn** / **Until dusk** (use **Until…** a part of the day).
- Travel, Hexmapper: **Wait for the next march** replaces **Wait until dawn**: today's march goes by, then the time passes until the system lets the party march again, its halt taken on the way.
- Travel, Hexmapper: a march that goes on past midnight no longer sees the day before's values the trip was given (a night march by torchlight ends with the day).
- **Progress clocks, declared by systems**: a system can name the clocks its world starts with (`kind: clocks`: segments, where each starts, and what happens when it fills: words for the timeline, a table rolled, effects on the factions and other clocks, then it stays full, starts over or goes away). The Hexmapper's world clock starts with them (**Add the system's clocks** brings back missing ones); rules read a declared clock by its id whatever it's renamed; one full clock can fill another. The Systems app has a **Clocks** tab. Map format v19.
- Hexmapper: **progress clocks look like clocks**: a round dial, one wedge per segment, click to fill; **any number of segments**, set when adding one and changed later. An effect can set a clock (`world.clocks.the-siege: '=0'`).
- **The party's own sheet**: a system can name a sheet for the party itself (`partySheet:` in `kind: system`) beside its characters': morale, fatigue, hirelings… in every trip, whoever travels, while characters join and leave. Trips show it as **The party**, above the characters; tables read `party.values.<id>`, `party.conditions`, `party.tags`; effects change it (`party.values.morale: -1`, `party.conditions.shaken: true`) and its conditions block for the whole party. A party stat can be one of its values (`from: { party: morale }`): effects on the stat change the sheet, within its bounds. The Systems app's **Sheet** tab edits both sheets (**New party sheet**); the Generic rules have the smallest one (Morale). Map format v20, trips v6.
- **Who rolls**: a party stat can be one character's value (`from: { pick: charisma }`): **Rolls with**, under the trip's buttons, chooses whose (**The best** by default), and **Ask at every roll** makes each check rolled on a table wait for the choice beside **Continue**. The Grey Marches' Charisma is whoever does the talking.
- Systems: another pack's definitions a system brings (Core's roll modes) are shown read-only with whose they are, no longer offering **Edit a copy** of that pack.
- Travel, Hexmapper: **Ask at every roll** on a line of its own, under **Rolls with**.
- The Grey Marches: their day dawns and falls with parts of their calendar's, watches only at night, foraging with advantage in the morning (instead of the dawn watch), **Lights in the middle watch** in camp where danger is 3 or more with nobody on watch, and **Tales of the road** until the middle watch.
- **Trips read the parts of the day**: checks and actions can come as a part of the calendar's day begins (`at: watch.middle`, `on: meal.elevenses`, while marching, waiting or asleep in camp), steps wait until one (`time: meal.luncheon`), the system's day can start and fall at one (`day: { start: meal.breakfast }`), and conditions read `time.<division>`, `time.tags` and `system.<division>.<part>`; the trip panel shows the parts of the day.
- **Divisions of the day**: a calendar can divide the day as many ways as its system wants (`divisions:` meals, watches, bells…: parts with their times, gaps and tags, or numbered parts `every` N hours; `watchHours` still works). The Hexmapper's World panel shows what the moment is in each and moves time on to the next part (**Next: …**) or a part chosen (**Until…**), instead of **+1 watch**; Systems' Calendar tab edits them; the Grey Marches have their parts of the day.
- Hexmapper: the characters' **relations** are a layer of their own (**Layers → Relations**), hidden by default; Play's **Show relations** is gone, and hiding **Trail and route** no longer hides them (map format v21).
- Hexmapper: **a faction's land is painted by hand**: **Paint its land** in the World view, then click or drag on the map (right click takes hexes away).
- Travel, Hexmapper: **the trip's buttons are at the top**, right under where the party is (and a check waiting for **Continue** above them), instead of under the supplies, stats and characters.
- Faction turn tables read the world's clocks by their full names too (`world.clocks.<id>`, not only `clocks.<id>`).

### Packs

- The Grey Marches: **their three threats are the system's clocks** (`clocks.yaml`): the Greywood Wyrm wakes (rolling what it does first), the Iron Clans' march (at war, the garrison weakened and closer to mutiny, starting over) and the garrison's mutiny (the fort lost).
- The Grey Marches: **The Company** is the party's own sheet (its Morale, Fatigue, Hirelings and Endurance), and getting lost in the dark leaves it **Shaken**: no forced march until a rest.
- Core: **A growing threat** (`core/threat`), a progress clock for any game that strikes with a twist when full and starts over.

### Fixes

- Hexmapper: **a new map no longer shows the last map's factions**: their land stayed drawn after **New map** (the map had none: only the drawing was left).

- Hexmapper: **Play broke on a trip with rules** (since 0.5.0): working out which buttons the party could use failed on the app's live state, so the trip's buttons (March, Camp…) never showed and the panels stopped answering (**Play** wouldn't open, **Map settings** wouldn't close) until the page was reloaded.

- Travel, Hexmapper: **the browser could hang on March**. A hex walked all but a sliver of a minute (minutes towards a hex add up with decimals) was marched towards for no time at all: during the day the trip stopped saying the system's rule didn't let it march on, and at dawn it went round for ever. Such a hex is now entered at once, and trips already saved like that go on.
- Travel: saved trips from every release (one paused on a check, one camped, one with the Generic rules) are kept and tested to open and play on in each new version.

## [0.5.0] - 2026-10-09

### Apps

- **Characters**: a system can give its party characters made with a **sheet** of its own (`kind: sheet`: values with bounds, tracks, groups, conditions that block things, kinds of relation). Trips in Travel, the Hexmapper and Systems' **Try it** get a **Characters** section: add them, choose who acts, change their values and conditions. The party's stats can be made of theirs (`from: { max: survival }` in the bindings: the best, the worst, the sum or how many, leaving some out with `when` / `unless`) and its supplies carried by them (`resources: { food: { carried: rations } }`, shared out as the trip spends them); effects reach them (`party.members.…`, `characters.<id>.…`, `acting.…`, `true` / `false` for conditions), conditions read them, and their conditions block what they say, naming who. The same system still plays with no characters. The Systems app has a **Sheet** tab and, in **Checks**, **From the members** and **Supplies the members carry**; the Generic system has the smallest sheet (health and a wound). Maps keep their party's characters (map format v17, as OTD characters of the party) and saved trips too (trips v5).
- Characters' **relations** (a bond, a home…, to another character, a place, a region or a hex) are edited in each character's sheet, read where the party goes (`hex.related`, `hex.relations.home`) and drawn in the Hexmapper as threads from the party (**Play → Show relations** hides them). **Journey roles** a system declares (`roles` in its bindings: a guide, a lookout…) are given to characters in the trip and read as `roles.<id>.…`; the Systems app's **Checks** tab edits them.
- Hexmapper: a PC, NPC or enemy **token can have a sheet** of the map's system (**Give it a sheet** in its panel), like a statblock: hand rolls with it selected read its values and conditions (`token.health`, `token.conditions`), and it's saved in the map file.
- **Factions and world turns**: a system can declare the powers of its world (`kind: factions`: each a character of a sheet, with a colour and starting land by region or hex). The Hexmapper's World view brings them onto a map, draws their land (the **Factions** layer) and plays their **world turns**, by hand or every few days of the world clock: each faction rolls its turn table, whose effects change its values, another faction's, its land hex by hex and the world clock's progress clocks, written to the timeline. Tables read them as `factions.<id>.*` and `hex.faction`, and a trip's results change them and tick the world clock's progress clocks (`factions.<id>.values.…`, `world.clocks.<name>`). The Systems app has a **Factions** tab; Core brings a generic turn table. Map format v18.
- **Hex flowers** for weather: a season of a weather model can be 19 cells the day moves across by 2d6 (`flower:` with `rows`, `moves`, `edge`), edited in the Systems app's **Weather** tab. The Hexmapper's **world clock rolls its own weather** each day while no trip is going on, shown under its date and read by hand rolls as `weather`.
- Manual: **What tables see** is a full reference: every value with its kind, the values it can take, where they come from and where to see them in the apps.
- Manual: the Systems app's pages are split, one per tab (Overview, Rules, Checks, Sheet, Factions, Calendar, Weather, Roll modes, Try it, YAML), with **Making a system** a short summary that links to them and **Your first system** a page of its own.
- Hexmapper: **the ids tables read can be seen**: a hex's id (`4,2`) and its terrain's (`heath`) in its panel, each terrain's in **Edit palette**, and the name each progress clock is read by (`the-wyrm-wakes`) in the World panel. Values of hexes, icons and tokens written `true` or `false` are read as yes/no, as in YAML (they were text, so `when: { open: true }` never held).
- Hexmapper: **icon ids can be seen** (and copied) under the icons, in their tooltips and in a hex's panel: what tables and conditions read as `icon.id`. Values suggested for hexes, icons and tokens are only what the **map's system** reads (a map with the Generic rules no longer suggests another system's `guards` or `fare`).
- Systems: the **Generic** rules have a read-only **YAML** tab: their travel rules and their characters' sheet as a pack would write them.
- Oracle: **Core is duplicated as a new pack**, not copied: a bundled pack other packs depend on offers **Duplicate as a new pack** (all its files, an id of its own), so the packs that need it keep the bundled one and its updates.
- Hexmapper: **a changed example map is said**: when a newer app brings a changed example, **Maps** marks it **new version**, and opening it offers to **open it beside yours** (your map and trip kept) as well as going on with yours or starting fresh.
- Travel, Hexmapper: **a trip paused on a check waits for Continue**: marching, waiting and the actions are greyed out until you press it (their tooltip says why), instead of letting the trip go on past it.
- Systems: a system that uses **your copy of a pack older than the bundled one** (a copy of Core made before it had a table the system names) says so on the system, with the bundled pack's changes to take; the sidebar marks it, and **the problems button opens the file that has them**. A missing table of another pack says the pack may be an older version or your copy.
- Oracle: **New definition → Table** can start **From pasted text**: a numbered list from a PDF, a CSV or a spreadsheet copy, or a plain list, with the dice guessed from the numbers.
- Oracle: **Odds** beside a table's entries shows how likely each one is with the context typed and the roll mode chosen (and, with dice, how likely each total is).
- Hexmapper: **icon names in Spanish** too (and the search finds an icon by its name in either language).
- Hexmapper, Export: **Split into pages** prints a big map on several sheets of a paper you pick (A4, Letter…), at real scale, overlapping 10 mm to glue, each page saying where it goes (B3); **Empty hexes in white** saves ink in the PDF and PNG.
- Hexmapper: the Text tool lists **Texts on the map** (each with its font and size); clicking one selects it and centres the map on it.
- Hexmapper, World: **the world clock starts on a date you choose** (day, month, year and time in the system's calendar), and **Set the date** moves it later (like moving time on) or earlier (asking first, and never during a trip; the timeline says the clock went back). **Events on a date** of the calendar, besides in N days, each with an **id** (`market-day`: what conditions read as `world.events`) and a description. The example map's events have ids (`market-day`, `clan-march`, `spring-floods`), and the Grey Marches' Market day reads `world.events: market-day`.

### Packs

- The Grey Marches: **the Company** (Kael, Mara and Old Tobin) comes with the example map, made with the system's **Companion** sheet: Survival, Charisma, Navigation and Stealth are theirs (the best of those not wounded, the clumsiest one's…), the food is their rations, eaten a ration per mouth; a fed night heals them, the haunted lights fill their **Dread** and the rite empties it, a ford's rocks sprain the ankle of whoever leads the crossing (which stops the party), a long day on horseback leaves them saddle-sore (no riding), and **Tend the wounded** heals everyone when whoever acts knows how. A **Guide** who knows the way rolls getting lost with advantage, a stealthy **Lookout** keeps the camp hidden, and **Home ground** lifts morale coming into a companion's home (Mara's Ashford Vale, Old Tobin's Fort Keld). Brenna the ferrywoman has a sheet of her own. **Factions**: the Iron Clans, the Vale of Ashford and the garrison of Fort Keld hold their land on the example map and take turns every week (the Clans raid the Vale and march on Fort Keld); the Vale's patrol rides wherever the Vale holds the land. Their winter sky is a hex flower.

## [0.4.0] - 2026-10-09

### Packs

- **Progress by moves**: an action's step `advance: 2` (or `'{{party.stats.rank}}'`) moves the party that many hexes along its route at once, no time passing, entering each as by marching (its checks, its visit, the trip's totals): journeys made of moves instead of hours of marching, in the Hexmapper and on the Travel app's ways (see _Journeys by moves_ in Connecting). The Grey Marches get **Ride with a carter**: on a road by day, two hexes in two hours, once a day.
- `trip.edges` outside a moment of its own (an action's conditions, a hand roll) is the stretch ahead on the route; it used to be empty.
- **The Grey Marches use it all**: the party's **Endurance** (camp and rest while fatigue is under it) and **Stealth** (encounters only where danger is over it); hirelings eat a ration each; **Fish** next to water (a d6 under Survival) and **Market day** in Ashford (on Marketday, or the world clock's market day); checks for **A long day** (marching past 8 hours), **Homesick** (the 10th, 20th and 30th day of a trip), **Going in circles** (a hex entered a third time) and **Out of the Greywood**; the shrine only the first time each trip; foraging in the dawn watch (until 8) is rolled with advantage; the gates roll _Talking your way in_ (a roll mode of their own) when Charisma beats the guards; someone on the road wants what fits their role, and a ruin's guardian is as dangerous as the ruin; the Wyrm roams the Greywood once the world clock's _The Greywood Wyrm wakes_ is full. Ashford is tagged `market` on the example map.
- **A table's own roll, as `roll`**: a table with dice gives its entries the total, for their conditions (`party.stats.survival: { gte: '{{roll}}' }`, a roll-under on the table's own die), texts (`'You rolled {{roll}}'`), `set` and effects. The table rolls first, then picks among the entries whose conditions hold, so a table now rolls (and shows the dice) even when no entry applies.
- **What the trip has done so far**, for conditions and tables: `trip.hexes` and `trip.km` (at the map's scale), `trip.hours` marched, `trip.checks`, `trip.taken.<action>` (each action of the system, 0 until it's taken) and `trip.spent.<supply>` / `trip.gained.<supply>` (what actions, checks and tables took or added; hand edits don't count). The Grey Marches get **Tales of the road**: once a trip, after 50 km, from nightfall, morale +1.
- **Marching is an action the system declares** (`actions.march`, the Travel buttons): its `when` / `unless` are checked as the party marches, and it stops as soon as they no longer hold. Without it, or without its `when`, the party marches by day for the day's marching hours, as before; the engine no longer decides it (nor that nobody marches before dawn). The Grey Marches' **Night march** now lights the torches (`torchlit`, a value of the day their march admits) until midnight, from their own nightfall (`hour: { gte: $nightfall }`).
- **The march's name is the Travel button's**: a system that names its march (`actions.march.name`, editable in Systems) sees it on the trip panel's first button (Travel and the Hexmapper), with its description as help. The Grey Marches call it **March** (**Marchar**).
- **The system sets the scale**: `travel.hexKm` in its travel rules, how many km a hex measures. Trips without a map (Travel, Systems' **Try it**) are played at it (Travel's **km per hex** shows it, locked); a map with the system takes it unless the map sets its own (Hexmapper: Map settings → Map, now empty for "the system's"; maps saved with the old default of 10 km follow their system). The Generic rules and the Grey Marches play at 10 km, Kal-Arath at 30 km. Systems' **Rules** has a **km per hex** field.
- **Full names for every fact**, by where it comes from: `hex.*` (`hex.id`, `hex.terrain`, `hex.danger`…), `time.*` (`time.season`, `time.daylight`, `time.moons.pale`…), `system.*` (`system.nightfall`…), `trip.*` (`trip.day`, `trip.mode`, `trip.moment`…), `world.*` (`world.clocks.<name>`, `world.events`) and `today.*`, besides `party.*`, `yesterday.*`, `from.*` and `around.*`. The short names stay as shortcuts and read the same; full names can't be hidden by a stat or a value with the same name. `hex` alone is now the hex's facts (its id is `hex.id`, also in `from.id`). Suggestions offer both; What tables see lists both; the Grey Marches' travel rules use the full names.
- **Variables and rolls in conditions and effects, `{{…}}`**, the syntax texts already used: another value instead of a fixed one in every condition (`danger: { gt: '{{party.stats.stealth}}' }`, `hour: { gte: '{{nightfall}}' }`, `faction: '{{rival}}'`) and as the amount of an effect (`party.resources.food: '-{{party.stats.mouths}}'`, `'={{party.stats.endurance}}'`, `'-{{loss}}'` from the entry's own values); the journal says what such an effect did. Dice too (`party.stats.str: { gte: '{{1d20}}' }`, `'-{{1d3}}'`), rolled **once per moment**: in a trip the same dice give the same roll all through a day, hex and moment or action (so what's available and the route don't change when looked at again, and each trip rolls its own); in a table, all through one roll (a roll-under entry and its `unless` see the same d20). The **Dice, variables and context** page and Syntax call them variables.
- **More for conditions and tables to read**: the hour (`hour: 14.5`), the calendar's `watch` (its help promised it, nobody passed it), the day of the month (`monthDay`), the system's `dawn`, `nightfall` and `hoursPerDay` as numbers, the trip's `tripDay`, hours `marched` today, actions done today (`doneToday`), `routeLeft` and `arrived`, `visits` to the hex, the hex left (`from.terrain`…), the hexes around (`around.terrain: lake`…), and the world clock's progress clocks and today's events (`clocks.the-wyrm-wakes`, `events: market-day`). Rolls by hand during a trip see everything its checks see.
- **Day and night**: conditions and tables read `daylight` (between the system's dawn and nightfall); an action's step `overtime: 240` lets today's march go on past nightfall (never past midnight); `hideWhenUnavailable: true` hides an action's button while it can't be taken. The Grey Marches rest, forage and force the march only by day (resting can no longer skip the night), and get a **Night march**: four more hours in the dark, +1 fatigue, with getting lost and night encounters in each hex off the road; their rite, talking to the hirelings and the night march only show when they can be taken. The Generic rules rest only by day; Kal-Arath forages only by day.
- **Pack format**: `pack.yaml` says which pack format a pack is written for (`format: 2`), so a pack written for an older one keeps its meaning when the syntax changes. Packs without it are format 1, where a check with neither a table nor effects stopped the trip: they still play that way, and the Systems app's **Checks** tab offers **Update** to write it in today's format. A pack of a newer format than the app reads gets a warning.
- **Systems as their own definition**: `kind: system` names what a game system uses (its travel rules, bindings, calendar, weather models) and the packs whose tables it brings; a pack may declare several, and use parts of the packs it depends on. Older packs with travel rules keep working as before. The Grey Marches declare theirs (`system.yaml`), with its name in Spanish.
- **Example maps of a system**: `maps:` in `kind: system` lists map files (`.otd.json`) kept in the system's pack. The Grey Marches' example map now lives in their pack (`maps/grey-marches.otd.json`).

### Apps

- **The last system follows you between apps**: Travel and Systems open on the system last chosen in either of them or in the Oracle (whose pack the Oracle opens on); remembered in this browser and kept in backups. The Hexmapper keeps each map's own system.
- Travel and Hexmapper Play: **So far** above the journal sums up the trip (hexes, km, hours marched), and opens to the checks, the actions taken and the supplies spent and gained. Saved trips and maps move to a new format (trips v4, maps v16): older trips get their hexes and actions from the journal, the rest counts from then on.
- **Only `pause: true` stops a trip**: a check that nothing rolls (no table bound) used to stop the trip and wait for **Continue**; now it's written in the journal (with its effects, if any) and the trip goes on, unless it says **Pause after it** (`pause: true`). The Grey Marches' landmarks say `pause: true`; packs of an older format keep stopping as before (see **Pack format**). In Systems, a check's table choice says **no table** instead of _nothing: wait for me_.
- **A new app, Systems**, where systems are made and edited: the systems list, **New system**, and each system's **Rules**, **Checks** and **YAML** tabs, with **Edit a copy** and the updates of bundled systems, moved from Travel. **Travel now only plays** trips without a map; each system there links to **Edit in Systems**, and each system in Systems to **Play it in Travel**. Its manual pages (Getting started, Making a system) are in the Manual under Systems.
- Systems: each system opens on its **Overview**, a form for its own definition: its name and description (also translated), the travel rules, bindings and calendar it plays with (**Create** makes new travel rules or bindings), its weather models and the packs it brings. A system of an older pack gets **Declare it**. The **YAML** tab shows every file of its parts.
- Systems: a system's **Calendar**, **Weather** and **Roll modes** tabs edit them with forms (they were YAML only): months with their seasons, weekdays, moons and holidays; kinds of weather and, per season, a grid of weights with how often each kind comes up over many days; roll modes with their rolls, the total kept and what they cancel. **New calendar**, **New weather model** and **New roll modes** start from templates and the system names them. The Oracle's New definition template for travel rules now eats with a day-end action instead of the older `perDay`.
- Systems: a system's **Try it** tab plays a trip without a map with it as it is now (the way hex by hex and the trip, as in Travel), so a change in another tab counts from the next step. Its test trips are kept apart from the Travel app's.
- Hexmapper: **Maps → Example maps** lists the maps every loaded system brings (also your own packs'), each with the system it's played with. Systems: a system's **Overview** lists its example maps, opens one in the Hexmapper, and adds (**Add a map file…**) or removes them.
- Oracle, Systems and Travel: a name cut short in the side list shows whole when pointed at.
- Hexmapper: the **tools bar** on the left folds away too, with a tab on the map's left edge (the tools' keys still work).
- Hexmapper: the icon picker of tokens and points of interest has category chips, as in Icons (**Suggested** first: the usual ones for a token or a place). In Icons, the line under the palette says what it means: **Clicking a hex places: …** (it said _New icons: …_).
- Hexmapper: Play is less cluttered: the party's icon, color and halo are only edited in Tokens (the party token stays selected there), and the system is shown, not chosen: it's the map's, chosen in Map settings → Map → System (choosing it in Play changed the map's and started a new trip).
- Hexmapper: less text in the way: the World panel's long note about a trip going on is a short note under the buttons (its explanation is in the help of **Travel on** / **Wait here**); Play's introduction and the modes' tooltips are the help of **Play mode**; Regions' and Tokens' how-to lines go below, as in Icons and Roads. The Oracle's icon in the tools bar is drawn like the other tools (white, gold when open).
- Help column: a field's explanation no longer has its own **✕** (the column's own fold closes it).
- Hexmapper: the help opens in **its own column** at the far right, beside the side panel (it used to replace it), as in the other apps: a field and its explanation are seen together, and its examples can be inserted into it.
- Help column, every app: moving to a field no longer changes what the column shows (only clicking a dotted label, or <kbd>F1</kbd> in a field, does), so an example can be clicked into any field.
- Oracle: the **?** in the header looks like the other apps' (no button frame).
- Systems: **a system goes elsewhere whole**: its **Overview** ends with **Take it elsewhere**, whose **Export as .zip** saves its pack with every pack it needs (the Grey Marches' file holds them and Core); **Import a system (.zip)…** under the systems list reads it back and opens it. The Oracle's **Import .zip** reads these files too, and now leaves packs already here unchanged alone and asks before replacing a different version (one ↶ undoes the import).
- Systems: the **Overview** lists calendars and weather models by their names (with the id beside them), and the Calendar, Weather and Roll modes tabs show the code in their introductions as code; the Systems app's help texts use made-up names in their examples instead of the Grey Marches' (`seedtime`, `moons.silver`, `highland-skies`…).
- Systems: the tabs wrap when the help column leaves little room, instead of pushing the view (and the YAML editor) wider than its column; the YAML tab names a file's pack when two have the same name.
- Help texts no longer state what one system decides as if it were general (a forest at half speed, water impassable on foot, a day's march per hex): worked examples are hypotheses, and example names are made up rather than the Grey Marches'.
- Travel: a new system also writes its `system.yaml`; a pack's file may hold several travel rules, and the forms and the problems list point at the right one.
- Hexmapper: **a map chooses its system** in **Map settings → Map → System** (the same choice as in Play): its new trips, the World panel's calendar and the Oracle panel use what the system brings. **Packs** are now the ones a map adds to its system's (shown ticked). A trip going on keeps the system it started with, and Play says so when the map's has changed. Maps are migrated (format v14): the system their trip played becomes the map's. In Play and Travel the choice is called **System** (it was **Rules**).

### Fixes

- Conditions: `all`, `any` or `not` beside other pairs (`{ tags: market, any: [ … ] }`) left the other pairs unchecked; now every pair counts.
- Trips: a hex half-walked on a slow day (snow, rain) and faster to walk the next is entered at once; the trip's clock used to go back in time and enter it before dawn.

## [0.3.0] - 2026-10-08

### Apps

- The Hexmapper's top bar looks like the other apps': its icons in the same muted tone, and Preferences (the gear) next to Help.
- The site's front page no longer lists the bundled packs: the apps show them.

## [0.2.0] - 2026-10-08

### Apps

- **Preferences** in every app, under a gear in the header: the language and your notes app (until now only in the Hexmapper's settings), shared by every app; in the Oracle, a **seed** for repeatable rolls (the same seed, the same results; **New session** starts it over) and **which packs the list shows**. The Hexmapper's **Settings** are now **Map settings**, with a map icon.
- The **help column**: a field's help is part of the column (its **✕** closes the column) and lists the manual's sections about it under **In the manual**; **Syntax** opens the page with everything a pack can write; a click on an example in code puts it into the last text box or YAML editor used, at the cursor; the search looks in the technical and packs pages too and shows the words found in bold (also in the Manual app).
- The site's **front page**: an OpenTabletop logo (also the site's icon and in the app list), the packs it comes with, and a footer with the source code on GitHub, where to report a problem, the licence and the version with what's new.

### Fixes

- The manual's links to a section of the same page (like _templates_ in **Syntax**) went to the first page instead.

## [0.1.1] - 2026-10-08

### Apps

- The apps open in your browser's language when we have it (Spanish for `es-*`), until you choose one; the site's front page has flags to choose it, shared with every app.

### Fixes

- The "new version" question comes back after a reload: closing it without answering no longer counts as **Later**, and **Later** only silences that version, so a newer build asks again.

## [0.1.0] - 2026-10-08

The first alpha: the four apps, the open packs and the manual, published as a static site.

### Apps

- **Hexmapper**: hex maps (terrain, roads, rivers, walls and borders, regions, icons, texts, tokens, notes), printing and PNG / real-scale PDF export, a map library in the browser; **Play** on the map with any travel system (routes, checks resolved by the Oracle, discovery of blank hexes, a journal); the **Oracle** panel and the **World clock** (calendars, events, holidays and moons, progress clocks).
- **Oracle**: browse, roll and edit tables, oracles, generators and decks with forms or a YAML editor with live problems; packs (new, import and export, translations, updates of bundled packs).
- **Travel**: trips without a map; travel systems edited with forms (the day, ways of travelling, terrains, supplies, values of the day, actions as steps, checks and their tables) or YAML.
- **Manual**: the user manual of every app, English and Spanish, with search; each app opens it in its help column, which shows the explanation of the field you're on instead, formatted, with working examples.
- **Command line**: `opentabletop validate`, `list` and `roll`.
- Side columns fold away with a tab on their edge in every app, as in the Hexmapper.
- The manual's technical section has a **Syntax** page: every piece of syntax a pack can write (values, ids, dice, ranges, templates, conditions, `set`, `effects`, moments, steps, `blocks`, limits), with examples and links.

### Packs

- **Core**: generic oracles and inspiration for any game, and the Generic travel rules.
- **The Grey Marches**: a frontier setting with an example map that uses every feature. Camp and rest only with food left and fatigue under 10; hunger is rolled when a day ends without food.

### Fixes

- Moving the world clock on with a trip and a route planned travels along the route (marching by day, nights, waiting on arrival) instead of waiting in place; a day passing asks first, and a message at the bottom says why the trip stopped early, or that it arrived.
- A night when the party can't take its night action (camp) passes without it, said in the journal, instead of leaving the trip stuck at nightfall.
- The trip panel has **Wait until dawn**, and travelling in a storm that can't be camped out passes to the next day: a party lost or stormbound with no food is never stuck.
- The trail and planned route follow the drawn shape of the roads, trails and rivers they walk.
- The party's trail and planned route are drawn beside the roads and rivers they follow, not on top of them.
- Waiting with the world clock never moves the party, even with a route planned and discovery on.

### Formats

- Maps as OTD bundles (`.otd.json`, format v13), Travel trips v3, packs as YAML folders; every older format is migrated when read.
- Translations can translate a generator field's fixed text (`fields:` in `locales/`).
