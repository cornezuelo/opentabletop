import type { CharacterState } from '@open-tabletop/character-engine'
import { loadPacks } from '@open-tabletop/oracle-engine'
import { entryLevel, travelSystems, type JournalEntry } from '@open-tabletop/session'
import { corePack, coreSystem, greyMarchesPack } from '../../session/src/core.testing'
import { defaultCalendar, type Calendar } from '@open-tabletop/time'
import { describe, expect, it } from 'vitest'
import { durationText } from '@open-tabletop/ui-kit'
import { translator } from './i18n'
import {
  failedText,
  actionNothingOf,
  entryText,
  filterJournal,
  journalByDay,
  journalMarkdown,
  whyText,
  type JournalContext,
} from './journal'
import { conditionTeller, leftNamer, memberNamer } from './members'

const at = (day: number, clock: string) => defaultCalendar.at(day, clock)
const entry = (time: number, code: string, rest: Partial<JournalEntry> = {}): JournalEntry => ({
  id: `j${time}`,
  time,
  at: '',
  source: 'travel',
  code,
  ...rest,
})

describe('why an action needs someone acting', () => {
  it('says the party has nobody, whatever else its condition asks', () => {
    const t = translator(() => 'en')
    const failed = [
      { path: 'acting', op: 'exists', value: undefined, asked: true },
      { path: 'characters', op: 'exists', value: {}, asked: false },
    ] as Parameters<typeof failedText>[0]
    expect(failedText(failed, { t })).toBe('nobody is acting: add a character in the Party tab')
  })
})

describe('why something can’t be done, in words', () => {
  const calendar = {
    ...defaultCalendar,
    divisions: [
      {
        id: 'part',
        numbered: false,
        parts: [
          { id: 'grey-hour', from: 240, name: 'the grey hour', tags: ['dark'] },
          { id: 'day', from: 360, name: { en: 'day', es: 'día' }, tags: [] },
          { id: 'night', from: 1200, name: { en: 'night', es: 'noche' }, tags: ['dark'] },
        ],
      },
    ],
  } as unknown as Calendar
  const why = (failed: unknown[], locale = 'en') =>
    failedText(failed as Parameters<typeof failedText>[0], {
      t: translator(() => locale),
      calendar,
      locale,
      terrainName: (id) => ({ plain: 'Plain', coast: 'Coast' })[id] ?? id,
    })

  it('says a yes-or-no fact as a sentence, never its key', () => {
    expect(why([{ path: 'place.water', value: undefined, op: 'eq', asked: true }])).toBe(
      'the place isn’t on water',
    )
    expect(why([{ path: 'time.daylight', value: true, op: 'eq', asked: false }])).toBe(
      'it’s daylight',
    )
    expect(why([{ path: 'place.water', value: undefined, op: 'eq', asked: true }], 'es')).toBe(
      'el sitio no está en el agua',
    )
  })

  it('says a tag of the day by the parts that have it, in the UI language', () => {
    const dark = [{ path: 'time.tags', value: [], op: 'eq', asked: 'dark' }]
    expect(why(dark)).toBe('it isn’t the grey hour or night now')
    expect(why(dark, 'es')).toBe('ahora no es the grey hour o noche')
  })

  it('says the branches of an any as alternatives, any one of which would do', () => {
    expect(
      why([
        { path: 'place.water', value: undefined, op: 'eq', asked: true, either: 1 },
        { path: 'place.terrain', value: 'plain', op: 'eq', asked: 'coast', either: 1 },
        { path: 'place.tags', value: [], op: 'eq', asked: 'ferry', either: 1 },
        { path: 'trip.marched', value: 9, op: 'lt', asked: 8 },
      ]),
    ).toBe(
      'the place isn’t on water, or the terrain is Plain, not Coast, or the place isn’t tagged ferry; the day’s march is 9 h, and must be under 8 h',
    )
  })

  it('names terrains and the region, never by their keys', () => {
    expect(
      why([
        { path: 'place.terrain', value: 'plain', op: 'in', asked: ['coast'] },
        { path: 'place.region', value: 'north', op: 'eq', asked: 'south' },
      ]),
    ).toBe('the terrain is Plain, not one of Coast; the region is north, not south')
  })
})

