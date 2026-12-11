# Bestiary

The **Bestiary** tab edits the system's **bestiaries** (`kind: bestiary`): the creatures and kinds of people it can make, as **templates**. A template is a character of one of the system's [sheets](07-sheet.md), written as a character is, whose rolls are made again for every copy: _grey wolf_ with `health: 2d4` gives wolves with different health. A table or an action makes copies with an effect (`present.grey-wolf: '{{1d4+2}}'`), and they stand among those present in the trip. A copy keeps what it was made with, so changing a template only touches copies made afterwards.

This tab is **the one place templates are made and changed**: they are part of the system, like its sheets. The [Characters app](../characters/01-getting-started.md#the-bestiary) shows them as they are and makes copies of them in the roster; its **Edit in Packs ↗** opens this tab at the template, unfolded, and its **New template ↗** opens this tab.

## The tab

One bestiary at a time; with several, a row of buttons chooses. **New bestiary** makes a small one (a wolf and a wolf leader) on the system's characters' sheet and adds it to the system's **Overview** (`bestiary:`, a list). A bestiary has:

- Its **Name**, the **Sheet** its templates are made with unless one names its own, and what becomes of copies **Left behind**: they stay where they were made, or leave. Which one is the system's to say; empty means they stay. **Follows the party**: whether copies go along with the party when it moves on (a chase): **Never** (or empty), **Always**, or **While…** a condition, as rows, read with each copy acting: _while it means harm_, _unless the party rides_, _unless meat was thrown to it_ (a condition an action gives them, the cost of shaking them off). Those that don't follow are left behind.
- Its **Templates**, as folded cards: each one line (its name, its id and what it sets), unfolded with a click; **Unfold all**, **Fold all** and a search when there are many. **Add** makes a new one. An unfolded card has its **Id** (what effects and tables name it with), its **Sheet** (empty: the bestiary's), and the template's editor, as its sheet lays it out:
  - **Named as** `present.<id>`: how tables, actions and effects make and read its copies (`present.wolf: 3`, `present.wolf.count: { gte: 2 }`); their inputs suggest it.
  - Its **Name** and **Description**, the template it is a **Variant of** (it takes that one's values and items, writes over them, and adds its tags and conditions), the generator rolled for each copy's **Names**, what a copy does **On its turn** in a fight in turns (a table rolled for it, acting as it; empty: the system's **A foe's turn**, in the [Overview](04-overview.md); a variant takes its template's), what becomes of its copies **Left behind**, and whether its copies **Fight** (below). Under the editor, whether its copies **Follows the party** (empty: the bestiary's). **Names** and **On its turn** suggest what the Oracle can roll.
  - A box for each of the sheet's **Values**, by group: a number, or a roll in braces rolled for every copy (`{{2d4}}`); empty takes the sheet's default, shown faint.
  - Its **Conditions** (the sheet's, ticked), its **Tags** (those its system's characters and templates already use are suggested), its **Items** from the system's catalogues with how many, and how it is drawn as a **Token** on a map. Above them, **Its picture**: a picture of your image library, its copies' face on a fight's cards, in the round's order and in lists, unless a copy has a portrait of its own. It isn't written in the pack: it's yours, kept in this browser and its backups, so it can be chosen even for a template of a bundled pack, without a copy.

Values and conditions come from the sheet and items from the catalogues, so a made-up name can't slip in. Its name and description are written in the language the app is in: in the template itself when it's the pack's own language, otherwise in the pack's translation ([Translating](../technical/01-translating.md)). The YAML: [Bestiaries](../technical/07-kinds.md#bestiaries).

## Things that don't fight

A template whose **Fights** is **No: a thing** (`fights: false`) makes things, not foes: a chest, a trap, an altar, someone met on the road who means no harm. Its copies are among those present like any other (their card in the trip's **Here**, read and changed by tables and actions), but a fight leaves them out: they take no turn and aren't on the foes' side, and `present.fighters.count` doesn't count them, so the system's fights and anything that says "foes are here" read that (`present.count` counts everyone). Give a thing a sheet of its own (a chest's **Lock** and **Needle**, its _Opened_ condition that takes it off those present once it's done with), and actions aimed at it: a parameter whose choices are those here it fits (`chest: { from: present.ids, where: { 'characters[candidate].conditions': locked } }`), and steps that change the one chosen (`'characters[params.chest].values.lock': '=0'`). The Grey Marches' grave-goods chest shows it whole, Core's locked chest the smallest ([Bundled packs](../bundled/01-core.md)).

With **In a fight** on **You play it** (`played: true`), an ally's turns are yours, with the fight's actions; **Made as** (`copies: '{{acting.id}}'`) makes each copy the double of whoever made it come.

A template whose **Side** is **The party's: an ally** (`side: party`) makes the party's **allies**: a hound, a summoned creature, a hired sword. Its copies go along with the party wherever it goes (unless its `follows:` says otherwise: only while in some region, say), fight on its side, and play their own turns by **On its turn**, at the foe the system says (Overview's **An ally aims at**). They show in the trip's **Here** marked **Ally**, but they aren't among those the party meets: `present.count`, `present.tags`, `present.fighters` and `present.all` leave them out, and `party.allies` reads them (`party.allies.count: 0` while none goes with the party; `party.allies.values.health: '=8'` for each of them). An effect `present.hound: 1` brings one, as any copy. Core's hound and the Grey Marches' outrider of the Vale show it ([Bundled packs](../bundled/01-core.md)). A foe can also become an ally while playing, whatever its template says: an effect `'characters[params.foe].side': party` (and `foes` turns one back).

## Step by step: wolves

1. In **Bestiary**, **New bestiary**. Keep the wolf: unfold its card and write `{{2d4}}` in its **Health**.
2. Make the leader: unfold **Wolf leader**; its **Variant of** is already `wolf`; write `{{2d4+2}}` in its **Health**.
3. In **Rules** or the tables, an effect `present.wolf: '{{1d4+2}}'` brings the pack.
4. **Try it**: after the effect, the trip's **Here** tab shows the wolves, each with its own health.

Bundled systems are read-only: **Duplicate** one to change it.
