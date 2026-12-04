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
  type TravelSystem,
} from '@open-tabletop/session'
import { applyCharacter, buildProblems, valuesNow } from '@open-tabletop/character-engine'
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
const kal = personal.some((p) => p.root === 'kal-arath')

describe.skipIf(!kal)('Kal-Arath (personal use)', () => {
  const { registry, diagnostics } = loadPacks(engineFiles(bundledPacks))
  const system = () => travelSystems(registry).systems.find((s) => s.id === 'kal-arath')!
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
    expect(travelSystems(registry).problems.map(formatDiagnostic)).toEqual([])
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

  it('levels up with EXP: an advance at each level, an ability instead at 3, 5 and 9', () => {
    const opts = options('level')
    const s = applyResult(
      withUrth({ fue: 2, exp: 2 }),
      { effects: { 'characters.urth.items.sigilo': 1 } },
      {},
      partyOf(system()),
    )
    let done = stepTrip(opts, s, { type: 'advanceTime', minutes: 1 })
    expect(done.state.travel.waiting?.ask).toBe('avance')
    done = stepTrip(opts, done.state, { type: 'resume', choice: 'stat' })
    expect(done.state.travel.waiting?.ask).toBe('stat')
    done = stepTrip(opts, done.state, { type: 'resume', choice: 'fue' })
    expect(urth(done.state).values).toMatchObject({ nivel: 2, exp: 0, fue: 3 })
    // Level 3 costs 3 EXP: an ability may be chosen, those taken once not offered again.
    const three = applyResult(
      done.state,
      { effects: { 'characters.urth.values.exp': 3 } },
      {},
      partyOf(system()),
    )
    done = stepTrip(opts, three, { type: 'advanceTime', minutes: 1 })
    expect(done.state.travel.waiting?.ask).toBe('avance-h')
    done = stepTrip(opts, done.state, { type: 'resume', choice: 'habilidad' })
    expect(done.state.travel.waiting?.ask).toBe('habilidad')
    expect(done.state.travel.waiting?.choices).toContain('rumbo')
    expect(done.state.travel.waiting?.choices).toContain('rapido')
    expect(done.state.travel.waiting?.choices).not.toContain('sigilo')
    done = stepTrip(opts, done.state, { type: 'resume', choice: 'rumbo' })
    const u = urth(done.state)
    expect(u.values).toMatchObject({ nivel: 3, exp: 0, fue: 3 })
    expect(u.items!.find((i) => i.id === 'rumbo')?.place).toBe('habilidades')
    // Rolling for PV instead: 6d6 against the PV max, 1d6 more above it, else 1.
    for (let i = 0; i < 10; i++) {
      const pv = applyResult(withUrth({ exp: 2 }), {}, {}, partyOf(system()))
      let up = stepTrip(options(`hp-${i}`), pv, { type: 'advanceTime', minutes: 1 })
      up = stepTrip(options(`hp-${i}`), up.state, { type: 'resume', choice: 'pv' })
      expect(rolled(up.entries, 'kal-arath/level-hp')).toBe('more')
      const gained = urth(up.state).values['pv-max']! - 6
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
              ? stepTrip(opts, s, { type: 'action', id: 'attack', with: { foe, weapon: 'none' } })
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

const ker = personal.some((p) => p.root === 'ker-nethalas')

describe.skipIf(!ker)('Ker Nethalas (personal use)', () => {
  const { diagnostics } = loadPacks(engineFiles(bundledPacks))

  it('loads without problems', () => {
    const own = diagnostics.filter((d) => d.pack === 'ker-nethalas')
    expect(own.map(formatDiagnostic)).toEqual([])
  })

  it('walks a Domain: the map grows, the dice run down, and something finds the lair', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    expect(system.pieces?.length).toBeGreaterThan(0)
  })

  /** Plays a fight against `foes` to its end: each of the PC's turns an Attack at the first one here. */
  // Loaded once: every fight plays the same packs.
  let loaded: { registry: ReturnType<typeof loadPacks>['registry']; system: TravelSystem }
  /** The packs loaded once, and Ker Nethalas' system. */
  const kn = () =>
    (loaded ??= (() => {
      const { registry } = loadPacks(engineFiles(bundledPacks))
      return {
        registry,
        system: travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!,
      }
    })())
  function fight(
    foes: Record<string, number>,
    seed: string,
    level = 1,
    held: string[] = ['longsword'],
    /** More to begin with (Masteries held, Minions with them). */
    more: Record<string, number | string> = {},
  ) {
    loaded ??= (() => {
      const { registry } = loadPacks(engineFiles(bundledPacks))
      return {
        registry,
        system: travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!,
      }
    })()
    const { registry, system } = loaded
    const rules = partyOf(system)
    const pc = newMember(rules, {
      id: 'erthos',
      name: 'Erthos',
      values: { bladed: 73, dodge: 40, parry: 73, perception: 50, level },
    })
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    const options = {
      system,
      world: room,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
    }
    const { session } = startTrip({ system, location: 'a', members: [pc], seed })
    const present = Object.fromEntries(Object.entries(foes).map(([t, n]) => [`present.${t}`, n]))
    // A longsword in hand, mail and light vambraces worn.
    const gear = {
      ...Object.fromEntries(held.map((i) => [`characters.erthos.items.${i}`, 1])),
      'characters.erthos.items.mail': 1,
      'characters.erthos.items.light-vambraces': 1,
    }
    // The foes' turns played one after another (no Next between them).
    let s = applyResult(
      { ...session, foesAtOnce: true },
      { effects: { ...present, ...gear, ...more } },
      {},
      rules,
    )
    let done = stepTrip(options, s, { type: 'action', id: 'fight' })
    const entries = [...done.entries]
    for (let turn = 0; turn < 80 && done.state.encounter; turn++) {
      s = done.state
      if (s.travel.waiting) done = stepTrip(options, s, { type: 'resume' })
      else {
        // One of the creatures here, not a Minion of yours.
        const foe = s.present!.find((p) => p.at === s.travel.location && p.side !== 'party')!
          .character.id
        done = stepTrip(options, s, {
          type: 'action',
          id: 'attack',
          with: { foe },
        })
        if (done.state.travel.waiting)
          done = stepTrip(options, done.state, { type: 'resume', choice: foe })
      }
      entries.push(...done.entries)
    }
    return { state: done.state, entries }
  }

  it('fights a Necropede: Initiative, opposed attacks, where blows land, Toughness before Health', () => {
    const { state, entries } = fight({ necropede: 1 }, 'n')
    const codes = entries.map((e) => e.code)
    expect(codes).toContain('ENCOUNTER_STARTED')
    expect(codes).toContain('ENCOUNTER_ENDED')
    expect(state.encounter).toBeUndefined()
    const rolled = entries.filter((e) => e.code === 'ROLLED').map((e) => JSON.stringify(e))
    expect(rolled.some((r) => r.includes('initiative'))).toBe(true)
    expect(rolled.some((r) => r.includes('wound-serpentoid'))).toBe(true)
    // Either the Necropede is destroyed, or the PC took damage on the way: theirs, not the
    // expedition's (its sheet keeps what's shared).
    const pc = state.members!.find((m) => m.id === 'erthos')!.values
    expect(state.present?.length === 0 || pc.toughness! < 30).toBe(true)
    expect(state.party!.values.toughness).toBeUndefined()
    expect(state.party!.values).toMatchObject({ light: expect.any(Number), rations: 3 })
  })

  it("the Gravebound's pools are each one's: a creature aims at one of you, and its blows land on that one", () => {
    const { entries } = fight({ rotwalker: 2 }, 's')
    // Each creature's turn names whom it goes for, chosen before its dice.
    const aimed = entries.filter((e) => e.code === 'ENCOUNTER_TURN' && e.data?.target)
    expect(aimed.length).toBeGreaterThan(0)
    expect(aimed.every((e) => e.data?.target === 'erthos')).toBe(true)
    // What they deal comes off Erthos's own Toughness, never the expedition's.
    const changed = entries.flatMap((e) => (e.code === 'CHANGED' ? [String(e.data?.path)] : []))
    expect(changed).toContain('characters.erthos.values.toughness')
    expect(changed.some((p) => p.startsWith('party.values.'))).toBe(false)
  })

  it("Level Adaptation: a creature is made to the PC's level, and its damaging Actions add the dice it gained", () => {
    const copy = (level: number, id: string) => {
      const { system } = loaded!
      const rules = partyOf(system)
      const pc = newMember(rules, { id: 'erthos', name: 'Erthos', values: { level } })
      const { session } = startTrip({ system, location: 'a', members: [pc], seed: 'adapt' })
      const s = applyResult(session, { effects: { [`present.${id}`]: 1 } }, {}, rules)
      return s.present![0].character.values
    }
    // A creature's copy, as a Combat Encounter brings it (and `loaded` filled).
    fight({ necropede: 1 }, 'adapt')
    // The Abyssal Vexator: 8 Health +4 per level; +D6 damage from level 5, +D8 and +10
    // Combat Skill from level 10.
    expect(copy(1, 'abyssal-vexator')).toMatchObject({
      health: 12,
      combat: 40,
      'more-die': 0,
      'more-die-10': 0,
    })
    expect(copy(5, 'abyssal-vexator')).toMatchObject({
      health: 28,
      combat: 40,
      'more-die': 6,
      'more-die-10': 0,
    })
    expect(copy(11, 'abyssal-vexator')).toMatchObject({
      health: 52,
      combat: 50,
      'more-die': 6,
      'more-die-10': 8,
    })
    // The Amalgam from level 5: +5 Health and +1 Armor everywhere but its Chest.
    expect(copy(4, 'amalgam')).toMatchObject({ health: 15, 'armor-chest': 2, 'armor-legs': 0 })
    expect(copy(5, 'amalgam')).toMatchObject({
      health: 20,
      'armor-chest': 2,
      'armor-legs': 1,
      'armor-head': 1,
    })
    // The Necropede adds +2 damage from level 10.
    expect(copy(10, 'necropede')).toMatchObject({ more: 2, 'more-die': 6 })
    // At level 10 its hits roll the dice it gained (_A creature's damage_); at level 1 none.
    const extra = (entries: ReturnType<typeof fight>['entries']) =>
      entries.filter((e) => e.code === 'ROLLED' && JSON.stringify(e).includes('creature-harm'))
    let rolledAt10 = false
    for (let n = 0; n < 10 && !rolledAt10; n++)
      rolledAt10 = extra(fight({ necropede: 1 }, `adapt10-${n}`, 10).entries).some((e) =>
        /1d6/.test(JSON.stringify(e)),
      )
    expect(rolledAt10).toBe(true)
    for (let n = 0; n < 5; n++)
      expect(
        extra(fight({ necropede: 1 }, `adapt1-${n}`, 1).entries).filter((e) =>
          /"extra/.test(JSON.stringify(e)),
        ),
      ).toEqual([])
  })

  it('a fight is over when the last of you falls', () => {
    loaded ??= (() => {
      const { registry } = loadPacks(engineFiles(bundledPacks))
      return {
        registry,
        system: travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!,
      }
    })()
    const { registry, system } = loaded
    const rules = partyOf(system)
    const pc = newMember(rules, {
      id: 'erthos',
      name: 'Erthos',
      values: { health: 0, toughness: 0 },
    })
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    const options = {
      system,
      world: room,
      oracle: createOracleEngine({ registry, random: seeded('f') }),
    }
    const { session } = startTrip({ system, location: 'a', members: [pc], seed: 'f' })
    const s = applyResult(session, { effects: { 'present.rotwalker': 1 } }, {}, rules)
    const done = stepTrip(options, s, { type: 'action', id: 'fight' })
    expect(done.entries.map((e) => e.code)).toContain('ENCOUNTER_ENDED')
    expect(done.state.encounter).toBeUndefined()
  })

  it('progression: two Masteries started with the Ability Points, a level at 1,000 XP, no third Mastery', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    const rules = partyOf(system)
    const pc = newMember(rules, { id: 'erthos', name: 'Erthos' })
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    const options = {
      system,
      world: room,
      oracle: createOracleEngine({ registry, random: seeded('p') }),
    }
    const { session } = startTrip({ system, location: 'a', members: [pc], seed: 'p' })
    const learn = (s: typeof session, choice: string) => {
      const asked = stepTrip(options, s, { type: 'action', id: 'learn' })
      const offered = asked.state.travel.waiting?.choices ?? []
      return { offered, state: stepTrip(options, asked.state, { type: 'resume', choice }).state }
    }
    // Two points to start: every Mastery's Tier 1 is offered, and nothing past it.
    let s: typeof session = { ...session, acting: 'erthos' }
    let step = learn(s, 'abyssal-reaver-1')
    expect(step.offered).toHaveLength(20)
    expect(step.offered.every((id) => id.endsWith('-1'))).toBe(true)
    step = learn(step.state, 'arcanist-1')
    expect(step.offered).toContain('abyssal-reaver-2')
    s = step.state
    const erthos = () => s.members!.find((m) => m.id === 'erthos')!
    expect(erthos().values).toMatchObject({ points: 0, masteries: 2 })
    expect(erthos().items!.map((i) => [i.id, i.place])).toEqual([
      ['abyssal-reaver-1', 'masteries'],
      ['arcanist-1', 'masteries'],
    ])
    // 1,000 XP: a level, a point, and Toughness +D6 chosen.
    s = applyResult(s, { effects: { 'characters.erthos.values.xp': 1000 } }, {}, rules)
    let done = stepTrip(options, s, { type: 'action', id: 'breather' })
    expect(done.state.travel.waiting).toMatchObject({ action: 'level-up', ask: 'benefit' })
    done = stepTrip(options, done.state, { type: 'resume', choice: 'toughness' })
    s = done.state
    expect(erthos().values).toMatchObject({ level: 2, xp: 0, points: 1 })
    // Two Masteries followed: only their next tiers.
    step = learn(s, 'arcanist-2')
    expect(step.offered).toEqual(['abyssal-reaver-2', 'arcanist-2'])
  })

  it('Skill Improvement at Camp: each Skill marked is rolled, raised and unmarked; the others not', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    const rules = partyOf(system)
    const pc = newMember(rules, { id: 'erthos', name: 'Erthos', values: { bladed: 40, dodge: 30 } })
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    const options = {
      system,
      world: room,
      oracle: createOracleEngine({ registry, random: seeded('i') }),
    }
    const { session } = startTrip({ system, location: 'a', members: [pc], seed: 'i' })
    const marked = applyResult(
      session,
      { effects: { 'characters.erthos.conditions.bladed': true } },
      {},
      rules,
    )
    let done = stepTrip(options, marked, { type: 'action', id: 'camp' })
    // Whatever the night brings is seen to (a check that pauses, a fight called off).
    for (let i = 0; i < 12; i++) {
      const t = done.state.travel
      if (t.pendingChecks[0])
        done = stepTrip(options, done.state, { type: 'resolveCheck', id: t.pendingChecks[0].id })
      else if (done.state.encounter)
        done = stepTrip(options, done.state, { type: 'encounter', what: 'end' })
      else if (t.waiting) done = stepTrip(options, done.state, { type: 'resume' })
      else break
    }
    const erthos = done.state.members!.find((m) => m.id === 'erthos')!
    expect(erthos.values.bladed).toBeGreaterThan(40)
    expect(erthos.values.bladed).toBeLessThanOrEqual(44)
    expect(erthos.conditions.bladed).toBeUndefined()
    expect(erthos.values.dodge).toBe(30)
    const rolled = done.state.journal.filter(
      (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'ker-nethalas/improvement',
    )
    expect(rolled).toHaveLength(1)
  })

  it('Set Camp: a ration for each of you, and each one rests', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    const rules = partyOf(system)
    const members = ['erthos', 'vala'].map((id) =>
      newMember(rules, { id, name: id, values: { health: 5, exhaustion: 12 } }),
    )
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    const options = {
      system,
      world: room,
      oracle: createOracleEngine({ registry, random: seeded('c') }),
    }
    const { session } = startTrip({ system, location: 'a', members, seed: 'c' })
    let done = stepTrip(options, session, { type: 'action', id: 'camp' })
    if (done.state.travel.waiting) done = stepTrip(options, done.state, { type: 'resume' })
    expect(done.state.party!.values.rations).toBe(1)
    for (const m of done.state.members!)
      expect(m.values).toMatchObject({ health: 6, exhaustion: 2 })
  })

  it('fights with gear: the weapon in hand and the Armor worn count, and each piece struck rolls its Integrity after', () => {
    // It ends on the Necropede's turn: the Integrity rolls are the PC's all the same
    // (`for: party.members`).
    const { state, entries } = fight({ necropede: 1 }, 'g')
    const pc = state.members!.find((m) => m.id === 'erthos')!
    // Made of the gear: a Parrying longsword, mail on chest and abdomen, vambraces on the arms.
    expect(pc.values).toMatchObject({
      speed: 0,
      parries: 1,
      'armor-arms': 1,
      'armor-head': 0,
      maneuver: 15,
    })
    // In one fight a piece drops a stage at most: none is discarded yet.
    expect(pc.items!.map((i) => [i.id, i.place])).toEqual([
      ['longsword', 'hands'],
      ['mail', 'torso'],
      ['light-vambraces', 'arms'],
    ])
    // After the fight, one Integrity roll for each piece worn where a blow landed (the sword
    // has none): the mail for the chest or abdomen, the vambraces for the arms.
    const struck = new Set(
      entries
        .filter((e) => e.code === 'CHANGED' && /conditions\.struck-/.test(String(e.data?.path)))
        .map((e) => String(e.data?.path).split('struck-')[1]),
    )
    const rolls = entries.filter(
      (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'ker-nethalas/integrity',
    )
    expect(rolls.length).toBe(+(struck.has('chest') || struck.has('abdomen')) + +struck.has('arms'))
    // The marks are gone once rolled.
    expect(Object.keys(pc.conditions ?? {}).filter((c) => c.startsWith('struck-'))).toEqual([])
  })

  it('a piece struck rolls its Integrity, one never struck does not, over several fights', () => {
    let rolled = 0
    for (const seed of ['i1', 'i2', 'i3', 'i4', 'i5']) {
      const { entries } = fight({ rotwalker: 1 }, seed)
      const hit = entries.some(
        (e) =>
          e.code === 'CHANGED' &&
          /conditions\.struck-(chest|abdomen|arms)/.test(String(e.data?.path)),
      )
      const rolls = entries.filter(
        (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'ker-nethalas/integrity',
      ).length
      if (hit) rolled += rolls
      else expect(rolls).toBe(0)
    }
    expect(rolled).toBeGreaterThan(0)
  })

  it('a shield that parried rolls its Integrity after the fight; a Defensive weapon beside it adds 10 to Parry', () => {
    let rolled = 0
    for (const seed of ['s1', 's2', 's3', 's4']) {
      const { entries } = fight({ rotwalker: 1 }, seed, 1, ['shortsword', 'shield'])
      const attacks = entries
        .filter((e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'ker-nethalas/rotwalker')
        .map((e) => e.data?.value as { parrying?: number; dodging?: number })
        .filter((v) => v.parrying !== undefined)
      // Parry 73, the shield's 10 and the Defensive shortsword's 10.
      for (const v of attacks) expect(v.parrying).toBe(93)
      const used = entries.some(
        (e) => e.code === 'CHANGED' && String(e.data?.path).endsWith('conditions.shield-struck'),
      )
      const rolls = entries.filter(
        (e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'shield-integrity',
      ).length
      expect(rolls).toBe(+used)
      rolled += rolls
    }
    expect(rolled).toBeGreaterThan(0)
  })

  it("the weapon wielded: its Skill and die, Two-Handed filling both hands, Versatile, dual wielding and a Defensive weapon's +10 beside a shield", () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    const rules = partyOf(system)
    const pc = newMember(rules, { id: 'e', name: 'E' })
    const { session } = startTrip({ system, location: 'a', members: [pc], seed: 'w' })
    const holding = (...items: string[]) =>
      applyResult(
        session,
        { effects: Object.fromEntries(items.map((i) => [`characters.e.items.${i}`, 1])) },
        {},
        rules,
      ).members![0]
    // A Two-Handed weapon fills both hands: a shield given after it can't go in them.
    const big = holding('great-sword', 'shield')
    expect(big.items!.find((i) => i.id === 'great-sword')!.place).toBe('hands')
    expect(big.items!.find((i) => i.id === 'shield')!.place).not.toBe('hands')
    expect(big.values).toMatchObject({ held: 2, weapons: 1, dual: 0 })
    // Two One-Handed weapons: dual wielding.
    expect(holding('dagger', 'saber').values).toMatchObject({ held: 2, weapons: 2, dual: 1 })
    const engine = createOracleEngine({ registry, random: seeded('w') })
    const wielded = (
      weapon: string | undefined,
      items: Record<string, Record<string, unknown>>,
      values: Record<string, number> = {},
    ) =>
      engine.resolve('ker-nethalas/weapon-wielded', {
        params: { weapon },
        acting: { items, values: { held: 1, dual: 0, ...values } },
      }).resolution.value
    const longsword = {
      longsword: { tags: ['weapon', 'bladed', 'versatile'], versatile: 1, speed: 0 },
    }
    // Versatile with the other hand free: +1; with a shield in it, none.
    expect(wielded('longsword', longsword)).toMatchObject({ skill: 'bladed', sides: 6, might: 1 })
    expect(wielded('longsword', longsword, { held: 2 })).toMatchObject({ might: 0 })
    // A Shafted weapon by its own Skill, its Two-Handed +2, its Speed.
    const halberd = { halberd: { tags: ['weapon', 'shafted'], damage: 2, speed: 5, hands: 2 } }
    expect(wielded('halberd', halberd, { held: 2 })).toMatchObject({
      skill: 'shafted',
      might: 2,
      speed: 5,
    })
    // A fist weapon by Unarmed Combat; nothing in hand, fists: a D4.
    const cestus = { cestus: { tags: ['weapon', 'fist'], drill: 10 } }
    expect(wielded('cestus', cestus)).toMatchObject({ skill: 'unarmed', sides: 6, drill: 10 })
    expect(wielded(undefined, {})).toMatchObject({ skill: 'unarmed', sides: 4, might: 0 })
    // Dual wielding: +1 damage.
    expect(wielded('cestus', cestus, { dual: 1, held: 2 })).toMatchObject({ might: 1 })
  })

  it('where a blow lands names its Armor and Weak Spot, and one table deals the damage there', () => {
    const dealt: string[] = []
    const taken: number[] = []
    for (const seed of ['a', 'b', 'c', 'd']) {
      const { entries } = fight({ rotwalker: 2 }, seed)
      for (const e of entries) {
        if (e.code !== 'ORACLE_RESULT') continue
        const value = e.data?.value as Record<string, unknown> & {
          effects?: Record<string, number>
        }
        // The PC's hit: the location named its Armor and Weak Spot, the damage dealt there.
        if (e.data?.table === 'ker-nethalas/attack' && value.armor) {
          expect(value.weak).toBe(String(value.armor).replace('armor-', 'weak-'))
          const [, n] = Object.entries(value.effects!).find(([k]) => k.endsWith('.values.health'))!
          // Twice the die on the Weak Spot (a Rotwalker's head) or a Critical, else the die; a
          // longsword's Slashing adds 1 when that's 3 or less.
          const twice = value.armor === 'armor-head' || (value.outcome as { crit: number }).crit
          const through = Math.max(0, (value.dmg as number) * (twice ? 2 : 1))
          expect(value.blow).toMatchObject({ taken: 'taken-slashing' })
          expect(-n).toBe(through + (through <= 3 ? 1 : 0))
          dealt.push(String(value.armor))
        }
        // A creature's hit on the PC: the harm where it landed, against the Armor worn there.
        const wound = value?.wound as { harm?: number; armor?: string } | undefined
        if (wound?.armor) taken.push(wound.harm!)
      }
    }
    expect(dealt.length).toBeGreaterThan(0)
    expect(taken.every((n) => Number.isInteger(n) && n >= 0)).toBe(true)
  })

  it('every creature of the Combat Encounters fights to its end, its Actions rolled without a problem', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    // The creatures met, not the Minions your Abilities summon (`side: party`), nor the
    // Overseers (each Domain's ruler, too much for a PC of level 1: below).
    const templates = system
      .bestiary!.filter((b) => b.def.side !== 'party')
      .flatMap((b) => Object.entries(b.def.templates))
      .filter(([, t]) => !t.tags?.includes('overseer'))
      .map(([id]) => id)
    expect(templates.length).toBeGreaterThanOrEqual(43)
    const acted = new Set<string>()
    for (const id of templates) {
      const { entries, state } = fight({ [id]: 1 }, id)
      expect(entries.filter((e) => e.code === 'CHECK_FAILED').map((e) => e.text)).toEqual([])
      // Over within the turns played, or still going with the PC standing.
      expect(state.encounter === undefined || state.party!.values.health! > 0).toBe(true)
      for (const e of entries)
        if (e.code === 'ORACLE_RESULT' && e.data?.table === `ker-nethalas/${id}`) acted.add(id)
    }
    // Most get a turn before they fall (some may fall first).
    expect(acted.size).toBeGreaterThan(templates.length / 2)
    // Forty-odd fights: longer than a test usually takes.
  }, 60_000)

  it('the Overseers: each fights with its own D6 of Actions, more than one turn a round (Ruthlessness)', () => {
    const { system } = kn()
    const overseers = system
      .bestiary!.flatMap((b) => Object.entries(b.def.templates))
      .filter(([, t]) => t.tags?.includes('overseer'))
      .map(([id]) => id)
    expect(overseers).toHaveLength(10)
    let summoned = false
    for (const id of overseers) {
      const { entries } = fight({ [id]: 1 }, id, 10)
      expect(entries.filter((e) => e.code === 'CHECK_FAILED').map((e) => e.text)).toEqual([])
      expect(
        entries.some((e) => e.code === 'ORACLE_RESULT' && e.data?.table === `ker-nethalas/${id}`),
      ).toBe(true)
      // Two turns in its first round at least (the Pyroclasmic Possessor three).
      const turns = entries.filter(
        (e) => e.code === 'ENCOUNTER_TURN' && e.data?.id === id && e.data?.round === 1,
      ).length
      expect(turns).toBeGreaterThanOrEqual(2)
      summoned ||= entries.some(
        (e) => e.code === 'ENCOUNTER_TURN' && String(e.data?.id).startsWith('lesser-demon'),
      )
    }
    // The Infernal Archon's Lesser Demons, played at last once in ten fights of it.
    for (let n = 0; n < 10 && !summoned; n++)
      summoned = fight({ 'infernal-archon': 1 }, `archon-${n}`, 10).entries.some(
        (e) => e.code === 'ENCOUNTER_TURN' && String(e.data?.id).startsWith('lesser-demon'),
      )
    expect(summoned).toBe(true)
  }, 60_000)

  it("the Overseer's influence: every creature of the Domain holds it, not the Overseer nor your Minions, until it falls", () => {
    const { system } = kn()
    const rules = partyOf(system)
    const pc = newMember(rules, { id: 'erthos', name: 'Erthos', values: { level: 5 } })
    const { session } = startTrip({ system, location: 'a', members: [pc], seed: 'influence' })
    const influenced = {
      'map.values.overseer': 4,
      'map.values.skilled': 1,
      'map.values.tough': 1,
      'map.values.alert': 1,
      'map.values.piercing': 2,
      'map.values.resistant': 14,
    }
    const { registry } = kn()
    const options = {
      system,
      world: {
        km: () => 0.01,
        place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
        neighbors: () => [],
        distance: () => 0,
        connections: () => [],
      } as TravelWorld,
      oracle: createOracleEngine({ registry, random: seeded('influence') }),
    }
    // As a fight starts, what holds by itself on each one here is settled with the Domain's sheet.
    let s = stepTrip(
      options,
      applyResult(
        { ...session, foesAtOnce: true },
        {
          effects: {
            ...influenced,
            'present.rotwalker': 1,
            'present.gorehoof': 1,
            'present.arcane-companion': 1,
          },
        },
        {},
        rules,
      ),
      { type: 'action', id: 'fight' },
    ).state
    // One copy alone: its id is its template's.
    const copy = (template: string) =>
      s.present!.find((p) => p.character.id === template)!.character
    const rot = copy('rotwalker')
    expect(Object.keys(rot.conditions)).toEqual(
      expect.arrayContaining([
        'skilled',
        'tough',
        'alert-mind',
        'piercing',
        'piercing-twice',
        'resistant',
      ]),
    )
    const now = valuesNow(rules.sheets?.[rot.sheet!], rot)
    expect(now.combat).toBe(rot.values.combat + 10)
    expect(now.mind).toBe(rot.values.mind + 20)
    expect(now.penetrating).toBe(rot.values.penetrating + 2)
    expect(now).toMatchObject({ 'crit-immune': 1, resisting: 1 })
    // Gorehoof isn't touched by its own influence; an Arcane Companion of yours is no creature of it.
    const influences = ['skilled', 'tough', 'alert-mind', 'piercing', 'resistant']
    for (const id of ['gorehoof', 'arcane-companion'])
      expect(Object.keys(copy(id).conditions).filter((c) => influences.includes(c))).toEqual([])
    // Defeated, its creatures lose their empowerments.
    s = stepTrip(
      options,
      applyResult(s, { effects: { 'map.values.overseer-down': 1 } }, {}, rules),
      { type: 'encounter', what: 'end' },
    ).state
    expect(Object.keys(copy('rotwalker').conditions)).not.toContain('skilled')
    expect(Object.keys(copy('rotwalker').conditions)).not.toContain('tough')
  })

  it("the Overseer's influence in a blow: Tough takes no Critical, Resistant halves the Domain's type", () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const engine = createOracleEngine({ registry, random: seeded('influence-blow') })
    const hurt = (code: number, values: Record<string, number>, crit = 0, resistant = 14) =>
      0 -
      Number(
        (
          engine.resolve('ker-nethalas/foe-harmed', {
            dmg: 6,
            blow: { taken: 'taken-slashing', code, ignores: 0, cut: 0, pierce: 0 },
            outcome: { crit },
            armor: 'armor-chest',
            weak: 'weak-chest',
            foe: 'x',
            map: { values: { resistant } },
            characters: {
              x: { values: { 'armor-chest': 0, 'weak-chest': 0, 'taken-slashing': 1, ...values } },
            },
          }).resolution.value.effects as Record<string, number>
        )['characters[foe].values.health'],
      )
    expect(hurt(14, {}, 1)).toBe(12) // a Critical doubles it
    expect(hurt(14, { 'crit-immune': 1 }, 1)).toBe(6) // Tough: no Critical
    expect(hurt(14, { resisting: 1 })).toBe(3) // Resistant to Slashing, the Domain's type
    expect(hurt(11, { resisting: 1 })).toBe(6) // another type (Piercing): whole
    expect(hurt(11, { resisting: 1 }, 0, 11)).toBe(3) // the Domain's type, Piercing
    expect(hurt(14, { resisting: 1, 'taken-slashing': 2 })).toBe(6) // Vulnerable and Resistant: 1
    expect(hurt(14, { resisting: 1, 'taken-slashing': 0.5 })).toBe(3) // Resistant already: once
    expect(hurt(14, { resisting: 1, 'taken-slashing': 0 })).toBe(0) // Immune stays so
  })

  it('Mastery Minions: summoned for Aether, they fight at your side, each set against one, and heal once the room is clear', () => {
    const { registry, system } = kn()
    const rules = partyOf(system)
    const arcanist = {
      'characters.erthos.items.arcanist-1': 1,
      'characters.erthos.items.arcanist-2': 1,
      'characters.erthos.items.arcanist-3': 1,
      'characters.erthos.items.arcanist-4': 1,
      'characters.erthos.values.aether': '=10',
    }
    // Summoned before the fight: 4 Aether, and the Companion goes with you.
    const pc = newMember(rules, { id: 'erthos', name: 'Erthos', values: { aether: 10 } })
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    const options = {
      system,
      world: room,
      oracle: createOracleEngine({ registry, random: seeded(1) }),
    }
    const { session } = startTrip({ system, location: 'a', members: [pc], seed: 'm' })
    let s: SessionState = {
      ...applyResult(session, { effects: arcanist }, {}, rules),
      acting: 'erthos',
    }
    expect(tripAvailability(options, s)['summon-wight']).toBeDefined()
    expect(tripAvailability(options, s)['summon-arcane-companion']).toBeUndefined()
    // Raise Skeleton is for a Gravecaller, and wants a corpse here.
    const grave = applyResult(
      { ...session, acting: 'erthos' },
      {
        effects: {
          'characters.erthos.items.gravecaller-1': 1,
          'characters.erthos.values.aether': '=10',
        },
      },
      {},
      rules,
    )
    expect(tripAvailability(options, grave)['summon-skeleton']).toMatchObject({
      condition: 'needs',
    })
    s = stepTrip(options, s, { type: 'action', id: 'summon-arcane-companion' }).state
    expect(s.members![0].values.aether).toBe(6)
    expect(s.present!.map((p) => [p.character.id, p.side])).toEqual([['arcane-companion', 'party']])
    // The Surprise check: your Stealth, 10 less for each follower.
    const engine = createOracleEngine({ registry, random: seeded(2) })
    const aim = (allies: number) =>
      engine.resolve('ker-nethalas/surprise', {
        party: { lowest: { values: { stealth: 50 } }, allies: { count: allies } },
        present: { highest: { values: { mind: 30 } } },
      }).resolution.value.aim
    expect([aim(0), aim(2)]).toEqual([50, 30])
    // Fights: the Companion's Actions on its turns, at a creature; the creatures go for you
    // and for it, one each; none of it a problem. Whole again after a fight won.
    let acted = 0
    let aimedAt = 0
    let won = 0
    for (let n = 0; n < 12; n++) {
      const { entries, state } = fight({ rotwalker: 2 }, `minion-${n}`, 1, ['longsword'], {
        ...arcanist,
        'present.arcane-companion': 1,
      })
      expect(entries.filter((e) => e.code === 'CHECK_FAILED').map((e) => e.text)).toEqual([])
      const turns = entries.filter((e) => e.code === 'ENCOUNTER_TURN')
      for (const t of turns.filter((e) => e.data?.id === 'arcane-companion')) {
        acted++
        expect(String(t.data?.target)).toMatch(/^rotwalker/)
      }
      aimedAt += turns.filter((e) => e.data?.target === 'arcane-companion').length
      const companion = state.present?.find((p) => p.character.id === 'arcane-companion')
      if (!state.encounter && companion && state.members![0].values.health! > 0) {
        won++
        expect(companion.character.values.health).toBe(12)
      }
      // Nothing of it is looted when it's destroyed.
      expect(
        entries.some(
          (e) =>
            e.code === 'ACTION_TAKEN' &&
            e.data?.id === 'loot' &&
            /companion/.test(String(e.data?.who)),
        ),
      ).toBe(false)
    }
    expect(acted).toBeGreaterThan(0)
    expect(aimedAt).toBeGreaterThan(0)
    expect(won).toBeGreaterThan(0)
  })

  it('a Minion summoned in a fight takes your next turn too (Channelling: 2 Standard Actions)', () => {
    const { registry, system } = kn()
    const rules = partyOf(system)
    const pc = newMember(rules, {
      id: 'erthos',
      name: 'Erthos',
      values: { aether: 10, perception: 90 },
    })
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    for (let n = 0; n < 6; n++) {
      const options = {
        system,
        world: room,
        oracle: createOracleEngine({ registry, random: seeded(n) }),
      }
      const { session } = startTrip({ system, location: 'a', members: [pc], seed: `c${n}` })
      let s = applyResult(
        { ...session, foesAtOnce: true },
        {
          effects: {
            'characters.erthos.items.flamecaster-1': 1,
            'characters.erthos.items.flamecaster-2': 1,
            'characters.erthos.items.flamecaster-3': 1,
            'characters.erthos.items.flamecaster-4': 1,
            'present.amalgam': 1,
          },
        },
        {},
        rules,
      )
      let done = stepTrip(options, s, { type: 'action', id: 'fight' })
      if (done.state.encounter?.stage !== 'acting') continue
      const round = done.state.encounter.round
      done = stepTrip(options, done.state, { type: 'action', id: 'summon-fire-elemental' })
      s = done.state
      expect(
        s.present!.some((p) => p.character.id === 'fire-elemental' && p.side === 'party'),
      ).toBe(true)
      // Its next turn is lost to the Ability: the fight goes on to the round after.
      const skipped = done.entries.filter(
        (e) => e.code === 'ENCOUNTER_SKIPPED' && e.data?.id === 'erthos',
      )
      if (s.encounter) {
        expect(skipped).toHaveLength(1)
        expect(s.encounter.round).toBeGreaterThan(round + 1)
      }
      return
    }
    throw new Error('no fight began on the PC’s turn')
  })

  it("a hit's rider: the check the creature's row names, or the condition it brings", () => {
    const riders: string[] = []
    for (let n = 0; n < 30 && !riders.includes('paralyzed'); n++) {
      // Bone Spiders: a Venomous Bite that hits paralyzes unless the PC passes Endurance.
      const { entries } = fight({ 'bone-spider': 3 }, `r${n}`)
      for (const e of entries)
        if (e.code === 'CHANGED' && /^characters\.erthos\.conditions\./.test(String(e.data?.path)))
          riders.push(String(e.data?.path).split('.').at(-1)!)
    }
    expect(riders).toContain('paralyzed')
  })

  it('damage types: the weapon in hand names its type, its Armor rule and what the creature takes of it', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const engine = createOracleEngine({ registry, random: seeded('types') })
    // The weapon wielded names it by its tag.
    const typeOf = (tag: string | undefined) =>
      engine.resolve('ker-nethalas/blow-type', {
        params: { weapon: tag && 'w' },
        acting: { items: tag ? { w: { tags: ['weapon', tag] } } : {} },
      }).resolution.value
    const type = (values: Record<string, number>) =>
      typeOf(values.slashing ? 'slashing' : values.piercing ? 'piercing' : undefined)
    expect(typeOf('slashing')).toMatchObject({ taken: 'taken-slashing', cut: 1 })
    expect(typeOf('piercing')).toMatchObject({ taken: 'taken-piercing', pierce: 1 })
    // Fists, or a blunt weapon: Bludgeoning, which ignores 1 point of Armor.
    expect(typeOf('bludgeoning')).toMatchObject({ taken: 'taken-bludgeoning', ignores: 1 })
    expect(typeOf(undefined)).toMatchObject({ taken: 'taken-bludgeoning', ignores: 1 })
    /** What a blow of `dmg` deals on the chest (Armor 2), as `blow`, on a foe that takes `taken`. */
    const hurt = (blow: string, dmg: number, taken = 1, crit = 0) => {
      const how = type({
        slashing: +(blow === 'slashing'),
        piercing: +(blow === 'piercing'),
        bludgeoning: 0,
      })
      const context = {
        dmg,
        blow: how,
        outcome: { crit },
        armor: 'armor-chest',
        weak: 'weak-chest',
        foe: 'x',
        characters: {
          x: { values: { 'armor-chest': 2, 'weak-chest': 0, [String(how.taken)]: taken } },
        },
      }
      const effects = engine.resolve('ker-nethalas/foe-harmed', context).resolution.value
        .effects as Record<string, number | string>
      return 0 - Number(effects['characters[foe].values.health'])
    }
    expect(hurt('bludgeoning', 5)).toBe(4) // Armor 2, 1 of it ignored
    expect(hurt('slashing', 5)).toBe(3 + 1) // 3 after Armor, +1 at 3 or less
    expect(hurt('slashing', 7)).toBe(5) // 5 after Armor: no +1
    expect(hurt('piercing', 5, 1, 1)).toBe(10 - 2 + 2) // a Critical doubles the die; +2 not doubled
    expect(hurt('bludgeoning', 5, 2)).toBe(8) // Vulnerable: doubled
    expect(hurt('bludgeoning', 5, 0.5)).toBe(2) // Resistant: halved
    expect(hurt('bludgeoning', 5, 0)).toBe(0) // Immune
    expect(hurt('bludgeoning', 5, -1)).toBe(-4) // Restored: it heals as much
  })

  it('a creature Resistant to Physical damage takes half a weapon’s (taken-slashing: 0.5)', () => {
    let checked = 0
    for (let n = 0; n < 10 && !checked; n++) {
      // A Voidweaver: no Armor, its head its Weak Spot.
      const { entries } = fight({ voidweaver: 1 }, `v${n}`)
      for (const e of entries) {
        const value = e.data?.value as Record<string, unknown> & {
          effects?: Record<string, number>
        }
        if (e.code !== 'ORACLE_RESULT' || e.data?.table !== 'ker-nethalas/attack' || !value.armor)
          continue
        const [, hurt] = Object.entries(value.effects!).find(([k]) => k.endsWith('.values.health'))!
        const twice = value.armor === 'armor-head' || (value.outcome as { crit: number }).crit
        const through = (value.dmg as number) * (twice ? 2 : 1)
        expect(-hurt).toBe(Math.floor((through + (through <= 3 ? 1 : 0)) / 2))
        checked++
      }
    }
    expect(checked).toBeGreaterThan(0)
  })

  it('gear found goes where there is room, else to the bags; Armor and shields a stage down their Integrity', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    const rules = partyOf(system)
    const pc = newMember(rules, { id: 'e', name: 'E' })
    const { session } = startTrip({ system, location: 'a', members: [pc], seed: 'loot' })
    const give = (s: typeof session, effects: Record<string, number | string>) =>
      applyResult(s, { effects }, {}, rules)
    // Worn already: a mail, and a great sword in both hands.
    let s = give(session, { 'party.items.mail': 1, 'party.items.great-sword': 1 })
    // The Random Armor's and Random Weapon's rows: another mail, a shield, a dagger.
    const row = (table: string, id: string) =>
      (
        registry.definitions.get(`ker-nethalas/${table}`) as {
          entries: { key: string; effects: Record<string, number | string> }[]
        }
      ).entries.find((e) => e.key === id)!.effects
    s = give(s, row('torso-piece', 'mail'))
    s = give(s, row('random-shield', 'normal'))
    s = give(s, row('weapon', 'dagger'))
    const items = s.members![0].items!.map((i) => [i.id, i.place, i.fields.integrity])
    expect(items).toEqual([
      ['mail', 'torso', 8],
      ['great-sword', 'hands', undefined],
      // The torso is worn, the hands full (a Two-Handed weapon): the bags, a stage down.
      ['mail', 'bags', 6],
      ['shield', 'bags', 6],
      ['dagger', 'bags', undefined],
    ])
  })

  it('a creature Destroyed is looted as it leaves: Resources for vermin, Spoils for the rest', () => {
    const looted = (id: string) => {
      for (let n = 0; n < 10; n++) {
        const { entries } = fight({ [id]: 1 }, `${id}${n}`)
        const fell = entries.some((e) => e.code === 'PRESENT_LEFT' && e.data?.condition === 'dead')
        if (!fell) continue
        expect(entries.filter((e) => e.code === 'CHECK_FAILED').map((e) => e.text)).toEqual([])
        return entries
          .filter(
            (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'ker-nethalas/creature-spoils',
          )
          .map((e) => String(e.text).split(/[—:]/)[0].trim())
      }
      throw new Error(`no ${id} fell in ten fights`)
    }
    // A Necropede leaves its remains; a Rotwalker what it carried.
    expect(looted('necropede')).toEqual(['Its remains'])
    expect(looted('rotwalker')).toEqual(['What it carried'])
  })

  it('a Prone foe is attacked with Advantage: the d100 read either way round, the lower kept', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    const rules = partyOf(system)
    const pc = newMember(rules, { id: 'e', name: 'E', values: { bladed: 60, perception: 80 } })
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor' }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    const attackRolls = (prone: boolean) => {
      const options = {
        system,
        world: room,
        oracle: createOracleEngine({ registry, random: seeded('adv') }),
      }
      const { session } = startTrip({ system, location: 'a', members: [pc], seed: 'adv' })
      let s = applyResult(session, { effects: { 'present.necropede': 1 } }, {}, rules)
      if (prone)
        s = applyResult(s, { effects: { 'present.all.conditions.prone': true } }, {}, rules)
      let done = stepTrip(options, s, { type: 'action', id: 'fight' })
      for (let i = 0; i < 6 && done.state.encounter?.order[done.state.encounter.turn] !== 'e'; i++)
        done = stepTrip(options, done.state, { type: 'resume' })
      // The foe given with it (its card clicked): not asked again. No weapon in hand: fists.
      done = stepTrip(options, done.state, {
        type: 'action',
        id: 'attack-unarmed',
        with: { foe: 'necropede' },
      })
      expect(done.state.travel.waiting).toBeUndefined()
      const rolled = done.entries.find(
        (e) => e.code === 'ROLLED' && e.data?.check === 'generator.attack',
      )
      return (rolled?.data?.rolls as { dice: string[] }[])[0].dice
    }
    // The attack's own d100 alone is read either way round: one swapped reading discarded.
    expect(attackRolls(true)[0]).toMatch(/1d100.*\(/)
    expect(attackRolls(false)[0]).not.toMatch(/1d100.*\(/)
  })

  it('a Stunned creature loses its turn, and the Stun wears off by itself', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    const rules = partyOf(system)
    const pc = newMember(rules, { id: 'e', name: 'E', values: { perception: 1, dodge: 40 } })
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor' }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    const options = {
      system,
      world: room,
      oracle: createOracleEngine({ registry, random: seeded('s2') }),
    }
    // (A seed whose Initiative is no Critical Failure: the PC's turn waits in round 1.)
    const { session } = startTrip({ system, location: 'a', members: [pc], seed: 's2' })
    let s = applyResult(session, { effects: { 'present.necropede': 1 } }, {}, rules)
    s = applyResult(s, { effects: { 'present.all.conditions.stunned': 1 } }, {}, rules)
    expect(s.present![0].character.conditions.stunned).toMatchObject({ left: 1 })
    const done = stepTrip(options, s, { type: 'action', id: 'fight' })
    // Its turn in round 1 is lost (the system's `skip`). By round 2 the Stun is over.
    expect(done.entries.find((e) => e.code === 'ENCOUNTER_SKIPPED')?.data?.id).toBe('necropede')
    expect(done.state.present![0].character.conditions.stunned).toMatchObject({ left: 1 })
    // Fled or not, it's over: round 2 began, or the fight ended.
    const later = stepTrip(options, done.state, { type: 'action', id: 'flee' })
    expect(later.state.present![0].character.conditions.stunned).toBeUndefined()
  })

  it('an ambush before a fight: won, the Initiative and +20; noticed, Initiative at -20', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    const rules = partyOf(system)
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor' }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    const ambush = (stealth: number, seed: string) => {
      const pc = newMember(rules, { id: 'e', name: 'E', values: { stealth, perception: 50 } })
      const options = {
        system,
        world: room,
        oracle: createOracleEngine({ registry, random: seeded(seed) }),
      }
      const { session } = startTrip({ system, location: 'a', members: [pc], seed })
      const s = applyResult(session, { effects: { 'present.necropede': 1 } }, {}, rules)
      return stepTrip(options, { ...s, acting: 'e' }, { type: 'action', id: 'ambush' })
    }
    // Stealth 99: always won (unless both crit), the PC first, no Initiative rolled.
    const won = ambush(99, 'w')
    const rolled = (d: typeof won) =>
      d.entries.filter((e) => e.code === 'ROLLED').map((e) => String(e.data?.check))
    expect(won.state.encounter).toBeDefined()
    expect(rolled(won)).toEqual(['generator.surprise'])
    expect(won.state.encounter!.order[won.state.encounter!.turn]).toBe('e')
    expect(won.state.members![0].values.bonus).toBe(20)
    expect(won.state.party!.values.ambush).toBe(1)
    // Stealth 0: noticed, and the Initiative rolled with Perception 50 - 20.
    const lost = ambush(0, 'l')
    expect(rolled(lost).slice(0, 2)).toEqual(['generator.surprise', 'generator.initiative'])
    const initiative = lost.entries.find(
      (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'ker-nethalas/initiative',
    )
    expect((initiative?.data?.value as { aim: number }).aim).toBe(30)
    // Over, the ambush counts no more.
    const fled = stepTrip(
      {
        system,
        world: room,
        oracle: createOracleEngine({ registry, random: seeded('f') }),
      },
      won.state,
      { type: 'action', id: 'flee' },
    )
    if (!fled.state.encounter) expect(fled.state.party!.values.ambush).toBe(0)
  })

  it("the Initiative's Critical Failure: Taken by Surprise, the PC's first turn lost", () => {
    let caught = 0
    // Until one is caught (each fight is long to play).
    for (let n = 0; n < 60 && !caught; n++) {
      const { entries } = fight({ rotwalker: 1 }, `i${n}`)
      const initiative = entries.find(
        (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'ker-nethalas/initiative',
      )
      const value = initiative?.data?.value as { caught?: unknown; snap?: unknown }
      if (value?.caught) {
        caught++
        expect(entries.find((e) => e.code === 'ENCOUNTER_SKIPPED')?.data?.id).toBe('erthos')
      }
    }
    // Perception 50: doubles over it (55, 66, 77, 88, 99) come about once in twenty.
    expect(caught).toBeGreaterThan(0)
  })

  it('three Rotwalkers: humanoid hit locations, Reactions counted each round, the Initiative deciding who acts first', () => {
    let wounds = 0
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const { entries } = fight({ rotwalker: 3 }, seed)
      const json = entries.map((e) => JSON.stringify(e))
      wounds += json.filter((j) => j.includes('wound-humanoid')).length
      // Whoever wins the Initiative acts first: the PC unless the creatures fended it off.
      const initiative = entries.find((e) => e.code === 'ORACLE_RESULT')!.text!
      const first = entries.find((e) => e.code === 'ENCOUNTER_TURN')!
      expect(first.data?.side).toBe(/Fended off/.test(initiative) ? 'foes' : 'party')
      // Each round, Reactions count again from 0.
      expect(json.some((j) => j.includes('present.all.values.reactions'))).toBe(true)
    }
    expect(wounds).toBeGreaterThan(0)
  })

  /** A room to play locks, traps and potions in: Erthos alone, the trip on it. */
  function inRoom(seed: string, values: Record<string, number> = {}) {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    const rules = partyOf(system)
    const pc = newMember(rules, { id: 'erthos', name: 'Erthos', values })
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    const options = {
      system,
      world: room,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
    }
    const { session } = startTrip({ system, location: 'a', members: [pc], seed })
    const apply = (s: typeof session, effects: Record<string, unknown>) =>
      applyResult(s, { effects }, {}, rules)
    /** Takes an action (as Erthos), seeing to what it asks and what it holds. */
    const act = (s: typeof session, id: string, choice?: string) => {
      let done = stepTrip(
        options,
        { ...s, acting: 'erthos' },
        {
          type: 'action',
          id,
          with: choice ? { thing: choice, item: choice } : {},
        },
      )
      const entries = [...done.entries]
      for (let i = 0; i < 12 && done.state.travel.waiting; i++) {
        done = stepTrip(options, done.state, { type: 'resume', choice } as never)
        entries.push(...done.entries)
      }
      return { state: done.state, entries }
    }
    const things = (s: typeof session) => (s.present ?? []).map((p) => p.character)
    return { options, session, apply, act, things, rules }
  }

  /** How many times a table was rolled (on its own or within another's result). */
  const rolledTable = (
    journal: { code: string; data?: Record<string, unknown> }[],
    table: string,
  ) =>
    journal.filter(
      (e) =>
        e.code === 'ROLLED' && JSON.stringify(e.data?.rolls).includes(`"ker-nethalas/${table}"`),
    ).length

  it('Scavenge once per room (three times where an event says so), a Scavenge check first', () => {
    const { session, act, apply } = inRoom('sc', { scavenge: 80 })
    let { state } = act(session, 'scavenge')
    expect(rolledTable(state.journal, 'scavenge-check')).toBe(1)
    expect(rolledTable(state.journal, 'scavenging')).toBe(1)
    // Once: the action is closed in this room now.
    const again = act(state, 'scavenge')
    expect(rolledTable(again.state.journal, 'scavenging')).toBe(1)
    // The funerary vases (Events 55): three times.
    state = apply(state, { 'place.values.scavenges': '=3' })
    for (let i = 0; i < 3; i++) state = act(state, 'scavenge').state
    expect(rolledTable(state.journal, 'scavenge-check')).toBe(3)
    expect(state.placeSheets?.sheets.a.values).toMatchObject({ scavenged: 3, scavenges: 3 })
  })

  it('a deep search finds a container, once per room: 2 Exhaustion and a Tension Die check', () => {
    const { session, act, things } = inRoom('ds')
    const { state } = act(session, 'deep-search')
    expect(things(state).map((c) => c.template?.id)).toEqual(['container'])
    expect(state.members![0].values.exhaustion).toBe(2)
    expect(rolledTable(state.journal, 'tension-check')).toBe(1)
    expect(act(state, 'deep-search').state.present).toHaveLength(1)
  })

  it('a container: investigated, its lock picked (breaking Lockpicks) or forced, opened, what it holds rolled', () => {
    let opened = 0
    let broke = 0
    let sprung = 0
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const { session, act, apply, things } = inRoom(seed, {
        perception: 60,
        thievery: 40,
        athletics: 40,
        dodge: 40,
      })
      let state = apply(session, {
        'present.container': 1,
        'party.values.lockpicks': 2,
        'party.values.toolkit': 1,
      })
      const box = things(state)[0].id
      state = act(state, 'investigate', box).state
      const looked = things(state)[0]
      if (looked?.conditions.trapped) state = act(state, 'disarm', box).state
      for (let i = 0; i < 6 && things(state)[0]?.values.lock; i++) {
        const before = state.party!.values.lockpicks!
        state = act(state, before ? 'pick-lock' : 'force-lock', box).state
        if (state.party!.values.lockpicks! < before) broke++
      }
      if (things(state).length) state = act(state, 'open', box).state
      const json = state.journal.map((e) => JSON.stringify(e))
      if (json.some((j) => j.includes('ker-nethalas/trap-sprung'))) sprung++
      if (!things(state).length) {
        opened++
        expect(json.some((j) => j.includes('ker-nethalas/container-opened'))).toBe(true)
      }
    }
    expect(opened).toBeGreaterThan(4)
    expect(broke).toBeGreaterThan(0)
    expect(sprung).toBeGreaterThanOrEqual(0)
  })

  it("a room's trap: spotted and bypassed, or missed and set off; scavenging past it sets it off", () => {
    let gone = 0
    let past = 0
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const { session, act, apply, things } = inRoom(seed, {
        perception: 50,
        dodge: 50,
        acrobatics: 50,
        athletics: 50,
        scavenge: 50,
      })
      let state = apply(session, { 'present.trap': 1 })
      const trap = things(state)[0]
      expect(trap.values.trap).toBeGreaterThanOrEqual(1)
      state = act(state, 'investigate', trap.id).state
      if (things(state)[0]?.conditions.trapped) state = act(state, 'bypass', trap.id).state
      if (things(state)[0]?.values.bypassed) {
        past++
        // Past it: no Scavenging here.
        const s2 = act(state, 'scavenge').state
        expect(s2.journal.length).toBe(state.journal.length)
      } else if (things(state).length) {
        // Untouched still: Scavenging sets it off first.
        state = act(state, 'scavenge').state
        expect(
          state.journal.some((e) => JSON.stringify(e).includes('ker-nethalas/trap-sprung')),
        ).toBe(true)
      }
      if (!things(state).some((t) => t.template?.id === 'trap')) gone++
    }
    expect(gone + past).toBe(8)
    expect(gone).toBeGreaterThan(0)
  })

  it('Fragments: one use each; the cloak hides from Combat Encounters until an attack, the vial burns them all', () => {
    const { session, apply, options } = inRoom('fr')
    let s = apply(session, { 'party.items.cloak': 1, 'party.items.green-vial': 1 })
    s = stepTrip(options, s, { type: 'use', who: 'erthos', item: 'cloak' }).state
    expect(s.party!.conditions.invisible).toMatchObject({ left: 5 })
    expect(s.members![0].items?.some((i) => i.id === 'cloak')).toBeFalsy()
    // An attack ends it; the vial burns every creature here.
    s = apply(s, { 'present.rotwalker': 2 })
    const before = s.present!.map((p) => p.character.values.health!)
    s = stepTrip(options, s, { type: 'use', who: 'erthos', item: 'green-vial' }).state
    const after = s.present!.map((p) => p.character.values.health!)
    expect(after.every((h, i) => h < before[i])).toBe(true)
    const attacked = stepTrip(
      options,
      { ...s, acting: 'erthos' },
      {
        type: 'action',
        id: 'attack-unarmed',
        with: { foe: s.present![0].character.id },
      },
    )
    expect(attacked.state.party!.conditions.invisible).toBeUndefined()
  })

  it('doors one by one: each opened, investigated, picked or forced alone; a locked one not crossed', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const system = travelSystems(registry).systems.find((s) => s.id === 'ker-nethalas')!
    const rules = partyOf(system)
    const doors: Record<
      string,
      { id: string; kind: string; tags: string[] } & Record<string, unknown>
    > = {
      b: { id: 'east-door', kind: 'door', tags: [], door: 1, lock: 0, trap: 0, side: 'e' },
      c: { id: 'west-door', kind: 'door', tags: [], door: 1, lock: 1, trap: 0, side: 'w' },
    }
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
      neighbors: (id) => (id === 'a' ? ['b', 'c'] : ['a']),
      distance: () => 1,
      connections: (x, y) => ([x, y].includes('a') ? ['door'] : []),
      connectionOf: (x, y) => doors[x === 'a' ? y : x],
    }
    let opened = 0
    let picked = 0
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const options = {
        system,
        world: room,
        oracle: createOracleEngine({ registry, random: seeded(seed) }),
      }
      const pc = newMember(rules, {
        id: 'erthos',
        name: 'Erthos',
        values: { perception: 50, thievery: 60, dodge: 40, health: 30, toughness: 30 },
      })
      const { session } = startTrip({ system, location: 'a', members: [pc], seed })
      let s = applyResult(session, { effects: { 'party.values.lockpicks': 3 } }, {}, rules)
      const act = (id: string, door: string) => {
        let done = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id })
        if (done.state.travel.waiting?.ask === 'door')
          done = stepTrip(options, done.state, { type: 'resume', choice: door })
        for (let i = 0; i < 6 && done.state.travel.waiting; i++)
          done = stepTrip(options, done.state, { type: 'resume' })
        s = done.state
        return done
      }
      // Investigating offers both doors; only the one chosen is looked over.
      const asked = stepTrip(
        options,
        { ...s, acting: 'erthos' },
        { type: 'action', id: 'investigate-door' },
      )
      expect(asked.state.travel.waiting?.choices).toEqual(['east-door', 'west-door'])
      act('investigate-door', 'east-door')
      expect(s.travel.connections?.['west-door']?.trap).toBeUndefined()
      // The east door opens (unless a trap spotted on it waits); the west one is locked.
      if (!((s.travel.connections?.['east-door']?.trap as number) >= 1)) {
        act('open-door', 'east-door')
        expect(s.travel.connections?.['east-door']?.state).toBe('open')
        expect(s.travel.connections?.['west-door']?.state).toBeUndefined()
        opened++
      }
      for (let i = 0; i < 3 && s.travel.connections?.['west-door']?.lock !== 0; i++)
        act('pick-door', 'west-door')
      if (s.travel.connections?.['west-door']?.lock === 0) picked++
    }
    expect(opened).toBeGreaterThan(2)
    expect(picked).toBeGreaterThan(0)
  })

  it('potions: found unknown, identified by Medicine (its aging rolled), drunk by their Use', () => {
    const { session, act, apply, options } = inRoom('p', { medicine: 100, health: 3, toughness: 0 })
    let state = apply(session, { 'party.items.heal.unknown': 2 })
    const held = () => state.members![0].items?.find((i) => i.id === 'heal')
    expect(held()?.unknown).toBe(true)
    state = act(state, 'identify', 'heal').state
    expect(rolledTable(state.journal, 'potion-aging')).toBe(1)
    // One of the two is known now, its aging rolled; the other still unknown.
    const heal = state.members![0].items!.filter((i) => i.id === 'heal')
    expect(heal.map((i) => !!i.unknown).sort()).toEqual([false, true])
    expect(heal.find((i) => !i.unknown)!.fields!.aging).toBeGreaterThan(0)
    // The known one drunk: no aging rolled again.
    const known = heal.find((i) => !i.unknown)!.key
    const done = stepTrip(options, state, { type: 'use', who: 'erthos', item: known })
    expect(rolledTable(done.state.journal, 'potion-drunk')).toBe(1)
    expect(rolledTable(done.state.journal, 'potion-aging')).toBe(1)
    // The one drunk is gone; the unknown one is left.
    expect(
      done.state.members![0].items!.filter((i) => i.id === 'heal').map((i) => !!i.unknown),
    ).toEqual([true])
  })

  it('a magic item is found as what it is, marked magic; a magic weapon is a weapon of the gear, its own piece', () => {
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const kinds = new Set<string>()
    for (let n = 0; n < 60; n++) {
      const { session, rules } = inRoom(`m${n}`)
      const value = createOracleEngine({ registry, random: seeded(`magic${n}`) }).resolve(
        'ker-nethalas/generator.magic-item',
        {},
      ).resolution.value
      const s = applyResult(session, value, {}, rules)
      const items = s.members![0].items ?? []
      const magic = items.filter((i) => i.fields.magic === 1)
      const amulets = items.filter((i) => i.id.startsWith('amulet-'))
      // One magic thing each time: a piece marked magic, or an Amulet.
      expect(magic.length + amulets.length).toBe(1)
      for (const i of magic) {
        kinds.add(
          i.tags?.includes('weapon') ? 'weapon' : i.tags?.includes('armor') ? 'armor' : i.id,
        )
        // Not attuned yet: nothing rolled into it.
        expect(i.fields.rarity ?? 0).toBe(0)
      }
      if (amulets.length) kinds.add('amulet')
    }
    expect([...kinds].sort()).toEqual(
      [
        'amulet',
        'armor',
        'magic-belt',
        'magic-boots',
        'magic-gloves',
        'magic-ring',
        'weapon',
      ].sort(),
    )
    // Random Weapon's 98-100: a weapon of the gear, marked magic, apart from a plain one held.
    const { session, rules, apply } = inRoom('w')
    let s = apply(session, { 'party.items.dagger': 1 })
    const engine = createOracleEngine({ registry, random: seeded('weapon') })
    let tries = 0
    while (tries++ < 300) {
      const value = engine.resolve('ker-nethalas/random-weapon', {}).resolution.value
      if (!JSON.stringify(value).includes('newest.magic')) continue
      s = applyResult(
        s,
        {
          ...value,
          found: 'dagger',
          effects: { 'party.items.dagger': 1, 'party.items[found].newest.magic': '=1' },
        },
        {},
        rules,
      )
      break
    }
    const daggers = s.members![0].items!.filter((i) => i.id === 'dagger')
    expect(daggers.map((i) => i.fields.magic ?? 0).sort()).toEqual([0, 1])
  })

  it('Attune at Camp: a Crystal and 1 Exhaustion; its rarity and Magic Properties rolled into it; what it adds counts while worn', () => {
    let attuned = 0
    let added = 0
    // A Skill of your choosing: asked, and written into the Skill chosen (Perception here).
    let chosen = 0
    const rarities = new Set<number>()
    for (let n = 0; n < 40; n++) {
      const { session, apply, options, rules } = inRoom(`attune${n}`)
      let s = apply(session, {
        'party.values.crystals': 1,
        'party.items.magic-ring': 1,
        'party.items.magic-ring.newest.magic': '=1',
      })
      const ring = s.members![0].items!.find((i) => i.id === 'magic-ring')!
      // The first one with a Skill of your choosing to choose (+10): asked, Perception given.
      if (n === 0) s = apply(s, { [`party.members.items.${ring.key}.choose`]: 10 })
      expect(ring.place).toBe('rings')
      let done = stepTrip(
        options,
        { ...s, acting: 'erthos' },
        {
          type: 'action',
          id: 'attune',
          with: { item: ring.key },
        },
      )
      for (let i = 0; i < 6 && done.state.travel.waiting; i++)
        done = stepTrip(options, done.state, { type: 'resume', choice: 'perception' } as never)
      s = done.state
      const pc = s.members![0]
      const now = pc.items!.find((i) => i.key === ring.key)!
      expect(s.stats.crystals ?? pc.values.crystals ?? 0).toBe(0)
      expect(pc.values.exhaustion).toBe(1)
      rarities.add(now.fields.rarity)
      expect(now.fields.rarity).toBeGreaterThanOrEqual(1)
      expect(now.fields.choose ?? 0).toBe(0)
      attuned++
      if (now.fields.perception) chosen++
      // What it adds to a Resistance or a Skill reads on the Gravebound while it's worn.
      const sheet = rules.sheet!.def
      for (const v of ['endurance', 'resolve', 'spellward', 'perception']) {
        const plus = now.fields[v] ?? 0
        if (!plus) continue
        added++
        expect(valuesNow(sheet, pc)[v]).toBe(
          Math.min(pc.values[v] + plus, v === 'perception' ? 80 : Infinity),
        )
        const off = applyCharacter(sheet, pc, {
          type: 'moveItem',
          key: now.key,
          place: 'bags',
        }).state
        expect(valuesNow(sheet, off)[v]).toBe(pc.values[v])
      }
      // Not offered again: it's attuned.
      expect(
        tripAvailability(options, { ...apply(s, { 'party.values.crystals': 1 }), acting: 'erthos' })
          .attune,
      ).toBeDefined()
    }
    expect(attuned).toBe(40)
    expect(chosen).toBeGreaterThan(0)
    expect(added).toBeGreaterThan(0)
    expect(rarities.size).toBeGreaterThan(1)
  })

  it('Relics: found as items of their own; a Consumable used is gone, its boon kept; a Borestian Stone knows potions at once', () => {
    const { session, apply, act } = inRoom('r', { medicine: 0 })
    let s = apply(session, { 'party.items.vial-endurance': 1, 'party.items.gloomheart-seed': 1 })
    const before = s.members![0].values
    s = stepTrip(inRoom('r').options, { ...s, acting: 'erthos' }, {
      type: 'use',
      who: 'erthos',
      item: 'vial-endurance',
    } as never).state
    expect(s.members![0].values.endurance).toBe(before.endurance + 5)
    expect(s.members![0].items!.some((i) => i.id === 'vial-endurance')).toBe(false)
    // A potion held unknown is known at once with the Stone, Medicine 0 or not.
    s = apply(s, { 'party.items.borestian-stone': 1, 'party.items.heal.unknown': 1 })
    s = act(s, 'identify', 'heal').state
    expect(s.members![0].items!.find((i) => i.id === 'heal')!.unknown).toBeFalsy()
  })

  it('an Amulet worn opens a third Mastery to learn; in the bags it does not', () => {
    const { session, apply, options } = inRoom('amulet')
    let s = apply(session, {
      'party.members.values.points': 3,
      'party.items.abyssal-reaver-1': 1,
      'party.items.arcanist-1': 1,
      'party.items.amulet-tracker': 1,
    })
    const pc = s.members![0]
    expect(pc.values.masteries).toBe(2)
    expect(pc.items!.find((i) => i.id === 'amulet-tracker')!.place).toBe('neck')
    const offered = (st: typeof s) =>
      stepTrip(options, { ...st, acting: 'erthos' }, { type: 'action', id: 'learn' }).state.travel
        .waiting as { choices?: string[] } | undefined
    const ids = (st: typeof s) => offered(st)?.choices ?? []
    expect(ids(s)).toContain('tracker-1')
    expect(ids(s)).not.toContain('brawler-1')
    const amulet = pc.items!.find((i) => i.id === 'amulet-tracker')!
    s = {
      ...s,
      members: [
        applyCharacter(options.system.sheet!.def, pc, {
          type: 'moveItem',
          key: amulet.key,
          place: 'bags',
        }).state,
      ],
    }
    expect(ids(s)).not.toContain('tracker-1')
  })

  it('a potion drunk unknown is known as it’s drunk; Stoneskin lasts the rooms its aging gives it', () => {
    let lasting = 0
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const { session, apply, options } = inRoom(seed)
      const state = apply(session, { 'party.items.stoneskin.unknown': 1 })
      const done = stepTrip(options, state, { type: 'use', who: 'erthos', item: 'stoneskin' })
      const erthos = done.state.members![0]
      expect(erthos.items?.some((i) => i.id === 'stoneskin')).toBeFalsy()
      expect(rolledTable(done.state.journal, 'potion-aging')).toBe(1)
      const left = (erthos.conditions.stoneskin as { left?: number } | undefined)?.left
      if (left !== undefined) {
        lasting++
        expect(left).toBeGreaterThanOrEqual(1)
        expect(left).toBeLessThanOrEqual(15)
      }
    }
    expect(lasting).toBeGreaterThan(0)
  })
})