describe('entering a place', () => {
  const context = {
    t: translator(() => 'en'),
    startDay: 1,
    hexLabel: (h: string) => h,
    nameOf: (id: string) => id,
    terrainName: (id: string) => id.toUpperCase(),
    connectionName: (id: string) => `the ${id}`,
  }
  const text = (data: Record<string, unknown>) =>
    entryText(entry(0, 'PLACE_ENTERED', { data }), context)

  it('says what the place is and how the party came in', () => {
    expect(text({ place: '3', terrain: 'rubble', via: 'door' })).toBe(
      'Entered 3 (RUBBLE, the door)',
    )
    expect(text({ place: '3', terrain: 'rubble' })).toBe('Entered 3 (RUBBLE)')
  })

  it('reads an older journal, with neither', () => {
    expect(text({ place: '3' })).toBe('Entered 3')
  })
})

describe('journal export', () => {
  it('writes Markdown by day, oldest first, with the host’s names', () => {
    const journal = [
      entry(at(1, '06:00'), 'PLACE_ENTERED', { data: { place: '3' } }),
      entry(at(1, '07:30'), 'ORACLE_RESULT', {
        source: 'oracle',
        text: 'Rain\nall day',
        data: { event: 'WEATHER_CHECK_REQUIRED' },
      }),
      entry(at(2, '06:00'), 'DAY_STARTED', { data: { day: 2 } }),
      entry(at(2, '09:00'), 'NOTE', { source: 'user', text: 'We camp by the well' }),
    ]
    const markdown = journalMarkdown(
      journal,
      { t: translator(() => 'en'), startDay: 1, hexLabel: (h) => `Hex ${h}`, nameOf: (id) => id },
      'The Grey Marches',
    )
    expect(markdown).toBe(
      [
        '# The Grey Marches',
        '',
        '## Day 1',
        '',
        '- **06:00** Entered Hex 3',
        '- **07:30** Weather: Rain all day',
        '',
        '## Day 2',
        '',
        '- **09:00** _We camp by the well_',
        '',
      ].join('\n'),
    )
  })

  it('names checks as the system does', () => {
    const t = translator(() => 'en')
    const pending = entry(at(1, '06:00'), 'CHECK_PENDING', { data: { event: 'X_REQUIRED' } })
    const context = { t, startDay: 1, hexLabel: (h: string) => h, nameOf: (id: string) => id }
    expect(journalMarkdown([pending], context, 'T')).toContain('X REQUIRED: waiting for you')
    expect(journalMarkdown([pending], { ...context, checkName: () => 'Landmark' }, 'T')).toContain(
      'Landmark: waiting for you',
    )
    // A check that waits says the hex it came up in, by its name (as Entered … lines do).
    const there = entry(at(1, '06:00'), 'CHECK_PAUSED', {
      data: { event: 'X_REQUIRED', place: '5,3' },
    })
    const named = { ...context, checkName: () => 'Landmark', hexLabel: () => 'The Grey Stones' }
    expect(journalMarkdown([there], named, 'T')).toContain(
      'Landmark at The Grey Stones: paused, go on when you are ready',
    )
    // A check nothing rolls and that doesn't pause: just its name.
    const noted = entry(at(1, '06:00'), 'CHECK_NOTED', { data: { event: 'X_REQUIRED' } })
    expect(journalMarkdown([noted], { ...context, checkName: () => 'Landmark' }, 'T')).toContain(
      'Landmark',
    )
  })
})

