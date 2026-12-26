# The road as a stage

A proposal for how a trip's steps are told, after the fight became a stage ([fight-stage.md](fight-stage.md)) and the player's rolls a throw on the table ([dice.md](dice.md)). **Decided with the author (2026-12-26): the road in Play itself (§4b), the panel and the pauses as in §4c, built in the order of §5.** The first mockup, a stage over the map (§4), was set aside for it.

The ask (author, 2026-12-26): "igual que ahora ya se hacen las tiradas y combates más «in your face», ¿no deberíamos quizá hacer que el ir viajando sea así también (dialog que vaya contando de manera clara, y pida tiradas si las tiras tú, con sensación de viaje y saber lo que va pasando en el mismo)?"

## 1. What there is today

- **A march is told a place at a time** (travel-ui's `pace`, **A march is told** in Options): the token and its trail follow the telling on the map, and the trip's panel says _Telling the march…_ with **Tell it all**. What's told goes into the journal, in the panel.
- **An important moment** is a card: over the map under the strip (Map), or at the top of the trip's panel (Travel, scenes). It's seen, but small and at the side.
- **A roll that is the player's** waits as a box inside the panel (`YourRoll`); only **Roll** opens the dice table in the middle of the screen.
- **The fight**, instead, is a stage over everything: the turn in the centre (why it's rolled, the dice, what it did, **Next**), the fight's whole log in a column.

So three days on the road, with a toll, an omen and the weather, are still read in a column some 370 px wide, which is what the fight stopped doing. And the backlog's _Map's journal while playing_ (what just happened folded in a strip, no short history, the Journal tab hidden) is the same problem seen from Map.

## 2. Proposal

A step that takes time opens **the road**: a stage over everything, like the fight's, that tells that step from its start to its end and closes.

- **Top band: time passing.** The step's name and where it goes (_March · towards …, on foot_); **the day as a bar**: today and tomorrow, the hours spent as segments, one per place, coloured as that place's terrain is drawn, and a mark where the time is now, moving as the step is told; the weather (in words, translated), the place, today's march against its limit. **Pace**, **Tell it all** and **See the map** (the fight's _See behind_) at its right end.
- **The view: the part of the map the step crosses**, the map's own drawing (its style, fog, tokens), following the token as it moves, the way ahead dashed and the trail behind. Darker at night (by the calendar's time). Travel (no map) shows the way's line advancing instead; a scene, its place.
- **Over the view, at its foot: what happens now**, the fight's turn in the centre again:
  - a place entered is one line (_You enter the forest, road · 2 h_) that goes on by itself at the chosen pace;
  - an important moment is a card that waits: its title, the dice, the story, the changes as chips, **Why** folded, **Continue**;
  - a roll that is yours says **why it's rolled** first (_every forest cell checks for an encounter: on a 1, something comes your way_), then **Roll** (thrown on the stage itself) or **Let the computer roll**; its result in one sentence, and the step goes on by itself after a moment (**Go on** to hurry it), unless what came of it is important.
- **At the view's foot: the party at a glance**: each character's main value as a bar (`CharacterGlance`), the party sheet's values as the strip shows them today; a value the step changes flashes, with its difference.
- **Right: the trip's log**, a column like the fight's: by day, oldest first and scrolled to the newest, important moments marked, the rolls that were yours marked too, each line's dice small; **The whole journal** opens the Journal.
- **The step's end: what it came to.** _Today's march ends in the hills_: places, hours and every change summed up as chips, **Why** folded (_today's march is 8 h and you've walked them_), and the actions that can come next (the system's, as its buttons) beside **Back to the map**.
- **A fight met on the way** hands the stage over to the fight's, and the road takes it back when the fight ends.
- **Camping, resting, waiting long** are told the same way: eating, the night and its checks, the new day and its weather.

Underneath nothing changes: a step is still one action for the session; the road tells what `pace` already tells, the moments and their importance (`beatsOf`, `notable`), the rolls that are the player's (`CHECK_YOURS`), the dice (`DiceTray`, `DiceThrow`). It's presentation.

**Shared, not copied** (principle 1): the stage's shell (the layer, `portal`, see behind, the top band, the log column) and the centre (a moment with its dice and changes, a roll that's yours) come out of `FightPanel` into travel-ui pieces both stages use. The view is a slot the host fills: Map with the map itself, Travel with the way's line.

