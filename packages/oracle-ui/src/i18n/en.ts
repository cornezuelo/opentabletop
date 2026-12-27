import { vocabulary } from '@open-tabletop/ui-kit'
export const en = {
  kinds: vocabulary.en.kinds,
  rolledBy: {
    title: 'Rolled by',
    help: "Where the systems that bring this pack roll it: an action's step (`roll: table.ruins`), a check's binding, a progress clock filling, another table's entry or a generator's field. Each place links to where it's edited (the rules in Packs, tables here).\n• **Nothing rolls it** — it's rolled by hand, or by a pack no system brings\nWhat a map or a trip rolls by itself (the weather's own tables, discovery) is said by the system's bindings, listed too.",
    count: '{n} places',
    countOne: '1 place',
    none: 'Nothing rolls it',
  },
  roll: {
    table: 'The table',
    rows: '{n} rows',
    roll: 'Roll',
    draw: 'Draw',
    shuffle: 'Shuffle',
    context: 'Context',
    contextHelp:
      'Values this definition reads, such as the terrain or the season. Values the app already knows (the cell, the trip) appear in grey; type to override them. Blank means unknown.\n• `forest` for terrain — as if rolled in a forest\n• `3` for danger\n• `night` for timeOfDay',
    mode: 'Roll mode',
    normal: 'Normal',
    modeHelp: 'Ways of rolling this table that its system declares:',
    modeRule: 'roll {times} times and keep the {keep} total.',
    modeRuleExtra: 'roll {dice} more dice and keep the {keep} ones.',
    keep: { highest: 'highest', lowest: 'lowest', middle: 'middle' },
    nothing: 'No entry applies. Check the context values.',
    entries: 'Entries',
    weight: 'weight {weight}',
    then: 'then {target}',
    conditional: 'only if {condition}',
    ruledOut: '{n} more that can’t come up here',
    ruledOutHelp:
      'Rows whose conditions don’t hold with what is known here (the place, the party, the time…): this roll can’t give them now. They’re still part of the table, and come up where their conditions hold.',
    dice: 'Dice',
    details: 'Details',
    error: 'Could not roll: {message}',
    keyHint: 'Space or Enter rolls again',
    needed: 'Needed to roll',
    missing: 'To roll it, give: {names}',
    odds: 'Odds',
    oddsHelp:
      "How likely each entry is **with the context typed above and the roll mode chosen**: the table is rolled a few thousand times as it would be in play (conditions, ranges, weights and modes count; limits like `once` don't). Within a percent or so.\nWith dice, the bars above show how likely each total is, exactly.\n• Type `forest` for terrain to see the odds in a forest\n• Choose a **Roll mode** to see how it shifts them",
    oddsNothing: 'no entry applies',
    totals: 'Chance of each total',
  },
  values: {
    place_faction: 'Faction',
    place: 'Place',
    terrain: vocabulary.en.terms.terrain,
    water: 'Water',
    tags: vocabulary.en.terms.tags,
    region: vocabulary.en.terms.region,
    name: 'Place name',
    icon: 'Icon value',
    icon_id: 'Icon',
    token: 'Token value',
    token_name: 'Token name',
    token_kind: 'Token kind',
    season: vocabulary.en.terms.season,
    weather: vocabulary.en.terms.weather,
    mode: 'Way of travelling',
    day: 'Day',
    month: 'Month',
    year: 'Year',
    weekday: 'Weekday',
    holidays: 'Holidays',
    connections: 'Connections',
    moons: 'Moon',
    party_mode: 'Way of travelling',
    party_stats: 'Party',
    yesterday: 'Yesterday',
    below: 'At its minimum',
    above: 'At its maximum',
    doing: 'Action under way',
    from: 'Seen from',
    around: 'Known neighbours of a terrain',
    aroundCount: 'Known neighbours',
    common: 'Commonest land around',
    commonCount: 'Cells of the commonest land',
  },
  valueHelp: {
    place_faction: 'The id of the faction that holds the cell, with factions on the map.',
    place: 'The place the roll is about (the selected cell, or where the party is).',
    terrain: 'The cell’s terrain, by its id (forest, hills…).',
    water: 'true on water cells (lakes, seas…).',
    tags: 'The cell’s tags, a list: a condition holds if the list has the tag.',
    region:
      'The name of the cell’s region; a list, innermost first, when that region lies inside others (a condition holds if any is the one written).',
    name: 'The cell’s name, when it has one.',
    icon: 'A value of the cell’s icon on the map (select the cell before rolling).',
    icon_id: 'The cell’s icon, by its id.',
    token: 'A value of the selected token on the map.',
    token_name: 'The selected token’s name.',
    token_kind: 'The selected token’s kind: pc, npc, enemy or party.',
    season: 'spring, summer, autumn or winter.',
    weather: 'Today’s weather, by its id.',
    mode: 'The party’s way of travelling, by its id.',
    day: 'The day number of the trip or the world clock.',
    month: 'The month, by its id (with a calendar of the system’s own).',
    year: 'The year (with a calendar of the system’s own).',
    weekday: 'The day of the week, by its id.',
    holidays: 'Today’s holidays, a list: a condition holds if the list has the holiday.',
    connections: 'The kinds of connection of the stretch the party is on: roads, rivers, doors…',
    moons: 'The phase of a moon: new, waxing, full or waning.',
    party_mode: 'The party’s way of travelling, by its id.',
    party_stats: 'A stat of the party.',
    yesterday: 'A value of the day before.',
    below:
      'What an effect tried to take below its minimum today, by full name (below: party.values.food).',
    above: 'The values an effect tried to take above their maximum today, by id.',
    doing: 'The action under way (doing: camp); at the end of a day, the one the day ended in.',
    from: 'Discovering the map: the cell the empty one is seen from.',
    around:
      'Discovering the map: how many known neighbours of the cell have that terrain (around.lake: 2).',
    aroundCount: 'Discovering the map: how many neighbours of the cell are known.',
    common:
      'Discovering the map: the terrain most of its known neighbours have (a tie goes to the one it’s seen from).',
    commonCount: 'Discovering the map: how many known neighbours have the commonest terrain.',
  },
  history: {
    confirmClear: 'Clear the whole roll history? This can’t be undone.',
    confirmReset:
      'Start a new session? Drawn cards go back to their decks and once-only entries can come up again. This can’t be undone.',
    title: 'History',
    empty: 'Your rolls appear here.',
    clear: 'Clear',
    resetState: 'New session',
    resetStateTip:
      'Forget entries that can only come up once and put every drawn card back in its deck. With a seed, the rolls start over from it.',
    seeded: 'Seed: {seed}',
    seededHelp:
      'Rolls follow this seed: the same seed gives the same results to the same rolls, in the same order.\n• **New session** starts the sequence over: roll the same tables again and the same results come up\n• Share the seed and someone else can replay your session\nChange it or clear it in **Preferences** (the gear at the top).',
  },
  picker: {
    favorites: 'Favorites',
    search: 'Search tables…',
    none: 'Nothing matches.',
    choose: 'Pick a table, oracle, generator or deck to roll it.',
  },
  /** Narrowing a list of definitions by kind and tags. */
  filter: {
    title: 'Filter',
    titleCount: 'Filter ({count})',
    clear: 'Show all',
    kinds: 'Kinds',
    kindNames: vocabulary.en.kinds,
    tags: vocabulary.en.terms.tags,
    tagOff: "Show only what has the tag {tag} (click again: only what hasn't it)",
    tagOnly: "Showing only what has the tag {tag}; click to show only what hasn't it",
    tagNot: 'Hiding what has the tag {tag}; click to forget the tag',
    noTags: 'No definition here has tags.',
  },
  /** Where something is used (Packs' Used by, the Oracle's Rolled by). */
  uses: {
    how: {
      reads: 'reads it',
      changes: 'changes it',
      sets: 'sets it',
      derives: 'is made of it',
      names: 'names it',
    },
    kinds: {
      action: 'action',
      check: 'check',
      rules: 'travel rules',
      stat: 'party stat',
      bindings: 'bindings',
      sheet: 'sheet',
      clock: 'clock',
      clocks: 'clocks',
      faction: 'faction',
      factions: 'factions',
      weather: 'weather model',
      table: 'table',
      oracle: 'oracle',
      generator: 'generator',
      deck: 'deck',
    },
    none: 'Not used yet',
    as: 'as {name}',
  },
  edit: {
    name: 'Name',
    description: 'Description',
    tags: vocabulary.en.terms.tags,
    tagsHelp:
      "Words that sort this definition: the pack list's **Filter** (here and in Map's Oracle panel) shows only what has a tag, or hides it. A tag is any word the pack chooses; Enter or a comma adds one.\n• `encounters`, `people`, `places` — what it's about\n• `names` — a table of names\n• `rules` — rolled by the system's own rules (a trip's checks, a world turn), so a filter of `−rules` leaves what you'd roll by hand",
    removeTag: 'Remove {name}',
    roll: 'Dice',
    rollHelp:
      "Dice rolled on the table; each entry's **Range** says which totals pick it.\n• `1d6`, `2d6`, `1d20` — the usual dice\n• `d66` — two d6 read as tens and units (11–66)\n• `d%` — 1–100\n• `2d6kh1` — roll 2d6, keep the highest\n• `1d6 + {{survival}}` — plus a value the roll is given (a party stat, a field)\nEmpty: an entry is picked by **Weight**.",
    against: 'Against',
    againstHelp:
      "The number the dice are rolled against, compared with their total: the dice table says it as they're thrown (_You need 4 or less_) and whether it made it. The entries then read how it went, and need no **Range**:\n• **at or under** `4` — a roll-under: 1 to 4 make it\n• **at or over** `8` — meet or beat 8\n• **at or under** `{{acting.values.stealth}}` — a value of whoever acts\n• `{{acting.values.stealth + 2}}` — with a modifier\nAn entry's **When** reads `against.success: true` (made it), `against.margin: { gte: 3 }` (by 3 or more; negative when it failed) or `against.target`. Empty: the entries go by their ranges.",
    againstValue: 'The number',
    choose: 'Chosen, not rolled',
    chooseHelp:
      "The player chooses one of its entries instead of rolling it, in the middle of whatever rolls it (a defence chosen as a foe attacks): the entries whose **Only if** holds are offered, each with its **Result** as its name. Nothing of the roll happens until they choose; with **The computer makes my choices** (Preferences), or rolled where nobody is asked (the Oracle), the computer takes the entry with the best score. A table chosen has no dice.\n• **Who chooses** `{{encounter.target}}` — the one a foe's turn goes for: a foe or an ally present chooses by the computer\n• **Score** `guard` — a value each entry **Sets**, shown beside it, the highest the computer's\nEmpty, the party chooses, and the computer takes the first entry.",
    chooseBy: 'Who chooses',
    chooseScore: 'Score',
    againstOps: {
      none: 'nothing (by ranges)',
      lte: 'at or under',
      lt: 'under',
      gte: 'at or over',
      gt: 'over',
    },
    entries: 'Entries',
    range: 'Range',
    rangeHelp:
      'The rolled totals that pick this entry:\n• `3` — only a 3\n• `2-5` — from 2 to 5\n• `11-16` — with `d66`\nRanges must not overlap; the problems list says which totals are missing. Without dice, use **Weight** instead.',
    weight: 'Weight',
    weightHelp:
      'Relative chance when the table has no dice (default `1`):\n• `3` on one entry and `1` on another — three times as likely\n• `0` — never, unless chosen by a condition',
    result: 'Result',
    resultHelp:
      'What the entry says when it comes up; `{{result}}` puts there what **Then roll** gave.\n• `A ford, waist-deep`\n• `[**Ambush!**]{red}` — in bold red\n• `They are [friendly]{green}`\n• `A rumour: _{{result}}_` — in italics' +
      '\nIt can be styled: `**bold**`, `_italics_`, and `[text]{red}` for a colour or underlining (`red`, `orange`, `yellow`, `green`, `blue`, `purple`, `grey`, `underline`; several at once: `[text]{red underline}`).',
    then: 'Then roll',
    thenHelp:
      "Another table or generator rolled **when this entry comes up**; its result is added to this one's.\n• `table.ruins` — what the ruins are\n• `generator.npc` — a generator: who you meet\n• `core/table.npc` — a table from another pack (`pack/kind.id`)\nThe table it rolls sees what this entry **Sets**.",
    nothing: 'nothing',
    id: 'Id',
    idHelp:
      "Stable name of the entry, used by **translations** (`entries: { bandits: … }` in `locales/`) and by limits (**Only once**, **At most**).\n• `bandits`, `old-shrine`\nRenaming it breaks its translations; reordering entries doesn't.",
    addEntry: 'Add entry',
    remove: 'Remove',
    moveUp: 'Move up',
    moveDown: 'Move down',
    renumber: 'Number 1–{count}',
    renumberHelp:
      'Gives the entries consecutive ranges `1`, `2`, `3`… and sets the dice to match (`1d6` for six entries). Handy after adding or removing entries.',
    clamp: 'Clamp totals',
    clampHelp:
      'Modifiers can push a roll out of range (`1d6 + 3` gives 9). **On**: a total below the lowest range takes the first entry, above the highest the last one.\n**Off**: nothing comes up.\n• a reaction roll `2d6 + {{charisma}}` — usually on',
    onExhausted: 'When exhausted',
    onExhaustedHelp:
      'What happens when the entry rolled has reached its limit (**Only once** or **At most**):\n• **Roll again** — until an entry that can still come up\n• **Take the next one** — the next entry in the list\n• **Nothing** — no result this time',
    exhausted: { reroll: 'Roll again', next: 'Take the next one', none: 'Nothing' },
    advanced: 'Has conditions, values or limits (⋯ to see them).',
    more: 'Conditions, values and limits',
    when: 'Only if',
    whenHelp:
      "When the entry can come up, as rows of what it reads · comparison · value, on what the table sees (the map, the trip, the inputs, earlier fields); **YAML** writes it as the pack does:\n• `place.terrain: forest` — only in forests\n• `place.tags: landmark` — a tag of the cell\n• `place.danger: { gte: 3 }` — a value of the cell or region, 3 or more\n• `time.season: [autumn, winter]` — either season\n• `time.part: night` — a part of the calendar's day\n• `place.danger: { gt: '{{party.stats.stealth}}' }` — a variable: compared with another value\n• `party.stats.str: { gte: '{{1d20}}' }` — a roll under a stat (the same d20 for every entry of the roll)\n• `party.stats.survival: { gte: '{{roll}}' }` — under a stat on the table's own **Roll** (`roll`: its total, also in the entry's text, `set` and changes)\nEach value by its **full name**, which says where it comes from (`place.*`, `time.*`, `trip.*`, `system.*`, `world.*`, `party.*`): never hidden by a stat with the same name\n**Unless**: it can't come up when this matches:\n• `trip.connections: road` — not by road\nEmpty: always. An entry that can't come up is skipped as if it weren't there.",
    unless: 'Unless',
    set: 'Sets',
    setKey: 'What it sets',
    effectsKey: 'What changes',
    contextKey: 'What it passes on',
    setHelp:
      "Values the entry gives when it comes up, one row each (a name and its value). Later tables, the template and the trip read them:\n• `weather: storm` — the day's weather\n• `lost: true` — a value of the day the system declares (it can block travel)\n• `count: '{{2d6}}'` — a number rolled now\n• `terrain: '{{common}}'` — copied from what the table sees\n• `rolled: '{{roll}}'` — the total of the table's own roll",
    effects: 'Changes',
    effectsHelp:
      "What the entry changes in the trip's party when it comes up, one row each:\n• `party.stats.morale: -1` — takes 1 away\n• `party.values.food: '{{1d3}}'` — adds a rolled amount (`party.items.ration: 1`: an item)\n• `party.stats.fatigue: '=0'` — sets it\n• `acting.values.health: -1` — the character acting, when the system has characters\nThe values are the system's (stats, the party’s sheet and items, characters). During a trip they apply at once; rolled by hand, they're offered to the trip (**Apply to the trip**).",
    once: 'Only once',
    onceHelp:
      'Comes up **at most once per session** (a unique NPC, a one-off treasure); after that the table does what **When exhausted** says. Needs an **Id**.',
    pause: 'Pause',
    pauseHelp:
      'When this comes up **during a trip**, the trip stops after the roll and waits until you press **Continue**: time to describe the place, write lore or decide something.\n• a lair found in the forest\n• an ambush\nRolled by hand, it does nothing.',
    notable: 'Important',
    notableHelp:
      'Whether this result is an **important moment** of a trip, shown up front (in the card at the foot of the map, the way or the scene) rather than only in the journal.\n• **As usual** — important only when what it does is (a pause, a fight, a place made, a clock filled…)\n• **Yes** — always: an omen that matters, a sign of what is coming\n• **No** — never, nor what it sets off (its pause still waits in the trip’s panel): a quiet result of a check that always pauses\nA row marked **Yes** also makes its table’s roll the player’s when a trip’s **Rolls** is **I roll my own rolls**. Rolled by hand, it does nothing.',
    notableKind: 'As usual',
    notableYes: 'Yes',
    notableNo: 'No',
    maxOccurrences: 'At most',
    maxOccurrencesHelp:
      'Times it can come up per session:\n• `2` — twice, then **When exhausted**\nEmpty: no limit. Needs an **Id**.',
    again: 'Roll the table again',
    againHelp:
      'Rolls this same table that many more times when this entry comes up, and gives what each roll gives, one after another ("roll twice"): write `{{result}}` in its text where they go.\n• `2` — with **Result** `Roll twice: {{result}}`, two other entries\nAn entry that rolls again is rolled anew if it comes up, and so is one that came up already, unless **May repeat**. Not with **Then roll**: an entry either rolls another table or this one.',
    againRepeats: 'May repeat',
    againRepeatsHelp:
      'The same entry may come up again in the rolls of **Roll the table again** (a system that says “if they’re the same, make it worse”). Unticked, a repeat is rolled anew.',
    language: 'Language',
    baseLanguage: '{locale} (base)',
    translationHelp:
      'Translations are stored in `locales/<language>/` next to the file (`locales/es/encounters.yaml`), keyed by definition and entry id. Pick a language here and type the texts; empty fields fall back to the base language.',
    needsIds: 'Entries need ids to be translated.',
    assignIds: 'Give entries ids',
    deleteDefinition: 'Delete',
    confirmDelete: 'Delete "{name}"? This can’t be undone.',
    coverage: 'The ranges don’t cover every roll; see the problems below.',
    duplicateRow: 'Duplicate',
    input: 'Input',
    inputHelp:
      "What you choose **before rolling**, each option with its own list of entries:\n• the odds: `low`, `even`, `high`\n• an NPC's attitude: `hostile`, `wary`, `friendly`\nTables and trips can choose it too, with a value of the same name (`odds: high`).",
    inputLabel: 'Label',
    labelHelp:
      'Shown instead of the id when rolling, and translatable:\n• `odds` → _The odds_\n• `even` → _Even_\nEmpty: the id is shown.',
    optionLabel: 'Label',
    modes: 'Roll modes',
    modesHelp:
      'Ways of rolling this table that its system declares (`kind: roll-modes`), such as advantage: roll the whole roll several times and keep one total.\n**Ticked**: offered when rolling by hand.\n**By itself when**: used without asking when the condition holds:\n• `explorer: { gte: 1 }` — a party stat\n• `yesterday.lost: true` — got lost yesterday\n• `trip.weather: clear`\n**Unless**: not used by itself when this holds (written alone, the mode is used always but then):\n• `place.terrain: dense-forest`\nTwo modes that cancel each other out (advantage and disadvantage), together, give a normal roll.',
    modeWhen: 'by itself when',
    modeUnless: 'unless',
    noModes:
      'This pack and its dependencies declare no roll modes. Add a kind: roll-modes definition (New definition → Roll modes) to roll tables with advantage or any other way.',
    default: 'Default',
    defaultHelp:
      'The option selected when the roll panel opens:\n• `even` — for the odds\nEmpty: the first one.',
    firstOption: 'The first one',
    options: 'Options',
    optionsHelp:
      'The choices of the input, each with its own list of entries:\n• `low`, `even`, `high`\nRenaming an option renames its list of entries too.',
    newOption: 'New option',
    addOption: 'Add option',
    optionExists: 'There is already an option "{option}".',
    variant: '{input}: {option}',
    missingVariant: 'No entries for "{option}" yet.',
    createVariant: 'Create them',
    template: 'Template',
    templateHelp:
      "Text of the result: write `{{field}}` where each field's value goes.\n• `The ruins of {{site}}, guarded by {{guardian}}.`\n• `{{count}} wolves ({{mood}})`\nThe chips below add a field at the end. Empty: the fields are listed one per line.\nIt can be styled: `**bold**`, `_italics_`, and `[text]{red}` for a colour or underlining (`red`, `orange`, `yellow`, `green`, `blue`, `purple`, `grey`, `underline`; several at once: `[text]{red underline}`).",
    insertField: 'Add to the template',
    fields: 'Fields',
    fieldsHelp:
      'Each field is rolled **in order**; later fields and tables can use earlier values (`{{danger}}`). A field comes from:\n• a **Table** — `ruins`\n• a **Generator** — another generator\n• a **Deck** — `deck.omens`: a card drawn, gone until the deck is shuffled\n• **Dice** — `2d6kl1`, `d%`\n• a **Fixed value** — `3`, or a text with variables: `danger {{danger}} of 6`',
    fieldName: 'Name',
    fieldSource: 'From',
    fieldValue: 'Table, deck, dice or value',
    sources: {
      table: 'Table',
      generator: 'Generator',
      deck: 'Deck',
      roll: 'Dice',
      value: 'Fixed value',
    },
    fieldShuffle: 'Shuffle first',
    fieldShuffleHelp:
      "Every card goes back and the deck is shuffled **before this draw**, so a hand or a spread never repeats a card nor depends on earlier draws. Tick it on the first field that draws; the next ones take what's left.\n• `first: { deck: deck.omens, shuffle: true }`\n• `second: { deck: deck.omens }`\nOff: the card comes from what's left of the deck.",
    fieldModes: 'Roll modes',
    fieldModesHelp:
      "Ways of rolling that its system declares (`kind: roll-modes`), used for **this field's roll alone** when their condition holds, the generator's other rolls as they are: advantage on one of two rolls compared.\n**By itself when**: used when this holds, on what the generator sees (its inputs, earlier fields, the trip):\n• `acting.values.edge: { gte: 1 }` — whoever rolls has an edge\n• `danger: { gte: 3 }` — an earlier field\n**Unless**: not used when this holds (written alone, used always but then).\nTwo modes that cancel each other out, together, give a normal roll.",
    fieldLabel: 'What it rolls for',
    fieldLabelHelp:
      "A short name for **this roll**, shown to whoever rolls it as it's asked (_Kael: roll 1d4 for Damage_) and in front of its dice once rolled, so each die reads as what it is. Translated like the generator's other texts.\n• `label: Your attack`\n• `label: Its defence`\n• `label: Damage`\nEmpty: only the generator's name.",
    tableBy: 'Whose roll',
    tableByHelp:
      "Whose roll this is, read as it's rolled: an id, usually one the trip or an earlier table names. It's who **roller** is in a roll mode's conditions, and when it's a foe present and the player rolls only their own (**Who rolls the dice**: _I roll my own rolls_), the computer rolls it.\n• `{{who}}` — the one an earlier table named\n• `{{encounter.target}}` — whoever a foe's turn aims at\nEmpty: whoever acts.",
    fieldBy: 'Whose roll',
    fieldByHelp:
      "Whose roll this is, read as it's rolled: an id, usually from an earlier field or the trip. When it's a foe present and the player rolls only their own (**Who rolls the dice**: _I roll my own rolls_), the computer rolls it and never asks: the player isn't asked for the creature's defence.\n• `by: '{{foe}}'` — the foe an earlier field named\n• `by: '{{acting.id}}'` — whoever acts\nEmpty: whoever rolls the generator's other rolls.",
    fieldPreset: 'Preset to',
    fieldPresetHelp:
      "A value read as it's rolled: when it reads a number, the roll isn't rolled but comes out as that number, shown as **preset** (a die set to 5 by an ability), never asked of the player nor offered to roll again. When it reads anything else (nothing, an empty text), the roll is rolled as ever.\n• `preset: '{{params.die}}'` — the number an action passed on, if it passed one\n• `preset: '{{acting.values.steady}}'` — a value of whoever rolls\nEmpty: always rolled.",
    fieldMore: 'Conditions and context',
    fieldWhenHelp:
      '**Only if**: the field is rolled only when this holds, built as rows (what it reads · comparison · value), on what the generator sees (its inputs, earlier fields, the map or trip); otherwise it stays empty.\n• `time.season: winter`\n• `danger: { lte: 2 }` — an earlier field\n**Unless**: not when this matches:\n• `untouched: { lt: 90 }`\nEmpty: always.',
    fieldEach: 'Once for each of',
    fieldEachHelp:
      'Rolled once for each one of a list read as it’s rolled, their texts one after another and what each changes done.\n• `{{party.fighters.ids}}` — each of the party and its allies here: a blast that takes everyone\n• `{{present.fighters.ids}}` — each foe here\nEmpty: rolled once.',
    fieldAs: 'Each one read as',
    fieldAsHelp:
      'The name what’s rolled reads each one by, or the path of one it already reads.\n• `foe` — `characters[foe].name`\n• `encounter.target` — what a foe’s turn goes for, so a blow written for one hits each\nEmpty: `each`.',
    fieldContext: 'Context',
    fieldContextHelp:
      "Values given to the table or generator this field rolls, one row each (a name and its value):\n• `danger: 3` — as if the place were more dangerous\n• `timeOfDay: night`\n• `terrain: '{{terrain}}'` — passed on from what the generator sees",
    fieldExists: 'There is already a field "{field}".',
    addField: 'Add field',
    fieldAt: 'On the table',
    fieldAtHelp:
      'Where its card lies when the spread is shown: a **column** and a **row** from the top left, from 0. Cards without a place lie in a row after those with one. If a three-card spread lays its cards side by side:\n• `past: { deck: deck.omens, at: [0, 0] }`\n• `present: { deck: deck.omens, at: [1, 0] }`\n• `future: { deck: deck.omens, at: [2, 0] }`\nWhere they lie changes nothing of what they say.',
    fieldAtColumn: 'Column',
    fieldAtRow: 'Row',
    fieldAcross: 'Across',
    fieldAcrossHelp:
      'Its card lies **across** the one at the same place, turned a quarter over it (the card that crosses another in some tarot spreads):\n• `crossing: { deck: deck.omens, at: [1, 1], across: true }`',
    deckFace: 'How its cards look',
    deckFaceHelp:
      "What every card of the deck looks like when it's drawn; each card's own face (**⋯** on its row) adds to it. Drawn as a card in the Oracle, in hands and spreads, and in a trip's journal:\n• `turned: { reversed: true }` — every card upside down when what it set says so\n• `ink: red` — every card in red\nEmpty: cards are told by their text alone.",
    cardFace: 'Its face',
    cardFaceHelp:
      "How this card looks when it's drawn: a **picture** of a pack, or a face drawn from its parts (an index in its corners, a sign or an icon in its middle, a domino's pips, its ink). What the deck sets for every card is shown under it.\n• `image: my-pack/cards/fool.webp`\n• `corner: K` and `symbol: ♠` — a king of spades\n• `pips: [6, 3]` — a domino",
    faceImage: 'Picture',
    faceImageHelp:
      "An image of a pack drawn as the card, by its full name (`<pack>/<path>`): one of the PNG, JPEG or WebP files of the loaded packs.\n• `my-pack/cards/fool.webp`\nWith one, the card is the picture; the parts below are drawn when there's none.",
    faceCorner: 'Index',
    faceCornerHelp:
      'Written in two corners, as on a playing card (up to four characters):\n• `K`, `7`, `A`',
    faceSymbol: 'Sign',
    faceSymbolHelp:
      'Drawn large in the middle, and under the index (up to four characters):\n• `♠`, `☘`, `ᚠ`',
    faceIcon: 'Icon',
    faceIconHelp:
      'One of the bundled icons, drawn in the middle in place of the sign:\n• `game:anchor`\n• `game:caravel`',
    facePips: 'Pips',
    facePipsHelp: "A domino's two halves, each its number of pips (0 to 9):\n• `pips: [6, 3]`",
    faceInk: 'Ink',
    faceInkHelp: 'The colour its index, sign and pips are drawn in: black, red, or any colour.',
    faceInks: { none: '—', black: 'Black', red: 'Red', colour: 'A colour…' },
    faceTurned: 'Upside down when',
    faceTurnedHelp:
      "Drawn upside down when this holds on what the card set (its own values and those of the table it rolled) and on what the draw sees. A reversible deck's reversed cards are upside down already; this is for other reasons:\n• `world.clocks.doom: { gte: 4 }` — every card upside down while a clock of the world is at 4 or more\n• `omen: bad` — when its table set `omen: bad`\nEmpty: only when it came out reversed.",
    facePreview: 'As it looks',
    reshuffle: 'Reshuffle',
    reshuffleHelp:
      'When drawn cards go back into the deck:\n• **When the deck runs out** — like a real deck\n• **Only by hand** — a deck that empties for good\n• **After every draw** — every card always possible',
    reshuffles: {
      'when-empty': 'When the deck runs out',
      manual: 'Only by hand',
      'after-draw': 'After every draw',
    },
    deckBack: 'Its back',
    deckBackHelp:
      "The picture on the back of its cards, as they lie face down on the table before they're turned: an image of a pack, by its full name. Empty, the table's own back:\n• `my-pack/cards/back.webp`",
    reversible: 'Either way up',
    reversibleHelp:
      "Whether its cards come out upright or **reversed**, decided as each is drawn (as a tarot card). A reversed card is drawn upside down, reads its **Reversed text** (its usual text without one), and what it leads to sees `reversed: true` (in a table's conditions, say):\n• **Never** — always upright\n• **Half each** — `reversible: true`\n• **25%** — `reversible: { chance: 0.25 }`, one in four reversed",
    reversibleNever: 'Never',
    reversibleHalf: 'Half each',
    reversibleChance: 'Another chance',
    reversedChance: 'Chance reversed',
    reversedText: 'Reversed text',
    reversedTextHelp:
      'What the card says when it comes out reversed; empty, its usual text:\n• `The Tower, reversed: disaster put off, for now`',
    cards: 'Cards ({count} in the deck)',
    cardIdHelp:
      'Stable name of the card, used by **translations** (`cards: { ace: … }`) and to track drawn cards:\n• `ace-of-cups`',
    copies: 'Copies',
    copiesHelp:
      'How many of this card the deck has:\n• `3` — three times as likely as a single card\n• `1` — a unique card',
    cardText: 'Text',
    addCard: 'Add card',
  },
} as const
