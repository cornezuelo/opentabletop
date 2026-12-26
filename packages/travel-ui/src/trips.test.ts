import {
  applyResult,
  fightWaits,
  newMember,
  partyOf,
  rollsAgain,
  type TravelSystem,
} from '@open-tabletop/session'
import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import { corePack, coreSystem } from '../../session/src/core.testing'
import { describe, expect, it, vi } from 'vitest'
import { createCampaign, type Campaign } from '@open-tabletop/campaign'
import type { CampaignKeeper } from '@open-tabletop/ui-kit'
import { render } from 'svelte/server'
import SceneRoom from './SceneRoom.svelte'
import { readTrips, TripStore } from './trips.svelte'

const KEY = 'opentabletop.travel.trips'
const OLD_KEY = 'opentabletop.travel.trip'
const way = [{ terrain: 'plains', tags: [], connections: [] }]
const storage = (data: Record<string, unknown>) => ({
  getItem: (k: string) => (k in data ? JSON.stringify(data[k]) : null),
})

describe('saved trips', () => {
  it('migrates the single trip of older versions', () => {
    const old = {
      system: 'grey-marches',
      season: 'autumn',
      cellKm: 10,
      way,
      startDay: 181,
      session: null,
    }
    const { trips, current } = readTrips(KEY, OLD_KEY, storage({ 'opentabletop.travel.trip': old }))
    expect(trips).toHaveLength(1)
    expect(trips[0]).toMatchObject({ ...old, name: '' })
    expect(current).toBe(trips[0].id)
  })

  it('keeps every trip and which one is open, dropping broken ones', () => {
    const a = {
      id: 'a',
      name: 'North',
      system: 'generic',
      season: 'spring',
      cellKm: 10,
      way,
      startDay: 1,
      session: null,
    }
    const b = { ...a, id: 'b', name: 'South' }
    const stored = { version: 1, current: 'b', trips: [a, { id: 'x' }, b] }
    const read = readTrips(KEY, OLD_KEY, storage({ 'opentabletop.travel.trips': stored }))
    expect(read.trips.map((t) => t.id)).toEqual(['a', 'b'])
    expect(read.current).toBe('b')
    expect(
      readTrips(
        KEY,
        OLD_KEY,
        storage({ 'opentabletop.travel.trips': { ...stored, current: 'gone' } }),
      ).current,
    ).toBe('a')
  })

  it('forgets trips deleted here or in another page, opening another', () => {
    const trip = (id: string) => ({
      id,
      name: id,
      system: 'core',
      season: 'spring',
      cellKm: 10,
      way,
      startDay: 1,
      session: null,
    })
    const key = 'opentabletop.test.forget'
    // A page to hear other pages' changes on (Node has none).
    const page = new EventTarget()
    ;(globalThis as { window?: EventTarget }).window = page
    localStorage.setItem(
      key,
      JSON.stringify({ version: 1, current: 'b', trips: ['a', 'b', 'c'].map(trip) }),
    )
    const store = new TripStore({
      key,
      systems: () => [coreSystem()],
      oracle: () => undefined,
      locale: () => 'en',
    })
    store.forget(['b'])
    expect(store.saved.id).toBe('c')
    expect(readTrips(key).trips.map((t) => t.id)).toEqual(['a', 'c'])
    // Another page dropped one: this one hears it and never saves it again.
    localStorage.setItem(key, JSON.stringify({ version: 1, current: 'a', trips: [trip('a')] }))
    page.dispatchEvent(Object.assign(new Event('storage'), { key }))
    expect(store.saved.id).toBe('a')
    store.open('a')
    expect(readTrips(key).trips.map((t) => t.id)).toEqual(['a'])
    delete (globalThis as { window?: EventTarget }).window
  })

  it('starts with one empty trip', () => {
    const { trips } = readTrips(KEY, OLD_KEY, storage({}))
    expect(trips).toHaveLength(1)
    expect(trips[0].session).toBeNull()
  })
})