describe('journal lines', () => {
  const t = translator(() => 'en')
  const context = {
    t,
    startDay: 1,
    hexLabel: (h: string) => `Hex ${h}`,
    nameOf: (id: string) => id,
    actionName: () => 'Forage for food',
    valueName: (key: string) => ({ food: 'Food', morale: 'Morale' })[key] ?? key,
    // The party sheet's values, as the trip panel names them.
    memberName: (path: string) => (path === 'party.values.food' ? 'Food' : undefined),
    terrainName: (id: string) => ({ hills: 'Hills' })[id] ?? id,
  }
  const line = (code: string, data: Record<string, unknown>, more: Partial<JournalContext> = {}) =>
    entryText(entry(at(1, '06:00'), code, { data }), { ...context, ...more })

  it('say what came up as a condition turned true, for whom, and when they loop', () => {
    const memberName = (path: string) =>
      path.startsWith('characters.mara.') ? 'Mara: Health' : undefined
    expect(line('REACTED', { who: 'mara' }, { memberName })).toBe(
      'For Mara, a rule of the system comes into play:',
    )
    expect(line('REACTIONS_LOOP', {})).toMatch(/stopped after 10 in a row/)
    expect(line('MOMENT_REACHED', { at: 'when:{"when":{"a":1}}' })).toContain(
      'as its condition turned true',
    )
  })

  it('say why a march stopped: which pairs of its rule failed, with what they read', () => {
    const because = {
      condition: 'when',
      failed: [
        { path: 'trip.marched', value: 8.01111111111095, op: 'lt', asked: 8 },
        { path: 'hour', value: 21.5, op: 'lt', asked: 20 },
        { path: 'torchlit', value: undefined, op: 'eq', asked: true },
        { path: 'party.stats.morale', value: 0, op: 'gte', asked: 1 },
      ],
    }
    const dayValues = { torchlit: 'By torchlight' }
    expect(
      line('TRAVEL_STOPPED', { reason: 'conditions', action: 'march', because }, { dayValues }),
    ).toBe(
      '“Forage for food” stops here: the day’s march is 8 h 01, and must be under 8 h; the hour is 21:30, and must be under 20:00; “By torchlight” isn’t in effect; Morale is 0, and must be 1 or more.',
    )
    // An `unless` that held: what it read.
    const unless = {
      condition: 'unless',
      failed: [{ path: 'time.tags', value: ['dark'], op: 'eq', asked: 'dark', negated: true }],
    }
    expect(whyText(unless as never, context)).toBe('Not possible now: it’s dark now.')
    // Older entries, without pairs: the rule alone.
    expect(line('TRAVEL_STOPPED', { reason: 'conditions', action: 'march' })).toBe(
      '“Forage for food” stops here: its conditions don’t hold now.',
    )
    // A value of the day: no travel, or only the way of travelling it leaves behind.
    const snow = { dayValues: { 'deep-snow': 'Deep snow' }, modeName: () => 'On horseback' }
    expect(line('TRAVEL_STOPPED', { reason: 'value', value: 'deep-snow' }, snow)).toBe(
      'Deep snow: no more travel today',
    )
    expect(
      line('TRAVEL_STOPPED', { reason: 'value', value: 'deep-snow', mode: 'horse' }, snow),
    ).toBe('Deep snow: “On horseback” can’t go on while it lasts; choose another way of travelling')
  })

  it('say what results changed', () => {
    const result = entry(at(1, '09:00'), 'ORACLE_RESULT', {
      text: 'Berries and roots',
      data: {
        event: 'FORAGE_CHECK_REQUIRED',
        value: {
          effects: { 'party.values.food': 1, 'party.stats.morale': -1 },
          lost: true,
          weather: 'rain',
        },
      },
    })
    const dayValues = { lost: 'lost for today' }
    expect(entryText(result, { ...context, dayValues, checkName: () => 'Foraging' })).toBe(
      'Foraging: Berries and roots (Food +1, Morale −1, lost for today)',
    )
  })

  it('say when an action rolled nothing, in the system’s words or the generic ones', () => {
    const taken = { action: 'forage', minutes: 180, checks: 0, place: '4', terrain: 'hills' }
    expect(line('ACTION_TAKEN', taken)).toBe(
      'Forage for food (3 h): none of its rolls apply on Hills, so nothing happens',
    )
    expect(
      line('ACTION_TAKEN', taken, { actionNothing: () => 'nothing to forage on {terrain}' }),
    ).toBe('Forage for food (3 h): nothing to forage on Hills')
    // An action without checks has nothing to say; one whose check came up neither.
    expect(line('ACTION_TAKEN', taken, { actionNothing: () => '' })).toBe('Forage for food (3 h)')
    expect(line('ACTION_TAKEN', { ...taken, checks: 1 })).toBe('Forage for food (3 h)')
    // The system's own words, for an action a check is rolled at; nothing, for one without.
    const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
    const gm = travelSystems(registry).systems.find((s) => s.id === 'grey-marches')!.rules
    expect(actionNothingOf(gm, 'look-for-tracks', 'en')).toMatch(/^no tracks on \{terrain\}/)
    expect(actionNothingOf(gm, 'eat', 'en')).toBe('')
    // No words of its own, and it changed something: that's what happened (a camp's rest).
    expect(actionNothingOf(gm, 'camp', 'en')).toBeUndefined()
    expect(
      line('ACTION_TAKEN', {
        action: 'forage',
        checks: 0,
        terrain: 'hills',
        effects: { 'party.stats.morale': 1 },
      }),
    ).toBe('Forage for food (Morale +1)')
    // What its steps changed is told either way.
    const eaten = { ...taken, minutes: 0, effects: { 'party.values.food': -1 } }
    expect(line('ACTION_TAKEN', eaten, { actionNothing: () => '' })).toBe(
      'Forage for food (Food −1)',
    )
    expect(line('ACTION_TAKEN', eaten, { actionNothing: () => 'nothing on {terrain}' })).toBe(
      'Forage for food (Food −1): nothing on Hills',
    )
  })

  it('tell supplies eaten, rests and fatigue with its reason', () => {
    expect(line('SUPPLIES_USED', { used: { food: 1 }, left: { food: 4 } })).toBe(
      'Supplies for the day: Food −1 (4 left)',
    )
    expect(line('LIMIT_REACHED', { path: 'party.values.food', limit: 'min', value: 0 })).toBe(
      'Food stops at 0, its minimum',
    )
    expect(line('LIMIT_REACHED', { path: 'party.stats.morale', limit: 'max', value: 5 })).toBe(
      'Morale stops at 5, its maximum',
    )
    expect(
      line('NIGHT_WITHOUT', {
        action: 'camp',
        because: expect.objectContaining({ condition: 'when' }),
        time: 0,
      }),
    ).toMatch(
      /^Night falls and “.+” isn’t possible \(Not possible here and now \(.+\)\): the night passes without it\.$/,
    )
    expect(line('RESTED', { minutes: 90 })).toBe('Rest for 1 h 30')
    expect(line('FATIGUE_CHANGED', { change: 1, fatigue: 2, reason: 'hunger' })).toBe(
      'Not enough to eat: fatigue +1 (now 2)',
    )
    expect(line('FATIGUE_CHANGED', { change: -1, fatigue: 0, reason: 'action', action: 'x' })).toBe(
      'Forage for food: fatigue −1 (now 0)',
    )
  })
})

