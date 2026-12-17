# YAML reference

Click a definition's file (or a file in the pack page) to open the YAML editor. Problems are underlined at their line and listed below; click one to jump to it. Changes are saved as you type.

While you type, the editor suggests what fits (<kbd>Ctrl</kbd>+<kbd>Space</kbd> shows the suggestions anywhere): keys at the start of a line, `kind` and other fixed values, tables and generators after `table:` or `generator:`, and anything that rolls (tables, oracles, generators, decks) after `resolve:` (this pack's first), and inside one-line `when`, `unless`, `set` and `context` the names tables read or set, with their known values (`place.terrain: forest`, `time.season: winter`…), and inside `effects` the stats, party sheet values and items the system declares (`party.stats.fatigue`, `party.values.food`, `party.items.ration`). The same suggestions appear in the forms' condition and value boxes.

Every piece of syntax at a glance (values, dice, variables, conditions, `set`, `effects`, moments, steps, limits): [Syntax](../technical/09-syntax.md).

## A table

```yaml
kind: table
id: weather
name: Weather
roll: 1d6
modes: [roll-modes.advantage, roll-modes.disadvantage]
entries:
  - { id: clear, range: 1-3, result: Clear skies, set: { weather: clear } }
  - { id: rain, range: 4-5, result: Rain, set: { weather: rain } }
  - { id: storm, range: 6, result: Storm, table: table.storm-damage }
```

- `range` (`3`, `2-5`) or `weight` (without `roll`).
- `table` / `generator`: rolled after the entry; `'weather-{{time.season}}'` picks one by context.
- `set`: values the entry adds (other tables and the travel rules read them).
- `once: true` or `maxOccurrences: 3`, with `onExhausted: reroll | next | none`.
- `again: 2`: the table rolled twice more ("roll twice"), their texts as `{{result}}` (`result: 'Roll twice: {{result}}'`); `again: { times: 2, repeats: true }` lets a row come up twice.

## Dice

The full list, with variables and where context values come from: [Dice, variables and context](../oracle/08-dice-and-templates.md).

`2d6+1`, `d100`, `d%`, `d66`, `4dF`, `4d6kh3` (keep the highest 3), `2d20kl1` (keep the lowest). Context values go in braces: `1d6 + {{today.lostModifier}}`. Results can roll too: `'{{1d6}} wolves'`.

## Conditions

`when` keeps an entry only if the context matches:

```yaml
when: { place.terrain: forest } # equals
when: { place.terrain: [hills, mountains] } # one of
when: { place.danger: { gte: 4 }, time.season: { not: winter } }
when: { any: [{ trip.weather: storm }, { today.lost: true }] } # all / any / not
```

Comparisons: `eq`, `not`, `in`, `gt`, `gte`, `lt`, `lte`, `exists`. List values in the context (like a cell's tags) match when they contain the value. A value can be a variable or a roll, in quotes: `danger: { gt: '{{party.stats.stealth}}' }`, `party.stats.str: { gte: '{{1d20}}' }` (the same d20 for every entry of the roll; see [Conditions](../technical/08-conditions.md#variables-and-rolls)). The first entry that matches and fits the roll wins.

## Oracles, generators and decks

```yaml
kind: oracle
id: yes-no
inputs:
  odds: { label: Odds, options: [unlikely, even, likely], default: even }
roll: 1d6
variants:
  unlikely:
    { entries: [{ id: yes, range: 1-2, result: 'Yes' }, { id: no, range: 3-6, result: 'No' }] }
  even: { entries: […] }
  likely: { entries: […] }
---
kind: generator
id: npc
fields:
  role: { table: table.npc-role }
  age: { roll: 2d20+10 }
template: '{{role}}, {{age}} years old'
---
kind: deck
id: omens
reshuffle: when-empty
cards:
  - { id: crow, result: A crow, count: 2 }
  - { id: storm, result: A storm }
```

Several definitions go in one file separated by `---`, or as a list.
