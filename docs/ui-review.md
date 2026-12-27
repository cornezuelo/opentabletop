# The whole UI, reviewed app by app

The review the backlog asks for (_A review of the whole UI, app by app_; the user, 2026-11-19: "no paras de generar UI/UX de mierda… dime si no es mejorable la puta interfaz"), and the second round [map-ui.md](map-ui.md) left for Campaign, Characters, the Oracle and Systems. **Status (2026-12-26): decided** (the user, on the mockup of the shared pieces, the character sheet and the Oracle: "me vale guay… al lío"): every question of §12 answered as recommended (below), built in §13's order. Nothing is built before each app's mockup is agreed, and each step is checked by screenshots once built.

## 1. How it was seen

- The build of 2026-12-26 in headless Chrome, at 1440×900, at 1440×3200 for whole pages and at 390×844 for a phone, with a fresh profile and in Spanish, as the user plays.
- A character of each of the eight systems made with **Create now** in Characters (Core, Stars Without Number, the Grey Marches, Ker Nethalas, The One Ring, Ironsworn, Starforged, Kal-Arath); the Grey Marches' example map (_The Hollow Hills_) opened in Map and a trip started; every app's main screens with that campaign.
- What a character's sheet asks for, counted from the packs:

| System               | Values (computed) | Conditions (by themselves) | Item fields | Places | Groups (folded) |
| -------------------- | ----------------- | -------------------------- | ----------- | ------ | --------------- |
| Core                 | 9 (2)             | 7 (3)                      | 4           | 1      | 0               |
| Ironsworn            | 17 (0)            | 13 (1)                     | 4           | 2      | 4 (0)           |
| The Grey Marches     | 23 (10)           | 15 (6)                     | 9           | 5      | 4 (1)           |
| Starforged           | 26 (4)            | 20 (8)                     | 19          | 5      | 5 (1)           |
| Kal-Arath            | 50 (31)           | 54 (2)                     | 8           | 6      | 0               |
| Stars Without Number | 66 (26)           | 8 (0)                      | 11          | 4      | 10 (1)          |
| The One Ring         | 109 (20)          | 23 (12)                    | 15          | 5      | 12 (4)          |
| Ker Nethalas         | 211 (95)          | 79 (19)                    | 137         | 20     | 13 (9)          |

One screen serves nine values and two hundred: whatever is proposed is tried on both ends.

## 2. What works, and stays

- The theme: dark and warm, the gold accent, Georgia for titles; its contrast passes AA ([map-ui.md](map-ui.md) §1).
- How a sheet's values are drawn when it says so: bars, pips, boxes, ticks, dials, a die's size, tones at thresholds. They read at a glance.
- What was reviewed lately reads well: the glance cards (a name, the main value, conditions as chips), the fight's stage, dice and cards thrown on the cloth, the moment card at the map's foot.
- Campaign's Overview: what's missing to play, today, what's going on, what's coming, the progress clocks.
- One help column for every explanation, the list of shortcuts, the folded cards (`CardHead`), the app switcher.

## 3. What's wrong everywhere

Seen in every app. These are ui-kit's to put right, once.

