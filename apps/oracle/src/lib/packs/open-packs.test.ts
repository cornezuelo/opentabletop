import { createOracleEngine, formatDiagnostic, loadPacks } from '@open-tabletop/oracle-engine'
import {
  calendarOf,
  contextSuggestions,
  newMember,
  partyOf,
  pendingLine,
  startTrip,
  stepTrip,
  tripAvailability,
  systemName,
  tripFacts,
  travelSystems,
  type SessionState,
} from '@open-tabletop/session'
import { calendarFacts, qualify, tripStart, type TravelWorld } from '@open-tabletop/travel-engine'
import { seeded } from '@open-tabletop/random'
import { landPatch, landTerrains } from '@open-tabletop/land-engine'
import {
  createCampaign,
  startWorld,
  worldAct,
  worldAnswer,
  type WorldHost,
} from '@open-tabletop/campaign'
import { describe, expect, it } from 'vitest'
import { parseAllDocuments } from 'yaml'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { engineFiles } from '@open-tabletop/pack-ui'
import { contextVariables, parseContext } from '@open-tabletop/oracle-ui'

/** Made with nothing chosen (`items.choose`): only what the sheet starts with. */
const BARE = { kit: [] as string[] }

describe('bundled open packs', () => {
  const { registry, diagnostics } = loadPacks(engineFiles(bundledPacks.filter((p) => !p.personal)))

  it('load without problems', () => {
    expect(diagnostics.map(formatDiagnostic)).toEqual([])
  })

  it("suggest the values a map's own system reads, not every pack's", () => {
    const of = (packs?: string[]) => contextSuggestions(registry, {}, { reads: true, packs })
    // The Grey Marches' tables read their icons' guards and tokens' fares.
    expect(of(['grey-marches', 'core'])).toHaveProperty(['icon.guards'])
    expect(of(['grey-marches', 'core'])).toHaveProperty(['token.fare'])
    expect(of()).toHaveProperty(['icon.guards'])
    // A map with the Generic rules (Core's) and no packs of its own: nothing of theirs.
    expect(of([])).not.toHaveProperty(['icon.guards'])
    expect(of([])).not.toHaveProperty(['token.fare'])
    expect(of(['core'])).not.toHaveProperty(['icon.guards'])
    // What every map gives is still there, and the Generic rules' terrains.
    expect(of([])).toHaveProperty(['terrain'])
    expect(of(['core']).terrain).toEqual(expect.arrayContaining(['forest', 'lava-field']))
  })

  it('roll every definition, also translated', () => {
    const engine = createOracleEngine({ registry, random: seeded('open-packs') })
    for (const def of engine.list()) {
      // What its rolls need (a die's size from a trip), as the Oracle asks for it: a d6.
      const needed = Object.fromEntries(
        contextVariables(registry, def.id)
          .filter((v) => v.needed)
          .map((v) => [v.name, '6']),
      )
      const roll = (context: Record<string, string>) =>
        def.kind === 'deck'
          ? engine.draw(def.id, undefined, {}, { locale: 'es' })
          : engine.resolve(def.id, parseContext(context), undefined, { locale: 'es' })
      let outcome = roll(needed)
      // A table that only its conditions decide (a roll's outcome, given its dice: Ironsworn's
      // action-outcome) says nothing without them: every value it asks for given, as a 6.
      if (!outcome.resolution.text)
        outcome = roll(
          Object.fromEntries(contextVariables(registry, def.id).map((v) => [v.name, '6'])),
        )
      expect(outcome.resolution.text, def.id).toBeTruthy()
    }
  })

  /** A row of hexes "0"…"n-1" with what each one holds; roads join them when asked. */
  function row(cells: Record<string, unknown>[], road = false): TravelWorld {
    const n = cells.length
    return {
      km: () => 10,
      place: (hex) => (cells[Number(hex)] as ReturnType<TravelWorld['place']>) ?? null,
      neighbors: (hex) =>
        [Number(hex) - 1, Number(hex) + 1].filter((i) => i >= 0 && i < n).map(String),
      distance: (x, y) => Math.abs(Number(x) - Number(y)),
      connections: () => (road ? ['road'] : []),
    }
  }

  const marches = () => travelSystems(registry).systems.find((s) => s.id === 'grey-marches')!
  /** The Grey Marches party's rations: the Company's stores and its companions' together. */
  const food = (s: SessionState) =>
    [s.party, ...(s.members ?? [])]
      .flatMap((c) => c?.items ?? [])
      .filter((i) => i.id === 'ration')
      .reduce((n, i) => n + i.count, 0)
  /** The Company's fodder, a value of its sheet. */
  const fodder = (s: SessionState) => s.party?.values.fodder ?? 0
  /** The trip with this many rations in the Company's stores (none on companions), and fodder. */
  const supplied = (s: SessionState, rations: number, fed = fodder(s)): SessionState => ({
    ...s,
    party: {
      ...s.party!,
      values: { ...s.party!.values, fodder: fed },
      items: rations
        ? [{ key: 'ration', id: 'ration', from: 'grey-marches/gear', count: rations, fields: {} }]
        : [],
    },
    ...(s.members && {
      members: s.members.map((m) => ({
        ...m,
        items: (m.items ?? []).filter((i) => i.id !== 'ration'),
      })),
    }),
  })

  it('the Grey Marches describe every part of their sheets (the party’s too), in both languages', () => {
    const system = marches()
    for (const sheet of [system.sheet!.def, system.partySheet!.def]) {
      const parts = [
        ...Object.entries(sheet.values),
        ...Object.entries(sheet.groups ?? {}),
        ...Object.entries(sheet.relations),
        ...Object.entries(sheet.conditions),
      ]
      for (const [id, part] of parts)
        expect(part.description, `${sheet.id}: ${id}`).toMatchObject({
          en: expect.any(String),
          es: expect.any(String),
        })
    }
    expect(Object.keys(system.sheet!.def.groups ?? {})).toEqual([
      'skills',
      'body',
      'gear',
      'standing',
      'in-play',
    ])
  })

  it('the Generic rules describe their sheets too, in both languages', () => {
    const core = travelSystems(registry).systems.find((s) => s.id === 'core')!
    for (const sheet of [core.sheet!.def, core.partySheet!.def])
      for (const [id, part] of [
        ...Object.entries(sheet.values),
        ...Object.entries(sheet.conditions),
      ])
        expect(part.description, `${sheet.id}: ${id}`).toMatchObject({
          en: expect.any(String),
          es: expect.any(String),
        })
  })

  it('the Grey Marches declare their system: its parts, its packs and its name in Spanish', () => {
    const system = marches()
    expect(system).toMatchObject({
      pack: 'grey-marches',
      packs: ['grey-marches', 'core'],
      sources: {
        rules: { pack: 'grey-marches', id: 'default' },
        bindings: { pack: 'grey-marches', id: 'default' },
      },
    })
    expect(Object.keys(system.weather ?? {})).toEqual(['grey-marches/sky'])
    expect(system.calendar?.def.id).toBe('marcher-reckoning')
    expect(systemName(system, 'es')).toBe('Las Marcas Grises')
    expect(systemName(system, 'en')).toBe('The Grey Marches')
  })

  it('the Grey Marches: a toll by road costs food, and a landmark waits for you', () => {
    const { problems } = travelSystems(registry)
    expect(problems.map(formatDiagnostic)).toEqual([])
    const system = marches()
    const world = row(
      [
        { terrain: 'plains', tags: [] },
        { terrain: 'plains', tags: ['toll'] },
        { terrain: 'plains', tags: ['landmark'] },
      ],
      true,
    )
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded('marches-trip') }),
      locale: 'en',
    }
    let { session } = startTrip({ system, location: '0', season: 'summer' })
    session = stepTrip(options, session, { type: 'setDestination', place: '2' }).state
    const { state, entries } = stepTrip(options, session, { type: 'travel' })
    const toll = entries.find((e) => e.data?.event === 'TOLL_CHECK_REQUIRED')
    expect(toll?.code).toBe('ORACLE_RESULT')
    expect(state.travel.pendingChecks.map((c) => c.event)).toEqual(['LANDMARK_CHECK_REQUIRED'])
    // A roll-under against Charisma (one d6 for both entries): with none, the toll is paid.
    expect(toll?.data?.value).toMatchObject({ effects: { 'party.items.ration': -1 } })
    expect(food(state)).toBe(5)
  })

  it('a row that rolls its table again: two motives in Core, two finds in a Grey Marches hoard', () => {
    const engine = createOracleEngine({ registry, random: seeded('again') })
    let twice = 0
    for (let i = 0; i < 200 && twice < 5; i++) {
      const out = engine.resolve('core/npc-motive', {}).resolution
      if (out.entry !== 'two') continue
      twice++
      // Two other motives, never the same nor this row again.
      expect(out.children).toHaveLength(2)
      const [a, b] = out.children.map((c) => c.entry)
      expect(a).not.toBe(b)
      expect([a, b]).not.toContain('two')
      expect(out.text).toMatch(/^two at once: \w+; \w+$/)
    }
    expect(twice).toBe(5)
    // In Spanish, its own words.
    const es = createOracleEngine({ registry, random: seeded('again'), locale: 'es' })
    let spoken = ''
    for (let i = 0; i < 200 && !spoken; i++) {
      const out = es.resolve('core/npc-motive', {}).resolution
      if (out.entry === 'two') spoken = out.text ?? ''
    }
    expect(spoken).toMatch(/^dos a la vez: /)
    // The hoard: rolled twice more, each find's silver added up.
    let found = 0
    for (let i = 0; i < 2000 && found < 3; i++) {
      const out = engine.resolve('grey-marches/treasure', {}).resolution
      if (out.entry !== 'two-finds') continue
      found++
      expect(out.children).toHaveLength(2)
      expect(out.children.map((c) => c.entry)).not.toContain('two-finds')
      const silver = out.children.reduce(
        (sum, c) =>
          sum +
          Number(
            (c.value.effects as Record<string, number> | undefined)?.['party.stats.silver'] ?? 0,
          ),
        0,
      )
      expect(
        Number(
          (out.value.effects as Record<string, number> | undefined)?.['party.stats.silver'] ?? 0,
        ),
      ).toBe(silver)
      expect(out.text).toMatch(/^Two finds in one: .+; .+/)
    }
    expect(found).toBe(3)
  })

  it('the Grey Marches: the toll is a d6 under Charisma, one d6 for both entries', () => {
    const engine = createOracleEngine({ registry, random: seeded('toll') })
    const toll = (charisma: number) =>
      engine.resolve('grey-marches/toll', { party: { stats: { charisma } } }).resolution
    for (let i = 0; i < 10; i++) {
      expect(toll(0).entry).toBe('pay')
      expect(toll(6).entry).toBe('wave')
    }
    const rolls = Array.from({ length: 30 }, () => toll(3))
    // Always exactly one entry, the d6 shown on the card, and both outcomes over time.
    for (const r of rolls) {
      expect(r.rolls).toHaveLength(1)
      expect(r.entry).toBe(r.rolls[0].total <= 3 ? 'wave' : 'pay')
    }
    expect(new Set(rolls.map((r) => r.entry))).toEqual(new Set(['pay', 'wave']))
  })

  it('the Grey Marches: peaks open in summer but not in snow, lakes freeze in deep winter', () => {
    const system = marches()
    const route = (
      cells: Record<string, unknown>[],
      season: string,
      weather?: string,
    ): string[] | undefined => {
      const options = {
        system,
        world: row(cells),
        oracle: createOracleEngine({ registry, random: seeded('passes') }),
        locale: 'en',
      }
      let { session } = startTrip({ system, location: '0', season })
      if (weather) session = { ...session, travel: { ...session.travel, weather } }
      return stepTrip(options, session, { type: 'setDestination', place: '2' }).state.travel.route
    }
    const peaks = [{ terrain: 'plains' }, { terrain: 'peaks' }, { terrain: 'plains' }]
    expect(route(peaks, 'summer')).toEqual(['0', '1', '2'])
    expect(route(peaks, 'summer', 'snow')).toBeUndefined()
    expect(route(peaks, 'spring')).toBeUndefined()
    const lake = [{ terrain: 'plains' }, { terrain: 'lake', water: true }, { terrain: 'plains' }]
    expect(route(lake, 'winter')).toEqual(['0', '1', '2'])
    expect(route(lake, 'autumn')).toBeUndefined()
  })

  it('the Grey Marches: unless keeps the Vale patrol off the night, and an old ruin untold', () => {
    const engine = createOracleEngine({ registry, random: seeded('unless') })
    const met = (timeOfDay: string) =>
      Array.from(
        { length: 40 },
        () =>
          // As hosts give it: with the facts' full names (`place.region`).
          engine.resolve('grey-marches/encounter', qualify({ region: 'Ashford Vale', timeOfDay }))
            .resolution.entry,
      )
    expect(met('day')).toContain('patrol')
    expect(met('night')).not.toContain('patrol')
    for (let i = 0; i < 20; i++) {
      const { value, text } = engine.resolve('grey-marches/ruin-delve', {}).resolution
      expect(!!text?.includes('No one has set foot here')).toBe((value.untouched as number) >= 90)
    }
    const es = createOracleEngine({ registry, random: seeded('ruin'), locale: 'es' })
    for (let i = 0; i < 20; i++) {
      const { value, text } = es.resolve('grey-marches/ruin-delve', {}).resolution
      expect(text).toContain(`peligro ${value.danger as number} de 6`)
      expect(!!text?.includes('Nadie ha puesto un pie')).toBe((value.untouched as number) >= 90)
      expect(text).not.toMatch(/No one|A trap/)
    }
  })

  it('the Grey Marches: often nobody, and someone to deal with stops the trip', () => {
    // A hex of the Hollow Hills as a trip sees it: danger 2, by day.
    const hills = {
      place: { terrain: 'hills', danger: 2 },
      danger: 2,
      terrain: 'hills',
      timeOfDay: 'day',
    }
    const rolled = Array.from(
      { length: 300 },
      (_, i) =>
        createOracleEngine({ registry, random: seeded(`quiet-${i}`) }).resolve(
          'grey-marches/encounter',
          hills,
        ).resolution,
    )
    // A d6 over the danger: two times in three, nobody.
    const quiet = rolled.filter((r) => r.entry === 'quiet').length / rolled.length
    expect(quiet).toBeGreaterThan(0.55)
    expect(quiet).toBeLessThan(0.78)
    // Bandits stop the trip; nobody doesn't.
    const bandits = rolled.find((r) => r.entry === 'bandits')!
    expect(bandits.value.pause).toBe(true)
    expect(rolled.find((r) => r.entry === 'quiet')!.value.pause).toBeUndefined()
    // In the Greywood's heart (danger 5) nobody comes up only one time in six.
    const heart = { place: { terrain: 'forest', danger: 5 }, danger: 5, timeOfDay: 'day' }
    const deep = Array.from(
      { length: 300 },
      (_, i) =>
        createOracleEngine({ registry, random: seeded(`deep-${i}`) }).resolve(
          'grey-marches/encounter',
          heart,
        ).resolution.entry,
    ).filter((e) => e === 'quiet').length
    expect(deep / 300).toBeLessThan(0.3)
  })

  it('the Grey Marches: encounters come entering a hex and resting somewhere dangerous', () => {
    const system = marches()
    const rested = (danger: number) => {
      const options = {
        system,
        world: row([{ terrain: 'forest', danger }]),
        oracle: createOracleEngine({ registry, random: seeded('rest') }),
        locale: 'en',
      }
      const { session } = startTrip({ system, location: '0', season: 'summer' })
      return stepTrip(options, session, { type: 'action', id: 'rest' }).entries.some(
        (e) => e.data?.event === 'ENCOUNTER_CHECK_REQUIRED',
      )
    }
    expect(rested(3)).toBe(true)
    expect(rested(1)).toBe(false)
  })

  describe('the Grey Marches: the Company, its roles and its homes', () => {
    const system = marches()
    const company = () => [
      newMember(partyOf(system), { id: 'kael', values: { pathfinding: 2, stealth: 1 } }, BARE),
      newMember(partyOf(system), { id: 'mara', values: { stealth: 2 } }, BARE),
    ]
    const options = (cells: Record<string, unknown>[], seed = 'company') => ({
      system,
      world: row(cells),
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'en',
    })
    const nightCheck = (roles?: Record<string, string>) => {
      const { session } = startTrip({ system, location: '0', season: 'summer', members: company() })
      const camped = stepTrip(
        options([{ terrain: 'heath', danger: 2 }]),
        { ...session, ...(roles && { roles }) },
        { type: 'action', id: 'camp' },
      )
      return camped.entries.some((e) => e.data?.event === 'CAMP_ENCOUNTER_CHECK_REQUIRED')
    }

    it('a night encounter that pauses holds the camp: played at nightfall, the night after it', () => {
      const calendar = calendarOf(system)
      const { session } = startTrip({ system, location: '0', season: 'summer', members: company() })
      const opts = options([{ terrain: 'heath', danger: 3 }])
      const camped = stepTrip(opts, session, { type: 'action', id: 'camp' }).state
      const check = camped.travel.pendingChecks.find(
        (c) => c.event === 'CAMP_ENCOUNTER_CHECK_REQUIRED',
      )!
      expect(check.rolled).toBeDefined()
      // The camp waits where the encounter came up, as it began: nothing of the night yet.
      const line = pendingLine(camped.journal, check.id)!
      expect(line.code).toBe('CHECK_PAUSED')
      expect(camped.travel.time).toBe(line.time)
      expect(camped.travel.moving).toMatchObject({ held: true, frames: [{ action: 'camp' }] })
      // Continue: the rest of the camp, the night until the morning.
      const slept = stepTrip(opts, camped, { type: 'resolveCheck', id: check.id }).state
      expect(slept.travel.moving).toBeUndefined()
      expect(calendar.describe(slept.travel.time)).toMatchObject({
        day: calendar.describe(line.time).day + 1,
        divisions: { part: 'morning' },
      })
    })

    it('a stealthy lookout keeps the camp hidden; nobody on watch, or a clumsy one, does not', () => {
      expect(nightCheck()).toBe(true)
      expect(nightCheck({ lookout: 'kael' })).toBe(true) // Stealth 1
      expect(nightCheck({ lookout: 'mara' })).toBe(false) // Stealth 2
    })

    it('asleep in camp where danger is 3 or more, nobody on watch: the middle watch brings the lights', () => {
      const camp = (roles?: Record<string, string>, danger = 3, nerve?: number) => {
        const members = company()
        // Mara's nerve down to a die (a d4: one more dread each time).
        if (nerve !== undefined) members[1].values.nerve = nerve
        const { session } = startTrip({ system, location: '0', season: 'summer', members })
        const opts = options([{ terrain: 'heath', danger }])
        let step = stepTrip(
          opts,
          { ...session, ...(roles && { roles }) },
          { type: 'action', id: 'camp' },
        )
        const entries = [...step.entries]
        // A night encounter that pauses holds the camp: Continue, and the night goes on.
        for (let i = 0; i < 5 && step.state.travel.pendingChecks.length; i++) {
          const [check] = step.state.travel.pendingChecks
          step = stepTrip(opts, step.state, { type: 'resolveCheck', id: check.id })
          entries.push(...step.entries)
        }
        return { state: step.state, entries }
      }
      const lights = (entries: { data?: Record<string, unknown> }[]) =>
        entries.filter((e) => e.data?.event === 'HAUNTED_WATCH')
      const night = camp()
      // One night, one middle watch: at 23:00, while the Company sleeps until the morning.
      expect(lights(night.entries)).toHaveLength(1)
      expect(night.state.members!.map((m) => m.values.dread)).toEqual([1, 1])
      // With her nerve at a d4, the same light fills two of Mara's boxes (dread's `gain`); a d6, one.
      expect(camp(undefined, 3, 4).state.members!.map((m) => m.values.dread)).toEqual([1, 2])
      expect(camp(undefined, 3, 6).state.members!.map((m) => m.values.dread)).toEqual([1, 1])
      expect(calendarOf(system).describe(night.state.travel.time)).toMatchObject({
        hour: 6,
        divisions: { part: 'morning' },
      })
      // Someone on watch, or a safer place: no lights.
      expect(lights(camp({ lookout: 'kael' }).entries)).toHaveLength(0)
      expect(lights(camp(undefined, 2).entries)).toHaveLength(0)
    })

    it('tales of the road last until the middle watch begins (a time step to a part)', () => {
      const calendar = calendarOf(system)
      const { session } = startTrip({ system, location: '0', time: calendar.at(100, '20:30') })
      const travelled = {
        ...session,
        travel: { ...session.travel, totals: { ...session.travel.totals!, places: 6, km: 60 } },
      }
      const { state, entries } = stepTrip(options([{ terrain: 'plains' }]), travelled, {
        type: 'action',
        id: 'tale',
      })
      expect(entries.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'tale')).toBe(true)
      expect(calendar.describe(state.travel.time)).toMatchObject({
        hour: 23,
        divisions: { part: 'night', watch: 'middle' },
      })
      expect(state.stats.morale).toBe(session.stats.morale + 1)
    })

    it('a guide who knows the way rolls getting lost with advantage', () => {
      const { session } = startTrip({ system, location: '0', season: 'summer', members: company() })
      const facts = (roles?: Record<string, string>) =>
        tripFacts(
          { system, world: row([{ terrain: 'plains' }]) },
          { ...session, ...(roles && { roles }) },
        )
      const engine = createOracleEngine({ registry, random: seeded('guide') })
      const mode = (roles?: Record<string, string>) =>
        engine.resolve('grey-marches/getting-lost', facts(roles)).resolution.mode
      expect(mode()).toBeUndefined()
      expect(mode({ guide: 'kael' })).toBe('core/advantage') // Pathfinding 2
      expect(mode({ guide: 'mara' })).toBeUndefined()
    })

    it("coming home lifts the morale: entering a companion's home region from outside", () => {
      const members = company()
      members[1].relations = [{ to: 'region:Ashford Vale', kind: 'home' }]
      const cells = [
        { terrain: 'plains' },
        { terrain: 'plains', region: 'Ashford Vale' },
        { terrain: 'plains', region: 'Ashford Vale' },
      ]
      const { session } = startTrip({ system, location: '0', season: 'summer', members })
      let s = stepTrip(options(cells), session, { type: 'setDestination', place: '2' }).state
      s = { ...s, travel: { ...s.travel, dayChecksDone: true } }
      const { state, entries } = stepTrip(options(cells), s, { type: 'travel' })
      const home = entries.filter((e) => e.data?.event === 'HOMECOMING')
      expect(home).toHaveLength(1) // into the Vale, not from one of its hexes to another
      expect(state.stats.morale).toBe(session.stats.morale + 1)
    })
  })

  describe('the Grey Marches show off their conditions', () => {
    const system = marches()
    const play = (cells: Record<string, unknown>[], road = false, seed = 'show') => ({
      system,
      world: row(cells, road),
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'en',
    })
    const took = (entries: { code: string; data?: Record<string, unknown> }[], id: string) =>
      entries.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === id)

    it('a march that stops says why: which part of its rule no longer holds', () => {
      // A long road of plains: the day's 8 hours run out before the destination.
      const cells = Array.from({ length: 12 }, () => ({ terrain: 'plains' }))
      const options = play(cells, true)
      const started = startTrip({ system, location: '0', season: 'summer' }).session
      const planned = stepTrip(options, started, { type: 'setDestination', place: '11' }).state
      const { entries } = stepTrip(options, planned, {
        type: 'action',
        id: 'march',
        with: { until: 'destination' },
      })
      const stopped = entries.find(
        (e) => e.code === 'TRAVEL_STOPPED' && e.data?.reason === 'conditions',
      )
      // Each branch of its `any`: the day's march used up, and no torchlight.
      expect(stopped?.data?.because).toMatchObject({
        condition: 'when',
        failed: expect.arrayContaining([
          expect.objectContaining({ path: 'trip.marched', op: 'lt', asked: 8 }),
          expect.objectContaining({ path: 'today.torchlit', op: 'eq', asked: true }),
        ]),
      })
    })

    it('deep snow (set by the weather) leaves the horses behind', () => {
      const sky = registry.extras.get('grey-marches')!.find((e) => e.id === 'sky')!
      expect((sky.data as { states: Record<string, { set?: object }> }).states.snow.set).toEqual({
        snowbound: true,
      })
      const options = play([{ terrain: 'plains' }, { terrain: 'plains' }])
      let { session } = startTrip({ system, location: '0', season: 'winter' })
      session = stepTrip(options, session, { type: 'setMode', mode: 'horse' }).state
      session = stepTrip(options, session, { type: 'setDestination', place: '1' }).state
      session = { ...session, travel: { ...session.travel, today: { snowbound: true } } }
      const mounted = stepTrip(options, session, { type: 'travel' })
      expect(mounted.state.travel.location).toBe('0')
      session = stepTrip(options, mounted.state, { type: 'setMode', mode: 'foot' }).state
      expect(session.travel.mode).toBe('foot')
    })

    it('a cart only goes by road', () => {
      const plains = [{ terrain: 'plains' }, { terrain: 'plains' }]
      for (const road of [true, false]) {
        const options = play(plains, road)
        let { session } = startTrip({ system, location: '0', season: 'summer' })
        session = stepTrip(options, session, { type: 'setMode', mode: 'cart' }).state
        const route = stepTrip(options, session, { type: 'setDestination', place: '1' }).state
          .travel.route
        expect(!!route, `road: ${road}`).toBe(road)
      }
    })

    it('march as far as chosen beside its button, and go on after a landmark that waits', () => {
      // On the road (no getting lost); a landmark (a check with pause: true) at hex 1.
      const cells = [
        { terrain: 'plains' },
        { terrain: 'plains', tags: ['landmark'] },
        { terrain: 'plains' },
        { terrain: 'plains' },
        { terrain: 'plains' },
      ]
      const options = play(cells, true)
      const trip = (from: string) => {
        const started = startTrip({ system, location: from, season: 'summer' }).session
        return stepTrip(options, started, { type: 'setDestination', place: '4' }).state
      }
      const one = stepTrip(options, trip('2'), {
        type: 'action',
        id: 'march',
        with: { until: 'place' },
      }).state
      expect(one.travel.location).toBe('3')
      expect(one.travel.moving).toBeUndefined()
      // Three hexes: the landmark stops it on the way, still under way.
      const three = stepTrip(options, trip('0'), {
        type: 'action',
        id: 'march',
        with: { until: 3 },
      })
      expect(three.state.travel.location).toBe('1')
      // The landmark's line says the place it came up in.
      expect(three.entries.find((e) => e.code === 'CHECK_PENDING')?.data).toMatchObject({
        place: '1',
      })
      expect(three.state.travel.moving).toMatchObject({ left: 2 })
      // Continue, then Go on: the rest of the three hexes, not a new march.
      const check = three.state.travel.pendingChecks[0]
      const resolved = stepTrip(options, three.state, { type: 'resolveCheck', id: check.id }).state
      const on = stepTrip(options, resolved, { type: 'travel' })
      expect(on.state.travel.location).toBe('3')
      expect(on.state.travel.moving).toBeUndefined()
      expect(took(on.entries, 'march')).toBe(false)
    })

    it('a forced march goes faster, tires and marches on, only while fresh', () => {
      // On the road, so the morning's getting lost doesn't block it (it moves the party).
      const options = play(
        [{ terrain: 'plains' }, { terrain: 'plains' }, { terrain: 'plains' }],
        true,
      )
      const started = startTrip({ system, location: '0', season: 'summer' }).session
      const fresh = stepTrip(options, started, { type: 'setDestination', place: '2' }).state
      const { state, entries } = stepTrip(options, fresh, { type: 'action', id: 'forced-march' })
      expect(took(entries, 'forced-march')).toBe(true)
      expect(state.stats.fatigue).toBe(1)
      expect(state.travel.speedToday).toBe(1.5)
      // It takes the march (`do: actions.march`), which moves the party along its route.
      expect(took(entries, 'march')).toBe(true)
      expect(state.travel.location).not.toBe('0')
      const tired = { ...fresh, stats: { ...fresh.stats, fatigue: 2 } }
      expect(
        took(
          stepTrip(options, tired, { type: 'action', id: 'forced-march' }).entries,
          'forced-march',
        ),
      ).toBe(false)
    })

    it('the rite of the Ember Moon: at a shrine, only under the full moon', () => {
      const calendar = calendarOf(system)
      const days = Array.from({ length: 120 }, (_, i) => i + 1)
      const phase = (day: number) =>
        (
          calendarFacts(calendar.describe(calendar.at(day, '06:00'))).moons as Record<
            string,
            string
          >
        ).ember
      const full = days.find((d) => phase(d) === 'full')!
      const other = days.find((d) => phase(d) !== 'full')!
      const rite = (day: number, tags: string[]) => {
        const options = play([{ terrain: 'plains', tags }])
        const { session } = startTrip({
          system,
          location: '0',
          time: calendar.at(day, '06:00'),
          stats: { morale: 1, fatigue: 3 },
        })
        return stepTrip(options, session, { type: 'action', id: 'rite' })
      }
      const done = rite(full, ['shrine'])
      expect(took(done.entries, 'rite')).toBe(true)
      expect(done.state.stats).toMatchObject({ morale: 3, fatigue: 0 })
      expect(took(rite(other, ['shrine']).entries, 'rite')).toBe(false)
      expect(took(rite(full, []).entries, 'rite')).toBe(false)
    })

    it('hirelings refuse to march after a hungry day, and a d6 under morale talks them round', () => {
      // Each trip its own Oracle, seeded like it: the same trip rolls the same tables.
      const playing = (seed?: string) =>
        play([{ terrain: 'plains' }, { terrain: 'plains' }], false, seed)
      const options = playing()
      const start = (morale: number, seed?: string) => {
        const { session } = startTrip({
          system,
          location: '0',
          season: 'summer',
          stats: { hirelings: 2, morale },
          seed,
        })
        // No food: the day ends hungry; the next dawn they grumble.
        const hungry = supplied(session, 0, 6)
        return stepTrip(playing(seed), hungry, {
          type: 'wait',
          until: session.travel.time + 1440 + 60,
        }).state
      }
      const refusing = start(6)
      expect(refusing.travel.today?.refusing).toBe(true)
      const blocked = stepTrip(
        options,
        stepTrip(options, refusing, { type: 'setDestination', place: '1' }).state,
        {
          type: 'travel',
        },
      )
      expect(blocked.state.travel.location).toBe('0')
      const talked = stepTrip(options, refusing, { type: 'action', id: 'parley' }).state
      expect(talked.travel.today?.refusing).toBe(false)
      // Morale 6: any d6 is at or under it. Morale 0: none is.
      expect(talked.stats.hirelings).toBe(2)
      // Morale 1: the hungry night takes it to 0, and with hirelings in the Company they
      // desert at once (a reaction, `on: { when: … }`), whatever lowered it: none left to talk to.
      const sulking = start(1)
      expect(sulking.stats).toMatchObject({ morale: 0, hirelings: 0 })
      expect(
        sulking.journal.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'desertion'),
      ).toBe(true)
      // Morale 3: each trip rolls its own d6; the same talk again is the same roll.
      const kept = (seed: string) =>
        stepTrip(playing(seed), start(3, seed), { type: 'action', id: 'parley' }).state.stats
          .hirelings
      const outcomes = Array.from({ length: 12 }, (_, i) => kept(`talk-${i}`))
      expect(new Set(outcomes)).toEqual(new Set([1, 2]))
      expect(outcomes.map((_, i) => kept(`talk-${i}`))).toEqual(outcomes)
    })

    it('tales of the road: once a trip, after 50 km, from nightfall', () => {
      const options = play(
        Array.from({ length: 8 }, () => ({ terrain: 'plains' })),
        true,
        'tale',
      )
      const calendar = calendarOf(system)
      let { session } = startTrip({ system, location: '0', season: 'summer', stats: { morale: 2 } })
      const nightfall = () => calendar.at(session.travel.day, '20:00')
      const tale = () => stepTrip(options, session, { type: 'action', id: 'tale' })
      // The first day's march, by road: 30 km by nightfall, not far enough yet.
      session = stepTrip(options, session, { type: 'setDestination', place: '7' }).state
      session = stepTrip(options, session, { type: 'travel', by: nightfall() }).state
      expect(session.travel.totals?.places).toBe(3)
      expect(took(tale().entries, 'tale')).toBe(false)
      // Two more days along the road: past 50 km, it can be told once, by night only.
      session = stepTrip(options, session, {
        type: 'travel',
        by: calendar.at(session.travel.day + 2, '20:00'),
      }).state
      expect(session.travel.totals!.km).toBeGreaterThanOrEqual(50)
      const told = tale()
      expect(took(told.entries, 'tale')).toBe(true)
      expect(told.state.stats.morale).toBe(session.stats.morale + 1)
      expect(told.state.travel.totals?.taken.tale).toBe(1)
      expect(
        took(stepTrip(options, told.state, { type: 'action', id: 'tale' }).entries, 'tale'),
      ).toBe(false)
    })

    it('a restless watch with low morale', () => {
      const options = play([{ terrain: 'plains' }], false, 'watch')
      const camp = (morale: number) => {
        const { session } = startTrip({
          system,
          location: '0',
          season: 'summer',
          stats: { morale, fatigue: 2 },
        })
        return stepTrip(options, session, { type: 'action', id: 'camp' }).state.stats.fatigue
      }
      expect(camp(3)).toBe(1)
      expect(camp(1)).toBe(2)
    })
  })

  describe('the Grey Marches use it all', () => {
    const system = marches()
    type Entry = { code: string; data?: Record<string, unknown>; text?: string }
    const play = (cells: Record<string, unknown>[], road = false, seed = 'all') => ({
      system,
      world: row(cells, road),
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'en',
    })
    const took = (entries: Entry[], id: string) =>
      entries.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === id)
    const checked = (entries: Entry[], event: string) =>
      entries.filter((e) => e.data?.event === event).length
    const plains = (n: number) => Array.from({ length: n }, () => ({ terrain: 'plains' }))

    it('camp and rest while fatigue is under the party’s Endurance (a variable)', () => {
      const options = play(plains(1))
      const rest = (fatigue: number, endurance: number) =>
        took(
          stepTrip(
            options,
            startTrip({ system, location: '0', season: 'summer', stats: { fatigue, endurance } })
              .session,
            { type: 'action', id: 'rest' },
          ).entries,
          'rest',
        )
      expect(rest(10, 12)).toBe(true)
      expect(rest(10, 10)).toBe(false)
      expect(rest(9, 10)).toBe(true)
      expect(system.bindings?.stats?.endurance?.default).toBe(10)
    })

    it('each hireling eats a ration too (an amount that is a variable)', () => {
      const options = play(plains(1))
      const eaten = (hirelings: number) => {
        const { session } = startTrip({
          system,
          location: '0',
          season: 'summer',
          stats: { hirelings },
        })
        // From after the first dawn (its omen may be a cache of food) to past midnight.
        const day = session.travel.day
        const morning = stepTrip(options, session, {
          type: 'wait',
          until: calendarOf(system).at(day, '07:00'),
        }).state
        const until = calendarOf(system).at(day + 1, '01:00')
        return food(morning) - food(stepTrip(options, morning, { type: 'wait', until }).state)
      }
      expect(eaten(0)).toBe(1)
      expect(eaten(2)).toBe(3)
    })

    it('a stealthy party crosses the safer hexes unseen (danger against Stealth)', () => {
      const met = (danger: number, stealth: number) => {
        const options = play([{ terrain: 'plains' }, { terrain: 'plains', danger }])
        let { session } = startTrip({
          system,
          location: '0',
          season: 'summer',
          stats: { stealth, navigation: 20 },
        })
        session = stepTrip(options, session, { type: 'setDestination', place: '1' }).state
        return checked(
          stepTrip(options, session, { type: 'travel' }).entries,
          'ENCOUNTER_CHECK_REQUIRED',
        )
      }
      expect(met(1, 0)).toBe(1)
      expect(met(1, 1)).toBe(0)
      expect(met(2, 1)).toBe(1)
    })

    it('fishing next to water: a d6 under Survival, the roll in the text', () => {
      expect(
        took(
          stepTrip(
            play(plains(2)),
            startTrip({ system, location: '0', season: 'summer' }).session,
            {
              type: 'action',
              id: 'fish',
            },
          ).entries,
          'fish',
        ),
      ).toBe(false)
      const caught = new Set<number>()
      for (let i = 0; i < 24; i++) {
        const options = play(
          [{ terrain: 'plains' }, { terrain: 'lake', water: true }],
          false,
          `fish-${i}`,
        )
        const { session } = startTrip({
          system,
          location: '0',
          season: 'summer',
          stats: { survival: 2 },
        })
        const { state, entries } = stepTrip(options, session, { type: 'action', id: 'fish' })
        expect(took(entries, 'fish')).toBe(true)
        const result = entries.find((e) => e.data?.event === 'FISHING_CHECK_REQUIRED')!
        const roll = Number(/^A (\d)/.exec(result.text ?? '')?.[1])
        const gained = food(state) - 6
        // At or under Survival (2): two days; 3: one; over: nothing.
        expect(gained).toBe(roll <= 2 ? 2 : roll <= 3 ? 1 : 0)
        caught.add(gained)
      }
      expect(caught).toEqual(new Set([0, 1, 2]))
    })

    it('market day: in a market town on Marketday, or on the world clock’s market day', () => {
      const calendar = calendarOf(system)
      const weekday = (day: number) =>
        calendarFacts(calendar.describe(calendar.at(day, '06:00'))).weekday
      const market = Array.from({ length: 7 }, (_, i) => i + 1).find(
        (d) => weekday(d) === 'marketday',
      )!
      const other = market + 1
      const trade = (day: number, tags: string[], facts?: Record<string, unknown>) => {
        const options = { ...play([{ terrain: 'farmland', tags }]), facts }
        const { session } = startTrip({ system, location: '0', time: calendar.at(day, '08:00') })
        return stepTrip(options, session, { type: 'action', id: 'market' })
      }
      const traded = trade(market, ['market'])
      expect(took(traded.entries, 'market')).toBe(true)
      expect([food(traded.state), fodder(traded.state)]).toEqual([9, 8])
      expect(took(trade(market, []).entries, 'market')).toBe(false)
      expect(took(trade(other, ['market']).entries, 'market')).toBe(false)
      const fair = { events: ['market-day'] }
      expect(took(trade(other, ['market'], fair).entries, 'market')).toBe(true)
    })

    it('a long day: marching past the day’s hours tires the party as it ends', () => {
      const options = play(plains(12), false, 'long')
      const calendar = calendarOf(system)
      const day = (nightMarch: boolean) => {
        let { session } = startTrip({ system, location: '0', season: 'summer' })
        const first = session.travel.day
        const entries: Entry[] = []
        const step = (action: Parameters<typeof stepTrip>[2]) => {
          const out = stepTrip(options, session, action)
          entries.push(...out.entries)
          session = out.state
        }
        step({ type: 'setDestination', place: '11' })
        step({ type: 'travel', by: calendar.at(session.travel.day, '20:00') })
        if (nightMarch) {
          step({ type: 'action', id: 'night-march' })
          step({ type: 'travel', until: 'destination' })
        }
        step({ type: 'wait', until: calendar.at(first + 1, '05:00') })
        return checked(entries, 'LONG_DAY')
      }
      expect(day(false)).toBe(0)
      expect(day(true)).toBe(1)
    })

    it('homesick on the tenth day of a trip (`trip.day`)', () => {
      const options = play(plains(1))
      const { session } = startTrip({ system, location: '0', season: 'summer' })
      let state: SessionState = supplied(session, 99, 99)
      const calendar = calendarOf(system)
      const days: number[] = []
      // Each dawn of the trip's days 2 to 11.
      for (let d = 2; d <= 11; d++) {
        const out = stepTrip(options, state, {
          type: 'wait',
          until: calendar.at(session.travel.day + d - 1, '07:00'),
        })
        if (checked(out.entries, 'HOMESICK')) days.push(d)
        state = out.state
      }
      expect(days).toEqual([10])
    })

    it('the shrine only the first time, and going in circles the third', () => {
      const options = play([{ terrain: 'plains' }, { terrain: 'plains', tags: ['shrine'] }], true)
      let { session } = startTrip({ system, location: '0', season: 'summer' })
      // On horseback, so the four moves fit in a day.
      session = stepTrip(options, session, { type: 'setMode', mode: 'horse' }).state
      const shrines: number[] = []
      const circles: number[] = []
      for (let move = 1; move <= 4; move++) {
        session = stepTrip(options, session, {
          type: 'setDestination',
          place: move % 2 ? '1' : '0',
        }).state
        const out = stepTrip(options, session, { type: 'travel' })
        session = out.state
        while (session.travel.pendingChecks.length)
          session = stepTrip(options, session, {
            type: 'resolveCheck',
            id: session.travel.pendingChecks[0].id,
          }).state
        if (checked(out.entries, 'SHRINE_CHECK_REQUIRED')) shrines.push(move)
        if (checked(out.entries, 'IN_CIRCLES')) circles.push(move)
      }
      // The start is the first visit to 0: back there the second time on move 2, the third on 4.
      expect(shrines).toEqual([1])
      expect(circles).toEqual([4])
    })

    it('leaving the Greywood raises morale (an action seeing `from.region`)', () => {
      const leave = (cells: Record<string, unknown>[]) => {
        const options = play(cells, true)
        let { session } = startTrip({ system, location: '0', season: 'summer' })
        session = stepTrip(options, session, { type: 'setDestination', place: '1' }).state
        const { entries } = stepTrip(options, session, { type: 'travel' })
        return entries.filter((e) => e.code === 'SAID' && e.data?.action === 'out-of-the-wood')
          .length
      }
      const wood = { terrain: 'forest', region: 'The Greywood' }
      expect(leave([wood, { terrain: 'plains' }])).toBe(1)
      expect(leave([{ terrain: 'plains' }, wood])).toBe(0)
      expect(leave([wood, wood])).toBe(0)
    })

    it('the gates: Talking your way in when Charisma beats the guards (a roll mode with a variable)', () => {
      const engine = createOracleEngine({ registry, random: seeded('gates') })
      const mode = (context: Record<string, unknown>) =>
        engine.resolve('grey-marches/gates', context).resolution.mode
      expect(mode({ party: { stats: { charisma: 3 } }, icon: { guards: 2 } })).toBe(
        'grey-marches/charm',
      )
      expect(mode({ party: { stats: { charisma: 2 } }, icon: { guards: 2 } })).toBeUndefined()
      expect(mode({ icon: { guards: 2 } })).toBeUndefined()
    })

    it('someone on the road wants what fits who they are; a ruin’s guardian is as dangerous as it', () => {
      const engine = createOracleEngine({ registry, random: seeded('npcs') })
      const own: Record<string, string> = {
        pilgrim: 'is bound for the wayside shrine in the Greywood',
        deserter: 'is running from Fort Keld and begs you not to tell',
        witch: 'gathers herbs and will brew a cordial for a song',
      }
      const seen = new Set<string>()
      for (let i = 0; i < 200; i++) {
        const { value } = engine.resolve('grey-marches/npc').resolution
        const role = (value.role as { id: string }).id
        const want = (value.want as { text: string }).text
        seen.add(role)
        for (const [who, text] of Object.entries(own)) if (want === text) expect(role).toBe(who)
        if (role === 'deserter') expect(want).not.toBe('wants an escort to Fort Keld')
      }
      expect(seen.size).toBe(5)
      for (let i = 0; i < 20; i++) {
        const ruin = engine.resolve('grey-marches/ruin-delve').resolution
        const guardian = ruin.children.find((c) => c.source === 'grey-marches/encounter')!
        expect(guardian.context.danger).toBe(ruin.value.danger)
        expect(guardian.context.timeOfDay).toBe('night')
      }
    })

    it('foraging in the morning is rolled with advantage (a part of the calendar’s day)', () => {
      const calendar = calendarOf(system)
      const engine = createOracleEngine({ registry, random: seeded('dawn') })
      const mode = (hour: string) => {
        const { session } = startTrip({ system, location: '0', time: calendar.at(100, hour) })
        const context = tripFacts(play([{ terrain: 'plains' }]), session)
        return engine.resolve('grey-marches/forage', context).resolution.mode
      }
      expect(mode('05:59')).toBeUndefined()
      expect(mode('06:00')).toBe('core/advantage')
      expect(mode('10:59')).toBe('core/advantage')
      expect(mode('11:00')).toBeUndefined()
    })

    it('a carter takes the party two hexes along the road in two hours (an advance step)', () => {
      const options = play(plains(5), true)
      let { session } = startTrip({ system, location: '0', season: 'summer' })
      session = stepTrip(options, session, { type: 'setDestination', place: '4' }).state
      const { state, entries } = stepTrip(options, session, { type: 'action', id: 'carter' })
      expect(took(entries, 'carter')).toBe(true)
      expect(state.travel.location).toBe('2')
      expect(state.travel.time).toBe(session.travel.time + 120)
      expect(state.travel.totals?.places).toBe(2)
      expect(
        took(stepTrip(options, state, { type: 'action', id: 'carter' }).entries, 'carter'),
      ).toBe(false)
      // Off the road there's no carter.
      const wild = play(plains(5))
      let off = startTrip({ system, location: '0', season: 'summer' }).session
      off = stepTrip(wild, off, { type: 'setDestination', place: '4' }).state
      expect(took(stepTrip(wild, off, { type: 'action', id: 'carter' }).entries, 'carter')).toBe(
        false,
      )
    })

    it('the Wyrm roams the Greywood once the world clock says it wakes', () => {
      const met = (filled: number) =>
        Array.from({ length: 60 }, (_, i) =>
          createOracleEngine({ registry, random: seeded(`wyrm-${i}`) }).resolve(
            'grey-marches/encounter',
            qualify({
              terrain: 'forest',
              place: { danger: 3 },
              world: { clocks: { 'the-greywood-wyrm-wakes': filled } },
            }),
          ),
        ).some((o) => o.resolution.entry === 'wyrm')
      expect(met(5)).toBe(false)
      expect(met(6)).toBe(true)
    })
  })

  it('the Grey Marches: an oracle resolves the ford, with its input from the bindings', () => {
    const system = marches()
    const world = row([{ terrain: 'plains' }, { terrain: 'plains', tags: ['ford'] }])
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded('ford') }),
      locale: 'en',
    }
    let { session } = startTrip({ system, location: '0', season: 'summer' })
    session = stepTrip(options, session, { type: 'setDestination', place: '1' }).state
    const { entries } = stepTrip(options, session, { type: 'travel' })
    const ford = entries.find((e) => e.data?.event === 'FORD_CHECK_REQUIRED')
    expect(ford?.data?.value).toMatchObject({ odds: 'even' })
  })

  it('the Grey Marches: a companion with a rope makes the ford easier', () => {
    const system = marches()
    const world = row([{ terrain: 'plains' }, { terrain: 'plains', tags: ['ford'] }])
    /** The ford's roll, the same dice, for a party of one companion with or without a rope. */
    const crossing = (roped: boolean) => {
      const kael = newMember(partyOf(system), { id: 'kael' }, BARE)
      if (roped)
        kael.items = [
          {
            key: 'rope',
            id: 'rope',
            from: 'grey-marches/gear',
            count: 1,
            tags: ['climbing'],
            fields: { slots: 1 },
          },
        ]
      const options = {
        system,
        world,
        oracle: createOracleEngine({ registry, random: seeded('ford') }),
        locale: 'en',
      }
      let { session } = startTrip({ system, location: '0', season: 'summer', members: [kael] })
      expect(session.stats.roped).toBe(roped ? 1 : 0)
      session = stepTrip(options, session, { type: 'setDestination', place: '1' }).state
      const { entries } = stepTrip(options, session, { type: 'travel' })
      const rolled = entries.find(
        (e) => e.code === 'ROLLED' && e.data?.check === 'FORD_CHECK_REQUIRED',
      )
      return (rolled?.data?.rolls as { dice: string[] }[])[0].dice[0]
    }
    const total = (dice: string) => Number(/→\s*(-?\d+)/.exec(dice)?.[1])
    expect(total(crossing(true))).toBe(total(crossing(false)) + 1)
  })

  it('the Grey Marches: foraging for food says first where there is nothing to find, and how much was found', () => {
    const system = marches()
    const world = row([{ terrain: 'hills' }, { terrain: 'forest' }])
    for (const locale of ['en', 'es']) {
      const options = {
        system,
        world,
        oracle: createOracleEngine({ registry, random: seeded(`forage-${locale}`) }),
        locale,
      }
      // On the hills the button says so first: no hours lost, nothing in the journal.
      const { session } = startTrip({ system, location: '0', season: 'summer' })
      expect(tripAvailability(options, session).forage).toMatchObject({ condition: 'needs' })
      const hills = stepTrip(options, session, { type: 'action', id: 'forage' })
      expect(hills.state.travel.time).toBe(session.travel.time)
      // In the forest it rolls, and the food in the text is the food gained.
      for (let i = 0; i < 20; i++) {
        const { session } = startTrip({ system, location: '1', season: 'summer' })
        session.stats.survival = 6
        const { state, entries } = stepTrip(options, session, { type: 'action', id: 'forage' })
        const result = entries.find((e) => e.code === 'ORACLE_RESULT')!
        const gained = food(state) - food(session)
        expect(gained).toBeGreaterThanOrEqual(2)
        expect(result.text).toContain(String(gained))
        // Rolled once its three hours are done (`at: actions.forage.done`).
        expect(result.time).toBe(session.travel.time + 180)
      }
    }
  })

  it('the Grey Marches: looking for tracks spends the hour, and only danger gives a roll', () => {
    const system = marches()
    const world = row([{ terrain: 'hills' }, { terrain: 'hills', danger: 2 }])
    const options = { system, world, oracle: createOracleEngine({ registry, random: seeded('t') }) }
    const look = { type: 'action', id: 'look-for-tracks' } as const
    // A safe place: the button is on, so it gives nothing away, and the hour goes.
    const safe = startTrip({ system, location: '0', season: 'summer' }).session
    expect(tripAvailability(options, safe)['look-for-tracks']).toBeUndefined()
    const none = stepTrip(options, safe, look)
    expect(none.state.travel.time).toBe(safe.travel.time + 60)
    expect(none.entries.find((e) => e.code === 'ACTION_TAKEN')?.data?.checks).toBe(0)
    expect(none.entries.some((e) => e.code === 'ORACLE_RESULT')).toBe(false)
    // A dangerous one: rolled once the hour is done.
    const risky = startTrip({ system, location: '1', season: 'summer' }).session
    const seen = stepTrip(options, risky, look).entries.find((e) => e.code === 'ORACLE_RESULT')
    expect(seen?.data?.event).toBe('TRACKS_CHECK_REQUIRED')
    expect(seen?.time).toBe(risky.travel.time + 60)
  })

  it('the Grey Marches: fishing rolls its check after two hours, and the step after it sees the result', () => {
    const system = marches()
    const world = row([{ terrain: 'coast' }])
    const seen = new Set<boolean>()
    for (let i = 0; i < 30; i++) {
      const options = {
        system,
        world,
        oracle: createOracleEngine({ registry, random: seeded(`fish-${i}`) }),
        locale: 'en',
      }
      const { session } = startTrip({ system, location: '0', season: 'summer' })
      const { state, entries } = stepTrip(options, session, { type: 'action', id: 'fish' })
      const result = entries.find((e) => e.code === 'ORACLE_RESULT')!
      expect(result.time).toBe(session.travel.time + 120)
      const nothing = /nothing bites/.test(result.text ?? '')
      seen.add(nothing)
      // Said only when the roll set it: the step waited for the roll's result.
      expect(entries.some((e) => e.code === 'SAID' && e.data?.action === 'fish')).toBe(nothing)
      expect(state.travel.moving).toBeUndefined()
    }
    expect([...seen].sort()).toEqual([false, true])
  })

  it('the Grey Marches: getting lost is easier under clear skies (not in forests) and harder the day after', () => {
    const engine = createOracleEngine({ registry, random: seeded('lost') })
    const twice = (context: Record<string, unknown>) =>
      !!engine.resolve('grey-marches/getting-lost', qualify(context)).resolution.rolls[0].discarded
    expect(twice({ weather: 'grey' })).toBe(false)
    expect(twice({ weather: 'clear' })).toBe(true)
    expect(twice({ weather: 'clear', terrain: 'dense-forest' })).toBe(false)
    expect(twice({ yesterday: { lost: true } })).toBe(true)
    expect(twice({ weather: 'clear', yesterday: { lost: true } })).toBe(false)
  })

  it('the Grey Marches: roll modes from Core and of their own', () => {
    const engine = createOracleEngine({ registry, random: seeded('modes') })
    const reaction = registry.definitions.get('grey-marches/reaction')
    expect(reaction?.kind === 'table' && reaction.modes).toEqual([
      'core/advantage',
      'core/disadvantage',
    ])
    // Crossing carefully: three rolls, the middle one kept.
    const ford = engine.resolve('grey-marches/ford', { odds: 'high' }, undefined, {
      mode: 'grey-marches/careful',
    }).resolution
    expect(ford.mode).toBe('grey-marches/careful')
    const totals = [ford.rolls[0].total, ...ford.rolls[0].discarded!.map((d) => d.total)].sort(
      (a, b) => a - b,
    )
    expect(totals[1]).toBe(ford.rolls[0].total)
  })

  it('the Grey Marches: rules, stats, calendar, weather and roll modes translated in locales/', () => {
    const system = marches()
    const es = (text: unknown) => (text as Record<string, string> | undefined)?.es
    expect(
      es(system.rules.actions?.forage && (system.rules.actions.forage as { name?: unknown }).name),
    ).toBe('Buscar comida')
    expect(es(system.rules.checks?.find((c) => c.event === 'FORAGE_CHECK_REQUIRED')?.name)).toBe(
      'Buscar comida',
    )
    expect(es(system.bindings?.stats?.survival?.name)).toBe('Supervivencia')
    expect(es(system.rules.modes.horse.name)).toBe('A caballo')
    expect(es(system.partySheet?.def.values.fodder?.name)).toBe('Forraje')
    expect(es(system.calendar?.def.months[0].name)).toBe('Deshielo')
    expect(es(system.weather?.['grey-marches/sky']?.states.clear.name)).toBe('Cielo despejado')
    expect(es(registry.rollModes.get('grey-marches/careful')?.name)).toBe('Con cuidado')
  })

  it('the Grey Marches: fatigue is their own rule, written as day-end checks with effects', () => {
    const system = marches()
    const world = row([{ terrain: 'plains' }, { terrain: 'plains' }])
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded('fatigue') }),
      locale: 'en',
    }
    const { session } = startTrip({ system, location: '0', season: 'summer' })
    expect(session.stats.fatigue).toBe(0)
    // A night with no food: no camping (camp needs food), the night passes in the open; the
    // day ended short, fatigue +1, and hunger is rolled.
    const hungry = supplied(session, 0, 0)
    const night = stepTrip(options, hungry, {
      type: 'wait',
      until: session.travel.time + 24 * 60,
    })
    expect(night.entries).toContainEqual(
      expect.objectContaining({
        code: 'CHECK_EFFECTS',
        data: expect.objectContaining({ event: 'HUNGRY_DAY' }),
      }),
    )
    expect(night.entries.some((e) => e.code === 'HALT_WITHOUT')).toBe(true)
    expect(
      night.entries.some(
        (e) => e.code === 'ORACLE_RESULT' && e.data?.event === 'HUNGER_CHECK_REQUIRED',
      ),
    ).toBe(true)
    expect(night.state.stats.fatigue).toBeGreaterThanOrEqual(1)
    // A fed night eases it, never below 0.
    const fed = supplied(night.state, 5, 0)
    const tired = night.state.stats.fatigue
    const camped = stepTrip(options, fed, { type: 'action', id: 'camp' })
    // (unless the next dawn is stormy: fatigue +1 then)
    const stormy = camped.entries.some((e) => e.code === 'SAID' && e.data?.action === 'stormy-dawn')
    expect(camped.state.stats.fatigue).toBe(tired - 1 + (stormy ? 1 : 0))
    const fresh = stepTrip(options, { ...session }, { type: 'action', id: 'camp' }).state
    expect(fresh.stats.fatigue).toBe(0)
  })

  describe('the Grey Marches camp and rest only with food left and fatigue under 10', () => {
    const system = marches()
    const options = {
      system,
      world: row(Array.from({ length: 30 }, () => ({ terrain: 'plains' }))),
      oracle: createOracleEngine({ registry, random: seeded('camp-rest') }),
      locale: 'en',
      // The weather too: every run the same.
      random: seeded('camp-rest-weather'),
    }
    const trip = (food: number, fatigue: number): SessionState => {
      const started = startTrip({ system, location: '0', season: 'summer' }).session
      // Past the first dawn and its checks (its omen may be a cache of food).
      const session = stepTrip(options, started, {
        type: 'wait',
        until: calendarOf(system).at(started.travel.day, '07:00'),
      }).state
      return { ...supplied(session, food, 0), stats: { ...session.stats, fatigue } }
    }
    const took = (entries: { code: string; data?: Record<string, unknown> }[], id: string) =>
      entries.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === id)

    it('rests with food and fatigue under 10: two hours, fatigue −1', () => {
      const before = trip(3, 4)
      const { state, entries } = stepTrip(options, before, { type: 'action', id: 'rest' })
      expect(took(entries, 'rest')).toBe(true)
      expect(state.travel.time).toBe(before.travel.time + 120)
      expect(state.stats.fatigue).toBe(3)
    })

    for (const [food, fatigue, why] of [
      [0, 4, 'hungry'],
      [3, 10, 'exhausted'],
      [0, 12, 'both'],
    ] as const)
      it(`can’t rest or camp ${why} (food ${food}, fatigue ${fatigue}): nothing happens`, () => {
        const before = trip(food, fatigue)
        for (const id of ['rest', 'camp']) {
          const { state, entries } = stepTrip(options, before, { type: 'action', id })
          expect(took(entries, id)).toBe(false)
          expect(state.travel.time).toBe(before.travel.time)
          expect(state.stats.fatigue).toBe(fatigue)
        }
      })

    it('at nightfall, fed, the party camps; hungry or exhausted, the night passes without it', () => {
      const night = (food: number, fatigue: number) => {
        const before = trip(food, fatigue)
        const nightfall = before.travel.time + 14 * 60
        return stepTrip(options, before, { type: 'wait', until: nightfall + 60 })
      }
      const fed = night(3, 4)
      expect(took(fed.entries, 'camp')).toBe(true)
      expect(fed.entries.some((e) => e.code === 'HALT_WITHOUT')).toBe(false)
      for (const [food, fatigue] of [
        [0, 4],
        [3, 10],
      ]) {
        const out = night(food, fatigue)
        expect(took(out.entries, 'camp')).toBe(false)
        expect(out.entries).toContainEqual(
          expect.objectContaining({
            code: 'HALT_WITHOUT',
            data: expect.objectContaining({
              action: 'camp',
              because: expect.objectContaining({ condition: 'when' }),
            }),
          }),
        )
        // No fed night's relief: fatigue never goes down.
        expect(out.state.stats.fatigue).toBeGreaterThanOrEqual(fatigue)
      }
    })

    it('lost and hungry, waiting until dawn gets the party out of a day it can do nothing in', () => {
      const lost = trip(0, 4)
      // A guide who won't lose them again the next morning: yesterday's `lost` goes.
      const stuck = {
        ...lost,
        stats: { ...lost.stats, navigation: 6 },
        dayVars: { lost: true },
      }
      // The system's dawn is a part of its calendar's day (`part.morning`).
      const dawn = calendarOf(system).at(
        stuck.travel.day + 1,
        tripStart(system.rules, calendarOf(system)),
      )
      const { state, entries } = stepTrip(options, stuck, { type: 'wait', until: dawn })
      expect(state.travel.time).toBeGreaterThanOrEqual(dawn)
      expect(entries.some((e) => e.code === 'HALT_WITHOUT')).toBe(true)
      expect(state.dayVars?.lost).toBeUndefined()
    })

    it('travelling on hungry passes the night in the open and marches at dawn', () => {
      let state = trip(0, 2)
      state = stepTrip(options, state, { type: 'setDestination', place: '29' }).state
      // March the first day until night falls (the party can't camp).
      const day = state.travel.day
      for (let i = 0; i < 10 && state.travel.day === day; i++) {
        const out = stepTrip(options, state, { type: 'travel' })
        state = out.state
        // Lost for the day (a value that blocks travel), or a storm that stops the march: wait
        // for the next march instead.
        const reason = out.entries.findLast((e) => e.code === 'TRAVEL_STOPPED')?.data?.reason
        if (reason === 'value' || reason === 'conditions')
          state = stepTrip(options, state, { type: 'waitForMarch' }).state
        while (state.travel.pendingChecks.length)
          state = stepTrip(options, state, {
            type: 'resolveCheck',
            id: state.travel.pendingChecks[0].id,
          }).state
      }
      expect(state.travel.day).toBeGreaterThan(day)
      expect(state.journal.some((e) => e.code === 'HALT_WITHOUT')).toBe(true)
      // On the way again the next day (unless the hungry hirelings refuse: a value; or the
      // day's storm stops the march).
      const where = state.travel.location
      const next = stepTrip(options, state, { type: 'travel', until: 'place' })
      const refused = next.state.journal.some(
        (e) =>
          e.code === 'TRAVEL_STOPPED' &&
          (e.data?.reason === 'value' || e.data?.reason === 'conditions'),
      )
      expect(next.state.travel.location !== where || refused).toBe(true)
      expect(
        state.journal.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'camp'),
      ).toBe(false)
    })
  })

  it('the Grey Marches: after the dawn’s weather, a stormy dawn and getting lost see it', () => {
    const system = marches()
    const options = {
      system,
      world: row([{ terrain: 'plains' }, { terrain: 'plains' }]),
      oracle: createOracleEngine({ registry, random: seeded('stormy') }),
      locale: 'en',
      random: seeded('stormy-weather'),
    }
    const { session } = startTrip({ system, location: '0', season: 'summer' })
    const fed = supplied(session, 99, 99)
    const { state } = stepTrip(options, fed, {
      type: 'wait',
      until: session.travel.time + 40 * 1440,
    })
    const dawns = state.journal.filter((e) => e.code === 'WEATHER_ROLLED')
    expect(dawns.length).toBeGreaterThanOrEqual(40)
    const storms = dawns.filter((e) => e.data?.weather === 'storm').map((e) => e.time)
    // Each stormy dawn, and only those: the action right after the weather's check (`on:
    // checks.WEATHER_CHECK_REQUIRED`) wears the Company down…
    const worn = state.journal
      .filter((e) => e.code === 'SAID' && e.data?.action === 'stormy-dawn')
      .map((e) => e.time)
    expect(storms.length).toBeGreaterThan(0)
    expect(worn).toEqual(storms)
    // …and getting lost, decided after it at the same dawn, isn't rolled in a storm.
    const stayed = state.journal
      .filter((e) => e.code === 'CHECK_SKIPPED' && e.data?.check === 'NAVIGATION_CHECK_REQUIRED')
      .map((e) => e.time)
    expect(stayed).toEqual(storms)
  })

  it('the Grey Marches eat by themselves as each day ends: food, and fodder on horseback', () => {
    const system = marches()
    const world = row([{ terrain: 'plains' }, { terrain: 'plains' }])
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded('eat') }),
      locale: 'en',
    }
    const { session } = startTrip({ system, location: '0', season: 'summer' })
    const riding = supplied({ ...session, travel: { ...session.travel, mode: 'horse' } }, 2, 0)
    // Waiting a whole day out, without camping: the day still ends with the eat action.
    const day = stepTrip(options, riding, { type: 'advanceTime', minutes: 24 * 60 })
    expect([food(day.state), fodder(day.state)]).toEqual([1, 0])
    expect(day.entries).toContainEqual(
      expect.objectContaining({
        code: 'ACTION_TAKEN',
        data: expect.objectContaining({ action: 'eat', on: 'time.day-end' }),
      }),
    )
    // No fodder left: it stops at its minimum (0), and the journal says so.
    expect(day.entries).toContainEqual(
      expect.objectContaining({
        code: 'LIMIT_REACHED',
        data: expect.objectContaining({ path: 'party.values.fodder', limit: 'min' }),
      }),
    )
    // The eat action isn't a button.
    expect(system.rules.actions?.eat).toMatchObject({ on: 'time.day-end' })
  })

  it('says who rolls a table: other tables, steps and bindings, in each system that has it', async () => {
    const { rolledBy } = await import('@open-tabletop/oracle-ui')
    const at = (pack: string, id: string) => {
      const def = registry.definitions.get(`${pack}/${id}`)!
      return rolledBy(registry, def).map(
        ({ system, use }) => `${system.id} ${use.at.kind} ${use.at.id} ${use.at.path}`,
      )
    }
    // The reaction: rolled by the encounters' entries.
    expect(
      at('grey-marches', 'reaction').some((w) =>
        w.startsWith('grey-marches table encounter entries.'),
      ),
    ).toBe(true)
    // Delving a ruin: an action's step.
    expect(at('grey-marches', 'ruin-delve')).toContain(
      'grey-marches travel-rules default actions.delve.do[2].roll',
    )
    // The encounters: a binding.
    expect(at('grey-marches', 'encounter').some((w) => w.includes('bindings default on.'))).toBe(
      true,
    )
  })

  it("the Grey Marches' land ahead, from a terrain their rules know, only makes terrains they know", () => {
    const known = [...Object.keys(marches().rules.terrains), 'lake', 'sea', 'deep-sea']
    const file = bundledPacks
      .find((p) => p.root.endsWith('grey-marches') && !p.personal)!
      .files.find((f) => f.path.endsWith('discovery.yaml'))!
    type Entry = {
      when?: { 'from.terrain'?: string[] }
      table?: string
      set?: { terrain?: string }
    }
    const tables = new Map(
      parseAllDocuments(file.content)
        .map((d) => d.toJS() as { kind?: string; id?: string; entries?: Entry[] })
        .filter((d) => d?.kind === 'table')
        .map((d) => [d.id!, d.entries ?? []]),
    )
    // The tables The land ahead rolls from a terrain the rules know, and what they set.
    const reached = tables
      .get('next-terrain')!
      .filter((e) => e.table && (e.when?.['from.terrain'] ?? []).some((t) => known.includes(t)))
      .map((e) => e.table!.replace(/^table\./, ''))
    expect(reached.length).toBeGreaterThan(2)
    for (const id of reached)
      for (const e of tables.get(id) ?? [])
        if (e.set?.terrain) expect(known, `${id} → ${e.set.terrain}`).toContain(e.set.terrain)
  })

  it("Core's plain land grows coherent land, water too, of the Generic rules' terrains", () => {
    const core = travelSystems(registry).systems.find((s) => s.id === 'core')!
    const model = core.land!['core/default']
    for (const terrain of landTerrains(model))
      expect(Object.keys(core.rules.terrains)).toContain(terrain)
    const patch = landPatch(model, seeded('plain'), 16)
    const terrains = [...patch.values()]
    expect(terrains).toHaveLength(256)
    expect(terrains).toContain('lake')
    // Land gathers: most hexes have a neighbour of their own terrain.
    const cols = 16
    const same = [...patch].filter(([key, t]) => {
      const [c, r] = key.split(',').map(Number)
      return [
        [c - 1, r],
        [c + 1, r],
        [c, r - 1],
        [c, r + 1],
      ].some(([x, y]) => x >= 0 && y >= 0 && x < cols && patch.get(`${x},${y}`) === t)
    })
    expect(same.length / patch.size).toBeGreaterThan(0.7)
  })

  it('the Grey Marches discover a map whose terrains their rules know', () => {
    const system = marches()
    expect(system.bindings?.discover?.reveal).toBe('neighbors')
    const cells = Array.from({ length: 12 }, (_, i) =>
      i === 0 ? { terrain: 'forest', tags: [] } : { tags: [] },
    )
    const found: Record<string, { terrain?: string }> = {}
    let { session } = startTrip({ system, location: '0', season: 'summer' })
    const options = {
      system,
      world: row(cells),
      oracle: createOracleEngine({ registry, random: seeded('marches-discovery') }),
      // The weather too: unseeded, it changed the trip (and what it found) from run to run.
      random: seeded('marches-discovery-weather'),
      locale: 'es',
      discover: 'neighbors' as const,
    }
    for (const action of [
      { type: 'setDestination', place: '11' },
      { type: 'travel' },
      { type: 'action', id: 'camp' },
      { type: 'travel' },
      { type: 'action', id: 'camp' },
      { type: 'travel' },
    ] as const) {
      const step = stepTrip(options, session, action)
      session = step.state
      Object.assign(found, step.discovered)
    }
    const terrains = Object.values(found).flatMap((d) => (d.terrain ? [d.terrain] : []))
    expect(terrains.length).toBeGreaterThan(0)
    const known = [...Object.keys(system.rules.terrains), 'lake', 'sea', 'deep-sea']
    for (const terrain of terrains) expect(known).toContain(terrain)
  })

  it('Core’s growing threat strikes with a twist when full, and starts over', () => {
    // A system of one's own bringing Core's clock and the world's reaction to it.
    const files = [
      ...engineFiles(bundledPacks.filter((p) => !p.personal)),
      {
        path: 'mine/pack.yaml',
        content:
          "id: mine\nversion: 0.1.0\nlocale: en\nformat: 15\ndependencies: { core: '>=0.1.0' }\n",
      },
      {
        path: 'mine/system.yaml',
        content: 'kind: system\nclocks: core/clocks.threat\nworld: core/world.threat\n',
      },
    ]
    const own = loadPacks(files).registry
    const { systems, problems } = travelSystems(own)
    expect(problems).toEqual([])
    const mine = systems.find((x) => x.id === 'mine')!
    const host: WorldHost = {
      calendar: calendarOf(mine),
      clocks: mine.clocks,
      world: mine.world,
      oracle: createOracleEngine({ registry: own, random: seeded(3) }),
      random: seeded(3),
      locale: 'es',
      fallback: 'en',
      words: {
        clockFull: (full) =>
          [...full.lines.map((l) => ('say' in l ? l.say : l.text)), full.then].join(' '),
        reaction: () => '',
        reactionsStopped: () => '',
        factionLine: () => '',
        answered: () => '',
      },
    }
    const started = startWorld({ campaign: createCampaign('c') }, 0, host)
    const threat = started.campaign.world!.clocks[0]
    expect(threat).toMatchObject({ ref: 'the-threat-grows', name: 'La amenaza crece', filled: 0 })
    const done = worldAct(started, { type: 'tick', id: threat.id, segments: 6 }, host)
    expect(done.filled[0].text).toMatch(/^La amenaza golpea\. .+ Piensa qué significa .+ reset$/)
    // The world waits for the player to take it in; it starts over once they go on.
    expect(done.campaign.waiting).toMatchObject({
      reaction: 'strikes',
      text: 'Piensa qué significa aquí el giro, y luego sigue.',
    })
    expect(done.campaign.world!.clocks[0].filled).toBe(6)
    expect(worldAnswer(done, host).campaign.world!.clocks[0].filled).toBe(0)
  })
})