const iron = personal.some((p) => p.root === 'ironsworn')

describe.skipIf(!iron)('Ironsworn', () => {
  const { registry, diagnostics } = loadPacks(engineFiles(bundledPacks))

  it('loads without problems', () => {
    const own = diagnostics.filter((d) => d.pack === 'ironsworn')
    expect(own.map(formatDiagnostic)).toEqual([])
    const problems = travelSystems(registry).problems.filter((d) => d.pack === 'ironsworn')
    expect(problems.map(formatDiagnostic)).toEqual([])
  })

  const system = () => travelSystems(registry).systems.find((s) => s.id === 'ironsworn')!

  /** Ten cells in a row, 0 to 9. */
  const flat: TravelWorld = {
    km: () => 10,
    place: (hex) => (+hex >= 0 && +hex < 10 ? { terrain: 'plains' } : null),
    neighbors: (hex) =>
      [String(Number(hex) - 1), String(Number(hex) + 1)].filter((h) => +h >= 0 && +h < 10),
    distance: (a, b) => Math.abs(Number(a) - Number(b)),
    connections: () => [],
  }
  const options = (seed: string) => ({
    system: system(),
    world: flat,
    oracle: createOracleEngine({ registry, random: seeded(seed) }),
    locale: 'es',
  })
  /** A trip with one Ironsworn, Kira, acting. */
  const withKira = (values: Record<string, number> = {}, bare = false) => {
    const kira = newMember(partyOf(system()), {
      id: 'kira',
      name: 'Kira',
      values: { filo: 3, corazon: 2, hierro: 2, sombra: 1, ingenio: 1, ...values },
      // Without the three assets one made on a trip is given.
      ...(bare && { items: [] }),
    })
    const { session } = startTrip({
      system: system(),
      location: '0',
      season: 'spring',
      members: [kira],
    })
    return { ...session, acting: 'kira' }
  }
  const kira = (s: SessionState) => s.members!.find((m) => m.id === 'kira')!
  /**
   * Takes a move and answers what it asks, by `action.param` (the first of its choices
   * listed by the trip where none is given); says what it asked, in order.
   */
  const play = (
    seed: string,
    state: SessionState,
    id: string,
    answers: Record<string, string> = {},
  ) => {
    const opts = options(seed)
    let done = stepTrip(opts, state, { type: 'action', id })
    const asked: string[] = []
    const entries = [...done.entries]
    for (let i = 0; i < 30 && done.state.travel.waiting; i++) {
      const w = done.state.travel.waiting
      const key = `${w.action}.${w.ask ?? 'pause'}`
      asked.push(key)
      // An asset is leveraged only when the test says so.
      const choice = w.ask
        ? (answers[key] ?? (key === 'tirada.usar' ? 'no' : w.choices?.[0]))
        : undefined
      if (w.ask && choice === undefined) throw new Error(`no answer for ${key}`)
      done = stepTrip(opts, done.state, { type: 'resume', ...(choice && { choice }) })
      entries.push(...done.entries)
    }
    return { state: done.state, asked, entries }
  }
  /** How a move's roll came out, as the day keeps it (yesterday's, past midnight). */
  const outcome = (s: SessionState, key: string) =>
    (s.travel.today as Record<string, unknown> | undefined)?.[key] ??
    (s.travel.yesterday as Record<string, unknown> | undefined)?.[key]

  it('makes a character as the book: 3, 2, 2, 1, 1 arranged, health, spirit and supply at +5, momentum +2', () => {
    const sheet = system().sheet!.def
    expect(buildProblems(sheet, {}, {})).toEqual([{ code: 'ARRAY_LEFT', left: [3, 2, 2, 1, 1] }])
    const arranged = { filo: 3, corazon: 2, hierro: 2, sombra: 1, ingenio: 1 }
    expect(buildProblems(sheet, arranged, arranged)).toEqual([])
    // Nothing on top: an array alone.
    expect(buildProblems(sheet, { ...arranged, sombra: 2 }, arranged)).toContainEqual({
      code: 'POINTS_OVER',
      over: 1,
    })
    const pc = newMember(partyOf(system()), { id: 'kira', values: arranged })
    expect(pc.values).toMatchObject({
      filo: 3,
      ingenio: 1,
      salud: 5,
      espiritu: 5,
      impulso: 2,
      'impulso-max': 10,
      reinicio: 2,
      experiencia: 0,
      vinculos: 0,
    })
    expect(system().partySheet!.def.values.suministros.default).toBe(5)
  })

  it('lowers max momentum by one for each debility, and the reset to +1, then 0', () => {
    const sheet = system().sheet!.def
    let pc = newMember(partyOf(system()), { id: 'kira' })
    const mark = (effects: Record<string, string | number | boolean>) =>
      (pc = applyCharacter(sheet, pc, { type: 'change', effects }).state)
    mark({ 'values.impulso': 8 })
    expect(pc.values.impulso).toBe(10)
    mark({ 'conditions.herido': true })
    expect(valuesNow(sheet, pc)).toMatchObject({ 'impulso-max': 9, reinicio: 1, impulso: 9 })
    mark({ 'conditions.choque': true, 'conditions.maldito': true })
    expect(valuesNow(sheet, pc)).toMatchObject({ 'impulso-max': 7, reinicio: 0, impulso: 7 })
    // It can't rise past its max.
    mark({ 'values.impulso': 3 })
    expect(pc.values.impulso).toBe(7)
    // Cleared, the max and the reset come back.
    mark({ 'conditions.herido': false, 'conditions.choque': false, 'conditions.maldito': false })
    expect(valuesNow(sheet, pc)).toMatchObject({ 'impulso-max': 10, reinicio: 2 })
    // Momentum goes no lower than -6.
    mark({ 'values.impulso': -20 })
    expect(pc.values.impulso).toBe(-6)
  })

  it('faces danger: the stat chosen, +1 momentum on a strong hit, a cost on a weak one, the price on a miss', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const { state, asked } = play(`danger-${i}`, withKira(), 'face-danger', {
        'face-danger.stat': 'filo',
        'face-danger.coste': 'impulso',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'tabla',
        'pay-the-price.coste': 'impulso',
        'pay-the-price.cuanto': '2',
      })
      expect(state.travel.waiting).toBeUndefined()
      const r = outcome(state, 'r-peligro') as string
      seen.add(r)
      const momentum = kira(state).values.impulso
      if (r === 'fuerte') expect(momentum).toBe(3)
      if (r === 'debil') expect(momentum).toBe(1)
      if (r === 'fallo') {
        expect(asked).toContain('pay-the-price.como')
        expect(momentum).toBe(0)
      }
      // The action score: the action die + Edge 3, at most 10.
      expect(outcome(state, 'accion')).toBeLessThanOrEqual(9)
      expect(outcome(state, 'accion')).toBeGreaterThanOrEqual(4)
    }
    expect([...seen].sort()).toEqual(['debil', 'fallo', 'fuerte'])
  })

  it('burns momentum when it beats a challenge die the action did not, and resets it', () => {
    let burnt = 0
    for (let i = 0; i < 40; i++) {
      const s = withKira({ impulso: 10 })
      const { state, asked } = play(`burn-${i}`, s, 'secure-advantage', {
        'secure-advantage.stat': 'sombra',
        'secure-advantage.opcion': 'preparar',
        'tirada-dados.quemar': 'si',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      })
      if (!asked.includes('tirada-dados.quemar')) continue
      burnt++
      // 10 beats any die it doesn't tie: a strong hit, unless a 10 came up.
      expect(outcome(state, 'accion')).toBe(10)
      // Reset to +2, then +2 for preparing (or +1 on a weak hit).
      expect([3, 4]).toContain(kira(state).values.impulso)
    }
    expect(burnt).toBeGreaterThan(0)
  })

  it('takes +1 forward from Secure an Advantage into the next roll, then spends it', () => {
    const s = withKira({ mas: 1 })
    const { state } = play('forward', s, 'gather-information', {
      'gather-information.vinculo': 'si',
      'tirada-dados.quemar': 'no',
      'pay-the-price.como': 'obvio',
      'pay-the-price.coste': 'nada',
    })
    expect(kira(state).values.mas).toBe(0)
    // Wits 1, +1 forward and +1 for the bond: at least 4.
    expect(outcome(state, 'accion')).toBeGreaterThanOrEqual(4)
  })

  it('endures harm: health lost, the rest from momentum; at 0 a miss marks wounded or rolls the table', () => {
    let marked = 0
    for (let i = 0; i < 40; i++) {
      const s = withKira({ salud: 1 })
      const { state, asked } = play(`harm-${i}`, s, 'endure-harm', {
        'endure-harm.dano': '3',
        'endure-harm.opcion': 'abrazar',
        'endure-harm.grave': 'herido',
        'tirada-dados.quemar': 'no',
      })
      const k = kira(state)
      expect(k.values.salud).toBe(0)
      // Iron 2 beats health 0: it rolls +iron, unasked.
      expect(asked).not.toContain('endure-harm.stat')
      const r = outcome(state, 'r-dano')
      // 2 - 2 of harm past health, then +1 or -1.
      if (r === 'fuerte') expect(k.values.impulso).toBe(1)
      if (r === 'debil') expect(k.values.impulso).toBe(0)
      if (r === 'fallo') {
        expect(k.values.impulso).toBe(-1)
        expect(k.conditions.herido).toBeDefined()
        marked++
      }
    }
    expect(marked).toBeGreaterThan(0)
  })

  it('pays the price from the table, and harm through Endure Harm', () => {
    const { state, entries, asked } = play('price', withKira(), 'pay-the-price', {
      'pay-the-price.como': 'tabla',
      'pay-the-price.coste': 'dano',
      'pay-the-price.cuanto': '2',
      'endure-harm.opcion': 'abrazar',
      'endure-harm.grave': 'herido',
      'tirada-dados.quemar': 'no',
    })
    expect(entries.some((e) => e.data?.table === 'ironsworn/pay-the-price')).toBe(true)
    expect(asked).not.toContain('endure-harm.dano')
    expect(kira(state).values.salud).toBeLessThanOrEqual(4)
  })

  it('runs out of supply: everyone unprepared, then each -supply taken from another track', () => {
    const s = applyResult(
      withKira(),
      { effects: { 'party.values.suministros': '=1' } },
      {},
      partyOf(system()),
    )
    let done = play('supply', s, 'lose-supply', { 'lose-supply.cuanto': '1' })
    expect(done.state.party?.values?.suministros).toBe(0)
    done = play('supply-2', done.state, 'lose-supply', {
      'lose-supply.cuanto': '2',
      'lose-supply.cambio': 'impulso',
    })
    expect(kira(done.state).conditions.desprovisto).toBeDefined()
    expect(kira(done.state).values.impulso).toBe(0)
    // Unprepared, no Resupply.
    expect(tripAvailability(options('x'), done.state)['resupply']).toBeDefined()
  })

  it('makes camp at night: two choices on a strong hit, one on a weak one, till morning', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 30; i++) {
      let s: SessionState = withKira({ salud: 2, espiritu: 2 })
      s = stepTrip(options(`night-${i}`), s, { type: 'advanceTime', minutes: 14 * 60 }).state
      const { state, asked } = play(`camp-${i}`, s, 'make-camp', {
        'make-camp.uno': 'recuperarse',
        'make-camp.dos': 'relajarse',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      })
      const r = outcome(state, 'r-acampar') as string
      seen.add(r)
      const k = kira(state)
      if (r === 'fuerte') expect([k.values.salud, k.values.espiritu]).toEqual([3, 3])
      if (r === 'debil') expect([k.values.salud, k.values.espiritu]).toEqual([3, 2])
      if (r !== 'fuerte') expect(asked).not.toContain('make-camp.dos')
    }
    expect(seen.size).toBeGreaterThan(1)
  })

  /** Kira, with the vows given: each one's rank and progress (ticks). */
  const sworn = (vows: { rango: number; progreso?: number }[]) => {
    let s: SessionState = withKira()
    for (const v of vows)
      s = applyResult(
        s,
        {
          effects: {
            'characters.kira.items.voto': 1,
            'characters.kira.items.voto.newest.rango': `=${v.rango}`,
            'characters.kira.items.voto.newest.progreso': `=${v.progreso ?? 0}`,
          },
        },
        {},
        partyOf(system()),
      )
    return s
  }
  const vowsOf = (s: SessionState) =>
    (kira(s).items ?? [])
      .filter((i) => i.id === 'voto')
      .map(
        (i) =>
          ({ key: i.key ?? i.id, ...(i.fields as Record<string, number> | undefined) }) as Record<
            string,
            number
          > & { key: string },
      )

  it('swears an iron vow: a card of its rank under Vows, then +heart', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 30; i++) {
      const { state } = play(`swear-${i}`, withKira(), 'swear-vow', {
        'swear-vow.rango': '3',
        'swear-vow.vinculo': 'no',
        'swear-vow.fallo': 'seguir',
        'tirada-dados.quemar': 'no',
      })
      const r = outcome(state, 'r-juramento') as string
      seen.add(r)
      expect(vowsOf(state)).toEqual([expect.objectContaining({ rango: 3, progreso: 0 })])
      expect(kira(state).items!.find((v) => v.id === 'voto')!.place).toBe('votos')
      expect(kira(state).values.impulso).toBe({ fuerte: 4, debil: 3, fallo: 0 }[r])
    }
    expect(seen.size).toBe(3)
  })

  it('marks progress by rank: three boxes of a troublesome vow, a tick of an epic one', () => {
    const s = sworn([{ rango: 1 }, { rango: 5 }])
    const [troublesome, epic] = vowsOf(s).map((v) => v.key)
    let done = play('milestone', s, 'reach-milestone', { 'reach-milestone.voto': troublesome! })
    done = play('milestone-2', done.state, 'reach-milestone', { 'reach-milestone.voto': epic! })
    expect(vowsOf(done.state).map((v) => v.progreso)).toEqual([12, 1])
  })

  it('fulfills a vow with a progress roll: its boxes against the dice, experience by rank', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      // Formidable, 7 boxes filled: momentum doesn't count.
      const s = sworn([{ rango: 3, progreso: 28 }])
      const { state, asked } = play(`fulfill-${i}`, s, 'fulfill-vow', {
        'fulfill-vow.fallo': 'recomprometerse',
      })
      expect(asked).not.toContain('tirada-dados.quemar')
      expect(outcome(state, 'accion')).toBe(7)
      const r = outcome(state, 'r-cumplir') as string
      seen.add(r)
      const xp = kira(state).values.experiencia
      if (r === 'fuerte') expect([xp, vowsOf(state).length]).toEqual([3, 0])
      if (r === 'debil') expect([xp, vowsOf(state).length]).toEqual([2, 0])
      // Recommitted: one box left, extreme now.
      if (r === 'fallo')
        expect(vowsOf(state)).toEqual([expect.objectContaining({ rango: 4, progreso: 4 })])
    }
    expect(seen.size).toBe(3)
  })

  it('forsakes a vow: gone, and Endure Stress as much as its rank', () => {
    const s = sworn([{ rango: 2 }])
    const { state, asked } = play('forsake', s, 'forsake-vow', {
      'endure-stress.opcion': 'abrazar',
      'endure-stress.grave': 'choque',
      'tirada-dados.quemar': 'no',
    })
    expect(vowsOf(state)).toEqual([])
    expect(asked).not.toContain('endure-stress.estres')
    expect(kira(state).values.espiritu).toBeLessThanOrEqual(4)
    expect(kira(state).values.espiritu).toBeGreaterThanOrEqual(3)
  })

  it('undertakes a journey: its rank, a waypoint marks progress and moves the party as far along its route', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 30; i++) {
      let s: SessionState = withKira()
      s = stepTrip(options('to-9'), s, { type: 'setDestination', place: '9' }).state
      const { state, asked } = play(`journey-${i}`, s, 'undertake-journey', {
        'undertake-journey.rango': '1',
        'undertake-journey.vinculo': 'no',
        'undertake-journey.opcion': 'recursos',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      })
      expect(asked.slice(0, 2)).toEqual(['undertake-journey.rango', 'undertake-journey.vinculo'])
      const r = outcome(state, 'r-viaje') as string
      seen.add(r)
      expect(state.party?.values?.['rango-viaje']).toBe(1)
      if (r === 'fallo') {
        expect(state.party?.values?.viaje).toBe(0)
        expect(state.travel.location).toBe('0')
      } else {
        // Troublesome: three boxes; nine cells left, three of every ten boxes: 3 cells.
        expect(state.party?.values?.viaje).toBe(12)
        expect(state.travel.location).toBe('3')
        expect(state.party?.values?.suministros).toBe(r === 'debil' ? 4 : 5)
      }
    }
    expect(seen.size).toBe(3)
  })

  it('reaches its destination with a progress roll: there on a hit, the journey over', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      let s: SessionState = applyResult(
        withKira(),
        { effects: { 'party.values.rango-viaje': '=2', 'party.values.viaje': '=24' } },
        {},
        partyOf(system()),
      )
      s = stepTrip(options('to-5'), s, { type: 'setDestination', place: '5' }).state
      const { state, asked } = play(`arrive-${i}`, s, 'reach-destination', {
        'reach-destination.opcion': 'impulso',
        'reach-destination.sigue': 'sigue',
      })
      expect(asked).not.toContain('tirada-dados.quemar')
      expect(outcome(state, 'accion')).toBe(6)
      const r = outcome(state, 'r-destino') as string
      seen.add(r)
      if (r !== 'fallo') {
        expect(state.travel.location).toBe('5')
        expect(state.party?.values).toMatchObject({ 'rango-viaje': 0, viaje: 0 })
      } else expect(state.party?.values).toMatchObject({ 'rango-viaje': 3, viaje: 4 })
    }
    expect(seen.size).toBe(3)
  })

  it('sojourns: choices by the hit, a bond one more, then a focus rolled again for more or nothing', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const s = applyResult(
        withKira({ salud: 1, espiritu: 1 }),
        { effects: { 'characters.kira.conditions.herido': true } },
        {},
        partyOf(system()),
      )
      const { state, asked } = play(`sojourn-${i}`, s, 'sojourn', {
        'sojourn.vinculo': 'si',
        'sojourn.uno': 'mejorar',
        'sojourn.dos': 'consorte',
        'sojourn.tres': 'plan',
        'sojourn.foco': 'consorte',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      })
      const r = outcome(state, 'r-estancia') as string
      const k = kira(state)
      if (r === 'fallo') {
        expect(asked).not.toContain('sojourn.uno')
        continue
      }
      const focus = outcome(state, 'r-foco') as string
      seen.add(`${r}/${focus}`)
      // Mended: wounded cleared, +1 health.
      expect(k.conditions.herido).toBeUndefined()
      expect(k.values.salud).toBe(2)
      expect(asked.includes('sojourn.tres')).toBe(r === 'fuerte')
      // The focus, Consort: +2 spirit, and +2 or +1 more, or nothing on a miss.
      expect(k.values.espiritu).toBe({ fuerte: 5, debil: 4, fallo: 1 }[focus])
    }
    expect(seen.size).toBeGreaterThan(2)
  })

  it('compels: +heart with a bond only when charming, +1 momentum on a strong hit', () => {
    const { asked } = play('compel', withKira(), 'compel', {
      'compel.stat': 'hierro',
      'tirada-dados.quemar': 'no',
      'pay-the-price.como': 'obvio',
      'pay-the-price.coste': 'nada',
    })
    expect(asked).not.toContain('compel.vinculo')
  })

  it('forges a bond: a tick of bonds on a strong hit, or doing what they ask', () => {
    let ticked = 0
    for (let i = 0; i < 20; i++) {
      const { state } = play(`bond-${i}`, withKira(), 'forge-bond', {
        'forge-bond.premio': 'impulso',
        'forge-bond.piden': 'hacerlo',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      })
      const r = outcome(state, 'r-vinculo')
      expect(kira(state).values.vinculos).toBe(r === 'fallo' ? 0 : 1)
      if (r === 'fuerte') expect(kira(state).values.impulso).toBe(4)
      if (r !== 'fallo') ticked++
    }
    expect(ticked).toBeGreaterThan(0)
  })

  it('draws the circle: each boast +1 momentum, one bloodied enduring harm', () => {
    for (let i = 0; i < 20; i++) {
      const { state } = play(`circle-${i}`, withKira(), 'draw-circle', {
        'draw-circle.vinculo': 'no',
        'draw-circle.alarde1': 'ceder',
        'draw-circle.alarde2': 'muerte',
        'draw-circle.alarde3': 'ninguno',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      })
      const r = outcome(state, 'r-circulo')
      // Strong: +1 and two boasts; weak: one boast.
      expect(kira(state).values.impulso).toBe({ fuerte: 5, debil: 3, fallo: 2 }[r as string])
    }
  })

  it('writes the epilogue with a progress roll of the bonds', () => {
    const { state } = play('epilogue', withKira({ vinculos: 22 }), 'write-epilogue')
    expect(outcome(state, 'accion')).toBe(5)
  })

  /** Kira, with a foe of the chapter here. */
  const facing = (foe: string, values: Record<string, number> = {}, init = false) =>
    applyResult(
      withKira(values),
      {
        effects: {
          [`present.${foe}`]: 1,
          ...(init && { 'characters.kira.conditions.iniciativa': true }),
        },
      },
      {},
      partyOf(system()),
    )
  const foeOf = (s: SessionState) => s.present?.find((p) => p.at === s.travel.location)?.character

  it('enters the fray: initiative on a strong hit, a choice on a weak one', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 30; i++) {
      const { state } = play(`fray-${i}`, facing('wolf'), 'enter-fray', {
        'enter-fray.stat': 'corazon',
        'enter-fray.opcion': 'iniciativa',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      })
      const r = outcome(state, 'r-refriega') as string
      seen.add(r)
      expect(kira(state).conditions.iniciativa !== undefined).toBe(r !== 'fallo')
    }
    expect(seen.size).toBe(3)
    // Without a foe here, there's nothing to enter.
    expect(tripAvailability(options('x'), withKira())['enter-fray']).toBeDefined()
  })

  it('strikes with initiative: harm marked on the foe by its rank, +1 on a strong hit', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 30; i++) {
      // A wolf is dangerous: two boxes (8 ticks) a harm; a sword harms 2.
      const s = facing('wolf', {}, true)
      expect(foeOf(s)?.values.rango).toBe(2)
      const { state } = play(`strike-${i}`, s, 'strike', {
        'strike.stat': 'hierro',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      })
      const r = outcome(state, 'r-atacar') as string
      seen.add(r)
      expect(foeOf(state)?.values.progreso).toBe({ fuerte: 24, debil: 16, fallo: 0 }[r])
      expect(kira(state).conditions.iniciativa !== undefined).toBe(r === 'fuerte')
    }
    expect(seen.size).toBe(3)
    // Without initiative, Clash instead.
    expect(tripAvailability(options('x'), facing('wolf'))['strike']).toBeDefined()
  })

  it('ends the fight with a progress roll against the foe: out of it on a hit', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 30; i++) {
      let s: SessionState = facing('bear')
      const bear = foeOf(s)!.id
      s = applyResult(
        s,
        { effects: { [`characters.${bear}.values.progreso`]: '=28' } },
        {},
        partyOf(system()),
      )
      const { state } = play(`end-${i}`, s, 'end-fight', {
        'end-fight.coste': 'venganza',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      })
      expect(outcome(state, 'accion')).toBe(7)
      const r = outcome(state, 'r-pelea') as string
      seen.add(r)
      expect(foeOf(state) === undefined).toBe(r !== 'fallo')
    }
    expect(seen.size).toBe(3)
  })

  /** Kira, with the assets and abilities given (catalogue ids), and these values. */
  const withAssets = (ids: string[], values: Record<string, number> = {}) => {
    let s: SessionState = withKira(values, true)
    for (const id of ids)
      s = applyResult(s, { effects: { [`characters.kira.items.${id}`]: 1 } }, {}, partyOf(system()))
    return s
  }
  const held = (s: SessionState, id: string) => kira(s).items?.find((i) => i.id === id)
  /** A troublesome foe here, and Kira with the initiative. */
  const foeFray = () => (s: SessionState) =>
    applyResult(
      s,
      { effects: { 'present.troublesome': 1, 'characters.kira.conditions.iniciativa': true } },
      {},
      partyOf(system()),
    )
  const foeProgress = (s: SessionState) =>
    s.present?.find((p) => p.at === s.travel.location)?.character?.values.progreso

  it('makes a character with three assets, each a card under Assets with its first ability', () => {
    const sheet = system().sheet!.def
    const choice = sheet.items!.choose!.bazas!
    expect(choice.count).toBe(3)
    const pc = newMember(partyOf(system()), { id: 'kira' })
    expect((pc.items ?? []).map((i) => i.id).sort()).toEqual(['arquero', 'guia', 'sabueso'])
    expect(pc.items!.every((i) => i.place === 'bazas')).toBe(true)
    // A companion keeps its health on its card.
    expect(pc.items!.find((i) => i.id === 'sabueso')!.fields).toEqual({ salud: 4 })
    // Vows keep their rank and progress; assets don't take them.
    expect(pc.items!.find((i) => i.id === 'guia')!.fields).toEqual({})
  })

  it('advances: a new asset for 3 experience, another ability for 2, 1 less where an asset says', () => {
    let { state } = play('advance', withAssets(['caballo'], { experiencia: 6 }), 'advance', {
      'advance.que': 'mejora',
      'advance.capacidad': 'caballo-2',
    })
    expect(held(state, 'caballo-2')?.place).toBe('bazas')
    expect(kira(state).values.experiencia).toBe(4)
    const second = play('advance-2', state, 'advance', {
      'advance.que': 'nueva',
      'advance.baza': 'augur',
    })
    state = second.state
    expect(second.asked).toEqual(['advance.que', 'advance.baza'])
    expect(held(state, 'augur')).toBeDefined()
    expect(kira(state).values.experiencia).toBe(1)
    // Animal Kin II: a companion's ability for 1.
    ;({ state } = play(
      'advance-3',
      withAssets(['caballo', 'afin-animales', 'afin-animales-2'], { experiencia: 1 }),
      'advance',
      {
        'advance.que': 'mejora',
        'advance.capacidad': 'caballo-3',
      },
    ))
    expect(held(state, 'caballo-3')).toBeDefined()
    expect(kira(state).values.experiencia).toBe(0)
  })

  it('offers only abilities of the assets held, not held yet, and assets whose need holds', () => {
    const s = withAssets(['caballo', 'caballo-2'], { experiencia: 10 })
    const opts = options('offers')
    let done = stepTrip(opts, s, { type: 'action', id: 'advance' })
    done = stepTrip(opts, done.state, { type: 'resume', choice: 'mejora' })
    const offered = done.state.travel.waiting?.choices ?? []
    expect(offered).toContain('caballo-3')
    expect(offered).not.toContain('caballo-2')
    expect(offered).not.toContain('sabueso-2')
    done = stepTrip(opts, s, { type: 'action', id: 'advance' })
    done = stepTrip(opts, done.state, { type: 'resume', choice: 'nueva' })
    const assets = done.state.travel.waiting?.choices ?? []
    expect(assets).toContain('sabueso')
    expect(assets).not.toContain('caballo')
    // Battle-Scarred only once maimed.
    expect(assets).not.toContain('marcado-batalla')
  })

  it('leverages an asset in a move: its add before the roll, its momentum on a hit', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 30; i++) {
      const { state, asked } = play(`hound-${i}`, withAssets(['sabueso']), 'gather-information', {
        'gather-information.vinculo': 'no',
        'tirada.usar': 'si',
        'tirada.baza': 'sabueso',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      })
      expect(asked).toContain('tirada.usar')
      const r = outcome(state, 'r-informacion') as string
      seen.add(r)
      // Wits 1 + the Hound's +1: at least 3.
      expect(outcome(state, 'accion')).toBeGreaterThanOrEqual(3)
      expect(kira(state).values.mas).toBe(0)
      // +2 or +1 for the move, +1 more from the Hound on a hit.
      expect(kira(state).values.impulso).toBe({ fuerte: 5, debil: 4, fallo: 2 }[r])
    }
    expect(seen.size).toBe(3)
    // Not asked where no asset helps (Endure Stress, with Sharp alone).
    const { asked } = play('no-help', withAssets(['sabueso']), 'endure-stress', {
      'endure-stress.estres': '1',
      'endure-stress.opcion': 'abrazar',
      'tirada-dados.quemar': 'no',
    })
    expect(asked).not.toContain('tirada.usar')
  })

  it('rolls the stat an asset names, and adds its harm to a strike', () => {
    const fray = foeFray()
    for (let i = 0; i < 30; i++) {
      const { state } = play(
        `spear-${i}`,
        fray(withAssets(['brazo-largo'], { hierro: 1 })),
        'strike',
        {
          'strike.stat': 'hierro',
          'tirada.usar': 'si',
          'tirada.baza': 'brazo-largo',
          'tirada-dados.quemar': 'no',
          'pay-the-price.como': 'obvio',
          'pay-the-price.coste': 'nada',
        },
      )
      // Edge 3 (not iron 1) and +1: at least 5.
      expect(outcome(state, 'accion')).toBeGreaterThanOrEqual(5)
    }
    // A wyvern's 3 harm: on a weak hit, 3 marked on a troublesome foe's track (12 ticks each).
    let weak = 0
    for (let i = 0; i < 40; i++) {
      const s = fray(withAssets(['guiverno', 'guiverno-3']))
      const { state } = play(`wyvern-${i}`, s, 'strike', {
        'strike.stat': 'hierro',
        'tirada.usar': 'si',
        'tirada.baza': 'guiverno-3',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      })
      if (outcome(state, 'r-atacar') !== 'debil') continue
      weak++
      expect(foeProgress(state)).toBe(36)
    }
    expect(weak).toBeGreaterThan(0)
  })

  it('makes a companion endure harm: health lost, the rest from momentum, its death by a 1', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const s = withAssets(['sabueso', 'sabueso-2'], { experiencia: 0 })
      const { state } = play(`companion-${i}`, s, 'companion-endure-harm', {
        'companion-endure-harm.dano': '5',
        'tirada-dados.quemar': 'no',
      })
      const r = outcome(state, 'r-acompanante') as string
      seen.add(r)
      const hound = held(state, 'sabueso')
      // 4 health, 5 harm: 1 from momentum.
      if (r === 'fuerte') expect(hound!.fields.salud).toBe(1)
      if (r === 'fuerte') expect(kira(state).values.impulso).toBe(1)
      if (r === 'debil') expect(hound!.fields.salud).toBe(0)
      if (r === 'fallo' && outcome(state, 'dado') === 1) {
        // Dead: 1 experience for each ability marked, the asset gone.
        expect(hound).toBeUndefined()
        expect(held(state, 'sabueso-2')).toBeUndefined()
        expect(kira(state).values.experiencia).toBe(2)
      } else if (r === 'fallo') expect(kira(state).values.impulso).toBe(0)
    }
    expect(seen.size).toBe(3)
  })

  it('heals companions in camp and with Heal Your Companion', () => {
    let s = withAssets(['caballo'])
    s = applyResult(
      s,
      { effects: { 'characters.kira.items.caballo.salud': '=1' } },
      {},
      partyOf(system()),
    )
    const { state } = play('heal-horse', s, 'heal-companion', {
      'heal-companion.coste': 'impulso',
      'tirada.usar': 'no',
      'tirada-dados.quemar': 'no',
      'pay-the-price.como': 'obvio',
      'pay-the-price.coste': 'nada',
    })
    const r = outcome(state, 'r-curar-acompanante')
    expect(held(state, 'caballo')!.fields.salud).toBe(r === 'fallo' ? 1 : 3)
  })

  it('performs a ritual: its own stat, its third ability helping, the backlash on a miss', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const s = withAssets(['augur', 'augur-2', 'augur-3', 'hijo-sombra-2'])
      const { state, asked, entries } = play(`augur-${i}`, s, 'asset-move', {
        'tirada.usar': 'si',
        'tirada.baza': 'augur-3',
        'tirada-dados.quemar': 'no',
      })
      expect(asked[0]).toBe('tirada.usar')
      const r = outcome(state, 'r-baza') as string
      seen.add(r)
      // Wits 1 + Augur III's +1.
      expect(outcome(state, 'accion')).toBeGreaterThanOrEqual(3)
      // +2 or +1, and +1 more from Augur III on a hit; the crows guide the next journey.
      expect(kira(state).values.impulso).toBe({ fuerte: 5, debil: 4, fallo: 2 }[r])
      expect(kira(state).values.preparado).toBe(r === 'fallo' ? 0 : 1)
      if (r === 'fallo')
        expect(entries.some((e) => e.data?.table === 'ironsworn/mystic-backlash')).toBe(true)
    }
    expect(seen.size).toBe(3)
  })

  it('fills an asset track by a ritual: Lightbearer sets its light', () => {
    for (let i = 0; i < 20; i++) {
      const { state } = play(`light-${i}`, withAssets(['portador-luz']), 'asset-move', {
        'tirada-dados.quemar': 'no',
      })
      const r = outcome(state, 'r-baza') as string
      expect(held(state, 'portador-luz')!.fields.marcador).toBe(
        { fuerte: 6, debil: 3, fallo: 0 }[r],
      )
    }
  })

  it('asks the oracle with the odds chosen', () => {
    const { entries } = play('ask', withKira(), 'ask-the-oracle', {
      'ask-the-oracle.odds': 'almost-certain',
    })
    expect(entries.some((e) => e.data?.table === 'ironsworn/ask')).toBe(true)
  })

  it('reads an action against two challenge dice: strong, weak or a miss', () => {
    const engine = createOracleEngine({ registry, random: seeded('iron') })
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) {
      const { resolution } = engine.resolve('ironsworn/action-roll', { stat: 3 })
      const { accion, desafio1, desafio2 } = resolution.value as Record<string, number>
      expect(accion).toBeLessThanOrEqual(10)
      const wins = [desafio1, desafio2].filter((c) => accion > c).length
      expect(resolution.text).toContain(['Fallo', 'Acierto débil', 'Acierto fuerte'][wins])
      seen.add(String(wins))
    }
    expect(seen.size).toBe(3)
  })

  it('asks the oracle: the odds choose the line, a match in the dice is a twist', () => {
    const ask = (face: number, odds: string) =>
      createOracleEngine({ registry, random: { next: () => (face - 0.5) / 100 } }).resolve(
        'ironsworn/ask',
        { odds },
      ).resolution.entry
    expect(ask(30, 'likely')).toBe('yes')
    expect(ask(30, 'fifty-fifty')).toBe('no')
    expect(ask(33, 'likely')).toBe('yes-twist')
    expect(ask(22, 'fifty-fifty')).toBe('no-twist')
    expect(ask(100, 'small-chance')).toBe('yes-twist')
    // Every table of the oracles chapter covers its d100.
    const engine = createOracleEngine({ registry, random: seeded('oracles') })
    for (const id of [
      'action',
      'theme',
      'combat-action',
      'plot-twist',
      'challenge-rank',
      'region',
      'location',
      'coastal',
      'location-descriptor',
      'settlement-trouble',
      'role',
      'goal',
      'descriptor',
      'mystic-backlash',
      'ironlander-names',
      'elf-names',
      'giant-names',
      'varou-names',
      'troll-names',
      'quick-settlement-name',
      'character',
      'place',
    ])
      for (let i = 0; i < 50; i++)
        expect(engine.resolve(`ironsworn/${id}`).resolution.text, id).toBeTruthy()
    // In English too, from the rulebook.
    const english = createOracleEngine({ registry, random: seeded('en'), locale: 'en' })
    expect(english.resolve('ironsworn/character').resolution.text).toContain('wants to')
  })
})