1. **Everything is underlined.** Every label with an explanation (an `InfoTip`) has a dotted underline: on the sheet every value's name, in Packs every field, in Campaign _System_, _Notes_, _Going on_ and _Move time on_. With everything marked nothing stands out, and a page reads like a page of links.
2. **Buttons don't say which one matters.** Four looks and no rule: gold filled (Packs' **Duplicate**, **Start a trip**), gold outline (**New campaign**, **New character**, a character's advances), dark outline (**Duplicate**, **Export**) and **grey filled** (**Roll again**, **Roll the rest**, **Create now**, **Write a page**, the **Add** of items and relations), which look disabled though they work. A disabled button is a fifth look, half transparent.
3. **A sheet's numbers are form fields.** Every value is an input box, a `1` in a box ten times its width: a character reads as a form to fill in, not as a sheet, and nothing on it stands out.
4. **One weight and one grey.** Labels and secondary text are all small and muted; headings come in three systems on one page (the serif title, the groups' overlines inside boxes, loose muted labels for _Conditions_, _Relations_, _Items_ and _Tags_). Nothing leads the eye.
5. **Native selects** in what's played: the way of moving, how far to march, a value with levels or a die's size, a relation's kind, an item's place, the system to make a character with, Campaign's _Until…_. And **the tabs become a select** when they don't fit: Map's Play panel, at its default width, shows its journal under a dropdown that says _Journal_.
6. **The maker's words in what's played.** Ids (`brenna-vado`, `grey-marches/encounter`), files (`encounters.yaml`), syntax (`{{roll}}`, `time.season`, `place.water`) and the pack maker's **Shows:** paragraphs appear where a player plays: a table's page in the Oracle, a character's page, the reason a way of moving can't be chosen (_"place.water" isn't in force…_).
7. **Empty takes room.** Each empty place of a character's items is a bordered card saying _Nothing_ (Ker Nethalas: several in a row); empty optional things (a vow not written, notes, a portrait) are empty boxes at the top of the page.
8. **Add forms always open**, with a greyed button that looks broken: a relation's kind, target and **Add**; the item search and **Add**; a timeline note and **Add**.
9. **Instructions as paragraphs in the page**: _Where it plays_ (four lines on every character), each app's welcome, the Oracle's home. Read once, then in the way.
10. **Width wasted.** A character's page is 720 px wide in a 1440 window, the right 40% empty, while the Oracle's description runs the whole width.
11. **Glyphs as icons**: `↑` before an advance, `✎` for a note, `ƒ` for a computed value, `▸` and `▾` for folds, beside drawn icons of other weights.

## 4. The character sheet

Seen first with a Grey Marches companion, then on each system's sheet.

### 4.1 What happens now

1. **The first screen is all header.** At 1440×900 the first value is 700 px down: the name as the title; _Sheet_; _Id_ (`brenna-vado`); _Where it plays_, a four-line instruction; _Notes_; _Rolled as it was made_ with **Roll again**; the advances as two big buttons; the portrait's empty box; the name again, in a field; the token; two empty boxes for what it has written. On a phone the first screen shows no value at all.
2. **Nothing says how the character is.** Its health, its dread and the conditions it suffers come after everything else: health is the fourth value of the second box, and a condition held is a word in gold among fifteen checkboxes (Ker Nethalas: among seventy-nine).
3. **Every number a box, every name underlined** (§3).
4. **Groups are boxes of different heights side by side** (_Skills_ beside _Body_), leaving holes under the short ones; a folded group with nothing to show is an empty box (_Damage types · All (28)_).
5. **Computed values** show as `ƒ 0`, `ƒ 1`; yes/no values are drawn as numbers (_Can parry ƒ 1_, _Crouched this round 0_).
6. **Items are forms**: every field of every item as a box (a Ker Nethalas long sword has sixteen: price, speed, dedication, damage bonus, broken, secondary weapon…), the place as a select, the name small and far from its fields. A Grey Marches knack, an ability, shows _Slots_, _Hands_, _Per slot_ and _Price_ as four big boxes.
7. **Empty places** are a card each (_Head · Nothing_, _Torso · Nothing_…).
8. **Add forms always open**: relations, items, tags (§3).
9. **Bookkeeping drawn as stats**: what a system keeps to work its rules is shown as if it were the character's: the Company's _Escort offered_ and _Escort's pay_ beside its _Morale_; Ker Nethalas' _Weapons in hand_ and hands in use.
10. **What it rolled as it was made** stays on top while it plays nowhere, long after it was seen.

### 4.2 Proposal

One card, read first and changed when wanted, in five parts. It's the same component wherever a character is shown (Characters, the sheet beside the steps of a new character, a trip's **Party**, **Here** and a meeting, the fight's side, a place's sheet, Map's token, Packs' preview of a sheet, Campaign's factions): wide where there's room, one column where there isn't, as today (a container query).

**a. The head: who it is.** Its face (the portrait's face, else its token's icon or initial) beside its name. The name is the title, renamed in place: no second _Name_ box. Under it one quiet line: _Companion · The Grey Marches · in the roster_ (or _on a trip in The Hollow Hills ↗_). At the right: its note (a page icon that opens it, ✎ to write one when there's none), **Duplicate**, **Export** and **⋯** (**Delete**, **Edit the sheet in Packs ↗**, the campaign it's in, its id). The face opens a menu: change the picture, frame the face, the token's icon. The instructions of _Where it plays_ go to the help column and the manual.

**b. What needs you, when something does**: a strip under the head. _Ready to advance: Rise in the Marches' telling · Learn from a master_; _Just made: max health 1d3+2 → 3, purse 2d6 → 4 · **Roll again** · ✕_, until it's closed or the character plays somewhere. Nothing when there's nothing.

**c. At a glance, first** (the left column when wide, the top when narrow): the sheet's `main` value drawn large (health as a bar with − and +) and its `glance` values; **the conditions held as chips**, each with what's left of it and ✕ (one that holds by itself is marked, has no ✕ and says why on a click); **+ Condition** opens the sheet's conditions as a list with a search (those that hold by themselves listed, not ticked by hand). Under them, **what it has written** (a vow, why it joined) as text, edited on a click, or _+ Why they joined_ while it's empty; and its whole picture, when it has one.

**d. The values, as a sheet reads.** Each group a heading (an overline over a thin rule, no box), its values as rows: the name at the left in the text's colour, the value at the right in large figures. Pips, boxes, bars and dials are drawn as today. A plain number is text: − and + show on hover (always, on a touch screen), and a click on it types a new one. A computed value is text without controls; a click shows how it's made (today's breakdown). The groups flow in two or three columns that fill the holes. A folded group ends with _+ 41 more_; one with nothing to show is its heading and _+ 28_, never an empty box.

**e. Items: one line each.** Each place a heading with its room (_Hands 2/2_), its items as lines: the grip, the picture if it has one, the name, the count (_×2_), what it takes of the place (_1 slot_) and the fields the sheet draws as marks (uses as pips, an Integrity die). A click opens the item: its description, every field in a grid, **Move to…**, **Use**, **Remove**. Empty places share one line (_Empty: Back_). A place of cards (abilities) shows cards with a name and a text, never sizes. **+ Item** opens the catalogue's search. Relations and tags come last, as lines and chips, each with its **+**.

**Narrow** (Map's panel, a fight's side, Travel, a phone): the same parts in one column: the head with its face, name and ⋯; the strip; at a glance; the groups one under another; the items; what it has written; relations and tags.

What it reads is what sheets already declare: `main`, `glance`, the groups (their order, names and `folded`), each value's display and bounds, the places (`display: cards`), the fields' displays. **The layout needs no pack changes.** Two small things for the packs are questions (§12): a yes/no display for values that are only 0 or 1, and each system's bookkeeping folded away.

### 4.3 The two ends

- **Ker Nethalas** (211 values): at a glance its four pools as bars (Health, Toughness, Aether, Sanity) and its Exhaustion; each folded group (Combat, Armour, Magic, Camp…) a heading with the few values that aren't as they started and _+ N more_; seventy-nine conditions are a search, not a wall; an item is a line (_Longsword · 1 slot · 20 ₵_) whose sixteen fields show when it's opened.
- **Core** (9 values): health and conditions beside one short column of values; the card fits in one screen.

## 5. The Oracle

### 5.1 What happens now

1. A table's page opens with its whole description. For the Grey Marches' _Who goes there?_ that's a line for the player and then a list for pack makers (**Shows:**) full of syntax (`place.danger: { lt: '{{1d6}}' }`, `modeWhen`, `world.clocks…`). The description doesn't scroll and isn't folded on a computer (only on a phone), so it takes the page: at 1440×900 the context and **Roll** are left a box 18 px high at the foot (418 px at 1440×1300).
2. On top, its id and its file: `grey-marches/encounter`, `encounters.yaml`.
3. The context a roll reads is asked for by its key (`time.season`, `place.danger`), and a greyed **Roll** says what's missing the same way: _To roll it, set: Charisma, place.danger_.
4. The list: 1,109 definitions by pack, _Azgaar's relief icons_ (pictures, nothing to roll) first and Core next, the system being played somewhere below; kinds as coloured letters (T, O, G) that say nothing to a player.
5. The home: a paragraph and a count (_12 packs, 1109 definitions_), nothing to roll.

### 5.2 Proposal

- **A definition's page in the order it's used**: its name (☆), what it's for (its description's first paragraph), **the cloth with Roll** right under it, the context it reads by name (_Danger of the place_, _Season_: the vocabulary's words and the system's names, the key in the field's help), the result card. Then, folded: **The table** (its rows) and **How it's made** (the rest of the description, the id, the file, what rolls it, **Edit**).
- **The list**: favourites (☆) first; the packs of the campaign's system next, then Core, the rest folded; packs with nothing to roll left out; each kind a small drawn icon (a die for a table, a question mark for an oracle, a cog for a generator, cards for a deck) with its name on hover.
- **The home**: favourites, what was rolled last, and the campaign's system's packs as cards with a few of their definitions; the search focused.

## 6. Map

Reviewed in [map-ui.md](map-ui.md) (built) and changed today by [travel-stage.md](travel-stage.md). Seen now in Play, at the panel's default width:

1. The panel's head is cut: _What h…_, beside the way of moving and ↶.
2. The tabs (Journal, Party, Here, So far, Options) are a native select.
3. A way of moving that can't be chosen says why by a fact's name: _Boat (40 km/day) — Not possible now: "place.water" isn't in force; the terrain is Plain, not Coast; the place hasn't the tag ferry._
4. The status strip covers the map's top, its first row of cells.
5. The Party tab: the party's own sheet with the boxes of §3 and the Company's bookkeeping; each character's card is §4's.
6. Before a trip on the example map, the panel says _this trip would start with none_ (no characters), yet **Start a trip** brings Kael, Mara and Old Tobin.

Proposal: the card (§4); tabs that keep their row, those that don't fit under **More ▾**; the head on two rows when narrow; reasons in words; the map fitted under the strip; (6) put right.

## 7. Travel

Its opening was decided in [play-rest.md](play-rest.md) and its play view built today ([travel-stage.md](travel-stage.md)). Seen: the opening is a form (the way as a table of cells, km per cell, **Start a trip with The Grey Marches**, two **Play on a map: …**), and the warning about characters ends in a link inside a sentence. Proposal: only the shared pieces (buttons, selects, the card), the warning's **Create a character** as a button.

## 8. Campaign

1. Its Overview is the clearest page of all (§2), but **Move time on** is five big boxes (_+1 hour_, _Next: part of the day_, _Next: watch_, _Next day_, _Next event_), a native _Until…_ and a greyed **Go**.
2. Its head: _System_ with a long link (_Edit the system in the Packs app →_), and _Notes_ as an empty box the whole width: a link to a page that looks like a field to fill in.
3. Nine tabs; **Timeline** and **Log** both list the campaign's moments by date and both take notes (_A note for the timeline_, _Write a note_).
4. _What's missing to play: a character_ (and _Characters: 0_) in the example campaign, whose map's party has three: to look at with Map's (6).

Proposal: time moved on by one row of small buttons (_+1 h · Next part · Next watch · Next day · Next event · Until… ▾_); the head like the sheet's (the note as an icon, the system's name as its link); whether the Timeline becomes a filter of the Log (§12).

## 9. Packs

The maker's app: syntax and ids belong here. Seen:

1. Every label underlined (§3).
2. Descriptions in a box three lines tall, cut mid-line.
3. A table's **Roll modes**: every mode of the system, each with two empty rows of conditions (_only when · + Add a condition · YAML_, _unless · + Add a condition · YAML_): ten modes are forty lines of _+ Add a condition_.
4. A system's **Its parts**: selects that show ids (`travel-rules.default`, `bindings.default`, _Character (sheet.character)_) with **Open**.
5. The list of packs cut by the badge on each (_Azgaar's relief ico…_, _Ironsworn — Tu…_, _Starforged — Lan…_).

Proposal: the shared pieces; descriptions that grow with their text; a table's roll modes as the list of those it takes (**+ Roll mode**), with conditions only for those; parts by name, the id quiet beside it; bundled packs under one heading instead of a badge each.

## 10. Notes

1. Its welcome explains the syntax of links (`[[character:kael]]`, `[[map:<id>#0608]]`) before saying _type [[ and choose_.
2. **Write a page** is a grey button (§3).

Proposal: words first, the syntax in the manual's Markdown summary; the shared pieces.

## 11. Characters' other screens

1. The welcome is a paragraph about the roster and Packs; **New character** a small outlined button in the side column.
2. The making step by step: **Roll the rest** and **Create now** are grey (§3); the sheet beside the steps is the card, so it gets §4.
3. The list shows each character's face and name; its main value as a thin bar under the name (its glance) would show who's hurt.

## 12. Questions

**Decided 2026-12-26**: yes to 1–4 as recommended; 5, a yes/no display drawn as a tick; 6, each system's working values in a folded group of its own sheet (no new syntax, nothing hidden for good); 7, the Timeline becomes a filter of the Log (_The world only_); 8, §13's order.

1. **Help without underlines** (§3.1): the dotted underline only on hover or focus, labels plain at rest, and the empty help column saying _click a field's name to read about it here (F1 in a field)_ (recommended); or the underline kept at rest in Packs' forms only. Either changes a directive of `CLAUDE.md` (_it draws a dotted underline_).
2. **A sheet's numbers as text**, − and + on hover and a click to type (recommended), instead of boxes always open.
3. **Conditions as chips of those held, + Condition to add one** (recommended; the backlog's proposal already).
4. **Items one line each**, their fields when opened (recommended).
5. **Yes/no values**: a display for values that are only 0 or 1 (`display: check`, drawn as a tick), used by our packs (Core's _Crouched this round_, Ker Nethalas' _Can parry_…); or left as numbers.
6. **Bookkeeping values**: each system's working values (the Company's escort, Ker Nethalas' hands in use…) moved into a folded group of its sheet, pack by pack; or a way for a sheet to say a value is never shown.
7. **Campaign's Timeline**: a filter of the Log (_The world only_), or kept apart.
8. **The order** of §13.

## 13. Order proposed

Each with its mockup agreed first and its screenshots after:

1. **The shared pieces, with the character sheet**: ui-kit's buttons (§3.2), help (§3.1), a `Select` and **More ▾** for tabs (§3.5), a number as text (§3.3), empty in one line and add on demand (§3.7–8); then the card (§4) everywhere it's shown. The theme's own changes (help, buttons) reach every app in the same step. **Built so far (2026-12-27):** help on hover, buttons, a number as text, and the card (§4.2 a–e: the head with ⋯ and how it's made folded, what needs you under it, at a glance with condition chips, values as rows in flowing columns, items one line each opening on a click, empty places on one line, relations, items and texts added on demand). Then (2026-12-27) the rest of the step: ui-kit's `Select` (our own list, choices unavailable greyed with why; used by the sheet's levels, a die's size, a relation's kind and an item's place), **More ▾** for tabs that don't fit (ui-kit's `Tabs`, everywhere), the yes/no display drawn as a box (`display: check`, in every pack) and each system's working values folded (_In play_, pack by pack; a folded group never shows what's made of others). **Step 1 done.** The other native selects move to `Select` in their own app's step (the way of moving and how far to march in step 3, Campaign's _Until…_ in step 4, Packs' rail when narrow in step 5, the system to make a character with in step 6).
2. **The Oracle** (§5). **Done (2026-12-27):** a definition's page in the order it's used (its name, ☆ and kind; its description's first paragraph; context and **Roll**; the result; then **The table** folded, the roll panel's own rows with odds, and **How it works** folded: the rest of the description, id, file, what rolls it, **Edit**, **Duplicate**, **Copy to…**, **Delete**), the page scrolling as a whole; the context by name wherever a name exists (full names looked up by their short ones, a place's values as the system's `reads` name them, a progress clock and a moon by their names, the cell's faction); the roll mode and an oracle's input in ui-kit's `Select`; the list with favourites, the system being played, Core, the rest folded, packs with nothing to roll left out, each kind a drawn icon (pack-ui's `KindBadge`, Packs too); the home with favourites, what was rolled last and the system's packs as cards, the search focused.
3. **Map's Play panel and Travel** (§6, §7). **Done (2026-12-27):** every native select of a trip (Map's Play and Travel: the way of moving, how far, an action's choices, who acts and rolls, roles, from the roster, a scene, a meeting's template, a drawn card, a way's terrains in groups, a trip and its campaign, the season and the system, pace, stops, the journal's level, discovery) in ui-kit's `Select` (now with groups); the head on two rows when narrow; a way that can't be chosen says why in words, alternatives joined by _or_, a tag of the day by the parts that have it; the map fitted under the status strip when shown whole; the warning about characters counts the map's own party and its **Make a character** is a button; a disabled primary keeps its words.
4. **Campaign** (§8). **Done (2026-12-27):** moving time on one row of small buttons, **Until…** a `Select` grouped by division that moves on choosing (also Map's World panel); the head like the sheet's (its name, a quiet line with the system as a link to Packs, **✎ Note** opening the note's field, shown while it has one); the Timeline tab gone into the Log as **Where → The world only** (journal-ui's `WORLD_ONLY`; `#/campaign/<id>/timeline` opens the log so; the Overview's **Lately** leads there and has no note box of its own: notes are written in the Log); the Overview's cast counts the maps' own parties (§8.4); every native select of Campaign in `Select` (the game, from the roster, the example map, the land's map, a date's month, an event's when and repeat).
5. **Packs** (§9). **Done (2026-12-27):** descriptions that grow with their text (ui-kit's `grow`, every form of a pack and the Oracle's `TextField`); a table's roll modes as the list of those it takes (**+ Roll mode**, ✕, **Offered by hand**, conditions only once written or asked for), a dependency's mode found as rolling finds it (oracle-ui's `modeOf`: Core's advantage named in the Grey Marches showed no conditions before); a system's parts and its map style by name in `Select` (new `wide`), the id quiet beside (map's `styleName`, shared with Map's style settings and Packs' style page); systems and packs under **Yours** and **Bundled**, no badge each; `RailTabs` narrow as a `Select` in groups. The rest of Packs' native selects (inside forms for pack makers) stay for now: §3.5 is about what's played.
6. **Notes and Characters' other screens** (§10, §11). **Done (2026-12-27):** Notes' welcome in words first (type `[[` and choose; the syntax stays in the manual and its welcome page), **Write a page** the theme's primary; Characters' welcome two short lines with **New character** as its primary; the wizard's buttons in the theme's looks; the roster's list with each one's main value as a thin bar under the name (character-ui's `MainBar`, red when low, its name and number on hover); every native select of Characters and Notes in `Select` (the system and sheet to make one with, a campaign, the list's campaign, a party's new member, a page's campaign). **The review's build is done.**

## 14. Found on the way

Noted in the backlog:

- Map's Play says _this trip would start with none_ on the example map, which starts with three characters (§6.6); Campaign's _What's missing to play: a character_ likewise (§8.4).
- A way of moving's reason told by a fact's name, `place.water` (§6.3), with the backlog's _A greyed button's why says a tag's id_.
- Map's Play panel's head cut at its default width (§6.1).
- Buttons still drawn in the browser's grey where a component styles a bare button (found building the card; Characters' _Roll again_ fixed).
- The Oracle's page of a definition with a long description leaves **Roll** an 18 px box on a laptop's screen (§5.1). ✅ 2026-12-27, step 2.
- **The table**'s rows that hold only sometimes say their condition as raw data (_only if all [{"place.terrain": ["forest"…]}]_), in the Oracle and in Map's panel: to say in words, like a greyed button's why.
- Ker Nethalas' sheet in Spanish shows English words: the item field _Price (₵)_ and the _Growing Darkness: …_ conditions (its Spanish overlay).