describe('a trip store', () => {
  const memory = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => memory.set(k, v),
    removeItem: (k: string) => memory.delete(k),
  })

  it('plays the rules as they are at every step, and keeps its trips under its own key', () => {
    let system: TravelSystem = coreSystem()
    // The Generic rules roll the weather each morning: the Oracle rolls it.
    const oracle = createOracleEngine({
      registry: loadPacks(corePack()).registry,
      random: seeded(1),
    })
    const store = new TripStore({
      key: 'opentabletop.test.trips',
      systems: () => [system],
      oracle: () => oracle,
      locale: () => 'en',
    })
    for (let i = 0; i < 7; i++) store.addHex()
    store.start('core', 'spring')
    expect(store.saved.session?.travel.destination).toBe('7')
    store.step({ type: 'travel' })
    expect(store.location).toBeGreaterThan(0)
    const reached = store.location

    // The rules change while the trip goes on (as in the Packs app's Try it tab): plains
    // can't be crossed any more, so the next step doesn't move the party.
    const rules = coreSystem().rules
    system = {
      ...coreSystem(),
      rules: {
        ...rules,
        terrains: { ...rules.terrains, plains: { ...rules.terrains.plains, passable: false } },
      },
    }
    const time = store.saved.session!.travel.time
    store.step({ type: 'wait', until: time + 24 * 60 })
    store.step({ type: 'travel' })
    expect(store.location).toBe(reached)
    expect(store.saved.session!.journal.map((e) => e.code)).toContain('ROUTE_BLOCKED')
    expect(JSON.parse(memory.get('opentabletop.test.trips')!).trips).toHaveLength(1)
    expect(memory.has('opentabletop.travel.trips')).toBe(false)
  })

  it('plays at the system’s scale when it sets one, else at the way’s', () => {
    const rules = coreSystem().rules
    let system: TravelSystem = {
      ...coreSystem(),
      rules: { ...rules, travel: { hoursPerDay: 8 } },
    }
    const store = new TripStore({
      key: 'opentabletop.test.scale',
      systems: () => [system],
      oracle: () => undefined,
      locale: () => 'en',
    })
    store.setCellKm(25)
    expect(store.cellKm).toBe(25)
    system = { ...system, rules: { ...rules, travel: { hoursPerDay: 8, cellKm: 30 } } }
    expect(store.cellKm).toBe(30)
    // A day on foot (30 km in the generic rules) crosses at most one 30 km hex.
    for (let i = 0; i < 5; i++) store.addHex()
    store.start('core', 'spring')
    store.step({ type: 'travel' })
    expect(store.location).toBeLessThanOrEqual(1)
  })

  it('undoes its last steps: the trip, its way and what each did in the campaign', async () => {
    const oracle = createOracleEngine({
      registry: loadPacks(corePack()).registry,
      random: seeded(3),
    })
    let campaign: Campaign = { ...createCampaign('vale', 'The Vale'), system: 'core' }
    const keeper = {
      get campaign() {
        return campaign
      },
      open: async () => campaign,
      read: async () => campaign,
      set: (next: Campaign) => (campaign = next),
      write: (next: Campaign) => (campaign = next),
      remove: () => {},
    } as unknown as CampaignKeeper
    const system = coreSystem()
    const store = new TripStore({
      key: 'opentabletop.test.undo',
      systems: () => [system],
      oracle: () => oracle,
      locale: () => 'en',
      campaignApp: 'travel',
      keeper,
    })
    await store.create('core', 'spring', 'vale')
    expect(store.canUndo).toBe(false)
    // A change that shows nothing leaves nothing to undo.
    store.edit((s) => ({ ...s }))
    expect(store.canUndo).toBe(false)
    for (let i = 1; i <= 3; i++) {
      store.addHex()
      await vi.waitFor(() => expect(store.saved.session!.travel.destination).toBe(String(i)))
    }
    const bare = (s = store.saved.session!) => ({ ...s, nextEntry: 0 })
    const before = bare()
    await store.step({ type: 'wait', until: before.travel.time + 2 * 24 * 60 })
    const waited = store.saved.session!
    expect(waited.travel.day).toBe(before.travel.day + 2)
    // Nor is what the rules note as anything settles: nothing to undo in it.
    store.edit((s) => ({ ...s, reactions: ['seen'], watched: { nerve: 1 } }))
    // Choosing who rolls is no step: the wait is still the last one, and the choice stays.
    store.edit((s) => ({ ...s, skipPauses: true }))
    // A table rolled by hand meanwhile is the campaign's: it stays.
    const byHand = { ...campaign.oracle!, history: [{ id: 'h1' }] } as never
    campaign = { ...campaign, oracle: byHand }
    await store.undoStep()
    expect(bare()).toEqual({ ...before, skipPauses: true })
    expect(campaign.oracle).toBe(byHand)
    // No line written from now on repeats the number of one undone.
    expect(store.saved.session!.nextEntry).toBe(waited.nextEntry)
    // The steps before it too: the hex added last goes with the route that counted it.
    await store.undoStep()
    expect(store.saved.way).toHaveLength(3)
    expect(store.saved.session!.travel.destination).toBe('2')
    // Changed by something else since, it says so and changes nothing.
    await store.step({ type: 'wait', until: before.travel.time + 60 })
    const last = store.saved.session!
    store.saved = {
      ...store.saved,
      session: { ...last, travel: { ...last.travel, day: 9 } },
    }
    await store.undoStep()
    expect(store.saved.session!.travel.day).toBe(9)
    expect(store.canUndo).toBe(false)
  })

  it('rolls again one of the last step’s rolls, paying with Luck; undoing takes it all back', async () => {
    const oracle = createOracleEngine({
      registry: loadPacks(corePack()).registry,
      random: seeded(5),
    })
    const system = coreSystem()
    const store = new TripStore({
      key: 'opentabletop.test.again',
      systems: () => [system],
      oracle: () => oracle,
      locale: () => 'en',
    })
    store.start('core', 'spring')
    const rules = partyOf(system)
    const kael = newMember(rules, { id: 'kael', name: 'Kael' }, { kit: [] })
    store.edit((s) =>
      applyResult({ ...s, members: [kael] }, { effects: { 'present.chest': 1 } }, {}, rules),
    )
    const nowhere = {
      km: () => 1,
      place: () => ({}),
      neighbors: () => [],
      distance: () => 1,
      connections: () => [],
    }
    const before = store.saved.session!
    await store.step({ type: 'action', id: 'force-chest', with: { chest: 'chest' } })
    const played = store.saved.session!
    const rolls = store.lastRolls
    const offers = rollsAgain({ system, world: nowhere }, played, rolls)
    const luck = offers.find((o) => o.action === 'luck')!
    expect(luck.who).toBe('kael')
    await store.rollAgain(luck)
    const again = store.saved.session!
    // Paid: Luck spent, the line that says so; the same step otherwise, from where it began.
    expect(again.members![0]!.values.luck).toBe(0)
    const told = again.journal.find((e) => e.code === 'ROLLED_AGAIN')!
    expect(told.data).toMatchObject({ action: 'luck', was: luck.roll.result.total })
    expect(again.journal.slice(0, before.journal.length)).toEqual(before.journal)
    // Nothing left to pay with: no more offers.
    expect(
      rollsAgain(
        {
          system,
          world: nowhere,
        },
        again,
        store.lastRolls,
      ),
    ).toEqual([])
    // Undone, the step goes back whole: the Luck too.
    await store.undoStep()
    expect(store.saved.session!.members![0]!.values.luck).toBe(1)
    expect(store.saved.session!.journal).toEqual(before.journal)
  })

  it('scenes: one in a campaign kept already, with those a result brings; ending it keeps the campaign', async () => {
    let campaign: Campaign = { ...createCampaign('vale', 'The Vale'), system: 'core' }
    const removed: string[] = []
    // The host's keeper (Campaign's), shared with its scenes.
    const keeper = {
      get campaign() {
        return campaign
      },
      open: async () => campaign,
      read: async () => campaign,
      set: (next: Campaign) => (campaign = next),
      write: (next: Campaign) => (campaign = next),
      remove: (id: string) => removed.push(id),
    } as unknown as CampaignKeeper
    const system = coreSystem()
    const store = new TripStore({
      key: 'opentabletop.test.scenes',
      systems: () => [system],
      oracle: () => undefined,
      locale: () => 'en',
      rosterApp: 'scene',
      campaignApp: 'scene',
      keeper,
      scenes: true,
    })
    await store.createScene('core', 'vale', 'Scene 1', { foe: 2 })
    expect(store.tripsIn('vale').map((s) => s.name)).toEqual(['Scene 1'])
    const session = store.saved.session!
    expect(session.present?.map((p) => p.character.id)).toEqual(['foe', 'foe-2'])
    expect(session.journal.length).toBeGreaterThan(0)
    // Played where a map would be: its place, who is there (the copies counted), the day's
    // strip over it, and the trip's panel beside it without a status of its own.
    const page = render(SceneRoom, {
      props: { scenes: store, campaign, systems: [system], locale: 'en', onopen: () => {} },
    }).body
    expect(page).toContain('class="scene-place')
    expect(page).toMatch(/<h3[^>]*>Scene 1<\/h3>/)
    expect(page).toMatch(/<li[^>]*>[^<]+ ×2<\/li>/)
    expect(page.match(/class="status\b[^"]*"/g)).toEqual([expect.stringContaining('strip')])
    // It plays in the campaign as a trip does.
    await store.step({ type: 'action', id: 'fight' })
    expect(campaign.playing).toMatchObject({ app: 'scene', id: store.saved.id })
    // No characters in it, and Core's fights are its characters': it waits for them, even
    // started by hand, said why; put aside, it's gone.
    await store.step({ type: 'encounter', what: 'start' })
    expect(fightWaits(store.saved.session!)).toBe(true)
    expect(store.saved.session!.journal.at(-1)?.code).toBe('ENCOUNTER_NOBODY')
    await store.step({ type: 'encounter', what: 'end' })
    expect(store.saved.session!.encounter).toBeUndefined()
    store.remove()
    expect(store.tripsIn('vale')).toEqual([])
    expect(campaign.playing).toBeUndefined()
    expect(removed).toEqual([])
  })
})
