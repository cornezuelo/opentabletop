import 'fake-indexeddb/auto'
import { characterFacts } from '@open-tabletop/character-engine'
import type { HexKey } from '@open-tabletop/hex'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { dialog, toasts } from '@open-tabletop/ui-kit'
import { exampleMaps } from '../io/examples'
import { parseMapFile } from '../io/otd'
import { createMap, deserializeMap, serializeMap } from '@open-tabletop/map'
import { editor } from '../store/editor.svelte'
import { t } from '../i18n/index.svelte'
import { bundleToMap, mapToBundle } from '../io/otd'
import { createCampaign, factionsOn } from '@open-tabletop/campaign'
import {
  addEntry,
  applyResult,
  newMember,
  partyOf,
  refreshParty,
  shownAt,
  tripAvailability,
  tripFacts,
  waitingForRoom,
  type SessionState,
} from '@open-tabletop/session'
import { mapWorld } from '@open-tabletop/map'
import { campaignLog, readJournal, type JournalMoment } from '@open-tabletop/journal'
import { logLonelog, shownLog } from '@open-tabletop/journal-ui'
import { deleteJournal, getJournalEntry } from '@open-tabletop/storage'
import { journalByDay } from '@open-tabletop/travel-ui'
import { applyCharacter, lookupItems, shownAgainst, toneOf } from '@open-tabletop/character-engine'
import { entryText, memberNamer, translator } from '@open-tabletop/travel-ui'
import {
  clickHex,
  editSession,
  shareSession,
  partyLocation,
  restartRules,
  sessionOf,
  setMode,
  step,
} from './play'
import {
  advanceWorld,
  setWorldDate,
  startWorld,
  stopMessage,
  worldAct,
  worldCalendar,
  worldTurnNow,
  answerWorld,
  applyWorldEffects,
  bringClocks,
  worldWaiting,
  missingClocks,
  stopWorld,
} from './world.svelte'
import { bringFactions, paintTerritory, removeFactions } from './factions'
import { currentTool } from '../tools/tools'
import { connectionsNow } from './connections'
import { oracleUi, rollContext } from './oracle'
import { drawnTokens } from './present'
import { activeSystem, mapPacks, mapSystemId, playSystems } from './systems'
import { library } from './packs'

/** The maps the bundled systems bring (`maps:` in their `kind: system`). */
const EXAMPLE_MAPS = exampleMaps()

/** The party's rations: the Company's stores and its companions' together. */
const food = (s: SessionState) =>
  [s.party, ...(s.members ?? [])]
    .flatMap((c) => c?.items ?? [])
    .filter((i) => i.id === 'ration')
    .reduce((n, i) => n + i.count, 0)
/** How many rations a character carries. */
const rations = (c: { items?: { id: string; count: number }[] }) =>
  (c.items ?? []).filter((i) => i.id === 'ration').reduce((n, i) => n + i.count, 0)

