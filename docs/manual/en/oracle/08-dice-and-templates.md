# Dice, variables and context

This page lists everything you can write in a table's dice, its texts and its conditions, and where the values come from. Nothing else is needed: there is no JSON to open and no list of variables to declare — a table reads whatever its context holds when it's rolled.

## Dice

Dice go in a table's or oracle's **roll** (Dice in the form), in generator fields with **Dice**, and inside texts as `{{…}}`.

| Write                        | Means                                                                                                                                                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `1d6`, `3d8`                 | Roll N dice of M sides and add them (`NdM`).                                                                                                                                                             |
| `d20`                        | One die (`dM` is `1dM`).                                                                                                                                                                                 |
| `d100`, `d%`                 | Percentile: 1 to 100.                                                                                                                                                                                    |
| `d66`                        | Two d6 read as tens and units: 11, 12 … 16, 21 … 66 (36 results, typical of old-school tables). Ranges look like `11-16`.                                                                                |
| `4dF`                        | Fudge/Fate dice: each gives −1, 0 or +1, so `4dF` goes from −4 to +4.                                                                                                                                    |
| `2d6+1`, `1d20-2`, `1d6+1d4` | Add or subtract constants and other dice.                                                                                                                                                                |
| `4d6kh3`                     | Roll 4d6 and **keep the highest** 3 (`kh`).                                                                                                                                                              |
| `2d20kl1`                    | Roll 2d20 and **keep the lowest** 1 (`kl`).                                                                                                                                                              |
| `1d6!`, `2d10!`              | **Exploding** dice: a die showing its highest face is rolled again and added, again and again (`6`, `6`, `2` is 14).                                                                                     |
| `1d6!1`, `3d6!2kh2`          | Exploding at most that many times per die: `1d6!1` is 1 to 5, or a 6 and one more d6 (7 to 12).                                                                                                          |
| `1d6 + {{place.danger}}`     | Add a value from the context (see below). If it's missing it counts as 0; a number written as text (an action's choice `'2'`) is that number; if it isn't a number, the roll fails with a clear message. |
| `2d(dice.feat)kh1`           | Dice of a pack's own, by their kind and id in brackets: faces counting what the pack says, with marks ([Dice](../packs/16-dice.md)).                                                                     |

