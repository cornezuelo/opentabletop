# OpenTabletop

FOSS tooling for **solo RPGs, hexcrawls and sandbox campaigns**: a set of reusable libraries plus the apps built on them. It started as a hex map editor for playing **Kal-Arath**.

The point is to be **game-system agnostic**: every game's rules live in data _packs_, never in the code. The Grey Marches, our own showcase pack, exercise every feature.

## Principles

1. **Separate responsibilities whenever it makes sense.** Small packages with clear interfaces; composition over giant "managers". **Build for reuse, and reuse what exists** (user, 2026-10-29: "siempre hay que hacer las cosas pensando en ser reutilizadas, y si ya existen paquetes para ello aprovecharse de ellos"): before writing anything (a component, a helper, a text, a parser, a mechanism), look in the packages for one that does it or nearly does, and extend that rather than write a second; write each new piece so the next app or engine can take it as it is (props and ports, not one screen's assumptions), in the lowest package it fits. Two copies of the same thing are a bug, fixed in the same work.
2. **Headless cores.** Engines (`*-engine`) and domain packages are plain TypeScript: no Svelte, no DOM, no `localStorage`, no network. Persistence, UI and filesystem access live in adapters.
3. **Data, not code.** Each system's rules are declared in packs (YAML/JSON) validated on load. No `eval`, no `Function()`, no embedded scripts: packs may come from third parties.
4. **As system-agnostic as possible, short of madness.** Anything a game names or decides (roll modes, fatigue, morale, being lost, eating, camping, reputation…) is declared by a pack; engines offer generic mechanisms (repeat-and-keep rolls, declared values, effects, conditions, actions made of steps) and know no game concepts. No hidden decisions either: no implicit bounds (a value has the `min` / `max` its system declares, or none, and may go negative), implicit defaults or fixed lists of choices where a system could declare its own. An unavoidable built-in shortcut is a documented default the system can override. Prefer one general mechanism over special cases.
5. **Definitions ≠ state.** Static data (tables, rules, the map) is separate from play state (drawn cards, party position, time). Saving a session never modifies definition files.
6. **Engines don't know each other.** They talk through events and ports, never by calling each other. E.g. the Travel Engine emits `ENCOUNTER_CHECK_REQUIRED` and an integration layer decides which Oracle table to resolve.
7. **Immutable state and pure functions** in engines: `(state, action) → { state, events }`. Easy to test, undo and replay.
8. **Injectable randomness.** No engine calls `Math.random()`; all take a `RandomSource`, which can be seeded for tests and replays.
9. **Lore lives elsewhere.** Notes, NPCs and factions in depth live in the user's notes app (SilverBullet, Obsidian…). OpenTabletop stores mechanical state and **references** (`noteRef`), never duplicated content. Short, optional GM notes on hexes are fine.
10. **Keep it simple.** The apps are not VTTs or campaign managers: a campaign keeps mechanical state only (clock, factions, Oracle), never lore. When in doubt, leave it out.

## Monorepo layout

npm workspaces. Packages are consumed as TS source (`exports` → `src/index.ts`) and transpiled by Vite.

```
packages/                   # libraries, scope @open-tabletop/*
  hex/                      # hex grid math (axial/offset, pixels, neighbors, lines, flood fill)
  note-refs/                # provider-based links to external notes apps (SilverBullet, Obsidian…)
  styled-text/              # styled spans in pack texts ([text]{red underline}): the named styles, plain text without them
  random/                   # RandomSource, seeded PRNG
  dice/                     # dice expressions with breakdown (NdM±K, d66, dF, repeat and keep…)
  variables/                # {{…}} variables and rolls in written values; rolls fixed for a moment
  conditions/               # safe condition evaluator (no eval), shared by every engine
  time/                     # GameTime (absolute minutes), calendars, seasons, watches
  schema/                   # OTD schema (OpenTabletop Data) in Zod → TS types + JSON Schema
  oracle-engine/            # tables, oracles, generators, decks; packs; locales; history
  travel-engine/            # routes, movement, time, supplies, declared values, actions as steps, checks
  world-engine/             # the world clock: time, scheduled events, holidays and moons, progress clocks, timeline
  weather-engine/           # weather with inertia: Markov models per season as data (`kind: weather`)
  land-engine/              # terrain with memory: an empty hex's terrain from the land around it, as data (`kind: land`)
  faction-engine/           # factions as data (`kind: factions`): territory claimed, grown and lost hex by hex, world turns due
  character-engine/         # character sheets as data (`kind: sheet`): values with bounds, tracks, conditions, tags, relations; items and their catalogues (`kind: items`)
  map/                      # the map model: types, format, migrations and serializing, the map as a graph for trips (`mapWorld`), shared by the apps that read maps
  campaign/                 # campaigns: the world shared by maps (clock, weather, factions' sheets, Oracle); format, factions' land per map, the world clock played (turns, full clocks, a trip's effects)
  notes/                    # Notes' pages (by campaign and General), [[links]] to pages and into the games, backlinks, mentions, search, renames, .md files out and in
  journal/                  # the campaign's journal: trips' moments copied in (told in each language), sessions, notes; the log by game time with the world's lines and hand rolls
  session/                  # integration layer: travel checks → Oracle via bindings, effects, journal, systems from packs, trips, map discovery
  storage/                  # browser storage adapter: the map library and the campaigns (IndexedDB), backups of everything
  transfer/                 # export and import some of it: what's kept as a tree with what each needs, the export .zip
  ui-kit/                   # shared Svelte: theme, typed i18n, shared vocabulary, tooltips, toasts, dialogs, app switcher
  pack-ui/                  # pack library (bundled + user packs; `bundled` globs packs/ for every app), editing, new packs and definitions, YAML helpers, YAML editor, conditions as rows (ConditionEditor)
  oracle-ui/                # embeddable Oracle: roll panel, result card, history, picker; the forms of tables, oracles, generators and decks
  character-ui/             # embeddable character UI: a character made from a sheet (values, tracks, conditions, tags); the roster in the browser
  travel-ui/                # embeddable trip UI: setup, status, supplies, actions, characters, journal; the trip without a map (way, store, room)
  campaign-ui/              # embeddable campaign UI: the world clock (date, moving time on, events, progress clocks, timeline), the world's words
  notes-ui/                 # embeddable Notes: a page read and written ([[ suggestions), what links to it, the tree by campaign, the games' things as links
  journal-ui/               # embeddable campaign journal: the log (by session and day), sessions, notes, Markdown and Lonelog export
  manual-ui/                # user manual: pages from docs/manual, search, in-app help panel, full view
apps/                       # each with its own CLAUDE.md
  map/                      # Map: the map editor, and play on the map
  campaign/                 # the campaigns: their world clock, timeline, log, maps and trips
  oracle/                   # roll packs
  travel/                   # play trips without a map
  characters/               # the roster: characters of any system, kept and taken on trips
  notes/                    # Notes: pages of lore in Markdown, by campaign, linked to each other and to the games
  packs/                    # make and edit packs and the game systems they hold (rules, checks, sheets, map styles…)
  manual/                   # the user manual of every app, with search
  cli/                      # the `opentabletop` command line: validate, list and roll packs (Node, bundled by Vite)
packs/                      # open data packs
  core/                     # generic content for any game (oracles, inspiration, scene twists); no travel system
  grey-marches/             # showcase setting: a travel system and tables using every feature, with an example map (maps/)
  names/                    # name generators for any game (people, villages, inns, landmarks, ships, worlds); no rules
  azgaar-relief/            # images alone: Azgaar's relief icons (MIT), for map styles to draw with
  ironsworn/                # Ironsworn (CC BY 4.0): the whole system, its oracles and the Ironlands' map
  ironsworn-world/          # Ironsworn's "Your world" (CC BY-NC-SA 4.0): truths and regions' impressions
  starforged/               # Ironsworn: Starforged (CC BY 4.0): the whole system on Ironsworn's rolls, its oracles and a sector's map
  starforged-world/         # Starforged's "Launching your campaign" (CC BY-NC-SA 4.0): truths, your start, a starting sector
  kal-arath/                # README only (the pack is personal use: see below)
packs-private/              # (git-ignored) checkout of the private packs repo
docs/
  BACKLOG.md                # everything to do, done, agreed or rejected
  manual/<locale>/<app>/    # user manual pages (Markdown, en base + es); technical/ for formats and syntax
  otd.md                    # common OpenTabletop Data schema
  oracle-engine.md          # Oracle Engine design
  travel-engine.md          # Travel Engine design
  character-engine.md       # Character Engine design (research of famous sheets, phases)
  characters-app.md         # the Characters app and the roster (characters shared by maps and trips)
  campaigns.md              # campaigns (the world shared by maps and trips) and the Campaign app
  faction-engine.md         # Factions and world turns design (phases, decisions to review)
  terrain-generation.md     # Terrain with memory (land models, Markov) design, to review
  character-pictures.md     # Pictures for characters and the image library (the shared picker), decided
  inventory.md              # Inventory design (items, values made of others, conditions that hold by themselves), to review
  world-reactions.md        # The world reacts design (the world's reactions without a trip, world turns as moments), decided
  bestiary.md               # The bestiary and results that make things design (templates, those present), decided
  map-styles.md             # Map styles design (a beautiful map, the schematic one kept), decided
  map-ui.md                 # Map's UI/UX review and proposal (modes, the Play panel, the cell), to review
  faction-choices.md        # Factions that choose (targets by conditions, priorities), to review
  packs-app.md              # The Packs app: its screens (two views, a pack's page, a system's rail), the Oracle after it, land for any map, decided
  conflicts.md              # Conflicts: combat and contests (an encounter in the session, turns, foes that act), to review
  advancement.md            # Advancement and abilities (XP, levels, choices, abilities as things held), to review
  play-ux.md                # Playing reads well: a review of the UI/UX of play (beats, dice, rolling yourself, the fight view), decided
  fight-ux.md               # The fight reads well: actions on the foes' cards, effects in words, each turn in one sentence, decided
  fight-stage.md            # The fight as a stage: the main area, the turn in the centre, the whole log in a column, decided, built
  fight-turn.md             # A turn in one piece: what a fight's turn says, its dice and its end, after playing the stage, decided, built
  fight-look.md             # The stage's look: sides, cards that keep their place, the order, the fallen kept, decided, built
  play-rest.md              # The rest of play: Travel's opening, the Party tab, Map's Play before a trip, decided
  travel-stage.md           # The road as a stage: a trip told in Play itself (night on the map, the card at its foot, the panel uncluttered, how much stops), Travel's way and scenes alike, decided, built
  dice.md                   # Dice that feel physical: the player's rolls thrown across a table, to review
  cards.md                  # Cards on the table: draws dealt and turned over as the dice are thrown, cards drawn either way up, decided
  tracks-scouting.md        # Tracks and scouting that matter in the Grey Marches, decided
  traps-locks.md            # Traps, locks, containers and potions (a place's sheet, things that don't fight, items unknown, lasting places), decided
  party-split.md            # Splitting the Company: parts of one trip, each its own place, time and token, to review
  rerolls.md                # Rolling again: a value spent to roll one of your rolls again (Fate Points, pushing), to review
  value-breakdown.md        # A value's base, what it reads now and what makes the difference, decided, built
  notes-and-journal.md      # The campaign's journal (Lonelog export) and our own notes app, decided, both built
  mobile.md                 # On a phone: a review of every app at 390 px and a proposal (one pane at a time, the map first, forms in one column), to review
  ui-review.md              # The whole UI reviewed app by app: what's wrong everywhere (one look for buttons, numbers read as text, maker's words out of play), the character sheet first, the Oracle, the rest; decided, being built
```

**Allowed dependencies** (top to bottom, never upwards):

```
apps  →  *-ui, ui-kit  →  campaign, journal  →  map  →  session  →  *-engine  →  dice, conditions, variables, time, hex  →  random
                                                 ↘ schema (types/validation of persisted data only)
```

- Among the lower packages: `conditions` → `variables` → `dice` (variables and rolls in written values are read in one place).
- An engine **never imports another engine**. Whatever they share (dice, time, conditions) goes into a lower-level package.
- `note-refs` depends on nothing, and no engine depends on it: external references are opaque strings to engines.
- `styled-text` depends on nothing; engines may use it (oracle-engine warns about unknown styles), and ui-kit draws its spans.
- `storage` is a browser adapter (IndexedDB, localStorage) with no dependencies; only apps and UI packages use it, never engines. `transfer` (exports) reads what `storage` keeps, as raw entries, and is used the same way (by ui-kit's app switcher).

## Common schema: OpenTabletop Data (OTD)

Details in [`docs/otd.md`](docs/otd.md). In short:

- **Campaign entities:** Campaign, Map (with Hex), POI, Party, Character, Faction, Clock and LogEntry (the persisted "Event"). They share a base `{ id, type, name, tags, noteRef, refs, ext }`.
- **Pack definitions:** every `kind` a pack can hold (tables, oracles, generators, decks, roll modes, travel rules, bindings, calendars, weather…), in versioned, namespaced packs (`kal-arath/reaction`). Each kind is documented in `docs/manual/*/technical/07-kinds.md` (and briefly where it's used); a new kind adds itself there.
- **`ext.<namespace>`** holds app- or system-specific data without polluting the core, e.g. `ext.map` (rendering, printing) or `ext.kal-arath`.
- **References** are `type:id` strings, never nested objects.
- **Runtime events** (`PLACE_ENTERED`, `TABLE_RESOLVED`…) are messages between engines and are not persisted. What matters for the session is saved as `LogEntry`.
- **File extension:** `.otd.json` (Map saves and opens OTD bundles only).

## Packs, sources and licensing

A pack is a folder with `pack.yaml` (id, version, base locale, license, dependencies) and YAML/JSON definitions. Packs are validated on load: broken references, overlapping ranges, cycles, missing dependencies.

Apps ship preloaded with packs from many games, each distributed through whatever channel its license allows. The engine loads every pack found in its **sources**:

| Source                 | Contents                                                                                                                   | Where                                                                                                                                                                              |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Open packs**         | Our own FOSS content (`core`) and games whose license allows redistribution (CC BY, CC BY-SA, ORC, OGL…), with attribution | `packs/` in this repo; bundled in builds                                                                                                                                           |
| **Personal-use packs** | Games whose license only allows personal use                                                                               | **Separate private repo** `cornezuelo/opentabletop-packs-private`, cloned at `packs-private/` (`git clone git@github.com:cornezuelo/opentabletop-packs-private.git packs-private`) |
| **User packs**         | Tables created or imported in the app                                                                                      | Browser library or a chosen folder, exportable as packs                                                                                                                            |

- **Kal-Arath is personal use only**: "Copyright 2023 Castle Grief, permission to copy granted for personal use". Its content never goes into this public repo: the whole pack (manifest included, so it can't shadow the real one) lives in the private packs repo. Only a README and our own design work (generic travel rules, bindings without rulebook text) live here.
- **Personal-use packs never reach a public build.** Apps glob them as `@personal-packs/**` (`vite.packs.ts`): included in dev, tests and builds with `OTT_PERSONAL_PACKS=1` (`make serve` / `make rebuild`, into `dist-local/`); every other build (`make site` → `dist/`, releases, CI) leaves them out and fails if one is loaded. Publish only `dist/`.
- Before adding a game to `packs/`, check its license and record it in `pack.yaml` (`license`, `attribution`). If in doubt, it goes to the private repo. A personal-use game could move to `packs/` only with the author's permission.
- **Languages:** every pack has exactly one required base locale (`locale` in `pack.yaml`). Translations are optional overlays per locale; any missing string falls back to the base locale (see `docs/oracle-engine.md`). This holds for every kind: definitions that aren't tables are translated in the same `locales/<lang>/<file>` overlays, keyed `<kind>/<id>`; never write texts in several languages inline in a definition. Pack content is not translated by the UI's i18n.

## Stack and tooling

| Piece      | Choice                                          |
| ---------- | ----------------------------------------------- |
| Language   | TypeScript `strict`                             |
| Monorepo   | npm workspaces                                  |
| UI         | Svelte 5 (runes) in apps and `*-ui` packages    |
| Map render | PixiJS v8 (Map only)                            |
| Validation | Zod 4 (OTD schema and packs) → also JSON Schema |
| Packs      | YAML (`yaml`, ISC) and JSON                     |
| Tests      | Vitest (single config at the root)              |
| Quality    | ESLint + Prettier + `svelte-check` / `tsc`      |

FOSS dependencies only, and no unnecessary runtime dependencies in the cores.

**Commands:** `make` lists them all; each wraps an npm script. `make verify` runs what CI runs (lint, types, tests). `make serve` builds every app into one origin (so they share the browser's data) and serves it; `make rebuild` rebuilds it under a running `make serve`. Builds use relative URLs (`base: './'`), so they work from any folder.

## Conventions

**Language and texts**

- **Nothing of the user's machine in the repo** (user, 2026-11-07: "no dejes en los md referencias a mi filesystem"): no paths, disks or folders in tracked files or commit messages, in any form; what must be noted of them goes outside the repo or in a git-ignored file.
- **Everything in the repo is in English**: code, identifiers, comments, commit messages and all Markdown (the repo will be public). Conversation with the user stays in Spanish.
- **Bilingual UI (en/es), English by default** in every app and `*-ui` package: no hard-coded visible text, always `t('key')`. `en.ts` is the reference dictionary and `es.ts` must have the same keys (enforced by types). Every new key is added in both languages.
- **Spanish texts read as Spanish, not as a calque:** "by itself" is "automática" / "por sí sola", never a bare "sola" that agrees with nothing; "solo" (only) never takes a gender.
- **Cores don't translate.** They emit codes and parameters (`{ code: 'NAVIGATION_LOST', hex }`) and the UI translates them.
- **UI texts are generic:** tooltips, hints and placeholders never describe what a particular pack does ("in the Grey Marches, landmark stops the trip") nor name a pack the user may not have; they explain the mechanism and say it depends on the system. What a pack does goes in its own manual page and its own texts. Syntax examples with made-up values (`tags: landmark`) are fine. Anything a system decides (speeds, what a terrain or water allows, what a value or action does, a worked calculation) is said as a hypothesis ("if a way of travelling makes 24 km a day…", "a terrain at `0.5`"), never as a fact about a terrain or way ("a forest is half speed", "impassable on foot"); example names are made up, never a bundled pack's (its system, calendar, moons, weather).
- **Reuse texts, never copy them:** whenever the same word or sentence means the same thing in several places, write it once and refer to it. Words of maps and trips shared by the apps (terrains, roads and rivers, seasons, moon phases, region, tags…) live in ui-kit's `vocabulary` and every dictionary refers to it (`terrains: vocabulary.es.terrains`); a text used twice in one app is one key. Only copy when the meaning differs.

**Forms and UI**

- **The full syntax wherever it fits:** a field that decides when or where something applies takes a [condition](docs/manual/en/technical/08-conditions.md) (the same `when` / `unless` syntax everywhere), not a plain list or a checkbox; a choice among things a system declares lists what the system declares, not a fixed set. Older plain forms keep being read.
- **Explicit names, `subsystem.key`, wherever one exists** (user, 2026-10-18): a value that has a full name saying where it comes from (`place.terrain`, `trip.mode`, `trip.connections`, `time.part`, `party.stats.fatigue`, `world.clocks.<id>`) is written with it in our packs, the manual's examples, help texts, templates and suggestions, never by its short name (`terrain`, `mode`); short names are only read. New syntax gets a namespaced form from the start. Bare ids that still have none (moments, actions, edge kinds…) are backlog item 25.
- **Long lists are folded cards, alike everywhere** (user, 2026-10-22: "querría consistencia, también en las cards"): a list of entries with conditions, maps or many fields is cards folded to a one-line summary (Packs' `CardHead`: name, id, what it does), unfolded on a click, **Unfold all** / **Fold all** and a search (`CardTools`) when long; the fields of an unfolded card in one two-column grid, labels aligned at the top; conditions as rows (`ConditionEditor`), maps as rows (`PairEditor`). Short lists stay a table.
- **A UI piece used by one app that another could use lives in a shared package** (user, 2026-10-29: "no es aceptable que no se compartan"): rows, cards, folded heads, search boxes, pair and condition editors, dialogs, forms' building blocks. Apps hold only what is theirs alone (their screens and wiring). Before writing a component in an app, look in `ui-kit`, `pack-ui` and the `*-ui` packages for one that does it, and extend that; when a second app needs a piece that lives in the first, moving it to a shared package is part of that work, not a later chore. Generic pieces go in `ui-kit`; pieces that know packs and definitions in `pack-ui`; pieces of one domain (characters, trips, oracle, campaign) in its `*-ui`.
- **Autocomplete where values are known:** an input whose value comes from a known list (ids, tags, terrains, field keys, context values…) suggests them (`SuggestInput`, or `<datalist>` at least).
- **Explanations live in the help column**: a control's explanation is an `<InfoTip>` inside its label's text (or column header, or title): the label stays plain and shows a dotted underline under the pointer or focus (docs/ui-review.md §3.1), and clicking it (or F1 in its field) shows the text in the app's help column, in place of its manual (`contextHelp` in ui-kit; apps open their column when `contextHelp.asked` changes). Write it for the field in basic Markdown (`helpMarkdown`: each line a paragraph, `• ` lines a list): what it does, then several short examples that work, one per line, syntax in backticks (`` `danger: { gte: 2 }` — … ``), labels in **bold**. Tooltips (`use:tooltip`) are only for icon-only buttons' names.
- **One scale of headings** (user, 2026-11-07): sizes and weights of `h1`–`h6` live in ui-kit's theme, always bigger than the text they head; a component sets a heading's colour or margins, never its size. What only labels a group of entries is an `.overline`; a quiet line of explanation a `.hint`; colours are the theme's tokens, never a hex written again.
- **No native browser UI**: tooltips use `use:tooltip` (never `title=`), questions use `confirmAction()` / `ask()` from `ui-kit` (never `confirm()` or `alert()`); each app mounts `<Toasts />` and `<Dialogs />` once. Actions that Ctrl+Z can't undo (play state, forms without undo, deletions outside the history) ask first.
- **Every kind has a form; packs are edited in one app** (user, 2026-11-05): a pack's definitions are edited in the app that edits packs (Packs, by pack and by kind), each kind with its form, never only as YAML; the raw YAML editor stays as a way out. A new kind arrives with its form in the same work. The Oracle is for rolling (its own editors are shared components).
- **Interconnect the systems:** whenever it makes sense, a new engine or app reads and feeds the others (map, oracle, travel, time, factions, characters, journal, notes) through events, ports and shared OTD data, never by importing another engine.

**Storage**

- Language and personal settings (notes provider, etc.) are **user preferences** in `localStorage`, never session data.
- **Browser storage keys start with `opentabletop.`** (or the legacy `hexmapper.`, moved to `opentabletop.map.*` when an app starts: `@open-tabletop/storage/start`), so backups (`@open-tabletop/storage`) include them; data in IndexedDB must be added to the backup explicitly. An app that saves on its own (autosave on page hide) registers `onBeforeBackup` / `onBeforeRestore`.
- **Every persisted format change** (maps, campaigns, saved trips) bumps the version and adds a migration. Every release keeps its stored maps and Travel's saved trips with trips going on (`make old-maps`, `old-maps.test.ts`, `old-trips.test.ts`): they must keep opening in Play (or Travel) and playing on, so a change that breaks one is fixed with a migration, never by regenerating them.
- **A rename is complete** (user, 2026-10-30: "no me gusta mantener mierdas viejas si hemos decidido cambiar… estamos a tiempo de hacer renombrados sin preocuparnos de migraciones o retrocompatibilidad"): when a name changes (pack syntax, facts, ids, keys), the old one goes everywhere, with no alias kept for it; while nobody else uses the tools, a rename needs no compatibility beyond what keeps `old-maps` / `old-trips` green.
- **Pack syntax never changes meaning silently:** if existing YAML would mean something else, bump `PACK_FORMAT` (oracle-engine), add its row to the formats table in File formats, and move our packs (Core, the Grey Marches, Kal-Arath in `packs-private/`) to the new format in the same work. **For now (decided 2026-10-18, while nobody else writes packs) older pack formats are not read**: engines and schemas know only today's syntax, no code reads the old meaning, and a pack of an older format is refused with a clear message. Migrating other people's packs (at the edge, rewriting their files once, never in the engines) is deferred until the formats are stable (backlog). New keys that change nothing old need no bump. Saved maps, trips and backups are the user's data: they always keep their migrations (below).

**Bundled packs**

- **Nothing left by hand that the tools can play** (user, 2026-12-26: "no me mola en absoluto que dejes cosas a mano si se pueden automatizar"): when a system's rule can be played with the tools (or with a generic tool built for it in the same work), it's played, not written as "by hand" on a card or in the backlog. Only the player's own decisions stay theirs, asked as choices wherever the book lists the options; what a tool can't play yet goes to the backlog as that tool, never as a rule left to the player.
- **Every feature lives in the bundled packs too, as part of the work** (a feature isn't done until both use it, with a test that plays it):
  - **The Grey Marches** (and their example map) are the showcase: every feature at full power, with extreme complexity, every system interconnected with the others (map, oracle, travel, world clock, factions, everything to come). Review that they use every feature before closing a milestone.
  - **Core** (and the Generic rules in `travel-engine`) must not fall behind: the generic use of every feature that makes sense for any game, with extreme simplicity, the smallest example that works.
  - Both are documented in the manual's packs section (`docs/manual/*/packs/`): what each part does and which feature it shows, kept up to date with them.
- Every Grey Marches definition's `description` (en, and es in its overlay) says what it is for and, in a second paragraph, which features it shows (`**Shows:** …` / `**Enseña:** …`); keep it up to date when a definition changes. Pack descriptions are basic Markdown, rendered safely by `Markdown` / `renderMarkdown` in ui-kit and `tooltip={{ markdown }}`.

**Documentation** — every app has a user manual in `docs/manual/<locale>/<app>/` (English and Spanish, kept in sync: a test checks every English page has a Spanish one and that links resolve) and a help button with `HelpPanel` from `manual-ui`.

- **Every feature is documented as part of the work, not later:** how to use it in its app's pages, in plain words with examples (for people who don't program; point to the Grey Marches when they show it); the harder details (file formats, what tables see and in which order, YAML, edge cases) in the **technical** section, linked from the app pages.
- **Examples in the manual work:** every YAML block with a `kind:` in `docs/manual` is loaded by a test (`apps/oracle/src/lib/packs/manual-examples.test.ts`); an excerpt that leaves parts out says so with `…`. A walkthrough (like Travel's _Your first system_) gets a test that plays it.
- **No feature is done (no commit, no ✅) until its documentation is checked everywhere it belongs.** For every new key, option, value or behaviour, search the manual (`rg` in `docs/manual/en` and `docs/manual/es`) for the places that talk about its neighbours, and update each: (1) the app pages where the user meets it; (2) the technical references that list it (Kinds, Conditions, What tables see, Connecting); (3) **every list that enumerates the alternatives** (what `blocks` accepts, where `when` / `unless` go, which steps exist…); (4) the UI's help texts and the suggestions of the inputs that accept it; (5) the bundled packs' manual pages. Both languages. The reply that closes the work says which pages were updated.

**Work**

- Tests are mandatory in every headless package, with deterministic RNG. Snapshots never replace meaningful asserts.
- One commit per phase or feature, with a descriptive message.
- What a user would notice (apps, packs, formats, fixes) gets a line under **Unreleased** in [`CHANGELOG.md`](CHANGELOG.md) in the same commit; releases follow [`docs/RELEASING.md`](docs/RELEASING.md).

## Backlog

Everything to do, done, agreed, decided or rejected lives in **[`docs/BACKLOG.md`](docs/BACKLOG.md)** (the ecosystem roadmap and each app's), not here: this file holds directives.

- Read the backlog before starting work; "continue with the backlog" means its next step in order.
- When the user asks for something to be noted, or a decision is agreed, write it there (with the date and, if useful, their reason) and tell them the file and line.
- When something is done, mark it ✅ there in the same commit, with a short note of what was built.
- Directives that come out of the work (how to do things from now on) go into this file, not the backlog.