describe('playing on the map', () => {
  it('simple: the party jumps to the hex clicked, leaving a trail', () => {
    editor.load(createMap())
    setMode('simple')
    clickHex('1,1')
    clickHex('2,2')
    expect(partyLocation()).toBe('2,2')
    expect(editor.map.play?.trail).toEqual(['1,1', '2,2'])
  })

  it('with rules: a placed party starts its trip where it stands, heading for the hex', () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
    expect(partyLocation()).toBe('5,7')
    clickHex('7,7')
    const session = sessionOf(editor.map.play!)
    expect(session?.travel.location).toBe('5,7')
    expect(session?.travel.destination).toBe('7,7')
    expect(editor.map.play?.rules?.system).toBe('grey-marches')
  })

  it('a map that chooses no system plays Core’s Generic rules, its day named by parts', () => {
    editor.load(createMap())
    setMode('rules')
    clickHex('1,1')
    clickHex('4,1')
    expect(mapSystemId()).toBe('core')
    const session = sessionOf(editor.map.play!)!
    expect(editor.map.play?.rules?.system).toBe('core')
    const calendar = activeSystem().calendar!
    expect(calendar.describe(session.travel.time)).toMatchObject({
      hour: 6,
      divisions: { part: 'morning' },
    })
    step({ type: 'action', id: 'march', with: { until: 'destination' } })
    const after = sessionOf(editor.map.play!)!
    expect(after.travel.location).not.toBe('1,1')
    expect(after.journal.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'march')).toBe(
      true,
    )
    // Its characters are Core's sheets, named by its pack.
    expect(activeSystem().sheet?.def.values.health.name).toMatchObject({
      en: 'Health',
      es: 'Salud',
    })
  })

  it('a system without travel rules plays no trips on the map', () => {
    library.addPack({
      root: 'still',
      origin: 'user',
      files: [
        {
          path: 'pack.yaml',
          content: 'id: still\nname: Still\nversion: 0.1.0\nlocale: en\nformat: 15\n',
        },
        { path: 'system.yaml', content: 'kind: system\nname: Still\n' },
      ],
    })
    editor.load(createMap())
    editor.setCampaignSetup({ system: 'still' })
    setMode('rules')
    clickHex('1,1')
    clickHex('3,1')
    expect(sessionOf(editor.map.play!)).toBeNull()
    library.removePack('still')
  })

  it('a campaign chooses its system and the packs it adds (the example: the Grey Marches alone)', () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
    expect(editor.setup.system).toBe('grey-marches')
    expect(editor.setup.packs).toEqual([])
    expect(editor.map.meta).not.toHaveProperty('system')
    // The system brings its own pack and Core; nothing else is shown.
    expect(mapPacks()).toEqual(['grey-marches', 'core'])
    expect(oracleUi.showsPack('grey-marches')).toBe(true)
    expect(oracleUi.showsPack('core')).toBe(true)
    expect(oracleUi.showsPack('kal-arath')).toBe(false)
    // Every system can be chosen, whatever the packs.
    expect(playSystems().map((s) => s.id)).toEqual(expect.arrayContaining(['core', 'grey-marches']))
    // Back to every pack: the campaign's (outside the undo history), and saved in the file.
    editor.setCampaignSetup({ packs: undefined })
    expect(oracleUi.showsPack('kal-arath')).toBe(true)
    expect(editor.canUndo).toBe(false)
    expect(mapToBundle(editor.map, editor.campaign).campaign?.ext).not.toHaveProperty([
      'map',
      'packs',
    ])
    editor.setCampaignSetup({ packs: [] })
    // The Generic rules (Core's, the default: no key in the campaign) bring Core.
    editor.setCampaignSetup({ system: 'generic', packs: ['core'] })
    expect(editor.campaign).not.toHaveProperty('system')
    expect(mapPacks()).toEqual(['core'])
    expect(oracleUi.showsPack('grey-marches')).toBe(false)
    expect(mapToBundle(editor.map, editor.campaign).campaign).not.toHaveProperty('system')
    editor.setCampaignSetup({ system: 'grey-marches', packs: [] })
    // Saved in the file, with the campaign, and read back.
    const bundle = mapToBundle(editor.map, editor.campaign)
    expect(bundle.campaign).toMatchObject({ system: 'grey-marches' })
    expect(bundle.maps[0].ext).not.toHaveProperty(['map', 'system'])
    const back = bundleToMap(bundle)
    expect(back.campaign).toMatchObject({ system: 'grey-marches', packs: [] })
    expect(back.map.meta).not.toHaveProperty('system')
  })

  it('a new trip with no party on the map says to place it first (Ashford)', async () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'ashford1')!.json))
    setMode('rules')
    expect(partyLocation()).toBeUndefined()
    toasts.length = 0
    expect(await restartRules(mapSystemId(), 'spring')).toBe(true)
    expect(toasts.some((x) => x.message === t('play.placeFirst'))).toBe(true)
    // A click places the party, and the trip starts there.
    clickHex('5,5' as HexKey)
    expect(sessionOf(editor.map.play!)?.travel.location).toBeTruthy()
  })

  it('Start a trip from Play without rules starts it with rules, with or without the world clock (Ashford)', async () => {
    for (const world of [false, true]) {
      editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'ashford1')!.json))
      editor.mode = 'play'
      editor.tool = 'play'
      if (world) startWorld()
      // The party placed without rules, then Start a trip: the trip is shown, with rules.
      clickHex('15,6' as HexKey)
      expect(editor.map.play?.mode).toBe('simple')
      expect(await restartRules(mapSystemId(), 'spring')).toBe(true)
      expect(editor.map.play?.mode).toBe('rules')
      expect(sessionOf(editor.map.play!)?.travel.location).toBeTruthy()
    }
  })

  it("new trips play the campaign's system; a trip going on keeps its own until a new one", async () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
    clickHex('7,7')
    expect(editor.map.play?.rules?.system).toBe('grey-marches')
    startWorld()
    const marches = worldCalendar().describe(editor.campaign.world!.time)
    // The campaign changes system: the trip and the world's calendar stay the trip's.
    editor.setCampaignSetup({ system: 'generic' })
    expect(activeSystem().id).toBe('grey-marches')
    expect(worldCalendar().describe(editor.campaign.world!.time)).toEqual(marches)
    // A new trip (Play → New trip) plays the campaign's system, and so does the world.
    expect(await restartRules(mapSystemId(), 'spring')).toBe(true)
    expect(editor.map.play?.rules?.system).toBe('core')
    expect(activeSystem().id).toBe('core')
    expect(worldCalendar().describe(editor.campaign.world!.time)).not.toEqual(marches)
    // Choosing a system in Play is choosing the campaign's, as in Map settings (nothing else
    // is in this campaign, so it doesn't ask).
    expect(await restartRules('grey-marches', 'spring')).toBe(true)
    expect(editor.setup.system).toBe('grey-marches')
    expect(editor.map.play?.rules?.system).toBe('grey-marches')
  })

  it('the world clock reaches the trip: hand rolls and checks read its clocks and events', () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
    clickHex('7,7')
    startWorld()
    const start = editor.campaign.world!.time
    worldAct({ type: 'addClock', clock: { name: 'The Wyrm wakes', segments: 6, filled: 2 } })
    worldAct({ type: 'schedule', event: { name: 'Market day', at: start + 60 } })
    // A roll by hand sees what the trip's checks would: the moment, the trip, the world.
    expect(rollContext()).toMatchObject({
      tripDay: 1,
      visits: 1,
      clocks: { 'the-wyrm-wakes': 2 },
      events: ['market-day'],
      party: { mode: 'foot' },
    })
    expect(typeof rollContext().hour).toBe('number')
  })

  it('a trip hears a clock it fills: the Grey Marches’ Wyrm wakes as the lights fill it', () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
    startWorld()
    // Twenty days on, with the Ember Moon no longer full (its Hunt would come instead).
    worldAct({ type: 'advance', minutes: 20 * 1440 })
    clickHex('7,7')
    const wyrm = editor.campaign.world!.clocks.find((c) => c.ref === 'the-greywood-wyrm-wakes')!
    worldAct({ type: 'updateClock', id: wyrm.id, patch: { filled: 5 } })
    // A companion along (dread is theirs), camping at nightfall in a haunted hex of the
    // Greywood (danger 4): the night encounter is the haunted lights, which tick the clock.
    editSession((s) => {
      s.travel = { ...s.travel, location: '13,3', route: undefined, destination: undefined }
      s.members = [newMember(partyOf(activeSystem()), { id: 'kael', name: 'Kael' })]
      refreshParty(s, partyOf(activeSystem()))
      // The trip already saw the Wyrm stir (its omen as the clock reached 4): what holds now
      // is its memory, as for a trip saved before reactions.
      delete s.reactions
      return s
    })
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.5)
    try {
      step({ type: 'wait', until: sessionOf(editor.map.play!)!.travel.time + 16 * 60 })
      const session = () => sessionOf(editor.map.play!)!
      for (let i = 0; i < 6 && !session().travel.waiting; i++)
        for (const c of session().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
    } finally {
      random.mockRestore()
    }
    const session = sessionOf(editor.map.play!)!
    const lines = session.journal.map((e) => `${e.code} ${e.data?.action ?? e.data?.event ?? ''}`)
    // The lights filled the clock; the trip heard it: the Wyrm wakes action, by itself.
    expect(editor.campaign.world!.clocks.find((c) => c.id === wyrm.id)?.filled).toBe(6)
    expect(lines).toContain('SAID wyrm-wakes')
    // Inside the Greywood it stops the trip, saying so.
    expect(session.travel.waiting).toMatchObject({ action: 'wyrm-wakes' })
    // Dread from the lights and the haunted watch, and one more as the Wyrm wakes.
    expect(session.members![0].values.dread).toBe(3)
    // And their nerve a die lower: d8 → d6.
    expect(session.members![0].values.nerve).toBe(6)
  })

  it('a trip hears a clock filled by hand: at once here, on its next step if elsewhere', () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
    startWorld()
    worldAct({ type: 'advance', minutes: 20 * 1440 })
    clickHex('7,7')
    const session = () => sessionOf(editor.map.play!)!
    // In the Greywood, the trip going on in its campaign.
    editSession((s) => {
      s.travel = { ...s.travel, location: '13,3', route: undefined, destination: undefined }
      return s
    })
    step({ type: 'wait', until: session().travel.time + 10 })
    const wyrm = () =>
      editor.campaign.world!.clocks.find((c) => c.ref === 'the-greywood-wyrm-wakes')!
    // Filled by hand on the World panel: the trip hears it at once, told in its journal.
    worldAct({ type: 'tick', id: wyrm().id, segments: 6 - wyrm().filled })
    const said = (from = 0) =>
      session()
        .journal.slice(from)
        .map((e) => `${e.code} ${e.text ?? e.data?.action ?? ''}`)
    expect(said()).toContain('CLOCK_FILLED The Greywood Wyrm wakes')
    expect(said()).toContain('SAID wyrm-wakes')
    expect(session().travel.waiting).toMatchObject({ action: 'wyrm-wakes' })
    expect(editor.campaign.moments).toBeUndefined()
    // Filled in another app (the Campaign app) while the trip waits: heard on its next step,
    // before what it does.
    const before = session().journal.length
    editor.takeCampaign({
      ...editor.campaign,
      moments: [
        { clock: 'The Greywood Wyrm wakes', at: ['world.clocks.the-greywood-wyrm-wakes.full'] },
      ],
    })
    step({ type: 'resume' })
    const next = said(before)
    expect(next[0]).toBe('CLOCK_FILLED The Greywood Wyrm wakes')
    expect(next).toContain('SAID wyrm-wakes')
    expect(editor.campaign.moments).toBeUndefined()
    // Another trip going on: the map's doesn't take what's waiting for it.
    editor.setPlaying({ app: 'travel', id: 't1', name: 'To Keld' })
    worldAct({ type: 'updateClock', id: wyrm().id, patch: { filled: 0 } })
    worldAct({ type: 'tick', id: wyrm().id, segments: 6 })
    expect(editor.campaign.moments).toEqual([
      { clock: 'The Greywood Wyrm wakes', at: ['world.clocks.the-greywood-wyrm-wakes.full'] },
    ])
  })

  it('one trip at a time in a campaign: another that played last is paused first', async () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
    clickHex('7,7')
    startWorld()
    const session = () => sessionOf(editor.map.play!)!
    step({ type: 'wait', until: session().travel.time + 30 })
    // The map's trip is the one going on…
    expect(editor.campaign.playing).toMatchObject({ app: 'map', id: editor.map.meta.id })
    // …until a trip of Travel plays in the campaign, and moves its clock on a day.
    const travel = { app: 'travel', id: 't1', name: 'To Keld' }
    editor.setPlaying(travel)
    worldAct({ type: 'advance', minutes: 1440 })
    const world = editor.campaign.world!.time
    const before = session().travel.time
    // Playing here asks; no: nothing happens.
    step({ type: 'wait', until: before + 60 })
    expect(dialog.current?.message).toMatch(/“To Keld”/)
    dialog.current!.resolve('cancel')
    await Promise.resolve()
    expect(session().travel.time).toBe(before)
    expect(editor.campaign.playing).toEqual(travel)
    // Yes: the party lives the time that passed, then does what was asked.
    step({ type: 'wait', until: world + 60 })
    dialog.current!.resolve('ok')
    await vi.waitFor(() => expect(dialog.current?.title).toBe('Time has passed'))
    dialog.current!.resolve('live')
    await vi.waitFor(() => expect(session().travel.time).toBeGreaterThanOrEqual(world + 60))
    expect(editor.campaign.playing).toMatchObject({ app: 'map' })
  })

  it('a new trip here asks to pause the one going on elsewhere, so its party is drawn', async () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
    const travel = { app: 'travel', id: 't1', name: 'To Keld' }
    editor.setPlaying(travel)
    const party = () => drawnTokens().some((p) => p.token.kind === 'party')
    expect(party()).toBe(false)
    // No: no trip starts, and the other goes on.
    let asked = restartRules(editor.campaign.system!, 'spring')
    await vi.waitFor(() => expect(dialog.current?.message).toMatch(/“To Keld”/))
    dialog.current!.resolve('cancel')
    expect(await asked).toBe(false)
    expect(editor.campaign.playing).toEqual(travel)
    // Yes: the trip starts as the campaign's, its party where it is.
    asked = restartRules(editor.campaign.system!, 'spring')
    await vi.waitFor(() => expect(dialog.current?.message).toMatch(/“To Keld”/))
    dialog.current!.resolve('ok')
    expect(await asked).toBe(true)
    expect(editor.campaign.playing).toMatchObject({ app: 'map', id: editor.map.meta.id })
    expect(sessionOf(editor.map.play!)).toBeTruthy()
    expect(party()).toBe(true)
  })

  it('a clock moved on elsewhere: the party lives that time, or skips it as it was', async () => {
    // World turns roll with Math.random, and a reaction that waits for the player would stop
    // the trip before it asks.
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.5)
    onTestFinished(() => random.mockRestore())
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
    clickHex('7,7')
    startWorld()
    const session = () => sessionOf(editor.map.play!)!
    step({ type: 'wait', until: session().travel.time + 30 })
    /** The Campaign app moved the clock on, playing a world turn on the way. */
    const movedOn = (days: number) => {
      worldAct({ type: 'advance', minutes: days * 1440 })
      const time = editor.campaign.world!.time
      const told = { text: 'The Iron Clans march', time }
      const moments = [{ at: ['world.turn'], told }]
      editor.takeWorld({ campaign: { ...editor.campaign, moments } })
      return time
    }
    const codes = () => session().journal.map((e) => e.code)

    // Two seasons on. Not now: nothing moves.
    const later = movedOn(180)
    const was = session()
    step({ type: 'wait', until: later })
    expect(dialog.current?.message).toMatch(/gone on 180 day\(s\)/)
    expect(dialog.current?.message).not.toMatch(/eat/i)
    dialog.current!.resolve('cancel')
    await Promise.resolve()
    expect(session().travel.time).toBe(was.travel.time)
    expect(editor.campaign.moments).toHaveLength(1)

    // Skipped: on that date as it was, nothing lived; only how much later is told.
    step({ type: 'wait', until: later })
    dialog.current!.resolve('skip')
    await vi.waitFor(() => expect(session().travel.time).toBe(later))
    expect(session().stats).toEqual(was.stats)
    expect(session().travel.location).toBe(was.travel.location)
    expect(editor.campaign.moments).toBeUndefined()
    expect(codes()).toContain('TIME_SKIPPED')
    expect(codes()).not.toContain('WORLD_TURN')
    expect(codes().slice(was.journal.length)).toEqual(['TIME_SKIPPED'])

    // Lived: it waits until then, and the journal tells the turn at its time.
    const again = movedOn(1)
    step({ type: 'wait', until: again })
    dialog.current!.resolve('live')
    await vi.waitFor(() => expect(session().travel.time).toBe(again))
    expect(session().journal.find((e) => e.code === 'WORLD_TURN')).toMatchObject({
      text: 'The Iron Clans march',
      time: again,
    })
  })

  it('the world clock is saved in the file and follows a trip, telling what came due', () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
    startWorld()
    const start = editor.campaign.world!.time
    worldAct({ type: 'schedule', event: { name: 'The Iron Clans attack', at: start + 60 } })
    worldAct({ type: 'addClock', clock: { name: 'The Wyrm wakes', segments: 6, filled: 1 } })
    // In the file: clocks as OTD clocks, the rest as engine state; and back.
    const bundle = mapToBundle(editor.map, editor.campaign)
    // The system's own clocks come with the world clock (`ref`: their declared ids).
    expect(bundle.clocks).toEqual([
      expect.objectContaining({ ref: 'the-greywood-wyrm-wakes', segments: 6, filled: 1 }),
      expect.objectContaining({ ref: 'the-iron-clans-march', segments: 6, filled: 1 }),
      expect.objectContaining({ ref: 'fort-keld-mutinies', segments: 8, filled: 3 }),
      expect.objectContaining({ type: 'clock', name: 'The Wyrm wakes', segments: 6, filled: 1 }),
    ])
    expect(bundle.state.world).toMatchObject({
      time: start,
      events: [{ name: 'The Iron Clans attack' }],
    })
    const back = bundleToMap(JSON.parse(JSON.stringify(bundle)))
    expect(back.campaign.world).toEqual(editor.campaign.world)
    // A trip starts at the world's time, and its time passing brings the attack (not
    // `travel`: a storm could keep the party in, and rolls here aren't seeded).
    clickHex('7,7')
    const session = sessionOf(editor.map.play!)!
    expect(session.travel.time).toBe(start)
    step({ type: 'advanceTime', minutes: 120 })
    expect(editor.campaign.world!.time).toBe(sessionOf(editor.map.play!)!.travel.time)
    expect(sessionOf(editor.map.play!)!.journal.some((e) => e.code === 'WORLD_EVENT')).toBe(true)
  })

  describe('playing with the world clock', () => {
    const grey = () =>
      editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
    const trip = () => sessionOf(editor.map.play!)!
    // The Oracle rolls with Math.random: a fixed sequence makes every run the same.
    beforeEach(() => {
      let seed = 42
      vi.spyOn(Math, 'random').mockImplementation(() => {
        seed = (seed * 1103515245 + 12345) % 2147483648
        return seed / 2147483648
      })
      toasts.length = 0
    })
    afterEach(() => {
      vi.restoreAllMocks()
      dialog.current?.resolve(null)
    })
    /** Moves the world on, answering the question it asks (if any); returns the question. */
    async function advance(
      how: Parameters<typeof advanceWorld>[0],
      answer: 'ok' | 'cancel' = 'ok',
    ) {
      const done = advanceWorld(how)
      const asked = dialog.current?.message
      dialog.current?.resolve(answer)
      await done
      return asked
    }
    /** Without a route: clicking the party's own hex makes it the destination. */
    const noRoute = () => {
      clickHex(partyLocation() as HexKey)
      expect(trip().travel.route?.length ?? 0).toBeLessThan(2)
    }

    it('waiting at the journey’s end, day after day: one arrival, and each day once', async () => {
      grey()
      startWorld()
      clickHex('5,7')
      clickHex('6,7')
      vi.spyOn(Math, 'random').mockReturnValue(0.5)
      await advance({ minutes: 6 * 1440 })
      const journal = trip().journal
      const arrivals = journal.filter((e) => e.code === 'DESTINATION_REACHED')
      expect(arrivals).toHaveLength(1)
      // Stamped when the party got there, not when the step that brought it ended.
      expect(arrivals[0]!.time).toBe(
        journal.find((e) => e.code === 'PLACE_ENTERED' && e.data?.place === '6,7')?.time,
      )
      const days = journalByDay(journal, trip().travel.firstDay ?? 0, worldCalendar()).map(
        (d) => d.day,
      )
      expect(new Set(days).size).toBe(days.length)
      expect(days.length).toBeGreaterThan(3)
    })

    it('the Grey Marches’ calendar divides the day: the clock waits until a part of it', async () => {
      grey()
      startWorld()
      const calendar = worldCalendar()
      expect(calendar.divisions?.map((d) => d.id)).toEqual(['part', 'watch'])
      const at = (time: number) => calendar.describe(time)
      const day = at(editor.campaign.world!.time).day
      // Without a trip, the world alone: to the evening, then to the next watch.
      await advance({ until: { part: 'part.evening' } })
      expect(editor.campaign.world!.time).toBe(calendar.at(day, '18:00'))
      expect(at(editor.campaign.world!.time)).toMatchObject({
        divisions: { part: 'evening' },
        tags: [],
      })
      // No watch by day: the Marches keep them only at night.
      expect(at(editor.campaign.world!.time).watch).toBeUndefined()
      await advance({ until: { part: 'watch' } })
      expect(at(editor.campaign.world!.time)).toMatchObject({
        hour: 20,
        watch: 'first',
        divisions: { part: 'night', watch: 'first' },
        tags: ['dark'],
      })
      // During a trip, hand rolls see the part of the day, its tags and when parts start.
      clickHex('5,7')
      expect(rollContext()).toMatchObject({
        part: 'night',
        watch: 'first',
        time: { part: 'night', watch: 'first', tags: ['dark'] },
        system: { part: { morning: 6, night: 20 }, watch: { middle: 23 } },
      })
      // A part the calendar doesn't have: nothing moves.
      const now = editor.campaign.world!.time
      await advance({ until: { part: 'part.supper' } })
      expect(editor.campaign.world!.time).toBe(now)
    })

    it('moving the world on a day with a route planned asks, then travels along it', async () => {
      grey()
      startWorld()
      clickHex('7,7')
      const start = editor.campaign.world!.time
      const asked = await advance({ until: 'next-day' })
      expect(asked).toContain('0808')
      expect(asked).toMatch(/travel on/i)
      const after = trip()
      expect(after.journal.some((e) => e.code === 'PLACE_ENTERED')).toBe(true)
      expect(partyLocation()).not.toBe('5,7')
      expect(after.travel.time).toBeGreaterThan(start)
      expect(editor.campaign.world!.time).toBe(after.travel.time)
    })

    it('day after day, the party reaches its destination; one time for both all along', async () => {
      grey()
      startWorld()
      clickHex('7,7')
      for (let day = 0; day < 10 && partyLocation() !== '7,7'; day++) {
        await advance({ until: 'next-day' })
        // Whatever stopped it (a check waiting for the player), the player goes on.
        for (const c of trip().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
        expect(editor.campaign.world!.time).toBe(trip().travel.time)
      }
      expect(partyLocation()).toBe('7,7')
      expect(trip().journal.some((e) => e.code === 'DESTINATION_REACHED')).toBe(true)
      // Said at the bottom too.
      expect(toasts.some((x) => /reached its destination/.test(x.message))).toBe(true)
      // Once there, moving on waits there.
      await advance({ until: 'next-day' })
      expect(partyLocation()).toBe('7,7')
      expect(editor.campaign.world!.time).toBe(trip().travel.time)
    })

    it('an omen is drawn at each dawn on the road, its cards out until the deck runs out', async () => {
      grey()
      startWorld()
      const omensSoFar = () =>
        trip().journal.filter((e) => e.code === 'ORACLE_RESULT' && e.data?.event === 'OMENS')
      /** Travels to a hex, day after day, the player going on past whatever waits for them. */
      async function travelTo(hex: HexKey) {
        clickHex(hex)
        for (let day = 0; day < 15 && partyLocation() !== hex; day++) {
          await advance({ until: 'next-day' })
          for (const c of trip().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
        }
        expect(partyLocation()).toBe(hex)
      }
      await travelTo('7,7')
      // Once there, the next dawn draws none.
      const there = omensSoFar().length
      await advance({ until: 'next-day' })
      expect(omensSoFar()).toHaveLength(there)
      // Then far east, several days on the road.
      await travelTo('13,7')
      const journal = trip().journal
      const omens = omensSoFar()
      const dawns = journal.filter(
        (e) => e.code === 'MOMENT_REACHED' && e.data?.at === 'time.part.morning',
      )
      // One a dawn while on the road, each named by the check, said in the journal.
      expect(omens.length).toBeGreaterThan(1)
      expect(omens.length).toBeLessThan(dawns.length)
      for (const omen of omens) {
        expect(dawns.some((d) => d.time === omen.time)).toBe(true)
        expect(omen.text).toBeTruthy()
      }
      // The deck draws without putting back (11 cards, copies counted), its draws kept in
      // the campaign's Oracle, shared with draws by hand.
      const deck = editor.campaign.oracle?.state.decks['grey-marches/omens']
      expect(omens.length).toBeLessThan(11)
      expect(deck?.discard).toHaveLength(omens.length)
      expect((deck?.draw.length ?? 0) + (deck?.discard.length ?? 0)).toBe(11)
    })

    it('the trip’s moments reach the campaign’s journal, told in every language', async () => {
      grey()
      // What trips played before in this campaign (the tests above) is left out.
      await deleteJournal(editor.campaign.id)
      startWorld()
      clickHex('7,7')
      for (let day = 0; day < 10 && partyLocation() !== '7,7'; day++) {
        await advance({ until: 'next-day' })
        for (const c of trip().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
      }
      const journal = trip().journal
      const reached = journal.find((e) => e.code === 'DESTINATION_REACHED')!
      expect(reached).toBeDefined()
      const kept = await vi.waitFor(async () => {
        const entry = await getJournalEntry(editor.campaign.id)
        const read = entry && readJournal(entry.json)
        // This trip's moments (a test above may still be writing its own).
        const moments = (read?.items ?? []).filter(
          (i): i is JournalMoment => i.kind === 'moment' && i.entries[0]!.at >= journal[0]!.at,
        )
        if (!moments.some((m) => m.entries.some((e) => e.id === reached.id)))
          throw new Error('not copied yet')
        return moments
      })
      // Each moment once, from this map, told in English and Spanish.
      const ids = kept.flatMap((m) => m.entries.map((e) => e.id))
      expect(new Set(ids).size).toBe(ids.length)
      for (const moment of kept) {
        expect(moment.from).toMatchObject({ app: 'map', id: editor.map.meta.id })
        expect(moment.told.en?.title).toBeTruthy()
        expect(moment.told.es?.title).toBeTruthy()
      }
      const told = kept.find((m) => m.entries.some((e) => e.id === reached.id))!
      expect(told.told.en!.lines.some((l) => /reach/i.test(l.text))).toBe(true)
      // What came due in the world and hand rolls stay where they're kept, not copied.
      expect(
        kept.every((m) => m.entries[0]!.beat !== undefined || m.entries[0]!.source === 'user'),
      ).toBe(true)
      // The timeline keeps the world only: nothing of the trip.
      expect(editor.campaign.world!.timeline.some((e) => e.data?.trip)).toBe(false)
      // Exported in Lonelog: the march as actions, its tables' results with their dice.
      const words = { locale: 'en', calendar: worldCalendar(), nameOf: (id: string) => id }
      const journalNow = readJournal((await getJournalEntry(editor.campaign.id))!.json)!
      const log = campaignLog({ ...journalNow, items: kept }, editor.campaign.world!.timeline)
      const lonelog = logLonelog(
        shownLog(log, { level: 'mechanics' }, words),
        'Marches',
        words,
        'mechanics',
      )
      expect(lonelog).toMatch(/^@ .+/m)
      expect(lonelog).toMatch(/^(tbl|d): .+ \d*d\d+[^=\s]*=\d+.* -> .+/m)
      expect(lonelog).toMatch(/^=> .*reach/im)
      expect(lonelog).not.toMatch(/undefined|\[object|NaN/)
    })

    it('the journal keeps everything behind: dice, rows, weather, skipped checks, changes', async () => {
      grey()
      startWorld()
      clickHex('7,7')
      for (let day = 0; day < 10 && partyLocation() !== '7,7'; day++) {
        await advance({ until: 'next-day' })
        for (const c of trip().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
      }
      const journal = trip().journal
      const of = (code: string) => journal.filter((e) => e.code === code)
      // Each roll on a table, with its dice and the row it chose.
      expect(of('ROLLED').length).toBeGreaterThan(0)
      for (const rolled of of('ROLLED')) {
        const rolls = rolled.data?.rolls as { source: string; dice: string[]; entry?: string }[]
        expect(rolls[0].source).toMatch(/^grey-marches\//)
        // A deck draws a card, with no dice: the card drawn (the omens at dawn).
        if (rolls[0].source === 'grey-marches/omens') expect(rolls[0].entry).toBeTruthy()
        else expect(rolls.some((r) => r.dice.some((d) => / → -?\d+ /.test(d)))).toBe(true)
      }
      // Each ORACLE_RESULT of a table has its roll just before it.
      for (const result of of('ORACLE_RESULT').filter((e) => e.data?.table)) {
        const before = journal[journal.indexOf(result) - 1]
        expect(before.code).toBe('ROLLED')
        expect(before.data?.check).toBe(result.data?.event)
      }
      // The weather, how it was chosen; the moments; checks that didn't come up, and why.
      expect(of('WEATHER_ROLLED')[0].data).toMatchObject({ weather: expect.any(String) })
      expect(of('MOMENT_REACHED').map((e) => e.data?.at)).toContain('trip.place-enter')
      const skipped = of('CHECK_SKIPPED')
      expect(skipped.length).toBeGreaterThan(0)
      expect(skipped.every((e) => (e.data?.failed as unknown[]).length > 0)).toBe(true)
      // Each value before and after: the rations eaten, from the Company's stores.
      const eaten = of('CHANGED').find((e) => e.data?.path === 'party.items.ration')
      expect(eaten?.data).toMatchObject({ from: expect.any(Number), to: expect.any(Number) })
      expect(eaten!.data!.to).not.toBe(eaten!.data!.from)
      // The journal as it always was (the story and the rules) holds none of it.
      expect(
        journal.filter((e) => shownAt(e, { level: 'mechanics' })).map((e) => e.code),
      ).not.toContain('ROLLED')
      // Each line says something in words.
      const t = translator(() => 'en')
      const context = { t, startDay: 1, hexLabel: (h: string) => h, nameOf: (id: string) => id }
      for (const e of journal) {
        const text = entryText(e, context)
        expect(text).not.toBe(e.code)
        expect(text).not.toMatch(/undefined|NaN|\[object/)
      }
    })

    it('saying no to the question leaves the trip and the world as they were', async () => {
      grey()
      startWorld()
      clickHex('7,7')
      const before = structuredClone(trip())
      const time = editor.campaign.world!.time
      expect(await advance({ until: 'next-day' }, 'cancel')).toBeTruthy()
      expect(trip()).toEqual(before)
      expect(editor.campaign.world!.time).toBe(time)
    })

    it('paused on a check, nothing moves the trip on until Continue', { timeout: 120000 }, () => {
      grey()
      clickHex('4,2')
      // March on (hex by hex, past whatever else comes up) until the Grey Stones' landmark pauses it.
      for (let i = 0; i < 200 && !landmark(); i++) {
        for (const c of trip().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
        const before = trip().travel.time
        step({ type: 'travel', until: 'place' })
        // The day's march is done: wait for the next day, as the player would.
        if (trip().travel.time === before && !trip().travel.pendingChecks.length)
          step({ type: 'wait', until: before + 18 * 60 })
      }
      expect(landmark()).toBeTruthy()
      const paused = structuredClone(trip().travel)
      const why = tripAvailability({ system: activeSystem(), world: mapWorld(editor.map) }, trip())
      expect(why.travel).toEqual({ pending: 'LANDMARK_CHECK_REQUIRED' })
      expect(why.rest).toEqual({ pending: 'LANDMARK_CHECK_REQUIRED' })
      for (const order of [
        { type: 'action', id: 'rest' },
        { type: 'travel' },
        { type: 'wait', until: paused.time + 600 },
      ] as const)
        step(order)
      expect(trip().travel).toEqual(paused)
      // Continue: the trip moves again.
      step({ type: 'resolveCheck', id: landmark()!.id })
      expect(trip().travel.pendingChecks.some((c) => c.id === landmark()?.id)).toBe(false)
      step({ type: 'action', id: 'rest' })
      expect(trip().travel.time).toBeGreaterThan(paused.time)
    })
    const landmark = () =>
      trip().travel.pendingChecks.find((c) => c.event === 'LANDMARK_CHECK_REQUIRED')

    it('an hour with a route is an hour of marching, without asking', async () => {
      grey()
      startWorld()
      clickHex('7,7')
      const start = editor.campaign.world!.time
      const asked = await advance({ minutes: 60 })
      expect(asked).toBeUndefined()
      expect(trip().travel.time).toBe(start + 60)
      expect(editor.campaign.world!.time).toBe(start + 60)
      // It marched (an hour into its first hex, or on to it) unless something stopped it.
      const moved = trip().travel.progress > 0 || partyLocation() !== '5,7'
      const stopped = trip().travel.pendingChecks.length > 0
      expect(moved || stopped).toBe(true)
    })

    it('without a route, the party waits where it is, eating, and asks before a day passes', async () => {
      grey()
      startWorld()
      clickHex('7,7')
      noRoute()
      const before = food(trip())
      const asked = await advance({ until: 'next-day' })
      expect(asked).toMatch(/wait here/i)
      const after = trip()
      expect(partyLocation()).toBe('5,7')
      expect(after.journal.some((e) => e.code === 'WAIT')).toBe(true)
      expect(after.journal.some((e) => e.code === 'PLACE_ENTERED')).toBe(false)
      expect(food(after)).toBeLessThan(before)
      expect(editor.campaign.world!.time).toBe(after.travel.time)
    })

    it('an hour waited is an hour for both; without a trip only the world moves', async () => {
      grey()
      startWorld()
      const start = editor.campaign.world!.time
      await advance({ minutes: 60 })
      expect(editor.campaign.world!.time).toBe(start + 60)
      clickHex('7,7')
      noRoute()
      expect(trip().travel.time).toBe(start + 60)
      await advance({ minutes: 60 })
      expect(trip().travel.time).toBe(start + 120)
      expect(editor.campaign.world!.time).toBe(start + 120)
    })

    it('a clock started during a trip starts at the trip’s time', () => {
      grey()
      clickHex('7,7')
      step({ type: 'advanceTime', minutes: 90 })
      startWorld()
      expect(editor.campaign.world!.time).toBe(trip().travel.time)
    })

    it('says at the bottom why the trip stopped early, and when it arrived', () => {
      grey()
      clickHex('7,7')
      const base = trip()
      const at = (extra: Partial<typeof base.travel>, journal = base.journal) =>
        ({ ...base, travel: { ...base.travel, time: 0, ...extra }, journal }) as typeof base
      const check = { id: 'c1', event: 'ENCOUNTER_CHECK_REQUIRED', context: {} }
      expect(stopMessage(at({ pendingChecks: [check] }), 0, 100)?.text).toMatch(/needs you/)
      const blocked = [
        ...base.journal,
        { id: 'x', at: '', time: 0, source: 'travel', code: 'ROUTE_BLOCKED', data: {} },
      ] as typeof base.journal
      expect(stopMessage(at({}, blocked), base.journal.length, 100)?.text).toMatch(/blocked/)
      const arrived = [
        ...base.journal,
        { id: 'y', at: '', time: 0, source: 'travel', code: 'DESTINATION_REACHED', data: {} },
      ] as typeof base.journal
      expect(stopMessage(at({ time: 100 }, arrived), base.journal.length, 100)?.text).toMatch(
        /reached/,
      )
      // Reaching the moment with nothing to say says nothing.
      expect(stopMessage(at({ time: 100 }), base.journal.length, 100)).toBeUndefined()
    })
  })
})

describe('the world clock’s dates', () => {
  // The Oracle rolls with Math.random: a fixed sequence makes every run the same.
  beforeEach(() => {
    let seed = 7
    vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    dialog.current?.resolve(null)
  })
  const grey = () =>
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
  const calendar = () => worldCalendar() as import('@open-tabletop/time').DataCalendar
  /** Sets the date, answering the question it asks (if any). */
  async function setDate(time: number, answer: 'ok' | 'cancel' = 'ok') {
    const done = setWorldDate(time)
    const asked = dialog.current?.message
    dialog.current?.resolve(answer)
    await done
    return asked
  }

  it('starts on the date chosen, in the system’s calendar', () => {
    grey()
    editor.setWorld(undefined)
    editor.map.play = undefined
    const midsummer = calendar().at(
      calendar().dayOf({ year: 412, month: 'highsun', day: 15 })!,
      '06:00',
    )
    startWorld(midsummer)
    const parts = calendar().describe(editor.campaign.world!.time)
    expect(parts).toMatchObject({ year: 412, month: { id: 'highsun', day: 15 }, hour: 6 })
    expect(parts.holidays.map((h) => h.id)).toEqual(['midsummer'])
  })

  it('goes forward like moving time on, and back only after asking, without a trip', async () => {
    grey()
    editor.map.play = undefined
    startWorld(calendar().at(1, '06:00'))
    const start = editor.campaign.world!.time
    worldAct({ type: 'schedule', event: { id: 'fair', name: 'The fair', at: start + 1440 } })
    await setDate(start + 3 * 1440)
    expect(editor.campaign.world!.time).toBe(start + 3 * 1440)
    expect(editor.campaign.world!.timeline.some((e) => e.code === 'EVENT')).toBe(true)
    // Back: asked first; saying no changes nothing.
    expect(await setDate(start, 'cancel')).toMatch(/back/i)
    expect(editor.campaign.world!.time).toBe(start + 3 * 1440)
    await setDate(start)
    expect(editor.campaign.world!.time).toBe(start)
    expect(editor.campaign.world!.timeline.at(-1)?.code).toBe('REWOUND')
  })

  it('the example map’s market day (an event by its id) lets the party trade in Ashford', async () => {
    // The example map comes with its world clock running, and its events.
    grey()
    clickHex('5,7')
    const fair = editor.campaign.world!.events.find((e) => e.id === 'market-day')!
    expect(fair.description).toBeTruthy()
    const traded = () =>
      sessionOf(editor.map.play!)!.journal.some(
        (e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'market',
      )
    // Day 1 is no market day: nothing to trade.
    step({ type: 'action', id: 'market' })
    expect(traded()).toBe(false)
    // On the event's day (not a Marketday of the calendar), the party trades.
    await setDate(fair.at + 60)
    expect(calendar().describe(editor.campaign.world!.time).weekday?.id).not.toBe('marketday')
    step({ type: 'action', id: 'market' })
    expect(traded()).toBe(true)
  })

  it('never goes back while a trip is going on', async () => {
    grey()
    startWorld()
    clickHex('5,7')
    const now = editor.campaign.world!.time
    toasts.length = 0
    await setDate(now - 60)
    expect(editor.campaign.world!.time).toBe(now)
    expect(toasts.at(-1)?.kind).toBe('error')
  })
})

describe('the Company: a party made of characters', () => {
  const grey = () =>
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
  const trip = () => sessionOf(editor.map.play!)!
  const member = (id: string) => trip().members!.find((m) => m.id === id)!
  beforeEach(() => {
    let seed = 7
    vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    })
  })
  afterEach(() => vi.restoreAllMocks())

  it('the example map brings it, and its trip starts with it', () => {
    grey()
    // Before the trip, the company waits on the map.
    expect(editor.map.play?.rules?.members?.map((m) => m.id)).toEqual(['kael', 'mara', 'tobin'])
    clickHex('7,7')
    expect(trip().members?.map((m) => m.name)).toEqual(['Kael', 'Mara', 'Old Tobin'])
    // The party's stats are theirs: the best, the worst, how many they are.
    expect(trip().stats).toMatchObject({
      survival: 3, // Kael's
      charisma: 2, // Mara's
      navigation: 2, // Kael's Pathfinding
      stealth: 0, // Old Tobin, the clumsiest
      mouths: 3,
      wounded: 0,
    })
    // The food is what they carry, 3 + 2 + 3 rations, and the Company's six in its stores.
    expect(trip().members!.map(rations)).toEqual([3, 2, 3])
    expect(food(trip())).toBe(14)
    // Saved in the file as OTD characters of the party, and read back.
    const bundle = mapToBundle(editor.map, editor.campaign)
    expect(bundle.parties[0].members).toEqual(['kael', 'mara', 'tobin'])
    expect(bundle.characters.find((c) => c.id === 'tobin')).toMatchObject({
      kind: 'pc',
      stats: { survival: 2, maxHealth: 4 },
      ext: { character: { sheet: 'grey-marches/companion' } },
    })
    const back = sessionOf(bundleToMap(bundle).map.play!)!
    expect(back.members).toEqual(trip().members)
  })

  it('what holds by itself follows its values and the world: wounds, Terrified, Seasick', () => {
    grey()
    clickHex('7,7')
    const system = activeSystem()
    // Hurt and frightened (a table rolled by hand): wounds follow health, and a full dread
    // makes everyone Terrified, which no effect set.
    editSession((s) =>
      applyResult(
        s,
        { effects: { 'party.members.values.health': -2, 'party.members.values.dread': 6 } },
        system.bindings?.stats,
        partyOf(system),
      ),
    )
    // Their dread grown, each rolls their nerve against it (_Fear takes hold_).
    for (let i = 0; i < 5 && trip().travel.pendingChecks.length; i++)
      for (const c of trip().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
    const kael = member('kael')
    expect(kael.values.wounds).toBe(kael.values.maxHealth - kael.values.health)
    expect(kael.values.wounds).toBe(2)
    expect(kael.conditions).toHaveProperty('terrified')
    expect(tripAvailability({ system }, trip())['night-march']).toMatchObject({
      value: 'terrified',
    })
    // Neither is written by an effect: they stay as their rule says.
    editSession((s) =>
      applyResult(
        s,
        {
          effects: {
            'party.members.values.wounds': -2,
            'party.members.conditions.terrified': false,
          },
        },
        system.bindings?.stats,
        partyOf(system),
      ),
    )
    expect(member('kael').values.wounds).toBe(2)
    expect(member('kael').conditions).toHaveProperty('terrified')
    // The rite empties dread: Terrified lifts by itself.
    editSession((s) =>
      applyResult(
        s,
        { effects: { 'party.members.values.dread': '=0' } },
        system.bindings?.stats,
        partyOf(system),
      ),
    )
    expect(member('kael').conditions).not.toHaveProperty('terrified')
    // Mara of little nerve takes to a boat: Seasick, read from the world (`trip.mode`), set
    // as the trip changes and said in the journal; no forage while it lasts.
    editSession((s) => {
      s.members = s.members!.map((m) =>
        m.id === 'mara' ? { ...m, values: { ...m.values, nerve: 6 } } : m,
      )
      s.travel = { ...s.travel, mode: 'boat' }
      return s
    })
    expect(member('mara').conditions).toHaveProperty('seasick')
    expect(member('kael').conditions).not.toHaveProperty('seasick')
    expect(trip().journal.at(-1)).toMatchObject({
      code: 'CHANGED',
      data: { path: 'characters.mara.conditions.seasick', from: 0, to: 1 },
    })
    expect(tripAvailability({ system, world: mapWorld(editor.map) }, trip()).forage).toMatchObject({
      value: 'seasick',
      who: 'mara',
    })
    // Ashore, it passes.
    editSession((s) => ({ ...s, travel: { ...s.travel, mode: 'foot' } }))
    expect(member('mara').conditions).not.toHaveProperty('seasick')
  })

  it('what comes up as a condition turns true: a companion falls, the hirelings desert', () => {
    grey()
    clickHex('7,7')
    const system = activeSystem()
    // Mara's health to 0 by hand (her card): she falls, played with her acting, once.
    editSession((s) => {
      s.acting = 'kael'
      s.members = s.members!.map((m) =>
        m.id === 'mara' ? { ...m, values: { ...m.values, health: 0 } } : m,
      )
      return s
    })
    expect(member('mara').conditions).toHaveProperty('wounded')
    expect(member('mara').values.dread).toBe(1)
    // Her dread grown, she rolls her nerve against it (_Fear takes hold_), still acting.
    expect(trip().travel.pendingChecks.map((c) => c.event)).toEqual(['table.fear'])
    for (const c of trip().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
    expect(member('kael').conditions).not.toHaveProperty('wounded')
    expect(trip().acting).toBe('kael')
    const said = trip()
      .journal.filter((e) => e.code === 'SAID')
      .at(-1)
    expect(said?.data?.text).toMatchObject({ en: 'Mara falls, and has to be carried.' })
    // Still at 0: nothing again.
    const lines = trip().journal.length
    editSession((s) => ({ ...s }))
    expect(trip().journal.length).toBe(lines)
    // Hirelings hired, then morale to 0 (a table rolled by hand): they desert.
    editSession((s) =>
      applyResult(
        s,
        { effects: { 'party.values.hirelings': 2, 'party.values.morale': '=0' } },
        system.bindings?.stats,
        partyOf(system),
      ),
    )
    expect(trip().party!.values.hirelings).toBe(0)
    expect(trip().stats.hirelings).toBe(0)
  })

  it('a character who leaves the party is told in the journal, not in the campaign’s timeline', () => {
    grey()
    startWorld()
    clickHex('7,7')
    // As the trip panel takes one out: the members without them, and a line that says so.
    editSession((s) =>
      addEntry(
        { ...s, members: s.members!.filter((m) => m.id !== 'tobin') },
        { source: 'user', code: 'MEMBER_LEFT', data: { name: 'Old Tobin' } },
      ),
    )
    expect(trip().members?.map((m) => m.id)).toEqual(['kael', 'mara'])
    const left = trip().journal.at(-1)!
    expect(left.code).toBe('MEMBER_LEFT')
    expect(
      editor.campaign.world!.timeline.find((e) => e.text === 'Old Tobin leaves the party'),
    ).toBeUndefined()
  })

  it('the Company has a sheet of its own, whoever travels: shaken, it can’t force a march until it rests', () => {
    grey()
    clickHex('7,7')
    // Its morale, fatigue, hirelings and endurance are the party's stats.
    expect(trip().party).toMatchObject({
      sheet: 'grey-marches/company',
      values: { morale: 3, fatigue: 0, endurance: 10 },
    })
    expect(trip().stats).toMatchObject({ morale: 3, fatigue: 0, endurance: 10 })
    expect(tripAvailability({ system: activeSystem() }, trip())['forced-march']).toBeUndefined()
    // Lost in the dark (a table's effect on the party's own sheet): shaken.
    editSession((s) =>
      applyResult(
        s,
        { effects: { 'party.conditions.shaken': true, 'party.stats.morale': -1 } },
        activeSystem().bindings?.stats,
        partyOf(activeSystem()),
      ),
    )
    expect(trip().party!.conditions).toHaveProperty('shaken')
    expect(trip().party!.values.morale).toBe(2)
    expect(tripAvailability({ system: activeSystem() }, trip())['forced-march']).toMatchObject({
      value: 'shaken',
      who: 'party',
    })
    expect(rollContext()).toMatchObject({
      party: { values: { morale: 2 }, conditions: ['shaken'] },
    })
    // A rest clears it; the fatigue it eases is the sheet's, never below 0.
    step({ type: 'action', id: 'rest' })
    expect(trip().party!.conditions).not.toHaveProperty('shaken')
    expect(trip().party!.values.fatigue).toBe(0)
    // Characters leave and join: the Company stays.
    editSession((s) => ({ ...s, members: s.members!.slice(1) }))
    expect(trip().party!.values.morale).toBe(2)
    // Kept in the map file.
    const back = sessionOf(bundleToMap(mapToBundle(editor.map, editor.campaign)).map.play!)!
    expect(back.party).toEqual(trip().party)
  })

  it('who does the talking: the best, or whoever the player chooses; asked at every roll if wished', () => {
    grey()
    clickHex('7,7')
    expect(trip().stats.charisma).toBe(2) // Mara's, the best
    editSession((s) => ({ ...s, rolls: 'tobin' }))
    expect(rollContext()).toMatchObject({
      party: { stats: { charisma: member('tobin').values.charisma } },
    })
    // Asked at every roll: a check rolled on a table (foraging's) waits for the choice.
    editSession((s) => ({ ...s, askRolls: true }))
    step({ type: 'action', id: 'forage' })
    const asking = trip().asking ?? []
    expect(asking.length).toBeGreaterThan(0)
    expect(trip().journal.some((e) => e.code === 'CHECK_ASKS')).toBe(true)
    const results = trip().journal.filter((e) => e.code === 'ORACLE_RESULT').length
    step({ type: 'resolveCheck', id: asking[0] })
    expect(trip().journal.filter((e) => e.code === 'ORACLE_RESULT').length).toBe(results + 1)
    expect(trip().asking ?? []).not.toContain(asking[0])
    // Kept in the map file.
    const back = sessionOf(bundleToMap(mapToBundle(editor.map, editor.campaign)).map.play!)!
    expect(back).toMatchObject({ rolls: 'tobin', askRolls: true })
  })

  it('eats a ration per mouth from whoever carries most, and a fed night heals', () => {
    grey()
    clickHex('5,7')
    editSession((s) => {
      s.members![0].values.health = 1
      return s
    })
    step({ type: 'action', id: 'camp' })
    // Three mouths, from the Company's stores first: 6 → 3, the companions' untouched.
    expect(rations(trip().party!)).toBe(3)
    expect(trip().members!.map(rations)).toEqual([3, 2, 3])
    // With the stores empty, from whoever carries most: Kael 3 → 2, Old Tobin 3 → 2, then
    // Kael again (the first of equals).
    editSession((s) => {
      s.party!.items = []
      return s
    })
    step({ type: 'action', id: 'camp' })
    expect(trip().members!.map(rations)).toEqual([1, 2, 2])
    expect(food(trip())).toBe(5)
    // Two fed nights: everyone gets a point of health back each, within each one's maximum.
    expect(member('kael').values.health).toBe(3)
    expect(member('tobin').values.health).toBe(4)
  })

  it('asks who gives what the party eats, waiting until it is said, and journals it', () => {
    grey()
    clickHex('5,7')
    // The stores empty: the companions' rations are eaten (Kael 3, Mara 2, Old Tobin 3).
    editSession((s) => {
      s.party!.items = []
      s.askShare = true
      return s
    })
    step({ type: 'action', id: 'camp' })
    // The rule's share is done at once (Kael, Old Tobin, Kael), and the trip waits.
    expect(trip().members!.map(rations)).toEqual([1, 2, 2])
    expect(trip().sharing).toEqual([
      expect.objectContaining({ item: 'ration', delta: -3, moved: { kael: -2, tobin: -1 } }),
    ])
    const time = trip().travel.time
    step({ type: 'action', id: 'camp' })
    expect(trip().travel.time).toBe(time)
    // Kept in the map file while it waits.
    const back = sessionOf(bundleToMap(mapToBundle(editor.map, editor.campaign)).map.play!)!
    expect(back).toMatchObject({
      askShare: true,
      sharing: [expect.objectContaining({ delta: -3 })],
    })
    // Mara has only two: refused, nothing changes.
    shareSession({ mara: -3 })
    expect(trip().sharing).toHaveLength(1)
    // Old Tobin gives all three instead: Kael gets his two back.
    shareSession({ tobin: -3 })
    expect(trip().sharing).toBeUndefined()
    expect(trip().members!.map(rations)).toEqual([3, 2, 0])
    const line = trip().journal.findLast((e) => e.code === 'SHARED')!
    expect(line.data).toEqual({ path: 'party.items.ration', moved: { tobin: -3 } })
    const t = translator(() => 'en')
    const memberName = memberNamer(activeSystem(), trip().members, 'en', t, {}, trip().party)
    expect(
      entryText(line, {
        t,
        startDay: 1,
        hexLabel: (h: string) => h,
        nameOf: (id: string) => id,
        memberName,
      }),
    ).toBe('Ration, shared out: Old Tobin −3')
    // The trip goes on; kept as the rule says when the player only confirms it.
    step({ type: 'action', id: 'camp' })
    expect(trip().sharing).toHaveLength(1)
    const rule = trip().members!.map(rations)
    shareSession()
    expect(trip().members!.map(rations)).toEqual(rule)
    expect(trip().sharing).toBeUndefined()
  })

  it('carries its gear: a rope for the ford, torches burnt on a night march, what it weighs', () => {
    grey()
    clickHex('7,7')
    // The example map's companions come with their gear, and what's made of it follows.
    expect(member('kael').items!.map((i) => [i.id, i.place])).toEqual([
      ['rope', 'belt'],
      ['torch', 'hands'],
      ['ration', undefined],
    ])
    // Old Tobin: a mail shirt worn (2), a backpack (1) with a torch (1) and three rations
    // (3) in it.
    expect(member('tobin').values).toMatchObject({ load: 7, capacity: 10, armour: 2 })
    expect(trip().stats.roped).toBe(1)
    // A night march lights everyone's torch: an hour of each burns.
    editSession((s) => {
      s.travel.time = Math.floor(s.travel.time / 1440) * 1440 + 20 * 60 + 5
      return s
    })
    step({ type: 'action', id: 'night-march' })
    const uses = (id: string) => member(id).items!.find((i) => i.id === 'torch')!.fields.uses
    expect([uses('kael'), uses('mara'), uses('tobin')]).toEqual([2, 2, 2])
    // Burdened by the load: no night march nor forced march, said with whose condition it is.
    editSession((s) => {
      const tobin = s.members!.find((m) => m.id === 'tobin')!
      tobin.items!.push({ key: 'anvil', id: 'anvil', count: 9, fields: { slots: 1 } })
      return s
    })
    step({ type: 'wait', until: trip().travel.time + 1 })
    expect(member('tobin').conditions).toHaveProperty('burdened')
    expect(
      tripAvailability({ system: activeSystem(), world: mapWorld(editor.map) }, trip())[
        'forced-march'
      ],
    ).toMatchObject({ who: 'tobin' })
  })

  it('fills its places only to their room; the backpack takes more, and the load shows it', () => {
    grey()
    clickHex('7,7')
    const system = activeSystem()
    const give = (effects: Record<string, unknown>) =>
      editSession((s) => applyResult(s, { effects }, system.bindings?.stats, partyOf(system)))
    // Kael's hands hold a torch and his belt a rope: the Sword (2 slots, hand or belt) has no
    // room left in either, and the sheet's places take no more than their room.
    // The sheet asks (`full: ask`): it waits on his card in no place, and so does the trip.
    give({ 'characters.kael.items.sword-of-keld': 1 })
    const sword = () => member('kael').items!.find((i) => i.id === 'sword-of-keld')
    expect(sword()).toMatchObject({ loose: true })
    expect(sword()?.place).toBeUndefined()
    expect(waitingForRoom(trip())).toEqual(['kael'])
    const time = trip().travel.time
    step({ type: 'wait', until: time + 60 })
    expect(trip().travel.time).toBe(time)
    // Dropping the torch makes room: the Sword goes in his hands, by hand, and the trip goes on.
    const kael = (s: SessionState) => s.members!.find((m) => m.id === 'kael')!
    const act = (action: Parameters<typeof applyCharacter>[2]) =>
      editSession((s) => {
        s.members = s.members!.map((m) =>
          m.id === 'kael'
            ? applyCharacter(system.sheet!.def, m, action, { items: lookupItems(system.items!) })
                .state
            : m,
        )
        return s
      })
    act({ type: 'removeItem', key: kael(trip()).items!.find((i) => i.id === 'torch')!.key })
    act({ type: 'moveItem', key: sword()!.key, place: 'hands' })
    expect(sword()).toMatchObject({ place: 'hands' })
    expect(sword()?.loose).toBeUndefined()
    expect(waitingForRoom(trip())).toEqual([])
    step({ type: 'wait', until: time + 60 })
    expect(trip().travel.time).toBe(time + 60)
    // Mara finds more rations than her places hold.
    const before = member('mara').items!.reduce((n, i) => n + i.count, 0)
    const room = member('mara').values.capacity * 2
    give({ 'characters.mara.items.ration': room })
    // As many as her places have room for go in, place after place (hands, body, belt,
    // back: 5 rations); she has no backpack, so the other 11 wait for room.
    expect(room).toBe(16)
    expect(
      member('mara')
        .items!.filter((i) => i.loose)
        .map((i) => i.count),
    ).toEqual([11])
    expect(member('mara').items!.reduce((n, i) => n + i.count, 0)).toBe(before + room)
    expect(waitingForRoom(trip())).toEqual(['mara'])
    // Old Tobin's backpack takes more than its six slots (`over: allow`): crammed with
    // rations, his load passes his capacity, shown against it and burdened.
    give({ 'characters.tobin.items.ration': 6 })
    const tobin = member('tobin')
    expect(
      tobin.items!.filter((i) => i.place === 'backpack').reduce((n, i) => n + i.count, 0),
    ).toBe(10)
    expect(tobin.values).toMatchObject({ load: 13, capacity: 10 })
    expect(tobin.conditions).toHaveProperty('burdened')
    // Burdened, his Stealth reads one less (`adds:`), the value itself as it was.
    const facts = characterFacts(tobin, system.sheet!.def) as { values: Record<string, number> }
    expect(facts.values.stealth).toBe(Math.max(tobin.values.stealth - 1, 0))
    const shown = system.sheet!.def.values.load
    expect(shown).toMatchObject({ display: 'of', of: '{{self.values.capacity}}' })
    expect(shownAgainst(system.sheet!.def, tobin, 'load')).toBe(10)
    expect(toneOf(shown.tones, tobin.values.load, 10)).toBe('danger')
  })

  it('wounds keep someone back, and the one who can tends them, whoever acts', () => {
    grey()
    clickHex('7,7')
    // Kael is wounded: the party's Survival is the best of the others, and he can't force a march.
    editSession((s) => {
      s.members![0].conditions = { wounded: {} }
      return refreshed(s)
    })
    expect(trip().stats).toMatchObject({ survival: 2, wounded: 1 })
    const why = tripAvailability({ system: activeSystem(), world: mapWorld(editor.map) }, trip())
    expect(why['forced-march']).toEqual({ value: 'wounded', who: 'kael' })
    // Mara acting: those with Survival 2 or more may tend them (Kael, Old Tobin): Old Tobin
    // chosen does it (`by:`), whoever acts.
    editSession((s) => ({ ...s, acting: 'mara' }))
    step({ type: 'action', id: 'tend' })
    expect(trip().travel.waiting?.choices).toEqual(['kael', 'tobin'])
    step({ type: 'resume', choice: 'tobin' })
    expect(member('kael').conditions).toEqual({})
    expect(trip().acting).toBe('mara')
    expect(trip().journal).toContainEqual(
      expect.objectContaining({
        code: 'ACTION_TAKEN',
        data: expect.objectContaining({ action: 'bind-wounds', by: 'tobin' }),
      }),
    )
    expect(trip().stats.survival).toBe(3)
  })

  it('keeps their roles and relations in the file; the map knows where they are tied', () => {
    grey()
    clickHex('7,7')
    editSession((s) => ({ ...s, roles: { guide: 'kael', lookout: 'mara' } }))
    const back = sessionOf(bundleToMap(mapToBundle(editor.map, editor.campaign)).map.play!)!
    expect(back.roles).toEqual({ guide: 'kael', lookout: 'mara' })
    expect(back.members!.find((m) => m.id === 'mara')!.relations).toEqual([
      { to: 'region:Ashford Vale', kind: 'home' },
    ])
    // Ashford is in the Vale, Mara's home; Fort Keld holds Old Tobin's.
    const facts = (hex: string) =>
      tripFacts(
        { system: activeSystem(), world: mapWorld(editor.map) },
        { ...trip(), travel: { ...trip().travel, location: hex } },
      ).place as Record<string, unknown>
    expect(facts('5,7')).toMatchObject({ related: ['mara'], relations: { home: ['mara'] } })
    expect(facts('15,9')).toMatchObject({ related: ['tobin'], relations: { home: ['tobin'] } })
    expect(facts('14,3').related).toBeUndefined()
    // The threads are a layer of their own, hidden until shown, and stay as left in the file.
    expect(editor.map.layers.relations.visible).toBe(false)
    expect(editor.map.layers.party.visible).toBe(true)
    editor.setLayer('relations', { visible: true })
    expect(bundleToMap(mapToBundle(editor.map, editor.campaign)).map.layers.relations.visible).toBe(
      true,
    )
    // A map saved before the layer, with Play's old Show relations, opens with it hidden.
    const old = JSON.parse(serializeMap(editor.map))
    old.version = 20
    old.play.showRelations = false
    delete old.layers.relations
    const opened = deserializeMap(JSON.stringify(old))
    expect(opened.layers.relations.visible).toBe(false)
    expect(opened.play).not.toHaveProperty('showRelations')
  })

  it('a token can have a sheet too: Brenna, read by hand rolls, kept in the file', () => {
    grey()
    const brenna = editor.tokens.find((t) => t.name === 'Brenna')!
    expect(brenna.character).toMatchObject({
      sheet: 'grey-marches/companion',
      values: { charisma: 1, survival: 3 },
      tags: ['ferrywoman'],
    })
    editor.selectedToken = brenna.id
    expect(rollContext()).toMatchObject({
      token: { name: 'Brenna', fare: 2, charisma: 1, values: { survival: 3 }, conditions: [] },
    })
    const back = bundleToMap(mapToBundle(editor.map, editor.campaign)).map.tokens.find(
      (t) => t.id === brenna.id,
    )!
    expect(back.character).toEqual(brenna.character)
    // Her sheet's relation is no party member's: it draws no thread from the party.
    expect(sessionOf(editor.map.play!)?.members ?? editor.map.play?.rules?.members).toHaveLength(3)
    editor.selectedToken = null
  })

  it('Brenna’s fare is her token’s, paid in silver by each mouth, and she can be short of it', () => {
    grey()
    clickHex('7,7')
    const atFerry = (silver: number) =>
      editSession((s) => {
        s.travel = { ...s.travel, location: '9,10', destination: undefined, route: undefined }
        return { ...s, stats: { ...s.stats, silver } }
      })
    const stat = (id: string) => trip().stats[id] as number
    const mouths = stat('mouths')
    const fare = 2 * mouths
    atFerry(fare + 1)
    step({ type: 'action', id: 'ferry' })
    step({ type: 'resume', choice: 'silver' })
    expect(stat('silver')).toBe(1)
    expect(activeSystem().calendar!.describe(trip().travel.time)).toMatchObject({ hour: 6 })
    expect(trip().travel.mode).toBe('boat')
  })

  it('short of her fare, the party waits for Brenna’s crossing and keeps its silver', () => {
    grey()
    clickHex('7,7')
    editSession((s) => {
      s.travel = { ...s.travel, location: '9,10', destination: undefined, route: undefined }
      return { ...s, stats: { ...s.stats, silver: 1 } }
    })
    step({ type: 'action', id: 'ferry' })
    step({ type: 'resume', choice: 'silver' })
    expect(trip().stats.silver).toBe(1)
    expect(activeSystem().calendar!.describe(trip().travel.time)).toMatchObject({ hour: 14 })
    expect(trip().travel.mode).toBe('boat')
  })

  it('Hear the news in Ashford: word of each threat stirring, one warned of for 2 silver', () => {
    grey()
    clickHex('7,7')
    startWorld()
    const clock = (ref: string) => editor.campaign.world!.clocks.find((c) => c.ref === ref)!
    // The Wyrm already awake (full): no news of what has come; the other two are stirring.
    worldAct({
      type: 'updateClock',
      id: clock('the-greywood-wyrm-wakes').id,
      patch: { filled: 6 },
    })
    editSession((s) => {
      s.travel = { ...s.travel, location: '5,7', destination: undefined, route: undefined }
      return { ...s, stats: { ...s.stats, silver: 3 } }
    })
    // The dawn's omen first.
    for (const c of trip().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
    const time = trip().travel.time
    step({ type: 'action', id: 'hear-news' })
    const heard: string[] = []
    const waitingFor = () => trip().travel.waiting
    // The Clans first, warned of; then the mutiny, with 1 silver left only listened to (its one
    // choice left, taken unasked).
    expect(waitingFor()).toMatchObject({ action: 'threat-news', ask: 'answer' })
    step({ type: 'resume', choice: 'warn' })
    expect(waitingFor()).toBeUndefined()
    for (const e of trip().journal)
      if (e.code === 'SAID') heard.push((e.data?.text as Record<string, string>).en)
    expect(heard.filter((l) => l.startsWith('Word of'))).toEqual([
      'Word of The Iron Clans march: 1 of 6.',
      'Word of Fort Keld’s unpaid garrison mutinies: 3 of 8.',
    ])
    // The Clans held back a segment in the campaign's world, for 2 silver; an hour of talk.
    expect(clock('the-iron-clans-march').filled).toBe(0)
    expect(clock('fort-keld-mutinies').filled).toBe(3)
    expect(trip().stats.silver).toBe(1)
    expect(trip().travel.time).toBe(time + 60)
    // Once a day.
    expect(tripAvailability({ system: activeSystem() }, trip())['hear-news']).toBeDefined()
  })

  it('somebody met on the road: news holds a threat back; one lost brought to Ashford, the Vale’s good word', () => {
    grey()
    clickHex('7,7')
    startWorld()
    const world = () => editor.campaign.world!
    const clock = (ref: string) => world().clocks.find((c) => c.ref === ref)!
    const vale = () =>
      editor.factionsOnMap!.factions.find((f) => f.id === 'the-vale')!.values.reputation
    const settle = () => {
      for (let i = 0; i < 9 && trip().travel.pendingChecks.length; i++)
        step({ type: 'resolveCheck', id: trip().travel.pendingChecks[0].id })
    }
    settle()
    const meet = (template: string) =>
      editSession((s) =>
        applyResult(
          { ...s, present: [] },
          { effects: { [`present.${template}`]: 1 } },
          {},
          partyOf(activeSystem()),
        ),
      )
    meet('news-seeker')
    const mutiny = clock('fort-keld-mutinies').filled
    expect(mutiny).toBeGreaterThan(0)
    step({ type: 'action', id: 'tell-news' })
    expect(trip().travel.waiting).toMatchObject({ action: 'tell-news', ask: 'threat' })
    // Gone already, whether they're asked to carry a warning or not.
    expect(trip().present).toEqual([])
    const threats = (trip().travel.waiting as { choices?: string[] }).choices!
    step({ type: 'resume', choice: threats.find((id) => /mutin/.test(id))! })
    expect(clock('fort-keld-mutinies').filled).toBe(mutiny - 1)

    // Far from people, then in Ashford, its market.
    const be = (at: string) =>
      editSession((s) => {
        s.travel = { ...s.travel, location: at, destination: undefined, route: undefined }
        return { ...s, present: (s.present ?? []).map((p) => ({ ...p, at })) }
      })
    be('7,7')
    meet('lost-traveller')
    step({ type: 'action', id: 'guide-lost' })
    step({ type: 'resume', choice: 'along' })
    expect(trip().present).toMatchObject([{ side: 'party', fights: false }])
    const reputation = vale()
    be('5,7')
    step({ type: 'moment', at: '' })
    settle()
    expect(trip().present).toEqual([])
    expect(vale()).toBe(reputation + 1)
  })

  it('the Wet Ferret charges its price and gives a night’s rest; short of silver, its button says so', () => {
    grey()
    clickHex('7,7')
    const here = (silver: number) =>
      editSession((s) => {
        s.travel = { ...s.travel, location: '5,7', destination: undefined, route: undefined }
        return { ...s, stats: { ...s.stats, silver, fatigue: 3 } }
      })
    const can = () =>
      tripAvailability({ system: activeSystem(), world: mapWorld(editor.map) }, trip()).inn
    here(0)
    expect(can()).toMatchObject({ condition: 'needs' })
    const mouths = trip().stats.mouths as number
    here(mouths + 2)
    expect(can()).toBeFalsy()
    step({ type: 'action', id: 'inn' })
    for (let i = 0; i < 5 && trip().travel.pendingChecks.length; i++)
      for (const c of trip().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
    expect(trip().stats.silver).toBe(2)
    expect(trip().stats.fatigue).toBe(1)
    // Nowhere else: no inn, no button.
    editSession((s) => ({ ...s, travel: { ...s.travel, location: '9,10' } }))
    expect(can()).toMatchObject({ condition: 'when' })
  })

  it('Brenna’s ferry asks how to pay, waits for her, takes to the boat and stops until Continue', () => {
    grey()
    clickHex('7,7')
    // At the ferry, by morning, with nowhere to go yet.
    editSession((s) => {
      s.travel = { ...s.travel, location: '9,10', destination: undefined, route: undefined }
      return s
    })
    const calendar = activeSystem().calendar!
    expect(calendar.describe(trip().travel.time)).toMatchObject({ hour: 6, minute: 0 })
    const left = food(trip())
    // The trip stops to ask (`ask: params.fare`): nothing moves it on meanwhile.
    step({ type: 'action', id: 'ferry' })
    expect(trip().travel.waiting).toMatchObject({ action: 'ferry', ask: 'fare' })
    expect(
      tripAvailability({ system: activeSystem(), world: mapWorld(editor.map) }, trip()).march,
    ).toEqual({ held: 'ferry' })
    // Waiting for her crossing: the afternoon (`wait`), then the boat and a pause.
    step({ type: 'resume', choice: 'wait' })
    expect(calendar.describe(trip().travel.time)).toMatchObject({ hour: 14, minute: 0 })
    expect(food(trip())).toBe(left)
    expect(trip().travel.mode).toBe('boat')
    expect(trip().travel.waiting).toMatchObject({ action: 'ferry' })
    const said = trip().journal.find((e) => e.code === 'SAID')
    expect(said?.data?.text).toMatchObject({
      en: `Brenna casts off from the jetty (${left} rations left in your packs).`,
      es: `Brenna suelta amarras (${left} raciones en vuestros fardos).`,
    })
    expect(trip().journal.map((e) => e.code)).toEqual(
      expect.arrayContaining(['HELD', 'RESUMED', 'SAID', 'MODE_CHANGED']),
    )
    step({ type: 'resume' })
    expect(trip().travel.waiting).toBeUndefined()
    // Afloat: a hex across the Saltmere (half speed on the lake: four hours), then ashore.
    clickHex('10,11')
    step({ type: 'action', id: 'march', with: { until: 'destination' } })
    for (let i = 0; i < 5 && trip().travel.location !== '10,11'; i++) {
      for (const c of trip().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
      step({ type: 'travel' })
    }
    expect(trip().travel.location).toBe('10,11')
    step({ type: 'action', id: 'ashore' })
    expect(trip().travel.mode).toBe('foot')
  })

  it('scouting asks which skill, and one table rolls under the one chosen', () => {
    /** What a d6 on `face` gives Mara (stealth 3, pathfinding 0) scouting by `skill`. */
    const scout = (skill: string, face: number) => {
      grey()
      clickHex('7,7')
      editSession((s) => {
        s.acting = 'mara'
        s.members = s.members!.map((m) =>
          m.id === 'mara' ? { ...m, values: { ...m.values, stealth: 3, pathfinding: 0 } } : m,
        )
        return s
      })
      const before = trip().journal.length
      step({ type: 'action', id: 'scout' })
      expect(trip().travel.waiting).toMatchObject({ action: 'scout', ask: 'skill' })
      vi.spyOn(Math, 'random').mockReturnValue((face - 0.5) / 6)
      step({ type: 'resume', choice: skill })
      for (const c of trip().travel.pendingChecks) step({ type: 'resolveCheck', id: c.id })
      vi.restoreAllMocks()
      const rolled = trip()
        .journal.slice(before)
        .find((e) => e.code === 'ROLLED' && e.data?.check === 'table.scouting')
      const node = (rolled?.data?.rolls as { entry: string; against?: unknown }[] | undefined)?.[0]
      // The journal keeps what it was rolled against: the skill chosen.
      expect(node?.against).toMatchObject({ op: 'lte', target: skill === 'stealth' ? 3 : 0 })
      return node?.entry
    }
    expect([1, 3, 4, 6].map((face) => scout('stealth', face))).toEqual([
      'clear',
      'clear',
      'nothing',
      'nothing',
    ])
    expect([1, 6].map((face) => scout('pathfinding', face))).toEqual(['nothing', 'nothing'])
  })

  it('a sprained ankle stops the party, and the stop says whose', () => {
    grey()
    clickHex('7,7')
    editSession((s) => {
      s.members![1].conditions = { sprained: {} }
      return s
    })
    const before = trip().journal.length
    step({ type: 'travel' })
    const stopped = trip()
      .journal.slice(before)
      .find((e) => e.code === 'TRAVEL_STOPPED')
    expect(stopped?.data).toMatchObject({ reason: 'value', value: 'sprained', who: 'mara' })
    expect(trip().travel.location).toBe('5,7')
    expect(stopMessage(trip(), before, trip().travel.time + 1)?.text).toContain(
      'Mara: Sprained ankle',
    )
  })
})

/** A session brought up to date with its members, as the trip panel's edits do. */
function refreshed(s: SessionState): SessionState {
  refreshParty(s, partyOf(activeSystem()))
  return s
}

describe('the powers of the Marches: factions on the map', () => {
  const grey = () =>
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
  beforeEach(() => {
    let seed = 11
    vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    })
  })
  afterEach(() => vi.restoreAllMocks())

  it('the example map brings them, holding their land; tables read them', () => {
    grey()
    const own = editor.factionsOnMap!
    expect(own.system).toBe('grey-marches')
    expect(own.factions.map((f) => [f.id, f.values.strength])).toEqual([
      ['iron-clans', 4],
      ['the-vale', 3],
      ['fort-keld', 2],
    ])
    expect(own.territories['fort-keld']).toEqual(['15,9'])
    expect(own.territories['iron-clans']).not.toContain('15,9')
    // Who holds a hex, for trips and hand rolls; every faction by id.
    expect(mapWorld(editor.map).place('15,9')).toMatchObject({ faction: 'fort-keld' })
    expect(rollContext()).toMatchObject({
      factions: {
        'the-vale': { name: 'The Vale of Ashford', values: { strength: 3 } },
        'fort-keld': { territory: 1 },
      },
    })
    // Kept in the file.
    const back = bundleToMap(mapToBundle(editor.map, editor.campaign))
    expect(factionsOn(back.campaign, back.map)).toEqual(own)
  })

  it('a world turn rolls each one’s table: values, territory, clocks and the timeline change', () => {
    grey()
    const before = structuredClone(editor.factionsOnMap!)
    const clock = () =>
      editor.campaign.world!.clocks.find((c) => c.name === 'The Iron Clans march')!.filled
    const filled = clock()
    worldTurnNow()
    const lines = editor.campaign.world!.timeline.filter((e) => e.code === 'LOG')
    expect(lines.map((l) => l.data?.faction ?? l.data?.reaction)).toEqual([
      'iron-clans',
      'the-vale',
      'fort-keld',
      // How the Marches move: news on the roads after every world turn.
      'rumours',
    ])
    expect(lines[0].text).toMatch(/^The Iron Clans: /)
    expect(lines[3].text).toMatch(/ swears that /)
    // Something changed: a value, the territory or the Clans' march.
    const after = editor.factionsOnMap!
    const changed =
      JSON.stringify(after.factions) !== JSON.stringify(before.factions) ||
      JSON.stringify(after.territories) !== JSON.stringify(before.territories) ||
      clock() !== filled
    expect(changed).toBe(true)
    expect(after.lastTurn).toBe(editor.campaign.world!.time)
  })

  it('a power spent is Broken by itself, and its turn gives land up to gather again', () => {
    grey()
    const vale = () => editor.factionsOnMap!.factions.find((f) => f.id === 'the-vale')!
    const land = editor.factionsOnMap!.territories['the-vale'].length
    applyWorldEffects({ 'factions.the-vale.values.strength': '=0' })
    expect(vale().conditions).toHaveProperty('broken')
    worldTurnNow()
    const line = editor.campaign.world!.timeline.findLast(
      (e) => e.code === 'LOG' && e.data?.faction === 'the-vale',
    )
    expect(line?.text).toContain('Broken, it gives up its outlying land')
    expect(editor.factionsOnMap!.territories['the-vale'].length).toBe(land - 1)
    // Its strength back above 0: no longer Broken, with no effect clearing it.
    expect(vale().values.strength).toBe(1)
    expect(vale().conditions).not.toHaveProperty('broken')
  })

  it('turns come by themselves every 7 days of the world clock, unless asked not to', async () => {
    grey()
    const turns = () =>
      editor.campaign.world!.timeline.filter(
        (e) => e.code === 'LOG' && e.data?.faction === 'the-vale',
      ).length
    worldAct({ type: 'advance', minutes: 15 * 1440 })
    expect(turns()).toBe(2)
    editor.setFactions({ ...editor.factionsOnMap!, auto: false })
    worldAct({ type: 'advance', minutes: 15 * 1440 })
    expect(turns()).toBe(2)
  })

  it('a trip carries the news: a world turn played, its journal told, the trip hearing it', () => {
    grey()
    // The Company starts in Ashford, a market town: Carry the news is there, by day.
    clickHex('7,7')
    const trip = () => sessionOf(editor.map.play!)!
    expect(partyLocation()).toBe('5,7')
    const turnsBefore = editor.campaign.world!.timeline.filter((e) => e.data?.faction).length
    const from = trip().journal.length
    step({ type: 'action', id: 'carry-news' })
    const lines = trip().journal.slice(from)
    const codes = lines.map((e) => `${e.code} ${e.data?.action ?? ''}`.trim())
    // Asked, played on the campaign's world (every faction's turn), told, then heard.
    expect(codes).toEqual(
      expect.arrayContaining(['WORLD_DO carry-news', 'WORLD_TURN', 'SAID word-on-the-road']),
    )
    expect(codes.indexOf('WORLD_TURN')).toBeLessThan(codes.indexOf('SAID word-on-the-road'))
    const timeline = editor.campaign.world!.timeline
    expect(timeline.filter((e) => e.data?.faction).length).toBe(turnsBefore + 3)
    // The world's own reaction to the turn: news on the roads.
    expect(timeline.at(-1)!.data).toEqual({ reaction: 'rumours' })
    expect(editor.campaign.moments).toBeUndefined()
    // The journal says what each power did, in words.
    const t = translator(() => 'en')
    const context = { t, startDay: 1, hexLabel: (h: string) => h, nameOf: (id: string) => id }
    const turn = lines.find((e) => e.code === 'WORLD_TURN')!
    expect(entryText(turn, context)).toMatch(
      /^World turn: The Iron Clans: .+; The Vale of Ashford: .+; The Garrison of Fort Keld: /,
    )
    const asked = lines.find((e) => e.code === 'WORLD_DO')!
    expect(entryText(asked, context)).toMatch(/brings a world turn$/)
    // Once a trip: no second time.
    const why = tripAvailability({ system: activeSystem(), world: mapWorld(editor.map) }, trip())
    expect(why['carry-news']).toBeDefined()
  })

  it('a trip’s results reach the world: a clock ticks, a faction thinks better of you', () => {
    grey()
    const wyrm = () =>
      editor.campaign.world!.clocks.find((c) => c.name === 'The Greywood Wyrm wakes')!.filled
    const before = wyrm()
    applyWorldEffects({
      'world.clocks.the-greywood-wyrm-wakes': 1,
      'factions.fort-keld.values.reputation': 1,
      'factions.the-vale.territory': 1,
      'party.items.ration': -1,
    })
    expect(wyrm()).toBe(before + 1)
    const own = editor.factionsOnMap!
    expect(own.factions.find((f) => f.id === 'fort-keld')!.values.reputation).toBe(1)
    expect(own.territories['the-vale'].length).toBe(97)
  })

  it('without a trip, the world clock rolls its own weather each day', () => {
    grey()
    worldAct({ type: 'advance', minutes: 3 * 1440 })
    const weather = editor.campaign.worldWeather!
    expect(weather.day).toBe(worldCalendar().describe(editor.campaign.world!.time).day)
    expect(['clear', 'grey', 'rain', 'fog', 'storm', 'snow']).toContain(weather.weather)
    expect(rollContext()).toMatchObject({ weather: weather.weather })
    expect(bundleToMap(mapToBundle(editor.map, editor.campaign)).campaign.worldWeather).toEqual(
      weather,
    )
    // With a trip, the trip's weather is the world's: its own isn't rolled.
    clickHex('7,7')
    const day = editor.campaign.worldWeather!.day
    worldAct({ type: 'advance', minutes: 60 })
    expect(editor.campaign.worldWeather!.day).toBe(day)
  })

  it('their land is painted by hand from the World panel: claimed from others, or given up', () => {
    grey()
    const land = (id: string) => editor.factionsOnMap!.territories[id]
    expect(land('fort-keld')).toEqual(['15,9'])
    // With the Factions tool and a brush on, the map's clicks paint.
    editor.tool = 'faction'
    editor.factionBrush = 'fort-keld'
    const tool = currentTool()
    const at = (key: string) => {
      const [col, row] = key.split(',').map(Number)
      return { col, row }
    }
    const info = {
      button: 0,
      alt: false,
      ctrl: false,
      shift: false,
      world: { x: 0, y: 0 },
      pickRadius: 1,
    }
    const vale = land('the-vale')[0]
    tool.down(at(vale), info)
    tool.up()
    expect(land('fort-keld')).toContain(vale)
    expect(land('the-vale')).not.toContain(vale)
    // A right click gives it up: nobody's.
    tool.down(at(vale), { ...info, button: 2 })
    tool.up()
    expect(Object.values(editor.factionsOnMap!.territories).flat()).not.toContain(vale)
    // Water stays nobody's.
    const water = new Set(editor.map.terrains.filter((t) => t.water).map((t) => t.id))
    const lake = Object.entries(editor.map.hexes).find(
      ([, h]) => h?.terrain && water.has(h.terrain),
    )![0]
    paintTerritory('fort-keld', [lake], true)
    expect(land('fort-keld')).not.toContain(lake)
    // Another tool: its own clicks again; a new map forgets the brush.
    editor.tool = 'select'
    expect(currentTool()).not.toBe(tool)
    editor.load(createMap())
    expect(editor.factionBrush).toBeNull()
  })

  it('a map without them can bring the system’s, and take them off', () => {
    grey()
    removeFactions()
    expect(editor.factionsOnMap).toBeUndefined()
    bringFactions()
    expect(editor.factionsOnMap!.territories['the-vale'].length).toBeGreaterThan(10)
    // Fort Keld's cell is tagged `garrison` on the map: the Garrison starts there, taken from
    // the Clans' Hills (it comes after them).
    expect(editor.factionsOnMap!.territories['fort-keld']).toEqual(['15,9'])
    expect(editor.factionsOnMap!.territories['iron-clans']).not.toContain('15,9')
    // On another map, wherever its cells hold the same conditions: a cell tagged there.
    const { map } = parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json)
    const hexes = {
      ...map.hexes,
      '15,9': { ...map.hexes['15,9'], tags: [] },
      '2,2': { tags: ['garrison'] },
    }
    editor.load(
      { ...map, hexes, meta: { ...map.meta, id: 'othermap0001', campaign: 'othermap0001' } },
      { ...createCampaign('othermap0001'), system: 'grey-marches' },
    )
    bringFactions()
    expect(editor.factionsOnMap!.territories['the-vale'].length).toBeGreaterThan(10)
    expect(editor.factionsOnMap!.territories['fort-keld']).toEqual(['2,2'])
  })

  it('start on the Hollow Hills where their conditions hold: the Hills and the watch-cairn', () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'hollowhills1')!.json))
    removeFactions()
    bringFactions()
    const land = editor.factionsOnMap!.territories
    // The Clans: their region and the two cells tagged `clan-watch` outside it.
    expect(land['iron-clans']).toEqual(expect.arrayContaining(['3,6', '4,6', '8,4']))
    expect(editor.map.hexes['3,6']?.region).toBeUndefined()
    // No cell here is the Vale's region or tagged `garrison`.
    expect(land['the-vale'] ?? []).toEqual([])
    expect(land['fort-keld'] ?? []).toEqual([])
  })
})

describe('the threats of the Marches: progress clocks the system declares', () => {
  const grey = () =>
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'greymarches1')!.json))
  const clock = (ref: string) => editor.campaign.world!.clocks.find((c) => c.ref === ref)
  const faction = (id: string) => editor.factionsOnMap!.factions.find((f) => f.id === id)!
  beforeEach(() => {
    let seed = 7
    vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    })
  })
  afterEach(() => vi.restoreAllMocks())

  it('the example map has them, by their declared ids whatever they are called', () => {
    grey()
    expect(editor.campaign.world!.clocks.map((c) => [c.ref, c.filled, c.segments])).toEqual([
      ['the-greywood-wyrm-wakes', 1, 6],
      ['fort-keld-mutinies', 3, 8],
      ['the-iron-clans-march', 1, 6],
    ])
    const march = clock('the-iron-clans-march')!
    worldAct({ type: 'updateClock', id: march.id, patch: { name: 'Los Clanes marchan' } })
    applyWorldEffects({ 'world.clocks.the-iron-clans-march': 1 })
    expect(clock('the-iron-clans-march')!.filled).toBe(2)
    expect(rollContext()).toMatchObject({
      clocks: { 'the-iron-clans-march': 2, 'los-clanes-marchan': 2 },
    })
    // `'=N'` fills it up to N.
    applyWorldEffects({ 'world.clocks.fort-keld-mutinies': '=5' })
    expect(clock('fort-keld-mutinies')!.filled).toBe(5)
  })

  it('the Clans march when theirs fills: at war, the garrison weaker and closer to mutiny; it starts over', () => {
    grey()
    const strength = faction('fort-keld').values.strength
    applyWorldEffects({ 'world.clocks.the-iron-clans-march': 5 })
    expect(clock('the-iron-clans-march')!.filled).toBe(0)
    expect(faction('iron-clans').conditions).toHaveProperty('at-war')
    expect(faction('fort-keld').values.strength).toBe(strength - 1)
    expect(clock('fort-keld-mutinies')!.filled).toBe(5)
    const lines = editor.campaign.world!.timeline.map((e) => e.text ?? e.code)
    expect(lines).toContain('The Iron Clans march: The Clans march on Fort Keld. It starts over.')
    expect(toasts.at(-1)?.message).toMatch(/^The Iron Clans march: filled! The Clans march/)
    // It may fill again.
    applyWorldEffects({ 'world.clocks.the-iron-clans-march': 6 })
    expect(clock('fort-keld-mutinies')!.filled).toBe(7)
  })

  it('one full clock fills another: the march brings the mutiny, and the garrison is gone', () => {
    grey()
    applyWorldEffects({ 'world.clocks.fort-keld-mutinies': 4 })
    applyWorldEffects({ 'world.clocks.the-iron-clans-march': 5 })
    // The mutiny waits for the player (a pause): nothing moves the world until Go on.
    expect(worldWaiting()).toEqual({
      reaction: 'The garrison mutinies',
      text: 'Fort Keld’s gates stand open, and nobody keeps the walls.',
    })
    const time = editor.campaign.world!.time
    worldAct({ type: 'advance', minutes: 1440 })
    expect(editor.campaign.world!.time).toBe(time)
    expect(faction('fort-keld').values.strength).toBeGreaterThan(0)
    answerWorld()
    // Fort Keld falls, and asks who takes the bridge road.
    expect(worldWaiting()).toMatchObject({
      reaction: 'Fort Keld falls',
      question: {
        question: 'Who takes the bridge road?',
        choices: [
          { id: 'iron-clans', name: 'The Iron Clans' },
          { id: 'the-vale', name: 'The Vale of Ashford' },
        ],
      },
    })
    const clans = faction('iron-clans').values.strength
    const land = editor.factionsOnMap!.territories['iron-clans'].length
    answerWorld('iron-clans')
    expect(editor.campaign.waiting).toBeUndefined()
    expect(editor.factionsOnMap!.territories['iron-clans'].length).toBeGreaterThan(land)
    expect(
      editor.campaign.world!.timeline.some(
        (e) => e.text === 'Who takes the bridge road? → The Iron Clans',
      ),
    ).toBe(true)
    // Both filled: the march started over, the mutiny went away with the garrison's fort.
    expect(clock('the-iron-clans-march')!.filled).toBe(0)
    expect(clock('fort-keld-mutinies')).toBeUndefined()
    expect(faction('fort-keld').values.strength).toBe(0)
    expect(editor.factionsOnMap!.territories['fort-keld']).toEqual([])
    expect(
      editor.campaign.world!.timeline.some((e) =>
        /garrison mutinies and scatters/.test(e.text ?? ''),
      ),
    ).toBe(true)
    // Its strength at 0, Fort Keld falls (How the Marches move): once, and with the Clans at
    // war, every power moves at once (a world turn), news on the roads after it.
    const said = () => editor.campaign.world!.timeline.map((e) => e.data?.reaction ?? e.text)
    const fell = said().indexOf('fort-falls')
    expect(fell).toBeGreaterThan(-1)
    expect(said().slice(fell)).toContain('rumours')
    expect(
      editor.campaign.world!.timeline.find((e) => e.data?.reaction === 'fort-falls')!.text,
    ).toMatch(
      /^Fort Keld falls \(the Clans’ strength \d\): every power.+ Who takes the bridge road\?$/,
    )
    expect(faction('iron-clans').values.strength).toBeGreaterThan(clans)
    applyWorldEffects({ 'factions.fort-keld.values.strength': '=0' })
    expect(said().filter((r) => r === 'fort-falls')).toHaveLength(1)
    // Brought back by hand, as it starts.
    bringClocks()
    expect(clock('fort-keld-mutinies')!.filled).toBe(3)
  })

  it('market day puts heart in a weakened Vale, seen on the way through a long wait', () => {
    grey()
    applyWorldEffects({ 'factions.the-vale.values.strength': '=1' })
    editor.setFactions({ ...editor.factionsOnMap!, auto: false })
    worldAct({ type: 'advance', minutes: 8 * 1440 })
    const market = editor.campaign.world!.timeline.find((e) => e.data?.reaction === 'market-day')!
    expect(market.text).toMatch(
      /^Market day in Ashford: trade puts heart in the Vale\. .+ swears that /,
    )
    expect(faction('the-vale').values.strength).toBe(2)
    // At strength 3, it no longer takes heart.
    applyWorldEffects({ 'factions.the-vale.values.strength': '=3' })
    worldAct({ type: 'advance', minutes: 7 * 1440 })
    expect(faction('the-vale').values.strength).toBe(3)
  })

  it('the Wyrm wakes: its table rolled, read by the wood’s encounters; it stays full', () => {
    grey()
    const vale = faction('the-vale').values.strength
    const clans = faction('iron-clans').values.strength
    applyWorldEffects({ 'world.clocks.the-greywood-wyrm-wakes': 5 })
    expect(clock('the-greywood-wyrm-wakes')!.filled).toBe(6)
    const line = editor.campaign.world!.timeline.find((e) =>
      /^The Greywood Wyrm wakes: /.test(e.text ?? ''),
    )!
    expect(line.text).toMatch(
      /The Wyrm wakes, and the Greywood goes quiet\. (It falls on the Vale’s herds \(the Vale’s strength was 3\)|It scatters the Clans’ watch-fires in the hills|It lies in wait under the trees)$/,
    )
    const changes = [
      faction('the-vale').values.strength - vale,
      faction('iron-clans').values.strength - clans,
    ]
    expect([
      [-1, 0],
      [0, -1],
      [0, 0],
    ]).toContainEqual(changes)
    expect(rollContext()).toMatchObject({ clocks: { 'the-greywood-wyrm-wakes': 6 } })
    // Full, it stays so: more doesn't wake it again.
    const count = editor.campaign.world!.timeline.length
    applyWorldEffects({ 'world.clocks.the-greywood-wyrm-wakes': 1 })
    expect(editor.campaign.world!.timeline.length).toBe(count)
  })

  it('a new world clock starts with the system’s clocks; a map without them can bring them', () => {
    grey()
    stopWorld()
    startWorld()
    expect(editor.campaign.world!.clocks.map((c) => c.ref)).toEqual([
      'the-greywood-wyrm-wakes',
      'the-iron-clans-march',
      'fort-keld-mutinies',
    ])
    worldAct({ type: 'removeClock', id: clock('the-iron-clans-march')!.id })
    expect(missingClocks().map((c) => c.ref)).toEqual(['the-iron-clans-march'])
    bringClocks()
    expect(missingClocks()).toEqual([])
    // The generic system declares none.
    editor.load(createMap())
    startWorld()
    expect(editor.campaign.world!.clocks).toEqual([])
  })
})

