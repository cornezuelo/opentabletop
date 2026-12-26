# On a phone

A first review of every app on a phone's screen (390 × 844, touch), and a proposal to agree before any code (backlog: _Responsive on a phone_). **Decided with the user 2026-12-02** (§4); being built (§5).

## 1. What a phone shows today

Screenshots of the built apps, each landing page and the screens of play (an example map in Edit and Play with a trip going on, a trip in Travel, a table in the Oracle, a new character, a campaign, a system in Packs).

**One cause behind most of it: the shared shell.** `AppShell` (ui-kit), below 800 px, puts the list, the main view and the help column one under the other in a single column. So:

- **The view is under the list.** Choosing a system in Travel, a table in the Oracle or a character leaves the screen where it was: what was chosen opens far below, under the whole list, and nothing says so. Back to the list is scrolling up again.
- **The page is wider than the screen** in Characters, Campaign, Packs, Travel's trip and Notes (474 to 627 px on a 390 px screen): the column is `1fr`, which grows to the widest thing inside it (a form's two columns, the way's table, a row of buttons), so everything is cut on the right and the page slides sideways.
- **The help column** (the manual, an InfoTip's explanation) is at the very bottom, under everything: a tap on a dotted label shows its text where nobody sees it.

**The top bar** carries everything a desktop has (app, apps, the campaign played, undo and redo, New, Packs ↗, shortcuts, preferences, help): the campaign's name is cut (_Jugando: Th_), the Oracle's bar breaks into two rows, Packs' and Characters' run off the screen. The keyboard shortcuts' button means nothing on a phone.

**Map** has its own layout:

- The tools' column (57 px) stays on the left in Play too, the map takes what's left between the bar and the Play panel, a third of the screen, and the Play panel is a fixed half below it; the map isn't the protagonist.
- The toasts (_Se han añadido a Notas…_, _Este mapa está en la campaña…_) cover the middle of the screen and the Play panel's buttons.
- With nothing open, the welcome card (Nuevo mapa, examples) is a floating card over the map with a scroll of its own.

**Forms and tables** are written for a wide screen: two columns of fields (a system's **Sus partes**), a table of rows with three columns (Travel's way), rows of buttons; on a phone they're cut, never folded into one column.

**Smaller things:** pack syntax and file names shown to the player (`core/against-the-odds`, `oracles.yaml`, **Enseña** with code: already in the UI review); the Oracle's list and the history each with a scroll of their own, three scrolls in one screen; touch targets of 24–28 px (the tree's arrows, InfoTip labels, ✕ buttons).

**What works:** text is readable (16 px), the theme holds, Manual and Notes read well (one column already), the trip's actions are buttons that wrap, native selects are what a phone does best.

## 2. Proposal

**What a phone is for**, to decide where the effort goes: **playing and reading** (Map's Play, Travel, the Oracle's rolls, a character's sheet, Campaign's day and log, Notes, the Manual) must be good on a phone; **making** (Map's Edit, Packs' forms, the YAML editor) must work, nothing cut or out of reach, but stays a desktop's job.

### 2.1 The shell (ui-kit, every app at once)

Below 700 px, **one pane at a time**, as phone apps do:

```
 ┌──────────────────────────────┐      ┌──────────────────────────────┐
 │ ◉ Oráculo        ⚑ Marches ⋯ │      │ ‹ Oráculo        ⚑ Marches ⋯ │
 ├──────────────────────────────┤      ├──────────────────────────────┤
 │ 🔍 Buscar tablas…            │ tap  │ Contra pronóstico          ☆ │
 │ ▾ Core                       │ ───▶ │ Tira por debajo de una…      │
 │   T ¿Un lugar?               │      │                              │
 │   T Acción                   │      │      ┌──────────────────┐    │
 │   T Contra pronóstico        │      │      │   the dice table  │    │
 │   …                          │      │      └──────────────────┘    │
 │ ▾ The Grey Marches           │      │                              │
 │   …                          │      │ [        Tirar          ]    │
 └──────────────────────────────┘      └──────────────────────────────┘
        the list                              the view (‹ back)
```