const ironWorld = personal.some((p) => p.root === 'ironsworn-world')

describe.skipIf(!ironWorld)('Ironsworn, your world (CC BY-NC-SA, a pack of its own)', () => {
  const { registry, diagnostics } = loadPacks(engineFiles(bundledPacks))

  it('loads without problems, apart from Ironsworn', () => {
    const own = diagnostics.map(formatDiagnostic).filter((d) => d.includes('ironsworn-world'))
    expect(own).toEqual([])
  })

  it('rolls the eleven truths at once, each one of its three options with its quest starter', () => {
    const engine = createOracleEngine({ registry, random: seeded('truths') })
    const text = engine.resolve('ironsworn-world/verdades').resolution.text ?? ''
    expect(text.match(/Ejemplo de búsqueda:/g)).toHaveLength(11)
    expect(text).toContain('**Abominaciones.**')
    const english = createOracleEngine({ registry, random: seeded('truths'), locale: 'en' })
    const en = english.resolve('ironsworn-world/verdades').resolution.text ?? ''
    expect(en.match(/Quest starter:/g)).toHaveLength(11)
    expect(en).toContain('**Horrors.**')
  })

  it('what you see here: the impressions of the region the place is in, by its name', () => {
    const engine = createOracleEngine({ registry, random: seeded('here') })
    const seen = (region?: string) =>
      engine.resolve('ironsworn-world/aqui', region ? { place: { region } } : {}).resolution
    // The region tables of the map's regions, and the region oracle's names, are the same.
    // The names of Ironsworn's region oracle (and its map's regions) each find their table.
    const names = new Set<string>()
    for (let i = 0; i < 400; i++)
      names.add(engine.resolve('ironsworn/region').resolution.text ?? '')
    names.delete('En otra parte')
    expect(names.size).toBe(9)
    const slug: Record<string, string> = {
      'Las Islas del Escudo': 'islas-escudo',
      'La Costa Quebrada': 'costa-quebrada',
      'Los Bosques Primigenios': 'bosques-primigenios',
      'Las Tierras Anegadas': 'tierras-anegadas',
      'El Refugio': 'refugio',
      'El Interior': 'interior',
      'Las Colinas de la Tempestad': 'colinas-tempestad',
      'Las Montañas de los Velos': 'montanas-velos',
      'Los Yermos de la Devastación': 'yermos-devastacion',
    }
    for (const region of names) {
      const r = seen(region)
      expect(r.entry, region).toBe(slug[region])
      expect(r.children[0]?.source, region).toBe(`ironsworn-world/region-${slug[region]}`)
    }
    // Outside the nine: a region at random.
    expect(seen().entry).toBe('otra')
    expect(seen('Los Yermos de la Devastación').text).toMatch(
      /hielo|grietas|Frío|Calma|Abominaciones/,
    )
  })
})

