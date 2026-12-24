# Dice

Some games roll dice with faces of their own: a twelve-sided die with an eye and a rune instead of an 11 and a 12, a six-sided die whose 6 carries a sign, knucklebones with a moon and a sun. The **Dice** tab shows the dice of the packs the system brings (`kind: dice`): its own, and read-only another pack's it brings. **New die** adds one to its own pack, a six-sided die whose 6 is a star to start from. The YAML: [Dice of their own](../technical/07-kinds.md#dice-of-their-own).

A die has its **Name**, how many **Faces** (2 to 100, numbered from 1) and, in **Faces that differ**, a row for each face that isn't just its number:

- **Counts**: what the face adds to the total; empty, its number. A face counting `0` adds nothing. Keeping the highest or lowest goes by it.
- **Marks**: words a table reads, `star` read as `dice.marks.star`: how many of the dice kept show it.
- **Drawn**: what the face shows instead of its number, a short text or a symbol (`★`).
- **Name**: the face in words (_the star_), said where you pick it.

Under them, **Its faces** draws every face as the dice tray will.

## Rolling them

A roll names the die in brackets after the `d`, by its kind and id: `1d(dice.fortune)`, `3d(dice.fortune)`, `2d(dice.fortune)kh1` (two, the one that counts most kept), mixed with any other dice and numbers (`1d(dice.feat) + 3d6`). Another pack's goes with its pack in front: `d(my-pack/dice.fortune)`. A value may name the die (`d(dice.{{today.die}})`, the value holding a die's id): an action that sets `die` to `fortune-weary` while a character is weary throws those dice instead. Tables, oracles and generators roll them, in their `roll`, a generator's fields and texts (`{{1d(dice.fortune)}}`); effects and steps of a trip don't yet.

A table reads their total as `roll`, and how many of each mark the dice kept show as `dice.marks.<mark>`. If a die's 6 is marked `star`, an entry with `when: { dice.marks.star: { gte: 2 } }` comes when two dice kept show a star, whatever the total. A mark no die shows reads as nothing (not `1`). Entries that read only marks still need a range when the table has dice (`range: 1-6`), or a number it's rolled against (`against:`).

A [roll mode](15-roll-modes.md) with **Extra dice** adds one of the roll's first dice and keeps by what the faces count: a favoured roll that takes a second feat die and keeps the better.

## On the table and at your own

The dice tray draws them as the real die with as many faces (a d12 as a d12), showing what's drawn on each face, its faces with marks lit. When you roll your own dice (**Who rolls the dice**, in Preferences), **Roll** throws them on screen; **⋯ → I rolled my own dice…** asks for **each die's face**, not a total, because a total can't say what they showed: pick each one (with a roll mode's extra dice among them; those it doesn't keep are left out as on screen).

Core's _A twist of fate_ rolls its fate die (a ✕ snag, a ★ boon); the Grey Marches' _Cast the bones_ throws three knucklebones at a shrine ([The Grey Marches](../bundled/02-grey-marches.md)).
