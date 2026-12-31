import { createOracleEngine, formatDiagnostic, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import {
  applyResult,
  newMember,
  partyOf,
  startChoices,
  startTrip,
  stepTrip,
  travelSystems,
  tripAvailability,
  type SessionState,
  advanceMember,
  rollsAgain,
  stepRolls,
} from '@open-tabletop/session'
import { oracleOf, playingWith } from '@open-tabletop/campaign'
import { buildProblems, valuesNow, advancesReady } from '@open-tabletop/character-engine'
import {
  createTravelEngine,
  initialTravelState,
  type TravelWorld,
} from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { engineFiles } from '@open-tabletop/pack-ui'

/**
 * Personal-use packs (packs-private/, a private checkout): they're only here on machines
 * that have it, so these tests skip elsewhere. They play the rules, not the content.
 */
const personal = bundledPacks.filter((p) => p.personal)

// Read once for every test: reading all the packs takes seconds.
const read = loadPacks(engineFiles(bundledPacks))
const systemsRead = travelSystems(read.registry)
const kal = personal.some((p) => p.root === 'kal-arath')

describe.skipIf(!kal)('Kal-Arath (personal use)', () => {
  const { registry, diagnostics } = read
  const system = () => systemsRead.systems.find((s) => s.id === 'kal-arath')!
  const plains: TravelWorld = {
    km: () => 30,
    place: (hex) => (['0', '1', '2'].includes(hex) ? { terrain: 'grassland' } : null),
    neighbors: (hex) =>
      [String(Number(hex) - 1), String(Number(hex) + 1)].filter((h) => +h >= 0 && +h < 3),
    distance: (a, b) => Math.abs(Number(a) - Number(b)),
    connections: () => [],
  }
  const options = (seed: string) => ({
    system: system(),
    world: plains,
    oracle: createOracleEngine({ registry, random: seeded(seed) }),
    locale: 'es',
  })

  it('has no fatigue: it is not one of its rules', () => {
    expect(system().bindings?.stats?.fatigue).toBeUndefined()
    const { session } = startTrip({ system: system(), location: '0', season: 'spring' })
    const night = stepTrip(
      options('nofatigue'),
      { ...session, travel: { ...session.travel, resources: { food: 0 } } },
      { type: 'action', id: 'camp' },
    ).state
    expect(night.stats.fatigue).toBeUndefined()
  })

  it('loads without problems', () => {
    expect(diagnostics.map(formatDiagnostic)).toEqual([])
    expect(systemsRead.problems.map(formatDiagnostic)).toEqual([])
  })

  it('forages: halves the day, once a day, and what is found adds to the food', () => {
    let gainedSomething = false
    for (let i = 0; i < 20; i++) {
      const { session } = startTrip({ system: system(), location: '0', season: 'spring' })
      session.dayVars = {}
      const { state, entries } = stepTrip(options(`forage-${i}`), session, {
        type: 'action',
        id: 'forage',
      })
      expect(entries.some((e) => e.data?.event === 'FORAGE_CHECK_REQUIRED')).toBe(true)
      expect(state.travel.speedToday).toBe(0.5)
      const gained = state.party!.values.rations - session.party!.values.rations
      expect([0, 1, 3, 5]).toContain(gained)
      gainedSomething ||= gained > 0
    }
    expect(gainedSomething).toBe(true)
  })

  it('rolls foraging and getting lost with advantage for a Forager and Good Bearing, finding the way with disadvantage', () => {
    const engine = createOracleEngine({ registry, random: seeded('explorer') })
    // Advantage and disadvantage are a die more, the best or worst kept (`3d6` for `2d6`).
    const twice = (id: string, context: Record<string, unknown>) =>
      engine
        .resolve(id, context)
        .resolution.rolls[0]?.terms.some((t) => t.kind === 'dice' && t.rolls.length > 1) ?? false
    expect(twice('kal-arath/forage', {})).toBe(false)
    // The abilities are read as the best of the party (`party.highest.values.*`).
    const best = (values: Record<string, number>) => ({ party: { highest: { values } } })
    expect(twice('kal-arath/forage', best({ forrajeador: 1 }))).toBe(true)
    expect(twice('kal-arath/lost-check', { yesterday: { lost: true } })).toBe(true)
    expect(
      twice('kal-arath/lost-check', { ...best({ rumbo: 1 }), yesterday: { lost: true } }),
    ).toBe(false)
    // A Discoverer finds points of interest on 4–6.
    const found = (descubridor: number) =>
      Array.from(
        { length: 200 },
        () =>
          engine.resolve('kal-arath/poi-check', best({ descubridor })).resolution.value.found ===
          true,
      ).filter(Boolean).length
    expect(found(1)).toBeGreaterThan(found(0))
  })

  it('makes a character as the book: 4 points, none over +2, one at -1 for a point more, PV 1d6 + RES', () => {
    const sheet = system().sheet!.def
    expect(buildProblems(sheet, { fue: 2, res: 2 })).toEqual([])
    expect(buildProblems(sheet, { fue: 2, res: 2, agi: 1, pre: -1 })).toEqual([])
    expect(buildProblems(sheet, { fue: 3, res: 1 })).toContainEqual({
      code: 'ABOVE_MAX',
      value: 'fue',
      max: 2,
    })
    expect(buildProblems(sheet, { fue: 2, res: 2, agi: 2, pre: -1, int: -1 })).toContainEqual({
      code: 'TOO_MANY_LOWER',
      lower: 1,
    })
    for (let i = 0; i < 20; i++) {
      const tough = newMember(partyOf(system()), { id: `h${i}`, values: { res: 2, fue: 2 } })
      const max = tough.values['pv-max']!
      expect(max).toBeGreaterThanOrEqual(3)
      expect(max).toBeLessThanOrEqual(8)
      expect(tough.values.pv).toBe(max)
      expect([10, 20, 30, 40, 50, 60]).toContain(tough.values.plata)
    }
  })

  it('chooses a weapon of the price list as the character is made, none given elsewhere', () => {
    const [arma] = startChoices(system())
    expect(arma!.id).toBe('arma')
    expect(arma!.entries).toContain('espada')
    expect(arma!.entries).toContain('arco-largo')
    expect(arma!.entries).not.toContain('espada-runica')
    expect(arma!.entries).not.toContain('escudo')
    const made = newMember(partyOf(system()), { id: 'w' }, { arma: ['lanza'] })
    expect(made.items?.find((i) => i.id === 'lanza')?.place).toBe('manos')
    expect(newMember(partyOf(system()), { id: 'x' }).items ?? []).toEqual([])
  })

  /** A trip with one character, Urth, standing in the plains. */
  const withUrth = (values: Record<string, number> = {}) => {
    const urth = newMember(partyOf(system()), {
      id: 'urth',
      name: 'Urth',
      values: { fue: 2, res: 1, agi: 1, pv: 6, 'pv-max': 6, ...values },
    })
    return startTrip({ system: system(), location: '0', season: 'spring', members: [urth] }).session
  }
  /** The entry a table came out on, among a step's journal lines. */
  const rolled = (entries: { data?: Record<string, unknown> }[], table: string) =>
    entries
      .flatMap((e) => (e.data?.rolls as { source: string; entry?: string }[] | undefined) ?? [])
      .find((r) => r.source === table)?.entry
  const urth = (s: SessionState) => s.members!.find((m) => m.id === 'urth')!

  it('tests the stat chosen: 2d6 + it against 8, doubles 6 and doubles 1 critical', () => {
    const engine = createOracleEngine({ registry, random: seeded('test') })
    const seen = new Set<string>()
    for (let i = 0; i < 400; i++) {
      const r = engine.resolve('kal-arath/test', {
        params: { stat: 'fue' },
        acting: { values: { fue: 2 } },
      }).resolution
      const id = r.entry!
      const total = r.rolls[0]!.total
      seen.add(id)
      if (id === 'critical') expect(total).toBe(14)
      if (id === 'fumble') expect(total).toBe(4)
      if (id === 'success') expect(total).toBeGreaterThanOrEqual(8)
      if (id === 'failure') expect(total).toBeLessThan(8)
    }
    expect([...seen].sort()).toEqual(['critical', 'failure', 'fumble', 'success'])
    // In a trip, the action asks which stat, then rolls whoever acts.
    let done = stepTrip(
      options('test-trip'),
      { ...withUrth(), acting: 'urth' },
      {
        type: 'action',
        id: 'test',
      },
    )
    expect(done.state.travel.waiting).toBeTruthy()
    done = stepTrip(options('test-trip'), done.state, { type: 'resume', choice: 'otra' })
    done = stepTrip(options('test-trip'), done.state, { type: 'resume', choice: 'fue' })
    expect(done.entries.some((e) => e.data?.table === 'kal-arath/test')).toBe(true)
  })

  it('rolls the Death table at 0 PV, its result kept on the sheet', () => {
    const results = new Set<string>()
    for (let i = 0; i < 60; i++) {
      const s = withUrth()
      const done = stepTrip(
        options(`death-${i}`),
        applyResult(s, { effects: { 'characters.urth.values.pv': '=0' } }, {}, partyOf(system())),
        { type: 'advanceTime', minutes: 1 },
      )
      const u = urth(done.state)
      const id = rolled(done.entries, 'kal-arath/death')
      expect(id).toBeDefined()
      results.add(id!)
      if (id === 'unconscious')
        expect(Object.keys(u.conditions)).toEqual(
          expect.arrayContaining(['inconsciente', 'fuera-de-accion']),
        )
      if (id === 'pierced') expect(u.values['pv-max']).toBe(5)
      if (id === 'dead') expect(u.conditions.muerto).toBeDefined()
    }
    expect(results.size).toBeGreaterThan(3)
  })

  it('heals 1d6 + RES at camp, only with a ration and a quiet night', () => {
    const hurt = { pv: 2 }
    // At camp: healed unless the rations ran out or something came in the night.
    let healed = 0
    let unhealed = 0
    for (let i = 0; i < 30; i++) {
      for (const rations of [5, 0]) {
        const camp = withUrth(hurt)
        camp.party = { ...camp.party!, values: { ...camp.party!.values, rations } }
        const night = stepTrip(options(`camp-${i}`), camp, { type: 'action', id: 'camp' })
        const quiet = rolled(night.entries, 'kal-arath/camp') === 'quiet'
        const pv = urth(night.state).values.pv!
        if (rations > 0 && quiet) {
          expect(pv).toBeGreaterThanOrEqual(3)
          healed++
        } else {
          expect(pv).toBe(2)
          unhealed++
        }
      }
    }
    expect(healed).toBeGreaterThan(0)
    expect(unhealed).toBeGreaterThan(30)
  })

  /** Urth fights those given, attacking the first of them with a sword in hand each turn. */
  function fight(
    foes: Record<string, number>,
    seed: string,
    values: Record<string, number> = {},
    gear: Record<string, number> = { espada: 1 },
    weapon = 'espada',
  ) {
    const rules = partyOf(system())
    const present = Object.fromEntries(Object.entries(foes).map(([t, n]) => [`present.${t}`, n]))
    const carried = Object.fromEntries(
      Object.entries(gear).map(([id, n]) => [`characters.urth.items.${id}`, n]),
    )
    let s = applyResult(
      { ...withUrth(values), foesAtOnce: true },
      { effects: { ...carried, ...present } },
      {},
      rules,
    )
    const opts = options(seed)
    let done = stepTrip(opts, s, { type: 'action', id: 'fight' })
    const entries = [...done.entries]
    for (let turn = 0; turn < 120 && done.state.encounter; turn++) {
      s = done.state
      if (s.travel.waiting) done = stepTrip(opts, s, { type: 'resume' })
      else {
        const foe = s.present!.find((p) => p.at === s.travel.location)!.character.id
        const action = urth(s).conditions.inmovilizado ? 'break-free' : 'attack'
        done = stepTrip(opts, s, { type: 'action', id: action, with: { foe, weapon } })
      }
      entries.push(...done.entries)
    }
    return { state: done.state, entries }
  }
  const tables = (entries: { data?: Record<string, unknown> }[]) =>
    entries.flatMap(
      (e) => (e.data?.rolls as { source: string; entry?: string }[] | undefined) ?? [],
    )

  it('fights: initiative by side, 2d6 + FUE against 8, damage less armour, evading on their turns', () => {
    let won = 0
    let hurt = 0
    for (let i = 0; i < 20; i++) {
      const { state, entries } = fight({ kuyu: 2 }, `kuyu-${i}`, {
        fue: 2,
        agi: 1,
        pv: 12,
        'pv-max': 12,
      })
      const codes = entries.map((e) => e.code)
      expect(codes).toContain('ENCOUNTER_STARTED')
      expect(codes).toContain('ENCOUNTER_ENDED')
      const rolled = tables(entries).map((r) => r.source)
      expect(rolled).toContain('kal-arath/initiative')
      expect(rolled).toContain('kal-arath/attack-roll')
      if (rolled.includes('kal-arath/evade')) hurt++
      if (!state.present?.some((p) => p.at === state.travel.location)) won++
      // The fight's own conditions are gone once it's over.
      expect(urth(state).conditions.intimidado).toBeUndefined()
    }
    // Two Kuyu are no easy fight for one: some go to the Death table and out of action.
    expect(won).toBeGreaterThan(5)
    expect(hurt).toBeGreaterThan(5)
  })

  it('a Kuyu hit for 1d6 less its shield; a critical doubles the die', () => {
    const engine = createOracleEngine({ registry, random: seeded('dmg') })
    let crits = 0
    for (let i = 0; i < 300; i++) {
      const r = engine.resolve('kal-arath/attack', {
        params: { foe: 'k', weapon: 'espada' },
        acting: {
          values: { fue: 2, castigo: 0, critico: 0 },
          conditions: {},
          items: { espada: { name: 'Espada', count: 1, tags: ['weapon', 'mediana'] } },
        },
        characters: {
          k: {
            name: 'Kuyu',
            values: { armadura: 1, 'pv-max': 6, pv: 6 },
            tags: [],
            conditions: {},
          },
        },
      }).resolution
      const v = r.value as Record<string, unknown>
      const hit = v.hit as Record<string, unknown>
      if (hit.lands !== 1) continue
      const blade = Number(v.blade)
      expect(Number(v.dealt)).toBe(Math.max(0, blade * Number(hit.mult) - 1))
      if (hit.mult === 2) crits++
    }
    expect(crits).toBeGreaterThan(0)
  })

  it('morale: half of them fallen, or their leader, and they may run', () => {
    let ran = false
    for (let i = 0; i < 30 && !ran; i++) {
      const { entries } = fight({ 'steppe-jackal': 4 }, `morale-${i}`, {
        fue: 3,
        agi: 3,
        pv: 30,
        'pv-max': 30,
      })
      const morale = tables(entries).filter((r) => r.source === 'kal-arath/morale')
      ran ||= morale.some((r) => r.entry === 'break')
    }
    expect(ran).toBe(true)
  })

  it('heals 1 + RES once a fight is over', () => {
    for (let i = 0; i < 10; i++) {
      const { state, entries } = fight({ beastling: 1 }, `after-${i}`, {
        fue: 3,
        res: 2,
        pv: 4,
        'pv-max': 30,
      })
      if (urth(state).conditions.muerto) continue
      const last = entries.findLastIndex((e) => e.code === 'ENCOUNTER_ENDED')
      expect(last).toBeGreaterThan(-1)
      const changed = entries
        .slice(last)
        .filter((e) => e.code === 'CHANGED' && String(e.data?.path) === 'characters.urth.values.pv')
      expect(changed.length).toBeGreaterThan(0)
    }
  })

  /** A generator's fields as a test reads them, its tables' own fields inside. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type Fields = Record<string, any>
  /** Urth carrying the items given (each to the first place it fits), and the session. */
  const geared = (gear: Record<string, number>, values: Record<string, number> = {}) =>
    applyResult(
      withUrth(values),
      {
        effects: Object.fromEntries(
          Object.entries(gear).map(([id, n]) => [`characters.urth.items.${id}`, n]),
        ),
      },
      {},
      partyOf(system()),
    )
  const sheet = () => system().sheet!.def
  const now = (s: SessionState) => valuesNow(sheet(), urth(s))

  it('gear: armour worn and a shield in hand count, FUE + 8 items carried, more overloads, double stops', () => {
    const s = geared({ espada: 1, escudo: 1, 'armadura-ligera': 1, yelmo: 1, amuleto: 1 })
    const u = urth(s)
    const place = (id: string) => u.items!.find((i) => i.id === id)!.place
    expect(place('espada')).toBe('manos')
    expect(place('escudo')).toBe('manos')
    expect(place('armadura-ligera')).toBe('cuerpo')
    expect(place('yelmo')).toBe('cabeza')
    expect(place('amuleto')).toBe('cuello')
    // Leather 1, shield 1, amulet 1.
    expect(now(s).armadura).toBe(3)
    expect(now(s).capacidad).toBe(10)
    expect(now(s).carga).toBe(5)
    expect(u.conditions.sobrecargado).toBeUndefined()
    // A great axe takes both hands: with a sword and shield there, it goes to the bag.
    const axe = geared({ espada: 1, escudo: 1, 'gran-hacha': 1 })
    expect(urth(axe).items!.find((i) => i.id === 'gran-hacha')!.place).toBe('bolsa')
    // Eleven things for FUE 2: overloaded; twenty, no moving.
    const heavy = geared({ lingote: 11 })
    expect(urth(heavy).conditions.sobrecargado).toBeDefined()
    expect(urth(heavy).conditions.aplastado).toBeUndefined()
    const stuck = geared({ lingote: 20 })
    expect(urth(stuck).conditions.aplastado).toBeDefined()
  })

  it('attacks with the weapon in hand: its size gives its die, a flail ignores shields, two weapons roll both', () => {
    const engine = createOracleEngine({ registry, random: seeded('gear') })
    const items = {
      'gran-hacha': { name: 'Gran hacha', count: 1, tags: ['weapon', 'pesada', 'derriba'] },
      mayal: {
        name: 'Mayal',
        count: 1,
        tags: ['weapon', 'mediana', 'contundente', 'ignora-escudos'],
      },
      daga: { name: 'Daga', count: 1, tags: ['weapon', 'ligera', 'lanzable'] },
      espada: { name: 'Espada', count: 1, tags: ['weapon', 'mediana', 'contraataque'] },
      'espada-maestra': {
        name: 'Espada maestra',
        count: 1,
        dano: 1,
        tags: ['weapon', 'mediana', 'obra-maestra'],
      },
    }
    const attack = (
      weapon: string,
      values: Record<string, number> = {},
      foe: Record<string, number> = {},
      como?: string,
    ) =>
      engine.resolve('kal-arath/attack', {
        params: { foe: 'k', weapon, ...(como && { como }) },
        acting: {
          name: 'Urth',
          values: { fue: 3, agi: 0, castigo: 0, critico: 0, ...values },
          conditions: {},
          items,
        },
        characters: {
          k: {
            name: 'Kuyu',
            values: { armadura: 1, escudo: 1, 'pv-max': 30, pv: 30, ...foe },
            tags: [],
            conditions: {},
          },
        },
      }).resolution.value as Fields
    let heavy = 0
    let light = 0
    let dual = 0
    let fell = 0
    for (let i = 0; i < 400; i++) {
      const axe = attack('gran-hacha')
      if (axe.hit.lands === 1) {
        heavy += Number(axe.blade)
        expect(axe.arm.mode).toBe(1)
        if (axe.hit.mult === 2) {
          // The great axe's critical: double damage, and down it goes.
          expect(axe.critical.times).toBe(2)
          expect(String(axe.critical.effects?.['characters[foe].conditions.derribado'])).toBe(
            'true',
          )
          fell++
        }
      }
      const dagger = attack('daga')
      if (dagger.hit.lands === 1) light += Number(dagger.blade)
      // A flail: the Kuyu's armour 1 is its shield, so nothing stops it.
      const flail = attack('mayal')
      if (flail.hit.lands === 1) expect(flail.guard).toBe(0)
      const sword = attack('espada')
      if (sword.hit.lands === 1) expect(sword.guard).toBe(1)
      // A masterwork sword: +1 damage.
      const fine = attack('espada-maestra')
      if (fine.hit.lands === 1 && fine.hit.mult === 1)
        expect(fine.dealt).toBe(Math.max(0, Number(fine.blade) + 1 - 1))
      // A dagger and a sword in hand: two dice of damage, the better kept.
      const both = attack('espada', { ligeras: 1, medianas: 1, dobles: 2 })
      if (both.hit.lands === 1) {
        dual++
        expect(both.other).toBeDefined()
        expect(both.base).toBe(Math.max(Number(both.blade), Number(both.other)))
      }
      // Thrown, a dagger uses AGI.
      expect(attack('daga', {}, {}, 'lanzar').arm.stat).toBe('agi')
    }
    expect(heavy).toBeGreaterThan(light)
    expect(dual).toBeGreaterThan(0)
    expect(fell).toBeGreaterThan(0)
    // With the weapon's effect preferred, a mace's critical stuns instead of doubling.
    const mace = { name: 'Maza', count: 1, tags: ['weapon', 'mediana', 'contundente', 'aturde'] }
    let stunned = 0
    for (let i = 0; i < 400; i++) {
      const r = engine.resolve('kal-arath/attack', {
        params: { foe: 'k', weapon: 'maza' },
        acting: {
          values: { fue: 3, castigo: 0, critico: 1 },
          conditions: {},
          items: { maza: mace },
        },
        characters: {
          k: {
            name: 'Kuyu',
            values: { armadura: 0, 'pv-max': 30, pv: 30 },
            tags: [],
            conditions: {},
          },
        },
      }).resolution.value as Fields
      if (r.hit.mult !== 2) continue
      expect(r.critical.times).toBe(1)
      expect(Number(r.critical.effects['characters[foe].conditions.aturdido'])).toBe(1)
      stunned++
    }
    expect(stunned).toBeGreaterThan(0)
  })

  it('a shield sacrificed takes a blow whole and breaks; a fight with gear plays to its end', () => {
    let broke = 0
    for (let i = 0; i < 20 && !broke; i++) {
      const { state, entries } = fight(
        { 'pit-fighter': 1 },
        `shield-${i}`,
        { fue: 2, agi: 0, pv: 30, 'pv-max': 30, sacrificar: 1 },
        { espada: 1, escudo: 1, 'armadura-ligera': 1 },
      )
      const hits = tables(entries).filter((r) => r.source === 'kal-arath/pc-hurt')
      if (!hits.length) continue
      expect(hits[0]!.entry).toBe('shield')
      expect(urth(state).items!.some((it) => it.id === 'escudo')).toBe(false)
      expect(urth(state).values.sacrificar).toBe(0)
      broke++
    }
    expect(broke).toBe(1)
  })

  it('every treasure gives an item of the catalogue, to the bag of whoever has room', () => {
    const ids = partyOf(system()).itemIds ?? []
    expect(ids.length).toBeGreaterThan(50)
    const table = registry.definitions.get('kal-arath/treasure-items') as unknown as {
      entries: { key: string; effects?: Record<string, unknown> }[]
    }
    expect(table.entries).toHaveLength(36)
    for (const e of table.entries) {
      if (e.key === 'r64') continue
      const keys = Object.keys(e.effects ?? {})
      expect(keys, e.key).toHaveLength(1)
      expect(ids, e.key).toContain(keys[0]!.replace('party.items.', ''))
    }
    const s = applyResult(withUrth(), { effects: { 'party.items.tela': 3 } }, {}, partyOf(system()))
    expect(urth(s).items!.find((i) => i.id === 'tela')).toMatchObject({ count: 3, place: 'bolsa' })
  })

  it('trades in a settlement: buys at the price rolled if the silver reaches, sells at its worth', () => {
    const town: TravelWorld = {
      ...plains,
      place: (hex) => (hex === '0' ? { terrain: 'grassland', tags: ['asentamiento'] } : null),
    }
    const opts = (seed: string) => ({ ...options(seed), world: town })
    // Offered in a settlement only.
    expect(
      tripAvailability(opts('a'), { ...withUrth({ plata: 60 }), acting: 'urth' })['buy-2'],
    ).toBeUndefined()
    expect(tripAvailability(options('b'), { ...withUrth(), acting: 'urth' })['buy-2']).toBeDefined()
    let bought = 0
    let short = 0
    for (let i = 0; i < 20; i++) {
      let done = stepTrip(
        opts(`buy-${i}`),
        { ...withUrth({ plata: 35 }), acting: 'urth' },
        {
          type: 'action',
          id: 'buy-2',
          with: { item: 'escudo' },
        },
      )
      if (done.state.travel.waiting)
        done = stepTrip(opts(`buy-${i}`), done.state, { type: 'resume', choice: 'escudo' })
      const u = urth(done.state)
      const has = u.items?.some((it) => it.id === 'escudo') ?? false
      if (has) {
        bought++
        expect(u.values.plata).toBeLessThan(35)
      } else {
        short++
        expect(u.values.plata).toBe(35)
      }
    }
    expect(bought).toBeGreaterThan(0)
    expect(short).toBeGreaterThan(0)
    const rich = { ...geared({ 'collar-oro': 1 }, { plata: 10 }), acting: 'urth' }
    const sold = stepTrip(opts('sell'), rich, {
      type: 'action',
      id: 'sell',
      with: { item: 'collar-oro' },
    })
    expect(urth(sold.state).values.plata).toBe(70)
    expect(urth(sold.state).items?.some((it) => it.id === 'collar-oro') ?? false).toBe(false)
  })

  it(
    'a spider webs, a serpent coils, a ghoul paralyses: their own turns',
    { timeout: 90_000 },
    () => {
      const seen = new Set<string>()
      for (let i = 0; i < 25; i++)
        for (const foe of ['giant-spider', 'giant-serpent', 'ghoul'])
          for (const r of tables(
            fight({ [foe]: 1 }, `special-${foe}-${i}`, { fue: 2, agi: 0, pv: 25, 'pv-max': 25 })
              .entries,
          ))
            seen.add(`${r.source}:${r.entry}`)
      expect(seen).toContain('kal-arath/web:caught')
      expect(seen).toContain('kal-arath/coil:coiled')
      expect(seen).toContain('kal-arath/serpent-turn:crush')
      expect(seen).toContain('kal-arath/venom:paralysed')
    },
  )

  it('encounters bring the creatures they name, to fight', () => {
    const engine = createOracleEngine({ registry, random: seeded('adu') })
    const made = new Set<string>()
    for (let i = 0; i < 200; i++) {
      const r = engine.resolve('kal-arath/adu', {}).resolution
      for (const k of Object.keys((r.value.effects as object) ?? {})) made.add(k)
    }
    expect([...made]).toEqual(
      expect.arrayContaining([
        'present.ghoul',
        'present.skeleton-warrior',
        'present.legion-champion',
        'present.mercenary',
        'present.kuyu',
        'present.beastling',
      ]),
    )
  })

  it('chooses an ability as the character is made: kept as a card, a Fate Point more with Favor', () => {
    const hab = startChoices(system()).find((c) => c.id === 'habilidad')!
    expect(hab.entries).toContain('sigilo')
    expect(hab.entries).toContain('pericia-espadas')
    expect(hab.entries).not.toContain('espada')
    const made = newMember(partyOf(system()), { id: 'm' }, { habilidad: ['destino'] })
    expect(made.items?.find((i) => i.id === 'destino')?.place).toBe('habilidades')
    // What the ability adds is read with the value (`plus:`), as it's spent and given back.
    expect(valuesNow(sheet(), made).destino).toBe(2)
    expect(valuesNow(sheet(), newMember(partyOf(system()), { id: 'n' })).destino).toBe(1)
  })

  it('abilities change what the sheet reads: armour with or without it, initiative, attacks a round', () => {
    expect(now(geared({ 'armadura-ligera': 1, acorazado: 1 })).armadura).toBe(2)
    expect(now(geared({ 'armadura-ligera': 1, 'sin-armadura': 1 })).armadura).toBe(1)
    expect(now(geared({ 'sin-armadura': 2 })).armadura).toBe(2)
    expect(now(geared({ acorazado: 1 })).armadura).toBe(0)
    expect(now(geared({ rapido: 1 }, { agi: 2 })).iniciativa).toBe(3)
    expect(now(geared({ 'ataque-extra': 1 })).ataques).toBe(2)
    expect(now(geared({})).ataques).toBe(1)
    // Abilities weigh nothing, and go only to their own place.
    const skilled = geared({ acorazado: 1, rapido: 1 })
    expect(now(skilled).carga).toBe(0)
    expect(urth(skilled).items!.find((i) => i.id === 'rapido')!.place).toBe('habilidades')
  })

  it('a test says what it is for: an ability gives it advantage; tracking is INT', () => {
    const engine = createOracleEngine({ registry, random: seeded('purpose') })
    const dice = (para: string, items: Record<string, unknown> = {}, conditions = {}) =>
      engine
        .resolve('kal-arath/test', {
          params: { stat: 'agi', para },
          acting: { values: { agi: 1 }, conditions, items },
        })
        .resolution.rolls[0]!.terms.find((t) => t.kind === 'dice')!.rolls.length
    expect(dice('sigilo')).toBe(2)
    expect(dice('sigilo', { sigilo: { count: 1 } })).toBe(3)
    expect(dice('robar', { sigilo: { count: 1 } })).toBe(2)
    expect(dice('robar', { ladron: { count: 1 } })).toBe(3)
    expect(dice('rastreo', { rastreador: { count: 1 } })).toBe(3)
    // Worn out after a fury: everything at disadvantage (a third die, the worst kept).
    expect(dice('otra', {}, { agotado: true })).toBe(3)
    // In a trip: tracking asks no other stat than INT; a spell, none.
    const opts = options('purpose-trip')
    let done = stepTrip(opts, { ...withUrth(), acting: 'urth' }, { type: 'action', id: 'test' })
    done = stepTrip(opts, done.state, { type: 'resume', choice: 'rastreo' })
    if (done.state.travel.waiting) {
      expect(done.state.travel.waiting.choices).toEqual(['int'])
      done = stepTrip(opts, done.state, { type: 'resume', choice: 'int' })
    }
    expect(rolled(done.entries, 'kal-arath/test')).toBeDefined()
  })

  it('rolls again with a Fate Point (one’s own rolls, never Cursed) and Golden Enlightenment (once each)', () => {
    // A test of Urth's, played as a host that keeps its steps plays it (each roll recorded).
    const playing = playingWith(undefined, undefined, seeded('fate'))
    const opts = {
      ...options('fate'),
      oracle: oracleOf(createOracleEngine({ registry, random: seeded('fate') }), playing),
      rolls: playing.rolls,
    }
    const start = { ...withUrth(), acting: 'urth' }
    let done = stepTrip(opts, start, { type: 'action', id: 'test' })
    done = stepTrip(opts, done.state, { type: 'resume', choice: 'otra' })
    done = stepTrip(opts, done.state, { type: 'resume', choice: 'fue' })
    const rolls = stepRolls(done.state, start.nextEntry)
    const test = rolls.find((r) => r.source === 'kal-arath/test')!
    expect(test.who).toBe('urth')
    const offered = (s: SessionState, r = rolls) =>
      rollsAgain({ system: system(), world: plains }, s, r).map((o) => [o.action, o.who])
    expect(offered(done.state)).toEqual([['destino', 'urth']])
    // Cursed, no Fate Point; none left, neither.
    const curse = (s: SessionState, c: Record<string, boolean>) =>
      applyResult(
        s,
        {
          effects: Object.fromEntries(
            Object.entries(c).map(([k, v]) => [`characters.urth.conditions.${k}`, v]),
          ),
        },
        {},
        partyOf(system()),
      )
    expect(offered(curse(done.state, { maldito: true }))).toEqual([])
    // Golden Enlightenment: any roll, once; a Fate Point still after it.
    const lit = curse(done.state, { iluminado: true })
    expect(offered(lit)).toEqual([
      ['destino', 'urth'],
      ['iluminacion', 'urth'],
    ])
    expect(offered(lit, [{ ...test, again: 1 }])).toEqual([['destino', 'urth']])
    // Spent: one Fate Point less, said in the journal, and no more to spend.
    const paid = stepTrip(opts, done.state, {
      type: 'rolledAgain',
      id: 'destino',
      who: 'urth',
      was: 6,
      now: 9,
      check: test.check,
      roll: test.roll,
    }).state
    expect(paid.members![0]!.values.destino).toBe(0)
    expect(paid.journal.at(-1)).toMatchObject({
      code: 'ROLLED_AGAIN',
      data: { action: 'destino', who: 'urth', was: 6, now: 9 },
    })
    expect(offered(paid, stepRolls(paid, start.nextEntry))).toEqual([])
  })

  it('levels up with EXP: an advance at each level, an ability instead at 3, 5 and 9', () => {
    const oracle = createOracleEngine({ registry, random: seeded('level') })
    const sheet = system().sheet!
    const up = (
      c: ReturnType<typeof urth>,
      rows: Record<string, string>,
      chosen = {},
      seed = 'l',
    ) => advanceMember(system(), sheet, c, 'level-up', { seed, rows, chosen, oracle })
    const step = (made: ReturnType<typeof up>, id: string) =>
      made.steps.find((x) => 'id' in x.step && x.step.id === id)
    const s = applyResult(
      withUrth({ fue: 2, exp: 2 }),
      { effects: { 'characters.urth.items.sigilo': 1 } },
      {},
      partyOf(system()),
    )
    expect(advancesReady(sheet.def, urth(s))).toEqual(['level-up'])
    const two = up(urth(s), { avance: 'fue' })
    expect(step(two, 'avance')?.rolled?.rows?.map((r) => r.id)).not.toContain('habilidad')
    expect(two.character.values).toMatchObject({ nivel: 2, exp: 0, fue: 3 })
    expect(advancesReady(sheet.def, two.character)).toEqual([])
    // Level 3 costs 3 EXP: an ability may be chosen, those taken once not offered again.
    const ready = { ...two.character, values: { ...two.character.values, exp: 3 } }
    const three = up(ready, { avance: 'habilidad' }, { habilidad: ['rumbo'] })
    const offered = step(three, 'habilidad')?.entries
    expect(offered).toContain('rumbo')
    expect(offered).toContain('rapido')
    expect(offered).not.toContain('sigilo')
    const u = three.character
    expect(u.values).toMatchObject({ nivel: 3, exp: 0, fue: 3 })
    expect(u.items!.find((i) => i.id === 'rumbo')?.place).toBe('habilidades')
    // Rolling for PV instead: 6d6 against the PV max, 1d6 more above it, else 1.
    for (let i = 0; i < 10; i++) {
      const pv = up(urth(withUrth({ exp: 2 })), { avance: 'pv' }, {}, `hp-${i}`)
      expect(step(pv, 'pv')?.rolled?.row).toBe('more')
      const gained = pv.character.values['pv-max']! - 6
      expect(gained).toBeGreaterThanOrEqual(1)
      expect(gained).toBeLessThanOrEqual(6)
    }
  })

  it('fights with abilities: a weapon skill, a second attack at disadvantage, a fury and its toll', () => {
    const engine = createOracleEngine({ registry, random: seeded('skills') })
    const strike = (items: Record<string, unknown>, conditions: Record<string, unknown> = {}) =>
      engine.resolve('kal-arath/attack', {
        params: { foe: 'k', weapon: 'espada' },
        acting: {
          name: 'Urth',
          values: { fue: 0, agi: 0, castigo: 0, critico: 0, 'golpe-oculto': 0 },
          conditions,
          items: {
            espada: { name: 'Espada', count: 1, tags: ['weapon', 'espadas', 'mediana'] },
            ...items,
          },
        },
        characters: {
          k: {
            name: 'Kuyu',
            values: { armadura: 0, 'pv-max': 99, pv: 99 },
            tags: [],
            conditions: {},
          },
        },
      }).resolution
    expect((strike({ 'pericia-espadas': { count: 2 } }).value as Fields).skill.n).toBe(2)
    expect((strike({ 'pericia-hachas': { count: 1 } }).value as Fields).skill.n).toBe(0)
    expect((strike({}).value as Fields).skill.n).toBe(0)
    // The roll adds it; the second attack of the round rolls a third die, the worst kept.
    const roll = (conditions: Record<string, unknown>) =>
      engine.resolve('kal-arath/attack-roll', {
        params: { weapon: 'espada' },
        foe: 'k',
        arm: { stat: 'fue', atk: 0 },
        skill: { n: 2 },
        acting: { values: { fue: 0 }, conditions, items: {} },
        characters: { k: { conditions: {} } },
      }).resolution.rolls[0]!
    expect(roll({}).total).toBeGreaterThanOrEqual(4)
    expect(roll({}).terms.find((t) => t.kind === 'dice')!.rolls.length).toBe(2)
    expect(
      roll({ 'segundo-ataque': true }).terms.find((t) => t.kind === 'dice')!.rolls.length,
    ).toBe(3)
    // In a fight: two turns a round with Ataque adicional; a fury chosen beforehand, its toll after.
    let furious = 0
    let worn = 0
    for (let i = 0; i < 12; i++) {
      const { state, entries } = fight(
        { kuyu: 2 },
        `rage-${i}`,
        { fue: 2, agi: 1, pv: 20, 'pv-max': 20, enfurecerse: 1 },
        { espada: 1, furia: 1, 'ataque-extra': 1 },
      )
      const u = urth(state)
      const lines = entries.map((e) => JSON.stringify(e))
      if (lines.some((l) => l.includes('desata su furia'))) {
        furious++
        expect(u.conditions['furia-gastada']).toBeDefined()
        expect(u.values.enfurecerse).toBe(0)
        expect(rolled(entries, 'kal-arath/after-rage')).toBeDefined()
        if (u.conditions.agotado) worn++
      }
    }
    expect(furious).toBeGreaterThan(0)
    expect(worn).toBeGreaterThan(0)
  })

  it('the explorer abilities are read by the trip: a Lookout who seeks encounters rolls them with advantage', () => {
    const engine = createOracleEngine({ registry, random: seeded('lookout') })
    const dice = (id: string, encuentro: number) =>
      engine
        .resolve(id, { party: { highest: { values: { encuentro } } } })
        .resolution.rolls[0]!.terms.find((t) => t.kind === 'dice')!.rolls.length
    expect(dice('kal-arath/encounter-check', 0)).toBe(1)
    expect(dice('kal-arath/encounter-check', 1)).toBe(2)
    expect(dice('kal-arath/camp', 2)).toBe(2)
    // Chosen on a Lookout's sheet; without the ability, it counts for nothing.
    expect(now(geared({ vigia: 1 }, { encuentros: 2 })).encuentro).toBe(2)
    expect(now(geared({}, { encuentros: 2 })).encuentro).toBe(0)
  })

  /** Urth casts a spell (and, if asked, at the first foe here, with these dice). */
  const castSpell = (s: SessionState, hechizo: string, seed: string, dados = 'd1') => {
    const opts = options(seed)
    let done = stepTrip(opts, { ...s, acting: 'urth' }, { type: 'action', id: 'cast' })
    const entries = [...done.entries]
    for (let i = 0; i < 4 && done.state.travel.waiting; i++) {
      const ask = done.state.travel.waiting.ask
      const choice =
        ask === 'hechizo'
          ? hechizo
          : ask === 'dados'
            ? dados
            : done.state.travel.waiting.choices?.[0]
      done = stepTrip(opts, done.state, { type: 'resume', ...(choice && { choice }) })
      entries.push(...done.entries)
    }
    return { state: done.state, entries }
  }
  const asked = (s: SessionState) => {
    const done = stepTrip(options('ask'), { ...s, acting: 'urth' }, { type: 'action', id: 'cast' })
    return done.state.travel.waiting?.choices ?? []
  }

  it('a pact made rolls its Condena; the spells offered are its own, of a level up to INT', () => {
    // A pact and no Condena: the next moment rolls one, given as a card beside the abilities.
    const pact = geared({ 'pacto-sangre': 1 }, { int: 2 })
    const done = stepTrip(options('doom'), pact, { type: 'advanceTime', minutes: 1 })
    expect(rolled(done.entries, 'kal-arath/doom')).toBeDefined()
    const doom = urth(done.state).items!.find((i) => i.tags?.includes('condena'))!
    expect(doom.place).toBe('habilidades')
    expect(now(done.state).condenas).toBe(1)
    // Its spells up to INT 2: the first two of the Blood pact, none of another.
    const voice = geared({ 'pacto-sangre': 1, 'condena-voz': 1 }, { int: 2 })
    expect(asked(voice)).toEqual(['toque-carmesi', 'manantial-fuerza'])
    const two = geared({ 'pacto-sangre': 1, 'pacto-sombra': 1, 'condena-voz': 2 }, { int: 1 })
    expect(asked(two)).toEqual(['toque-carmesi', 'juramento-oscuro'])
    // No pact, no casting; silenced with the Condena of the voice, none either.
    expect(tripAvailability(options('a'), { ...geared({}), acting: 'urth' }).cast).toBeDefined()
    const hushed = applyResult(
      voice,
      { effects: { 'characters.urth.conditions.silenciado': true } },
      {},
      partyOf(system()),
    )
    expect(tripAvailability(options('a'), { ...hushed, acting: 'urth' }).cast).toBeDefined()
    expect(tripAvailability(options('a'), { ...voice, acting: 'urth' }).cast).toBeUndefined()
  })

  it('casting: 2d6 + INT against 8 + the level; a failure costs 1 PV and the magic until a rest', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const s = geared({ 'pacto-sangre': 1, 'condena-voz': 1 }, { int: 2, pv: 12, 'pv-max': 12 })
      const { state, entries } = castSpell(s, 'manantial-fuerza', `cast-${i}`)
      const id = rolled(entries, 'kal-arath/cast-roll')!
      seen.add(id)
      const u = urth(state)
      // Against 10 (8 + level 2); the Condena of the voice makes it heard.
      expect(JSON.stringify(entries)).toContain('nombres de su maestro')
      if (id === 'success' || id === 'critical') {
        // 4 PV given for +2 FUE and AGI, an hour (two on a critical) of the trip's time.
        expect(u.values.pv).toBe(8)
        expect(u.conditions['fuerza-magnifica']).toMatchObject({
          left: id === 'critical' ? 120 : 60,
        })
        expect(now(state).fue).toBe(4)
        const later = stepTrip(options('later'), state, { type: 'advanceTime', minutes: 130 }).state
        expect(urth(later).conditions['fuerza-magnifica']).toBeUndefined()
      }
      if (id === 'failure') {
        expect(u.values.pv).toBe(11)
        expect(u.conditions['sin-magia']).toBeDefined()
        // No more casting until a long rest (camping).
        expect(tripAvailability(options('a'), { ...state, acting: 'urth' }).cast).toBeDefined()
        const night = stepTrip(options('rest'), state, { type: 'action', id: 'camp' }).state
        expect(urth(night).conditions['sin-magia']).toBeUndefined()
      }
      if (id === 'fumble') expect(rolled(entries, 'kal-arath/arcane-disaster')).toBeDefined()
    }
    expect(seen).toContain('success')
    expect(seen).toContain('failure')
  })

  it('a favourite spell adds 2 for each Hechizo predilecto, chosen on the sheet', () => {
    const engine = createOracleEngine({ registry, random: seeded('fav') })
    const fav = (predilecto: number, predilectos: number) =>
      engine.resolve('kal-arath/favourite', {
        params: { hechizo: 'mantra-sed' },
        acting: { values: { predilecto, predilectos } },
        party: { items: { 'mantra-sed': { numero: 3, nivel: 3 } } },
      }).resolution.value as { n: number }
    expect(fav(3, 1).n).toBe(2)
    expect(fav(3, 2).n).toBe(4)
    expect(fav(2, 1).n).toBe(0)
  })

  it('the Condena of the scrolls: only spells written, each a PV max; burnt, it comes back', () => {
    let s = geared({ 'pacto-sombra': 1, 'condena-pergamino': 1 }, { int: 2, pv: 6, 'pv-max': 6 })
    expect(asked(s)).toEqual([])
    const opts = options('scroll')
    let done = stepTrip(opts, { ...s, acting: 'urth' }, { type: 'action', id: 'write-scroll' })
    expect(done.state.travel.waiting?.choices).toEqual(['juramento-oscuro', 'velo-monasterio'])
    done = stepTrip(opts, done.state, { type: 'resume', choice: 'juramento-oscuro' })
    s = done.state
    expect(urth(s).values['pv-max']).toBe(5)
    expect(urth(s).items!.find((i) => i.id === 'juramento-oscuro')!.place).toBe('bolsa')
    expect(asked(s)).toEqual(['juramento-oscuro'])
    done = stepTrip(opts, { ...s, acting: 'urth' }, { type: 'action', id: 'burn-scroll' })
    const key = done.state.travel.waiting?.choices?.[0]
    done = stepTrip(opts, done.state, { type: 'resume', choice: key })
    expect(urth(done.state).values['pv-max']).toBe(6)
    expect(asked(done.state)).toEqual([])
  })

  it('the Condena without metal: a sword in hand breaks the pact, but not in the hour it was given', () => {
    const s = geared({ 'pacto-sangre': 1, 'condena-metal': 1, espada: 1 }, { int: 2 })
    expect(now(s).metal).toBe(1)
    const done = stepTrip(options('metal'), s, { type: 'advanceTime', minutes: 1 })
    expect(urth(done.state).conditions['pacto-roto']).toBeDefined()
    expect(tripAvailability(options('a'), { ...done.state, acting: 'urth' }).cast).toBeDefined()
    // Rolled as the pact is made: an hour to put the metal away.
    const fresh = applyResult(
      s,
      { effects: { 'characters.urth.conditions.recien-pactado': 60 } },
      {},
      partyOf(system()),
    )
    const soon = stepTrip(options('metal'), fresh, { type: 'advanceTime', minutes: 1 })
    expect(urth(soon.state).conditions['pacto-roto']).toBeUndefined()
    // In the bag (a great axe with no hands left), metal is no harm; a shield isn't metal.
    expect(now(geared({ espada: 1, escudo: 1, 'gran-hacha': 1 })).metal).toBe(1)
  })

  it('the Condena of the sacrifice: the new moon asks for one; let pass, the Patron is wroth', () => {
    let s = geared({ 'pacto-sangre': 1, 'condena-luna': 1, plateria: 1 }, { int: 2 })
    const opts = options('moon')
    let due = false
    let wroth = false
    for (let day = 0; day < 60 && !wroth; day++) {
      let done = stepTrip(opts, s, { type: 'advanceTime', minutes: 24 * 60 })
      for (let i = 0; i < 10 && done.state.travel.waiting; i++)
        done = stepTrip(opts, done.state, { type: 'resume' })
      s = done.state
      if (urth(s).conditions.sacrificio) due = true
      if (rolled(done.entries, 'kal-arath/patron-wrath')) wroth = true
    }
    expect(due).toBe(true)
    expect(wroth).toBe(true)
    const u = urth(s)
    expect(u.conditions.maldito ?? u.conditions['pacto-roto']).toBeDefined()
    expect(u.conditions.sacrificio).toBeUndefined()
  })

  it('a sacrifice made in the new moon keeps the Patron quiet', () => {
    const rules = partyOf(system())
    let s = applyResult(
      geared({ 'pacto-sangre': 1, 'condena-luna': 1, plateria: 1 }, { int: 2 }),
      { effects: { 'characters.urth.conditions.sacrificio': true } },
      {},
      rules,
    )
    const opts = options('offer')
    // The silverware is all it carries worth 10p or more: given without asking.
    const done = stepTrip(opts, { ...s, acting: 'urth' }, { type: 'action', id: 'sacrifice' })
    expect(done.state.travel.waiting).toBeFalsy()
    s = done.state
    expect(urth(s).items!.some((i) => i.id === 'plateria')).toBe(false)
    expect(urth(s).conditions.sacrificado).toBeDefined()
  })

  it('spells in a fight: a fireball burns every foe; a demon of blood fights beside you, then goes', () => {
    let burnt = 0
    let summoned = 0
    for (let i = 0; i < 30; i++) {
      const rules = partyOf(system())
      const s = applyResult(
        {
          ...geared(
            { 'pacto-destruccion': 1, 'pacto-sangre': 1, 'condena-voz': 2 },
            { int: 4, pv: 20, 'pv-max': 20 },
          ),
          foesAtOnce: true,
        },
        { effects: { 'present.kuyu': 2 } },
        {},
        rules,
      )
      // Two Kuyu here, before any fight: the fire reaches them all.
      const pv = (state: SessionState) =>
        Object.fromEntries(
          (state.present ?? []).map((p) => [p.character.id, p.character.values.pv!]),
        )
      const before = pv(s)
      const fire = castSpell(s, 'purificacion-flamigera', `fire-${i}`)
      const id = rolled(fire.entries, 'kal-arath/cast-roll')
      if (id === 'success') {
        burnt++
        // Every Kuyu still standing has less; those gone fell to it.
        for (const [who, left] of Object.entries(pv(fire.state)))
          expect(left).toBeLessThan(before[who]!)
      }
      const flower = castSpell(
        geared({ 'pacto-sangre': 1, 'condena-voz': 1 }, { int: 4 }),
        'flor-carmesi',
        `flower-${i}`,
      )
      if (rolled(flower.entries, 'kal-arath/cast-roll') === 'success') {
        summoned++
        const demon = flower.state.present!.find(
          (p) => p.character.template?.id === 'demonio-sangre',
        )!
        expect(demon.character.conditions.convocado?.left).toBeGreaterThanOrEqual(1)
        expect(demon.character.values.invocado).toBe(1)
        // In a fight it takes its own turns against the foes; once over, it's gone.
        const rules = partyOf(system())
        let s = applyResult(
          { ...flower.state, foesAtOnce: true },
          { effects: { 'present.kuyu': 1 } },
          {},
          rules,
        )
        const opts = options(`demon-${i}`)
        let done = stepTrip(opts, s, { type: 'action', id: 'fight' })
        const lines = [...done.entries]
        for (let turn = 0; turn < 80 && done.state.encounter; turn++) {
          s = done.state
          if (s.travel.waiting) done = stepTrip(opts, s, { type: 'resume' })
          else {
            const foe = s.present!.find((p) => p.character.template?.id === 'kuyu')?.character.id
            done = foe
              ? stepTrip(opts, s, {
                  type: 'action',
                  id: 'attack',
                  with: { foe, weapon: 'none', part: 'anywhere' },
                })
              : stepTrip(opts, s, { type: 'resume' })
          }
          lines.push(...done.entries)
        }
        expect(rolled(lines, 'kal-arath/ally-hit')).toBeDefined()
        expect(
          done.state.present?.some((p) => p.character.template?.id === 'demonio-sangre'),
        ).toBeFalsy()
      }
    }
    expect(burnt).toBeGreaterThan(0)
    expect(summoned).toBeGreaterThan(0)
  })

  it('stops travel in a spring storm but only halves it in an autumn one', () => {
    const travel = createTravelEngine({ world: plains, rules: system().rules })
    const minutes = (weather: string) =>
      travel.stepMinutes(
        { ...initialTravelState({ location: '0', mode: 'foot' }), weather },
        '0',
        '1',
      )
    expect(minutes('storm')).toBe(Infinity)
    expect(minutes('autumn-storm')).toBe(minutes('clear') * 2)
  })

  it('a storm stops the march outside, not inside a dungeon', () => {
    const vault: TravelWorld = {
      ...plains,
      place: (hex) =>
        ['0', '1', '2'].includes(hex) ? { terrain: 'stone-floor', tags: ['area'] } : null,
    }
    const travel = createTravelEngine({ world: vault, rules: system().rules })
    const minutes = (weather: string) =>
      travel.stepMinutes(
        { ...initialTravelState({ location: '0', mode: 'foot' }), weather },
        '0',
        '1',
      )
    expect(minutes('storm')).toBe(minutes('clear'))
  })

  it('the oracle: 1d6, a likely question the best of 2d6, an extremely unlikely one the worst of 3d6', () => {
    const engine = createOracleEngine({ registry, random: seeded('oracle') })
    const ask = (odds: string) => engine.resolve('kal-arath/si-no', { odds }).resolution
    const dice = (odds: string) =>
      ask(odds).rolls[0]!.terms.find((t) => t.kind === 'dice')!.rolls.length
    expect(dice('igualada')).toBe(1)
    expect(dice('probable')).toBe(2)
    expect(dice('muy-improbable')).toBe(3)
    const yes = (odds: string) =>
      Array.from({ length: 300 }, () => ask(odds).entry ?? '').filter((k) => k.startsWith('si'))
        .length
    expect(yes('probable')).toBeGreaterThan(yes('igualada'))
    expect(yes('igualada')).toBeGreaterThan(yes('improbable'))
    // The words to interpret, d66 each.
    for (const id of ['kal-arath/historia', 'kal-arath/descripcion']) {
      const r = engine.resolve(id, {}).resolution
      expect(r.entry).toMatch(/^r[1-6][1-6]$/)
    }
  })

  it("the party's fate: rolled as it starts; seeking T'elku Lhar, each dungeon found brings it nearer", () => {
    const party = withUrth().party!
    expect(party.values.destino).toBeGreaterThanOrEqual(2)
    expect(party.values.destino).toBeLessThanOrEqual(12)
    const engine = createOracleEngine({ registry, random: seeded('telku') })
    const found = (values: Record<string, number>) =>
      engine.resolve('kal-arath/dungeon-found', { party: { values } }).resolution
    // Another fate: a dungeon, nothing rolled for it.
    expect(found({ destino: 5, mazmorras: 9, 'telku-lhar': 0 }).entry).toBe('ruina')
    // Nine dungeons already found: 2d6 + 9 is always 11 or more.
    const telku = found({ destino: 3, mazmorras: 9, 'telku-lhar': 0 })
    expect(telku.entry).toBe('telku')
    expect(telku.value.effects).toEqual({ 'party.values.telku-lhar': 1 })
    // None found yet: 11–12 on 2d6, one in twelve.
    const first = Array.from(
      { length: 600 },
      () => found({ destino: 3, mazmorras: 0, 'telku-lhar': 0 }).entry,
    )
    expect(first.filter((k) => k === 'telku').length).toBeGreaterThan(20)
    expect(first.filter((k) => k === 'telku').length).toBeLessThan(90)
    // Found once, the rest are dungeons.
    expect(found({ destino: 3, mazmorras: 9, 'telku-lhar': 1 }).entry).toBe('ruina')
    // A dungeon among the points of interest counts as found.
    const poi = registry.definitions.get('kal-arath/poi') as unknown as {
      entries: { key: string; effects?: Record<string, unknown> }[]
    }
    expect(poi.entries.find((e) => e.key === 'r36')!.effects).toEqual({
      'party.values.mazmorras': 1,
    })
  })

  it('rare herbs: 1d6 doses of one found on a 6 when foraging, kept as items, each used for what it does', () => {
    const engine = createOracleEngine({ registry, random: seeded('herbs') })
    for (let i = 0; i < 20; i++) {
      const r = engine.resolve('kal-arath/forage', { today: { forageModifier: 6 } }).resolution
      expect(r.entry).toBe('rare')
      const effects = r.value.effects as Record<string, number>
      expect(effects['party.values.rations']).toBe(5)
      const herbs = Object.keys(effects).filter((k) => k.startsWith('party.items.'))
      expect(herbs).toHaveLength(1)
      expect(effects[herbs[0]!]).toBeGreaterThanOrEqual(1)
      expect(effects[herbs[0]!]).toBeLessThanOrEqual(6)
    }
    const ids = partyOf(system()).itemIds ?? []
    for (const herb of ['zharum', 'gruul', 'tarnak', 'valkash', 'mor', 'thun'])
      expect(ids).toContain(herb)
    const s = geared({ gruul: 1, mor: 1, tarnak: 1, thun: 1 }, { agi: 1, int: 0 })
    const opts = options('herb-use')
    const use = (state: SessionState, id: string) =>
      stepTrip(opts, { ...state, acting: 'urth' }, { type: 'action', id, with: { item: id } }).state
    let t = use(s, 'gruul')
    expect(now(t).agi).toBe(2)
    expect(urth(t).items!.some((i) => i.id === 'gruul')).toBe(false)
    t = use(t, 'mor')
    expect(now(t).int).toBe(2)
    const rations = t.party!.values.rations
    t = use(t, 'tarnak')
    expect(t.party!.values.rations).toBe(rations + 1)
    const fate = urth(t).values.destino
    t = use(t, 'thun')
    expect(urth(t).values.destino).toBe(fate + 1)
  })

  it('reads in English: the oracle, the herbs, the sheet, the skills, the spells and the bestiary', () => {
    const english = createOracleEngine({ registry, random: seeded('en'), locale: 'en' })
    expect(english.resolve('kal-arath/si-no', { odds: 'igualada' }).resolution.text).toMatch(
      /^(Yes|No)/,
    )
    expect(english.resolve('kal-arath/herbs').resolution.text).toMatch(/s\)\.$/)
    expect(english.resolve('kal-arath/historia').resolution.text).toMatch(/^[A-Z][a-z]+$/)
    const en = (t: unknown) => (t as Record<string, string>).en
    const sheet = system().sheet!.def
    expect(en(sheet.values.res!.name)).toBe('Toughness')
    expect(en(sheet.conditions!.derribado!.name)).toBe('Knocked down')
    const lookup = partyOf(system()).items!
    const named = (id: string) => en(lookup(id)?.item.name)
    expect(named('forrajeador')).toBe('Forager')
    expect(named('vacio-loto')).toBe('Void of the Black Lotus')
    expect(named('condena-metal')).toBe('Doom: no metal')
    expect(named('zharum')).toBe("Zhar'um")
  })

  it("the bosses' rooms: each boss fights as the book says", { timeout: 60_000 }, () => {
    const strong = { fue: 3, agi: 2, res: 2, int: 1, pre: 1, pv: 80, 'pv-max': 80 }
    const seen = (foes: Record<string, number>, n = 6) => {
      const rolled: string[] = []
      for (let i = 0; i < n; i++) {
        const { entries } = fight(foes, `boss-${Object.keys(foes)[0]}-${i}`, strong)
        rolled.push(...tables(entries).map((r) => r.source))
        expect(entries.map((e) => e.code)).toContain('ENCOUNTER_STARTED')
      }
      return rolled
    }
    // The Kuyu champion's sword and, on 1–2, his bite that heals him.
    expect(seen({ 'kuyu-champion': 1 })).toContain('kal-arath/consume')
    // The heart makes a foe a round until it's destroyed.
    expect(seen({ 'heart-obelisk': 1 }, 3)).toContain('kal-arath/manifested')
    // The guardians leap on the first round and every other one.
    expect(seen({ 'temple-guardian': 1, 'temple-guardian-2': 1 }, 3)).toContain(
      'kal-arath/guardian-turn',
    )
    // The horror grabs, crushes and clouds minds.
    const horror = seen({ 'tentacle-horror': 1 }, 4)
    expect(horror).toContain('kal-arath/horror-turn')
    expect(horror).toContain('kal-arath/evade')
    // The tyrant roars as the fight starts: each one, PRE 8+.
    const tyrant = seen({ 'tyrant-lizard': 1 }, 3)
    expect(tyrant).toContain('kal-arath/tyrant-roar')
    expect(tyrant).toContain('kal-arath/roar')
    // The warlord and his servants fight on.
    expect(seen({ warlord: 1, 'warlord-servant': 2 }, 2)).toContain('kal-arath/creature-attack')
  })

  it("the bosses' treasures: the iron mace stuns on a natural 5, the rune-carved sword kills on a critical", () => {
    const engine = createOracleEngine({ registry, random: seeded('loot') })
    const swing = (weapon: string, tags: string[]) =>
      engine.resolve('kal-arath/attack', {
        params: { foe: 'k', weapon },
        acting: {
          values: { fue: 3, castigo: 0, critico: 0 },
          conditions: {},
          items: { [weapon]: { name: weapon, count: 1, tags } },
        },
        characters: {
          k: {
            name: 'Kuyu',
            values: { armadura: 0, 'pv-max': 30, pv: 30 },
            tags: [],
            conditions: {},
          },
        },
      }).resolution.value as Record<string, Record<string, unknown> | unknown>
    let stunned = 0
    let slain = 0
    for (let i = 0; i < 400; i++) {
      const r = swing('maza-hierro', ['weapon', 'mediana', 'contundente', 'aturde', 'aturde-cinco'])
      if (Number(r.blade) === 5) {
        expect(JSON.stringify(r.bashed)).toContain('aturdido')
        stunned++
      } else expect(r.bashed ?? '').toBe('')
      const k = swing('espada-runas', ['weapon', 'mediana', 'mata'])
      if (
        (k.hit as Record<string, unknown>).mult === 2 &&
        JSON.stringify(k.slain ?? '').includes('muere')
      )
        slain++
    }
    expect(stunned).toBeGreaterThan(0)
    expect(slain).toBeGreaterThan(0)
  })
})