**In Map, the view is the map itself**: the stage leaves a window where the real map shows through, undimmed, its camera driven to follow the told token, rather than drawing the map a second time. The map's renderer, style, fog and tokens are reused as they are, and nothing on the map can disagree with the stage.

## 3. Decided (2026-12-26)

1. **It covers the map, and shows what matters of it** (author: "si tapara el mapa, quizá se puede renderizar una vista de lo que importa del mapa que vaya a avanzar… si no, no va a quedar muy integrado con el resto de cosas"): a stage over everything, with the view of the map the step crosses inside it.
2. **What opens it**: the steps that take time or roll something; a step with nothing of that (waiting an hour) goes on as today, without opening it.
3. **The pace**: places go by at the chosen pace; it stops only on the player's rolls and on important moments.

After the first mockup (author: "está bastante guay"):

4. **Night falls on the map in play too**, not only on the stage: the map darkens with the time of day while a trip is played (author: "el efecto de anochecer lo metería en el mapa normal también").
5. **A roll of the player's uses what exists**: the moment says why it's rolled and offers **Roll**, which opens today's dice table (`DiceThrow`, `YourRoll`), nothing new drawn (author: "las tiradas que sean aprovechando las interfaces que ya tenemos").
6. **What the party at a glance shows is the sheets'**: each sheet's `main` (the Company's morale, a character's health) and its `glance` (more values under it), as `CharacterGlance` draws them today; the system decides, the mockup's morale, fatigue and rations were the Grey Marches' as an example (they'd add `glance: [fatigue, fodder]` to the Company's sheet).
7. **If the step's end offers what comes next, it all lives in Play** (author: "si vamos a ir ofreciendo las siguientes acciones en el resumen, quizá sí que habría que pensar en un diseño que ya aproveche el mapa que tenemos y lo que sale en la barra derecha e integrarlo todo ahí"): a second mockup, §4b, to choose between the two.
8. **The road lives in Play itself** (§4b chosen, author: "sip"), with two things to settle before building (§4c): Play's right panel is too crowded today for the journal to read well, and how the trip's pauses fit what's told.

## 4. Mockup and questions to review

A mockup (HTML, played by itself: a march of four places with a toll, an encounter roll of the player's and an omen; then a camp, the night's roll and the new day) was shown to the author. Questions it raises, each with Claude's recommendation:

1. **The step's end offers the next actions** (the system's buttons for what can be done now, e.g. camp) beside **Back to the map**: yes, it saves going back to the panel for the obvious next step.
2. **A roll of the player's is thrown on the stage**, over the view (the dice table's cloth there), not in a second dialog on top.
3. **The result of a roll of the player's that isn't important goes on by itself** after a moment, with **Go on**; an important one waits.
4. **The day's bar** shows today and tomorrow; its light and dark come from the calendar's parts of the day when it declares them, plain otherwise.
5. **The view in Map is the real map through a window** of the stage (§2), not a second drawing.

## 4b. The second mockup: the road in Play itself

No layer over the map: Map's **Play** becomes the place where a step is told.

- **The map is the view**: the real map, its camera following the token while a step is told, night falling on it.
- **The strip over the map** is the day's bar (time, weather, place, today's march), with **Pace** and **Tell it all** while a step is told.
- **What happens now** is the card at the map's foot (today's important moment card, grown): a place entered in one line, an important moment with its dice and **Continue**, a roll that's yours with why and **Roll** (today's dice table).
- **The Play panel, at the right, in three parts**: the party at a glance (each sheet's `main` and `glance`), what you can do (the groups of buttons, greyed while a step is told with what's going on under them), and the journal, always open, filling the rest, newest at the bottom.
- **The step's end** is a card on the map summing it up; what comes next is the panel's buttons, outlined for a moment (_And now?_), so nothing is offered twice.
- **The fight** keeps its stage over everything.
- **Travel** (no map) the same: the way's line where the map is, the same panel.

It also answers _Map's journal while playing_ (the journal always in sight) without a layer; the first mockup's stage would be needed only for the fight.

## 4c. To settle (2026-12-26)