describe('steps that speak and wait', () => {
  const t = translator(() => 'en')
  const context: JournalContext = {
    t,
    startDay: 1,
    hexLabel: (h) => h,
    nameOf: (id) => id,
    actionName: (id) => (id === 'ferry' ? 'Take the ferry' : id),
    textOf: (text) => (text as Record<string, string>).en,
    modeName: (id) => (id === 'boat' ? 'By boat' : id),
    paramName: () => 'How do you pay?',
    choiceName: (_a, _p, c) => (c === 'wait' ? 'Wait for her' : c),
  }
  const line = (code: string, data: Record<string, unknown>) =>
    entryText(entry(at(1, '06:00'), code, { data }), context)

  it('say the system’s own words, what waits for the player and what they chose', () => {
    expect(line('SAID', { action: 'ferry', text: { en: 'She casts off', es: 'Zarpa' } })).toBe(
      'She casts off',
    )
    expect(line('HELD', { waiting: { action: 'ferry', ask: 'fare' } })).toBe(
      'Take the ferry: How do you pay? (choose to go on)',
    )
    expect(line('HELD', { waiting: { action: 'ferry', text: { en: 'Afloat' } } })).toBe(
      'Take the ferry: Afloat',
    )
    expect(line('HELD', { waiting: { action: 'ferry' } })).toBe(
      'Take the ferry: the trip waits, go on when you are ready',
    )
    expect(line('RESUMED', { action: 'ferry', ask: 'fare', choice: 'wait' })).toBe(
      'How do you pay? → Wait for her',
    )
    expect(line('RESUMED', { action: 'ferry', ask: 'fare', choice: ['wait', 'wait'] })).toBe(
      line('RESUMED', { action: 'ferry', ask: 'fare', choice: 'wait' }).replace(
        /→ (.*)$/,
        '→ $1, $1',
      ),
    )
    expect(line('RESUMED', { action: 'ferry' })).toBe('Take the ferry: going on')
    // Nothing chosen where it may be left (`optional`).
    expect(line('RESUMED', { action: 'ferry', ask: 'fare', none: true })).toBe(
      'How do you pay? → nothing',
    )
    expect(line('MODE_CHANGED', { action: 'ferry', from: 'foot', mode: 'boat' })).toBe(
      'Now travelling: By boat',
    )
    // Without the host's names: the first language written, the ids.
    expect(
      entryText(entry(0, 'SAID', { data: { text: { en: 'Hi' } } }), {
        ...context,
        textOf: undefined,
      }),
    ).toBe('Hi')
  })

  it("tell a fight's turns by name, the party played as a whole as the party", () => {
    expect(line('ENCOUNTER_TURN', { id: 'kael', name: 'Kael' })).toBe('Kael’s turn')
    expect(
      line('ENCOUNTER_TURN', { id: 'wolf', name: 'Wolf', target: 'kael', targetName: 'Kael' }),
    ).toBe('Wolf’s turn, at Kael')
    expect(
      line('ENCOUNTER_TURN', { id: 'wolf', name: 'Wolf', target: 'party', targetName: '' }),
    ).toBe('Wolf’s turn, at the party')
    expect(line('ENCOUNTER_TURN', { id: 'party', name: '' })).toBe('The party’s turn')
    expect(line('ENCOUNTER_TURN', { id: 'party', name: 'The Company' })).toBe('The Company’s turn')
    expect(line('ENCOUNTER_ROLLS', { id: 'wolf', name: 'Wolf', table: 'p/wolf-turn' })).toMatch(
      /^Wolf’s turn: waiting for you to roll /,
    )
    // A roll of the player's (the trip's Rolls): who rolls, what for and its dice.
    expect(line('CHECK_YOURS', { event: 'OMEN', id: 'c1', dice: '1d6' })).toMatch(
      /: your roll \(1d6\)$/,
    )
    expect(
      line('CHECK_YOURS', { event: 'OMEN', id: 'c1', dice: '1d6', who: 'wolf', name: 'Wolf' }),
    ).toMatch(/^Wolf: .*: your roll \(1d6\)$/)
    // A die of an action's own steps (I roll everything).
    expect(
      line('ACTION_YOURS', {
        id: 's1',
        action: 'drive-off',
        dice: '1d3',
        who: 'kael',
        name: 'Kael',
      }),
    ).toMatch(/^Kael: .*: your roll \(1d3\)$/)
  })
})

