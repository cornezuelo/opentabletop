# Items

The **Items** tab edits the system's **item catalogues** (`kind: items`): what its characters may carry, to pick by name on a character's card. What every item has in the system (slots, weight, uses…) and where on a body it goes are said by the sheet, in its **Items** section ([Sheet](07-sheet.md#items)). This page explains how items work, then the tab, builds a small kit step by step and lists the usual mistakes.

## How items work

A character **has items**, each with **how many** (a count), and, when the sheet gives items fields, a number for each (a torch's 3 uses, a mail shirt's 2 slots). Nothing about them is built in: what an item's numbers mean, what fills a place and what happens over a limit are all the system's.

- **From a catalogue or by hand.** On a character's card, **Add an item** suggests the catalogues' items by name; any other name makes an item by hand, with the sheet's defaults. An item taken from a catalogue keeps a copy of what it had there (its tags, its numbers), so the character reads the same whatever packs are loaded.
- **Fields, declared by the sheet.** The sheet's **Fields of every item** are numbers like values, with bounds (or **Steps**, each item's own die) and how they're shown. A field that **Runs out** (a torch's uses) uses one item up when it reaches its min: the count goes down and the next starts again at its number; the last one is gone. One that doesn't stays empty (a lantern without oil).
- **Places, for any body.** The sheet may declare **places** (hands, body, belt, back; a three-headed beast's three heads), each with **tags** and **room**. An item says where it **Fits** by the place's tags (`place.tags: worn` for a mail shirt), never by its name, so the same catalogue serves any body. On the card, an item is moved by dragging its handle (⠿) onto a place (with the mouse or a finger), or by picking the place; only the places it fits are offered (hold Shift as you drop it to move only one of a stack). Without places, items are one list.
- **Abilities are items too.** A talent, a knack or a Mastery's tier is an entry of a catalogue, tagged as such (`ability`), that fits only a place of the sheet that **Takes** them and isn't **Carried**, shown as cards. Having one does what values made of it say (`from: { count: items, where: { item.id: tough } }`: Core's _Tough_ adds one to the most health), and an action may be open only while it's held (`when: { acting.items.tags: shieldwall }`). Effects give and take them like any item (`acting.items.tough: 1`). One **switched on and off** has a field of its own (`active`, 0 or 1, in the sheet's item fields with no default, so only the items given a number have it), set by an effect (`acting.items.night-eyes.active: '=1'`) and read in a value made of it while it's on (`where: { item.id: night-eyes, item.active: 1 }`): the Grey Marches' _Night eyes_.
- **What it adds while it counts.** A field may add to one of the character's values while the item is where it counts, the value's **Items add** on the sheet ([Sheet](07-sheet.md)): a cloak worn adds its `stealth: 1` to Stealth, a shield carried its `guard`; in the bags, nothing. Each piece has its own fields, so two rings of one catalogue can add different things (a ring's `spellward: 10` set by an effect as it's attuned, `acting.items[params.item].spellward: 10`).
- **Containers.** An item that **Holds** something is a place too (a backpack, saddlebags): items go inside it if they fit its tags, and they go with it (dropping the backpack drops what's in it).
- **Room** is counted with the field the sheet names in **What fills a place** (slots × how many), or one per item; a place **Measured by** a field of its own counts with that one (hands by `hands`: a bow takes both hands, but one slot on the back), and things **Bundled by** a field share a unit (three rations to a slot: four take two). By default a place over its room only shows its count in red, and the system says what it means, with a condition (below). A sheet (or a place, or a container) whose **Over its room** is `refuse` takes nothing that hasn't room left: the card offers no full place and a move there is refused; what an effect gives goes to the first place it fits with room (then a container with room, then a place that allows more). A sheet's **Room in all** counts everything a character carries. What still has no room is left behind, or waits on the card for the player, as **When it doesn't fit** says. [Limits to carrying](#limits-to-carrying) below.
- **What having it does** is written with the pieces sheets and rules already have: a value **Made of** the items (`{ sum: items.slots }`: the load; `{ max: items.armour, where: { place.tags: worn } }`: the armour worn), a condition that **Holds while** the load is over the capacity (it blocks what it lists), a party stat that counts who carries a rope (`from: { count: true, when: { items.tags: climbing } }`), a table that reads it (`'1d6 + {{min(party.stats.roped, 1)}}'`).
- **Effects give and take them**, by the item's id: `acting.items.torch: -1` (one fewer, from the last ones first), `party.members.items.torch.uses: -1` (an hour of everyone's torch), `acting.items.sword-of-keld: 1` (one more; from the catalogue when the character has none), and `.count` for one of them alone: `acting.items[params.piece].count: -1` takes away the piece a roll was made for (by its key), not the last of its kind. What's given joins a pile alike, as fresh from the catalogue (the fields that run out aside); one changed since (a mail worn down, a vow with progress, one with tags of its own) isn't alike, so another given comes fresh, a pile of its own. A field of an item the character doesn't have changes nothing; an item no catalogue has can't be given, and the journal says so.
- **Tags of its own.** One item's tags may change while it's held: a blade hallowed at a shrine, a ring that turns out to be cursed, a sword that wakes a quality. An effect adds a tag (`acting.items[params.blade].tags: '+hallowed'`, by its key; `party.items.mail.newest.tags: '+cursed'`, the one just given), takes one away (`'-cursed'`) or sets them all (`'=blessed warded'`), several at once, words apart, their variables read (`'+blessed-{{params.skill}}'`). From then on it's read by them wherever tags are (`acting.items.tags: cursed`, `acting.items[params.blade].tags: hallowed`, a value made of the items `where: { item.tags: hallowed }`), it no longer piles with others of its kind, and the journal says what it gained and lost. The Grey Marches' barrow mail comes cursed and a shrine's **Lay it on the altar** lifts the curse or hallows a weapon; Core's fallen leave a dented shield no trader buys.
- **Held unknown.** An item may be found without anyone knowing what it is (a potion, a ring, a key): its entry's **Unknown as** is what it's held as (_A stoppered flask_), shown on the card, told by the journal and named by its **Use**, its own name, description and tags hidden. An effect gives it so (`acting.items.cordial.unknown: 1`, or `party.items.cordial.unknown: 1` to whoever of the party carries things); it's kept apart from the known ones, and **identified** by an effect (`acting.items.cordial.known: 1`: one of them, from then on the item it is, joining a known one in the same place), by its **Use**, or by hand on the card (its **?** button). Tables read how many are held unknown (`acting.items.cordial.unknown`) and known (`….known`); `….count` counts both, so an action meant only for a known one reads `.known`. Taken by an effect (`acting.items.cordial: -1`), the known ones go first.
- **Used.** An entry's **Use** names one of the system's actions (`actions.drink`): on a character's card in a trip, the item gets a **Use** button that takes it, the character acting and the item read by its steps as `params.item` (its key), so the action spends it (`acting.items[params.item].count: -1`, that one) and does what it does; one action serves several items, telling them apart by what each is (`when: { 'acting.items[params.item].id': healing-draught }`, read before it's spent). Used while held unknown, it's identified first, and the journal says what it was. Greyed out, it says why the action can't be taken now; the action itself is no button of its own.
- **Tables and conditions read them**: `characters.kael.items.torch.count` (how many), `acting.items.torch.uses` (the first one's), `acting.items.tags: light` (carries something tagged light), `acting.places.pack.used` and `.room`, `acting.carried.used` (all of it, against the **Room in all**). All of them: [What tables see](../technical/04-what-tables-see.md#characters).

## The tab

One catalogue at a time; with several, a row of buttons chooses. **New catalogue** makes a small one (a rope and a torch) and adds it to the system's **Overview** (`items:`, a list). A catalogue has:

- Its **Name** (_Gear_, _Weapons_).
- Its **Items**, each by an id (what effects and tables name it with), with its **Name**, **Description**, **Tags**, a box for each field the sheet gives items (empty: the field's default), where it **Fits** (a [condition](../technical/08-conditions.md) on the place: `place.tags` · **is** · `head`), what it's held as while nobody knows what it is (**Unknown as** and **Unknown, described**), the action its **Use** takes (one of the system's) and, for a container, what it **Holds** (its room) and **Holds as** (its tags as a place). Each item also has **Its picture**: a picture of your image library (see [Characters](../characters/01-getting-started.md)), shown on the item's row wherever a character holds it. It isn't written in the pack: it's yours, kept in this browser and its backups, so an item of a bundled pack can have one too.

A field may be a die that steps, as a value may ([Sheet](07-sheet.md)): **Steps** `4, 6, 8` and **Shown as** `die` make each item's own die (an armour's wear, d8, d6, d4), stepped down by `acting.items.mail.wear: -1`. Two of the same item are told apart by their **key** (`mail`, then `mail-2`), so one of them alone can be read and changed (`acting.items.mail-2.wear`); the one just given is the **newest** (`party.items.mail: 1, party.items.mail.newest.wear: -1`: a mail found rusted, a step down, while the one already worn stays as it is; the Grey Marches' _What the fallen leave_), and an action can roll once for every item in a place (`each:`, [Actions and steps](../technical/10-actions-and-steps.md#other-actions-and-checks-do-and-roll); the Grey Marches' _Mind the mail_).

A field a catalogue gives that the sheet doesn't declare is a warning among the system's problems. The YAML: [Item catalogues](../technical/07-kinds.md#item-catalogues).

## Step by step: a delver's kit

A delver with two hands, a body and a pack of six slots; a mail shirt only worn; torches that burn out; and a load that, over the capacity, stops forced marches. Start from a system with a characters' sheet (the [Sheet](07-sheet.md) page's step by step, or any).

1. **What every item has**: in **Sheet → Items**, under **Fields of every item**, add `slots` (_Slots_, **Starts at** `1`, **Min** `0`) and `uses` (_Uses_, **Min** `0`, **Max** `3`, **Shown as** `pips`, **Runs out** ticked). Under **Places**, `hands` (tags `hand`, room `2`), `body` (tags `worn`, room `1`) and `pack` (tags `pack`, room `6`). **What fills a place**: `slots`.
2. **The load**: under **Values**, `load` **Made of** `{ sum: items.slots }`, and `capacity` **Made of** `'{{self.values.toughness * 2}}'` (or any value of yours).
3. **Over the limit**: under **Conditions**, `encumbered`, **Holds while** `self.values.load` · **is over** · `{{self.values.capacity}}`, **Blocks** `actions.forced-march` (an action of your rules).
4. **The catalogue**: in **Items**, **New catalogue**. Keep the rope; give the torch **Uses** `3`; add `mail` (_Mail shirt_, **Slots** `2`, **Fits** `place.tags` · **is** · `worn`).
5. **Name it in the rules**: an action `light` (in [Rules](05-rules.md)) with a step **Changes** `acting.items.torch.uses` · `-1`.
6. **Try it**: in **Try it**, add a character, open its card and **Add an item**: _Rope_, _Torch_, _Mail shirt_ three times.

**What you'll see.** The card's **Items** section has a box per place: **Hands 2 / 2** (the rope and the torch), and **Body 6 / 1** in red: the mail shirts fit only there, one row with **How many** `3`. **Load** shows greyed out, `8`; with Toughness 3, **Capacity** `6`, and _Encumbered_ is ticked in italics, by itself: **Forced march** is greyed out with it as the reason. Set the mail shirts' **How many** to `1`: the load falls to `4` and _Encumbered_ lifts. Choose the character under **Acting** and take **light** three times: the torch's dots empty, and at the third the journal says _Kael: Torch: one is used up_ and it's gone.

## The same in YAML

```yaml
# sheet.yaml: the sheet's items (an excerpt: its other values and conditions stay)
kind: sheet
id: delver
values:
  toughness: { default: 3 }
  load: { name: Load, from: { sum: items.slots } } # step 2
  capacity: { name: Capacity, from: '{{self.values.toughness * 2}}' }
conditions: # step 3
  encumbered:
    name: Encumbered
    when: { self.values.load: { gt: '{{self.values.capacity}}' } }
items: # step 1
  fields:
    slots: { name: Slots, default: 1, min: 0 }
    uses: { name: Uses, min: 0, max: 3, display: pips, spent: true }
  places:
    hands: { name: Hands, tags: [hand], room: 2 }
    body: { name: Body, tags: [worn], room: 1 }
    pack: { name: Pack, tags: [pack], room: 6 }
  size: slots
---
# items.yaml: step 4
kind: items
id: gear
name: Gear
items:
  rope: { name: Rope, tags: [climbing] }
  torch: { name: Torch, uses: 3, tags: [light] }
  mail: { name: Mail shirt, slots: 2, fits: { place.tags: worn } }
```

And the system names the catalogue (`items: [items.gear]` in its `kind: system`).

The Grey Marches carry gear on four places of a body (a rope that helps at the ford, torches that burn on night marches, a backpack, a mail shirt, the Sword of Keld from a hoard, the hedge-witches' cordial found as _A stoppered flask_, tasted or drunk): their [page](../bundled/02-grey-marches.md). Core's catalogue is the smallest: a few items and one field, a shield's wear die, and a strange potion that heals once drunk ([Core](../bundled/01-core.md)).

## An item held unknown, used

A potion found unknown, known by a careful sip or by drinking it. Its entry, and the action its **Use** takes:

```yaml
# items.yaml: an excerpt (the catalogue's other items stay)
kind: items
id: gear
items:
  draught:
    name: Healing draught
    description: Drunk, 2 health back.
    unknown: { name: A cloudy flask, description: Who knows what it does? }
    use: actions.drink
---
# travel.yaml: an excerpt (… its travel, terrains and other actions stay)
kind: travel-rules
id: default
actions:
  drink: # no button: the potion's Use takes it
    name: Drink it
    do:
      - { effects: { acting.values.health: 2, 'acting.items[params.item].count': -1 } }
  sip:
    name: A careful sip
    when: { party.items.draught.unknown: { gte: 1 } } # someone holds one unknown
    needs: { acting.items.draught.unknown: { gte: 1 } } # and it's whoever acts
    do:
      - { time: 10 }
      - { effects: { acting.items.draught.known: 1 } }
```

A table gives one so (`effects: { acting.items.draught.unknown: 1 }`). On the card it's _A cloudy flask_, in italics; **Use** drinks it: the journal says _Kael: A cloudy flask turns out to be Healing draught_, then the health it gave. The Grey Marches' _Taste a flask_ makes the sip a roll (a table whose result identifies it).

## Limits to carrying

Games limit what a character carries in four ways, and each is written with what sheets already have (made-up numbers: any game's are its own):

- **A hard total**: so much in all, and not one thing more. The sheet's **Room in all** (`room: '{{self.values.capacity}}'`) with **Over its room** `refuse`: everything counts, containers' contents too, and nothing goes in past it.
- **Hard per place**: hands hold two things, a belt one. Each place's **Room** with **Over its room** `refuse`.
- **Soft, with a price**: carry anything, but slowed. A load **Made of** the items, with no **Max**, **Shown against** the capacity, and a condition that **Holds while** it's over (`self.values.load: { gt: '{{self.values.capacity}}' }`) and **Blocks** what it costs.
- **Both**: slowed past one line, stopped at another. The condition of the soft limit, and a **Room in all** larger than it (`'{{self.values.capacity * 2}}'`).

What an effect gives where something refuses goes in as far as it fits (place after place); **When it doesn't fit** says what becomes of the rest: **leave** (the default) leaves it behind, said in the journal (_no room left for 2, left behind_); **ask** keeps it on the character's card, marked in no place, and the trip waits until the player drops something or moves it to a place. A card never adds by hand what has no room. A gain of the party's goes first to whoever has room for it.

The last, with every piece:

```yaml
# sheet.yaml: an excerpt (a soldier's sheet; its other values stay)
kind: sheet
id: soldier
values:
  strength: { name: Strength, default: 4 }
  # Twice Strength, plus what's worn on the body that helps to carry (a webbing belt).
  capacity: { name: Capacity, from: '{{self.values.strength * 2 + self.values.carry}}' }
  carry: { from: { sum: items.carry, where: { place.tags: worn } } }
  load:
    name: Load
    from: { sum: items.weight }
    of: '{{self.values.capacity}}'
    display: bar
    tones: { 0: good, 101%: warning, 200%: danger }
conditions:
  encumbered:
    name: Encumbered
    when: { self.values.load: { gt: '{{self.values.capacity}}' } }
    blocks: [actions.sprint]
items:
  fields:
    weight: { name: Weight, default: 1, min: 0 }
    carry: { name: Helps to carry, default: 0, min: 0 }
  places:
    worn: { name: Worn, tags: [worn], room: 2 }
  size: weight
  # Up to twice the capacity in all, never more.
  room: '{{self.values.capacity * 2}}'
  over: refuse
  # What's found past it waits for the player to drop something.
  full: ask
```

Over the capacity the soldier is _Encumbered_ (no sprinting) and the bar turns amber; at twice it, the bar is red and nothing more goes in: the card adds nothing more, and what a table gives waits on the card, the trip with it, till something is dropped. Tables read it as `acting.carried.used` and `acting.carried.room`. A vehicle or a pack animal is a container with a room of its own (`holds: { room: 40, tags: [cargo] }`), or `over: allow` where it may be crammed (what's inside still counts in all).

## Buying and selling

Prices are a field like any other: declare `price` on the sheet's items (**Fields**), give each entry of the catalogue its own, and write the money as a value of the party's (`coins`) or as an item (`coin`). Trading is then an action (in [Rules](05-rules.md)):

- **From someone here** who carries wares (a template that doesn't fight, its **Items**): its parameter lists what they carry (`from: 'characters[params.trader].carried.keys'`), and paid for, the thing is **handed over** to whoever acts (`….to: acting`), the very one, worn or not. Selling to them hands yours to them (`….to: '{{params.trader}}'`).
- **From a shop that sells anything of a catalogue**: its parameter lists the catalogue (`from: items.gear`), and the price is read from the entry chosen (`items.gear[params.ware].price`); bought, a new one is given (`acting.items[params.ware]: 1`).
- With **Beside each choice** each option shows its price as it's asked (_Rope · price 2_), and with **Always asked, with Nothing** the player may walk away.

Core's trader (found exploring) sells for the price and buys for half; the Grey Marches' pedlar haggles and their market sells from the catalogue on market day. The YAML, step by step: [Buying and selling](../technical/10-actions-and-steps.md#buying-and-selling).

## Common mistakes

- **An item that doesn't go where you want.** Its **Fits** reads the place's tags: `place.tags: worn` needs a place tagged `worn`. A place named `body` with no tags fits only items with no **Fits**.
- **A field that shows nowhere.** An item shows only the fields it has: give it a number in the catalogue, or the field a **Starts at** on the sheet.
- **A torch that never burns out.** **Runs out** needs a **Min** (it's spent when it reaches it).
- **A place always over its room.** **What fills a place** counts that field × the count: a field with no default counts 0, and without it each item counts 1.
- **An effect on `items.torch` that gives nothing.** Giving an item needs a catalogue of the system with that id; the journal says _no catalogue of the system has this item_. Take it from the catalogue's list, or name the catalogue in the **Overview**.
- **Expecting the engine to refuse a full pack.** Room is only shown unless the sheet (or the place, or the container) says **Over its room** `refuse`; otherwise say what being over means with a condition that **Holds while** (`self.places.pack.used: { gt: 6 }`) and what it **Blocks**.
- **Gear left behind, or a trip that won't go on.** With `refuse`, what an effect gives with no room left anywhere it fits is left behind, or (**When it doesn't fit** `ask`) waits on the card, marked, and the trip waits with it: drop something or move it to a place; or let a container take more (`holds: { …, over: allow }`). A container copied from a catalogue onto a character keeps what it said then: drop it and add it again from the catalogue.
- **A Room in all that takes nothing.** It reads the sheet's values as they are (`'{{self.values.capacity}}'`): a capacity made of others is worked out first, but one at 0 gives no room. With no **What fills a place**, each item counts one.
- **A stack that won't move.** A whole stack needs room for all of it: hold Shift as you drop it to move one at a time.
- **A Use button that never shows.** It's on a character's card in a trip, for an entry whose **Use** names an action the system has (otherwise a warning among its problems); in the Characters app there's no trip to take it in.
- **A table that gives away what an item is.** While it's held unknown, say what it looks like in the result's text (_A stoppered flask_), never what it is, and read `.known` for what only a known one allows.
- **`tags` as an item's id.** `items.tags` reads every tag of every item: no item may be called `tags`.