1. **The panel, uncluttered, nothing taken away** (agreed with the author, 2026-12-26: "dale caña", after asking whether options were being removed: none is). Today, above its four tabs, it stacks the trip's status, the important moment, the telling, the checks and questions waiting, the actions with the fight's and the way on's buttons, why one is greyed, the way of moving and **Undo**, the party at a glance and the last moments. The status goes to the strip over the map; the moment, the telling, the player's rolls and what waits to the card at the map's foot; the last moments are the journal's. Above the tabs stay only **the party at a glance** and **what you can do** (the way of moving and **Undo** small in its head). **The four tabs stay as they are** (Journal with its filters, search and export; Party; Here; Options), **Journal first and open by default**, with most of the panel's height.
2. **Pauses stay a mechanism, not a look** (agreed with the author, 2026-12-26: "ok"). A pause (`pause:` on a check or a step, `ask:`, a roll that's yours, a fight starting) stops the engine: the rest of the step isn't worked out until the player goes on, so what's done meanwhile (a choice, a sheet changed by hand, an oracle rolled) counts for what follows. Holding on an important moment while telling is only the telling waiting: the step is already worked out. Both look the same (the card at the map's foot with **Continue**), but during a pause the party's sheets, the oracle and the journal stay usable, the actions don't. Three choices that overlap today (**Skip pauses**, **Stop at every important moment**, the pace's _instant_) could become one, _how much stops_: only what needs you (questions, your rolls, fights) / also pauses and important moments (the default) / every moment. And a `pause:` written only to make the player look (with nothing to do meanwhile) would be `notable` instead: our packs reviewed.

## 5. Order proposed

1. ✅ (2026-12-26: time's `light` on a part of the day, `lightAt` / `lightOf` / `saysLight`; ui-kit's `NightShade`, the theme's `--night`, `--night-sky`, `--daylight`; travel-ui's `lightNow`, `dayBarOf` and `DayBar` in the strip, from last evening to tomorrow; Map's `PlayNight`; Packs' **Light**; Core's, the Grey Marches' and Kal-Arath's calendars; `time.test.ts`, `dayBar.test.ts`, Map's `night.test.ts`; manual en/es: Calendar, Kinds, Play, Core, the Grey Marches) **Night on the map in play**, and Map's strip as the day's bar (time, weather, place, today's march).
2. ✅ (2026-12-26: travel-ui's `momentSlot` / `momentHost`, the trip panel's "now" moved into the host's card when it keeps one, `StepEnd` and `stepEndOf`, telling stops every hour and the clock moved on an hour at a time between lines (`TOLD_EVERY`, `HOUR_MS`), ui-kit's `portal` into a target; Map's `MomentSlot` and the renderer's `followParty`; `pace.test.ts`, `stepEnd.test.ts`, Map's and Travel's pace tests; manual en/es: Play, Playing a trip) **The card at the map's foot**: the telling (a place a line), important moments, the player's rolls (why, then today's dice table), the checks and questions waiting, the step's end summed up; the map's camera following the told token.
3. ✅ (2026-12-26: the trip panel's pinned part reordered, its actions' head with the way of moving and a compact `UndoStep`; the journal's search, level and ⤓ export in one line; manual en/es: Play, Playing a trip) **The panel**: only the party at a glance and the actions above the tabs, the way of moving and **Undo** in the actions' head, Journal first and open by default.
4. ✅ (2026-12-26: travel-ui's `STOPS` and Options' **How much stops**, writing the trip's `skipPauses` and this browser's stop at every moment; the pace keeps **At once**, as the mockup did; our packs' `pause:` reviewed: Core's despair and the twist to think over, the Marches' shrine, landmark, Saltmere, the Wyrm's wood, the encounters, the barrow-dead heard and the mutiny all ask for a choice, a description or someone to deal with, so none became `notable`; Map's `stops.test.ts`; manual en/es: Playing a trip, Play, World, What reacts to what) **How much stops**: one choice in Options in place of **Skip pauses**, **Stop at every important moment** and the instant pace; our packs' `pause:` written only to be looked at turned into `notable`.
5. ✅ (2026-12-26: from a mockup agreed with the author; travel-ui's `PlayView`, `WayLine`, `wayCells`, `ScenePlace`, `paletteColor`; Travel's way folded under it as **Edit the way**; a scene's strip with the day's bar; `way.test.ts`, `terrains.test.ts`, `trips.test.ts`, Travel's `way-line.test.ts`; manual en/es: Playing a trip, Campaign, Editing (Oracle)) **Travel** (the way's line where the map is) and **Campaign's scenes**, the same pieces.

Each with its manual pages (Playing a trip, Play, Options' **A march is told**), en/es, the Grey Marches and Core played through it, and screenshots agreed with the author.