**Roll modes** (advantage, disadvantage… whatever the system declares, see [Kinds of definition](../technical/07-kinds.md#roll-modes)) roll the whole expression several times and keep the highest, lowest or middle total, add a die and keep the best ones, or read a percentile die either way round (a `73` as `37`). The result card shows every die, with discarded ones crossed out, and each roll of an exploding die (`6+6+2`).

## Without dice: weights

A table with no dice (its **Dice** left empty, no `roll:` in YAML) picks an entry by **weight** instead of by range: each entry has a `weight` (1 if it says none), and its chance is its weight out of the sum of all the weights. Weights are relative: only how they compare matters.

```yaml
kind: table
id: npc-roles
entries:
  - { id: pedlar, weight: 2, result: pedlar } # 2 of 6: one time in three
  - { id: pilgrim, weight: 3, result: pilgrim } # 3 of 6: half the time
  - { id: witch, weight: 1, result: hedge-witch } # 1 of 6
```

Use weights when no die fits the odds you want, or to make some results rarer without renumbering ranges. With no weights at all, every entry is equally likely (the Grey Marches' _Ruins_). Entries that a condition (`when`) leaves out don't count, so the others share their chance. A table uses either dice and ranges or weights, not both; roll modes need dice. In the Grey Marches, _Roles_ and _Summer in the Marches_ use weights.

## Variables in texts

`{{…}}` holds a **variable** (`{{time.season}}`: the value with that name) or a **roll** (`{{2d6}}`: dice). Texts (results, generator templates, card texts) can include them:

| Write             | Shows                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `{{2d6}}`         | A roll, right there: `'{{2d6}} wolves'` → "7 wolves".                                                                                 |
| `{{time.season}}` | A variable: a context value.                                                                                                          |
| `{{npc.role}}`    | A part of a value (a generator's field holds its table's values).                                                                     |
| `{{result}}`      | In an entry with **then roll**: the text of the table it rolled, e.g. `'Bandits — they are {{result}}'` with `table: table.reaction`. |
| `{{roll}}`        | In a table's entries: the total of the table's own **Roll**, e.g. `'You rolled {{roll}}'`.                                            |
| `{{field}}`       | In a generator's template: a field's value (its text, if it came from a table).                                                       |

The same texts can be styled, a result in red or in bold (`'[{{2d6}} wolves]{red}'`, `'A rumour: _{{result}}_'`): see [Styled texts](../technical/09-syntax.md#styled-texts).

A missing value shows as nothing. Variables never run code: they only look values up, roll dice and do arithmetic (`'{{place.danger * 2 + 1d6}}'`, `'{{floor(party.stats.mouths / 2)}}'`: [Syntax](../technical/09-syntax.md#variables)). A value that is a whole `'{{…}}'` (`count: '{{2d6}}'`) keeps what it reads: a number stays a number.

Table and generator references can use variables too: `table: 'weather-{{time.season}}'` rolls `weather-spring`, `weather-autumn`… depending on the season.

## Variables and rolls in conditions

Conditions compare with a variable or a roll the same way: `when: { place.danger: { gt: '{{party.stats.stealth}}' } }`, or a roll-under against a stat:

```yaml
kind: table
id: climb-the-wall
entries:
  - { id: up, result: You climb it, when: { party.stats.str: { gte: '{{1d20}}' } } }
  - { id: fall, result: You fall, unless: { party.stats.str: { gte: '{{1d20}}' } } }
```

In one roll of the table, the same dice are the same roll everywhere, so exactly one of the two entries comes up, and the result card shows the d20. More in [Conditions](../technical/08-conditions.md#variables-and-rolls).

A table with a **Roll** of its own gives its entries the total as `roll`: their conditions can compare with it, and their texts, `set` and changes can show or use it. The roll is made first, then the entries are chosen by their conditions and ranges:

```yaml
kind: table
id: pick-the-lock
roll: 1d6
entries:
  - id: open
    range: 1-6
    when: { party.stats.dex: { gte: '{{roll}}' } }
    result: 'A {{roll}}, at or under your Dexterity: it clicks open'
  - { id: stuck, range: 1-6, result: 'A {{roll}}: it won’t budge' }
```

Both entries cover every total; the first whose condition holds comes up. The Grey Marches' _Fishing_ works like this.

Its entries also read what its **dice show**, as `dice.*`: `dice.doubles` holds when two of the dice kept show the same face (a `4` and a `4` on `2d6`) or a percentile die's tens and units match (`33`, `100` read as `00`), and `dice.faces` is the list of the dice kept. With [dice of their own](../packs/16-dice.md), `dice.marks.<mark>` is how many of the dice kept show a mark (`dice.marks.star: { gte: 2 }`). A made-up example, a critical on doubles:

```yaml
kind: table
id: swing-the-axe
roll: 2d6
entries:
  - {
      id: critical,
      range: 2-12,
      when: { dice.doubles: true },
      result: 'Doubles ({{dice.faces}}): a mighty blow',
    }
  - { id: hit, range: 8-12, result: 'A {{roll}}: a hit' }
  - { id: miss, range: 2-7, result: 'A {{roll}}: a miss' }
```

Core's _Against the odds_ rolls under a chance in a hundred with doubles for more; the Grey Marches' hoard finds a hidden cache on doubles.

## Rolled against a number

Most checks are a roll against one number: a d6 at or under a skill, 2d6 to meet or beat 8, a d100 under a chance. A table says so with **Against** (`against:`): how its total is compared, and with what.

- `lte` — at or under it (a roll-under); `lt` — under it
- `gte` — at or over it (meet or beat); `gt` — over it

The number may be written out (`against: { gte: 8 }`) or read when rolled (`against: { lte: '{{party.stats.dex}}' }`, `'{{party.stats.dex + 2}}'` with a modifier). Then:

- **Whoever rolls is told what it needs**: the dice table says _You need 4 or less_ before the dice are thrown, and _Success_ or _Failure_ as they stop; a roll of yours waiting in a trip says it too, and the result card and the journal say how it went (_Against 4: Success_).
- **The entries read how it went**, and need no **Range**: `against.success` (`true` when it made it), `against.margin` (by how much: how far under the number a roll-under was, or over it a roll to beat; negative when it failed) and `against.target` (the number, read). An entry without a range takes any total; one with a range still needs its total (a fumble on `2-4`).

```yaml
kind: table
id: pick-the-lock-against
roll: 1d6
against: { lte: '{{party.stats.dex}}' }
entries:
  - id: deftly
    when: { against.margin: { gte: 2 } }
    result: 'A {{roll}} against {{against.target}}: it clicks open at once'
  - id: open
    when: { against.success: true }
    result: 'A {{roll}} against {{against.target}}: it clicks open'
  - { id: stuck, result: 'A {{roll}}: it won’t budge' }
```

The first entry whose condition holds comes up: by 2 or more, _at once_; made, _it clicks open_; otherwise _it won’t budge_. Core's _Against the odds_ rolls under a chance this way, the Grey Marches' _Scouting ahead_ under the skill chosen and their locks to meet or beat 7 and the lock.

## Chosen, not rolled

Some moments of a roll are a choice, not chance: as a foe attacks, the one it attacks chooses how to defend (dodge, parry, a shield spell that costs something). A table marked **Chosen, not rolled** (`choose:`) is chosen by the player instead of rolled: in the middle of whatever rolls it, the entries whose **Only if** holds are offered, each with its **Result** as its name, and nothing of the roll happens until one is chosen. The entry chosen plays as a rolled one would: what it **Sets**, its effects (a cost paid as it's chosen), the table it leads to.

- **Who chooses** (`by:`): whose choice it is, read when it's asked (`'{{encounter.target}}'`, the one a foe's turn goes for). One of the party (or none written) is the player's; a foe or an ally present chooses by the computer.
- **Score** (`score:`): a value each entry **Sets**, worked out as it's asked and shown beside each choice (the number it defends with); the computer takes the highest. Without it, the computer takes the first entry that holds.
- With one entry that holds, nothing is asked: it's that one. With **The computer makes my choices** (**Preferences**), or where nobody is asked (rolled in the Oracle), the computer chooses.

```yaml
kind: table
id: meet-the-blow
name: How do you meet the blow?
choose: { by: '{{encounter.target}}', score: guard }
entries:
  - id: take
    result: Take it
    set: { guard: '{{characters[encounter.target].values.guard}}' }
  # Once a round: a value of the sheet counts it, set back to 0 as each round begins.
  - id: duck
    result: 'Duck: +1 guard, once a round'
    when: { 'characters[encounter.target].values.ducked': 0 }
    set: { guard: '{{characters[encounter.target].values.guard + 1}}' }
    effects: { 'characters[encounter.target].values.ducked': 1 }
```

A table or generator that leads to it reads what the entry chosen set: a generator's field (`react: { table: table.meet-the-blow }`) as `react.guard`, an entry's text (`'A blow: {{harm}} harm'`) by its name. Core's _How do you take the blow?_ is this table; the Grey Marches' _Meeting the blow_ turns harm aside, each reaction in a round less than the one before. How it's asked while playing: [Rolling yourself](../travel/02-playing.md#rolling-yourself).

## Where context values come from

When a definition is rolled it receives a **context**: a set of named values. They come from, in order:

1. **What you type** in the roll panel's **Context** box (the Oracle app lists the values a definition reads, with suggestions taken from its conditions).
2. **Map**, when you roll from its Oracle panel or a trip: `hex`, `terrain`, `water`, `tags`, `name`, `region`, the fields of the region and the cell, the icon (`icon.*`) and the selected token (`token.*`); during a trip, `season`, `weather`, `mode`, `day`, the party stats, today's values (`weather`, `…Modifier`, `…Impossible` set earlier the same day) and `edges` (the road or river being followed).
3. **The bindings** of a travel system: `context: { … }` adds fixed values for one check.
4. **Inside the roll itself**:
   - An oracle's **input** is a value with its name (`odds: even`).
   - An entry's **set** values are passed to the table it rolls next (**then roll**), and become values of the result.
   - A generator's **fields** are rolled in order, and each one sees the ones before it; a field's `context: { … }` adds values just for that field.

Conditions (`when`) read the same context, and so do variables. See [YAML reference](../packs/24-yaml-reference.md#conditions) for their syntax.

## Putting it together

```yaml
kind: generator
id: encounter
name: Encounter
fields:
  who: { table: table.wilderness-creatures } # reads terrain, season… from the context
  mood: { table: table.reaction, context: { bonus: 1 } }
  count: { roll: '1d6 + {{place.danger}}' } # a cell's field from the Map app
template: '{{count}} × {{who}}, {{mood}}'
```

Rolled in a forest cell with `danger: 2`, this could give "5 × wolves, curious".
