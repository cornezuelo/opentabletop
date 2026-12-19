# Rolling again: a value spent to roll one of your rolls again

**Status: decided with the user 2026-11-28; Undo step and `reroll:` (with Core's Luck and the Grey Marches' Fortune) built 2026-12-17, as §8 says; the other systems' (Kal-Arath, Ker Nethalas, Ironsworn) built the same day, as §9 says; §6 replaces §2–§5 where they differ** (written 2026-11-28, on autopilot, for Kal-Arath's Fate Point; backlog: _Systems to finish_ → Kal-Arath (1)).

## 1. What the games ask for

| Game                                                                 | What it does                                                                                                       | What it costs                                                                    |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Kal-Arath                                                            | A Fate Point: once a session, roll **any one of your own rolls** again, the new one stands                         | the point (1, the Mystic 2; _Visión de la Providencia_ 1d6 more for the session) |
| Year Zero (Twilight 2000, Forbidden Lands, Alien…)                   | **Pushing**: roll again only the dice that didn't succeed                                                          | each 1 then rolled hurts (stress, damage, a round of ammunition)                 |
| Fate, Savage Worlds (bennies), Blades (devil's bargain is different) | a point spent to reroll, or to add after the roll                                                                  | the point                                                                        |
| Ironsworn                                                            | Burning momentum: not a reroll (the momentum replaces a die): another mechanism, noted apart                       | momentum reset                                                                   |
| Ironsworn's assets, Forge a Bond                                     | "Reroll any dice": the player picks **which dice** of the roll; Forge a Bond again after fulfilling a vow for them | what the asset says, or nothing                                                  |
| Ker Nethalas                                                         | Any check; a failed Thievery check at a lock or a trap; a failed Dodge check; the Growing Darkness rolls           | a use: once per Camp Rest, once per room… (counters on its sheet today)          |

So: a **declared way of rolling again**, with a **cost**, a **condition**, and _what_ is rolled again (the whole roll; later, only the dice that failed).

## 2. Proposal

A system declares its ways of rolling again in its travel rules, as it declares its actions:

```yaml
rerolls:
  fate:
    name: Punto de Destino
    description: Repite una de tus tiradas; vale la nueva.
    # Who may: a member of the party for whom this holds (they pay).
    when: { acting.values.destino: { gte: 1 } }
    # What it costs, as effects on whoever pays.
    effects: { acting.values.destino: -1 }
```

- **Only the last step's rolls**, as at a table: once the trip goes on, the roll stands. The trip keeps the step it last played (the state before it and the action), nothing more: no history, no undo.
- **One roll of it**: the step is played again from the state before it, with **every other roll of it given as it came** (the same mechanism that already replays an action's steps with the totals the player gave, `handOf` / `given`), and the one chosen rolled anew. What came after it in that step (a result's effects, a fight started) follows the new roll.
- **Who pays**: the member the roll was for (`acting`), if the condition holds for them; a roll of the party's (a check at dawn), any member for whom it holds, chosen if several.
- Rolled by your own dice (**Who rolls the dice**), the new roll waits for you like any other.
- The journal keeps both: _Urth spends a Fate Point: 5 → 9_.
- **Later, not now**: `dice: failed` (pushing: only the dice that didn't succeed, and what each 1 then costs), when Twilight 2000 is built, with a dice pool that counts successes.

## 3. In play

```
┌ Trip ─────────────────────────────────────────────────────────┐
│ Prueba de Fuerza · Urth   2d6 + 2 → [2][3] + 2 = 7  Fallo      │
│                                         [↻ Punto de Destino ▾] │
└───────────────────────────────────────────────────────────────┘
```

- Under the newest roll (the notable beat over the map, the trip panel's journal), a **↻** button named after the way (**↻ Punto de Destino**), shown only while some member can pay; with several ways or several rolls in the step, a menu.
- It asks first (it can't be undone): _Urth spends a Fate Point to roll 7 again?_
- The dice are thrown again on the table, and the step's lines are told anew.

## 4. The bundled packs

- **Core**: a _Luck_ value on its sheet (1), and _Luck_ as a way of rolling again (the smallest example).
- **The Grey Marches**: the Company's _Fortune_ (`party.values.fortune`), won at shrines and lost by omens; spent by anyone to roll again a check of the trip, as a whole-party way (`when` on the party, not a member).
- **Kal-Arath**: the Fate Point (1, the Mystic's +1 when abilities come), back to 1 at each new session of the campaign's journal (a moment `session.start`, new: the journal's session begun).

## 5. To decide

1. Only the last step (recommended), or any roll still in the journal of the day (needs replaying everything after it: no)?
2. The new moment `session.start` for "once per session", or the point given back by hand (recommended: the moment, since the journal already has sessions)?
3. Its form in Packs: **Rolling again** in the system's rules, as cards like actions (name, when, effects).

## 6. Decided (2026-11-28)

1. **The last step only**, on top of a general **Undo step**: a short stack of the trip's last steps (~20), each keeping what it changed of the world too (the campaign's clock, factions, the Oracle's decks, the journal's lines). **Undo step** (Ctrl+Z in a trip) asks first when the step changed the campaign's world. It's the player's, never a game's rule.
2. **No refill by itself**: having the point is what allows spending it (its `when`); it's given back by hand on the sheet or by a pack's effect. No `session.start`: a session of the app is no campaign's, nor a one-shot's, measure.
3. **No new kind nor form: an action.** Rolling again is an action like any other (name, description, `when`, `effects`, its form in Packs) with one new step:

```yaml
destino:
  name: Punto de Destino
  description: Repite una de tus tiradas; vale la nueva.
  when: { acting.values.destino: { gte: 1 } }
  do:
    - { reroll: last }
    - { effects: { acting.values.destino: -1 } }
```

- The action isn't itself the last step: `reroll: last` rewinds the step before it, plays it again with the roll chosen rolled anew (the others given as they came), then the action goes on (its cost).
- A step with several rolls: it asks which, as a parameter does.
- Later, `reroll: { dice: failed }` for Year Zero's pushing.
- Shown with the trip's actions, and as **↻ <action>** under the newest roll while one with a `reroll:` step is available.

Built in this order: the stack and **Undo step**, then `reroll:`.

## 7. Added (2026-12-17)

Next in the backlog, before Starforged. §6 rolls the whole roll again, and Ironsworn's assets let the player choose which dice, so `reroll:` also takes **which dice** are rolled again: all of them (as `reroll: last`), or those the player picks, the others kept as they came. Its syntax is to be settled when building it, so that Year Zero's pushing (`dice: failed`) is one more choice of the same key. Some ways hold only for some rolls (a failed one, a given check), so the action's `when` must be able to read the last roll: to check when building.

## 8. How `reroll:` is built (Claude's, 2026-12-17, built so)

Found while building **Undo step**, whose stack it goes on:

- **Syntax**: `reroll: last` (one roll of the last step, whole; asked which, if several) and `reroll: { dice: chosen }` (any dice of one check, picked by the player, the others kept). Year Zero's pushing is later one more value, `dice: failed`.
- **Which rolls it's good for**: the step's own `when` / `unless`, read with each roll of the last step as `roll.*` (its table, what it's for, its total, what its result set, whose it was). With none it holds for, the action isn't offered. So _a failed Thievery check at a lock_ needs no new key.
- **Who pays**: the member the roll was for, if the action's `when` holds for them; for a roll of nobody's, whoever acts. It takes no turn in a fight, and is offered after a foe's turn too.
- **It must be the action's first step.** What comes after it (its cost) is applied once the new roll is known, so a cost may depend on it; those steps can't stop the trip (no `ask`, `pause`, `time` or moving).
- **Rolled a second time**: the step is played from the same start with every cost spent on it so far, not from the first reroll.
- **The computer's rolls as they came**: a step's randomness is recorded roll by roll (the Oracle's, the weather's, discovery's and the world's), and given back for all but those rolled again. Where the new roll leads to another result, what's rolled from there is new.
- **The player's own rolls** (**Who rolls the dice**): those of the check rolled again are asked for anew; the totals given for the others stay. A total given by hand has no dice to pick from, so it's rolled again whole.

## 10. Steps before `reroll:` (built 2026-12-19, on autopilot)

Starforged's assets roll again _and add_ (Tech's +2, Diplomat II's +2, Expanded Hold II's +cargo, Looper III's +1, Tech II's wits instead of integrity), which a price paid after the new roll can't do. So `reroll:` no longer has to be first: the steps before it (only `effects`, `set`, `say`, as after it) are what it gives the roll played again, done by the host before it plays the step again (`rolledAgain` with `before`, the engine's `part: 'before'`), every earlier reroll's given again too; a `say` among them is told before the step, else nothing of theirs is journaled. Core's _Heave_ and the Grey Marches' _Look again_ show it.

## 9. The other systems (built 2026-12-17)

What their ways asked of `reroll:` (all generic, in `roll.*` and the step):

- **Each roll once**: `roll.again`, how many times a roll was rolled again already in its step, by any way (Kal-Arath's Golden Enlightenment, Ker Nethalas' magic, Ironsworn's assets).
- **What the roll was**: `roll.tags` (its table's: Ker Nethalas' _any check_ is `roll.tags: check`), `roll.entry` (the row it came out on: a lock that `broke`), `roll.field` (a generator's field: an attack's `def`, its defence), and what a generator's tables set in `roll.result` (Ker Nethalas' `dodged`, Ironsworn's move, `mov`).
- **Whose**: a generator's roll whose field says whose it is (`by:`) is that one's (`roll.who`): the defence rolled against a creature's attack is the PC's, not the creature's.
- **Several rolls of one check at once**: `dice: chosen` picks dice of any of a check's rolls (Ironsworn's action die and challenge dice, each a roll of its own), shown together under the roll; `RollAgain.with`, the `ROLLED_AGAIN` line's `also`.
- **Kal-Arath**: the Fate Point (one's own rolls, never Cursed) and Golden Enlightenment (any roll, once each).
- **Ker Nethalas**: magic worn (any check once per Camp Rest; a lock, a trap; a Dodge once per room; the Growing Darkness, once each), Divine Guidance (an Event, once per Rest), Precision Striker (a Critical's damage). Thrill Seeker's second roll, the result chosen, isn't rolling again (the first may be kept): by hand. Magic that says _once per door_ is played as once each roll (to review).
- **Ironsworn**: the assets' `repite-*` tags (by move; once per fight; one time only, spending a value given by hand; after a miss; as you Turn the Tide) and Forge a Bond's; whether the fiction fits is the player's.