describe('what results did to characters and the world', () => {
  const t = translator(() => 'en')
  const sheet = {
    kind: 'sheet' as const,
    id: 'companion',
    values: { health: { name: 'Health' } },
    conditions: { wounded: { name: 'Wounded' } },
    relations: {},
  }
  const factions = {
    id: 'm/default',
    pack: 'm',
    def: {
      kind: 'factions' as const,
      id: 'default',
      sheet: 'faction',
      factions: { vale: { name: 'The Vale' } },
    },
    sheet: { id: 'm/faction', def: { ...sheet, values: { reputation: { name: 'Reputation' } } } },
  }
  const system = {
    ...coreSystem(),
    sheet: { id: 'm/companion', def: sheet },
    factions,
  }
  const kael = {
    id: 'kael',
    name: 'Kael',
    sheet: 'm/companion',
    values: {},
    conditions: {},
    tags: [],
    relations: [],
  }
  const line = (members: (typeof kael)[] | undefined, world?: Record<string, unknown>) =>
    entryText(
      entry(0, 'ACTION_TAKEN', {
        data: {
          action: 'rest',
          minutes: 0,
          checks: 1,
          effects: {
            'characters.kael.values.health': 1,
            'acting.conditions.wounded': 'false',
            'factions.vale.values.reputation': 1,
            'world.clocks.the-siege': 1,
          },
        },
      }),
      {
        t,
        startDay: 1,
        hexLabel: (h) => h,
        nameOf: (id) => id,
        // The system's name for the action (the trip panel passes its own).
        actionName: (id) => (id === 'rest' ? 'Rest' : id),
        memberName: memberNamer(system, members, 'en', t, world),
      },
    )

  it('names whom, and leaves out what didn’t happen here', () => {
    expect(line([kael], { factions: {}, clocks: {} })).toBe(
      'Rest (Kael: Health +1, Whoever acts: Wounded (no more), The Vale: Reputation +1, Clock “the siege” +1)',
    )
    // No characters, no factions or clocks on this host: none of it is told.
    expect(line(undefined)).toBe('Rest')
  })
})

