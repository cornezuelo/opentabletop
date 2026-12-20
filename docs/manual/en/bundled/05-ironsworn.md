# Ironsworn

**Ironsworn** is a bundled pack with the rules of [Ironsworn](https://www.ironswornrpg.com), Shawn Tomkin's game of dark fantasy played solo, co-op or with a guide: you swear iron vows and fulfil them by making moves. It's a whole system: the character as the book makes it, every move, vows, journeys, bonds, fights, the 78 assets and the book's oracles, with an example map of the Ironlands. Its text is under CC BY 4.0 (the SRD and the asset cards); it's written in Spanish with an English translation taken from the English originals.

Beside it, **Ironsworn — Your world** holds the rulebook's chapter _Your world_: the campaign's truths and each region's impressions. That text is under CC BY-NC-SA 4.0 (the rulebook's licence, not the SRD's), so it's a pack of its own that depends on Ironsworn, and Ironsworn itself stays CC BY.

Choose **Ironsworn** as the system of a trip (in Travel, or on a map's Play with rules) and its moves are the trip's actions.

## The character

A new character is made on its sheet ([Characters](../characters/01-getting-started.md)):

- **Edge**, **Heart**, **Iron**, **Shadow** and **Wits**: the numbers 3, 2, 2, 1, 1 arranged among them, one each.
- **Health** and **Spirit** (0 to 5), **Momentum** (−6 to its max), **Max momentum** and **Momentum reset**, which each debility marked lowers by one.
- The eight debilities as conditions: _Wounded_, _Shaken_, _Unprepared_, _Encumbered_, _Maimed_, _Corrupted_, _Cursed_ and _Tormented_.
- **Experience**, **Bonds** (a progress track of ten boxes, a tick for each bond) and **Your harm** (1, or 2 with a deadly weapon).
- **Three assets** chosen as it's made (_Assets_, below).
- **Your background vow** and **Your background bonds**, written as it's made, each with an oracle to suggest it; the vow itself is sworn on the trip as a card, and each bond marks a tick in **Bonds**.
- **Supply** lives on the party's sheet: everyone travelling together shares it.

## Moves

Every move is an action of whoever acts, in the trip's panel, by group:

- **Adventure**: Face Danger, Secure an Advantage, Gather Information, Heal, Resupply, Make Camp (Secure an Advantage asks for whom: on an ally's behalf it's Aid Your Ally).
- **Suffer**: Endure Harm, Endure Stress, Face Death, Face Desolation, Out of Supply, Face a Setback.
- **Quest**: Swear an Iron Vow, Reach a Milestone, Fulfill Your Vow, Forsake Your Vow, Advance.
- **Journey**: Undertake a Journey, Reach Your Destination.
- **Relationship**: Compel, Sojourn, Draw the Circle, Forge a Bond, Test Your Bond, Write Your Epilogue.
- **Combat**: Enter the Fray, Strike, Clash, Turn the Tide, End the Fight, Battle.
- **Fate**: Pay the Price, Ask the Oracle.

A move asks what it needs (an approach, how much harm, which vow), then makes the **action roll**: the action die + the stat + adds (at most 10) against two challenge dice, a **strong hit** above both, a **weak hit** above one, a **miss** above neither, a **match** when they're alike. Negative momentum cancels an action die equal to it. When burning momentum would do better than the action die, the move asks whether you burn it (then it's reset). What the move gives or costs is done by itself: momentum, health, supply, a debility, the suffer move a miss leads to.

**Progress moves** (Fulfill Your Vow, Reach Your Destination, End the Fight, Write Your Epilogue) roll the filled boxes of their track against the challenge dice instead, with no momentum.

## Vows, journeys and fights

- **Vows** are cards under the sheet's _Vows_: what you swear is the card's name, its rank (Troublesome to Epic) and its progress track. Reach a Milestone marks progress by its rank.
- A **journey** is a progress track on the party's sheet. Each waypoint of Undertake a Journey marks progress by its rank and, with a route on the map, moves the party along it by that share of what's left; Reach Your Destination takes it the rest of the way on a hit.
- **Bonds** are relations on the sheet (Forge a Bond), drawn as threads on the map.
- **Foes** come from the rulebook's chapter 5, a bestiary of 29 and one plain foe of each rank. Fights have no turns of their own, as in the book: foes act through your misses. **Enter the Fray** asks against whom: a foe here, or **＋ Someone new**, made then from a plain foe of any rank or one of the bestiary (its name rolled on the Ironlanders' names, its rank set, **Notes** of what it is, wants and does), or a foe of the roster met before; then it opens the fight's stage with no turns ([A fight in no turns](../travel/02-playing.md#characters)): on top, whether whoever acts is _In control_ (green) or not (_Foe in control_, red, a condition that holds by itself while a fight goes on); on each foe's card, its progress track, its rank and **Strike**, **Clash** or **End the Fight**, whichever fits now; **Turn the Tide** and **All moves** in the centre. Each foe is a progress track that Strike and Clash fill with your harm; the fight ends when no foe is left. **Shows:** a fight in no turns (`order: { by: none }`), positions (`position`), a value said at a glance (a foe's rank, `glance`), someone new as the answer to whom (`meet: true`), a template's names (`names`) and a sheet's written texts on a foe (`texts`).

## Assets

The 78 assets (companions, paths, combat talents and rituals) are cards under the sheet's _Assets_, each ability a card of its own. **Advance** buys a new asset (3 experience) or another ability (2), with the book's discounts. As a move rolls, it asks whether an asset that helps it is leveraged: its add, the momentum it gives on a hit, the stat it rolls instead, the harm it adds. Rituals and some paths have a move of their own (**An asset's move**); companions have their health, **Companion Endure Harm** and **Heal Your Companion**.

An asset that says _reroll any dice_ is offered under the move's roll while it holds ([Rolling again](../travel/02-playing.md#rolling-again)): **↻ Reroll with an asset** for the moves its card names, and you pick which of the action die and the two challenge dice to roll again, the others kept. Whether what you do fits the card (a vow to slay a beast, a crucial moment) is yours to judge. Those that say _once per fight_ (**↻ Reroll, once per fight**) wait for the next fight; those that say _one time only_ spend a **One-time reroll** on your sheet, which you add by hand as the card gives it (a trophy, an arrow, a gift); those _after a miss_ show only on a miss (what a second miss costs, the card says). **Forge a Bond** offers its own: **↻ A bond for a vow fulfilled**, when you fulfilled a vow to them. Each roll is rolled again once.

## Oracles

In the Oracle, under Ironsworn: **Ask the Oracle** with its odds, **Action and theme**, combat actions, plot twists, challenge rank, the action roll by hand, and the rulebook's other oracles: regions, locations and their descriptors, settlement trouble, a character's role, goal and descriptor, names of every folk and quick settlement names, the mystic backlash. A row that says _roll twice_ rolls its table twice more by itself and tells both (Pay the Price's, a settlement's trouble, a character's goal…).

From **Ironsworn — Your world**: each of the eleven **truths** (The Old World, Iron, Legacies… Horrors) as three options to roll or choose, **Your truths** rolling all eleven for a new campaign (write what you keep in your notes), each region's **impressions**, and **What you see here**, which rolls the table of the region the party is in on the map.

## The Ironlands

In Map, **Example maps** → **Las Tierras del Hierro** (the Ironlands, named as the Spanish book names them): 26 × 30 hexes of 20 km with the book's nine regions, drawn from where the book places them, with Ironsworn as its system. Places are discovered in play ([Play](../map/08-play.md)).

## Left by hand

Some things the book leaves to the fiction stay on your table: choices made in the story (an ally's own Make Camp or Sojourn choices), abilities that change stats or bounds, and a journey's rank, chosen from the book's guidance.