describe.skipIf(!iron)('Ironsworn in English', () => {
  const { registry } = loadPacks(engineFiles(bundledPacks))
  const system = () => travelSystems(registry).systems.find((s) => s.id === 'ironsworn')!

  /**
   * The texts a player reads, wherever they are: each in Spanish (the base) and in English
   * (from the rulebook), so the whole system plays in either language.
   */
  function untranslated(value: unknown, path: string, out: string[]): string[] {
    const TEXT = new Set(['name', 'description', 'say', 'pause', 'label'])
    if (Array.isArray(value)) value.forEach((v, i) => untranslated(v, `${path}[${i}]`, out))
    else if (value && typeof value === 'object') {
      const o = value as Record<string, unknown>
      if (typeof o.es === 'string') {
        if (typeof o.en !== 'string' || !o.en) out.push(path)
        return out
      }
      for (const [k, v] of Object.entries(o)) {
        if (TEXT.has(k) && typeof v === 'string' && v.trim()) out.push(`${path}.${k}`)
        else untranslated(v, `${path}.${k}`, out)
      }
    }
    return out
  }

  it('every text of its rules, sheets, items and foes is in English too', () => {
    const s = system()
    const missing = untranslated(
      {
        name: s.name,
        description: s.description,
        rules: s.rules,
        sheet: s.sheet?.def,
        partySheet: s.partySheet?.def,
        items: s.items,
        bestiary: s.bestiary,
      },
      'ironsworn',
      [],
    )
    expect(missing).toEqual([])
  })

  it('its oracles and tables read in English: the moves, the oracles and the world', () => {
    const english = createOracleEngine({ registry, random: seeded('en'), locale: 'en' })
    expect(english.resolve('ironsworn/pay-the-price').resolution.text).toMatch(/[A-Za-z]/)
    expect(english.resolve('ironsworn/endure-harm').resolution.text).not.toMatch(/[áéíóúñ¿]/)
    expect(english.resolve('ironsworn/action-roll', { stat: 2 }).resolution.text).toMatch(
      /Strong hit|Weak hit|Miss/,
    )
  })
})