describe('the journal’s detail, and its filter', () => {
  const t = translator(() => 'en')
  const context: JournalContext = {
    t,
    startDay: 1,
    hexLabel: (h) => `Hex ${h}`,
    nameOf: (id) => (id === 'gm/encounters' ? 'Wild encounters' : id),
    checkName: (event) => (event === 'AMBUSH' ? 'Ambush' : undefined),
    valueName: (key) => (key === 'food' ? 'Food' : key),
    memberName: (path) => (path === 'party.values.food' ? 'Food' : undefined),
    actionName: (id) => (id === 'forage' ? 'Forage' : id),
    partName: (ref) => (ref === 'time.day.dusk' ? 'Day: dusk' : undefined),
  }
  const journal = [
    entry(at(1, '06:00'), 'MOMENT_REACHED', { data: { at: 'time.day.dusk' } }),
    entry(at(1, '06:00'), 'CHECK_SKIPPED', {
      data: {
        check: 'AMBUSH',
        at: 'trip.place-enter',
        condition: 'when',
        failed: [{ path: 'place.danger', value: 1, op: 'gte', asked: 2 }],
      },
    }),
    entry(at(1, '07:00'), 'ROLLED', {
      source: 'oracle',
      data: {
        check: 'ENCOUNTER_CHECK_REQUIRED',
        rolls: [
          { source: 'gm/encounters', entry: '7', dice: ['2d6 → 7  [3, 4]'], depth: 0 },
          { source: 'gm/wolves', dice: ['1d6 → 3  [3]'], depth: 1 },
        ],
      },
    }),
    entry(at(1, '07:00'), 'ORACLE_RESULT', {
      source: 'oracle',
      text: 'Wolves',
      data: { event: 'ENCOUNTER_CHECK_REQUIRED' },
    }),
    entry(at(1, '07:00'), 'CHANGED', { data: { path: 'party.values.food', from: 5, to: 3 } }),
    entry(at(1, '08:00'), 'WEATHER_ROLLED', {
      source: 'oracle',
      data: { check: 'WEATHER_CHECK_REQUIRED', weather: 'light-rain', total: 7, move: 'se' },
    }),
    entry(at(1, '09:00'), 'PLACE_ENTERED', { data: { place: '3' } }),
    entry(at(1, '09:00'), 'NOTE', { source: 'user', text: 'Wolves again' }),
  ]

  it('tells what happened behind in words', () => {
    expect(journal.slice(0, 3).map((e) => entryText(e, context))).toEqual([
      'Moment: Day: dusk',
      'Ambush doesn’t come up: the place’s danger is 1, and must be 2 or more',
      // The row it fell on is the result's own line: its id is never said.
      'Encounter rolled: Wild encounters: 2d6 → 7  [3, 4]; gm/wolves: 1d6 → 3  [3]',
    ])
    expect(entryText(journal[4], context)).toBe('Food: 5 → 3')
    expect(entryText(journal[5], context)).toBe('Weather: 2d6 = 7, south-east → light rain')
    expect(entryText(entry(0, 'MOMENT_REACHED', { data: { at: 'actions.forage' } }), context)).toBe(
      'Moment: after “Forage”',
    )
    // A fight's moments, a world turn and a clock filling, in words, never their ids.
    const moment = (at: string) => entryText(entry(0, 'MOMENT_REACHED', { data: { at } }), context)
    expect(moment('encounter.turn')).toBe('Moment: as a turn begins')
    expect(moment('encounter.start')).toBe('Moment: as the fight begins')
    expect(moment('world.turn')).toBe('Moment: at a world turn')
    expect(moment('world.clocks.the-wyrm-wakes.full')).toBe('Moment: as “the wyrm wakes” fills')
    expect(entryText(entry(0, 'ENCOUNTER_NOBODY'), context)).toMatch(/^No fight: /)
  })

  it('shows up to a level, of some topics, with some words; exports what it shows', () => {
    const codes = (filter: Parameters<typeof filterJournal>[1]) =>
      filterJournal(journal, filter, context).map((e) => e.code)
    // As the journal always was: the story and the rules.
    expect(codes({ level: 'mechanics' })).toEqual(['ORACLE_RESULT', 'PLACE_ENTERED', 'NOTE'])
    expect(codes({ level: 'story' })).toEqual(['ORACLE_RESULT', 'NOTE'])
    expect(codes({ level: 'detail' })).toHaveLength(journal.length)
    expect(codes({ level: 'detail', topics: ['oracle'] })).toEqual([
      'ROLLED',
      'ORACLE_RESULT',
      'WEATHER_ROLLED',
    ])
    expect(codes({ level: 'detail', search: 'WOLVES' })).toEqual([
      'ROLLED',
      'ORACLE_RESULT',
      'NOTE',
    ])
    const markdown = journalMarkdown(
      filterJournal(journal, { level: 'detail', search: 'ambush' }, context),
      context,
      'T',
    )
    expect(markdown).toContain('- **06:00** Ambush doesn’t come up')
    expect(markdown).not.toContain('Wolves')
  })
})

