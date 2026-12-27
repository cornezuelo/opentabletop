import { vocabulary } from '@open-tabletop/ui-kit'
// Source of truth for UI strings (English is the default locale). `es.ts` mirrors this shape.
export const en = {
  app: {
    title: vocabulary.en.apps.packs,
    tagline: 'Make and edit game systems.',
  },
  library: {
    packsTab: 'Packs',
    search: 'Search…',
    new: 'New',
    newSystemItem: 'System…',
    newPack: 'Pack…',
    newDefinition: 'Definition…',
    importAny: 'Import a .zip…',
    sideLabel: 'What the column lists',
    system: 'System',
    files: 'Files',
    images: 'Images',
    newSystemTitle: 'New system',
    newSystemName: 'Its name',
    newSystemHelp:
      'Makes a pack of yours with a system in it, started from a copy of the Generic rules.',
    create: 'Create',
    cancel: 'Cancel',
    nameTaken: 'There is already a system or pack called that.',
    holds: 'What it holds',
    holdsHelp:
      'Everything this pack declares, by kind. A click opens the first; the left column lists them all.',
    noHolds: 'Nothing yet: **New → Definition…** adds the first.',
    form: 'Form',
    yaml: 'YAML',
    used: 'Rolled by',
    defTabs: 'What to see of it',
    roll: 'Roll it in the Oracle ↗',
    readOnlyForm:
      'A bundled definition has no form to fill in: read it in YAML, or make a copy to change it.',
    withSystem:
      'This is edited with its system, {system}, in the tabs that show it with what it works with.',
    openSystem: 'Open it there',
    noSystem:
      'No system names this yet, so its form has nothing to work with: name it from a system’s Overview, or edit it in YAML.',
    readWith: 'No system uses this yet: what its form suggests comes from {system}.',
    notFound: 'This definition isn’t in its pack any more.',
    more: 'More',
    duplicate: 'Duplicate',
    copyTo: 'Copy to {pack}',
    delete: 'Delete',
    confirmDelete: 'Delete “{name}”? Ctrl+Z brings it back.',
    loneRules:
      'No system names these yet: they’re edited here, and a system takes them from its Overview.',
    noRules:
      'These bindings have no travel rules in their pack to answer: add them with **New → Definition…**, or edit the bindings in YAML.',
    openStyle: 'Open its form',
    kindNames: {
      table: 'Tables',
      oracle: 'Oracles',
      generator: 'Generators',
      deck: 'Decks',
      'travel-rules': 'Travel rules',
      bindings: 'Bindings',
      'roll-modes': 'Roll modes',
      dice: 'Dice',
      sheet: 'Sheets',
      items: 'Item catalogues',
      bestiary: 'Bestiaries',
      places: 'Places',
      pieces: 'Pieces',
      factions: 'Factions',
      clocks: 'Clocks',
      world: 'World rules',
      calendar: 'Calendars',
      weather: 'Weather models',
      land: 'Land models',
      style: 'Map styles',
      files: 'Files',
    },
  },
  shortcuts: {
    packs: 'Your packs',
  },
  nav: {
    // A phone's tabs at the bottom: one pane at a time.
    paneList: 'List',
    paneView: 'Editing',
    showSidebar: 'Show the systems list',
    hideSidebar: 'Hide the systems list (more room)',
    showHelp: 'Show the help',
    hideHelp: 'Hide the help (more room)',
    systems: 'Systems',
    help: 'Help and manual',
    undo: 'Undo the last change to your packs',
    redo: 'Redo',
    problems: '{count} problems',
  },
  styles: {
    copy: 'Make a copy',
    remove: 'Remove',
    confirmRemove:
      'Remove the style “{name}”? Maps drawn in it are drawn in the Schematic one until it’s back (↶ undoes it).',
    readOnly: 'This style comes bundled and is read-only: make a copy to change it.',
    missing: 'The style “{style}” is not loaded.',
    help: '**Make a copy** makes a new style of yours from this one, in your pack **My map styles**, to change in forms (a bundled style never changes). Its id is the copy’s; choose it for a map in [Map]({map}) (**Map settings → Style**, where **Edit** opens this same form beside the map).\nWhile a map drawn in a style is open in Map, in another tab, each change here shows on it at once (its names, regions, coordinates and glyphs are copied into a map when the style is chosen, so they reach it when it’s chosen again).',
  },
  origin: {
    bundled: 'bundled',
    edited: 'edited',
    personal: 'personal use',
    user: 'yours',
    updated: 'update',
    yoursGroup: 'Yours',
    bundledGroup: 'Bundled',
  },
  welcome: {
    title: vocabulary.en.apps.packs,
    body: 'A system is what a game is played with: its travel rules (how fast you go over each terrain and road, what you carry, what the party can do), the checks rolled on the way and the tables that answer them. Pick one on the left to see and edit it, or create a new one below the list. Bundled systems are read-only: **Duplicate** one to make it yours. Play them in the Travel app (trips without a map) or on a map in the Map app.',
  },
  tabs: {
    label: 'The pages of a system',
    groups: { rules: 'Rules', characters: 'Characters', world: 'The world' },
    overview: 'Overview',
    rules: 'Rules',
    checks: 'Checks',
    sheet: 'Sheet',
    bestiary: 'Bestiary',
    places: 'Places',
    pieces: 'Pieces',
    items: 'Items',
    factions: 'Factions',
    clocks: 'Clocks',
    world: 'World',
    calendar: 'Calendar',
    weather: 'Weather',
    land: 'Land',
    modes: 'Roll modes',
    dice: 'Dice',
    try: 'Try it',
    yaml: 'YAML',
  },
  parts: {
    items: {
      title: 'Its items',
      intro:
        "What its characters may carry (`kind: items`): catalogues of items, each with its name, description, tags, the places it fits and the numbers the sheet gives every item (its **Items** section: slots, weight, uses…). On a character's card, **Add an item** offers them by name; anything else is written by hand. Effects give an item from them when a character has none yet.",
      help: 'Item catalogues, as many as the system wants (gear, weapons, magic), named in its **Overview** (`items:`). Tables and conditions read what a character has:\n• `characters.kael.items.torch.count: { gte: 1 }` — has a torch\n• `acting.items.tags: light` — carries something tagged light\nEffects give and take them:\n• `acting.items.torch: -1` — one torch fewer\n• `party.members.items.ration: 1` — a ration each, from the catalogue if they have none',
      none: 'This system has no item catalogues: its characters may still carry items written by hand.',
      create: 'New catalogue',
    },
    pieces: {
      title: 'Its pieces',
      intro:
        'Shapes a map grows with as the party goes (`kind: pieces`): each drawn in text, with its exits, laid on a map played **Through exits, piece by piece**.',
      help: 'Catalogues of pieces, as many as the system wants, named in its **Overview** (`pieces:`). **Checks → Discovering the map** says what chooses the next piece.',
      none: 'This system has no catalogue of pieces: its maps are discovered cell by cell.',
      create: 'New catalogue of pieces',
    },
    places: {
      title: 'Its places',
      intro:
        "Places a result can make on the party's cell (`kind: places`): templates of points of interest, each with its name, text, icon, fields and the tags it gives the cell. A table, an action or a discovered cell's contents makes one with an effect (`place.pois.ruins: 1`); on a map in the Map app it's written into the map, in a trip without one the journal notes it. A place keeps what it was made with: changing a template touches only places made after.",
      help: 'Catalogues of places, as many as the system wants, named in its **Overview** (`places:`), and those of the packs a map or campaign adds. Effects make them on the party’s cell:\n• `place.pois.ruins: 1` — one **Ruins**\n• In discovery’s contents, `effects: { place.pois.shrine: 1 }` — the cell found holds a shrine, instead of a point of interest made of the result’s text',
      none: 'This system has no catalogue of places: results may still make plain points of interest from their text in discovery.',
      create: 'New catalogue of places',
    },
    bestiary: {
      title: 'Its bestiary',
      intro:
        "Creatures and kinds of people it can make (`kind: bestiary`): templates, each a character of a sheet written as one is, with rolls (`2d4`) filled in for each copy. A table or an action makes copies with an effect (`present.wolf: '{{1d4+2}}'`), and they stand among those present in the trip. A copy keeps what it was made with: changing a template touches only copies made after.",
      help: 'Bestiaries, as many as the system wants, named in its **Overview** (`bestiary:`), and those of the packs a map or campaign adds. Effects and conditions read the copies:\n• `present.wolf: 3` — three wolves come\n• `present.wolf.count: { gte: 1 }` — some wolf is here\n• `present.all.values.morale: -1` — every copy loses one morale',
      none: 'This system has no bestiary.',
      create: 'New bestiary',
    },
    clocks: {
      title: 'Its progress clocks',
      intro:
        "Clocks of its world (`kind: clocks`): segments that fill as something advances (a threat, a plan, a season of raids), each with what becomes of it once full; what happens when one fills is the world's (**World** tab). In Map they come with the world clock when it starts; trips, tables and faction turns fill them with effects, and conditions read them.",
      help: "One clocks definition per system, named in its **Overview** (`clocks:`). Conditions and tables read each by its id:\n• `world.clocks.the-wyrm-wakes: { gte: 6 }` — once it is full\nEffects fill it, from a trip, a table or a faction turn:\n• `world.clocks.the-wyrm-wakes: 1` — a segment more\n• `world.clocks.the-wyrm-wakes: -2` — two less\n• `world.clocks.the-wyrm-wakes: '=0'` — empty",
      none: 'This system declares no progress clocks: they can still be made by hand on a map.',
      create: 'New clocks',
    },
    world: {
      title: 'What its world does',
      intro:
        "Its world's rules (`kind: world`): what the world does by itself, with or without a trip going on, when something happens in it: a progress clock fills, a world turn is played, a condition turns true (a faction's value, an event's day). Each reaction does its steps: words on the timeline, a table rolled, changes to clocks and factions, another reaction or a world turn.",
      help: 'One world rules definition per system, named in its kind: system (`world:`). Each reaction comes at:\n• `world.turn` — after every world turn\n• `world.clocks.the-siege.full` — as a clock fills\n• `{ when: { factions.the-crown.values.strength: { lte: 0 } } }` — once, as it turns true\nIts steps: `say`, `roll`, `effects`, `do` (`world.reactions.<id>`, `world.turn`).',
      none: 'This system has no world rules: its world only moves by its clocks and factions.',
      create: 'New world rules',
    },
    factions: {
      title: 'Its factions',
      intro:
        "The powers of its world (`kind: factions`): each a character of a sheet (its values, conditions and relations) holding land on a map. On every world turn each one rolls a table, and what comes up changes it, another faction, its territory or the world clock's progress clocks. Their land is the cells they hold on a map: each starts with the cells that hold its **Starts on** (a region, a tag…, on any map) when a map brings them in (Map's World panel); from then on it's the map's, painted by hand there and won or lost cell by cell on world turns.",
      help: 'One factions definition per system, named in its **Overview** (`factions:`). Tables and conditions read them anywhere:\n• `factions.the-crown.values.strength: { gte: 3 }`\n• `place.faction: the-crown` — who holds the cell\nTheir turn tables change them with effects:\n• `faction.values.strength: 1` — the faction whose turn it is\n• `factions.the-rebels.values.strength: -1` — another\n• `faction.territory: 1` — a cell more, from its border\n• `world.clocks.the-siege: 1` — a progress clock of the world clock',
      none: 'This system has no factions.',
      create: 'New factions',
    },
    sheet: {
      title: 'Its sheets: the party and its characters',
      intro:
        "Two sheets, both optional. **The party's own** (`partySheet`): what belongs to the whole party (morale, fatigue, hirelings…), in every trip whoever travels. **Its characters'** (`sheet`): what each character has, so the party can be made of characters who join and leave; the **Checks** tab says which party stats come from them, and the party's items are theirs together. **Each map's** (`mapSheet`): what a map keeps of its own (a dungeon's alarm, a domain's dice), kept for each map and remembered when the party comes back. **Each place's** (`placeSheet`): what a place remembers (a ruin delved, a room's trap), kept for each place of each map. Each has values with their bounds, tracks, conditions and relations. When the system has factions, **their sheet** (chosen in the **Factions** tab) is edited here too.",
      help: "Named in its **Overview** (`partySheet:`, `sheet:`, `mapSheet:`, `placeSheet:`). Conditions and tables read the party's sheet, each character, the map and the place the party is on:\n• `party.values.morale: { gte: 3 }` — the party\n• `map.values.alarm: { gte: 2 }` — the map\n• `place.values.searched: { gte: 1 }` — the place\n• `characters.kael.values.health: { lte: 1 }` — one by id\n• `acting.values.wits: { gte: 3 }` — the one acting now\nEffects change them:\n• `party.values.morale: -1`\n• `party.members.values.health: -1` — every character\nA party stat can be a value of the party sheet: `from: { party: morale }` (in **Checks**).",
      none: 'This system has no sheet: its party is played as a whole, with its stats.',
      create: 'New characters sheet',
      createParty: 'New party sheet',
      createMap: 'New map sheet',
      createPlace: 'New place sheet',
      partyTab: 'the party',
      mapTab: 'each map',
      placeTab: 'each place',
      charactersTab: 'its characters',
      factionsTab: 'the factions',
      onlyParty: "This is the party's own sheet; the system has none for its characters yet.",
    },
    calendar: {
      title: "The system's calendar",
      intro:
        'The calendar its trips and the world clock name time with: the divisions of the day (meals, watches…), months and their seasons, weekdays, moons and holidays.',
      help: 'One calendar per system (`kind: calendar`), named in its **Overview**. Tables and checks read what it says about each moment:\n• `time.month: seedtime`, `time.weekday: fairday`, `time.year: { gte: 1022 }`\n• `time.moons.silver: full`\n• `time.holidays: lantern-night`\nWithout one, the default calendar counts days and four seasons of 90 days.',
      none: 'This system has no calendar: it uses the default one (days and four seasons).',
      create: 'New calendar',
    },
    weather: {
      title: 'Its weather models',
      intro:
        'Weather with inertia: today follows yesterday, with odds per season. A check whose binding names a model rolls it (`weather: weather.highland-skies`).',
      help: "Weather models (`kind: weather`) the system's bindings can name, listed in its **Overview**. Each kind of weather can set values for the day (`set: { snowed-in: true }`) that conditions read; the day's weather is `weather` in tables and conditions:\n• `trip.weather: storm`\n• `trip.weather: [rain, storm]`",
      none: 'This system names no weather models.',
      create: 'New weather model',
    },
    land: {
      starts: { open: 'Open land', caves: 'Caves', town: 'A town' },
      title: 'Its land models',
      intro:
        "Terrain with memory: for each terrain, how likely a cell next to it is to be each terrain, so land grows coherent (forests stay forests, hills gather into ranges). Map's **Generate land** fills empty cells with one, and discovery may decide empty cells with one (`discover.terrain: { land: land.default }`).",
      help: "Land models (`kind: land`), listed in its **Overview** (`land:`). An empty cell adds up the rows of its known neighbours' terrains and picks by those weights:\n• two forest neighbours count the forest row twice\n• none known: **Where nothing is known**\nDiscovery uses one by its bindings (`discover.terrain: { land: land.default }`), or a terrain table hands over to one (`set: { land: land.default }` on an entry).",
      none: 'This system names no land models.',
      create: 'New land model',
    },
    modes: {
      title: 'Roll modes of its packs',
      intro:
        'Ways of rolling its tables: advantage, disadvantage, or your own (three rolls keeping the middle one…). Tables offer them with `modes:` and use them by themselves with `modeWhen:`.',
      help: "Roll modes (`kind: roll-modes`) of the packs the system brings, its own first; another pack's (Core's) are read-only here, shared by every system that brings it: make your own in the system's pack to change them. A table uses them:\n• `modes: [roll-modes.advantage, roll-modes.disadvantage]` — offered when rolling by hand\n• `modeWhen: { roll-modes.advantage: { party.stats.explorer: { gte: 1 } } }` — by itself when it holds",
      none: 'The packs of this system declare no roll modes.',
      create: 'New roll modes',
    },
    dice: {
      title: 'Dice of its packs',
      intro:
        "Dice with faces of their own (`kind: dice`): what each face counts, its marks and what's drawn on it. A roll names one in brackets, `2d(dice.fortune)kh1`, and a table reads how many of each mark its dice show as `dice.marks.<mark>`.",
      help: "Dice of their own (`kind: dice`) of the packs the system brings, its own first; another pack's are read-only here. A table, oracle or generator rolls them:\n• `roll: '1d(dice.fortune) + 2d6'` — one of them and two plain d6\n• `roll: '2d(dice.fortune)kh1'` — two, the one that counts most kept\n• `when: { dice.marks.star: { gte: 1 } }` — an entry when a die kept shows a star\nA roll mode with `extra` adds one of them to the roll and keeps by what the faces count.",
      none: 'The packs of this system declare no dice of their own.',
      create: 'New die',
    },
  },
  itemsForm: {
    picture: 'Its picture',
    pictureOf: 'Picture of {name}',
    pictureHelp:
      "A picture of your image library for this item: shown on its row wherever a character holds it, unless that one has a picture of its own. It's yours, kept in this browser (and its backups), not in the pack, so you can give one to an item of a pack you can't edit.",
    name: 'Name',
    nameHelp: 'What this catalogue is called.\n• **Gear**\n• **Weapons**',
    items: 'Items',
    itemsHelp:
      "Each item, by an id tables and effects name it with (`items.<id>`): its name and description, its tags, where it fits, what it holds if it's a container, and a number for each field the sheet gives items (empty: the field's default).\n• `torch` — tags `light`, uses `3`\n• `backpack` — holds `6`, holds tags `pack`",
    itemName: 'Name',
    tags: 'Tags',
    tagsHelp:
      "Words conditions read it by, each one a pill; an effect may change one item's own later (`acting.items[params.blade].tags: '+hallowed'`, `-cursed`), and that one no longer piles with the rest:\n• `light` — `acting.items.tags: light`\n• `food`, `climbing`, `weapon`",
    needs: 'Needs',
    needsHelp:
      "What a character needs to have it, read with them as `self` and the entry as `item`: an ability's tier before it, a level, a skill. An action that offers the catalogue (a parameter **listed** from `items.<catalogue>`) offers only those whose **Needs** hold for the one acting; given by hand or by an effect, it's given all the same, and the journal says it.\n• `self.values.level` at least `3`\n• `self.items.quick.count` at least `1` — the tier before it\n• `self.values.level` at least `'{{item.tier}}'` — its own tier\nEmpty: anyone may have it.",
    fits: 'Fits',
    fitsHelp:
      "The places it may go, as a condition on the place (its tags, as the sheet's **Places** give them):\n• `place.tags` is `head` — a helm\n• `place.tags` in `hand, back` — a shield\nEmpty: any place.",
    unknownName: 'Unknown as',
    unknownNameHelp:
      "What it's held as while nobody knows what it is: given unknown (`acting.items.<id>.unknown: 1`, or `party.items.<id>.unknown: 1`), it's shown and told by this name, its own hidden, until it's identified (an effect, `acting.items.<id>.known: 1`; its **Use**; or by hand on the card). Tables read `items.<id>.unknown` (how many held unknown) and `items.<id>.known`. Empty: never held unknown.\n• **A stoppered flask** — a potion\n• **A rusted key** — a key whose door nobody knows yet",
    unknownDescription: 'Unknown, described',
    unknownDescriptionHelp:
      'What its card says while it’s held unknown, in place of its description.\n• **Green glass, waxed shut. Taste it, or drink it and see.**',
    use: 'Use',
    useHelp:
      "The system's action a **Use** button on the item takes, on a character's card in a trip: whoever holds it acts, and the action's steps read the item as `params.item` (its key), so one action serves several items. Held unknown, it's identified first. That action is no button of its own.\n• `actions.drink` — its steps `acting.items[params.item].count: -1` (it's spent) and what it does\nEmpty: no **Use**.",
    useNone: 'none',
    holdsRoom: 'Holds',
    holdsRoomHelp:
      "A container: how much fits inside (measured as the sheet's places are, by **What fills a place**). What's inside goes with it. Empty with no tags: not a container.\n• `6` — a backpack",
    holdsOverHelp:
      "Whether it takes more than it **Holds**, as a place's **Over its room** in **Sheet → Items**: **allow** (crammed, the room shows red) or **refuse** (nothing goes in that hasn't room left). Empty: as the sheet says for its places.\n• `allow` — a sack you can always stuff one more thing into",
    holdsTags: 'Holds as',
    holdsTagsHelp:
      "What it is as a place, so items fit it by these tags as by the sheet's places':\n• `pack` — anything that fits a pack fits inside it",
    noFields:
      'The sheet gives items no fields yet: add them in **Sheet → Items** (slots, weight, uses…), and each item here gets a box for them.',
  },
  piecesForm: {
    name: 'Name',
    nameHelp: 'What this catalogue is called.\n• **The deep caves**',
    grid: 'Grid',
    gridHelp:
      'The cells its pieces are drawn for. A map only lays the pieces of its own grid, so two catalogues may use the same ids:\n• **Squares** — a mark a cell\n• **Hexes** — rows half a cell apart, marks two characters from each other',
    squares: 'Squares',
    hexes: 'Hexes',
    marks: 'Marks',
    exitKinds: 'What exits of each kind have',
    exitKindsHelp:
      "Values every exit of a kind of connection has, unless the exit says otherwise: written on each connection as its piece is laid, read and changed in a trip as `connection.<key>` or `place.connections[params.door].<key>`. Dice in a value are rolled as the piece is laid, each exit its own roll.\n• `lock` — `'{{min(max(1d20 - 11, 0), 1)}}'`: a door locked on 12 or more on a D20, rolled for each\n• `state` — `shut`: every door laid shut, until an action opens it",
    marksHelp:
      'What each mark of a drawing lays, by terrain id. A space lays nothing; upper-case letters are exits.\n• `.` — `stone-floor`\n• `~` — `black-water`',
    pieces: 'Pieces',
    piecesHelp: 'Each piece, by the id a table names it with (`set: { piece: <id> }`).',
    pieceName: 'Name',
    room: 'A room',
    roomHelp:
      'Played as one place, as a region ticked **Played as one place** is: one step in, one check, its values read as `place.*`.',
    turn: 'May be turned',
    turnHelp: 'It may be turned and mirrored to fit. Unticked, it\u2019s laid as drawn.',
    contents: 'Contents',
    contentsHelp:
      'What\u2019s rolled on coming in, instead of `discover.contents`.\n• `table.crypt-contents`',
    tags: 'Tags of its cells',
    tagsHelp: 'Tags its cells get, what rules read.\n• `crypt` — `place.tags: crypt`',
    fields: 'Values',
    fieldsHelp: 'Values of its cells, or of its room, read as `place.<key>`.\n• `danger: 2`',
    cells: 'Drawing',
    cellsHelp:
      'The piece in text, what you see is its shape: a mark of **Marks** a cell, a space for nothing, and an upper-case letter on the cell **beyond** the piece for each exit, next to exactly one of its cells:\n• `A` over `.` — an exit going up',
    exits: 'Exits',
    exitsHelp:
      'What each letter of the drawing leaves on the map: a connection of its kind, a way on nobody has crossed yet. **Way in**: it may be entered by. If none is ticked, any may. A piece with no exits is laid from any side, as a tile.',
    exitKind: 'Kind of connection',
    noKind: '(choose)',
    entry: 'Way in',
    entryHelp: 'This exit may be the one the party comes in by. With none ticked, any may.',
    newMap: 'New map',
    newMapHelp:
      "This exit leads into a **map of its own**, made when the piece is laid: a sub-map hanging from the piece's cell beside the letter, drawn like this map and blank, discovered the same way once the party goes in. The way is of the exit's kind, and the party takes it with **Go in**, as any way into a sub-map. It's never a way in.\n• **New map** ticked, name empty — the new map is called after this one (_Below The Deep Ways_)\n• name `The deeper ways` — that name, numbered if a map has it already",
    newMapName: "New map's name",
    noExits: 'No letters in the drawing: laid from any side.',
  },
  placesForm: {
    name: 'Name',
    nameHelp: 'What this catalogue is called.\n• **Places of the marches**',
    places: 'Places',
    placesHelp:
      'Each place, by an id effects name it with (`place.pois.<id>`): its name and text, its icon, the tags its cell gets and its fields.\n• `ruins` — icon `game:castle-ruins`, tags `ruins`\n• `shrine` — tags `shrine`, read by an action that only works there (`place.tags: shrine`)',
    placeName: 'Name',
    descriptionHelp:
      'What the point of interest says. Variables and rolls are read from the result that makes it:\n• `{{result}}` — the result’s own text\n• `A camp of {{1d6+2}} travellers`',
    icon: 'Icon',
    iconHelp:
      'An icon of the map’s, by id, to tell it apart in the cell’s points of interest:\n• `game:castle-ruins`\n• `game:totem`\nEmpty: none.',
    tags: 'Tags of the cell',
    tagsHelp:
      'Tags the cell gets when the place is made there, as discovery’s `set: { tags }`: what rules read.\n• `ruins` — `place.tags: ruins`\n• `danger`, `landmark`',
    fields: 'Fields',
    fieldsHelp:
      'The point of interest’s fields, `key: value` pairs; values may hold variables and rolls, read when it’s made:\n• `skulls: {{1d6+2}}`\n• `god: forgotten`',
  },
  bestiaryForm: {
    name: 'Name',
    nameHelp: 'What this bestiary is called.\n• **Creatures of the marches**',
    sheet: 'Sheet',
    sheetHelp:
      "The sheet every template is made with, unless it names its own (`sheet.beast`). Creatures usually have a lighter sheet than the party's.",
    templateSheetHelp: "This template's own sheet, when it is not the bestiary's.\n• `sheet.beast`",
    sheetBestiary: "the bestiary's",
    behind: 'Left behind',
    behindHelp:
      "What becomes of copies when the party leaves the place they were made: they **stay** there (met again on return) or **leave** (gone; a new one may be rolled at the next visit). It is the system's to decide. Empty: stay.\n• `leave` — a new encounter every visit",
    behindDefault: 'stay (default)',
    follows: 'Follows the party',
    followsHelp:
      "Whether copies go along with the party when it leaves their place (a chase): they come to the next place with it, before anything there is rolled, and are among those present again. Those that don't follow are left behind (**Left behind**).\n• **Always** — `follows: true`\n• **While…** a condition, read with the copy acting and the trip as it is on reaching the next place (what lasts until another place still holds): `acting.conditions: hostile` — only while it means harm\n• `not: { trip.mode: riding }` — not if the party rides away (if the system has a way of travelling called so)\n• `not: { acting.conditions: fed }` — not once a condition given by an action (a costly escape: food thrown to them) holds on it\nA copy moved away from the party by hand follows nobody. Empty on a template: the bestiary's; on the bestiary: they don't.",
    followsDefault: 'no (default)',
    followsBestiary: "the bestiary's",
    followsNever: 'Never',
    followsAlways: 'Always',
    followsWhile: 'While…',
    templates: 'Templates',
    templateName: 'Name',
    like: 'Variant of',
    values: 'Values',
    conditions: 'Conditions',
    items: 'Items',
    tags: 'Tags',
    fights: 'Fights',
    actions: 'On its turn',
    names: 'Names',
    noSheet:
      "Its sheet isn't found: choose one above, or give the bestiary a **Sheet**, to edit its values.",
    templatesHelp:
      'Each template, folded to one line; click one to unfold its editor: the sheet it is made with, the values it starts with (a number or a roll, rolled for each copy), its conditions, tags and items, the template it is a variant of, its names and its token. Its id is what tables and effects name it with (`present.<id>`). Templates are edited here only: the Characters app shows them and makes copies.\n• `wolf` — values `health: {{2d4}}`\n• `wolf-leader` — a variant of `wolf`, tags `leader`',
  },
  clocksForm: {
    name: 'Name',
    nameHelp: 'What these clocks are called together.\n• **Threats of the realm**',
    clocks: 'Clocks',
    clocksHelp:
      "Each clock, by an id tables and conditions read it with (`world.clocks.<id>`): its name, its segments, where it starts and what becomes of it once full. What happens when it fills is the world's (**World** tab): **When full** lists those reactions.",
    clockName: 'Name',
    segments: 'Segments',
    segmentsHelp:
      'How many segments it has: any number from 1.\n• `4` — a short threat\n• `12` — a long campaign',
    filled: 'Starts at',
    filledHelp:
      'Segments already filled when the world clock starts (empty: none).\n• `2` — already under way',
    then: 'Then',
    thenHelp:
      'What becomes of it once full:\n• `keep` — it stays full (the default): conditions read it full\n• `reset` — it starts over, empty, and may fill again\n• `remove` — it goes away',
    keepByDefault: 'keep',
    whenFull: 'When full',
    whenFullHelp:
      "What the world does when it fills: the reactions of the system's world rules on `world.clocks.<id>.full` (the **World** tab), in order: words for the timeline, a table rolled, changes to clocks and factions.\n• **Add what happens when it fills** — a new reaction on it, in the World tab\nWhatever fills it (a trip, a table, a faction's turn, a click on the World panel), it happens once as it fills.",
    nothingWhenFull: 'Nothing: it only fills.',
    addWhenFull: 'Add what happens when it fills',
  },
  worldForm: {
    name: 'Name',
    nameHelp: 'What these rules are called.\n• **How the realm moves**',
    reactions: 'Reactions',
    reactionsHelp:
      "What the world does by itself, with or without a trip going on: each reaction comes at its moments (**At**), if its conditions hold, and does its steps in order. Played wherever the world moves (the World panel, the Campaign app, time moving under a trip), and in the order they're listed here when several come at once.\n• after every world turn, a rumour on the timeline\n• when the siege clock fills, the capital falls\n• once a faction's strength reaches 0, it breaks",
    none: 'No reactions yet: the world does nothing by itself but its clocks and factions.',
    reactionName: 'Name',
    on: 'At',
    onHelp:
      'When it comes, each moment a pill (Enter or a comma adds it):\n• `world.turn` — after every world turn, once every faction has taken its turn\n• `world.clocks.<id>.full` — as a progress clock fills, whatever fills it; a clock made by hand is named by its name in lowercase with dashes\nOr **As this turns true**: a condition, coming once as it turns true and again only after it stopped holding.\n• `factions.the-crown.values.strength` at most `0` — the crown falls\n• `world.events` is `market-day` — as a market day begins',
    asTrueHelp:
      "A moment written as a condition: it comes **once, as this turns true**, and again only after it has stopped holding. Looked at after everything that changes the world (time moving on, a turn, a clock, a trip's effects, a change by hand), and at the start of each day when time moves on several days at once. What already holds in a campaign that has never looked doesn't come.\nExamples:\n• `factions.the-crown.values.strength` at most `0`\n• `world.events` is `market-day` — an event's day\n• `world.clocks.the-siege` at least `4`\n• `time.season` is `winter` — as winter begins",
    when: 'Only when',
    whenHelp:
      'It only happens while this holds, seen as its moment comes (empty: always).\n• `factions.the-vale.values.strength` at most `2` — only a weakened Vale',
    unless: 'Not when',
    unlessHelp:
      "It doesn't happen while this holds.\n• `factions.the-crown.conditions` is `at-war`",
    do: 'Steps',
    doHelp:
      'What it does, in order, each step seeing what the ones before changed:\n• **Say** — a line on the timeline; `{{…}}` read the world: `The siege: {{world.clocks.the-siege}}`\n• **Roll** — a table, oracle, generator or deck: what comes up goes to the timeline, its effects apply\n• **Change** — clocks and factions: `world.clocks.the-siege` · `1`, `factions.the-crown.values.strength` · `-1`, `factions.the-rebels.territory` · `1`\n• **Bring** — another reaction (`world.reactions.<id>`) or a world turn (`world.turn`)\n• **Pause** — the world waits for the player to **Go on**, saying this (or nothing): `The bridge stands empty.`\n• **Ask** — the world waits for the player to choose one of a **Question**’s choices; the steps after it read the answer as `params.<id>` (`params.who` is `clans`)\nWhile the world waits nothing moves it (time, turns, a trip); then the rest goes on. A trip that skips pauses skips the world’s too; questions still wait.\nEach may have its own **Only when**. Reactions bringing each other in a loop are refused when the pack loads; ones that conditions make loop stop after 10 in a row, with a line on the timeline.',
    stepKind: 'What it does',
    kinds: { say: 'Say', roll: 'Roll', effects: 'Change', do: 'Bring', pause: 'Pause', ask: 'Ask' },
    pauseEmpty: 'nothing to say: only Go on',
    askNone: 'Add a question above first (Questions).',
    params: 'Questions',
    paramsHelp:
      "What the reaction may ask the player (an **Ask** step), each by an id its steps read the answer with (`params.<id>`): its question (**Name**) and its choices.\n• `who` · **Who takes the bridge?** · `clans`, `vale` — then a step **Only when** `params.who` is `clans`\nA choice's own name (`{ id: clans, name: The Clans }`) is written in YAML.",
    stepWhen: 'Only when',
    stepWhenHelp:
      'This step only, while this holds (empty: always), seen when its turn comes.\n• `factions.iron-clans.conditions` is `at-war`',
    addStep: 'Add a step',
    up: 'Move up',
    down: 'Move down',
    worldTurn: 'A world turn',
    afterTurn: 'After a world turn',
    clockFills: '{clock} fills',
    asTrue: 'As {when}',
    unknownMoment:
      "A moment the world doesn't have: expected world.turn or world.clocks.<id>.full.",
  },
  factionsForm: {
    name: 'Name',
    nameHelp: 'What these factions are called together.\n• **The powers of the realm**',
    sheet: 'Their sheet',
    sheetHelp:
      "The sheet every faction is made with (`kind: sheet`): their values (strength, wealth…), conditions (at war…) and kinds of relation (ally, rival). It can be the characters' or one of their own, edited in the **Sheet** tab.",
    turn: 'Their turn',
    turnHelp:
      "What each faction rolls on a world turn (a table, oracle, generator or deck), with its own values as `faction.*`:\n• `table.faction-turn` — a table of this pack\n• `generator.schemes` — a generator of this pack\n• `core/table.faction-turn` — Core's, for any game: it grows, holds or loses ground",
    every: 'Every (days)',
    everyHelp:
      "Days of the world clock between turns. Empty or 0: only by hand (Map's **World turn**).\n• `7` — a turn a week",
    byHand: 'by hand',
    factions: 'Factions',
    factionsHelp:
      'Each faction, by an id tables read it with (`factions.<id>.*`): its name, its colour on the map, its starting values, where it starts and, if it has one, a turn table of its own.\nTheir order counts: a world turn goes faction by faction in this order, each seeing what the ones before did. Drag a card by its handle (⠿) onto another, or ↑ ↓, to change it.',
    factionName: 'Name',
    color: 'Colour',
    colorHelp: 'Its colour on the map, as `#rrggbb`.\n• `#8b1e1e`',
    values: 'Starts with',
    valuesHelp:
      "Starting values of its sheet, one row each (value · what it starts at); the rest are the sheet's defaults.\n• `strength` · `4`\n• `reputation` · `-1`",
    territory: 'Starts on',
    territoryHelp:
      "Where it starts: every cell of a map that holds this condition, read as the cell's place (its region, tags, terrain…), on any map the factions are brought to (Map's World panel). Each holder is the last faction in the list that wants a cell. From then on its land is the map's (painted by hand, won and lost on world turns): changing this doesn't move it.\n• `place.region: The Vale` — every cell of a region (and of the regions inside it)\n• `place.tags: fort` — the cells tagged so on the map\n• `any: [{ place.region: The Hills }, { place.tags: watchtower }]` — both\n• `place.terrain: [hills, mountains]` — by terrain",
    nowhere: 'Nowhere',
    ownTurn: 'Own turn',
    ownTurnHelp: "A turn table of its own, instead of the factions' one.\n• `clan-turn`",
  },
  reaction: {
    when: 'As this turns true',
    whenHelp:
      "A moment written as a condition: it comes **once, as this turns true**, and again only after it has stopped holding. It's looked at after every change of the trip (a step, an effect, a result, a change by hand), reading what tables see, and what comes is played there and then. What already holds when a trip begins comes on its first step.\nExamples:\n• `party.values.morale` at most `0` — the hirelings leave\n• `party.values.food` at most `0` — the party starts to starve\n• `world.clocks.the-siege` at least `6` — once, as the siege clock reaches 6\nFor a state that should hold all the while (encumbered, weary), give the sheet's condition a **Holds while** instead. Empty: no such moment.",
    each: 'For each member',
    eachHelp:
      'Looked at member by member, reading each one as `acting` (`acting.values.health` at most `0`), and played with that member acting, so its effects on `acting.…` reach them; the journal says who. Each member comes once, as it turns true for them.',
    said: 'As {when}',
    saidEach: 'As {when}, for each member',
    change: 'Each time a value',
    changeHelp:
      "A moment that comes **each time a value goes down** (**is lost**) **or up** (**is gained**), however it changed: an effect, a result, damage, a change by hand. It comes again at every change, with no need to stop first. Its condition below, if any, only says while it may come, read as the value has just changed. What a value is as a trip begins (or a member joins) is only noted.\nExamples:\n• **is lost** `acting.values.sanity`, for each member — each time someone loses sanity, a check\n• **is lost** `acting.values.health`, while `acting.conditions.cursed` — the curse bites each time they're hurt\n• **is gained** `party.values.renown` — each time the party gains renown, a rumour\nNot chosen: the moment comes as its condition turns true.",
    changeNone: '— (by its condition)',
    lost: 'is lost',
    gained: 'is gained',
    whileChange: 'Only while',
    saidLost: 'Each time {value} is lost',
    saidGained: 'Each time {value} is gained',
    saidForEach: ', for each member',
  },
  sheet: {
    name: 'Name',
    nameHelp: "The sheet's name, shown where characters are made.\n• **Companion**",
    descriptionHelp:
      'What the sheet is for, shown where characters are made. Basic Markdown.\n• _One of the Company: their skills, their wounds and the rations they carry._',
    values: 'Values',
    valuesHelp:
      "Numbers each character has, with the bounds the system gives them (none: no bound, it may go negative). Tables and conditions read them as `characters.<id>.values.<value>` and `acting.values.<value>`:\n• `wits` — default `2`, min `0`, max `5`\n• `health` — max `'{{self.values.maxHealth}}'`: another value is its bound\n• `stress` — max `9`, shown as **boxes**",
    valueName: 'Name',
    default: 'Starts at',
    defaultHelp: 'What a new character has (empty: 0).\n• `2`',
    startRolledHelp:
      'What a new character has (empty: 0): a number, dice rolled for each new character (the same however often the same one is made), or a value listed before this one.\n• `2`\n• `{{3d6}}` — three six-sided dice, added\n• `{{1d6+10}}` — 11 to 16\n• `{{self.values.toughness}}` — starts as high as its Toughness, rolled or given before it',
    min: 'Min',
    max: 'Max',
    boundHelp:
      "Effects never take it past this. A number, or the sheet's other values in braces, with arithmetic as in **Made of**:\n• `0`\n• `'{{self.values.maxHealth}}'` — as high as the character's maxHealth\n• `'{{self.values.might * 2}}'` — twice Might\nOn a value **Made of** items it caps what's shown, not what's carried (a load of 12 shows 8): to see a load against a limit, use **Shown against**; to stop more going in, a place's room with **Over its room** `refuse`.\nEmpty: no bound.",
    from: 'Made of',
    fromHelp:
      "A value worked out from the sheet's other values, never set by hand nor by effects: it follows them at once (after every change, within its own min and max). Write the values in braces, with `+ - * /`, brackets and `floor`, `ceil`, `round`, `min`, `max`, `abs`; a minus between names takes spaces (ids may hold a hyphen):\n• `'{{self.values.might * 2 + 4}}'` — twice Might, plus 4\n• `'{{self.values.maxHealth - self.values.health}}'` — the wounds taken\n• `'{{floor(self.values.wits / 2)}}'` — half Wits, rounded down\nOr made of the items, as a map (`{ … }`): `sum`, `max` or `min` of a field, or `count: items`, among those its `where` lets in (it reads `item.*` and `place.*`):\n• `{ sum: items.slots }` — the load: every item's slots\n• `{ max: items.armour, where: { place.tags: worn } }` — the best armour worn\n• `{ count: items, where: { item.tags: light } }` — how many lights\nA **Max** caps it without stopping anything being carried: for a limit, see **Shown against** and **Over its room**.\nNo dice (it would change each time it's read). Empty: a value set by hand and by effects.",
    plus: 'Items add',
    plusHelp:
      "What the items add to the value while they count, on top of what it keeps: effects and the card still change the value itself, and everything that reads it (tables, conditions, the card) reads both. Written like **Made of** with items, as a map: `sum`, `max` or `min` of an item field, or `count: items`, among those its `where` lets in (it reads `item.*`, `place.*` and the character as `self.*`, what it keeps):\n• `{ sum: items.stealth, where: { place.tags: worn } }` — what's worn adds its stealth: a cloak with `stealth: 1` makes a Stealth of 2 read 3\n• `{ sum: items.guard }` — every shield carried adds its guard\n• `{ max: items.ward, where: { place.tags: worn, item.attuned: 1 } }` — the best ward among the charms worn and attuned\nWithin the value's own **Min** and **Max**. Taken off (moved where `where` doesn't let it in), it adds nothing. Not with **Made of**. Empty: nothing adds to it.",
    gain: 'Each gain',
    gainHelp:
      "How much an effect that adds to the value really adds: an expression in braces reading `change` (how much the effect adds) and the character as `self.*`, never under 0, so a gain never becomes a loss. Only effects that add (`+2`, `'{{1d4}}'`); one that sets (`'=3'`) and an edit on the card are as written:\n• `'{{max(1, change - self.values.hardy)}}'` — one less for each point of Hardy, at least one\n• `'{{change * 2}}'` — each gain doubled\n• `'{{max(0, change - 10 * self.values.forgetful)}}'` — 10 less for each point of a value that counts how forgetful they are\nNot with **Made of**. Empty: a gain is as the effect writes it.",
    loss: 'Each loss',
    lossHelp:
      "How much an effect that takes from the value really takes: an expression in braces reading `change` (how much the effect takes, written positive) and the character as `self.*`, never under 0, so a loss never becomes a gain. Only effects that take (`-2`, `'-{{1d6}}'`); one that sets (`'=0'`) and an edit on the card are as written:\n• `'{{change + self.values.dread}}'` — each loss as much more as their dread\n• `'{{max(1, change - self.values.ward)}}'` — one less for each point of a ward, at least one\n• `'{{ceil(change / 2)}}'` — half of each loss, rounded up\nNot with **Made of**. Empty: a loss is as the effect writes it.",
    steps: 'Steps',
    stepsHelp:
      "The only numbers the value may be, instead of a **Min** and a **Max**: a die that steps down and up a chain of sizes (a usage die, a step die). An effect's `-1` takes it one step down, `+1` one up, never past the first or the last; `'=N'` sets it to the step nearest N. Read in dice as it is: `1d{{map.values.exit}}`.\n• `4, 6, 8` — a d8 that drops to a d6, then a d4\n• `6, 8, 10, 12` — a die that grows as the value rises\n• on an item's field, `4, 6, 8, 10, 12` — each piece of armour's own wear die, stepped down by `acting.items[params.piece].wear: -1`\nWith **Shown as** `die`, it's shown as `d8` and chosen from its steps.",
    display: 'Shown as',
    displayHelp:
      'How the value is drawn wherever a character is shown (empty: a number box). All but **number**, **levels**, **die** and **check** need a max:\n• `number` — a number box\n• `of` — the number and its max (or its **Shown against**): **3 / 5**\n• `bar` — a bar filled up to its max (or its **Shown against**)\n• `boxes` — boxes to tick, as many as its max (stress, xp, a vow)\n• `ticks` — boxes filled a tick at a time, its max in ticks (a progress track: max 40, ten boxes of four)\n• `pips` — round dots, as many as its max (a rating from 1 to 5)\n• `dial` — a round clock of as many segments as its max\n• `levels` — the name of one of its **Levels**: the first is its min (or 0), the next one more…\n• `die` — a die of its size, `d8`; with **Steps**, chosen from them\n• `check` — one box for a yes or no (once a round, used): ticked, its max (or 1); cleared, its min (or 0)',
    ticks: 'Ticks a box',
    ticksHelp:
      'With **Shown as** `ticks`, how many ticks fill one of its boxes, 1 to 4 (empty: 4). The value counts ticks, and its max says how many in all:\n• max `40`, empty — ten boxes of four ticks, a progress track\n• max `12`, `2` — six boxes of two ticks',
    levels: 'Levels',
    levelsHelp:
      'With **Shown as** `levels`, the names the value picks, each one a pill (Enter or a comma adds it), from its min (or 0) up; beyond them the number is shown. Translate their names in the translation file, by id:\n• `unhurt, bruised, wounded, dying` — 0 is **unhurt**, 3 is **dying**\n• `d4, d6, d8, d10, d12` — a die size that grows with the value\n• with min `-3`: `hated, wary, neutral, …` — −3 is **hated**',
    tones: 'Tones',
    tonesHelp:
      "The colour it takes from a value up, `value: tone`, among the theme's `good`, `warning`, `danger` and `accent`:\n• `0: danger, 2: warning, 4: good` — red at 0 and 1, amber at 2 and 3, green from 4\n• `5: danger` — red only from 5 up\n• `0: danger, 50%: warning, 75%: good` — shares of its max, following it when it changes: with max 3, red at 0 and 1, amber at 2, green at 3 (with a **Shown against**, shares of it)\n• `0: good, '{{self.values.capacity}}': danger` — red from the capacity up: a threshold may be the sheet's other values in braces\nEmpty: the theme's accent.",
    of: 'Shown against',
    ofHelp:
      "With **Shown as** `of` or `bar`, what the value is drawn against when that isn't its max: never a bound, it may go past it (a load against a capacity); shares in **Tones** are shares of it. A number, or the sheet's other values in braces:\n• `'{{self.values.capacity}}'` — **28 / 8**, a full bar\n• `10`\nEmpty: its max.",
    relationDisplayHelp:
      "How a relation's number is drawn, as a value's **Shown as** (it needs a max, except **number**):\n• `pips` — a bond from 0 to 3 as dots\n• `bar`",
    preview: 'Preview',
    previewHelp:
      'A character made with this sheet as it is now, drawn as everywhere characters are shown. Try it: what you change here is kept nowhere.',
    previewName: 'Example',
    group: 'Group',
    groupHelp: 'The card it is shown in, under the group’s name.\n• `attributes`\n• `meters`',
    groups: 'Groups',
    groupsHelp:
      'The headings values are shown under, in this order, with a name in each language. A value says its group in its **Group** column.\n• `skills` — **Skills**\n• `body` — **Body**',
    groupName: 'Name',
    folded: 'Folded',
    foldedHelp:
      'On a character’s card, the group shows only the values play has changed (not as a new character has them, and never those made of others), and a button for all of them. For what is seldom looked at: numbers the rules keep count of as you play (reactions this round, what’s in hand), what each thing worn adds…',
    conditions: 'Conditions',
    conditionsHelp:
      'States a character has or not (wounded, hungry, a trauma). Each may block things for the whole party while someone has it. Effects set and clear them, or one holds by itself while its **Holds while** does; conditions read them:\n• `acting.conditions.wounded: true` — the acting character is wounded\n• `characters.mara.conditions: wounded` — whether Mara is\n• `unless: { conditions: wounded }` in a party stat — counts only the unwounded',
    conditionName: 'Name',
    blocks: 'Blocks',
    blocksHelp:
      "What the party can't do while any member has it, each one a pill (Enter or a comma adds it):\n• `travel.move` — no moving on\n• `actions.forced-march` — an action of the system\n• `modes.horse` — a way of travelling\nThe trip says who has it.",
    holdsWhen: 'Holds while',
    holdsWhenHelp:
      "A condition that holds by itself while this is true, never set or cleared by hand nor by effects: a state, not something that happens. It reads the character as `self` and, on a trip, the world too:\n• `self.values.dread: { gte: 6 }` — while dread is full\n• `self.values.load: { gt: '{{self.values.capacity}}' }` — while carrying more than it can\n• `trip.mode: boat` — while the party travels by boat\n• `time.season: winter` and `self.values.health: { lt: 2 }` — hurt in winter\nOne that reads the world follows it on the trip; in the roster it stays as last seen. Something that should happen once (a line, an effect) is an action, not a condition. Empty: effects set and clear it.",
    byEffects: 'set by effects',
    lasts: 'Lasts',
    toldGains: 'Told when gained',
    toldLoses: 'Told when lost',
    toldHelp:
      "How a fight and the journal tell it when someone gains it or loses it, in your system's words; `{{name}}` is that one's name. Empty: the generic _Name: Condition_.\n• `{{name}} falls` — a foe down\n• `{{name}} steadies` — rattled no more",
    adds: 'Adds',
    addsHelp:
      "What it adds to the character's values while it holds: tables, conditions and the card read the value with it; the value itself (what effects change) stays as it was, and reads as before once the condition goes. Within the value's bounds.\n• `dodge` — `-10`: dodging worse while it lasts\n• `armor` — `1`: one more point of armour\n• `dodge` — `{{0 - 10 * map.values.howls}}`: as much as the map says, read again as it changes (no dice)\nWith **Lasts** for **places**, a potion's effect for a few rooms; with **Holds while**, a penalty while hurt.",
    until: 'Until',
    untilHelp:
      'The moments that end it as they come, whatever is left of it: nothing else needs to take it off.\n• `encounter.end` — until the fight is over\n• `actions.camp.done` — until the party has camped (any action of the system, once done)\n• `time.day-end` — until the day ends\nSeveral: whichever comes first. Empty: until something clears it, or what it lasts runs out.',
    immuneWhen: 'Immune while',
    never: 'Never',
    immuneWhenHelp:
      'What keeps it off a character: while this holds it isn’t given, one it already had goes, and one that holds by itself doesn’t. The character is read as `self.*`.\n• `self.tags: stone` — those made of stone\n• `self.items.charm.count: { gte: 1 }` — whoever carries the charm',
    givers: 'Keeps who gave it',
    giversHelp:
      "Remembers whoever was acting as an effect gave it, for a mark that helps only those who left it: read as `by.<id>`, a list.\n• `'characters[params.foe].by.marked': '{{acting.id}}'` — the one acting marked that foe",
    lastsHelp:
      "A condition given **for a while**: an effect's number gives it for that many, counted down as each one begins (a round, its own turn) or is entered (a place), or as the trip's time passes (minutes), and it's gone when none is left; those of rounds and turns also when the fight ends:\n• **rounds** — `acting.conditions.dazed: 2`: two rounds\n• **turns** — `characters[target].conditions.braced: 1`: until its next turn\n• **places** — `party.conditions.hidden: 3`: until the third place from here is entered, fight or not\n• **minutes** — `acting.conditions.steadied: 60`: for an hour of the trip (marching, resting, waiting), fight or not; `'{{60 * acting.values.level}}'`, an hour for each level\n• `'{{1d4}}'` — a roll of them; given again, they add up; `'=0'` ends it\n`true` still gives it with no end. Conditions read what's left as `acting.left.dazed`. Empty: it lasts until cleared. Not for one that holds by itself.",
    relations: 'Kinds of relation',
    relationsHelp:
      "Relations a character may hold to anything with a reference (another character, a place, a faction, a note), like Ironsworn's bonds. A kind with bounds carries a number:\n• `bond` — min `0`, max `10`\n• `home` — no number",
    items: 'Items',
    itemsHelp:
      "What items have in this system and where they go; the items themselves are in the **Items** tab's catalogues, or written by hand on a character. Nothing here is required: a sheet without it still lets characters carry items by name and count.",
    itemFields: 'Fields of every item',
    itemFieldsHelp:
      "The numbers every item has in this system, with their bounds and how they're shown, as values are. Tables read them as `characters.<id>.items.<item>.<field>`, and a value **Made of** `{ sum: items.<field> }` adds them up:\n• `slots` — default `1`, min `0`\n• `weight` — min `0`\n• `uses` — min `0`, max `3`, shown as **pips**, **Runs out**\nA bound may read the item's other fields, so each item has its own: `filled` — min `0`, max `'{{item.segments}}'` (a clock of four, another of ten)",
    spent: 'Runs out',
    spentHelp:
      'Reaching its min uses one of the item up: its count goes down and the next one starts again at its number (a torch of 3 uses, three torches). The last one is gone. Off: the item stays, empty (a lantern without oil).',
    places: 'Places',
    placesHelp:
      "Where items may be (hands, belt, pack, a horse's saddlebags…), each with tags items fit by (an item's **Fits**) and how much room (a number, or the sheet's values: `'{{self.values.might}}'`). Any body: a three-headed beast declares three places tagged `head`. Empty: items are one list.\n• `hands` — tags `hand`, room `2`\n• `pack` — tags `pack`, room `'{{self.values.capacity}}'`",
    placeName: 'Name',
    placeTags: 'Tags',
    placeTakes: 'Takes',
    placeTakesHelp:
      'What the place takes, a condition on the item (its `item.tags`, `item.id`, `item.fields.<id>`), besides where the item **Fits**: a place for abilities takes only abilities, so gear never lands there.\n• `item.tags: ability` — only abilities\n• `item.fields.slots: 0` — only what weighs nothing\nEmpty: anything that fits it.',
    placeCarried: 'Carried',
    placeCarriedHelp:
      "Whether what's in it is carried. Unticked, it counts in no **Room in all**: abilities a character knows, a stash left at home. Its own **Room** still counts.",
    placeDisplay: 'Shown as',
    placeDisplayHelp:
      "How the character's card shows it:\n• **list** (the default): names, counts and where each goes\n• **cards**: each one a card with its description and fields, for abilities, knacks, talents",
    placeDisplayList: 'list (default)',
    placeSize: 'Measured by',
    placeSizeHelp:
      "The item field that says how much room each item takes in this place, when it isn't the sheet's **What fills a place**: a thing takes one hand but weighs two in the bags.\n• `weight` — the bags filled by weight, while the hands are filled by `slots`\nEmpty: the sheet's **What fills a place**.",
    placeSizeSheet: "the sheet's",
    bundle: 'Bundled by',
    bundleHelp:
      'The item field that says how many of one item share one unit of room (light things bundled, coins by the hundred): a stack takes its count over it, rounded up, times its size, so one more of a bundle not yet full takes no room.\n• `bundle` — rations with `bundle: 10`: 1 to 10 take one slot, 11 take two\n• coins with `bundle: 100`: 250 coins take three\nEmpty: each item takes its own room.',
    bundleNone: 'none',
    room: 'Room',
    size: 'What fills a place',
    sizeHelp:
      'The field that says how much room an item takes (times how many there are). Empty: each item takes one.\n• `slots`',
    sizeCount: 'one each',
    share: 'Shared out',
    shareHelp:
      "How what the party spends or gains of an item (`party.items.ration: -3`, `party.items.ration: 2`) is shared out among the characters of this sheet: the party's own items go first, then theirs.\n• **even** (the default): taken from whoever has most, given to whoever has least, one at a time\n• **in order**: the first character gives (or takes) all it can, then the next\nWithout characters, the party's own sheet keeps them.",
    shareEven: 'even (default)',
    build: 'Numbers and points to give',
    buildHelp:
      "How a new character's values are made: numbers it arranges among some values, one each (an array), points it spreads among them (a point-buy), or both, the points raising the numbers arranged. Each point raises a value a step above where it starts, and one taken below its start gives a point back. Characters' **New character** asks for them, and won't make it until every number is placed and every point spent; what the sheet rolls from them (a health from a stat) is rolled after.\n• **Numbers** `2, 1, 1, 0` — each given once, to one value; fewer numbers than values leave the rest as they start\n• **Points** `4` — how many to spread\n• **Among** `might`, `wits`, `grace` — the values they go to, each starting from a number\n• **At most** `2` — none higher as it's made (empty: each value's own max)\n• **At least** `-1` — none lower as it's made (empty: each value's own min)\n• **Below start** `1` — how many may end below where they start (empty: any; `0`: none)\nEmpty **Numbers** and **Points**: nothing to give.",
    buildName: 'Step’s name',
    buildOne: 'Values {n}',
    buildAdd: '+ Another, in a step of its own',
    buildRemove: 'Remove',
    buildAdds: 'Added to what each starts with',
    buildAddsHelp:
      'Each number is added to what the value **Starts at**, instead of taking its place.\n`60` on a skill that starts at `10` — 70 (without it, 60)',
    buildOnly: 'Numbers only some may take',
    buildOnlyHelp:
      'For each number, the values that may take it; with none, any of them.\n`60` — `swords`, `axes`: the 60 goes to a weapon',
    buildOnlyOf: 'Values that may take {n}',
    buildArray: 'Numbers',
    buildPoints: 'Points',
    buildValues: 'Among',
    buildMax: 'At most',
    buildMin: 'At least',
    buildLower: 'Below start',
    buildWith: 'Points of',
    buildWithHelp:
      'Instead of a number of **Points**, those of a value of the character: as many as it has when the step comes, those spent taken from it, the rest kept for later (experience spent as a character gets better). Nothing has to be spent.\n• `self.values.xp` — spend experience on the values listed\n• `self.values.skill-points` with **What each step costs** `4, 8, 12` — a rank dearer the higher it goes\nEmpty: the **Points** given.',
    buildHigher: 'Above start',
    buildHigherHelp:
      'How many of the values may end above where they start; empty, any.\n• `1` — one of them, not both (a rank of one or the other)\n• `0` — none raised, points only moved',
    buildRise: 'Rises at most',
    buildRiseHelp:
      'How many steps any one value may rise this time; empty, as far as its max.\n• `1` — a rank in each at most\n• `2` — two steps at most',
    buildDescription: 'What they stand for',
    buildCost: 'What each step costs',
    buildCostHelp:
      "For games where a higher rank costs more points: the price of reaching each step, from 1 up, one row for all the values or one for some (a value, or a group of values); the rest cost a point a step. None goes past the last step priced as it's made, and one taken back gives back what it cost.\n• (all) · `1, 2, 3, 5` — reaching 1 costs 1, reaching 4 costs 5\n• `combat` · `2, 4, 6` — the values of the group _combat_ dearer, 3 at most\nEmpty: a point a step.",
    buildCostFor: 'For',
    buildCostAll: 'all of them',
    buildCostAdd: '+ Prices',
    order: 'Order of the steps',
    orderHelp:
      "The order Characters' **New character** asks the steps in, when it isn't the usual one (name, numbers and points, rolls, tables, choices, what's written): those listed first, in this order (drag to reorder), the rest after as usual. Points asked after a table or a choice start from the values those steps made: a culture that gives the skills their ranks, then points of experience on top.\n• `name`, `tables.culture`, `build.experience` — the culture first, then the points\nEmpty: the usual order.",
    main: 'Main value',
    mainHelp:
      'The value that says at a glance how a character of this sheet is, drawn beside its name where there’s no room for the whole sheet (a fight’s cards), as the value says it’s shown.\n• **The first with a max** — the first value drawn against a max (a bar, boxes, ticks, `of`, a dial), or none\n• `main: health` — health, even shown as a plain number',
    mainFirst: 'The first with a max',
    glance: 'Also at a glance',
    glanceHelp:
      'More values said under the main one where there’s no room for the whole sheet (a fight’s cards), as each is shown: a level by its name, a number as it is. Empty: only the main one.\n• `glance: [rank]` — a foe’s rank under its track\n• `glance: [armour, speed]` — two numbers',
    over: 'Over its room',
    overHelp:
      "Whether a place with a **Room** takes more than fits in it:\n• **allow** (the default): its room is only shown, and goes red when it's over; a condition says what being over means (`self.values.load: { gt: '{{self.values.capacity}}' }`)\n• **refuse**: nothing goes in that hasn't room left. Characters' cards offer no full place, a move there is refused, and what an effect gives goes where there's room; with none, **When it doesn't fit** says what becomes of it\nOn the sheet it's every place's, and the **Room in all**'s; a place may say otherwise in its own column (a pack that holds more, worn hands that don't). A room that shrinks later leaves what's there.",
    overAllow: 'allow (default)',
    roomAll: 'Room in all',
    roomAllHelp:
      "How much a character carries in all, besides the room of each place, measured by **What fills a place** over everything it has (inside containers and in no place too). A number, or the sheet's values in braces. With **Over its room** `refuse`, nothing more goes in past it (each place may still allow more of its own). Tables read it as `self.carried.room`, and what's carried as `self.carried.used`.\n• `'{{self.values.capacity}}'` — no more than the capacity\n• `'{{self.values.capacity * 2}}'` — slowed past the capacity (a condition), stopped at twice it\n• `10`\nEmpty: no room in all; only the places' count.",
    roomAllNone: 'none',
    fullLeave: 'leave (default)',
    full: "When it doesn't fit",
    fullHelp:
      "What becomes of an item an effect gives (a table's find, a share of what the party gains) when there's no room left for it, where a place or the **Room in all** refuses more. As many as fit go in; the rest:\n• **leave** (the default): is left behind, said in the journal\n• **ask**: waits on the character's card, in no place, and the trip waits for the player to make room (drop something, or move it to a place)\nA character's card never adds by hand what has no room.",
    overSheet: "the sheet's",
    start: 'Starts with',
    startHelp:
      "What a new character of this sheet carries, from the system's catalogues (the **Items** tab), one row each: the item and how many. On the party's own sheet, what every new trip starts with (the stores of a party without characters).\n• `ration` · `2` — two rations each\n• `torch` · `1`",
    startItem: 'Item',
    choose: 'Chosen as it’s made',
    chooseHelp:
      "What a new character chooses among a catalogue's entries as it's made, each choice a row: Characters' **New character** lists the entries and won't make the character until each is chosen; what's chosen is in its items, where it fits.\n• **From**: the catalogue listed.\n• **Which**: a condition on each entry, read as `item.*`: `item.tags: weapon` — its weapons; `item.id: [rope, torch]` — those two; `item.price: { lte: 2 }` — those of a field 2 or less.\n• **How many**: different entries to choose (1 if empty).\n• **By default**: what's given to one made where nobody chooses (on a trip, a token), and chosen to begin with in New character; empty: nothing.",
    chooseName: 'Name',
    chooseFrom: 'From',
    chooseFromHelp:
      "The catalogue whose entries are offered (`items.<id>`), one of the system's; or what the character has in one of its places (`self.places.<place>`), to better one of them.",
    chooseWhere: 'Which',
    chooseWhereHelp:
      'A condition on each entry, read as `item.*` (its id, tags and numbers): `item.tags: weapon` — those tagged weapon; `item.id: [rope, torch]` — those two. Empty: all of the catalogue.',
    chooseEffects: 'What choosing it does',
    chooseEffectsHelp:
      'In place of giving it: changes on the character, `entry` naming the one chosen. With **From** a place (`self.places.<place>`), what they have there is offered, to better one:\n• `self.items[entry].power: 1` — one more power to the one chosen',
    chooseCount: 'How many',
    chooseCountHelp: 'How many different entries are chosen: `2` — two of them. Empty: one.',
    chooseDefault: 'By default',
    chooseDefaultHelp:
      "Entries given to one made where nobody chooses (on a trip, a token), and chosen to begin with when it's made in Characters; no more than **How many**. Empty: nothing.",
    advances: 'Getting better',
    advancesHelp:
      'The ways a character of this sheet gets better: a level, a rank. Each is offered on its card while its **Ready when** holds, spends and gives what **Changes** says, and goes through its own steps (points, tables, choices, what’s written), the ones a new character has, starting from the character as it is. Empty: nothing is offered.',
    advanceWhen: 'Ready when',
    advanceWhenHelp:
      'A condition on the character, as `self.*`:\n• `self.values.xp: { gte: 10 }` — at 10 experience\n• `self.values.xp: { gte: "{{self.values.level * 5}}" }` — at five times its level',
    advanceUnless: 'Not while',
    advanceEffects: 'Changes',
    advanceEffectsHelp:
      'What it spends and gives before its steps, which already read it:\n• `self.values.xp: -10` — ten experience spent\n• `self.values.level: 1` — a level more',
    stepTables: 'Tables',
    stepChoices: 'Choices',
    stepTexts: 'What it writes',
    advanceSteps: 'Steps of {name}',
    texts: 'Written as it’s made',
    textsHelp:
      "What a new character writes in its own words as it's made (a vow, a bond, a look), each a step of its own after the choices, and on its card afterwards, where it can be changed.\n`vow` — **Your vow**, suggested by a table of goals\n`bonds` — **Your bonds**, 3 lines\nConditions read it as `self.texts.vow`.",
    textSuggest: 'Suggested by',
    textSuggestHelp:
      'A table, oracle or generator of the system: **Suggest**, in the step, rolls it and writes what comes up, to keep or change. It reads the character as made so far (`self.*`). Empty: nothing is suggested.',
    textLines: 'Lines',
    tables: 'Tables rolled as it’s made',
    tablesHelp:
      "Tables rolled as a new character is made, each a step of Characters' **New character** (after its values and rolls, before its choices): where they come from, what befell them. What the result says is written on the character with its effects, read as `self.*`:\n• `effects: { self.items.shield: 1 }` — a shield in their kit\n• `effects: { self.values.might: 1 }` — a point more of a value\n• `effects: { self.values.dread: '{{1d3}}' }` — dice, rolled as it's made\n• `effects: { self.conditions.scarred: true }` — a condition\n**Roll this step** rolls it again; the steps after it read what it gave.",
    tableChosenOnly: 'Only chosen',
    tableChosenOnlyHelp:
      'Nothing is rolled: the player takes one of the rows that hold (their `when`), and the steps after it read which (`chosen.<id>: <row>`). For a class, an origin, or what a level gives.',
    tableRolledOnly: 'Only rolled',
    tableRolledOnlyHelp:
      'The player may take one of the table’s rows instead of rolling it, its step listing them. Ticked, it’s only rolled.',
    tableRolled: 'Table',
    tableRolledHelp:
      'The table (or oracle, or generator) rolled: one of this pack, or of a pack it depends on. Its results’ effects on `self.*` are written on the character being made.',
    buyWith: 'Bought with',
    buyWithHelp:
      "Bought, not given: the value of the character each entry is paid with, as the steps before left it (one rolled as it's made, a purse). Each entry costs its **Price**, may be bought several times, and what's spent comes off the value; **How many** is then the most things in all (empty: as many as it pays for). Empty: given, not bought.\n`self.values.silver` — paid in their own silver",
    buyPrice: 'Price',
    buyPriceHelp:
      "The field of the entries that says what each costs (one of the sheet's item fields): `item.price`. An entry without it costs nothing.",
    stepWhen: 'Asked when',
    stepWhenHelp:
      "Asked only if this holds, read on the character as the steps before made it (`self.*`) and what they chose (`chosen.<choice>`); otherwise the step is left out, and what it had decided with it. Empty: always.\n`self.values.survival: { gte: 2 }` — one with Survival 2 or more\n`self.items.shield.count: { gte: 1 }` — one who already has a shield\n`chosen.calling: mystic` — one who chose the mystic\nA step reads only those before it: tables come before choices, each in the sheet's order (or as **Order of the steps** says).\nA build asked only when it holds (an array for those who chose it) starts from the values as the steps before left them, and leaves them so when it isn't asked.",
    stepUnless: 'Not asked when',
    stepUnlessHelp:
      'Left out while this holds, read as **Asked when**: `self.items.shield.count: { gte: 1 }` — not of one who already has a shield. Empty: never left out.',
    relationName: 'Name',
    relationMin: 'Number from',
    relationMax: 'to',
    relationValueHelp:
      'The bounds of the number a relation of this kind carries; empty both: none.',
  },
  calendar: {
    name: 'Name',
    nameHelp: "The calendar's name, shown where its dates are.\n• **The Royal Reckoning**",
    startYear: 'Year of day 1',
    startYearHelp: 'The year the first day of play falls in (default 1).\n• `1021`',
    startMonth: 'Day 1 is in',
    startHelp:
      "The month and day of the first day of play (default the first day of the first month). A trip that starts in a season starts on that season's first day.",
    firstMonth: 'the first month',
    startDay: 'on day',
    hoursPerDay: 'Hours in a day',
    hoursPerDayHelp: 'How long a day is (default 24).\n• `30` — a world with longer days',
    divisions: 'Divisions of the day',
    divisionsHelp:
      'The ways your world divides the day, as many as you want: meals, watches, bells, prayers… Each one has its parts, and lasts from one part to the next (the last one until the first, past midnight). Conditions and tables read what it is now as `time.<id>`, and the tags of the parts it is in as `time.tags`; the World panel waits until any part.\n• `meal` with **elevenses** from `11:00` — `time.meal: elevenses` holds from 11:00 to the next meal\n• `watch` split into parts of `4` hours (**Split into equal parts…**) — `time.watch: 2` from 04:00 to 08:00\n• a part with **Until** `07:00` — none of its division after 07:00 until the next part\n• **Tags** `dark` on the night — `time.tags: dark`',
    divisionIdHelp:
      'How conditions and tables read it: `time.<id>` (`time.meal: elevenses`). It can’t be a name the moment already has (`day`, `hour`, `season`, `tags`…).',
    divisionReserved: '“{id}” is already a name of the moment (time.{id}); choose another.',
    split: 'Split into equal parts…',
    splitTitle: 'Split the day into equal parts',
    splitMessage:
      'Parts of how many hours each, numbered from midnight? They replace the parts this division has; then rename or adjust them as you like.',
    splitHours: '{hours} h',
    splitHelp:
      'Writes the day as numbered parts of the same length from midnight, one row each, to see, rename or adjust: the shifts of a watch, bells, prayers at fixed hours. Parts named 1, 2, 3… are read as numbers.\n• `4` hours — **1** from `00:00`, **2** from `04:00` … **6** from `20:00`: `time.watch: 2` from 04:00 to 08:00\nFor stretches of your own (morning, the night, meals), write the rows instead, each from its hour.',
    everyNote:
      'Numbered parts every {hours} hours from midnight (written with every in the YAML), as the strip shows: read as numbers, like time.watch: 2.',
    writeRows: 'Write them as rows',
    partFrom: 'From',
    partFromHelp:
      'When it starts; it lasts until the next part starts, in the order of the day, whatever order they are written in.\n• `11:00`',
    partUntil: 'Until',
    partUntilHelp:
      'When it ends, if before the next part starts: until then, none of this division’s parts.\n• watches only at night: the last one **Until** `06:00`\nEmpty: until the next part.',
    partTags: 'Tags',
    partTagsHelp:
      'Words a system may read while it lasts (`time.tags`), each one a pill (Enter or a comma adds it); they mean only what your rules make of them.\n• `dark` — `when: { time.tags: dark }`\n• `meal, rest`',
    partLight: 'Light',
    partLightHelp:
      'How lit the world is while it lasts, from `0` (pitch dark) to `1` (full daylight): a map in play is drawn that much darker. Where several parts say it, the darkest counts.\n• `0.25` — a dark night\n• `0.7` — dusk\nEmpty: it says nothing of the light (daylight).',
    addDivision: 'Add a division',
    months: 'Months',
    monthsHelp:
      "The months of a year, in order, each with its days and its season (the season tables read while it lasts):\n• `seedtime` — **Seedtime**, 30 days, `spring`\nSeasons are any names: the usual four, or your world's (`wet`, `dry`).",
    itemName: 'Name',
    days: 'Days',
    season: 'Season',
    seasonHelp:
      'The season during this month: `spring`, `summer`, `autumn`, `winter`, or your own.',
    yearDays: 'A year of {days} days.',
    weekdays: 'Weekdays',
    weekdaysHelp:
      'The days of the week, in order; tables read `time.weekday: fairday`. Empty: no week.',
    moons: 'Moons',
    moonsHelp:
      'Moons and their phases (new, waxing, full, waning), read as `moons.<id>: full`.\n• `moon` — 28 days\n• `red` — 45 days, offset 20',
    cycle: 'Cycle (days)',
    cycleHelp: 'Days from one new moon to the next.',
    offset: 'Offset',
    offsetHelp: 'The day of its cycle on day 1 (default 0: new on day 1).',
    holidays: 'Holidays',
    holidaysHelp:
      'Fixed days of the year, read as `time.holidays: lantern-night` (a list, since several may fall on one day).',
    month: 'Month',
    day: 'Day',
  },
  land: {
    hexes: 'Hexes',
    squares: 'Squares',
    fromPalette: 'Add from the palette…',
    name: 'Name',
    nameHelp: "The model's name.\n• **The lie of the land**\n• **Northern wilds**",
    from: 'The cell it’s seen from counts',
    fromHelp:
      'In discovery, how many times the cell the party stands on counts among the neighbours of the cell being decided (empty: once, as any other). Generating land has no such cell.\n• `2` — the land you come from counts twice: a trip into the unknown follows its own land\n• `0` — only the other neighbours count',
    rows: 'Next to each terrain',
    rowsHelp:
      'For each terrain (rows), how likely a cell next to it is to be each terrain (columns): weights, not percentages; empty is 0. An empty cell adds up the rows of all its known neighbours.\n• **Forest** row: `forest 6`, `hills 2`, `plains 2` — forests tend to go on as forest\n• **Hills** row: `hills 4`, `mountains 2` — hills gather into ranges\nA terrain with no row adds nothing; a column with no row is never a neighbour that pulls.',
    fromTo: 'Next to ↓ / becomes →',
    start: 'Where nothing is known',
    startHelp:
      'The weights of a cell with no known neighbour the model has a row for: the first cell of a blank map, a cell in the middle of nowhere.\n• `plains 3`, `forest 2` — mostly open land',
    shares: 'Over many cells',
    sharesHelp:
      'How much of each terrain a large patch grown from nothing with these weights has: a check that the land feels right.',
    newTerrain: 'Terrain',
    addTerrain: 'Add a terrain',
    preview: 'A patch of this land',
    previewHelp:
      "Land grown from nothing with this model, from the middle outwards, in Map's terrain colours. **Hexes** and **Squares** show it on each grid, walls round floor on squares. **Another** draws another patch; Map's **Generate land** grows it from the land you painted instead.",
    again: 'Another',
  },
  weather: {
    name: 'Name',
    nameHelp: "The model's name.\n• **Mountain skies**",
    states: 'Kinds of weather',
    statesHelp:
      'Each kind of weather the model can give, by id (what tables read as `weather`), with its name for the journal and what it sets for the day:\n• `storm` — **Storm**, sets `stormy: true`\n• `snow` — sets `snowed-in: true`, which travel rules can make block a way of travelling',
    stateName: 'Name',
    set: 'Sets for the day',
    setHelp:
      'Values of the day this weather sets, one row each (value · what it is). They last the day when the rules declare them (Rules → Values of the day):\n• `climbModifier` · `-1`\n• `snowed-in` · `true`',
    setNothing: 'nothing',
    season: 'Season: {season}',
    start: 'Starts as',
    startHelp:
      "The weather on the first day of a trip in this season, and whenever yesterday's has no row.",
    startWeights: 'weights (in YAML)',
    fromTo: 'Yesterday ↓ / today →',
    matrixHelp:
      'For each kind of weather yesterday (rows), how likely each kind is today (columns): weights, not percentages; empty is 0.\n• **Rain** row: `rain 3`, `grey 2`, `storm 1` — rain sets in, sometimes turns to storm\nA row left empty starts over as the season starts.',
    shares: 'Over many days',
    sharesHelp:
      'How often each kind comes up in this season over a long run of days, from the weights above: a check that the season feels right.',
    flowerStart: 'Starts on',
    flowerStartHelp:
      'The weather the first day starts on: the cell with it nearest the middle. Empty: the middle cell.',
    flowerMiddle: 'the middle',
    edge: 'At the edge',
    edgeHelp:
      'When a day would leave the flower: **comes back on the far side** (along the same line), or **stays** where it is.',
    edgeWrap: 'comes back on the far side',
    edgeStay: 'stays',
    flowerHelp:
      "A hex flower: 19 cells (rows of 3, 4, 5, 4 and 3), each a kind of weather; the day's weather is the cell it's on. Each day 2d6 moves it to a neighbouring cell (the compass beside it says which way each roll goes), so tomorrow's weather is close to today's: it drifts instead of jumping.\n• the day is on **Rain** in the middle; 2d6 rolls 7, south-east: tomorrow is the cell below and to the right, say **Grey**\n• put harsh weather at the top and fair at the bottom: the middle rolls (6–7, the commonest) go south-east, so the weather tends to clear\n• more cells of a kind make it commoner: three **Clear** cells at the bottom, one **Storm** at the top\n**At the edge** says what happens when a roll would leave the flower.",
    flower: 'The flower',
    paint: 'Paint with',
    paintHelp:
      'Choose a kind of weather here, then click cells of the flower to give them it (Enter on a cell does it too). Each colour is one kind, as in this list.',
    moves: 'Where each 2d6 goes',
    movesHelp:
      'From the cell the day is on (the middle), the 2d6 totals that move it each way: 2–3 north-east, 4–5 east, 6–7 south-east… A pack may change them (`moves` in the YAML).',
    toFlower: 'Make it a hex flower',
    toFlowerConfirm: 'Replace this season’s weights with a hex flower?',
    toWeights: 'Use weights instead',
    toWeightsConfirm: 'Replace this season’s hex flower with weights?',
    newSeason: 'Season',
    addSeason: 'Add a season',
  },
  diceForm: {
    name: 'Name',
    nameHelp: 'What the die is called where it is shown (a roll waiting for you, the Oracle).',
    sides: 'Faces',
    sidesHelp:
      'How many faces it has, numbered from 1. Each counts its number unless a row below says otherwise.\n• `12` — a twelve-sided die\n• `6` — a six-sided die whose faces you change below',
    writtenHelp:
      "How a roll of its pack names it: `1d(dice.<id>)`; several, `3d(dice.<id>)`; two keeping the best, `2d(dice.<id>)kh1`; another pack's, `<pack>/dice.<id>`.",
    faces: 'Faces that differ',
    facesHelp:
      "Only the faces that aren't just their number: what each counts, its marks, what's drawn on it and its name.\n• **Counts** `0` — a face that adds nothing to the total\n• **Marks** `star` — read by tables as `dice.marks.star` (how many dice kept show it)\n• **Drawn** `★` — what the die shows instead of its number\n• **Name** — said where the face is picked (a roll at your own table) or read aloud",
    face: 'Face',
    value: 'Counts',
    valueHelp:
      'What the face adds to the total; empty, its number. Keeping the highest or lowest goes by it.',
    marks: 'Marks',
    marksHelp: 'Words a table reads as `dice.marks.<mark>`: how many of the dice kept show it.',
    show: 'Drawn',
    showHelp:
      'What is drawn on the face instead of its number: a short text or a symbol (8 characters at most).',
    faceName: 'Name',
    faceNameHelp:
      'The face said in words: where you pick it, having rolled at your own table, and for those who cannot see the die.',
    preview: 'Its faces',
    faceLabel: 'Face {n}: {shown}',
  },
  modes: {
    title: 'Roll modes',
    help: 'Each mode rolls the whole roll several times and keeps one, rolls a die more, or reads a percentile die either way round:\n• `advantage` — 2 rolls, keep the highest, cancels `disadvantage`\n• `careful` — 3 rolls, keep the middle one\n• `edge` — 1 extra die, keep the highest\n• `lucky` — either way, keep the lowest',
    name: 'Name',
    repeat: 'Rolls',
    repeatHelp:
      'How many times the whole roll is made, keeping one total.\n• `2` — roll twice\n• `3` — roll three times\nLeave it empty to use **Extra dice** or **Either way** instead.',
    extra: 'Extra dice',
    extraHelp:
      'How many more dice are rolled, keeping as many as the roll had.\n• `1` on `2d6`, keeping the highest — rolls `3d6` and adds the best two\n• `1` on `1d20`, keeping the lowest — rolls `2d20` and takes the lower\nLeave it empty to use **Rolls** or **Either way** instead: a mode has one of the three.',
    swap: 'Either way',
    swapHelp:
      'A percentile die (`d%`, `d66`) read either way round, its tens and units swapped when that gives the total kept.\n• on, keeping the lowest — a `73` can be read as `37`\n• on, keeping the highest — a `25` can be read as `52`\nA roll with no percentile die is rolled as it is.',
    keep: 'Keep',
    keepHelp:
      'Which total is kept: `highest`, `lowest` or `middle` (of an even count, the lower middle one). **Extra dice** and **Either way** keep the highest or the lowest.',
    cancels: 'Cancels',
    cancelsHelp:
      'Modes this one cancels out with: when both apply, neither does (a normal roll).\n• `disadvantage`',
    when: 'Every roll when',
    whenHelp:
      "Applies by itself to every roll (a table's, an oracle's, a check's, a generator's rolled field) when this holds. `roller` is whoever rolls: the roll's **Whose roll** if it says, else the character acting. A roll with nobody rolling (the Oracle by hand) never takes it.\n• `roller.values.exhaustion: { gte: 16 }` — anyone that worn out rolls with it\n• `roller.conditions: blinded` — whoever is blinded\nLeave it empty for a mode only tables offer or give by themselves.",
    unless: 'Unless',
    unlessHelp:
      'Not on a roll when this holds, even if **Every roll when** does. Alone, the mode applies to every roll of anyone but then.\n• `roller.conditions: rested`',
  },
  discover: {
    title: 'Discovering the map',
    help: 'What decides empty cells as the party travels (`discover`), on a map with **Discover the map as you travel** on.\n• A terrain by a land model: `terrain: { land: land.default }`\n• Or by a table: `terrain: { resolve: table.next-terrain }`\n• What a cell holds: `contents: { resolve: table.cell-contents }`',
    terrain: 'Terrain',
    terrainHelp:
      'What gives an empty cell its terrain: a land model, or a table whose entries `set: { terrain: hills }`.',
    contents: 'What a cell holds',
    contentsHelp:
      'Rolled the first time the party enters a discovered cell: its text becomes a point of interest.',
    reveal: 'What is decided on entering',
    revealHelp:
      'Whether entering a cell also decides its empty neighbours, what the party can see from it, or only the cell itself.',
    none: '(nothing)',
    models: 'Land models',
    neighbors: 'The cell and its neighbours',
    entered: 'Only the cell',
    pieces: 'Through exits, piece by piece',
    piece: 'Next piece',
    pieceHelp:
      'What names the next piece: a table or deck whose results `set: { piece: <id> }`. It sees `exit.kind`, `exit.tags`, `pieces.total` and `pieces.<id>`.',
    first: 'Starts with',
    firstHelp: 'The piece an empty map starts with, under the party.\n• `stair-foot`',
    tries: 'Tries',
    triesHelp: 'Rolls before giving up when what came up doesn\u2019t fit. Empty: 3.',
    otherwise: 'Otherwise',
    otherwiseHelp:
      'The piece laid when none fitted. A piece of one cell always fits.\n• `dead-end`',
    foresee: 'Foreseen',
    foreseeHelp:
      'The checks on entering a place that are rolled already when an effect lets the party see it ahead (`place.ahead`): the journal says what they came to, and it comes when the party enters. Their events, between commas.\n• `ENCOUNTER_CHECK_REQUIRED` — who waits there is known',
    keepOpen: 'Kept open',
    keepOpenHelp:
      'Whether the place may close by chance. Ticked, a piece that would leave no exit waiting anywhere on the map doesn\u2019t fit, and is drawn again (**Otherwise** is still laid when nothing did). With no condition it\u2019s always so; with one, while it holds.\n• ticked, no condition — the place never closes by itself\n• `pieces.total: { lt: 8 }` — open until 8 pieces are laid, then it may end',
  },
  /** A system's fights in turns (`encounter:`), on the Overview. */
  scenes: {
    title: 'Other kinds of scene',
    help: "Scenes the system plays as it plays its fights, besides them (`scenes:`): a chase, a contest, a scene challenge. Each goes by the same rules a fight has (who acts first, or no turns; the actions open in it; a foe's turn; when it ends by itself; the cards that are its tracks), and its stage is the fight's, named after it. It starts with an effect naming it (`encounter: chase`) and ends with `encounter: end` or its own rule.\nIts moments are its own, so what follows a fight never follows it:\n• `on: encounter.chase.end` — when the chase is over\n• `encounter.scene: chase` — read while it goes on (`fight` in a fight)",
    none: 'None: only its fights, if it has them.',
    add: '+ Kind of scene',
    summary: '{order} · {n} actions',
    name: 'Name',
    nameHelp:
      'What the stage, the journal and the trip call it (_A chase_, _A contest_). Translated as every text of the system.',
    idHelp:
      "What effects and conditions call it:\n• `encounter: chase` — an effect that starts it\n• `encounter.scene: chase` — a condition that holds while it goes on\n• `on: encounter.chase.end` — an action taken when it's over\nNot `fight`, `start`, `end`, `round`, `turn`, `first`, `next` or `scene`.",
    reserved: '“{id}” is taken: the fight is `encounter:`, and effects use start and end',
  },
  encounter: {
    title: 'Fights',
    help: "How the system's fights go (`encounter:`), turn by turn or in no turns at all: who acts first, what a member of the party may do on its turn, how long a round takes and when a fight ends by itself. Without it a fight is played as a whole, by the actions and tables that tell it. A fight starts with an effect `encounter: start` (an action, a check's result) or by hand with **Start a fight** on a trip (shown only when no action of the system starts one), and ends with `encounter: end`, with its rule (**Ends when**) or by hand.\n• `encounter: { order: { by: side }, actions: [actions.strike] }` — the party first, its members striking in turn",
    on: 'Its fights are played on a stage of their own',
    by: 'Who acts first',
    byHelp:
      "How the order is read when a fight begins:\n• **By side** — one side all, then the other; an effect of a moment `encounter.start` can say which (`encounter.first: foes`), from a table's result: an initiative roll\n• **Each one by what it rolls** — every one taking part rolls once, highest first (on a tie, the party's side first)\n• **No turns** — no rounds and no order: the player acts with any of the fight's actions open now, as whoever acts, as in a game where only the players roll and what the foes do comes from how their rolls come out (a miss)",
    bySide: 'By side',
    byParticipant: 'Each one by what it rolls',
    byNone: 'No turns',
    first: 'The side that goes first',
    firstHelp:
      'Which side acts first, unless an effect of `encounter.start` says otherwise (`encounter.first: foes`).\n• **The party** — the default\n• **The foes** — a system where the party is always taken by surprise',
    firstParty: 'The party',
    firstFoes: 'The foes',
    perSide: 'One for each side',
    eachRound: 'Again each round',
    eachRoundHelp:
      "The order is read again as each round begins, once that round's moment is done (`encounter.round`: what its actions did and asked), not only as the fight begins. For an order that changes: what each one chose for the round, a stance or a speed, or a new roll each round.\n• a value each one sets on `encounter.round` (`'{{acting.values.stance}}'`) — whoever chose the boldest goes first\n• `'{{1d6 + acting.values.agility}}'` — rolled anew each round",
    valueHelp:
      "What each one taking part rolls for its place in the order, once when the fight begins (or each round, with **Again each round**), highest first. `acting` is the one rolling. One for everyone, or one for the party's side and another for the foes'.\n• `'{{acting.values.agility + 1d6}}'` — its agility and a die\n• `'{{1d10}}'` — a die alone\n• party `'{{acting.values.speed}}'`, foes `'{{1d6}}'` — the party's by a value, the foes' by chance",
    value: 'What each one rolls',
    partyRolls: "What the party's side rolls",
    foesRolls: "What the foes' side rolls",
    foes: "A foe's turn",
    foesHelp:
      "What a foe does on its turn: a table (or anything the Oracle rolls) rolled for it, acting as it (`acting.values.harm`), for the foes whose template says nothing (a template's **On its turn**, in the Bestiary, comes first). A result aims at someone with `set: { target: … }`, and its effects name them as `characters[target]`. Empty: a foe's turn is only its moment (`encounter.turn`), for the system's actions.\n• `table.foe-turn`\n• `set: { target: party.members.random }` — in an entry: one of the party, rolled\n• `set: { target: party.members.all }` — each of them, the entry played for each with its own dice\n• `characters[target].values.health: '-{{acting.values.harm}}'` — its effect",
    aim: 'A foe aims at',
    aimHelp:
      "Whom a foe's turn aims at, chosen as its turn begins, before anything of it is rolled: what it rolls, and every table that leads on from it, reads that one as `encounter.target`, so a defence or an armour can be read before the dice (an entry's own `set: { target: … }` aims after the roll instead). Empty: nobody is chosen beforehand.\n• `party.members.random` — one of the party, rolled\n• `party.members.lowest.values.health` — the most hurt of them\n• `party.fighters.spread` — one each: the first foe the first of the party, the next the next (its allies after its members), those left over at the members\n• `party.fighters.random` — one of the party or its allies, rolled\n• `characters[encounter.target].values.dodge` — in its tables, the dodge of the one it aims at\n• `'characters[encounter.target].values.health': -2` — an effect on that one",
    allies: "An ally's turn",
    alliesHelp:
      "What one of the party's allies does on its turn (a template with `side: party`: a hound, a summoned creature): a table rolled for it, acting as it, for the allies whose template says nothing (a template's **On its turn** comes first). Its turns play by themselves, as a foe's do. Empty: an ally's turn is only its moment.\n• `table.ally-turn`\n• `'characters[encounter.target].values.health': -2` — in it, a blow on the foe it aims at",
    aimWhere: 'Anyone goes for',
    aimWhereHelp:
      "Whom a turn may go for (a foe's or an ally's), read for each one as `candidate`: one it doesn't hold for is passed over, and with nobody left the turn goes for no one. Empty: anyone.\n• `not: { characters[candidate].conditions: hidden }` — never one who's hidden",
    alliesAim: 'An ally aims at',
    alliesAimHelp:
      "Whom an ally's turn aims at, chosen as its turn begins, read as `encounter.target` by what it rolls. Empty: nobody is chosen beforehand.\n• `present.fighters.spread` — the foe in its own place among them (the first of the party's side the first foe, and so on)\n• `present.fighters.random` — one of the foes, rolled\n• `present.fighters.lowest.values.health` — the most hurt foe",
    minutes: 'Minutes a round takes',
    minutesHelp:
      'The time a round takes, so lights burn down and clocks move during a fight. Empty: no time passes.\n• `1` — a minute a round\n• `0.1` — six seconds',
    actions: 'What a member does on its turn',
    actionsHelp:
      "The system's actions a member of the party may take on its turn: the only ones open during a fight (travelling and the rest wait until it ends). Taking one ends the turn. Each keeps its own `when`, costs and parameters: a target is a parameter whose choices are those present (`from: present.ids`).\n• `actions.strike` — a blow at one foe chosen\n• `actions.flee` — whose effect is `encounter: end`",
    free: 'Free action',
    freeHelp:
      '**Free action**, ticked beside one, keeps the turn: it is taken and the same member goes on (`free: { actions: [actions.shout] }`).',
    freeMost: 'Free actions a round, at most',
    freeMostHelp:
      'How many free actions each member may take in a round, all of them together, read acting as the one whose turn it is. Empty: any number.\n• `1` — one a round\n• `{{1 + max(acting.values.quickness, 0)}}` — one, and more for who is quick',
    noActions: 'The system has no actions a player takes: add them in **Rules**.',
    ends: 'Ends when',
    endsHelp:
      'When a fight ends by itself: read when it begins and after every turn. Empty: only an effect or the player end it.\n• `present.fighters.count: 0` — no foe is left (things that do not fight, a chest, are not counted)\n• `party.conditions: fled` — the party has run',
    skip: 'A turn is lost when',
    skipHelp:
      "When one taking part loses their turn: read as each turn begins, acting as whoever's turn it is, before what was given until their turn counts down. The turn passes by itself (the journal says so); its moment (`encounter.turn`) still comes, so what happens on every turn still happens. Empty: no turn is lost.\n• `acting.conditions: stunned` — while stunned\n• `acting.conditions: surprised` — with `lasts: turns` on the sheet and given `1`: the first turn lost, then gone",
    standoff: 'With foes here and no fight',
    standoffHelp:
      'What can’t be done while foes are here and no fight goes on (the party hasn’t started one, or put it aside): its button says they come first. Choose whether to list what’s closed or the only things left open; walking away is never closed by it.\n• **Closes**: `actions.camp` — nobody sleeps with foes in sight\n• **Leaves open only**: `actions.fight`, `actions.march` — fight, or walk on; nothing else',
    standoffNone: 'Anything may be done',
    standoffCloses: 'Closes these actions',
    standoffAllows: 'Leaves only these actions open',
    standoffWhen: 'When there are foes to mind',
    standoffWhenHelp:
      'When it counts. Empty: while anyone who fights is here (`present.fighters`).\n• `present.conditions: hostile` — only with someone hostile',
    position: 'Where each one stands',
    positionHelp:
      "Conditions of the characters' sheet that say where each one stands in a fight: the first of them a character has is shown on the stage as its position (at the top for whoever acts, and on each card), in its tone. A condition that holds by itself (`when`) can be the position of those without another. Empty: none shown.\n• `in-control` (good), `bad-spot` (danger) — where `bad-spot` holds by itself when `in-control` doesn't\n• `initiative` (good) — only who has it is marked",
    positionCondition: 'Condition',
    positionTone: 'Tone',
    toneNone: 'No tone',
    tones: { good: 'Good', warning: 'Warning', danger: 'Danger', accent: 'Accent' },
    positionAdd: '+ Position',
    positionRemove: 'Remove',
    positionNoSheet: 'The system has no characters’ sheet: its conditions are the positions.',
    tracks: 'Cards that are the fight’s tracks',
    tracksHelp:
      "Cards of the party (items of its sheet) that are what a fight is fought for, each with a track: on the stage, one about someone here (`item.about`, set by an effect such as `acting.items.goal.newest.about: '{{params.foe}}'`) is drawn on that one's card, with the actions that ask for one of those cards; one about nobody here is a card of its own, dashed. Unticked: none shown.\n• **Which cards**: `item.tags: goal` — the cards tagged so\n• **Its track**: the field drawn as its track (`progress`, counted in boxes)\n• **Said beside it**: fields said by name under it (a rank)",
    tracksNoFields: 'The characters’ sheet has no fields for its items: a track is one of them.',
    tracksWhere: 'Which cards',
    tracksMain: 'Its track',
    tracksGlance: 'Said beside it',
    whole: 'A party without characters fights as a whole',
    wholeHelp:
      'Whether a trip with no characters fights at all: ticked, the party fights as a whole, by its own sheet, so what the foes’ tables take (a blow’s `health`) must be on that sheet; unticked, a fight asked for waits until the trip has characters to fight it, or the player puts it aside.\n• **Ticked**: a system played without characters, its party sheet with what foes hit\n• **Unticked**: fights are the characters’ own (a trip needs some to fight)',
  },
  overview: {
    sheet: 'Characters’ sheet',
    sheetHelp:
      'The sheet its characters are made with (`sheet:`). Edited in **Sheet**.\n• `sheet.default`\n• `core/sheet.default`, another pack’s',
    partySheet: 'The party’s sheet',
    partySheetHelp:
      'A sheet of the party itself, beside its characters’ (`partySheet:`).\n• `sheet.party`',
    mapSheet: 'Each map’s sheet',
    mapSheetHelp:
      'A sheet each map has of its own (`mapSheet:`): what a map keeps, read and changed on a trip as `map.values.<id>`, kept for each map and remembered when the party comes back. A new map starts with its defaults, rolled ones rolled for that map.\n• `sheet.dungeon`\n• `map.values.alarm: 1` — an effect on the map the party is on',
    placeSheet: 'Each place’s sheet',
    placeSheetHelp:
      'A sheet each place has of its own (`placeSheet:`): what a place remembers (a cell, a room), read and changed on a trip as `place.values.<id>` and `place.conditions` of the place the party is on, kept for each place of each map and remembered when the party comes back. A place starts with its defaults, rolled ones rolled for that place.\n• `sheet.place`\n• `place.values.searched: 1` — an effect on the place the party is on\n• `unless: { place.values.searched: { gte: 1 } }` — an action once per place',
    factions: 'Factions',
    factionsHelp:
      'The powers of its world (`factions:`). Edited in **Factions**.\n• `factions.default`',
    clocks: 'Clocks',
    clocksHelp: 'Its progress clocks (`clocks:`). Edited in **Clocks**.\n• `clocks.default`',
    world: 'World rules',
    worldHelp: 'What its world does by itself (`world:`). Edited in **World**.\n• `world.default`',
    items: 'Item catalogues',
    itemsHelp:
      'What its characters may carry (`items:`), as many as it wants, from this pack or those it depends on.',
    bestiary: 'Bestiaries',
    bestiaryHelp: 'Creatures and people it can make (`bestiary:`), as many as it wants.',
    places: 'Catalogues of places',
    placesHelp: 'Places its results can make (`places:`), as many as it wants.',
    noItems: 'No item catalogues in this pack or its dependencies.',
    noBestiary: 'No bestiaries in this pack or its dependencies.',
    noPlaces: 'No catalogues of places in this pack or its dependencies.',
    pieces: 'Catalogues of pieces',
    piecesHelp: 'Pieces its maps may grow with (`pieces:`), as many as it wants.',
    noPieces: 'No catalogues of pieces in this pack or its dependencies.',
    style: "Its maps' style",
    styleHelp:
      'The map style a new blank map of this system starts in (`style:`), and a blank sub-map under one of its maps. It changes nothing on maps already made.\n• `core/parchment`',
    noStyle: "Map's default",
    implicit:
      'This system comes from an older pack: its travel rules make a system named after the pack, with its bindings and calendar. Declaring it writes a system.yaml naming what it uses, so you can choose its parts and the packs it brings here; it plays the same.',
    declare: 'Declare it',
    name: 'Name',
    nameHelp:
      "The system's name, as every app lists it (empty: the pack's name).\n• **Desert Roads**\nWritten in the current language: the pack's own, or its translation file.",
    description: 'Description',
    descriptionHelp:
      'What the system is for, in a few lines, shown where it is chosen. Basic Markdown: `**bold**`, `_italics_`, `` `code` ``, lists with `- `.\n• _A desert crossed by caravan, with water running short and sandstorms._',
    parts: 'Its parts',
    partsHelp:
      "The definitions the system plays with, each by its kind and id: this pack's (`travel-rules.default`) or a dependency's (`core/travel-rules.default`).\n• **Travel rules** — how a trip goes (`kind: travel-rules`); none: the Generic rules\n• **Bindings** — which table answers each check, and the party's stats (`kind: bindings`)\n• **Calendar** — how days are named, by trips and the world clock (`kind: calendar`); none: the default one",
    travel: 'Travel rules',
    travelHelp:
      'How a trip goes: the day, speeds, actions, checks (`travel: default`). **Open** edits them in the Rules tab; **Create** starts new ones from the Generic rules.\n• none — the Generic rules',
    bindings: 'Bindings',
    bindingsHelp:
      "Which table answers each check, and the party's stats (`bindings: default`). **Open** edits them in the Checks tab; **Create** adds empty ones.\n• none — every check waits for the player",
    calendar: 'Calendar',
    calendarHelp:
      'How its trips and the world clock name days: months, weekdays, seasons, moons, holidays (`calendar: royal-reckoning`, a `kind: calendar`).\n• none — the default calendar: days and four seasons',
    no: {
      sheet: '(none)',
      partySheet: '(none)',
      mapSheet: '(none)',
      placeSheet: '(none)',
      factions: '(none)',
      clocks: '(none)',
      world: '(none)',
      travel: '(none: the Generic rules)',
      bindings: '(none)',
      calendar: '(none: the default calendar)',
    },
    open: 'Open',
    create: 'Create',
    weather: 'Weather models',
    weatherHelp:
      "The weather models (`kind: weather`) its bindings can name in a check (`weather: weather.highland-skies`), so the day's weather has inertia: this pack's and its dependencies'.\n• `weather: [weather.highland-skies]`\n• `weather: [weather.coast, core/weather.plains]`",
    noWeather: 'No weather models in this pack or its dependencies.',
    land: 'Land models',
    landHelp:
      "The land models (`kind: land`) Map's **Generate land** fills empty cells with, and discovery may use: this pack's and its dependencies'.\n• `land: [land.default]`\n• `land: [land.hills, core/land.default]`",
    noLand: 'No land models in this pack or its dependencies.',
    packs: 'Packs it brings',
    packsHelp:
      "The packs whose tables, oracles, generators and decks come with the system: its own always, and the dependencies you tick (`packs: [core]`). A map playing the system shows them in its Oracle panel. To bring another pack, add it to the pack's dependencies (`pack.yaml`).",
    ownPack: 'its own · {count} to roll',
    rollables: '{count} to roll',
    noDependencies:
      "This pack has no dependencies: add one to its pack.yaml to bring another pack's tables.",
    startMaps: 'Maps to play on',
    startMapsHelp:
      'Maps prepared to play the system on, kept in its pack as map files (`.otd.json`, written by Map’s **Save**): their cells, scale and terrains, what’s drawn on them, and whether they’re discovered as you travel. Each new map is a copy of one, with no trip begun. The first is the one offered:\n• in Map, choosing this system on an empty map, and in **New map → Start from**\n• in Travel, **Play on a map**\n• in Campaign, **New map in this campaign**\n• `startMaps: [maps/level.otd.json]`',
    noStartMaps: 'None: its new maps start blank.',
    maps: 'Example maps',
    mapsHelp:
      "Maps to play the system on, kept in its pack as map files (`.otd.json`, written by Map's **Save**) and listed in `maps:`. Map offers them under **Maps → Example maps**, ready with this system chosen.\n• `maps: [maps/frontier.otd.json]`\n**Add a map file…** copies a saved map into the pack's `maps/` folder; **Remove** takes it out of the pack.",
    noMaps: 'No example maps.',
    addMap: 'Add a map file…',
    export: 'Take it elsewhere',
    exportHelp:
      'Saves the system as one .zip with every pack it needs: its own, the ones it brings, those its parts are written in, and their dependencies. Another browser (or another person) gets it whole by importing that file.\n• **Import a system (.zip)…**, under the systems list, reads it back\n• the Oracle’s **Import .zip** reads it too\nPacks already there and unchanged are left alone; a different version of one is replaced only if you say so (↶ undoes it).',
    exportIncludes: 'The file holds: {packs}',
    exportButton: 'Export as .zip',
    exportPersonal: 'It includes personal-use packs: keep the file for yourself, don’t share it.',
    openInMap: 'Open in Map →',
    confirmRemoveMap: 'Remove the map “{name}” from the pack? Its file goes too.',
    mapError: {
      missing: 'No such file in the pack',
      notJson: 'That file isn’t a saved map (it isn’t JSON).',
      notBundle: 'That file isn’t a saved map of OpenTabletop.',
      noMap: 'That file has no map in it.',
    },
  },
  forms: {
    partDescriptionHelp:
      'The definition’s description, in basic Markdown: what it’s for, shown in its lists and read by whoever opens the pack.',
    yes: 'yes',
    no: 'no',
    search: 'Search…',
    /** Beside a button with help: its explanation, without pressing it. */
    whatItDoes: 'What it does',
    description: 'Description (its help)',
    descriptionHelp:
      "What it is and what it's for, in a sentence or two: players read it as its help where they meet it (the trip panel, a character's or a faction's card, the World panel), before what the apps add (how tables read it, its bounds…). Basic Markdown. Written in the current language: the pack's own, or its translation file.\n• _Lost to fords, ambushes and the cold; a fed night in camp gives one back._",
    confirmRemove: 'Remove “{name}”? The forms can’t undo it (edit the YAML to bring it back).',
    id: 'Id',
    add: 'Add',
    remove: 'Remove',
    removeItem: 'Remove {name}',
    moveUp: 'Move up',
    moveDown: 'Move down',
    idExists: 'There is already one called "{id}".',
    badFlow: 'Write it as key: value pairs, e.g. tags: landmark or terrain: [forest, hills].',
    problems: 'This file has {count} problems: open the YAML to see them.',
  },
  rules: {
    water: 'Water cells',
    waterHelp:
      'Cells whose terrain the map marks as **water** (Map: Edit palette → Water) and that have no rule of their own in Terrains.\nOften **not passable**; a way of travelling whose **Only through** holds on water can still sail them:\n• a boat: `place.water: true`\n• a boat that also hugs the shore: `any: [{ place.water: true }, { place.terrain: coast }]`\nA terrain listed in Terrains (a frozen `lake` with **Open when** `time.season: winter`) uses its own rule instead.',
    day: 'The day',
    dayHelp:
      "When trips start, the scale of their speeds and what the party does when it can't march. When and how far the party marches is its actions' (Actions below: an action with a `travel.move` step, like **March**), and how the trip goes on by itself is one of them (**Goes on by itself with**).\n• **Trips start** `06:00` or `time.part.morning` — a new trip's first moment\n• **Halt** `time.part.night` → `camp` — from then on, a party that can't march camps by itself",
    tripStart: 'Trips start',
    tripStartHelp:
      "When a new trip starts on its first day: a clock or a part of the calendar's day (when it starts). Empty: at midnight.\n• `06:00`\n• `time.part.morning` — if the calendar divides its day into `part`s with a `morning`",
    halt: 'Halt',
    haltAt: 'Halt from',
    haltDo: 'Halt action',
    haltHelp:
      "What the party does when **it can't march and the time moves on by itself**: the world clock moving with a trip on, a travel order with nothing left to march, **Wait to go on**. From this moment (a clock or a part of the day) until the day ends, a party that isn't marching takes the action, once a day.\n• **from** `20:00`, **action** `camp`\n• **from** `time.part.night`, **action** `watch`\nWhen the action **can't be taken** (its **Only when** / **Not when**, or a value that blocks it), the journal says why and the time passes without it until the party can march.\n• camp with **Only when** `party.values.food: { gte: 1 }` — a hungry party sleeps in the open\nNo action: the party just waits.",
    haltNone: 'nothing: the party waits',
    onwardDo: 'Goes on by itself with',
    onwardHelp:
      "The action the trip takes **when it goes on by itself**: the world clock moving with a trip on, or a travel order. It takes it whenever it can (its **Only when** / **Not when**) and waits otherwise (with the **Halt**). It's usually the action that moves the party, with how far:\n• **action** `march`, **with** `until: destination` — marches on to the destination, day after day\n• **action** `sail`, **with** `until: place` — one cell at a time\nNothing: the trip only waits; the player moves it with the action buttons.",
    onwardNone: 'nothing: the trip only waits',
    onwardWith: 'With',
    onwardWithHelp:
      "The values of that action's **Parameters**, as `parameter: choice` pairs; the ones left out take their default.\n• `until: destination`\n• `until: 3` — three cells\nEmpty: every parameter at its default.",
    hoursPerDay: 'Marching hours a day',
    hoursPerDayHelp:
      "The hours a way of travelling's **km a day** are marched in: the scale of its speed (km an hour). How long the party may march each day is the **March** action's (`trip.marched: { lt: '{{system.hoursPerDay}}' }` reads this number).\n• `8` — 24 km a day is 3 km an hour\n• `10` — the same 24 km at 2.4 km an hour",
    cellKm: 'km per cell',
    cellKmHelp:
      "The scale the system is played at: how many km a cell (a hex, a square) measures. With the speeds of its ways of travelling, it says how long a cell takes.\n• `30` — large cells: about one a day for a way of travelling that makes 30 km\n• `10` — small cells: several a day\nTrips without a map (Travel, **Try it**) are played at it; a map with this system takes it, unless the map sets its own scale (Map: Map settings → Map). Empty: the map's or the way's, 10 by default.",
    diagonals: 'Diagonal step',
    noDiagonals: 'none',
    diagonalsHelp:
      "On maps of squares, whether a trip may step to a square touching only at a corner, and what that step costs as a number of steps along a side. **Empty: no diagonal steps** (four neighbours).\n• `1` — a diagonal costs as much as any step: eight neighbours, all alike\n• `1.5` — the count of 1, 2, 1, 2… squares on average\n• `1.41` — the true distance\nIt multiplies the step's time and its km. Hexes have no diagonals.",
    cutCorners: 'Cut corners',
    cutCornersHelp:
      "Whether a diagonal step may pass a corner where one of the two squares beside it can't be entered (a wall, deep water, a terrain the way of travelling can't cross). **Unticked**: it can't, so nobody slips between two pillars or round a wall's corner.",
    insideStep: 'Minutes a step inside a room',
    insideStepHelp:
      "How long a step takes inside a room (a region played as one place, on a map), cell to cell, entering nothing: only crossing its edge is entering a place. **Empty**: as any step, the cell's km at the way of travelling's speed. Examples:\n• empty — a hall of squares crossed in a step's time each, as anywhere\n• `0` — a system that counts time and light by room: walking across one takes none\n• `1` — a minute a step, whatever the scale",
    insideStepNone: 'As any step',
    modes: 'Ways of travelling',
    modesHelp:
      'Ways of travelling: on foot, on horseback, by boat… Each has a speed in **km per marching day** on easy ground (terrains and roads change it), and can be limited to some places and moments.\n• `foot` — 24 km a day\n• `horse` — 40 km a day, **Not when** `trip.weather: snow`\n• `boat` — 50 km a day, **Only through** `place.water: true`\nThe trip panel lets the player switch between them.\nTheir order counts: the first is a new trip’s way. Drag a card by its handle (⠿) onto another, or ↑ ↓, to change it.',
    kmPerDay: 'km per day',
    stepMinutes: 'Minutes a step',
    stepMinutesHelp:
      "Instead of **km per day**, how long each step takes on easy ground, whatever its distance (one or the other, not both): for maps of rooms or points where distance doesn't matter.\n• `10` — ten minutes a room\n• `60` — an hour from one point to the next\nTerrains slow it as they would a distance (`0.5`: twice as long); a connection's **Extra minutes** add to it.",
    name: 'Name',
    nameHelp:
      "What players read in the trip panel and the journal instead of the id:\n• `horse` → _On horseback_\n• `food` → _Rations_\nWritten in the current language: the pack's own, or its translation file (`locales/<language>/`) when the interface is in another one. Empty: the id (or the app's name for the usual ones: foot, horse, food…).",
    allowedTerrains: 'Only through',
    allowedTerrainsHelp:
      "Where this way of travelling can go: a condition on **each cell it enters** (its terrain, water, tags, region, fields, the roads or rivers of the step).\n• a boat: `place.water: true`\n• a boat that also follows the coast: `any: [{ place.water: true }, { place.terrain: coast }]`\n• a cart only by road: `trip.connections: road`\n• a mount that avoids forests: `not: { place.terrain: [forest, dense-forest] }`\nWhere it holds, even closed terrains are open to it; where it doesn't, it can't go, whatever the terrain says (see **Passable** in Terrains). Empty: wherever terrains allow.",
    anyTerrain: 'wherever terrains allow',
    terrains: vocabulary.en.terms.terrains,
    terrainsHelp:
      'How each terrain changes the speed, and whether it can be entered. Terrain ids are the ones the map uses:\n• `forest` × `0.5` — half as fast\n• `plains` × `1` — normal speed\n• `peaks` × `0.25`, **Open when** `time.season: summer`\nTerrains not listed use **Speed × for terrains not listed**.',
    terrain: vocabulary.en.terms.terrain,
    terrainNameHelp:
      "What players read for this terrain in Map's palette, the cell's panel and the journal, for a terrain of the system's own:\n• `mine-gallery` → _Mine gallery_\n• `black-water` → _Black water_\nWritten in the current language: the pack's own, or its translation file (`locales/<language>/`) when the interface is in another one. A map's palette may still name it its own way (**Edit palette**). Empty: the app's name for the usual ones (forest, hills…), or the id.",
    multiplier: 'Speed ×',
    multiplierHelp:
      'How fast this terrain is crossed, compared with easy ground:\n• `1` — normal speed\n• `0.5` — half as fast\n• `0.25` — a quarter\n• `2` — twice as fast\nFor example, with a way of travelling of 24 km a day and 12 km cells, a cell at `0.5` takes a whole marching day.',
    passable: 'Passable',
    passableHelp:
      "Whether a cell of this terrain can be entered. How it meets the rest:\n• A way of travelling with **Only through** (Ways of travelling) goes by that alone: where its condition holds it enters, open or closed (a boat on a lake); where it doesn't, it can't\n• Any other way: **Unticked**, nobody enters (routes go around); **Ticked**, it enters while **Open when** holds (empty: always) and **Closed when** doesn't (empty: never)\nFor example:\n• **Open when** `time.season: winter` — a lake crossed on the ice\n• **Closed when** `trip.weather: [snow, storm]` — a pass shut by the weather",
    openWhen: 'Open when',
    closedWhen: 'Closed when',
    passableWhenHelp:
      "When the terrain can be entered, as a condition on **the cell entered and the moment**: its terrain, tags, region, fields, the roads or rivers of the step, the way of travelling, the weather, the season and calendar, today's values.\n• **Open when** `time.season: winter` — only while it holds: a lake crossed on the ice\n• **Open when** `time.month: [1, 12]` — the two coldest months of the calendar\n• **Closed when** `any: [{ time.season: winter }, { trip.weather: snow }]` — a mountain pass\n• **Closed when** `trip.mode: horse` — not for riders\nEmpty: always open / never closed.",
    defaultTerrain: 'Speed × for terrains not listed',
    defaultTerrainHelp:
      "The speed for any terrain missing above:\n• `1` — normal (the default when empty)\n• `0.75` — unknown ground is a bit slower\nA map with a terrain the system doesn't know (`badlands`) uses this.",
    connections: 'Connections',
    connectionsHelp:
      "Following a road, trail or river, or crossing any other connection a map draws, **from one place to the next**: its speed replaces the terrain's.\n• `road` × `1.5` — half again as fast as open ground\n• `trail` × `1` — as open ground, even through a forest\n• `river` × `2` — downstream by boat\nKinds not listed do nothing. Checks can tell them apart too: `trip.connections: road` in a condition.",
    connection: 'Kind',
    connectionExtra: 'Extra minutes',
    connectionExtraHelp:
      "Minutes a step through this kind of connection takes on top of its usual time (its distance at the way of travelling's speed); the most, if a step has several:\n• `10` — ten minutes more to open a door and go through\n• `60` — an hour more to ford a river\nEmpty or `0`: the step takes its usual time.",
    connectionWhenHelp:
      "When this kind of connection can be crossed, as a condition on **the step**: the connection itself (`connection.state`, `connection.tags`, its values), the place entered, the way of travelling, the weather, the calendar, today's values.\n• **Closed when** `connection.state: locked` — a door, until something opens it\n• **Open when** `time.season: [summer, autumn]` — a ford\n• **Closed when** `trip.weather: storm` — a rope bridge\nWhile it can't be crossed, routes go round it; with no other way, they lead up to it and stop there.",
    connectionPassableHelp:
      "Whether this kind of connection can be crossed at all. **Unticked**: never (routes go round, or stop before it); **Ticked**: while **Open when** holds (empty: always) and **Closed when** doesn't (empty: never).",
    crossingName: 'Crossing it',
    crossingExtra: 'Crossing: extra minutes',
    crossingClosedWhen: 'Crossing closed when',
    crossingHelp:
      "What a step does that **crosses** this kind without following it: on a map, one that enters a river's cell from off it where no road, trail or connection takes it over. Conditions read it as `trip.crossing`. Empty: crossing it is a step like any other.\n• **Crossing it** `Wading the river` — its name for players\n• `60` — if wading takes an hour more than the step\n• `trip.crossing: river` in a check's **Only if** — a roll each time it's waded\nRoutes go by a bridge, a ford or a road when that's quicker.",
    crossingWhenHelp:
      "When this kind **can't be crossed** where nothing takes the party over it, as a condition on the step, like **Closed when** above:\n• `today.flood: true` — if a value of the day says the river is in flood\n• `time.season: winter` — if it can't be waded in winter\nWhile it holds, routes go round by a bridge, ford or road; with none, they lead up to it and stop.",

    connectionMultiplierHelp:
      "Speed along this kind of connection, replacing the terrain's:\n• `1.5` — half again as fast as open ground\n• `1` — open-ground speed, whatever the terrain\nA road at `1.5` through a terrain at `0.5` is three times as fast as that terrain. A connection drawn between far places (a tunnel) crosses none of the land between: it goes at this speed, `1` if empty.",
    weather: vocabulary.en.terms.weather,
    weatherHelp:
      "How each weather slows the party. Tables set it with `set: { weather: … }` (usually rolled at dawn), or a weather model with inertia.\n• `storm` × `0` — no travel that day\n• `heavy-rain` × `0.5` — half speed\n• `fog` × `0.75`\nWeather not listed doesn't change the speed; conditions can still read it (`trip.weather: storm`).",
    weatherState: vocabulary.en.terms.weather,
    weatherWhenHelp:
      "Where this weather slows the party (**Only when**) or doesn't (**Not when**), as a condition on the place the party is in. Elsewhere the party marches as usual; conditions still read the weather (`trip.weather`).\n• a storm that doesn't reach underground: **Not when** `place.tags: [vault, cellar]`\n• snow that only slows on the heights: **Only when** `place.terrain: [hills, mountains]`\nEmpty: everywhere.",
    speed: 'Speed ×',
    speedHelp:
      'How fast the party marches in this weather:\n• `0` — no travel that day (the day is lost)\n• `0.5` — half speed\n• `1` — as usual',
    actions: 'Actions',
    actionsHelp:
      "What the party can do: **march**, **camp**, **rest** and the system's own (forage, pray, talk to the porters…), each a button in the trip panel, or taken by the system itself (**By itself at**). Nothing is built in: marching is an action like the rest.\nEach one says when it can be taken (**Only when** / **Not when**, **Once a day**) and what it does, **step by step**:\n• march: `travel.move: '{{params.until}}'`, with a parameter `until` (to the destination or one cell)\n• rest: `time: 120`, then `effects: { party.stats.fatigue: -1 }`\n• forage: `time: 180`, `travel.speed: 0.5`, its check at `forage`\n• eat, by itself at `time.day-end`: `effects: { party.values.food: -1 }`\nTheir order counts: it's the order of the trip panel's buttons, and the order the system takes those of one moment by itself. Drag a card by its handle (⠿) onto another, or ↑ ↓, to change it.",
    oncePerDay: 'Once a day',
    modeWhenHelp:
      "When it can be chosen (**Only when**) or not (**Not when**), as a condition on where the party is and the moment.\n• a boat only at the water's edge: `any: [{ place.water: true }, { place.tags: ferry }]`\n• no horses in the snow: **Not when** `trip.weather: snow`\n• a cart only in summer: **Only when** `time.season: summer`\nEmpty: always. A value of the day can block it too (**Blocks** `modes.<id>`).",
    values: 'Values of the day',
    valuesHelp:
      "Values this system's tables and actions can set **for the rest of the day**, with what they block while they hold. Tables read them the next day as `yesterday.<id>`.\n• `lost` — set by `set: { lost: true }`, blocks `travel.move`\n• `snowed-in` — blocks `modes.horse`\n• `mutinous` — blocks `travel.move` until an action clears it (`set: { mutinous: false }`)\nWithout any, nothing blocks travel.",
    blocks: 'Blocks',
    blocksHelp:
      "What can't be done while the value holds:\n• `travel.move` — no more moving on today\n• an action, e.g. `actions.camp` or `actions.forage` — its button turns off\n• a way of travelling, e.g. `modes.horse` — that way of travelling: it can't be chosen, and a party already travelling so stops until it changes\nThe box suggests what this system declares. Blocked buttons stay visible, disabled, saying why (unless the action is **Hidden when it can't be taken**).",
    blocksNothing: 'nothing',
    groups: 'Groups of buttons',
    groupsHelp:
      "Groups the party's buttons are shown in during a trip, each under its name, in this order; an action joins one with its **Group**.\n• `road` — **On the road**: the marches\n• `camp` — **Rest and camp**: what passes the time\n• `here` — **Here**: what's done where the party stands\nActions in no group stay as they are: those that move first, the rest last. With no groups, the buttons are one list, those that move first.",
  },
  actions: {
    search: 'Search the actions (name, id, moment, step…)',
    stepCount: 'Steps: {count}',
    when: 'Only when',
    unless: 'Not when',
    needs: 'Needs',
    needsHelp:
      "What the action needs before it's taken. Without it the button stays in sight, disabled, saying why, even if it hides when it can't be taken: use it for what the player can put right.\n• `acting: { exists: true }` — someone chosen to act\n• `place.terrain: [forest, plains]` — only where this can work",
    whenHelp:
      "When the action can be taken (**Only when**) or not (**Not when**), with conditions like the tables':\n• `trip.weather: storm` — today's weather\n• `place.terrain: [forest, hills]` — the cell the party is in\n• `place.tags: shrine` — a tag of that cell\n• `party.stats.fatigue: { lt: 2 }` — the party\n• `party.values.food: { gte: 1 }` — food left\n• `mutinous: true` — a value of the day\n• `time.moons.silver: full` — the calendar\n• `time.hour: { gte: 6, lt: 20 }` — only by day, from 06:00 to 20:00; `time.part: night`, `time.tags: dark` — a part of the calendar's day, or its tags\n• `trip.visits: 1` — the first time here; `around.terrain: lake` — next to a lake\n• `trip.doneToday: forage` — after foraging today; `trip.marched: { gte: 6 }` — after 6 hours of marching\n• `trip.km: { gte: 100 }`, `trip.taken.camp: { gte: 7 }`, `trip.spent.party.values.food: { gte: 10 }` — what the trip has done so far\n• `party.stats.fatigue: { lt: '{{party.stats.endurance}}' }` — a variable: compared with another value (quoted)\n• `party.stats.wits: { gte: '{{1d20}}' }` — a roll: the same all the moment long\nEach value by its **full name**, which says where it comes from (`place.*`, `time.*`, `trip.*`, `system.*`, `world.*`, `party.*`): never hidden by a stat with the same name\nOtherwise its button stays disabled and says why (or hides, with **Hidden when it can't be taken**); the halt's action that can't be taken lets the time pass without it.",
    params: 'Parameters',
    paramsHelp:
      "What the player chooses when taking it (beside its button, a choice for each), and what a `do:` step or **Goes on by itself with** gives it. Each parameter has its **choices** (the first is its default, unless `default` says another); its steps and conditions read the one chosen as `{{params.<id>}}`.\n• `until: { choices: [destination, place, 3] }` — how far a march goes: with the step `travel.move: '{{params.until}}'`\n• `pace: { choices: [steady, quick], default: steady }` — with **Only when** `params.pace: quick` on a step\nA choice may have a name to show: `{ id: 3, name: Three cells }` (translated in the pack's locales). Empty: no choices, just the button.\nEach parameter is a row: its id, its **Name**, its **Choices** as pills (drag one onto another to change their order: the first is the default) and its **Default** when it isn’t the first. **YAML** writes them all at once, for a choice’s name.\nOr its choices are **listed by the trip** as it's asked (**Default** → _listed by the trip_): `foe: { from: present.ids }` offers those here now, `from: party.members` the party's characters, `from: place.connections.door.near` the doors at hand (touching the party's cell); with only one listed it's that one, not asked, and with none an action asking for it first isn't offered; only an `ask:` step chooses it, and a key may name the one chosen in brackets: `characters[params.foe].values.health: -1`.",
    noParams: 'none: just the button',
    paramName: 'Name',
    paramChoices: 'Choices',
    paramDefault: 'Default',
    paramFirst: 'the first',
    paramFrom: 'Listed by the trip',
    paramListed: 'listed by the trip',
    paramWritten: 'choices written',
    paramNeedsChoice: 'A parameter needs at least one choice.',
    addParam: 'Add a parameter',
    paramsRows: 'Rows',
    group: 'Group',
    groupHelp:
      "The group of buttons it's shown in during a trip (**Groups of buttons**, above the actions): `groups.camp`. None: with those that move first if it moves, else last.",
    groupNone: 'none',
    hide: "Hidden when it can't be taken",
    hideHelp:
      "**Unticked**: its button is always there, disabled (saying why) while it can't be taken, so the buttons don't move around.\n**Ticked**: its button only appears while it can be taken. For actions that only make sense now and then:\n• a rite only at a shrine under a full moon\n• talking round porters only while they refuse to march",
    nothing: 'When nothing applies',
    told: 'Told in a fight',
    toldHelp:
      "How a fight tells a turn this action was taken on, in your system's words, with what it reads filled in once its steps are done (who acts, the foe chosen). What it did (harm, conditions) is told after it by itself. Empty: its name.\n• `{{acting.name}} strikes {{characters[params.foe].name}}`\n• `{{acting.name}} falls back, weapon up`",
    nothingHelp:
      'What the journal says when **none of its checks apply** where the party is; `{terrain}` is the cell\'s terrain.\n• `nothing to forage on {terrain}` → "nothing to forage on Hills"\nEmpty: a generic sentence. An action without checks says nothing more.',
    nothingPlaceholder: 'nothing to find on {terrain}',
    steps: 'What it does',
    stepsHelp:
      "What the action does, **one step per card, in order**: choose what each one does in its first box, then fill in its fields (each explains itself). Click a card's title to fold or open it; folded, it reads in words (_Pass 3 h_, _Take March (until: place)_). Drag one by its handle (⠿) onto another to move it there, or use ↑ and ↓.\n**Only when** / **Not when** on a step: it only happens when they hold, built as rows (what it reads · comparison · value). Besides what the action's own conditions see, they see:\n• `params.how` — the action's parameters\n• `trip.below` is `food` — food hit its minimum during the action (`trip.above`: a maximum)\n• `trip.moment` is `trip.place-enter` — when the system took it\n• `trip.doing` — the action under way\n**Edit as YAML** on a card shows the step as the pack writes it (`time: 180`, `do: actions.march, with: { until: place }`), for what the form doesn't cover; nothing written there is lost by the form. A step may have an `id` there (`id: song`), which its translations name.\nThe actions that follow this one, and its checks (Checks → **When**: this action), come first.",
    on: 'By itself at',
    onHelp:
      "**Empty**: the player takes it, with a button.\nOtherwise the **moments the system takes it by itself**, if its conditions hold; it isn't a button then, and it comes before that moment's checks:\n• a clock, e.g. `06:00` — as it strikes\n• a part of the calendar's day, e.g. `time.part.morning` — as it begins\n• `trip.place-enter` — entering each cell\n• `time.day-end` — as each day ends, camping or not\n• an action, e.g. `actions.camp` — right after that action starts\n• an action's end, e.g. `actions.forage.done` — once its steps are done\n• a check, e.g. `checks.WEATHER` — right after it's resolved (after **Continue**, if it paused), before the next checks of its moment, which see what this action changed: today's weather just rolled, for instance\n• a progress clock filling, e.g. `world.clocks.the-threat.full` — once the step that filled it is done, or at once when it fills by hand or in another app (on the trip's next step there); one made by hand is named by its name in lowercase with dashes\n• `world.turn` — after a world turn of the campaign (its factions' turns), whatever brought it: time moving on, a hand on the World panel, or a step `do: world.turn`; on the trip's next step\n• a fight's moments, `encounter.start`, `encounter.round`, `encounter.turn`, `encounter.end` — in a fight in turns, as it begins, as each round and each turn begins, as it ends\n• `present.leave` — as one of those present leaves (fallen by a condition of its sheet that makes it leave, taken away by an effect, or left behind), with it acting: its spoils, say (`acting.tags`, `acting.conditions`)\nSeveral, each one a pill (Enter or a comma adds it): `06:00` and `trip.place-enter`. Its conditions see which one it is as `trip.moment` (`when: { trip.moment: trip.place-enter }`).\nExamples:\n• eating as each day ends: `time.day-end`\n• porters grumbling in the morning after a hungry day: `time.part.morning` (or `06:00`) with **Only when** `yesterday.hungry: true`",
    onButton: 'nothing: a button for the player',
    follows: 'Right after',
    followsHelp:
      "**Empty**: its button is there whenever its conditions hold.\nOtherwise the actions it **follows**: it's offered only right after one of them, as whoever took that one and with its choices (a parameter of the same name, say the foe it struck). It's a choice beside what that action did, never a question that stops it: play goes on, and it stays offered until the player does something else (another action, **Next**). In a fight it takes no turn.\nExamples:\n• `actions.strike` — more damage for a price once a blow lands, with **Only when** a value the strike set\n• `actions.search` — taking what was found, right after looking",
    followsNone: 'nothing: whenever it can be taken',
    paramMost: 'At most',
    paramOne: 'just one',
    paramLeast: 'At least',
    paramOptional: 'Always asked, with Nothing',
    paramOptionalHelp:
      "**Ticked**: its step always asks, even when only one is listed (with it unticked, one alone is taken without asking), and offers **Nothing** besides, which ends the action there: the steps after it aren't done. For a choice the player may want none of.\n• what to buy from a trader: with only one thing affordable, it isn't bought unasked\n• what to sell: **Nothing** walks away",
    paramMeet: 'Someone new may come',
    paramMeetHelp:
      "For whom, among those here (`from: present.…`). **Ticked**: as its step asks, the player may also bring someone new as the answer (**＋ Someone new**): made then from one of the system's templates, named and changed before they come, or a character of the roster. Its step is asked even with nobody here, or only one, and the action is open with nobody here.\n• `foe: { from: present.fighters.ids, meet: true }` — whom a fight is against: one here, or someone new",
    paramDetail: 'Beside each choice',
    paramDetailHelp:
      "A text shown beside each choice as it's asked, read for each one as `candidate`: what it costs, what it gives. Its translations are the pack's, like its name.\n• `{{items.gear[candidate].price}} silver` — a catalogue's entry, by its id: its price\n• `{{characters[params.trader].items[candidate].price}} coins` — what someone here carries\n• `{{floor(acting.items[candidate].price / 2)}} silver` — half the price of what you carry\nEmpty: just the name.",
    paramMostHelp:
      "How many the player may choose when a step **asks** for it. Empty: just one. With a number, several, each chosen or let go with a click, then **Continue**; a step **For each** of it goes over those chosen, and conditions read them as a list.\n• `2` — up to two\n• `'{{ceil(acting.values.level / 2)}}'` — up to half the level of whoever acts, rounded up\n**At least** is how many must be chosen (empty: one; `0`: none is fine). When there are no more to choose among than that, they're all taken without asking.",
    paramWhere: 'Only those',
    paramWhereHelp:
      "A condition on each one the trip lists (or each of its own choices): only those it holds for are offered, or rolled for with **For each** (with none, nothing is asked). Each is read as `candidate`; an entry of a catalogue (`items.<catalogue>`) also as `item.*` (its `item.tags`, `item.id`, its numbers), and an entry whose own **Needs** don't hold for the one acting is never offered.\n• `characters[candidate].values.health` at least `1` — only those still standing\n• `item.tags` `knack` — only the catalogue's knacks\n• `item.tier` at most `'{{acting.values.rank}}'` — only those of a tier they've reached\nEmpty: every one listed.",
    forEachHelp:
      "Taken at its moments once for each member, one after another, each as `acting`, instead of once with whoever acts then; its own **When** is read for each, so it may come for some of them only. Without a moment it's a button, taken once.\n• **When** `encounter.end` — after a fight, each member's armour looked over (`acting.places.body.keys`)\n• with **When** `acting.values.health` at least `1` — only those still standing",
    onAfter: 'After: {action}',
    step: 'Step',
    badStep:
      "A step does one thing: time: 60, travel.move: destination, travel.speed: 0.5, travel.advance: 1, travel.mode: modes.<way>, effects: { … }, set: { … }, do: <action> (and its with: { … }), roll: checks.<check> (and its each: params.<…>, as effects and do may have), say: <text>, pause: true, ask: <parameter> or wait: { … } with limit: '18:00'.",
    up: 'Move up',
    down: 'Move down',
    reading: {
      button: 'With its button',
      byItself: 'By itself ({moments})',
      oncePerDay: 'once a day',
      follows: 'right after {actions}',
      choosing: 'choosing {params}',
      grouped: 'a condition with groups (see its field below)',
      more: '…and {count} more',
    },
    noSteps: 'No steps: it does nothing but roll its checks.',
    addStep: 'Add a step',
    add: 'Add an action',
  },
  steps: {
    kind: 'What it does',
    kindHelp:
      "What this step does: one thing, chosen here; its fields change with it.\n• **Pass time** — minutes, or until a clock or a part of the day\n• **Move** — along the route while time passes\n• **Change speed**, **Advance cells**, **Change way of travelling** — the rest of the trip's moving\n• **Change values** — the party, its characters, factions, clocks\n• **Set a value of the day** — one the system declares\n• **Take another action**, **Roll a check or a table** — the system's own, or the Oracle's\n• **Say**, **Pause**, **Ask the player** — talk to the player\n• **Wait for something** — time passes until a condition holds\nChanging it keeps the step's conditions.",
    kinds: {
      time: 'Pass time',
      'travel-move': 'Move',
      'travel-speed': 'Change speed',
      'travel-advance': 'Advance cells',
      'travel-mode': 'Change way of travelling',
      effects: 'Change values',
      set: 'Set a value of the day',
      do: 'Take another action, or a world turn',
      roll: 'Roll a check or a table',
      say: 'Say',
      pause: 'Pause',
      ask: 'Ask the player',
      wait: 'Wait for something',
      reroll: 'Roll again',
    },
    fields: {
      time: 'How long, or until when',
      'travel-move': 'How far',
      'travel-speed': 'Speed',
      'travel-advance': 'How many',
      'travel-mode': 'Way of travelling',
      effects: 'Changes',
      set: 'Values of the day',
      do: 'Action',
      with: 'With',
      roll: 'What it rolls',
      say: 'Text',
      pause: 'Why (optional)',
      ask: 'Parameter',
      wait: 'Until',
      reroll: 'Which dice',
      limit: 'At most until',
      each: 'For each',
      by: 'Taken by',
    },
    help: {
      time: "Minutes that pass, or until when time passes, living everything on the way (each moment's checks and actions, the day ending):\n• `180` — three hours\n• `'14:00'` — until the clock next strikes 14:00\n• `time.part.morning` — until that part of the calendar's day next begins",
      'travel-move':
        "How far the party moves along its route, minute by minute, while the action's **Only when** / **Not when** hold (a march by day stops as night falls):\n• `destination` — to the end of the route\n• `place` — the next place\n• `3` — three cells\n• `'{{params.until}}'` — as the action's parameter says\nA check that needs the player stops it on the way; **Go on** goes on with it.",
      'travel-speed':
        "How fast the rest of today's moving goes, multiplied with the weather's:\n• `0.5` — half speed\n• `1.5` — faster\n• `0` — no more moving today",
      'travel-advance':
        "Cells (or legs of a way) the party moves along its route at once, no time passing: progress by moves instead of marching.\n• `1` — one cell\n• `'{{party.stats.rank}}'` — as many as a value says",
      'travel-mode':
        "The way of travelling from now on, if it can be chosen now (its own conditions hold and nothing blocks it); otherwise nothing changes. With a destination, the route is planned again for it.\n• `modes.boat` — one of the system's ways\n• `'{{params.by}}'` — as the action's parameter says",
      effects:
        "What changes, one row each: a number adds or takes away.\n• `party.stats.fatigue` · `1` — adds 1\n• `party.values.food` · `-1` — takes 1 away\n• `party.stats.fatigue` · `=0` — sets it\n• `party.items.ration` · `-{{party.stats.mouths}}` — as many as another value\n• `party.members.values.health` · `1`, `acting.conditions.wounded` · `false` — its characters\nA change past a value's **Min** or **Max** stops there, and later steps see `trip.below` / `trip.above`.",
      set: 'Values of the day the system declares (**Rules → Values of the day**), one row each; they last until the day ends.\n• `lost` · `true`\n• `ferry` · `true` — what a **Wait for something** step may wait for',
      do: 'Another action of the system, taken now if its conditions hold (otherwise nothing happens). **With** gives its parameters; empty, each takes its default.\n• **March**, with **until** `place` — one place of marching\n• a forced march: **Change speed** `1.5`, then **Take another action** March\nOr **A world turn** (`do: world.turn`): in a campaign, its factions take their turn now and the world reacts, as with a turn due as time moves on; the journal says what they did. Without a campaign whose system declares factions, nothing happens, and the journal says so.\n• news carried to a fort: **Say** `The garrison hears of the raids.`, then **A world turn**',
      roll: 'What is rolled now; the steps after it wait for its result and see it (`today.<value>` it sets), and for **Continue** if it pauses:\n• a check of the system (**Checks**), whatever its **When**\n• a table, oracle, generator or deck of the system’s packs, e.g. `table.ruins`: no check around it, its result in the journal by its name, its values and changes reach the trip, and an entry with a pause stops it',
      say: "A line of the system's own in the journal. Values in it are read then:\n• `The porters sing as they walk.`\n• `Across, with {{party.values.food}} food left.`",
      pause:
        'The trip waits here until the player presses **Continue**, then goes on with the rest. Empty: it just waits; with a text, the waiting box and the journal say it (`The ferry is on the far bank.`).',
      ask: "The trip waits for the player to choose one of this action's **Parameters**, with a button per choice; later steps read the answer, e.g. **Only when** `params.how` is `swim`.",
      wait: 'Time passes until this condition holds, minute by minute, living the moments on the way. If it already holds, no time passes.\n• `today.ferry` is `true` — set by an action at noon\n• `time.part` is one of `afternoon, evening`',
      each: "Does it (a roll, a change, or another action) once for every choice a parameter has now: those the player chose, when it chooses several (**At most**), those **listed by the trip**, or its own choices (those its **Only those** keeps), that parameter being each one in turn (read as `params.<id>`); with none, nothing is done. Empty: once.\n• **skill**, its choices the skills and **Only those** `acting.conditions` `'{{candidate}}'` — once for each skill marked (a condition named as the skill)\n• **piece** listed by `acting.places.body.keys`, rolling `table.wear` — once for every item worn on the body, its effects naming that one as `acting.items[params.piece].wear: -1`\n• **foe** listed by `present.ids` — once for each of those here\n• **clock** listed by `world.clocks.ids`, doing the action `advance-clock` with its **clock** given as **the one in turn** — that action once for every progress clock of the world, asking what it asks each time",
      by: "Who takes that action instead of whoever acts now: it's played with them acting (`acting.*` is them, its rolls and what they do are theirs), then whoever acted goes on. Empty: whoever acts.\n• `roles.guide` — whoever holds that journey role (**Checks → Journey roles**)\n• `params.healer` — the one this action's parameter chose (listed `from: party.members`)\n• `characters.kael` — one character by id\n• `'{{roles.lookout.id}}'` — a variable that gives an id\nNobody there (an empty role): the action isn't taken, and the journal says so.",
      reroll:
        "Rolls again one of the rolls of the trip's last step, the rest of the step played again as it came, then the steps after it (what it costs) paid by whoever's roll it was. Only **Change**, **Set a value of the day** and **Say** may come after it (what it costs) or before it (what it gives the roll played again, done before the step is played again: `acting.values.bonus: 2` — an add to it); the action is offered under the rolls, never as a button, and takes no turn. Its **Only when** reads the roll: `roll.who`, `roll.success`, `roll.total`, `roll.table`, `roll.tags`, `roll.entry`, `roll.field`, `roll.check`, `roll.byHand`, `roll.again`.\n• **The whole roll** — every die again\n• **Dice the player picks** — the others stay as they came; any dice of the same check's rolls, at once\n• **Only when** `roll.who` is `'{{acting.id}}'` — only one's own rolls\n• **Only when** `roll.success` is `false` — only a roll that failed\n• **Only when** `roll.again` is `0` — each roll only once\n• **Only when** `roll.entry` is `broke` — only a roll that came out on that row\nA roll given by hand is rolled again by hand: the step goes back to where it asked for it.",
      limit:
        "The most it waits, written like **Pass time**:\n• `60` — minutes from now\n• `'18:00'`\n• `time.part.night`",
    },
    by: {
      acting: 'whoever acts',
    },
    each: {
      once: 'once',
    },
    with: {
      default: 'its default',
      inTurn: '{name}: the one in turn',
      none: 'This action has no parameters.',
    },
    pairs: {
      key: 'What changes',
    },
    noChoice: '— choose —',
    rerollDice: { all: 'The whole roll', chosen: 'Dice the player picks' },
    noParams: 'This action has no parameters to ask: declare one in **Parameters** first.',
    open: 'Show this step',
    close: 'Fold this step',
    drag: 'Drag to move this step',
    yaml: 'Edit as YAML',
    form: 'Edit as a form',
    unknown: 'This step doesn’t do one thing the trip knows: fix it as YAML.',
    partBegins: '{part} begins',
    onlyWhen: 'only when {condition}',
    notWhen: 'not when {condition}',
    say: {
      time: 'Pass {time}',
      timeUntil: 'Pass time until {time}',
      moveDestination: 'Move to the destination',
      moveHex: 'Move one cell',
      moveHexes: 'Move {count} cells',
      move: 'Move: {value}',
      speed: 'Speed ×{value} the rest of the day',
      advance: 'Advance {value} along the route',
      mode: 'Travel: {mode}',
      effects: 'Change: {changes}',
      effectsEach: 'Change, for each {param}: {changes}',
      cleared: '{name} (no more)',
      set: 'Set: {values}',
      do: 'Take {action}',
      doWith: 'Take {action} ({with})',
      doBy: '{taken}, by {by}',
      doWorldTurn: 'Bring a world turn',
      roll: 'Roll {check}',
      rollEach: 'Roll {check} for each {param}',
      say: 'Say “{text}”',
      pause: 'Pause until Continue',
      pauseText: 'Pause: “{text}”',
      ask: 'Ask: {param}',
      wait: 'Wait until {condition} (at most {limit})',
      reroll: 'Roll again one of the last rolls',
      rerollChosen: 'Roll again dice the player picks',
      unknown: 'Unknown step: {step}',
    },
  },
  kinds: vocabulary.en.kinds,
  checks: {
    search: 'Search the checks (name, event, moment, table…)',
    paused: 'pauses',
    title: 'Checks',
    help: 'What is rolled on the way, when, and on which table. A check without a table is only written in the journal (with its **Changes**); only **Pause after it** stops the trip.\nTheir order counts: the checks of one moment come one by one in this order, each seeing what the ones before set (the weather first, then what reads it). Drag a card by its handle (⠿) onto another, or ↑ ↓, to change it.',
    event: 'Check',
    name: 'Name',
    nameHelp:
      "What players read in the trip panel and the journal instead of the event id:\n• `NAVIGATION_CHECK_REQUIRED` → _Getting lost_\n• `HUNGER_CHECK_REQUIRED` → _Hunger_\nThis box edits it in the current language: the pack's own, or its translation file when the interface is in another one.",
    at: 'When',
    atOptions: {
      'hex-enter': 'Entering a cell',
      camp: 'In camp',
      'day-end': 'At the end of the day',
    },
    atNone: 'only when a step rolls it',
    atPart: 'As {part} begins',
    atClock: 'At {clock}',
    atFull: 'When {clock} fills',
    atDone: 'When {action} is done',
    atCheck: 'After the check {check}',
    atHelp:
      "When it is rolled:\n• a clock, e.g. `06:00` — as it strikes, marching, waiting or asleep\n• a part of the calendar's day, e.g. `time.part.morning` — as it begins\n• `trip.place-enter` — entering each cell\n• `time.day-end` — as each day ends (after the system's day-end actions)\n• an action, e.g. `actions.camp` or `actions.forage` — when the party takes it, before its steps (they wait for it)\n• an action's end, e.g. `actions.forage.done` — once its steps are done (after three hours foraging, say)\n• another check, e.g. `checks.WEATHER` — right after it's resolved\n• a progress clock filling, e.g. `world.clocks.the-threat.full` — whatever fills it: the trip, a faction's turn, or a hand on the World panel; one made by hand is named by its name in lowercase with dashes\n• `world.turn` — after a world turn of the campaign (its factions' turns), whatever brought it, on the trip's next step\n• a fight's moments, `encounter.start`, `encounter.round`, `encounter.turn`, `encounter.end` — in a fight in turns, as it begins, as each round and each turn begins, as it ends\n• `present.leave` — as one of those present leaves (fallen by a condition of its sheet that makes it leave, taken away by an effect, or left behind), with it acting: its spoils, say (`acting.tags`, `acting.conditions`)\nSeveral, each one a pill (Enter or a comma adds it): `trip.place-enter` and `actions.rest`. Its conditions and its table see which one it is as `trip.moment` (`when: { trip.moment: actions.rest }`).\nEmpty: only when an action's step rolls it (`roll: checks.<its event>`).",
    atAction: 'Action: {action}',
    when: 'Only if',
    unless: 'Skip if',
    conditionHelp:
      "When the check is rolled (**Only if**) or skipped (**Skip if**), with conditions like the tables', one row each (what it reads · comparison · value), or as YAML:\n• `place.terrain: forest` — the cell\n• `place.tags: landmark` — a tag of the cell\n• `trip.connections: [road, river]` — the road or river of the step\n• `place.danger: { gte: 2 }` — a value of the cell or its region\n• `time.season: winter`, `trip.weather: storm` — the moment\n• `time.hour: { gte: 20 }` — from 20:00; `time.watch: 3` — the third watch\n• `time.meal: elevenses`, `time.tags: dark` — a part of the calendar's day, or its tags\n• `from.terrain: forest` — coming out of a forest; `trip.visits: { gte: 2 }` — back again\n• `world.clocks.the-flood: { gte: 4 }` — a clock of the world clock; `world.events: market-day` — today’s event\n• `danger: { gt: '{{party.stats.stealth}}' }` — a variable: compared with another value\n• `party.stats.wits: { gte: '{{1d20}}' }` — a roll under a stat\nEach value by its **full name**, which says where it comes from (`place.*`, `time.*`, `trip.*`, `system.*`, `world.*`, `party.*`): never hidden by a stat with the same name\n• `party.values.food: { lt: 1 }` — the party\n• `acting.values.survival: { gte: 2 }`, `characters.kael.conditions: wounded`, `party.members: kael` — its characters, when the system has a sheet\n• `trip.below: party.values.food` — the party's food hit its minimum today (at `time.day-end`)\n• `trip.moment: actions.rest` — which of its moments it is (when it has several)\n• `any: [{ place.terrain: forest }, { danger: { gte: 3 } }]` — either\nRead just before the check is rolled: the checks of one moment come one by one, in the list's order, each seeing what the ones before it set (at dawn, after the weather's, `trip.weather: storm` is today's)",
    always: 'always',
    never: 'never',
    resolve: 'Rolled on',
    resolveHelp:
      "The table, oracle, generator or deck that resolves it. Its result goes to the journal, and its `set` values and `effects` reach the trip.\n• `table.getting-lost` — sets `lost: true` on a bad roll\n• `oracle.ford` — an oracle, its input from the check's context\n• a weather model — the day's weather with inertia\n• **no table** — it's only written in the journal, with its **Changes**; tick **Pause after it** to resolve it by hand",
    weatherModels: 'Weather with inertia',
    weatherModel: 'Weather model: {model}',
    waits: '— no table —',
    effects: 'Changes',
    effectsHelp:
      'What the check itself changes when it comes up, with or without a table, one row each (what changes · value): a number adds or takes away.\n• `party.stats.fatigue` · `1` — adds 1\n• `party.values.food` · `-1` — takes 1 away\n• `party.stats.fatigue` · `=0` — sets it\n• `party.items.ration` · `-{{party.stats.mouths}}` — as many as another value says (a variable)\n• `party.members.values.health` · `-1`, `acting.conditions.wounded` · `true` — its characters (every one, whoever acts)\nHow a system writes its rules as data, e.g. a day without enough food: **When** `time.day-end`, **Only if** `trip.below: party.values.food`, **Changes** `party.stats.fatigue: 1`.',
    pause: 'Pause after it',
    pauseHelp:
      'The trip **stops** when this check comes up (after rolling it, if something resolves it) and waits until you press **Continue**: time to describe the place, write lore or decide something. The only way a check stops the trip: without it, a check with no table is just written in the journal.\n• a shrine found on the way, rolled on its table\n• a landmark to describe, with no table\nA table entry can also pause, only when it comes up (`pause: true` on the entry).',
    context: 'Extra context',
    contextKey: 'What the table sees',
    contextHelp:
      'Values the table sees **only for this check**, one row each (what the table sees · value):\n• `timeOfDay` · `night` — a night encounter rolled on the day table\n• `danger` · `3` — as if the cell were more dangerous',
    none: 'No checks: trips only pass time and do what their actions do.',
    add: 'Add a check',
    orphans: 'Tables bound to checks these rules don’t have: {events}.',
    removeOrphans: 'Remove them',
    stats: 'Party stats',
    statsHelp:
      'Numbers of the party the tables can use, edited during the trip:\n• `survival` — in a roll: `1d6 + {{party.stats.survival}}`\n• `morale` — in a condition: `party.stats.morale: { lte: 1 }`\n• `fatigue` — changed by effects: `party.stats.fatigue: 1`',
    statName: 'Name',
    statDescription: 'Description',
    statDefault: 'Starts at',
    noStats: 'No party stats.',
    addStat: 'Add a stat',
    statFrom: 'From the sheets',
    statFromHelp:
      "With characters in the party, the stat is made of theirs (and effects on it are overwritten); without, it's kept as any other. One of:\n• `max: survival` — the best Survival among them\n• `min: stealth` — the worst\n• `sum: strength` — all of them together\n• `count: true` — how many they are\n• `pick: charisma` — whoever the player chooses to roll in the trip (the best by default)\nAdd `when` / `unless` to count only some, and `none` for when nobody counts:\n• `count: true, unless: { conditions: wounded }` — those not wounded\n• `max: wits, when: { values.health: { gt: 0 } }, none: 0` — the best of those still standing\nNeeds a sheet (the **Sheet** tab).\nOr one value of the party's own sheet, always: the stat is that value, and effects on it change the sheet:\n• `party: morale` — the party sheet's Morale",
    statFromNone: 'kept by the party',
    roles: 'Journey roles',
    reads: 'Other values it reads',
    readsHelp:
      'Names for other values its tables read, shown in the roll panel and on the map (`reads`).\n• `danger` · **Danger** — a value of a cell or region\n• `token.guards` · **Guards** — a value of what stands there',
    rolesHelp:
      "Jobs the party's characters take for the journey (lead the way, keep watch, forage…), Forbidden Lands-style: in a trip, each role is given to one character, and the system's checks, tables and actions read the holder and change them:\n• `roles.guide.values.pathfinding: { gte: 2 }` — the guide is good enough\n• `modeWhen: { roll-modes.advantage: { roles.lookout.values.stealth: { gte: 2 } } }` — a table rolled with advantage\n• `roles.lookout.values.health: -1` — an effect on the lookout\nNeeds a sheet.",
    roleName: 'Name',
  },
  edit: {
    readOnly: 'This system comes bundled and is read-only: Duplicate makes one of yours to change.',
    editedCopy:
      'Your edited copy of a bundled system: it replaces the bundled one in this browser.',
    updatedTip:
      'The bundled version of this system changed since you made your copy: open it to take or keep each change.',
    confirmRevert:
      'Discard your changes to this system and go back to the bundled version? (↶ undoes it.)',
    dependency:
      'From {pack}, a pack this system brings along: read-only here, since every system that brings it shares it. To change it for this system, make your own in the system’s pack.',
    duplicate: 'Duplicate',
    duplicateName: '{name} (copy)',
    duplicateHelp:
      'Makes a system of yours from this one, independent of it: a new pack with everything this one’s pack has (its rules, its parts, its tables, its translations), named _… (copy)_ (rename it in its **Overview**), to change as you like. The original never changes, bundled or yours.\n• From the **Generic rules**: a plain base to build your own game on\n• From a bundled setting: its rules to bend for your table\nIts example maps don’t come along (they name the original system); what it brings from other packs (Core’s tables) stays theirs.',
    more: 'More',
    delete: 'Delete this system',
    confirmDelete:
      'Delete «{name}»? Its whole pack ({pack}) goes with it, with every table and part in it. Maps, trips and campaigns played with it keep their state but play without it. (↶ undoes it.)',
    playInTravel: 'Play it in Travel →',
    staleCopy:
      'This system uses your copy of «{pack}», and the bundled «{pack}» changed since you made it. Your copy replaces the bundled pack whole, so what the newer one added (a table this system names…) is missing until you take it:',
    staleTip:
      'A pack this system uses is your copy of a bundled pack that changed since: open it to take or keep each change.',
  },
  try: {
    intro:
      "A trip without a map to try the system while you make it: describe a way cell by cell and travel it. It plays the rules as they are now, so a change in another tab counts from the next step; **New trip** starts over with the changes in the first day too. These test trips are kept apart from the Travel app's.",
  },
  uses: {
    title: 'Used by',
    help: "Where this is used in the system's packs: the travel rules' actions and checks, the bindings, the sheets, the clocks and factions, and the tables, oracles, generators and decks. Each place says whether it **reads** it (a condition, a `{{…}}`), **changes** it (effects), **sets** it (`set`), **is made of** it (a stat's `from`) or **names** it (`do: actions.march`, `blocks: [modes.horse]`, `roll: table.ruins`, a table entry's next table).\n• The number is how many places use it; press it to see them below the row, each with a link to where it's edited (tables open in the Oracle).\n• **–** means nothing uses it yet: often fine (a value the player reads), sometimes a mistake (a stat no table reads, a name written differently).\nWhat the map gives (a cell's own values) and what the engines read by themselves aren't listed.",
    count: 'Used in {n} places',
    find: 'Find a name',
    findHelp:
      "Every place in the system's packs that reads, changes or sets a name, as written or by its full name: tables included, which no other tab shows.\n• `pathfinding` — a value of the characters' sheet\n• `party.stats.morale` — a party stat by its full name, also found where it's written short (`morale`)\n• `roles.guide` — everything read of whoever holds a role\n• `today.lost` — a value of the day\nA name nothing in the system declares is often a typo: it says so, with the names it looks like.",
    findPlaceholder: 'pathfinding, party.stats.morale…',
    nothing: 'Nothing in this system uses it.',
    undeclared: "Nothing in this system declares it, and the engines don't give it: a typo?",
    close: 'Names like it: {names}',
  },
  yaml: { line: 'line {line}' },
  terrains: vocabulary.en.terrains,
  terrainGroups: vocabulary.en.terrainGroups,
  connectionKinds: vocabulary.en.pathKinds,
  storage: { full: 'Browser storage is full: export your packs to keep them safe.' },
} as const