describe('connections drawn on the map', () => {
  const info = {
    button: 0,
    alt: false,
    ctrl: false,
    shift: false,
    world: { x: -1e6, y: -1e6 },
    pickRadius: 1,
  }
  const at = (key: string) => {
    const [col, row] = key.split(',').map(Number)
    return { col, row }
  }
  const click = (key: string, extra: Partial<typeof info> = {}) => {
    const tool = currentTool()
    tool.down(at(key), { ...info, ...extra })
    tool.up()
  }

  it('join two places with the kind chosen, are undone, edited and read by trips', () => {
    editor.load(createMap())
    editor.tool = 'connection'
    // No kind yet: nothing is drawn.
    click('1,1')
    expect(editor.connectionStart).toBeNull()
    editor.connectionKind = 'tunnel'
    click('1,1')
    expect(editor.connectionStart).toBe('1,1')
    click('6,4')
    expect(editor.map.connections).toMatchObject([{ between: ['1,1', '6,4'], kind: 'tunnel' }])
    expect(editor.selectedConnection).toBe(editor.map.connections[0].id)
    // The same again only selects it.
    click('6,4')
    click('1,1')
    expect(editor.map.connections).toHaveLength(1)
    // The trip's world sees it: far places become neighbours, the step has its kind.
    const world = mapWorld(editor.map)
    expect(world.neighbors('1,1')).toContain('6,4')
    expect(world.connections('6,4', '1,1')).toEqual(['tunnel'])
    // Undone and redone like any edit; locked, the tool does nothing.
    editor.undo()
    expect(editor.map.connections).toEqual([])
    editor.redo()
    expect(editor.map.connections).toHaveLength(1)
    editor.setLayer('connections', { locked: true })
    click('2,2')
    expect(editor.connectionStart).toBeNull()
    editor.setLayer('connections', { locked: false })
    // A right click drops the one being started, else deletes the one under it.
    click('2,2')
    click('2,2', { button: 2 })
    expect(editor.connectionStart).toBeNull()
    expect(editor.map.layers.connections.visible).toBe(true)
  })

  it('show what the trip going on has made of them: shut until found, then open', () => {
    editor.open(parseMapFile(EXAMPLE_MAPS.find((m) => m.id === 'hollowhills1')!.json))
    // No trip: nothing to show.
    expect(connectionsNow().size).toBe(0)
    clickHex('10,8')
    expect(editor.map.play?.rules?.system).toBe('grey-marches')
    // The Barrow-road is hidden on the map: it can't be crossed; the ford can.
    expect(connectionsNow().get('barrowroad01')).toEqual({ open: false, changed: {} })
    expect(connectionsNow().get('stonewater01')?.open).toBe(true)
    // Found in the trip (what the Hidden path check does): open, with what changed.
    editSession((s) => ({
      ...s,
      travel: { ...s.travel, connections: { barrowroad01: { state: 'found' } } },
    }))
    expect(connectionsNow().get('barrowroad01')).toEqual({
      open: true,
      changed: { state: 'found' },
    })
    // Never on the map.
    expect(editor.map.connections.find((c) => c.id === 'barrowroad01')?.fields).toEqual([
      { key: 'state', value: 'hidden' },
    ])
  })
})