describe('those present in the journal', () => {
  it('says who the player moved by hand, and where', () => {
    const context = (locale: string): JournalContext => ({
      t: translator(() => locale),
      startDay: 1,
      hexLabel: (h) => `Hex ${h}`,
      nameOf: (id) => id,
    })
    const moved = entry(0, 'PRESENT_MOVED', {
      source: 'user',
      data: { id: 'wolf-2', name: 'Wolf 2', at: '0507' },
    })
    expect(entryText(moved, context('en'))).toBe('Wolf 2 moved to Hex 0507 by hand')
    expect(entryText(moved, context('es'))).toBe('Se lleva a mano a Wolf 2 hasta Hex 0507')
  })
})

describe('the journal by day', () => {
  // As a saved trip has them: a camp's line, stamped when it began, written after the dawn.
  const lines = [
    at(2, '06:00'),
    at(1, '20:00'),
    at(2, '12:00'),
    at(1, '21:00'),
    at(3, '06:00'),
  ].map((time, i) => ({ ...entry(time, 'NOTE'), id: `j${i}` }))

  it('has each day once, newest first, whatever the order the lines were written in', () => {
    const days = journalByDay(lines, 1)
    expect(days.map((d) => d.day)).toEqual([3, 2, 1])
    expect(days[1]!.entries.map((e) => e.id)).toEqual(['j2', 'j0'])
    expect(days[2]!.entries.map((e) => e.id)).toEqual(['j3', 'j1'])
  })

  it('keeps the latest lines of a long journal', () => {
    expect(journalByDay(lines, 1, undefined, 2).flatMap((d) => d.entries.map((e) => e.id))).toEqual(
      ['j4', 'j2'],
    )
  })
})

describe('durations', () => {
  it('round to the minute before counting hours', () => {
    expect(durationText(119.6)).toBe('2 h')
    expect(durationText(59.7)).toBe('1 h')
    expect(durationText(90)).toBe('1 h 30')
    expect(durationText(45)).toBe('45 min')
  })
})

describe('those present, named', () => {
  const t = translator(() => 'en')
  const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
  const system = travelSystems(registry).systems.find((s) => s.id === 'grey-marches')!
  const name = memberNamer(system, [], 'en', t)

  it('by their template, one of their values, or all of them', () => {
    expect(name('present.pack-leader')).toBe('Pack leader')
    expect(name('present.grey-wolf.conditions.routed')).toBe('Grey wolf: Routed')
    expect(name('present.all.values.health')).toBe('Those here: Health')
  })

  it('a copy by its id, present or gone, by its template; a condition in the pack’s words', () => {
    expect(name('characters.pack-leader.conditions.down')).toBe('Pack leader: Down')
    expect(name('characters.grey-wolf-2.values.health')).toBe('Grey wolf: Health')
    const wolf = { id: 'grey-wolf-2', name: 'Grizzled wolf', sheet: 'grey-marches/foe' }
    const named = memberNamer(system, [], 'en', t, undefined, undefined, [wolf as CharacterState])
    expect(named('characters.grey-wolf-2.values.health')).toBe('Grizzled wolf: Health')
    const told = conditionTeller(system, {}, 'en')
    expect(told('characters.pack-leader.conditions.down', true)).toBe('Pack leader falls')
    expect(told('characters.pack-leader.conditions.down', false)).toBeUndefined()
    const es = conditionTeller(system, {}, 'es')
    expect(es('characters.pack-leader.conditions.routed', true)).toBe(
      'Jefe de la manada da media vuelta y huye',
    )
  })

  it('one who left keeps the name it had, not its template’s', () => {
    const journal = [entry(0, 'PRESENT_LEFT', { data: { id: 'grey-wolf-2', name: 'Grey wolf 2' } })]
    const left = leftNamer({ journal })
    const named = memberNamer(system, [], 'en', t, undefined, undefined, [], left)
    expect(named('characters.grey-wolf-2.values.health')).toBe('Grey wolf 2: Health')
    expect(named('characters.grey-wolf.values.health')).toBe('Grey wolf: Health')
    const told = conditionTeller(system, { journal }, 'en')
    expect(told('characters.grey-wolf-2.conditions.down', true)).toBe('Grey wolf 2 falls')
  })

  it('and a blocked way says where, its stop kept for the detail', () => {
    const blocked = entry(0, 'ROUTE_BLOCKED', { data: { from: '1,0', to: '2,0' } })
    const context = {
      t,
      startDay: 1,
      hexLabel: (h: string) => `Cell ${h}`,
      nameOf: (id: string) => id,
    }
    expect(entryText(blocked, context)).toMatch(/^The way on to Cell 2,0 is blocked/)
    const stop = entry(0, 'TRAVEL_STOPPED', { data: { reason: 'blocked' } })
    expect(entryLevel(stop)).toBe('detail')
    expect(entryLevel(entry(0, 'LIMIT_REACHED', { data: { limit: 'max' } }))).toBe('detail')
    expect(entryLevel(entry(0, 'LIMIT_REACHED', { data: { limit: 'min' } }))).toBe('mechanics')
  })
})