- **The list or the view**, never both: choosing something opens its view full screen; **‹** in the bar goes back to the list (and the phone's back gesture, by the URL's hash, which every app already keeps). An app whose view is one thing (Manual's page, Notes' page) works the same.
- **The bar in one row:** the app's icon and name (‹ in a view), the campaign as a short chip (its initial and name, cut with …, the menu as today), and **⋯** holding the rest (undo, redo, New, the app's own buttons, preferences, help, the other apps). No shortcuts' button on a touch screen.
- **Help as a sheet:** the help column (the manual, an InfoTip's text) slides up from the bottom over the view, about two thirds of the screen, closed by swiping down or ✕. A tap on a dotted label shows it there.
- **Never wider than the screen:** the columns `minmax(0, 1fr)`, so a wide thing scrolls inside its own box (a table) instead of pushing the page.
- **Toasts** at the top, narrow, one at a time, gone sooner; never over the bottom where the buttons are.
- **Touch targets** of 44 px at least on a touch screen (`@media (pointer: coarse)`), in the theme: buttons, the tree's rows, ✕, InfoTip labels.

### 2.2 Map: the map first

```
 ┌──────────────────────────────┐
 │ ◉ Mapa  Grey Marches  [Jugar]⋯│  ← Editar/Jugar as one toggle
 ├──────────────────────────────┤
 │ Día 1 · 06:00 · primavera    │  ← the strip, as today
 │ En Ashford (0608)            │
 │                              │
 │           the map            │  ← full width and height:
 │      (drag to pan, pinch     │     pinch to zoom, drag to pan,
 │        to zoom, tap a cell)  │     tap a cell
 │                              │
 │                        [⊕][⊡]│
 ├──────────────────────────────┤
 │ ═══                          │  ← the Play panel as a sheet:
 │ [Marchar ▾] [Acampar] [⋯ más]│     peeking with the main actions,
 │ Kael 3/3 · Mara 3/3 · Tobin  │     dragged up for everything
 └──────────────────────────────┘     (journal, party, here, options)
```

- **The map full screen**, under the bar and the strip; **the panel is a bottom sheet** with three heights: closed (a handle), peeking (the trip's main actions and the party in one line), open (two thirds: the panel as today, its tabs). In Edit the same sheet holds the tool's panel.
- **The tools' column becomes a row** in the sheet's header in Edit (a tool chosen opens its panel); in Play it goes (Select is what a tap does, the trip and the world are the sheet's tabs).
- **Touch on the map:** one finger pans (or paints, with a painting tool in Edit), two fingers pinch to zoom; a tap selects or moves the party, as a click does. To check what PixiJS does with touch today.
- **The welcome** (no map open) is a page of its own, not a card floating over an empty map.

### 2.3 Forms and tables (pack-ui, the `*-ui`)

- **One column of fields** below 600 px: the two-column grids of folded cards and Packs' forms (a label over its field, not beside it).
- **Tables** of a few columns (Travel's way, a sheet's values in Packs) either keep scrolling sideways inside their own box, or become one card a row (the way's cell: its number, terrain and tags stacked); the first where it's a table to compare across, the second where each row is an entry.
- **Rows of buttons** wrap (most already do).

### 2.4 Each app, after the shell

- **Oracle:** list ⇄ table; the dice table full width with **Tirar** big at the bottom (the thumb's reach); the history a tab or a sheet, not a third scroll.
- **Travel:** systems ⇄ the trip; in a trip, the actions on top (they're what's played), the day's line, then the tabs (Diario, Grupo…); the way as cards.
- **Characters:** list ⇄ the sheet; the sheet's groups one under another, full width.
- **Campaign:** list ⇄ the campaign; the day's card with its buttons in one column (+1 hora, Siguiente…), the log below.
- **Notes:** the tree ⇄ the page (it nearly works); the backlinks under the page, folded.
- **Packs:** list ⇄ the system; forms in one column. Not polished beyond working.
- **Manual:** the index ⇄ the page (the index now takes half the screen above the page).

## 3. Order, if agreed

1. The shell (2.1) in ui-kit, every app at once, with screenshots of each at 390 px; a test that no app's page is wider than the screen.
2. Map (2.2): the map full screen, the panel as a sheet, touch (pan, pinch, tap).
3. Forms and tables (2.3).
4. Each app's own adjustments (2.4), the playing ones first.

## 4. Decided (the user, 2026-12-02)

1. **Everything good on a phone**, making too, not only playing (the user: "lo suyo sería para todo").
2. **Both**: one pane at a time on a phone, the list beside the view on a tablet.
3. **Map's Edit**: the tools that fit without much trouble.
4. **Tables and the rest**: whatever is the better UI/UX, case by case.
5. **The Oracle first**, the app the user would use most on a phone: "ahora mismo es que ni se ve, por el historial que va creciendo, lo que puedes tirar".

The questions as they were asked:

1. **What a phone is for**: playing and reading good, making only working (2, first paragraph)?
2. **One pane at a time** below 700 px (2.1), or a narrower list beside the view on a tablet in portrait too (700–1000 px)?
3. **Map's Edit on a phone**: the same sheet with every tool, or only some (terrain, icons, text, notes), the rest desktop's?
4. **Tables**: scrolling inside their box, or cards (2.3), app by app?

## 5. Built

- ✅ (2026-12-03) **The shell**: ui-kit's `screen` (phone up to 700 px, tablet up to 1000 px, touch) and `Panes` (which pane a phone shows: the view as soon as something is opened, which every app's `go` pushes into the address, the list again on going back to nothing open), `PaneTabs` (the tabs at the bottom); `AppShell` one pane at a time on a phone, the list beside the view on a tablet, the help as a sheet from the bottom with ✕ on both, never wider than the screen (`minmax(0, 1fr)`), no keyboard shortcuts' button on a touch screen, the brand's name hidden and the campaign's chip cut with … on a phone. Travel (Systems, Trip), Characters (Characters, Sheet), Campaign (Campaigns, Campaign), Notes (Pages, Page) and Packs (List, Editing) name their tabs. Characters' points to spread in one column when narrow.
- ✅ (2026-12-03) **The Oracle**: three tabs on a phone (**Tables**, **Roll**, **History** with its count), the history never under the roll any more; **Roll** kept at the bottom of the screen, under the thumb, big; the description folded to its first lines (**More…**), the id and file out of sight, the page scrolling as a whole, no key hint on a touch screen. On a tablet the list beside the definition and the history a drawer from the right.
- ✅ (2026-12-03) **Map**: fingers on the map (MapRenderer): two pinch to zoom and drag it; one drags it with the tools that act where they're pressed (select, play, tokens, icons, text, connections), which act on a tap, and paints with the tools that paint; on a phone the map the whole width, the tools a row under it scrolling sideways, the panel a sheet under them (▴ as before), the help a sheet with ✕, the campaign's chip cut with …, no shortcuts' button on a touch screen. **Toasts** (ui-kit) at the top on a phone, small, the newest two. **Manual**: the contents or the page in tabs (**Contents**, **Page**), what's found under the search box on a phone.
- ✅ (2026-12-03) **A token dragged with a finger**: a finger pressed on a token drags it, as the mouse does (Select on the token itself; Tokens and Play anywhere on its cell, the party walking there on a trip); elsewhere it drags the map; a locked layer never grabs (`grabsToken`).
- ✅ (2026-12-03) **Forms and tables** (2.3): ui-kit's `field-grid` (fields two by two, one column where two don't fit, by the grid's own room, so a narrow panel too) replaces the same grid written in seven forms (Packs' checks, actions and rows, the Oracle's entries, generators and decks, a pack's manifest); `scroll-x` for tables read across (weather and land models, ListRows: a calendar's months, weekdays, moons), which scroll inside their box; RecordRows always cards on a phone; an action's parameters, a piece's exits and a weather model's head wrap. Every tab of the Grey Marches in Packs, unfolded, checked at 390 px: nothing wider than the screen.
- ✅ (2026-12-03) **Travel** (2.4): in one column, on a trip with a way to go, what's played first (the day, the actions, the tabs), the way after it; with one cell yet, the way first. Checked at 390 px. Since the road as a stage (2026-12-26, [travel-stage.md](travel-stage.md) §5.5) the way is played as a line with the day's strip and the moment card, so it comes first, the panel under it.
- ✅ (2026-12-03) **Characters, Campaign, Notes** (2.4), checked at 390 px: ui-kit's `showView`, every app's `go`, so a tap on the entry already open shows it on a phone (it did nothing: the address didn't change); `TagFilter` folded past a dozen tags (**+N**, the Bestiary's sixty pushed the list a screen down); on a touch screen `--scroll-room` 4 px, ValueControl's boxes, pips, bar and − + 28–36 px (those only drawn stay small), ItemList's × and ? 36 px, an empty picture's slot shown faintly (no hover), an item's fields and place in one row; Notes' page and what links to it in one scroll (it was a small box of text over a fixed half of links), its column `minmax(0, 1fr)`. Packs was checked with forms and tables. Left for the UI review: the character's header (~800 px before the first value on a phone).
- **Mobile done** but for that review.