describe('an item held unknown, told', () => {
  const t = translator(() => 'en')
  const { registry } = loadPacks([...corePack(), ...greyMarchesPack()])
  const system = travelSystems(registry).systems.find((s) => s.id === 'grey-marches')!
  const kael = {
    id: 'kael',
    name: 'Kael',
    sheet: 'grey-marches/companion',
    items: [{ key: 'cordial', id: 'cordial', count: 1, fields: {}, unknown: true }],
  } as unknown as CharacterState
  const context = {
    t,
    startDay: 1,
    hexLabel: (h: string) => h,
    nameOf: (id: string) => id,
    memberName: memberNamer(system, [kael], 'en', t),
  }

  it('by what it looks like while unknown, by what it is once known, and as it is identified', () => {
    // Held unknown (the path says so): never by its own name.
    expect(context.memberName('characters.kael.items.cordial.unknown')).toBe(
      'Kael: A stoppered flask',
    )
    expect(context.memberName('party.items.cordial.unknown')).toBe('A stoppered flask')
    // Known, or read as known: by what it is, whatever the one held is.
    expect(context.memberName('characters.kael.items.cordial')).toBe(
      "Kael: The hedge-witches' cordial",
    )
    expect(
      entryText(
        entry(0, 'ITEM_IDENTIFIED', { data: { path: 'characters.kael.items.cordial', count: 1 } }),
        context,
      ),
    ).toBe("Kael: A stoppered flask turns out to be The hedge-witches' cordial")
  })
})

describe('why, of a list', () => {
  const t = translator(() => 'en')
  const why = (pair: Record<string, unknown>) =>
    failedText([pair] as unknown as Parameters<typeof failedText>[0], { t })

  it('says what a list lacks or has, never "is nothing, not ferry"', () => {
    expect(why({ path: 'place.tags', op: 'eq', value: [], asked: 'ferry' })).toBe(
      'the place isn’t tagged ferry',
    )
    expect(why({ path: 'place.tags', op: 'eq', value: undefined, asked: 'ferry' })).toBe(
      'the place isn’t tagged ferry',
    )
    expect(why({ path: 'time.tags', op: 'in', value: ['day'], asked: ['dusk', 'night'] })).toBe(
      'it isn’t dusk or night now',
    )
    // Under an `unless`: what it has that stops it, alone.
    expect(
      why({
        path: 'place.tags',
        op: 'in',
        value: ['ford', 'settled'],
        asked: ['settled', 'x'],
        negated: true,
      }),
    ).toBe('the place is tagged settled')
    expect(why({ path: 'trip.connections', op: 'not', value: ['road'], asked: 'road' })).toBe(
      'the way taken is road',
    )
    // Another list: what's among it.
    expect(why({ path: 'party.tags', op: 'eq', value: ['mounted'], asked: 'boat' })).toBe(
      'boat isn’t among `party.tags`',
    )
  })
})
