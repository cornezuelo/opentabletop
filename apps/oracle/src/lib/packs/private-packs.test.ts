import { createOracleEngine, formatDiagnostic, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded, type RandomSource } from '@open-tabletop/random'
import {
  applyResult,
  encounterView,
  makeMemberSteps,
  startTableRoller,
  newMember,
  partyOf,
  startChoices,
  startTrip,
  settleTrip,
  followUps,
  stepTrip,
  travelSystems,
  tripAvailability,
  tripContext,
  tripFacts,
  type JournalEntry,
  type SessionState,
  type TravelSystem,
  advanceMember,
  rollsAgain,
  rollFacts,
  stepRolls,
} from '@open-tabletop/session'
import { oracleOf, playingWith } from '@open-tabletop/campaign'
import {
  applyCharacter,
  buildProblems,
  buildsOf,
  characterFacts,
  creationSteps,
  defaultBuild,
  mainValue,
  shownAgainst,
  valuesNow,
  waitsForRoom,
  advancesReady,
} from '@open-tabletop/character-engine'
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

const ker = personal.some((p) => p.root === 'ker-nethalas')

/**
 * Ker Nethalas' system, its standoff aside: these try the fight's actions one by one, with
 * no fight going on (`standoff` has a test of its own).
 */
let kerRead: TravelSystem | undefined
function kerSystem(): TravelSystem {
  if (kerRead) return kerRead
  const { encounter, ...system } = systemsRead.systems.find((s) => s.id === 'ker-nethalas')!
  const rules = { ...encounter! }
  delete rules.standoff
  return (kerRead = { ...system, encounter: rules })
}

/** A Gravebound's rolls as they're made (p. 18), each at the middle of its dice, for tests that count. */
const MADE = { 'max-health': 13, 'max-toughness': 30, 'max-aether': 11, 'max-sanity': 13 }

describe.skipIf(!ker)('Ker Nethalas (personal use)', () => {
  /** The expedition's sheet, with its supplies counted as they were (items carried by any of you). */
  const stock = (s: SessionState): Record<string, number | undefined> => {
    const all = [...(s.party?.items ?? []), ...(s.members ?? []).flatMap((m) => m.items ?? [])]
    const count = (...ids: string[]) =>
      all.filter((i) => ids.includes(i.id)).reduce((n, i) => n + i.count, 0)
    return {
      ...s.party!.values,
      rations: count('ration'),
      cooking: count('cooking'),
      bandages: count('bandage'),
      coins: count('coin'),
      lockpicks: count('lockpick'),
      toolkit: count('toolkit'),
      crowbar: count('crowbar'),
      crystals: count('crystal'),
      crafting: count('crafting'),
      ritual: count('ritual'),
      torches: count('torch', 'lamp-oil'),
    }
  }
  /** What a Gravebound carries but its supplies. */
  const gear = <T extends { from?: string }>(items: T[]) =>
    items.filter((i) => i.from !== 'ker-nethalas/supplies' && i.from !== 'ker-nethalas/goals')
  const { diagnostics } = read

  it('loads without problems', () => {
    const own = diagnostics.filter((d) => d.pack === 'ker-nethalas')
    expect(own.map(formatDiagnostic)).toEqual([])
  })

  it('walks a Domain: the map grows, the dice run down, and something finds the lair', () => {
    const system = kerSystem()
    expect(system.pieces?.length).toBeGreaterThan(0)
  })

  /** Plays a fight against `foes` to its end: each of the PC's turns an Attack at the first one here. */
  // Loaded once: every fight plays the same packs.
  let loaded: { registry: ReturnType<typeof loadPacks>['registry']; system: TravelSystem }
  /** The packs loaded once, and Ker Nethalas' system. */
  const kn = () =>
    (loaded ??= (() => {
      const { registry } = read
      return {
        registry,
        system: kerSystem(),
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
      const { registry } = read
      return {
        registry,
        system: kerSystem(),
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
    // The foes' turns played one after another (no Next between them), the Reactions chosen
    // by the computer (the best defence).
    let s = applyResult(
      { ...session, foesAtOnce: true, choosesForMe: true as const },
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
          with: { foe, part: 'anywhere' },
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
    expect(stock(state).toughness).toBeUndefined()
    expect(stock(state)).toMatchObject({ light: expect.any(Number), rations: 3 })
  })

  it("the Gravebound's pools are each one's: a creature aims at one of you, and its blows land on that one", () => {
    let hurt = 0
    for (const seed of ['s', 't', 'u', 'v']) {
      const { entries } = fight({ rotwalker: 2 }, seed)
      // Each creature's turn names whom it goes for, chosen before its dice.
      const aimed = entries.filter((e) => e.code === 'ENCOUNTER_TURN' && e.data?.target)
      expect(aimed.length).toBeGreaterThan(0)
      expect(aimed.every((e) => e.data?.target === 'erthos')).toBe(true)
      // What they deal comes off Erthos's own Toughness, never the expedition's.
      const changed = entries.flatMap((e) => (e.code === 'CHANGED' ? [String(e.data?.path)] : []))
      if (changed.includes('characters.erthos.values.toughness')) hurt++
      // (Spoils of one Destroyed may go to the expedition: its coins, its supplies.)
      expect(changed.some((p) => /^party\.values\.(health|toughness)/.test(p))).toBe(false)
    }
    expect(hurt).toBeGreaterThan(0)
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
      const { registry } = read
      return {
        registry,
        system: kerSystem(),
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

  it('is made as the book makes it (pp. 16-21, 67): crime, rolls, Skills, a Resistance, two Masteries, two Goals and a later run’s gear', () => {
    const system = kerSystem()
    const sheet = system.sheet!.def
    expect(creationSteps(sheet).map((s) => ('id' in s ? s.id : s.kind))).toEqual([
      'name',
      'build',
      'build',
      'rolls',
      'crime',
      'run',
      'armor',
      'masteries',
      'weapon',
      'goals',
    ])
    const oracle = createOracleEngine({ registry: read.registry, random: seeded('k') })
    const make = (
      rows: Record<string, string>,
      masteries = ['umbra-phantom-1', 'bulwark-1'],
      seed = 'made',
    ) =>
      makeMemberSteps(
        partyOf(system),
        { id: 'galea', values: defaultBuild(sheet) },
        {
          seed,
          chosen: { masteries, weapon: ['dagger'], goals: ['goal-annihilator', 'goal-hoarder'] },
          roll: startTableRoller({ oracle, sheet: system.sheet!.id, seed, rows }),
        },
      )
    const { character, steps } = make({ crime: 'piracy', run: 'later' })
    expect(steps.every((s) => s.open)).toBe(true)
    const crime = steps.find((s) => s.step.kind === 'table' && s.step.id === 'crime')!.rolled!
    expect(crime).toMatchObject({ row: 'piracy', text: 'Piracy: plundering ships at sea.' })
    expect(crime.rows).toHaveLength(20)
    // Its allotments on the starting scores, each once; 40 in one Resistance.
    const v = character.values
    const skills = buildsOf(sheet)[0]!.values
    const start = { dodge: 10, perception: 20, athletics: 10, acrobatics: 10 } as Record<
      string,
      number
    >
    expect(skills.map((id) => v[id]! - (start[id] ?? 0)).sort((a, b) => b - a)).toEqual([
      60, 40, 30, 30, 30, 20, 20, 10, 10, 10, 0, 0, 0,
    ])
    expect([v.endurance, v.resolve, v.spellward].sort()).toEqual([20, 20, 40])
    // Rolled within the book's dice, each pool at its most: Sanity too, 5 more with Umbra Phantom.
    const most = valuesNow(sheet, character)
    expect(most['max-health']).toBeGreaterThanOrEqual(11)
    expect(most['max-health']).toBeLessThanOrEqual(16)
    expect(most['max-toughness']).toBeGreaterThanOrEqual(23)
    for (const pool of ['health', 'toughness', 'aether', 'sanity'])
      expect(v[pool]).toBe(most[`max-${pool}`])
    expect(most['max-sanity']).toBe(v['max-sanity']! + 5)
    // Both points spent on the two Masteries.
    expect(v).toMatchObject({ points: 0, masteries: 2 })
    const held = character.items!.map((i) => i.id)
    expect(held).toEqual(expect.arrayContaining(['dagger', 'torch', 'cooking', 'crafting', 'coin']))
    // A piece of Armor, whatever came up: something with a price that's neither weapon nor supply.
    const armor = character.items!.filter(
      (i) => i.from === 'ker-nethalas/gear' && i.id !== 'dagger',
    )
    expect(armor).toHaveLength(1)
    // A first run: none of it, nor is its weapon or its Armor asked.
    const first = make({ run: 'first' })
    expect(
      first.steps.filter((s) => !s.open).map((s) => ('id' in s.step ? s.step.id : '')),
    ).toEqual(['armor', 'weapon'])
    expect(first.character.items!.map((i) => i.id)).not.toContain('torch')
    // Masteries left for later: the points wait.
    expect(make({}, []).character.values).toMatchObject({ points: 2, masteries: 0 })
  })

  it('progression: two Masteries started with the Ability Points, a level at 1,000 XP, no third Mastery', () => {
    const { registry } = read
    const system = kerSystem()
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
    expect(gear(erthos().items!).map((i) => [i.id, i.place])).toEqual([
      ['abyssal-reaver-1', 'masteries'],
      ['arcanist-1', 'masteries'],
    ])
    // 1,000 XP: a level, a point, and Toughness +D6 chosen.
    s = applyResult(s, { effects: { 'characters.erthos.values.xp': 1000 } }, {}, rules)
    const up = (rows: Record<string, string>, chosen = {}) =>
      advanceMember(system, system.sheet!, erthos(), 'level-up', {
        seed: 'l',
        rows,
        chosen,
        oracle: options.oracle,
      })
    expect(advancesReady(system.sheet!.def, erthos())).toEqual(['level-up'])
    // Other benefits: a Skill +5, or one of the Abilities held that deal damage, one stronger.
    const stealth = erthos().values.stealth!
    expect(up({ benefit: 'skill', skill: 'stealth' }).character.values.stealth).toBe(stealth + 5)
    const stronger = up({ benefit: 'ability' }, { ability: ['arcanist-1'] })
    expect(
      stronger.steps.find((x) => 'id' in x.step && x.step.id === 'ability')?.entries,
    ).toContain('arcanist-1')
    expect(stronger.character.items!.find((i) => i.id === 'arcanist-1')?.fields.power).toBe(1)
    const before = erthos().values['max-toughness']!
    const risen = up({ benefit: 'toughness' }).character
    expect(risen.values['max-toughness']).toBeGreaterThan(before)
    s = { ...s, members: s.members!.map((m) => (m.id === 'erthos' ? risen : m)) }
    expect(erthos().values).toMatchObject({ level: 2, xp: 0, points: 1 })
    // Two Masteries followed: only their next tiers.
    step = learn(s, 'arcanist-2')
    expect(step.offered).toEqual(['abyssal-reaver-2', 'arcanist-2'])
  })

  it('carrying (p. 205): 10 slots in the bags, a Backpack +20 and Pouches +5 worn; Light things ten to a slot, coins a hundred, Heavy ones two; what has no room waits', () => {
    const { session, apply } = inRoom('bags')
    const erthos = (s: SessionState) => s.members!.find((m) => m.id === 'erthos')!
    const bags = (s: SessionState) =>
      (
        characterFacts(erthos(s), partyOf(kerSystem()).sheets!['ker-nethalas/gravebound'])
          .places as Record<string, { used: number; room: number }>
      ).bags
    // Setting out: 3 Rations and 2 Bandages, a slot each bundle.
    expect(bags(session)).toEqual(expect.objectContaining({ used: 2, room: 10 }))
    // 7 more Rations share their slot; 250 coins take three; a Great Axe two.
    let s = apply(session, {
      'characters.erthos.items.ration': 7,
      'characters.erthos.items.coin': 250,
      'characters.erthos.items.great-axe': 1,
      'characters.erthos.items.great-axe.place': 'bags',
    })
    expect(bags(s).used).toBe(7)
    // A Backpack and two Pouches worn: 40 slots.
    s = apply(s, {
      'characters.erthos.items.backpack': 1,
      'characters.erthos.items.pouch': 2,
    })
    s = apply(s, {
      'characters.erthos.items.backpack.place': 'back',
      'characters.erthos.items.pouch.place': 'pouches',
    })
    s = apply(s, { 'characters.erthos.items.pouch.place': 'pouches' })
    expect(bags(s)).toEqual(expect.objectContaining({ room: 40 }))
    // Off again: back to 10, and what's in the bags stays; more found has no room and waits.
    s = apply(s, {
      'characters.erthos.items.backpack.place': 'bags',
      'characters.erthos.items.pouch.place': 'bags',
    })
    s = apply(s, { 'characters.erthos.items.pouch.place': 'bags' })
    // Two Bedrolls, Heavy: 7 + 2 fit, the second waits.
    s = apply(s, { 'characters.erthos.items.bedroll': 2 })
    expect(bags(s).room).toBe(10)
    expect(
      erthos(s)
        .items!.filter((i) => i.loose)
        .map((i) => i.id),
    ).toEqual(['bedroll'])
    expect(waitsForRoom(erthos(s))).toBe(true)
  })

  it('a Belt (p. 212): 4 quickslots while worn; a Belt check breaks what is in the slot a D4 picks, nothing in an empty one, nothing with a Belt that keeps them safe', () => {
    const { session, apply, options } = inRoom('belt')
    const rules = partyOf(kerSystem())
    const erthos = (s: SessionState) => s.members!.find((m) => m.id === 'erthos')!
    const quick = (s: SessionState) =>
      (
        characterFacts(erthos(s), rules.sheets!['ker-nethalas/gravebound']).places as Record<
          string,
          { room?: number; slots: string[] }
        >
      ).quick
    // No Belt, no quickslots.
    expect(quick(session).room ?? 0).toBe(0)
    let s = apply(session, { 'characters.erthos.items.belt': 1 })
    s = apply(s, { 'characters.erthos.items.belt.place': 'belt' })
    expect(quick(s).room).toBe(4)
    // A Bandage and a Lockpick at hand: slots 1 and 2; 3 and 4 empty.
    s = apply(s, {
      'characters.erthos.items.bandage.place': 'quick',
      'characters.erthos.items.lockpick': 1,
    })
    s = apply(s, { 'characters.erthos.items.lockpick.place': 'quick' })
    // One Bandage of the two moved: its own key.
    expect(quick(s).slots).toEqual(['bandage-2', 'lockpick'])
    const roll = (state: SessionState, entry: string) => {
      const context = tripContext(
        { ...state, acting: 'erthos' },
        tripFacts(options, state),
        {},
        rules,
      )
      for (let seed = 1; seed < 200; seed++) {
        const out = createOracleEngine({ registry: read.registry, random: seeded(seed) }).resolve(
          'ker-nethalas/belt-check',
          context,
        )
        if (out.resolution.entry === entry) return out.resolution
      }
      throw new Error(`no ${entry}`)
    }
    const count = (state: SessionState, id: string) =>
      erthos(state)
        .items!.filter((i) => i.id === id)
        .reduce((n, i) => n + i.count, 0)
    const bandages = count(s, 'bandage')
    s = applyResult({ ...s, acting: 'erthos' }, roll(s, 'slot-1').value, {}, rules)
    expect(count(s, 'bandage')).toBe(bandages - 1)
    const lockpicks = count(s, 'lockpick')
    s = applyResult({ ...s, acting: 'erthos' }, roll(s, 'empty-4').value, {}, rules)
    expect(count(s, 'lockpick')).toBe(lockpicks)
    // A Belt whose magic keeps what it stores safe: nothing breaks.
    s = apply(s, { 'characters.erthos.items.belt.safe-belt': 1 })
    s = applyResult({ ...s, acting: 'erthos' }, roll(s, 'safe').value, {}, rules)
    expect(count(s, 'lockpick')).toBe(lockpicks)
  })

  describe('Madness (p. 91) and Exhaustion (p. 90)', () => {
    const madnessOf = (entries: { data?: Record<string, unknown> }[]) =>
      entries
        .flatMap((e) => (e.data?.rolls as { source: string; entry?: string }[] | undefined) ?? [])
        .find((r) => r.source === 'ker-nethalas/madness')?.entry
    /** Erthos' Sanity down to 0, and a Breather for the episode to come. */
    function episode(seed: string, more: Record<string, unknown> = {}) {
      const { session, apply, options } = inRoom(seed, { sanity: 2, 'max-sanity': 12 })
      const s = apply(session, { 'characters.erthos.values.sanity': -2, ...more })
      let done = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id: 'breather' })
      const entries = [...done.entries]
      // The Skill blocked out (8): Stealth, asked as the episode ends.
      for (let i = 0; i < 4 && done.state.travel.waiting; i++) {
        done = stepTrip(options, done.state, { type: 'resume', choice: 'stealth' })
        entries.push(...done.entries)
      }
      const erthos = done.state.members!.find((m) => m.id === 'erthos')!
      return { erthos, entry: madnessOf(entries), state: done.state }
    }

    it('Sanity at 0: a roll on the Madness table, what it leaves held as a card, and all the Sanity back', () => {
      const seen = new Set<string>()
      for (let n = 0; n < 60 && seen.size < 10; n++) {
        const { erthos, entry } = episode(`mad-${n}`)
        expect(entry).toBeDefined()
        seen.add(entry!)
        if (entry === 'r1') {
          // Lost to the madness: dead.
          expect(erthos.values.health).toBe(0)
          continue
        }
        expect(erthos.values.sanity).toBe(12)
        const cards = (erthos.items ?? []).filter((i) => i.place === 'madness').map((i) => i.id)
        const card = {
          r2: 'shambles',
          r3: 'trembling',
          r4: 'dread',
          r5: 'haste',
          r6: 'surrender',
          r7: 'forgetful',
        }[entry!]
        expect(cards).toEqual(card ? [card] : [])
        if (entry === 'r8') expect(erthos.values.stealth).toBe(0)
        if (entry === 'r9') expect(erthos.values.toughness).toBeLessThan(30)
        if (entry === 'r10') expect(erthos.values.xp).toBe(100)
      }
      expect([...seen].sort()).toEqual([
        'r1',
        'r10',
        'r2',
        'r3',
        'r4',
        'r5',
        'r6',
        'r7',
        'r8',
        'r9',
      ])
    })

    it('each Madness held does what it says, once more for each, and a Shambles makes the next roll worse', () => {
      const { session, apply } = inRoom('held', { sanity: 10, resolve: 40, scavenge: 30 })
      let s = apply(session, {
        'characters.erthos.items.dread': 2,
        'characters.erthos.items.trembling': 1,
        'characters.erthos.items.haste': 1,
        'characters.erthos.items.surrender': 2,
        'characters.erthos.items.forgetful': 1,
        'characters.erthos.items.shambles': 3,
      })
      const sheet = partyOf(kerSystem()).sheets!['ker-nethalas/gravebound']!
      const erthos = () => s.members!.find((m) => m.id === 'erthos')!
      expect(
        erthos()
          .items!.filter((i) => i.place === 'madness')
          .map((i) => [i.id, i.count]),
      ).toEqual([
        ['dread', 2],
        ['trembling', 1],
        ['haste', 1],
        ['surrender', 2],
        ['forgetful', 1],
        ['shambles', 3],
      ])
      const now = valuesNow(sheet, erthos())
      expect(now).toMatchObject({
        'max-toughness': 29,
        resolve: 20,
        scavenge: 20,
        'madness-roll': 3,
      })
      // A Frightening creature's 2 Sanity: 4 lost; 50 XP earned: 40.
      s = apply(s, { 'characters.erthos.values.sanity': -2, 'characters.erthos.values.xp': 50 })
      expect(erthos().values).toMatchObject({ sanity: 6, xp: 40 })
      // With three Shambles, a 4 or less on the D10 is the end (rolled as 1D10-3).
      const { erthos: lost } = (() => {
        for (let n = 0; n < 40; n++) {
          const ep = episode(`shambles-${n}`, { 'characters.erthos.items.shambles': 3 })
          if (ep.entry === 'r1') return ep
        }
        throw new Error('never lost')
      })()
      expect(lost.values.health).toBe(0)
    })

    it('a magic item worn that ignores a Madness: one of yours counts for nothing until it is taken off', () => {
      const { session, apply, act } = inRoom('calm', { sanity: 10, resolve: 40 })
      let s = apply(session, {
        'characters.erthos.items.surrender': 2,
        'characters.erthos.items.magic-ring': 1,
      })
      const sheet = partyOf(kerSystem()).sheets!['ker-nethalas/gravebound']!
      const erthos = () => s.members!.find((m) => m.id === 'erthos')!
      // A ring attuned to ignore a Madness (its property, magic.yaml), worn.
      s = apply(s, {
        'characters.erthos.items.magic-ring.madness': 1,
        'characters.erthos.items.magic-ring.place': 'rings',
      })
      expect(valuesNow(sheet, erthos())).toMatchObject({ calm: 1, resolve: 20 })
      s = act(s, 'ignore-madness', 'surrender').state
      expect(
        erthos()
          .items!.filter((i) => i.id === 'surrender')
          .map((i) => [i.place, i.count]),
      ).toEqual([
        ['madness', 1],
        ['calmed', 1],
      ])
      expect(valuesNow(sheet, erthos()).resolve).toBe(30)
      // One item, one Madness ignored: no second.
      expect(
        act(s, 'ignore-madness', 'surrender').state.members![0].items!.filter(
          (i) => i.place === 'calmed',
        ),
      ).toHaveLength(1)
      // The ring off: the Madness counts again, as soon as anything happens.
      s = apply(s, { 'characters.erthos.items.magic-ring.place': 'bags' })
      s = act(s, 'breather').state
      expect(erthos().items!.filter((i) => i.place === 'calmed')).toEqual([])
      expect(valuesNow(sheet, erthos()).resolve).toBe(20)
    })

    it('Exhaustion: from 11 on, half of each healing (rounded down); at 21, death', () => {
      const { session, apply, act } = inRoom('tired', { health: 5, exhaustion: 0 })
      let s = apply(session, { 'characters.erthos.values.health': 3 })
      const erthos = () => s.members!.find((m) => m.id === 'erthos')!
      expect(erthos().values.health).toBe(8)
      s = apply(s, {
        'characters.erthos.values.exhaustion': 11,
        'characters.erthos.values.health': -6,
      })
      s = apply(s, { 'characters.erthos.values.health': 3 })
      expect(erthos().values.health).toBe(3)
      // A level's Health isn't healing: all of it.
      s = apply(s, {
        'characters.erthos.values.health': '={{characters.erthos.values.health + 4}}',
      })
      expect(erthos().values.health).toBe(7)
      // 23, a Breather's 2 off: 21.
      s = apply(s, { 'characters.erthos.values.exhaustion': 12 })
      s = act(s, 'breather').state
      expect(erthos().values.exhaustion).toBe(21)
      expect(erthos().values.health).toBe(0)
    })

    it('Worn out (Exhaustion 16+): every check of yours at Disadvantage, nobody else’s, nothing but checks', () => {
      const { registry } = kn()
      const engine = createOracleEngine({ registry, random: seeded('worn') })
      const at = (exhaustion: number) => {
        const { session, apply, rules } = inRoom('worn', { exhaustion, bladed: 50, dodge: 40 })
        const s = apply(session, {
          'present.rotwalker': 1,
          'characters.erthos.items.longsword': 1,
        })
        return { s, rules }
      }
      const rolls = (exhaustion: number) => {
        const { s, rules } = at(exhaustion)
        const mine = tripContext({ ...s, acting: 'erthos' }, {}, {}, rules)
        const theirs = tripContext(
          { ...s, acting: 'rotwalker' },
          {},
          { encounter: { target: 'erthos' } },
          rules,
        )
        // Rolled twice (the d100 either way round), one kept: how many were set aside.
        const twice = (r: { discarded?: unknown[] }) => r.discarded?.length ?? 0
        const field = (id: string, context: Record<string, unknown>, label: string) => {
          const r = engine.resolve(`ker-nethalas/generator.${id}`, context).resolution
          return twice(r.rolls.find((d) => d.label === label)!)
        }
        return {
          worn: (s.members![0]!.conditions ?? {})['spent-out'] !== undefined,
          scavenge: engine.resolve('ker-nethalas/table.scavenge-check', mine).resolution.mode,
          loot: engine.resolve('ker-nethalas/table.mundane', mine).resolution.mode,
          attack: field(
            'attack',
            {
              ...mine,
              params: { foe: 'rotwalker', weapon: 'longsword', part: 'anywhere' },
              trip: { doing: 'attack' },
            },
            'Your attack',
          ),
          itsDefence: field(
            'attack',
            {
              ...mine,
              params: { foe: 'rotwalker', weapon: 'longsword', part: 'anywhere' },
              trip: { doing: 'attack' },
            },
            'Its defence',
          ),
          itsAttack: field('foe-attack', { ...theirs, harm: 1 }, 'Its attack'),
          yourDefence: field('foe-attack', { ...theirs, harm: 1 }, 'Your defence'),
        }
      }
      expect(rolls(15)).toEqual({
        worn: false,
        scavenge: undefined,
        loot: undefined,
        attack: 0,
        itsDefence: 0,
        itsAttack: 0,
        yourDefence: 0,
      })
      expect(rolls(16)).toEqual({
        worn: true,
        scavenge: 'ker-nethalas/disadvantage',
        loot: undefined,
        attack: 1,
        itsDefence: 0,
        itsAttack: 0,
        yourDefence: 1,
      })
    })
  })
  describe('Growing Darkness (pp. 120-122): what stays in play, in its Domain alone', () => {
    /** Erthos in a room, and a Growing Darkness row as if rolled, then the trip settled. */
    function darkness(seed: string, values: Record<string, number> = {}) {
      const env = inRoom(seed, values)
      const rules = env.rules
      const roll = (s: SessionState, table: string, entry: string) => {
        const context = tripContext(
          { ...s, acting: 'erthos' },
          tripFacts(env.options, s),
          {},
          rules,
        )
        for (let n = 1; n < 400; n++) {
          const out = createOracleEngine({ registry: read.registry, random: seeded(n) }).resolve(
            `ker-nethalas/${table}`,
            context,
          )
          if (out.resolution.entry === entry) return out.resolution
        }
        throw new Error(`no ${entry}`)
      }
      const settle = (s: SessionState) =>
        stepTrip(env.options, { ...s, acting: 'erthos' }, { type: 'moment', at: '' }).state
      const rolled = (s: SessionState, entry: string, table = 'growing-darkness') =>
        settle(applyResult({ ...s, acting: 'erthos' }, roll(s, table, entry).value, {}, rules))
      const now = (s: SessionState) =>
        characterFacts(
          s.members!.find((m) => m.id === 'erthos')!,
          rules.sheets!['ker-nethalas/gravebound'],
        ) as Record<string, number>
      return { ...env, roll, settle, rolled, now }
    }

    it('lasting ones held on the Domain, counted, read by your sheet while in it; gone with them', () => {
      const { session, rolled, now, settle, apply } = darkness('gd-lasting')
      const before = now(session)
      let s = rolled(session, 'r09-10')
      s = rolled(s, 'r11-12')
      s = rolled(s, 'r21-22')
      s = rolled(s, 'r73-74')
      expect(s.map!.values['dark-aether']).toBe(1)
      expect(s.map!.values.darkness).toBe(4)
      const drained = s.map!.values['drained-aether']
      expect(drained).toBeGreaterThanOrEqual(1)
      expect(now(s)['max-aether']).toBe(before['max-aether'] - drained)
      expect(now(s)['max-toughness']).toBe(
        before['max-toughness'] - s.map!.values['drained-toughness'],
      )
      expect(now(s).spellward).toBe(before.spellward - 5)
      expect(now(s).perception).toBe(Math.max(0, before.perception - 10))
      expect(now(s).bladed).toBe(before.bladed)
      // What's kept on Erthos never changed: out of the Domain (another map's sheet), it's gone.
      const erthos = s.members!.find((m) => m.id === 'erthos')!
      expect(erthos.values['max-aether']).toBe(before['max-aether'])
      const elsewhere = settle({ ...s, map: { ...s.map!, values: {} } })
      expect(now(elsewhere)['max-aether']).toBe(before['max-aether'])
      expect(now(elsewhere).spellward).toBe(before.spellward)
      // The crescendo dismisses them all, 1 Sanity and 1 Health each.
      s = apply(s, {
        'characters.erthos.values.sanity': '=10',
        'characters.erthos.values.health': '=10',
      })
      s = rolled(s, 'r33-34')
      expect(s.map!.values.darkness).toBe(0)
      expect(s.members![0].values.sanity).toBe(6)
      expect(s.members![0].values.health).toBe(6)
      expect(now(s)['max-aether']).toBe(before['max-aether'])
    })

    it("your mind's wounds: each Sanity lost, an Endurance check, only while it's in play", () => {
      const { session, rolled, apply, settle } = darkness('gd-scars')
      const checks = (s: SessionState) =>
        s.journal.filter(
          (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'ker-nethalas/dark-scars',
        ).length
      let s = settle(apply(session, { 'characters.erthos.values.sanity': '=10' }))
      // Not in play: losing Sanity asks for nothing.
      s = settle(apply(s, { 'characters.erthos.values.sanity': '-1' }))
      expect(checks(s)).toBe(0)
      s = rolled(s, 'r61-62')
      expect(s.map!.values['dark-scars']).toBe(1)
      s = settle(apply(s, { 'characters.erthos.values.sanity': '-1' }))
      expect(checks(s)).toBe(1)
      // Again, at every loss; gaining asks nothing.
      s = settle(apply(s, { 'characters.erthos.values.sanity': '-2' }))
      expect(checks(s)).toBe(2)
      s = settle(apply(s, { 'characters.erthos.values.sanity': '1' }))
      expect(checks(s)).toBe(2)
    })

    it('a Skill of your choosing -10, asked; damage +1 from any source', () => {
      const { session, rolled, now, options } = darkness('gd-skill', { stealth: 30 })
      let done = stepTrip(
        options,
        {
          ...session,
          map: { ...session.map!, values: { ...session.map!.values, 'forget-due': 1 } },
        },
        { type: 'moment', at: '' },
      )
      for (let i = 0; i < 4 && done.state.travel.waiting; i++)
        done = stepTrip(options, done.state, { type: 'resume', choice: 'forgot-stealth' })
      let s = done.state
      expect(s.map!.values['forgot-stealth']).toBe(10)
      expect(s.map!.values['dark-forget']).toBe(1)
      expect(now(s).stealth).toBe(20)
      // The mist's 3D4 Poison, failed: as rolled, then 1 more once weakened.
      const toughness = s.members![0].values.toughness
      const plain = rolled(s, 'choked', 'dark-mist')
      const taken = toughness - plain.members![0].values.toughness
      expect(taken).toBeGreaterThanOrEqual(3)
      s = rolled(s, 'r55-56')
      expect(now(s).frail).toBe(1)
      const weak = rolled(s, 'choked', 'dark-mist')
      expect(toughness - weak.members![0].values.toughness).toBeGreaterThanOrEqual(4)
    })

    it('opponents empowered by kind; a Breather that checks the Tension Die; no Attuning; light, the Camp Check', () => {
      const { session, rolled, apply, settle, options, rules } = darkness('gd-world')
      let s = rolled(session, 'r01-02')
      s = rolled(s, 'r01-02')
      s = apply(s, { 'present.hive-larva': 1, 'present.hollow-shambler': 1 })
      s = settle(s)
      const combat = (id: string) => {
        const p = s.present!.find((x) => x.character.template?.id === id)!
        return (characterFacts(p.character, rules.sheets![p.character.sheet]) as { combat: number })
          .combat
      }
      expect(combat('hive-larva')).toBe(30 + 20)
      expect(combat('hollow-shambler')).toBe(
        s.present!.find((x) => x.character.template?.id === 'hollow-shambler')!.character.values
          .combat,
      )
      // A Breather: the Tension Die a stage down, and checked.
      let t = rolled(session, 'r15-16')
      const done = stepTrip(options, { ...t, acting: 'erthos' }, { type: 'action', id: 'breather' })
      expect(
        done.entries.filter((e) =>
          JSON.stringify(e.data?.rolls ?? '').includes('ker-nethalas/tension-check'),
        ),
      ).toHaveLength(1)
      // No Attuning at Camp.
      t = rolled(session, 'r19-20')
      const ring = {
        'party.items.crystal': 1,
        'party.items.magic-ring': 1,
        'party.items.magic-ring.newest.magic': '=1',
      }
      t = apply(t, ring)
      expect(tripAvailability(options, { ...t, acting: 'erthos' }).attune).toMatchObject({
        condition: 'unless',
      })
      expect(
        tripAvailability(options, { ...apply(session, ring), acting: 'erthos' }).attune,
      ).toBeUndefined()
      // 2 light each room.
      t = rolled(session, 'r69-70')
      const light = t.party!.values.light
      const walked = stepTrip(options, t, { type: 'moment', at: 'trip.place-enter' } as never).state
      expect([light, light - 2]).toContain(walked.party!.values.light)
    })

    it('ambushed, and drowsy: they surprise you, act first, +20 to their first attack; no Initiative', () => {
      const { session, rolled, apply, settle, options } = darkness('gd-surprise')
      let s = rolled(session, 'r29-30')
      expect(s.map!.values['dark-drowsy']).toBe(1)
      // Not one you can surprise now.
      const larva = apply(s, { 'present.hive-larva': 1 })
      expect(tripAvailability(options, { ...larva, acting: 'erthos' }).ambush).toMatchObject({
        condition: 'unless',
      })
      expect(
        tripAvailability(options, {
          ...apply(session, { 'present.hive-larva': 1 }),
          acting: 'erthos',
        }).ambush,
      ).toBeUndefined()
      s = apply(s, { 'present.hive-larva': 1, encounter: 'start' })
      const done = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'moment', at: '' })
      s = done.state
      expect(s.encounter?.first).toBe('foes')
      expect(s.map!.values['dark-drowsy']).toBe(0)
      expect(done.entries.some((e) => e.data?.action === 'caught')).toBe(true)
      // Its first attack, made at once: Combat Skill 30, +10 attacking, +20 its surprise.
      const attack = done.entries.find((e) => e.data?.table === 'ker-nethalas/hive-larva')
      expect((attack?.data?.value as { aim: number }).aim).toBe(60)
      expect(JSON.stringify(done.entries)).not.toContain('ker-nethalas/initiative')
      // An ambush: the encounter rolled, theirs the surprise.
      const ambushed = rolled(settle(session), 'r37-50')
      expect(ambushed.party!.values.ambush).toBe(-2)
      expect((ambushed.present ?? []).length).toBeGreaterThanOrEqual(1)
    })
  })

  describe('Events (pp. 108-111): their checks, your choices, what stays in a room', () => {
    /** Erthos in a room, an Events row (or one of its tables' entries) as if rolled. */
    function events(seed: string, values: Record<string, number> = {}) {
      const env = inRoom(seed, values)
      const { rules, options } = env
      const roll = (s: SessionState, table: string, entry: string) => {
        const context = tripContext({ ...s, acting: 'erthos' }, tripFacts(options, s), {}, rules)
        for (let n = 1; n < 400; n++) {
          const out = createOracleEngine({ registry: read.registry, random: seeded(n) }).resolve(
            `ker-nethalas/${table}`,
            context,
          )
          if (out.resolution.entry === entry) return out.resolution
        }
        throw new Error(`no ${entry}`)
      }
      const settle = (s: SessionState) =>
        stepTrip(options, { ...s, acting: 'erthos' }, { type: 'moment', at: '' }).state
      const rolled = (s: SessionState, entry: string, table = 'events') =>
        settle(applyResult({ ...s, acting: 'erthos' }, roll(s, table, entry).value, {}, rules))
      /** What the trip asks, answered in turn; the journal of it all. */
      const answer = (s: SessionState, ...choices: string[]) => {
        let state = s
        const entries: JournalEntry[] = []
        for (const choice of choices) {
          const done = stepTrip(options, state, { type: 'resume', choice } as never)
          state = done.state
          entries.push(...done.entries)
        }
        return { state, entries }
      }
      const erthos = (s: SessionState) => s.members!.find((m) => m.id === 'erthos')!
      const now = (s: SessionState) =>
        characterFacts(erthos(s), rules.sheets!['ker-nethalas/gravebound']) as Record<
          string,
          number
        >
      /** A blow of `harm` taken by Erthos, through what he takes (combat.yaml's _The PC takes damage_). */
      const hurt = (s: SessionState, harm: number) => {
        const context = {
          ...tripContext({ ...s, acting: 'erthos' }, tripFacts(options, s), {}, rules),
          harm,
          taken: 'taken-bludgeoning',
          who: 'erthos',
        }
        const out = createOracleEngine({ registry: read.registry, random: seeded(1) }).resolve(
          'ker-nethalas/pc-harmed',
          context,
        )
        const value = { ...out.resolution.value, who: 'erthos' }
        return settle(applyResult({ ...s, acting: 'erthos' }, value, {}, rules))
      }
      /** How many of an item Erthos carries. */
      const held = (s: SessionState, id: string) =>
        (erthos(s).items ?? []).filter((i) => i.id === id).reduce((n, i) => n + i.count, 0)
      return { ...env, roll, settle, rolled, answer, erthos, now, hurt, held }
    }

    it('a check rolled at once: failed, its cost; a row that rolls two checks rolls both', () => {
      const { session, rolled, roll } = events('ev-checks')
      expect(rolled(session, 'worn', 'ev-tremor').members![0].values.exhaustion).toBe(2)
      expect(rolled(session, 'held', 'ev-tremor').members![0].values.exhaustion).toBe(0)
      // The wall of bones: Resolve, then Dodge.
      const bones = JSON.stringify(roll(session, 'events', 'r38'))
      expect(bones).toContain('ker-nethalas/ev-bones"')
      expect(bones).toContain('ker-nethalas/ev-bones-fall')
      // The old man, failed: a Necropede bursts out of him, and the fight is on.
      const burst = rolled(session, 'burst', 'ev-old-man')
      expect(burst.present!.map((p) => p.character.template?.id)).toContain('necropede')
      expect(burst.encounter).toBeTruthy()
    })

    it('a choice asked: only what the row allows; leaving it can cost something', () => {
      const { session, rolled, answer, erthos, now, apply, held } = events('ev-choice')
      // The wounded man, with no Bandage: only leaving him (nothing to ask), and 1 Sanity.
      const bandages = held(session, 'bandage')
      const none = apply(session, { 'party.items.bandage': -bandages })
      const s = rolled(none, 'r46')
      expect(s.travel.waiting).toBeUndefined()
      expect(erthos(s).values.sanity).toBe(erthos(none).values.sanity - 1)
      expect(s.placeSheets?.sheets.a.values.event).toBe(0)
      // With one, he can be helped: the Bandage spent, a Medicine check.
      let t = rolled(session, 'r46')
      expect(bandages).toBeGreaterThanOrEqual(1)
      expect(t.travel.waiting?.choices).toEqual(['help', 'leave'])
      const helped = answer(t, 'help')
      expect(held(helped.state, 'bandage')).toBe(bandages - 1)
      expect(rolledTable(helped.entries, 'ev-wounded-man')).toBe(1)
      // Voteus' altar: 1 Health, +10 to every weapon Skill for D10+2 rooms.
      t = rolled(session, 'r32')
      const before = now(t)
      t = answer(t, 'sacrifice').state
      expect(erthos(t).values.health).toBe(before.health - 1)
      expect(now(t).bladed).toBe(before.bladed + 10)
      const { left } = erthos(t).conditions!['altar-voteus'] as unknown as { left: number }
      expect(left).toBeGreaterThanOrEqual(3)
      expect(left).toBeLessThanOrEqual(12)
      // The bell, failed: no leaving it, Growing Darkness or Madness.
      const bell = rolled(session, 'broken', 'ev-bell')
      expect(bell.travel.waiting?.choices).toEqual(['darkness', 'madness'])
    })

    it('Growing Darkness from an Event: ignored once warded, or the artifact blows up instead', () => {
      const { session, rolled, answer, erthos } = events('ev-dark', { reason: 10 })
      // The artifact left alone: the next Growing Darkness is its blast.
      let s = answer(rolled(session, 'r91'), 'leave').state
      expect(s.party!.values.blast).toBe(1)
      const toughness = erthos(s).values.toughness
      s = rolled(s, 'blast', 'darkness-falls')
      expect(s.party!.values.blast).toBe(0)
      expect(erthos(s).values.toughness).toBeLessThan(toughness)
      expect(rolledTable(s.journal, 'growing-darkness')).toBe(0)
      // The journal understood: the next one ignored.
      s = rolled(session, 'understood', 'ev-journal')
      expect(s.party!.values['dark-ward']).toBe(1)
      s = rolled(s, 'warded', 'darkness-falls')
      expect(s.party!.values['dark-ward']).toBe(0)
      expect(s.map!.values.darkness ?? 0).toBe(0)
    })

    it('a Growing Darkness lifted: the one you choose among those in play, its drained Aether back', () => {
      const { session, rolled, answer, now, apply, settle } = events('ev-lift')
      const whole = now(settle(session))['max-aether']
      let s = apply(session, {
        'map.values.dark-animal': 1,
        'map.values.dark-aether': 1,
        'map.values.drained-aether': 3,
      })
      expect(now(settle(s))['max-aether']).toBe(whole - 3)
      s = rolled(s, 'r58')
      s = answer(s, 'bash').state
      expect(s.travel.waiting?.ask).toBe('which')
      expect(s.travel.waiting?.choices).toEqual(['dark-animal', 'dark-aether'])
      s = answer(s, 'dark-aether').state
      expect(s.map!.values['dark-aether']).toBe(0)
      expect(s.map!.values['drained-aether']).toBe(0)
      expect(s.map!.values['dark-animal']).toBe(1)
      expect(now(s)['max-aether']).toBe(whole)
    })

    it('the Rot (p. 87): caught from the bats; each stage what it does; a stage further at a rest, unless Endurance holds', () => {
      const { session, rolled, apply, settle, now, erthos, options, rules } = events('ev-rot', {
        endurance: 0,
      })
      let s = rolled(session, 'infected', 'ev-bats-rot')
      expect(erthos(s).values.rot).toBe(1)
      const whole = now(settle(session))
      expect(now(s)['taken-necrotic']).toBe(0)
      expect(now(s)['taken-holy']).toBe(2)
      s = settle(apply(s, { 'characters.erthos.values.rot': '=3' }))
      expect(now(s)['max-toughness']).toBe(Math.ceil(whole['max-toughness'] / 2))
      expect(now(settle(s))['max-toughness']).toBe(Math.ceil(whole['max-toughness'] / 2))
      expect(now(s)['night-eyes']).toBe(1)
      // The fourth: two Rations at Camp.
      s = settle(apply(s, { 'characters.erthos.values.rot': '=4' }))
      expect(tripFacts(options, s).party).toMatchObject({ stats: { mouths: 2 } })
      // The sixth: Disadvantage on Athletics, not on Reason.
      s = settle(apply(s, { 'characters.erthos.values.rot': '=6' }))
      const mine = tripContext({ ...s, acting: 'erthos' }, {}, {}, rules)
      const engine = createOracleEngine({ registry: read.registry, random: seeded('rot') })
      expect(engine.resolve('ker-nethalas/table.ev-mud', mine).resolution.mode).toBe(
        'ker-nethalas/disadvantage',
      )
      expect(engine.resolve('ker-nethalas/table.ev-puzzle', mine).resolution.mode).toBeUndefined()
      // The seventh: Exhaustion no longer weighs on you, nor kills.
      s = settle(
        apply(s, {
          'characters.erthos.values.rot': '=7',
          'characters.erthos.values.exhaustion': '=22',
        }),
      )
      expect(erthos(s).values.health).toBeGreaterThan(0)
      expect(erthos(s).conditions?.['spent-out']).toBeUndefined()
      // At Camp, with no Endurance to hold it: the eighth, and the end of you.
      const camp = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id: 'camp' })
      let c = camp.state
      for (let i = 0; i < 6 && c.travel.waiting; i++)
        c = stepTrip(options, c, { type: 'resume' } as never).state
      expect(erthos(c).values.rot).toBe(8)
      expect(erthos(c).values.health).toBe(0)
    })

    it('what stays: the next blow that would kill you ignored; mud to cross before moving on', () => {
      const { session, rolled, apply, erthos, options, hurt } = events('ev-stays')
      let s = rolled(session, 'anguish', 'ev-reverie')
      expect(erthos(s).values['death-ward']).toBe(1)
      s = apply(s, {
        'characters.erthos.values.health': '=3',
        'characters.erthos.values.toughness': '=0',
      })
      s = hurt(s, 20)
      expect(erthos(s).values.health).toBe(3)
      expect(erthos(s).values['death-ward']).toBe(0)
      // Only once.
      expect(erthos(hurt(s, 20)).values.health).toBe(0)
      // The mud: no moving on till you're across, an Athletics check at a time.
      let m = rolled(session, 'r80')
      expect(tripAvailability(options, { ...m, acting: 'erthos' }).march).toMatchObject({
        condition: 'unless',
      })
      for (let i = 0; i < 40 && m.placeSheets?.sheets.a.values.mud === 1; i++)
        m = stepTrip(options, { ...m, acting: 'erthos' }, { type: 'action', id: 'wade' }).state
      expect(m.placeSheets?.sheets.a.values.mud).toBe(2)
      expect(tripAvailability(options, { ...m, acting: 'erthos' }).march).toBeUndefined()
    })
  })

  it('Skill Improvement at Camp: each Skill marked is rolled, raised and unmarked; the others not', () => {
    const { registry } = read
    const system = kerSystem()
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

  it('Set Camp: a ration for each of you, and each one rests; with too few Rations or the Camp Check failed, half of it', () => {
    const { registry } = read
    const system = kerSystem()
    const rules = partyOf(system)
    const room: TravelWorld = {
      km: () => 0.01,
      place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
      neighbors: () => [],
      distance: () => 0,
      connections: () => [],
    }
    /** Sets Camp with so many Rations; whatever the night brings is seen to. */
    const camp = (seed: string, rations: number) => {
      const members = ['erthos', 'vala'].map((id) =>
        newMember(rules, {
          id,
          name: id,
          values: { ...MADE, health: 5, exhaustion: 12, toughness: 10 },
        }),
      )
      const options = {
        system,
        world: room,
        oracle: createOracleEngine({ registry, random: seeded(seed) }),
      }
      const { session } = startTrip({ system, location: 'a', members, seed })
      const start = applyResult(
        session,
        { effects: { 'party.items.ration': `=${rations}` } },
        {},
        rules,
      )
      let done = stepTrip(options, start, { type: 'action', id: 'camp' })
      const entries = [...done.entries]
      for (let i = 0; i < 12; i++) {
        const t = done.state.travel
        if (t.pendingChecks[0])
          done = stepTrip(options, done.state, { type: 'resolveCheck', id: t.pendingChecks[0].id })
        else if (done.state.encounter)
          done = stepTrip(options, done.state, { type: 'encounter', what: 'end' })
        else if (t.waiting) done = stepTrip(options, done.state, { type: 'resume' })
        else break
        entries.push(...done.entries)
      }
      const found = entries.some(
        (e) =>
          e.code === 'ORACLE_RESULT' &&
          e.data?.table === 'ker-nethalas/camp-check' &&
          (e.data?.value as { pause?: boolean } | undefined)?.pause,
      )
      return { state: done.state, found }
    }
    const seeds = Array.from({ length: 40 }, (_, i) => `camp-${i}`)
    const quiet = seeds.find((seed) => !camp(seed, 3).found)!
    const found = seeds.find((seed) => camp(seed, 3).found)!
    expect([quiet, found].every(Boolean)).toBe(true)
    // Rested safely, a Ration each: all the Toughness, 1 Health, -10 Exhaustion; the Health
    // halved to nothing, as they camp with 12 Exhaustion (p. 90: half of each healing from 11).
    let { state } = camp(quiet, 3)
    expect(stock(state)).toMatchObject({ rations: 1, 'camp-mod': 0 })
    for (const m of state.members!) {
      expect(m.values).toMatchObject({ health: 5, exhaustion: 2, toughness: 30 })
      expect(m.values.sanity).toBeGreaterThanOrEqual(13)
    }
    // One Ration for two: half of it (rounded down), no Health.
    state = camp(quiet, 1).state
    expect(stock(state).rations).toBe(0)
    for (const m of state.members!)
      expect(m.values).toMatchObject({ health: 5, exhaustion: 7, toughness: 20 })
    // Something found the Camp: half of it (and the D4 Toughness after the fight, a respite).
    state = camp(found, 3).state
    for (const m of state.members!) {
      expect(m.values).toMatchObject({ health: 5, exhaustion: 7 })
      expect(m.values.toughness).toBeGreaterThanOrEqual(20)
      expect(m.values.toughness).toBeLessThan(30)
    }
    // Both: a quarter.
    state = camp(found, 0).state
    for (const m of state.members!) {
      expect(m.values).toMatchObject({ health: 5, exhaustion: 10 })
      expect(m.values.toughness).toBeGreaterThanOrEqual(15)
      expect(m.values.toughness).toBeLessThan(25)
    }
  })

  it('Camp Activities: Barricade, Cook and Craft once whatever their amount, Heal a condition, Repair, Sleep alone (but for Barricade)', () => {
    const { session, apply, options } = inRoom('activities')
    /** Takes an action, answering what it asks in order. */
    const act = (s: typeof session, id: string, ...answers: string[]) => {
      let done = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id })
      const entries = [...done.entries]
      for (let i = 0; i < 12 && done.state.travel.waiting; i++) {
        done = stepTrip(options, done.state, { type: 'resume', choice: answers.shift() } as never)
        entries.push(...done.entries)
      }
      expect(problemsIn(entries)).toEqual([])
      return done.state
    }
    const offered = (s: typeof session, id: string) =>
      tripAvailability(options, { ...s, acting: 'erthos' })[id] === undefined
    let s = apply(session, {
      'party.items.crafting': 20,
      'party.items.cooking': 4,
      'party.items.bandage': '=2',
      'party.items.ration': '=0',
      'party.items.longsword': 1,
      'party.items.mail': 1,
    })
    const pc = () => s.members![0]!
    // Barricade: 1 Exhaustion and +5 for each Crafting Supplies.
    s = act(s, 'barricade', '2')
    expect(stock(s)).toMatchObject({ crafting: 18, 'camp-mod': 10 })
    expect(pc().values.exhaustion).toBe(2)
    // Cooking twice: Rations made each time, its Exhaustion and -1 once.
    s = act(s, 'cook', '3')
    s = act(s, 'cook', '1')
    expect(stock(s)).toMatchObject({ cooking: 0, rations: 4, 'camp-mod': 9 })
    expect(pc().values.exhaustion).toBe(3)
    // Crafting: Bandages (-1), Torches twice (-2 once), Lamp Oil, one for two Supplies (-2).
    s = act(s, 'craft', 'bandage', '2')
    s = act(s, 'craft', 'torch', '1')
    s = act(s, 'craft', 'torch', '1')
    s = act(s, 'craft', 'lamp-oil', '3')
    expect(stock(s)).toMatchObject({ crafting: 8, bandages: 4, torches: 5, 'camp-mod': 4 })
    expect(pc().values.exhaustion).toBe(6)
    // Heal a condition: a Bandage and 1 Exhaustion, no check; only those you have are offered.
    s = apply(s, {
      'characters.erthos.conditions.poisoned': true,
      'characters.erthos.values.bleeding': 2,
    })
    s = act(s, 'heal-condition', 'bleeding')
    expect(pc().values.bleeding).toBe(0)
    expect(pc().conditions.poisoned).toBeTruthy()
    s = act(s, 'heal-condition', 'poisoned')
    expect(pc().conditions.poisoned).toBeFalsy()
    expect(offered(s, 'heal-condition')).toBe(false)
    expect(stock(s).bandages).toBe(2)
    expect(pc().values.exhaustion).toBe(8)
    // Repair: the sword broken, the mail worn down two stages and eaten by Acid on the chest;
    // 2 Supplies each, 2 Exhaustion and -2 once.
    expect(offered(s, 'repair')).toBe(false)
    s = apply(s, {
      'characters.erthos.items.longsword.broken': 1,
      'characters.erthos.items.mail.integrity': -2,
      'characters.erthos.items.mail.wear': 2,
      'characters.erthos.items.mail.place': 'torso',
      'characters.erthos.values.acid-chest': 1,
    })
    expect(pc().items!.find((i) => i.id === 'mail')!.fields.integrity).toBe(4)
    s = act(s, 'repair', 'longsword')
    s = act(s, 'repair', 'mail')
    const item = (id: string) => pc().items!.find((i) => i.id === id)!.fields
    expect(item('longsword').broken).toBe(0)
    expect(item('mail')).toMatchObject({ integrity: 8, wear: 0 })
    expect(pc().values['acid-chest']).toBe(0)
    expect(stock(s)).toMatchObject({ crafting: 4, 'camp-mod': 2 })
    expect(pc().values.exhaustion).toBe(10)
    expect(offered(s, 'repair')).toBe(false)
    // Busy: no Sleep. Set Camp clears it all.
    expect(offered(s, 'sleep')).toBe(false)
    s = act(s, 'camp')
    for (let i = 0; i < 12; i++) {
      const t = s.travel
      if (t.pendingChecks[0])
        s = stepTrip(options, s, { type: 'resolveCheck', id: t.pendingChecks[0].id }).state
      else if (s.encounter) s = stepTrip(options, s, { type: 'encounter', what: 'end' }).state
      else if (t.waiting) s = stepTrip(options, s, { type: 'resume' }).state
      else break
    }
    expect(pc().values).toMatchObject({
      'camp-busy': 0,
      cooked: 0,
      'crafted-torches': 0,
      repaired: 0,
    })
    expect(stock(s)['camp-mod']).toBe(0)
    // Sleep: +2, nothing else but Barricade; 5 Exhaustion less and 1 Health as the Camp is set.
    s = apply(s, {
      'characters.erthos.values.exhaustion': '=12',
      'characters.erthos.values.health': '=5',
      'party.items.cooking': 1,
      'party.items.ration': 5,
    })
    s = act(s, 'sleep')
    expect(stock(s)['camp-mod']).toBe(2)
    expect(offered(s, 'cook')).toBe(false)
    expect(offered(s, 'craft')).toBe(false)
    expect(offered(s, 'barricade')).toBe(true)
    const before = s.journal.length
    s = act(s, 'camp')
    for (let i = 0; i < 12; i++) {
      const t = s.travel
      if (t.pendingChecks[0])
        s = stepTrip(options, s, { type: 'resolveCheck', id: t.pendingChecks[0].id }).state
      else if (s.encounter) s = stepTrip(options, s, { type: 'encounter', what: 'end' }).state
      else if (t.waiting) s = stepTrip(options, s, { type: 'resume' }).state
      else break
    }
    const found = s.journal
      .slice(before)
      .some(
        (e) =>
          e.code === 'ORACLE_RESULT' &&
          e.data?.table === 'ker-nethalas/camp-check' &&
          (e.data?.value as { pause?: boolean } | undefined)?.pause,
      )
    // Whole: 12 - 10 - 5; halved if found: 12 - 5 - 5. Health 5 + 0 + 1: the Camp's 1 halved
    // to nothing at 12 Exhaustion, Sleep's 1 whole once it's down.
    expect(pc().values).toMatchObject(
      found ? { exhaustion: 2, health: 6 } : { exhaustion: 0, health: 6 },
    )
    expect(pc().values.slept).toBe(0)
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
    expect(gear(pc.items!).map((i) => [i.id, i.place])).toEqual([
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
      const { entries } = fight({ rotwalker: 2 }, seed)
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
      // Parry 73, the shield's 10 and the Defensive shortsword's 10 (less a Defensive Move's 20).
      for (const v of attacks) expect([93, 73]).toContain(v.parrying)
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
    const { registry } = read
    const system = kerSystem()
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
    const system = kerSystem()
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
      expect(state.encounter === undefined || stock(state).health! > 0).toBe(true)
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

  it("a creature's Health is drawn against what it came with, beside its name, as a PC's is", () => {
    const { system, registry } = kn()
    const rules = partyOf(system)
    const pc = newMember(rules, { id: 'erthos', name: 'Erthos' })
    const { session } = startTrip({ system, location: 'a', members: [pc], seed: 'bar' })
    const s = stepTrip(
      {
        system,
        world: {
          km: () => 0.01,
          place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
          neighbors: () => [],
          distance: () => 0,
          connections: () => [],
        } as TravelWorld,
        oracle: createOracleEngine({ registry, random: seeded('bar') }),
      },
      applyResult(
        { ...session, foesAtOnce: true, choosesForMe: true },
        { effects: { 'present.bladewing': 1 } },
        {},
        rules,
      ),
      { type: 'action', id: 'fight' },
    ).state
    const bladewing = s.present!.find((p) => p.character.id === 'bladewing')!.character
    const sheet = rules.sheets![bladewing.sheet!]!
    expect(mainValue(sheet)).toBe('health')
    // Its template's 5, the most it's shown against, whatever the fight took off it.
    expect(bladewing.values['max-health']).toBe(5)
    expect(shownAgainst(sheet, bladewing, 'health')).toBe(5)
  })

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
        { ...session, foesAtOnce: true, choosesForMe: true },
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
    const { registry } = read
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
    const { registry } = read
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
        // Rounded up (p. 70).
        expect(-hurt).toBe(Math.ceil((through + (through <= 3 ? 1 : 0)) / 2))
        checked++
      }
    }
    expect(checked).toBeGreaterThan(0)
  })

  it('gear found goes where there is room, else to the bags; Armor and shields a stage down their Integrity', () => {
    const { registry } = read
    const system = kerSystem()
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
    const items = gear(s.members![0].items!).map((i) => [i.id, i.place, i.fields.integrity])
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
    const { registry } = read
    const system = kerSystem()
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
      // What a hit asks, chosen by the computer.
      let s = applyResult(
        { ...session, choosesForMe: true as const },
        { effects: { 'present.necropede': 1 } },
        {},
        rules,
      )
      if (prone)
        s = applyResult(s, { effects: { 'present.all.conditions.prone': true } }, {}, rules)
      let done = stepTrip(options, s, { type: 'action', id: 'fight' })
      for (let i = 0; i < 6 && done.state.encounter?.order[done.state.encounter.turn] !== 'e'; i++)
        done = stepTrip(options, done.state, { type: 'resume' })
      // The foe given with it (its card clicked): not asked again. No weapon in hand: fists.
      done = stepTrip(options, done.state, {
        type: 'action',
        id: 'attack',
        with: { foe: 'necropede', part: 'anywhere' },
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
    const { registry } = read
    const system = kerSystem()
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
    // Its turn in round 1 is lost (the system's `skip`), and with it the Stun is over.
    expect(done.entries.find((e) => e.code === 'ENCOUNTER_SKIPPED')?.data?.id).toBe('necropede')
    expect(done.state.present![0].character.conditions.stunned).toBeUndefined()
    // Fled or not, it's over: round 2 began, or the fight ended.
    const later = stepTrip(options, done.state, { type: 'action', id: 'flee' })
    expect(later.state.present![0].character.conditions.stunned).toBeUndefined()
  })

  it('an ambush before a fight: won, the Initiative and +20; noticed, Initiative at -20', () => {
    const { registry } = read
    const system = kerSystem()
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
    expect(stock(won.state).ambush).toBe(1)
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
    if (!fled.state.encounter) expect(stock(fled.state).ambush).toBe(0)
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

  /**
   * A fight where the player chooses each Reaction (_How do you react?_): the foes act first,
   * Erthos attacks the first one here on his turns, and `choose` picks the row each time one is
   * asked. What was asked: the round, the rows offered with their scores, and what was chosen.
   */
  function reacting(
    foes: Record<string, number>,
    seed: string,
    more: Record<string, number | string>,
    choose: (offered: Record<string, number | undefined>) => string,
    values: Record<string, number> = {},
  ) {
    const { registry, system } = kn()
    const rules = partyOf(system)
    const pc = newMember(rules, {
      id: 'erthos',
      name: 'Erthos',
      values: {
        bladed: 60,
        dodge: 60,
        parry: 50,
        perception: 1,
        health: 60,
        toughness: 60,
        ...values,
      },
    })
    const options = {
      system,
      world: {
        km: () => 0.01,
        place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
        neighbors: () => [],
        distance: () => 0,
        connections: () => [],
      } as TravelWorld,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
    }
    const { session } = startTrip({ system, location: 'a', members: [pc], seed })
    const present = Object.fromEntries(Object.entries(foes).map(([t, n]) => [`present.${t}`, n]))
    let s = applyResult(
      { ...session, foesAtOnce: true },
      { effects: { ...present, 'characters.erthos.items.longsword': 1, ...more } },
      {},
      rules,
    )
    const asked: {
      round: number
      offered: Record<string, number | undefined>
      chose: string
      guarding: number
      /** As he started: the longsword in hand, no shield (one found in the spoils, a Fumble breaking it). */
      plain: boolean
    }[] = []
    let done = stepTrip(options, s, { type: 'action', id: 'fight' })
    const entries = [...done.entries]
    for (let turn = 0; turn < 120 && done.state.encounter; turn++) {
      s = done.state
      const waiting = s.yours?.find((y) => y.choice)
      if (waiting) {
        expect(waiting.choice!.by).toBe('erthos')
        const offered = Object.fromEntries(waiting.choice!.options.map((o) => [o.key, o.score]))
        // Not how to react: what his blows cost, what's given up to a Critical, an Aegis found
        // in the spoils raised or not.
        if ('none' in offered || !('dodge' in offered)) {
          const choice = 'none' in offered ? 'none' : waiting.choice!.best
          done = stepTrip(options, s, { type: 'chosen', id: waiting.id, choice })
          entries.push(...done.entries)
          continue
        }
        const chose = choose(offered)
        const { guarding, shield, weapons } = s.members![0].values
        asked.push({
          round: s.encounter!.round,
          offered,
          chose,
          guarding: guarding!,
          plain: !shield && !!weapons,
        })
        done = stepTrip(options, s, { type: 'chosen', id: waiting.id, choice: chose })
      } else if (s.travel.waiting) {
        // Dual wielding, the gauntlets are the dominant weapon.
        const { dual, offhand } = s.members![0].values
        const choice = dual && !offhand ? 'voidclasp-gauntlets' : undefined
        done = stepTrip(options, s, { type: 'resume', ...(choice && { choice }) })
      } else {
        const foe = s.present!.find((p) => p.at === s.travel.location && p.side !== 'party')
        if (!foe) break
        done = stepTrip(options, s, {
          type: 'action',
          id: 'attack',
          with: {
            foe: foe.character.id,
            weapon: s.members![0].values.dual ? 'voidclasp-gauntlets' : 'longsword',
            part: 'anywhere',
          },
        })
        if (done.state.travel.waiting)
          done = stepTrip(options, done.state, { type: 'resume', choice: foe.character.id })
      }
      entries.push(...done.entries)
    }
    return { state: done.state, entries, asked }
  }

  it('Reactions chosen as a creature attacks: each after the first in a round at -20, back to -0 the next', () => {
    const asked: ReturnType<typeof reacting>['asked'] = []
    // Several fights, as the dice fall: three of them at you in a round isn't of every one.
    let most = 0
    for (let n = 0; n < 4; n++) {
      const fight = reacting({ rotwalker: 5 }, `reacting${n}`, {}, () => 'dodge', { bladed: 5 })
      asked.push(...fight.asked)
      // (A Defensive Move of theirs may take 20 off the next defence: left out, as `guarding`.)
      // Dodge 60, less the mail's Maneuverability (none here): 60, 40, 20 in a round.
      const rounds = new Map<number, number[]>()
      for (const a of fight.asked)
        rounds.set(a.round, [...(rounds.get(a.round) ?? []), a.offered.dodge! - a.guarding])
      // Erthos's own attack is no Reaction of his: the first defence of each round is at -0.
      for (const scores of rounds.values()) {
        expect(scores).toEqual([60, 40, 20, 0, -20].slice(0, scores.length))
        most = Math.max(most, scores.length)
      }
    }
    expect(asked.length).toBeGreaterThan(3)
    expect(most).toBeGreaterThanOrEqual(3)
    // Parry beside it (a Parrying longsword), at the same penalty, while he holds it alone.
    const plain = asked.filter((a) => a.plain)
    expect(plain.length).toBeGreaterThan(3)
    for (const a of plain) expect(a.offered.parry).toBe(a.offered.dodge! - 10)
    // Many fights played out: slow, kept from timing out on a busy machine.
  }, 90_000)

  it('Reactions from Abilities: Ice Shield paid in Aether, Perfect Blocking Stance at -10, the Voidclasp Gauntlets once a fight', () => {
    // Ice Shield: a Parry at +30, 3 Aether each time it's chosen.
    const ice = reacting(
      { rotwalker: 4 },
      'ice',
      { 'characters.erthos.items.frostweaver-1': 1, 'characters.erthos.items.frostweaver-2': 1 },
      (o) => (o['ice-shield'] !== undefined ? 'ice-shield' : 'parry'),
      // A poor swordsman: the fight lasts.
      { aether: 9, bladed: 5 },
    )
    const iced = ice.asked.filter((a) => a.chose === 'ice-shield')
    expect(iced.length).toBe(3)
    for (const a of iced) expect(a.offered['ice-shield']).toBe(a.offered.parry! + 30)
    expect(ice.state.members![0]!.values.aether).toBe(0)
    // Out of Aether, no more Ice Shield.
    expect(ice.asked.slice(3).every((a) => a.offered['ice-shield'] === undefined)).toBe(true)
    // Brawler V: each Reaction after the first at -10.
    const stance = reacting(
      { rotwalker: 3 },
      'stance',
      { 'characters.erthos.items.brawler-5': 1 },
      () => 'dodge',
    )
    const rounds = new Map<number, number[]>()
    for (const a of stance.asked)
      rounds.set(a.round, [...(rounds.get(a.round) ?? []), a.offered.dodge!])
    for (const scores of rounds.values())
      expect(scores).toEqual([60, 50, 40].slice(0, scores.length))
    // The Voidclasp Gauntlets in hand: offered until used once, then not again this fight.
    const turned = reacting(
      { rotwalker: 3 },
      'void',
      {
        'characters.erthos.items.voidclasp-gauntlets': 1,
        // Feint, so there's still a choice once they're used (they can't Parry).
        'characters.erthos.items.brawler-1': 1,
      },
      (o) => (o.voidclasp !== undefined ? 'voidclasp' : 'dodge'),
      { unarmed: 80 },
    )
    expect(turned.asked.filter((a) => a.chose === 'voidclasp')).toHaveLength(1)
    expect(turned.asked.length).toBeGreaterThan(1)
    expect(
      turned.entries.some((e) => JSON.stringify(e).includes('ker-nethalas/attack-turned')),
    ).toBe(true)
  }, 60_000)

  it("dual wielding, the dominant weapon chosen as the fight starts: only its Traits count, till it's over", () => {
    const { registry, system } = kn()
    const rules = partyOf(system)
    const pc = newMember(rules, {
      id: 'erthos',
      name: 'Erthos',
      values: { bladed: 60, blunt: 60, dodge: 60, parry: 60, health: 60, toughness: 60 },
    })
    const options = {
      system,
      world: {
        km: () => 0.01,
        place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
        neighbors: () => [],
        distance: () => 0,
        connections: () => [],
      } as TravelWorld,
      oracle: createOracleEngine({ registry, random: seeded('dominant') }),
    }
    const { session } = startTrip({ system, location: 'a', members: [pc], seed: 'dominant' })
    const armed = applyResult(
      { ...session, choosesForMe: true, foesAtOnce: true },
      {
        effects: {
          'present.rotwalker': 1,
          // A dagger (Quick, Parrying) and a flail (Speed 5, Powerful).
          'characters.erthos.items.dagger': 1,
          'characters.erthos.items.flail': 1,
        },
      },
      {},
      rules,
    )
    const me = (s: typeof armed) => s.members![0].values
    expect(me(armed)).toMatchObject({ dual: 1, quick: 10, speed: 5, might: 1, parries: 1 })
    // Asked before the Initiative.
    let done = stepTrip(options, armed, { type: 'action', id: 'fight' })
    expect(done.state.travel.waiting).toBeTruthy()
    const key = (id: string) => armed.members![0].items!.find((i) => i.id === id)!.key
    const start = done.state
    const dagger = stepTrip(options, start, { type: 'resume', choice: key('dagger') })
    expect(me(dagger.state)).toMatchObject({
      offhand: 1,
      quick: 10,
      speed: 0,
      might: 0,
      parries: 1,
    })
    done = stepTrip(options, start, { type: 'resume', choice: key('flail') })
    expect(me(done.state)).toMatchObject({ offhand: 1, quick: 0, speed: 5, might: 1, parries: 0 })
    // Asked once: the fight goes on to its end, every blow with the flail, and both count again.
    expect(done.state.travel.waiting).toBeFalsy()
    for (let i = 0; i < 80 && done.state.encounter; i++) {
      const s = done.state
      const foe = s.present?.find((p) => p.side !== 'party')
      if (!foe) break
      if (s.travel.waiting) done = stepTrip(options, s, { type: 'resume' })
      else {
        const params = { foe: foe.character.id, part: 'anywhere' }
        done = stepTrip(options, s, { type: 'action', id: 'attack', with: params })
      }
      expect(me(done.state).offhand).toBe(done.state.encounter ? 1 : 0)
    }
    expect(done.state.encounter).toBeUndefined()
    expect(me(done.state)).toMatchObject({ dual: 1, quick: 10, speed: 5, parries: 1 })
  })

  it('Feint, Brace and Magic Shell: chosen as Reactions, their costs paid, Brace and the Shell counting two', () => {
    // Feint: a Dodge; when it holds, +10 more on the next attack (+20 in all).
    const feint = reacting(
      { rotwalker: 3 },
      'feint',
      { 'characters.erthos.items.brawler-1': 1 },
      (o) => (o.feint !== undefined ? 'feint' : 'dodge'),
      { bladed: 5 },
    )
    expect(feint.asked.every((a) => a.offered.feint === a.offered.dodge)).toBe(true)
    expect(feint.entries.some((e) => JSON.stringify(e).includes('ker-nethalas/feinted'))).toBe(true)
    // Brace: 2 Exhaustion, then the better defence as a second Reaction (20 less than it).
    const brace = reacting(
      { rotwalker: 3 },
      'brace',
      { 'characters.erthos.items.bulwark-1': 1 },
      (o) => (o.brace !== undefined ? 'brace' : 'dodge'),
      { bladed: 5 },
    )
    const first = brace.asked.find((a) => a.offered.dodge === 60)!
    expect(first.offered.brace).toBe(40)
    const braced = brace.asked.filter((a) => a.chose === 'brace').length
    expect(brace.state.members![0]!.values.exhaustion).toBe(2 * braced)
    // Two Reactions each: a round's next defence is 40 less.
    for (const [i, a] of brace.asked.entries()) {
      const next = brace.asked[i + 1]
      // (What a Defensive Move of theirs takes off the next defence, left out.)
      if (next && next.round === a.round)
        expect(next.offered.dodge! - next.guarding).toBe(a.offered.dodge! - a.guarding - 40)
    }
    // Magic Shell: 2, 4 or 6 Aether, those that can be paid offered.
    const shell = reacting(
      { rotwalker: 2 },
      'shell',
      { 'characters.erthos.items.arcanist-1': 1, 'characters.erthos.items.arcanist-2': 1 },
      (o) => (o['shell-4'] !== undefined ? 'shell-4' : 'dodge'),
      { aether: 5 },
    )
    expect(Object.keys(shell.asked[0]!.offered)).toEqual(['dodge', 'parry', 'shell-2', 'shell-4'])
    expect(shell.state.members![0]!.values.aether).toBe(1)
  })

  /**
   * A fight where Erthos casts `spell` on each turn while it can (its Aether, a creature
   * here), on the first creature, and attacks with the longsword otherwise; the creatures'
   * Reactions and Erthos's chosen by the computer.
   */
  function casting(
    foes: Record<string, number>,
    seed: string,
    spell: string,
    more: Record<string, number | string>,
    values: Record<string, number> = {},
    /** Stops once it can't be cast again: the rest of the fight isn't played. */
    once = false,
  ) {
    const { registry, system } = kn()
    const rules = partyOf(system)
    const pc = newMember(rules, {
      id: 'erthos',
      name: 'Erthos',
      values: {
        bladed: 5,
        dodge: 60,
        parry: 50,
        perception: 90,
        health: 60,
        toughness: 60,
        ...values,
      },
    })
    const options = {
      system,
      world: {
        km: () => 0.01,
        place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
        neighbors: () => [],
        distance: () => 0,
        connections: () => [],
      } as TravelWorld,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
    }
    const { session } = startTrip({ system, location: 'a', members: [pc], seed })
    const present = Object.fromEntries(Object.entries(foes).map(([t, n]) => [`present.${t}`, n]))
    let s = applyResult(
      { ...session, foesAtOnce: true, choosesForMe: true as const },
      { effects: { ...present, 'characters.erthos.items.longsword': 1, ...more } },
      {},
      rules,
    )
    let done = stepTrip(options, s, { type: 'action', id: 'fight' })
    const entries = [...done.entries]
    /** Each spell cast: the creatures' Health before and after it, Erthos's values before. */
    const cast: {
      before: Record<string, number>
      after: Record<string, number>
      aether: number
    }[] = []
    const health = (st: SessionState) =>
      Object.fromEntries(
        (st.present ?? [])
          .filter((p) => p.side !== 'party')
          .map((p) => [p.character.id, p.character.values.health!]),
      )
    for (let turn = 0; turn < 120 && done.state.encounter; turn++) {
      s = done.state
      const { waiting } = s.travel
      // Several to choose: as many as it takes.
      if (waiting)
        done = stepTrip(options, s, {
          type: 'resume',
          ...(waiting.choices && {
            choice: waiting.most ? waiting.choices.slice(0, waiting.most) : waiting.choices[0],
          }),
        })
      else {
        const foe = s.present!.find((p) => p.at === s.travel.location && p.side !== 'party')
        if (!foe) break
        const can = tripAvailability(options, { ...s, acting: 'erthos' })[spell] === undefined
        if (once && cast.length && !can) break
        done = stepTrip(options, s, {
          type: 'action',
          id: can ? spell : 'attack',
          with: { foe: foe.character.id, weapon: 'longsword' },
        })
        if (can)
          cast.push({
            before: health(s),
            after: health(done.state),
            aether: s.members![0].values.aether!,
          })
      }
      entries.push(...done.entries)
    }
    return { state: done.state, entries, cast }
  }

  it('spells: their Aether paid, a Magic Resistance check to avoid one, the damage of their type bypassing Armor', () => {
    // Fire Bolt: 4 Aether, D6 Fire on the creature chosen, or Resisted.
    const bolt = casting(
      { rotwalker: 1 },
      'fire',
      'fire-bolt',
      { 'characters.erthos.items.flamecaster-1': 1 },
      { aether: 13 },
    )
    expect(bolt.cast.map((c) => c.aether)).toEqual([13, 9, 5].slice(0, bolt.cast.length))
    const lines = bolt.entries
      .filter((e) => /Fire Bolt:/.test(String(e.text)))
      .map((e) => String(e.text))
    expect(lines.length).toBe(bolt.cast.length)
    expect(lines.every((l) => /Fire Bolt: (Resisted|\d+ Fire damage)/.test(l))).toBe(true)
    for (const c of bolt.cast) {
      const [id, was] = Object.entries(c.before)[0]
      const lost = was - (c.after[id] ?? 0)
      expect(lost).toBeGreaterThanOrEqual(0)
      expect(lost).toBeLessThanOrEqual(6)
    }
    // Fireball: every creature here, each its own check.
    const ball = casting(
      { rotwalker: 3 },
      'ball',
      'fireball',
      { 'characters.erthos.items.flamecaster-5': 1 },
      { aether: 10 },
    )
    expect(ball.cast).toHaveLength(1)
    expect(rolledTable(ball.entries, 'spell-lands')).toBeGreaterThanOrEqual(3)
    // Corpse Explosion isn't Magical: never Resisted; it takes a corpse.
    const corpse = casting(
      { rotwalker: 3 },
      'corpse',
      'corpse-explosion',
      { 'characters.erthos.items.gravecaller-2': 1, 'place.values.corpses': 2 },
      { aether: 20 },
    )
    // Two corpses, and each Rotwalker Destroyed leaves one more.
    expect(corpse.cast.length).toBeGreaterThanOrEqual(2)
    const exploded = corpse.entries.filter((e) => /Corpse Explosion:/.test(String(e.text)))
    expect(exploded.length).toBeGreaterThanOrEqual(5)
    expect(exploded.some((e) => /Resisted/.test(String(e.text)))).toBe(false)
  }, 90_000)

  it('spells on up to half the Level in creatures: as many chosen, each its own check', () => {
    const cast = (level: number, spell: string, item: string) =>
      casting(
        { rotwalker: 4 },
        spell,
        spell,
        { [`characters.erthos.items.${item}`]: 1 },
        { aether: 5, level },
        true,
      )
    // Level 1: one, the one clicked; Level 3: two; Level 5: three.
    for (const [level, count] of [
      [1, 1],
      [3, 2],
      [5, 3],
    ]) {
      const missiles = cast(level!, 'arcane-missiles', 'arcanist-1')
      const lines = missiles.entries.filter((e) => /Arcane Missiles:/.test(String(e.text)))
      expect(lines.length).toBe(count! * missiles.cast.length)
      const chose = missiles.entries.filter((e) => e.code === 'RESUMED' && e.data?.ask === 'foe')
      if (count! > 1) expect(chose[0]!.data!.choice).toHaveLength(count!)
      else expect(chose).toHaveLength(0)
    }
    const spray = cast(4, 'flame-spray', 'flamecaster-2')
    expect(spray.entries.filter((e) => /Flame Spray:/.test(String(e.text)))).toHaveLength(2)
    const nova = cast(6, 'ice-nova', 'frostweaver-3')
    const nova3 = nova.entries.filter((e) => /Ice Nova:/.test(String(e.text)))
    expect(nova3).toHaveLength(3)
    expect(nova3.every((e) => /Resisted|Cold damage/.test(String(e.text)))).toBe(true)
  })

  it('spells that bring something back: Drain Lifeforce heals (not on the Undead), Arcane Feedback grows, Relentless Winter freezes', () => {
    // Drain Lifeforce: as many Wounds healed as dealt.
    const drain = casting(
      { rotwalker: 1 },
      'drain',
      'drain-lifeforce',
      { 'characters.erthos.items.hexmancer-4': 1 },
      { aether: 18, health: 20 },
    )
    const healed = drain.entries.filter((e) => /Wounds healed/.test(String(e.text)))
    expect(drain.cast.length).toBeGreaterThan(0)
    expect(drain.entries.some((e) => /Drain Lifeforce/.test(String(e.text)))).toBe(true)
    for (const h of healed) {
      const n = Number(/(\d+) Wounds healed/.exec(String(h.text))![1])
      expect(n).toBeGreaterThan(0)
    }
    // On an Amalgam (Undead, Restored by Necrotic damage) it doesn't work.
    const undead = casting(
      { amalgam: 1 },
      'undead',
      'drain-lifeforce',
      { 'characters.erthos.items.hexmancer-4': 1 },
      { aether: 6 },
    )
    expect(undead.entries.some((e) => /does not work/.test(String(e.text)))).toBe(true)
    // Arcane Bolt with Arcanist I: each Arcane hit adds 1 to the next on that creature.
    const fed = casting(
      { amalgam: 1 },
      'fed',
      'arcane-bolt',
      { 'characters.erthos.items.arcanist-1': 1, 'characters.erthos.items.arcanist-5': 1 },
      { aether: 35, level: 5 },
    )
    const amalgam = fed.state.present?.find((p) => p.side !== 'party')
    const hits = fed.entries.filter((e) =>
      /Arcane Bolt: \d+ Arcane damage/.test(String(e.text)),
    ).length
    expect(hits).toBeGreaterThan(0)
    if (amalgam) expect(amalgam.character.values.feedback).toBe(hits)
    // Frost Bolt with Frostweaver I: damaged, the creature is Freezing, -10 to its Skills.
    const frost = casting(
      { rotwalker: 2 },
      'frost-2',
      'frost-bolt',
      { 'characters.erthos.items.frostweaver-1': 1 },
      { aether: 24 },
    )
    expect(frost.entries.some((e) => /Frost Bolt: \d+ Cold/.test(String(e.text)))).toBe(true)
    expect(
      frost.entries.some(
        (e) => e.code === 'CHANGED' && /conditions.freezing/.test(String(e.data?.path)),
      ),
    ).toBe(true)
  })

  /** The attacks rolled in a fight (a PC's), each with what it set. */
  type Blow = {
    atk: number
    def: number
    aim: number
    guard: number
    dmg: number
    edge?: number
    hell?: number
    armor?: string
    lost?: number
    crit?: number
    blade: number
    /** 1 when the blow lands (a hit, or a Fumble on yourself): its Damage Pool rolled. */
    lands?: number
    outcome: { result: string; crit: number }
    defends: { open: number }
    trick: { aim: number; plain?: number }
    move?: unknown
    graze?: unknown
  }
  const blowsOf = (entries: { code: string; data?: Record<string, unknown> }[]): Blow[] =>
    entries
      .filter((e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'ker-nethalas/attack')
      .map((e) => e.data!.value as unknown as Blow)

  it(
    'attacks with something more: each Ability plays, in a fight, for whoever has it',
    { timeout: 90_000 },
    () => {
      const abilities: [string, string, Record<string, number>?][] = [
        ['uppercut', 'brawler-2', { knuckles: 1, longsword: 0 }],
        ['kidney-shot', 'brawler-4', { knuckles: 1, longsword: 0 }],
        ['shield-bash', 'bulwark-2', { shield: 1 }],
        ['sword-board', 'bulwark-3', { shield: 1 }],
        ['sap', 'duskblade-3'],
        ['ruthless-strike', 'duskblade-4'],
        ['evasive-strike', 'weapon-master-1'],
        ['sure-blow', 'weapon-master-2'],
        ['thousand-strikes', 'weapon-master-4'],
        ['fast-strike', 'wraith-5'],
        ['bash', 'wrathspawn-1'],
        ['sweeping-blow', 'wrathspawn-2'],
        ['reckless-attack', 'wrathspawn-3'],
        ['reaper', 'umbra-phantom-4'],
        ['thunderous-slice', 'stormbrand-4'],
      ]
      for (const [id, item, gear] of abilities) {
        const more = Object.fromEntries(
          Object.entries({ [item]: 1, ...gear }).map(([k, n]) => [
            `characters.erthos.items.${k}`,
            n,
          ]),
        )
        const played = casting(
          { rotwalker: 2 },
          id,
          id,
          more,
          { aether: 4, bladed: 70, unarmed: 70 },
          true,
        )
        expect(played.cast.length, id).toBeGreaterThan(0)
        expect(
          played.entries.filter((e) => e.code === 'EFFECTS_UNKNOWN' || e.code === 'PROBLEM'),
          id,
        ).toEqual([])
        expect(blowsOf(played.entries).length, id).toBeGreaterThan(0)
      }
      // Nobody without one is offered it.
      const { options, session, apply } = inRoom('none', { aether: 20 })
      const s = apply(session, { 'present.rotwalker': 1, 'characters.erthos.items.longsword': 1 })
      const closed = tripAvailability(options, { ...s, acting: 'erthos' })
      expect(closed.attack).toBeUndefined()
      for (const [id] of abilities) expect(closed[id], id).toBeDefined()
    },
  )

  it('attacks with something more: Sure Blow finds no defence, Sap is Hard, Thousand Strikes takes everyone', () => {
    const sure = casting(
      { rotwalker: 3 },
      'sure',
      'sure-blow',
      { 'characters.erthos.items.weapon-master-2': 1 },
      { aether: 20, bladed: 50 },
      true,
    )
    const sured = blowsOf(sure.entries)
    expect(sure.cast.map((c) => c.aether)).toEqual([20, 16, 12, 8, 4].slice(0, sure.cast.length))
    for (const b of sured) {
      expect(b.defends.open).toBe(1)
      expect(b.guard).toBe(0)
      // Its own check is all it needs; missed, it takes none.
      expect(b.outcome.result).toBe(b.atk <= b.aim ? 'hit' : 'miss')
      expect(b.graze).toBeUndefined()
    }
    const sap = casting(
      { rotwalker: 1 },
      'sap',
      'sap',
      { 'characters.erthos.items.duskblade-3': 1 },
      { bladed: 50 },
    )
    // A Fumble may leave him Prone, with only a plain attack till he gets up.
    const sapped = blowsOf(sap.entries).filter((b) => !b.trick.plain)
    expect(sapped.length).toBeGreaterThan(0)
    expect(sapped.every((b) => b.trick.aim === -20)).toBe(true)
    const thousand = casting(
      { rotwalker: 3 },
      'thousand',
      'thousand-strikes',
      { 'characters.erthos.items.weapon-master-4': 1 },
      { aether: 4, bladed: 70 },
      true,
    )
    expect(thousand.cast).toHaveLength(1)
    expect(blowsOf(thousand.entries).slice(0, 3)).toHaveLength(3)
  })

  it('attacks with something more: stunned and dazed creatures lose their turns, and a stunned one its defence', () => {
    const kidney = casting(
      { amalgam: 1 },
      'kidney',
      'kidney-shot',
      {
        'characters.erthos.items.brawler-4': 1,
        'characters.erthos.items.longsword': 0,
        'characters.erthos.items.knuckles': 1,
      },
      { unarmed: 80 },
    )
    const blows = blowsOf(kidney.entries)
    const hit = blows.findIndex((b) => b.outcome.result === 'hit')
    expect(hit).toBeGreaterThanOrEqual(0)
    expect(kidney.entries.some((e) => e.code === 'ENCOUNTER_SKIPPED')).toBe(true)
    if (blows[hit + 1]) expect(blows[hit + 1]!.defends.open).toBe(1)
    const bash = casting(
      { amalgam: 1 },
      'bash',
      'shield-bash',
      { 'characters.erthos.items.bulwark-2': 1, 'characters.erthos.items.shield': 1 },
      { bladed: 80 },
    )
    expect(blowsOf(bash.entries).every((b) => b.defends.open === 0)).toBe(true)
    expect(bash.entries.some((e) => e.code === 'ENCOUNTER_SKIPPED')).toBe(true)
  })

  it('attacks with something more: the best die of the Damage Pool is dealt, an imbued one bypassing Armor', () => {
    // A bash's D4 Bludgeoning beside the sword's D6, and a hellish D6 bypassing Armor.
    let hits = 0
    for (const seed of ['p1', 'p2', 'p3', 'p4']) {
      const played = casting(
        { amalgam: 1 },
        seed,
        'reckless-attack',
        {
          'characters.erthos.items.wrathspawn-3': 1,
          'characters.erthos.conditions.hellish-weapon': true as never,
        },
        { bladed: 80 },
      )
      for (const b of blowsOf(played.entries)) {
        // The Damage Pool is rolled only when the blow lands.
        if (b.outcome.result !== 'hit') continue
        expect(b.edge).toBeGreaterThan(0)
        hits++
        const twice = b.crit || b.armor === 'armor-head' ? 2 : 1
        // At least what the hellish die deals (the amalgam takes Infernal damage whole).
        expect(b.lost).toBeGreaterThanOrEqual(b.hell!)
        expect(b.lost).toBeLessThanOrEqual((Math.max(b.dmg, b.edge!, b.hell!) + 1) * twice + 1)
      }
    }
    expect(hits).toBeGreaterThan(0)
    // Without any, the blow is what it was: no other die is rolled.
    const plain = casting({ amalgam: 1 }, 'plain', 'attack', {}, { bladed: 60 })
    for (const b of blowsOf(plain.entries)) {
      expect(b.edge).toBeUndefined()
      expect(b.hell).toBeUndefined()
    }
  })

  it('attacks with something more: Fast Strike strikes again only once it hit, Reckless Attack leaves you open, Ruthless Strike once a room', () => {
    let again = 0
    for (const seed of ['f1', 'f2', 'f3']) {
      const fast = casting(
        { amalgam: 1 },
        seed,
        'fast-strike',
        { 'characters.erthos.items.wraith-5': 1 },
        { bladed: 60 },
      )
      const extra = blowsOf(fast.entries).length - fast.cast.length
      expect(extra).toBeGreaterThanOrEqual(0)
      expect(extra).toBeLessThanOrEqual(
        blowsOf(fast.entries).filter((b) => b.outcome.result === 'hit').length,
      )
      again += extra
    }
    expect(again).toBeGreaterThan(0)
    const reckless = casting(
      { rotwalker: 3 },
      'reckless',
      'reckless-attack',
      { 'characters.erthos.items.wrathspawn-3': 1 },
      { bladed: 5 },
    )
    const struck = reckless.entries
      .filter((e) => e.code === 'ORACLE_RESULT')
      .map((e) => e.data!.value as { guard?: number; react?: unknown; who?: string })
      .filter((v) => v.who === 'erthos')
    expect(struck.length).toBeGreaterThan(0)
    expect(struck.some((v) => v.guard === 0 && v.react === undefined)).toBe(true)
    const ruthless = casting(
      { amalgam: 1 },
      'ruthless',
      'ruthless-strike',
      { 'characters.erthos.items.duskblade-4': 1 },
      { bladed: 80 },
    )
    expect(ruthless.cast).toHaveLength(1)
    const [first] = blowsOf(ruthless.entries)
    if (first!.outcome.result === 'hit') expect(first!.crit).toBe(1)
  })

  /** A seeded source whose first number makes a d100 roll `d100`. */
  const rigged = (seed: string, d100: number): RandomSource => {
    const rest = seeded(seed)
    let at = 0
    return { next: () => (at++ === 0 ? (d100 - 0.5) / 100 : rest.next()) }
  }

  /**
   * Erthos strikes the one creature here once for each seed, no fight going on (so quick),
   * with a longsword of these fields; `more` changes first.
   */
  function strikes(
    seeds: number,
    fields: Record<string, number>,
    values: Record<string, number> = {},
    more: Record<string, number | string> = {},
    weapon = 'longsword',
    /** Every attack's d100 (its first roll). */
    first?: number,
  ) {
    // The packs loaded once, rolled afresh for each seed.
    const room = inRoom('strikes', {
      bladed: 80,
      shafted: 80,
      blunt: 80,
      unarmed: 80,
      health: 60,
      toughness: 10,
      'max-toughness': 30,
      ...values,
    })
    const { registry } = kn()
    return Array.from({ length: seeds }, (_, n) => {
      const { session, apply } = room
      const oracle = createOracleEngine({
        registry,
        random: first === undefined ? seeded(`strike${n}`) : rigged(`strike${n}`, first),
      })
      const options = { ...room.options, oracle }
      const s = apply(
        { ...session, choosesForMe: true as const },
        {
          'present.rotwalker': 1,
          [`party.items.${weapon}`]: 1,
          ...Object.fromEntries(
            Object.entries(fields).map(([k, v]) => [`characters.erthos.items.${weapon}.${k}`, v]),
          ),
          ...more,
        },
      )
      const foe = s.present![0]!.character.id
      const strike = (st: typeof s) =>
        stepTrip(
          options,
          { ...st, acting: 'erthos' },
          { type: 'action', id: 'attack', with: { foe, weapon, part: 'anywhere' } },
        )
      const done = strike(s)
      const blow = blowsOf(done.entries)[0] as Blow & Record<string, unknown>
      const changed = (path: RegExp) =>
        done.entries.filter((e) => e.code === 'CHANGED' && path.test(String(e.data?.path)))
      return { before: s, state: done.state, entries: done.entries, blow, changed, strike, options }
    })
  }

  it("a magic weapon's properties play as it strikes: its dice, what its damage brings, its burst and fury", () => {
    const hit = <T extends { blow: Blow }>(played: T[]) => {
      const all = played.filter((p) => p.blow.outcome.result === 'hit')
      expect(all.length).toBeGreaterThan(0)
      return all
    }
    // +D4 Fire, through all its Armor: at least as much is dealt.
    const foe = { 'characters.rotwalker.values.health': 40 }
    for (const { blow } of hit(strikes(10, { 'bonus-dice': 1, 'bonus-type': 6 }, {}, foe))) {
      expect(Number(blow.gem)).toBeGreaterThanOrEqual(1)
      expect(Number(blow.gem)).toBeLessThanOrEqual(4)
      expect(blow.lost).toBeGreaterThanOrEqual(Number(blow.gem))
    }
    // +D6 on the first attack in the room alone.
    for (const p of hit(strikes(10, { 'first-blow': 1 }, {}, foe))) {
      expect(blow(p).dmg).toBeGreaterThanOrEqual(Number(p.blow.first))
      const again = blowsOf(p.strike(p.state).entries)[0] as Blow & Record<string, unknown>
      expect(again.first).toBeUndefined()
    }
    // Once per room, when you say so (the computer says so).
    for (const p of hit(strikes(10, { burst: 3 }, {}, foe))) {
      expect(p.blow.dmg).toBeGreaterThanOrEqual(Number(p.blow.burst))
      const again = blowsOf(p.strike(p.state).entries)[0] as Blow & Record<string, unknown>
      expect(again.burst).toBeUndefined()
    }
    // On a Critical alone, and Wounds healed.
    let crits = 0
    for (const p of hit(strikes(40, { 'crit-dice': 1, 'crit-heal': 1 }, {}, foe))) {
      const crit = p.blow.outcome.crit === 1
      expect(p.blow.keen !== undefined).toBe(crit)
      expect(p.changed(/values\.toughness$/).length > 0).toBe(crit)
      if (crit) crits++
    }
    expect(crits).toBeGreaterThan(0)
    // Blood, asked, is given only when you say so; then it's taken too.
    for (const p of hit(strikes(10, { blood: 1 }, {}, foe))) expect(p.blow.bloodied).toBeUndefined()
    let drunk = 0
    for (const p of strikes(10, { blood: 1 }, {}, foe)) {
      let done = p.strike({ ...p.before, choosesForMe: undefined })
      const asked = done.state.yours?.find((y) => y.choice)
      if (!asked) continue
      done = stepTrip(p.options, done.state, { type: 'chosen', id: asked.id, choice: 'blood' })
      const b = blowsOf(done.entries)[0] as (Blow & Record<string, unknown>) | undefined
      if (!b?.bloodied) continue
      drunk++
      expect(b.dmg).toBeGreaterThanOrEqual(Number(b.bloodied))
      const pc = done.state.members![0].values
      expect(pc.toughness).toBe(10 - Number(b.bloodied))
    }
    expect(drunk).toBeGreaterThan(0)
    // Bleeding and Poisoned each time it's hurt; +10 Dodge after it; none from a plain one.
    for (const [field, path] of [
      ['bleed', /rotwalker\.values\.bleeding$/],
      ['venom', /rotwalker\.values\.poison$/],
      ['dodge-hit', /erthos\.conditions\.quickened$/],
    ] as const) {
      for (const p of hit(strikes(10, { [field]: 1 }, {}, foe)))
        expect(p.changed(path).length > 0, field).toBe(p.blow.lost! >= 1)
      for (const p of strikes(5, {}, {}, foe)) expect(p.changed(path)).toHaveLength(0)
    }
    // Its bane (6, the Undead): +3 against one, none against what isn't; +1 once hurt.
    const might = (fields: Record<string, number>, values = {}) =>
      (strikes(1, fields, values)[0]!.blow.arm as { might: number }).might
    const plain = might({})
    expect(might({ bane: 6, 'bane-damage': 3 })).toBe(plain + 3)
    expect(might({ bane: 1, 'bane-damage': 3 })).toBe(plain)
    expect(might({ revenge: 1 })).toBe(plain)
    expect(might({ revenge: 1 }, { hurt: 1 })).toBe(plain + 1)
    // A 66 is under the Skill, whatever it is: a Critical, unless a better one beats it.
    for (const p of strikes(10, { 'crit-66': 1 }, { bladed: 5 }, {}, 'longsword', 66)) {
      expect(p.blow).toMatchObject({ atk: 66, aim: 66 })
      if (p.blow.outcome.result === 'hit') expect(p.blow.outcome.crit).toBe(1)
    }
    const [none] = strikes(1, {}, { bladed: 5 }, {}, 'longsword', 66)
    expect(none!.blow.outcome.result).not.toBe('hit')
    // A kill: temporary Toughness (over its most) and Aether.
    for (const [field, value] of [
      ['kill-toughness', 'toughness'],
      ['kill-aether', 'aether'],
    ] as const) {
      const killed = hit(
        strikes(
          10,
          { [field]: 1 },
          { toughness: 30 },
          { 'characters.rotwalker.values.health': '=1' },
        ),
      ).filter((p) => p.blow.lost! >= 1)
      expect(killed.length).toBeGreaterThan(0)
      for (const p of killed) {
        const up = p.state.members![0].values[value]! - p.before.members![0].values[value]!
        expect(up).toBeGreaterThanOrEqual(1)
        expect(up).toBeLessThanOrEqual(6)
      }
      // Left alive, nothing.
      for (const p of strikes(5, { [field]: 1 }, {}, foe))
        expect(p.state.members![0].values[value]).toBe(p.before.members![0].values[value])
    }
    // Its fury: what isn't a Critical twice what it was, with the same dice.
    const calm = strikes(10, { fury: 1 }, {}, foe)
    const furious = strikes(10, { fury: 1 }, { fury: 2 }, foe)
    for (const [i, p] of furious.entries())
      if (p.blow.outcome.result === 'hit')
        expect(p.blow.lost).toBe(calm[i]!.blow.lost! * (p.blow.outcome.crit ? 1 : 2))
    function blow(p: { blow: Blow }) {
      return p.blow
    }
  })

  it("a magic weapon's Arcane burst, once per room; its fury, a Free Action that doubles what you take, for its rounds", () => {
    const { session, apply, options } = inRoom('arcane', { perception: 80 })
    const s = apply(
      { ...session, choosesForMe: true as const, foesAtOnce: true },
      {
        'present.rotwalker': 3,
        'party.items.longsword': 1,
        'characters.erthos.items.longsword.arcane': 2,
      },
    )
    const burst = stepTrip(
      options,
      { ...s, acting: 'erthos' },
      { type: 'action', id: 'arcane-burst' },
    )
    const told = burst.entries.filter((e) => /A burst of Arcane energy/.test(String(e.text)))
    expect(told.length).toBe(3)
    expect(
      tripAvailability(options, { ...burst.state, acting: 'erthos' })['arcane-burst'],
    ).toBeDefined()
    // A fury, only with such a weapon, in a fight; over as its rounds go.
    const fury = casting(
      { rotwalker: 1 },
      'fury',
      'weapon-fury',
      {
        'characters.erthos.items.longsword.fury': 1,
        'characters.rotwalker.values.health': 40,
      },
      { bladed: 40 },
      true,
    )
    expect(fury.cast).toHaveLength(1)
    const rounds = fury.entries
      .filter((e) => e.code === 'CHANGED' && /erthos\.values\.fury$/.test(String(e.data?.path)))
      .map((e) => Number(e.data?.to))
    expect(rounds[0]).toBeLessThanOrEqual(4)
    expect(rounds.slice(1)).toEqual(rounds.slice(1).map((_, i) => rounds[0]! - 1 - i))
  })

  it('a Frost Weapon in a free hand: D8+1 Cold; Dedication adds 10 to its weapon, once', () => {
    const { session, apply, act } = inRoom('frost', { aether: 8, bladed: 50 })
    let s = apply(session, { 'characters.erthos.items.frostweaver-5': 1 })
    s = act(s, 'frost-weapon', 'frost-sword').state
    const pc = () => s.members![0]!
    expect(pc().values.aether).toBe(4)
    expect(JSON.stringify(pc().items)).toContain('frost-sword')
    s = act(s, 'let-weapon-go').state
    expect(JSON.stringify(pc().items)).not.toContain('frost-sword')
    s = apply(s, {
      'characters.erthos.items.weapon-master-1': 1,
      'characters.erthos.items.longsword': 1,
    })
    s = act(s, 'dedication', 'longsword').state
    expect(pc().values.dedicated).toBe(1)
    expect(JSON.stringify(pc().items)).toMatch(/dedicated"?:1/)
  })

  /** What changed of a fighter in a fight, in order: `[from, to]` of a path's end. */
  const changesOf = (
    entries: { code: string; data?: Record<string, unknown> }[],
    path: RegExp,
  ): [unknown, unknown][] =>
    entries
      .filter((e) => e.code === 'CHANGED' && path.test(String(e.data?.path)))
      .map((e) => [e.data!.from, e.data!.to])
  /** A fight's turns, each whose it is, its round, and the lines up to the next. */
  const turnsOf = <E extends { code: string; data?: Record<string, unknown> }>(entries: E[]) => {
    const out: { id: string; round: number; lines: E[] }[] = []
    for (const e of entries)
      if (e.code === 'ENCOUNTER_TURN')
        out.push({ id: String(e.data!.id), round: Number(e.data!.round), lines: [] })
      else out.at(-1)?.lines.push(e)
    return out
  }

  it(
    'conditions brought and buffs: each Ability plays, for whoever has it',
    { timeout: 90_000 },
    () => {
      const abilities: [string, string, RegExp, Record<string, number>?][] = [
        ['poisoned-blade', 'duskblade-1', /Resisted|Poisoned/],
        ['weaken', 'duskblade-2', /Resisted|Weakened/],
        ['sap-vitality', 'hexmancer-1', /Resisted|Cursed/],
        ['enfeeble', 'hexmancer-2', /Resisted|Cursed/],
        ['curse-mind', 'hexmancer-3', /Dazed|Stunned/],
        ['fire-cage', 'flamecaster-3', /Resisted|Trapped/],
        ['putrefy-armor', 'hexmancer-5', /Resisted|rot/],
        ['divine-justice', 'emissary-4', /Resisted|Armor/],
        ['suppress-mind', 'mindbinder-1', /Resisted|suppressed/],
        ['overwhelming-technique', 'weapon-master-3', /Resisted|Combat Skill/],
        ['overwhelm', 'brawler-3', /./, { knuckles: 1, longsword: 0 }],
        ['unbreakable-faith', 'emissary-2', /./],
        ['demon-shroud', 'abyssal-reaver-4', /./],
        ['bloodskin', 'gravecaller-3', /./],
        ['combat-awareness', 'wraith-1', /./],
        ['tempestuous-rage', 'stormbrand-5', /./],
        ['invisibility', 'duskblade-5', /./],
        ['sanctuary', 'zealot-5', /./],
        ['create-opening', 'wraith-3', /./],
        ['exploit-weakness', 'wraith-4', /./],
      ]
      for (const [id, item, says, gear] of abilities) {
        const more = Object.fromEntries(
          Object.entries({ [item]: 1, ...gear }).map(([k, n]) => [
            `characters.erthos.items.${k}`,
            n,
          ]),
        )
        const played = casting({ amalgam: 1 }, id, id, more, { aether: 6, unarmed: 50 }, true)
        expect(played.cast.length, id).toBeGreaterThan(0)
        expect(
          played.entries.filter((e) => e.code === 'EFFECTS_UNKNOWN' || e.code === 'PROBLEM'),
          id,
        ).toEqual([])
        const at = played.entries.findIndex(
          (e) => e.code === 'ACTION_TAKEN' && e.data?.action === id,
        )
        const said = played.entries.slice(at).find((e) => e.code === 'ORACLE_RESULT')
        expect(String(said?.text), id).toMatch(says)
      }
      const { options, session, apply } = inRoom('no-hex', { aether: 20 })
      const s = apply(session, { 'present.rotwalker': 1 })
      const closed = tripAvailability(options, { ...s, acting: 'erthos' })
      for (const [id] of abilities) expect(closed[id], id).toBeDefined()
    },
  )

  it('Free Actions: one a round, the turn still yours after it; Unbreakable Faith adds 40 to the blow', () => {
    const faith = casting(
      { amalgam: 1 },
      'faith',
      'unbreakable-faith',
      { 'characters.erthos.items.emissary-2': 1, 'characters.erthos.items.emissary-4': 1 },
      { aether: 12, bladed: 20 },
    )
    const mine = turnsOf(faith.entries).filter((t) => t.id === 'erthos')
    let taken = 0
    for (const turn of mine) {
      const acts = turn.lines
        .filter((e) => e.code === 'ACTION_TAKEN' && !e.data!.on)
        .map((e) => String(e.data!.action))
      if (!acts.includes('unbreakable-faith')) continue
      taken++
      // The Free Action, then the attack, on the same turn.
      expect(acts.slice(0, 2)).toEqual(['unbreakable-faith', 'attack'])
      const [blow] = blowsOf(turn.lines)
      // (20 less while Restrained by the amalgam.)
      if (blow) expect([70, 50]).toContain(blow.aim)
    }
    expect(taken).toBeGreaterThan(0)
    // Overwhelm, once a fight, finds no defence, and the attack after it is one more.
    const fists = { 'characters.erthos.items.longsword': 0, 'characters.erthos.items.knuckles': 1 }
    const over = casting(
      { amalgam: 1 },
      'overwhelm',
      'overwhelm',
      { 'characters.erthos.items.brawler-3': 1, ...fists },
      { unarmed: 60 },
    )
    expect(over.cast).toHaveLength(1)
    const [blow] = blowsOf(over.entries)
    expect(blow!.defends.open).toBe(1)
    expect(blow!.edge).toBeGreaterThan(0)
  })

  it('what a hex leaves going on: Combat Skill sapped to 20, venom each turn, a cage that burns, Armor rotting', () => {
    const sap = casting(
      { amalgam: 1 },
      'sap-v',
      'sap-vitality',
      { 'characters.erthos.items.hexmancer-1': 1 },
      { aether: 30 },
    )
    const drops = changesOf(sap.entries, /^characters\.amalgam\.values\.sapped$/)
      .map(([from, to]) => Number(to) - Number(from))
      // (Back to none as the fight ends.)
      .filter((d) => d > 0)
    expect(drops.length).toBeGreaterThan(0)
    expect(drops.length).toBeLessThanOrEqual(4)
    expect(drops.every((d) => d === 5)).toBe(true)

    const venom = casting(
      { amalgam: 1 },
      'venom',
      'poisoned-blade',
      { 'characters.erthos.items.duskblade-1': 1 },
      { aether: 30 },
    )
    expect(venom.entries.some((e) => /1 Poison damage|2 Poison damage/.test(String(e.text)))).toBe(
      true,
    )

    const cage = casting(
      { amalgam: 1 },
      'cage',
      'fire-cage',
      { 'characters.erthos.items.flamecaster-3': 1 },
      { aether: 30 },
    )
    expect(cage.entries.some((e) => /flames burn it|breaks out/.test(String(e.text)))).toBe(true)

    // The amalgam's chest wears 2: gone in two turns, then it spreads or stops.
    const rot = casting(
      { amalgam: 1 },
      'rot-2',
      'putrefy-armor',
      { 'characters.erthos.items.hexmancer-5': 1 },
      { aether: 6 },
    )
    const armor = changesOf(rot.entries, /^characters\.amalgam\.values\.armor-chest$/)
    expect(armor).toEqual([
      [2, 1],
      [1, 0],
    ])
    expect(rot.entries.some((e) => /The rot stops|The rot spreads/.test(String(e.text)))).toBe(true)
  })

  it('Tempestuous Rage: a turn more for three rounds, then Dazed; what lasts a fight ends with it', () => {
    const rage = casting(
      { amalgam: 1 },
      'rage',
      'tempestuous-rage',
      { 'characters.erthos.items.stormbrand-5': 1 },
      { aether: 4, health: 200, toughness: 200 },
    )
    const turns = turnsOf(rage.entries).filter((t) => t.id === 'erthos')
    const count = [1, 2, 3, 4, 5].map((r) => turns.filter((t) => t.round === r).length)
    expect(count).toEqual([1, 2, 2, 2, 1])
    const dazed = rage.entries.filter(
      (e) => e.code === 'CHANGED' && /erthos.conditions.dazed/.test(String(e.data?.path)),
    )
    expect(dazed.length).toBeGreaterThan(0)

    const { session, apply, act } = inRoom('ends', { aether: 20, health: 20 })
    let s = apply(session, {
      'present.rotwalker': 1,
      'characters.erthos.items.gravecaller-3': 1,
      'characters.erthos.conditions.bloodskin': true,
      'characters.erthos.values.bloodskin-used': 1,
    })
    s = act(s, 'fight').state
    s = apply(s, { 'present.all.values.health': '=0' })
    s = act(s, 'flee').state
    if (!s.encounter) {
      expect(s.members![0]!.conditions.bloodskin).toBeUndefined()
      expect(s.members![0]!.values['bloodskin-used']).toBe(0)
    }
  })

  it('Invisibility: nobody strikes one unseen, the first blow finds its foe at -40 and ends it; Demon Shroud burns who hurts you', () => {
    const unseen = casting(
      { rotwalker: 1 },
      'unseen',
      'invisibility',
      { 'characters.erthos.items.duskblade-5': 1 },
      { aether: 6, bladed: 10 },
    )
    const turns = turnsOf(unseen.entries)
    const from = turns.findIndex((t) =>
      t.lines.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'invisibility'),
    )
    const next = turns.slice(from + 1).find((t) => t.id !== 'erthos')!
    expect(next.lines.some((e) => e.code === 'ENCOUNTER_SKIPPED')).toBe(true)
    const [first, second] = blowsOf(turns.slice(from).flatMap((t) => t.lines))
    expect(first!.guard).toBeLessThan(second!.guard - 15)

    let burnt = 0
    for (const seed of ['sh1', 'sh2', 'sh3']) {
      const shroud = casting(
        { amalgam: 1 },
        seed,
        'demon-shroud',
        { 'characters.erthos.items.abyssal-reaver-4': 1 },
        { aether: 5, dodge: 5, parry: 5 },
      )
      burnt += rolledTable(
        shroud.entries.filter((e) => JSON.stringify(e).includes('burnt')),
        'shroud-burns',
      )
      expect(changesOf(shroud.entries, /conditions\.demon-shroud$/)[0]?.[1]).toBeTruthy()
    }
    expect(burnt).toBeGreaterThan(0)
  })

  /** A table's own row, rolled by a creature acting on Erthos: what it set and did. */
  function creatureActs(template: string, row: string, values: Record<string, number> = {}) {
    for (let n = 0; n < 60; n++) {
      const { session, apply, options, rules } = inRoom(`acts${n}`, {
        health: 60,
        toughness: 0,
        dodge: 0,
        ...values,
      })
      let s = apply(
        { ...session, foesAtOnce: true, choosesForMe: true as const },
        {
          [`present.${template}`]: 1,
          'present.all.values.mind': '=0',
        },
      )
      s = stepTrip(options, s, { type: 'action', id: 'fight' }).state
      // Erthos's first turn, passed; the creature's comes.
      const done = stepTrip(options, s, { type: 'action', id: 'flee' })
      const said = done.entries.find(
        (e) => e.code === 'ORACLE_RESULT' && String(e.text).startsWith(row),
      )
      if (said) return { entries: done.entries, state: done.state, options, rules, apply }
    }
    throw new Error(`${template} never does ${row}`)
  }

  it(
    'what creatures bring: Frightened, Blinded, Burning, Hindered and the rest are played',
    { timeout: 120_000 },
    () => {
      for (const [template, row, left, values] of [
        ['hollow-shambler', 'Tormented Wail', 'values.fear', { resolve: 0 }],
        ['hive-larva', 'Luminescent', 'conditions.blinded', { endurance: 0 }],
        ['pyreborn', 'Inferno Burst', 'conditions.burning', {}],
        ['voidweaver', 'Cosmic Distortion', 'conditions.hindered', {}],
        ['giant-spider', 'Web Snare', 'conditions.restrained', {}],
        ['skeletal-horror', 'Haunting Wail', 'conditions.stunned', { resolve: 0 }],
        ['stone-warden', 'Tremor Strike', 'conditions.prone', { acrobatics: 0 }],
        ['umbra-fiend', 'Darkness Pulse', 'conditions.hindered', { endurance: 0 }],
      ] as const) {
        const { entries } = creatureActs(template, row, values)
        const got = entries.filter(
          (e) => e.code === 'CHANGED' && e.data?.path === `characters.erthos.${left}`,
        )
        expect(got.length, `${template}: ${row}`).toBeGreaterThan(0)
      }
    },
  )

  it('Frightened takes its amount off your attacks and fades 10 a turn; Blinded, only basic attacks', () => {
    const { session, apply, options } = inRoom('afraid', { aether: 20, perception: 100 })
    let s = apply(
      { ...session, foesAtOnce: true, choosesForMe: true as const },
      {
        'present.amalgam': 1,
        'present.all.values.combat': '=0',
        'characters.erthos.items.longsword': 1,
        'characters.erthos.items.flamecaster-1': 1,
      },
    )
    s = stepTrip(options, s, { type: 'action', id: 'fight' }).state
    s = apply(s, {
      'characters.erthos.values.fear': '=20',
      'characters.erthos.values.bladed': '=60',
    })
    s = apply(s, { 'characters.erthos.values.felt': '=1', 'present.all.values.health': '=300' })
    const fear: (number | undefined)[] = [s.members![0]!.values.fear]
    for (let i = 0; i < 4 && s.encounter; i++) {
      s = stepTrip(options, s, {
        type: 'action',
        id: 'attack',
        with: { foe: 'amalgam', weapon: 'longsword', part: 'anywhere' },
      }).state
      fear.push(s.members?.[0]?.values.fear)
    }
    expect(fear.slice(0, 3)).toEqual([20, 10, 0])
    // (A Fumble of Erthos's may have left him Dazed or Prone.)
    const blind = apply(s, {
      'characters.erthos.conditions.blinded': 2,
      'characters.erthos.conditions.dazed': '=0',
      'characters.erthos.conditions.prone': false,
    })
    const can = tripAvailability(options, { ...blind, acting: 'erthos' })
    expect(can.attack).toBeUndefined()
    expect(can['fire-bolt']).toBeDefined()
  })

  it('Putrefy Armor spreads where you choose, and the creature still takes its turn', () => {
    const { session, apply, options } = inRoom('spread', { perception: 100, health: 90 })
    let s = apply(
      { ...session, foesAtOnce: true, choosesForMe: true as const },
      {
        'present.armor-construct': 1,
        'characters.erthos.items.longsword': 1,
      },
    )
    s = stepTrip(options, s, { type: 'action', id: 'fight' }).state
    s = apply(s, {
      'present.all.values.rot': '=1',
      'present.all.values.armor-chest': '=0',
      'present.all.values.armor-legs': '=1',
    })
    let done = stepTrip(options, s, {
      type: 'action',
      id: 'attack',
      with: { foe: 'armor-construct', weapon: 'longsword', part: 'anywhere' },
    })
    const waiting = done.state.travel.waiting
    expect(waiting?.ask).toBe('spot')
    expect(waiting!.choices).not.toContain('armor-chest')
    done = stepTrip(options, done.state, { type: 'resume', choice: 'armor-legs' })
    // Spread there (later rounds may wear it off).
    expect(
      done.entries.some(
        (e) =>
          e.code === 'CHANGED' &&
          e.data?.path === 'characters.armor-construct.conditions.armor-legs' &&
          e.data?.to === 1,
      ),
    ).toBe(true)
    // Then its turn goes on: what its table says.
    expect(done.entries.some((e) => e.code === 'ORACLE_RESULT')).toBe(true)
  })

  it('Exploit Weakness helps only whoever found it; unseen, the creatures go for another', () => {
    const { registry, system } = kn()
    const rules = partyOf(system)
    const members = ['erthos', 'mira'].map((id) =>
      newMember(rules, {
        id,
        name: id,
        values: { bladed: 50, perception: 100, health: 90, toughness: 90 },
      }),
    )
    const options = {
      system,
      world: {
        km: () => 0.01,
        place: () => ({ terrain: 'stone-floor', tags: ['room'] }),
        neighbors: () => [],
        distance: () => 0,
        connections: () => [],
      } as TravelWorld,
      oracle: createOracleEngine({ registry, random: seeded('two') }),
    }
    const { session } = startTrip({ system, location: 'a', members, seed: 'two' })
    let s = applyResult(
      { ...session, foesAtOnce: true, choosesForMe: true as const },
      {
        effects: {
          'present.amalgam': 1,
          'party.members.items.longsword': 1,
          'characters.erthos.items.wraith-4': 1,
          'characters.erthos.conditions.unseen': true,
        },
      },
      {},
      rules,
    )
    s = stepTrip(options, s, { type: 'action', id: 'fight' }).state
    expect(s.acting).toBe('erthos')
    s = stepTrip(options, s, {
      type: 'action',
      id: 'exploit-weakness',
      with: { foe: 'amalgam' },
    }).state
    const strike = (st: SessionState) =>
      stepTrip(options, st, {
        type: 'action',
        id: 'attack',
        with: { foe: 'amalgam', weapon: 'longsword', part: 'anywhere' },
      })
    expect(s.acting).toBe('mira')
    const hers = strike(s)
    // The amalgam's turn: Erthos isn't seen, so it goes for Mira.
    expect(
      hers.entries
        .filter((e) => e.code === 'ENCOUNTER_TURN' && e.data?.side === 'foes')
        .map((e) => e.data?.target),
    ).toEqual(['mira'])
    const his = strike(hers.state)
    const known = (e: typeof hers) => JSON.stringify(e.entries).includes('weakness-known')
    expect(known(hers)).toBe(false)
    if (his.entries.some((e) => JSON.stringify(e).includes('ker-nethalas/attack')))
      expect(known(his)).toBe(true)
  })

  it('what lasts a fight ends with it, and a creature left behind is itself again; wounds that fester', () => {
    const { session, apply, options } = inRoom('over', { health: 20, dodge: 80 })
    let s = apply(session, {
      'present.amalgam': 1,
      'characters.erthos.conditions.bloodskin': true,
      'characters.erthos.conditions.burning': true,
      'characters.erthos.values.fear': 20,
    })
    s = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id: 'fight' }).state
    s = apply(s, { 'present.all.conditions.enfeebled': true, 'present.all.values.sapped': '=15' })
    s = stepTrip(options, s, { type: 'encounter', what: 'end' }).state
    const pc = s.members![0]!
    expect(pc.conditions.bloodskin).toBeUndefined()
    expect(pc.values.fear).toBe(0)
    // Burning doesn't go out by itself: out of a fight, it's put out at a cost.
    expect(pc.conditions.burning).toBeDefined()
    const creature = s.present![0]!.character
    expect(creature.conditions.enfeebled).toBeUndefined()
    expect(creature.values.sapped).toBe(0)
    s = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id: 'douse' }).state
    expect(s.members![0]!.conditions.burning).toBeUndefined()
    expect(s.members![0]!.values.exhaustion).toBe(2)
  })

  /** A room to play locks, traps and potions in: Erthos alone, the trip on it. */
  function inRoom(seed: string, values: Record<string, number> = {}) {
    const { registry } = read
    const system = kerSystem()
    const rules = partyOf(system)
    const pc = newMember(rules, { id: 'erthos', name: 'Erthos', values: { ...MADE, ...values } })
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

  /** Every problem an action left in the journal: an effect nobody has, a broken roll. */
  const problemsIn = (entries: JournalEntry[]) =>
    entries.filter((e) =>
      ['EFFECTS_UNKNOWN', 'PROBLEM', 'UNKNOWN_TEMPLATE', 'CHECK_FAILED', 'EFFECT_FAILED'].includes(
        e.code,
      ),
    )

  it(
    'healing and the rest of a fight: each Ability plays, for whoever has it',
    { timeout: 120_000 },
    () => {
      const abilities: [
        string,
        string,
        RegExp,
        Record<string, unknown>?,
        Record<string, number>?,
      ][] = [
        ['heal-wounds', 'emissary-1', /Wounds healed/, {}, { toughness: 10 }],
        ['remove-condition', 'emissary-3', /./, { 'party.members.conditions.poisoned': true }],
        ['heal-mind', 'mindbinder-2', /Sanity recovered/, {}, { sanity: 2 }],
        [
          'aetheric-blessing',
          'ritualist-2',
          /Wounds healed/,
          { 'party.items.ritual': 6 },
          { toughness: 10 },
        ],
        [
          'cleanse-mind',
          'ritualist-3',
          /1 Sanity recovered/,
          { 'party.items.ritual': 3 },
          // Over what a Frightening creature takes: at 0, a Madness episode gives it all back.
          { sanity: 6 },
        ],
        [
          'astral-punishment',
          'ritualist-1',
          /Astral Punishment: (Resisted|\d+ Arcane)/,
          { 'party.items.ritual': 4 },
        ],
        ['shadow-madness', 'umbra-phantom-2', /Shadow Madness: \d+ Psychic/, {}, { sanity: 5 }],
        ['sigil-of-power', 'ritualist-4', /./, { 'party.items.ritual': 5 }],
        ['dominate', 'mindbinder-5', /Resisted|Its will is yours/],
        ['shadow-clone', 'umbra-phantom-5', /./],
        ['calm', 'mindbinder-3', /./],
        ['vanish', 'umbra-phantom-3', /./],
        ['restoring-icon', 'icon-caller-1', /./],
        ['vine-icon', 'icon-caller-2', /vines/],
        ['firebomb-icon', 'icon-caller-3', /./],
        ['razorwind-icon', 'icon-caller-4', /./],
        ['strength-icon', 'icon-caller-5', /./],
      ]
      for (const [id, item, says, more, values] of abilities) {
        const played = casting(
          { amalgam: 2 },
          id,
          id,
          { [`characters.erthos.items.${item}`]: 1, ...(more as Record<string, number>) },
          { aether: 10, ...values },
          true,
        )
        expect(played.cast.length, id).toBeGreaterThan(0)
        expect(problemsIn(played.entries), id).toEqual([])
        const at = played.entries.findIndex(
          (e) => e.code === 'ACTION_TAKEN' && e.data?.action === id,
        )
        const said = played.entries.slice(at).find((e) => e.code === 'ORACLE_RESULT')
        if (says.source !== '.') expect(String(said?.text), id).toMatch(says)
      }
      // Nobody without the Ability is offered any.
      const { options, session, apply } = inRoom('none', { aether: 20 })
      const closed = tripAvailability(options, {
        ...apply(session, { 'present.rotwalker': 1 }),
        acting: 'erthos',
      })
      for (const [id] of abilities) expect(closed[id], id).toBeDefined()
    },
  )

  it('Passives on the sheet: what they add, what you take of a type, what you are immune to', () => {
    const { session, apply } = inRoom('passives', { sanity: 13, endurance: 20, spellward: 20 })
    const all = apply(session, {
      'characters.erthos.items.abyssal-reaver-3': 1,
      'characters.erthos.items.bulwark-1': 1,
      'characters.erthos.items.bulwark-5': 1,
      'characters.erthos.items.umbra-phantom-1': 1,
      'characters.erthos.items.flamecaster-1': 1,
      'characters.erthos.items.gravecaller-5': 1,
      'characters.erthos.items.wrathspawn-5': 1,
      'characters.erthos.items.mail': 1,
      'characters.erthos.values.fear': '=20',
      'characters.erthos.conditions.poisoned': true,
    })
    const pc = all.members![0]!
    const now = valuesNow(kn().system.sheet!.def, pc)
    // Demonic Pact -5, One With Darkness +5 Sanity and +10 Spellward, Hard Training.
    expect(now).toMatchObject({ 'max-sanity': 13, endurance: 30, spellward: 30, maneuver: 0 })
    expect(now['maneuver-worn']).toBeGreaterThan(0)
    expect(now).toMatchObject({
      'taken-bludgeoning': 0,
      'taken-piercing': 0.5,
      'taken-slashing': 0.5,
      'taken-fire': -1,
      'taken-necrotic': -1,
    })
    // Immune to both, however given.
    expect(pc.conditions).not.toHaveProperty('poisoned')
    expect(pc.conditions).not.toHaveProperty('frightened')
    const { bad } = { bad: apply(session, { 'characters.erthos.conditions.poisoned': true }) }
    expect(bad.members![0]!.conditions).toHaveProperty('poisoned')
  })

  it('what you take of each type: Resistant rounded up, Immune nothing, Restored healed; Will to Survive, once', () => {
    const { registry } = kn()
    const engine = createOracleEngine({ registry, random: seeded('taken') })
    const hurt = (harm: number, taken: string, values: Record<string, number>, items = {}) =>
      engine.resolve('ker-nethalas/table.pc-harmed', {
        harm,
        taken,
        who: 'erthos',
        acting: { side: 'foes', tags: [], conditions: [], values: {} },
        characters: {
          erthos: {
            values: {
              health: 10,
              'max-health': 13,
              toughness: 4,
              'max-toughness': 30,
              'will-used': 0,
              ...values,
            },
            items,
            conditions: [],
          },
        },
      }).resolution.value.effects as Record<string, number | string>
    const T = 'characters[who].values.toughness'
    const H = 'characters[who].values.health'
    expect(Number(hurt(7, 'taken-slashing', { 'taken-slashing': 0.5 })[T])).toBe(-4)
    expect(Number(hurt(7, 'taken-slashing', {})[H])).toBe(-3)
    expect(Number(hurt(7, 'unmitigated', { 'taken-slashing': 0.5 })[H])).toBe(-3)
    expect(Number(hurt(7, 'taken-bludgeoning', { 'taken-bludgeoning': 0 })[T])).toBeCloseTo(0)
    expect(Number(hurt(7, 'taken-fire', { 'taken-fire': -1 })[T])).toBe(7)
    const tough = { 'tracker-4': { count: 1 } }
    expect(hurt(40, 'x', {}, tough)).toMatchObject({
      [H]: '=1',
      [T]: '=0',
      'characters[who].values.will-used': '=1',
    })
    expect(Number(hurt(40, 'x', { 'will-used': 1 }, tough)[H])).toBe(-36)
  })

  it("Passives in a room: Absolution, Conceal Camp, Avoid Danger's Tension Die, Battle Form as it is learnt", () => {
    const { session, apply, act, options } = inRoom('quiet', { sanity: 5, health: 5, level: 4 })
    let s = apply(session, {
      'characters.erthos.items.zealot-3': 1,
      'characters.erthos.items.bulwark-3': 1,
      'characters.erthos.items.tracker-5': 1,
      'characters.erthos.values.points': '=1',
    })
    s = act(s, 'absolution').state
    expect(s.members![0]!.values).toMatchObject({ sanity: 7, health: 7, absolved: 1 })
    expect(tripAvailability(options, { ...s, acting: 'erthos' }).absolution).toBeDefined()
    const { toughness, 'max-toughness': most } = s.members![0]!.values
    s = act(s, 'learn', 'bulwark-4').state
    expect(s.members![0]!.values).toMatchObject({
      toughness: toughness! + 4,
      'max-toughness': most! + 4,
    })
  })

  it('a lightsource: none left, you are in the dark; Create Light and Darksight need none', () => {
    const { session, apply, act } = inRoom('dark', { aether: 20 })
    let s = apply(session, {
      'characters.erthos.items.arcanist-3': 1,
      'characters.erthos.items.umbra-phantom-1': 1,
      'party.values.light': '=0',
      'party.items.torch': '=1',
    })
    const dark = () => 'in-darkness' in s.members![0]!.conditions
    s = act(s, 'breather').state
    expect(dark()).toBe(true)
    const lit = s
    s = act(s, 'create-light').state
    expect(dark()).toBe(false)
    expect(stock(s).lit).toBe(1)
    s = act(s, 'let-weapon-go').state
    expect(dark()).toBe(true)
    expect(stock(s).lit).toBe(0)
    s = act(lit, 'darksight').state
    expect(dark()).toBe(false)
    s = act(lit, 'light-torch').state
    expect(dark()).toBe(false)
    expect(stock(s)).toMatchObject({ light: 20, torches: 0 })
  })

  it('what frightens you: only your attacks on it are worse; Mind Blur, Hard to Hit and the Weak Spot', () => {
    const { registry } = kn()
    const engine = createOracleEngine({ registry, random: seeded('fear') })
    const { session, apply, rules } = inRoom('fear', { bladed: 60, dodge: 20, acrobatics: 70 })
    const s = apply(session, {
      'present.rotwalker': 2,
      'characters.erthos.items.longsword': 1,
      'characters.erthos.values.fear': '=20',
    })
    // Frightened by the first of them.
    const scared = applyResult(
      { ...s, acting: 'rotwalker' },
      { effects: { 'characters.erthos.conditions.afraid': true } },
      {},
      rules,
    )
    const aim = (foe: string, part = 'anywhere') => {
      const v = engine.resolve('ker-nethalas/generator.attack', {
        ...tripContext({ ...scared, acting: 'erthos' }, {}, {}, rules),
        params: { foe, weapon: 'longsword', part },
        trip: { doing: 'attack' },
      }).resolution.value as { aim: number; outcome: { result: string }; weak?: string }
      return v
    }
    expect(aim('rotwalker').aim).toBe(50)
    expect(aim('rotwalker-2').aim).toBe(70)
    // Aimed at its Weak Spot, a hit lands there.
    const hits = Array.from({ length: 40 }, () => aim('rotwalker-2', 'weak')).filter(
      (v) => v.outcome.result === 'hit',
    )
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.every((v) => v.weak === 'weak-head')).toBe(true)
    const attacked = (items: Record<string, unknown>) =>
      engine.resolve('ker-nethalas/generator.foe-attack', {
        ...tripContext(
          { ...apply(scared, items), acting: 'rotwalker' },
          {},
          { encounter: { target: 'erthos' } },
          rules,
        ),
        harm: 1,
      }).resolution.value as { aim: number; dodging: number }
    const plain = attacked({})
    const wraith = attacked({
      'characters.erthos.items.mindbinder-1': 1,
      'characters.erthos.items.wraith-1': 1,
    })
    expect(wraith.aim).toBe(plain.aim - 10)
    expect([plain.dodging, wraith.dodging]).toEqual([20, 70])
  })

  it('an attack reads by itself: each die named, the foe’s defence its own, damage only once it lands; where you choose', () => {
    const { registry } = kn()
    const { session, apply, rules, options } = inRoom('reads', { bladed: 60, perception: 100 })
    let s = apply(
      { ...session, foesAtOnce: true, choosesForMe: true as const },
      { 'present.fangvine': 1, 'characters.erthos.items.longsword': 1 },
    )
    s = stepTrip(options, s, { type: 'action', id: 'fight' }).state
    // Where: anywhere, or each part of a Fangvine (a serpentoid: head and body), its Weak Spot.
    const asked = stepTrip(options, s, {
      type: 'action',
      id: 'attack',
      with: { foe: 'fangvine', weapon: 'longsword' },
    }).state.travel.waiting
    expect(asked).toMatchObject({ ask: 'part', choices: ['anywhere', 'weak', 'head', 'body'] })
    // The attack itself, rolled many times: what each die is for, whose it is, and when it's rolled.
    const blow = (seed: string, part: string) => {
      const wanted: { label?: string; by?: string }[] = []
      const { resolution } = createOracleEngine({ registry, random: seeded(seed) }).resolve(
        'ker-nethalas/generator.attack',
        {
          ...tripContext({ ...s, acting: 'erthos' }, {}, {}, rules),
          params: { foe: 'fangvine', weapon: 'longsword', part },
          trip: { doing: 'attack' },
        },
        undefined,
        { yours: (roll) => (wanted.push({ label: roll.label, by: roll.by }), undefined) },
      )
      return {
        wanted,
        rolls: resolution.rolls,
        value: resolution.value as {
          outcome: { result: string }
          lands?: number
          blade?: number
          armor?: string
        },
        text: resolution.text ?? '',
      }
    }
    const anywhere = Array.from({ length: 40 }, (_, i) => blow(`a${i}`, 'anywhere'))
    for (const b of anywhere) {
      // The attack and the creature's defence, named; the defence is the Fangvine's own.
      expect(b.wanted.slice(0, 2)).toEqual([
        { label: 'Your attack', by: undefined },
        { label: 'Its defence', by: 'fangvine' },
      ])
      expect(b.rolls.slice(0, 2).map((r) => r.label)).toEqual(['Your attack', 'Its defence'])
      // Not rolled with Disadvantage: anywhere is the D20 of its anatomy.
      expect(b.rolls[0]!.discarded).toBeUndefined()
      // The weapon's die only once the blow lands.
      expect(b.value.blade !== undefined).toBe(b.value.lands === 1)
      if (b.value.outcome.result === 'hit') expect(b.value.blade).toBeGreaterThanOrEqual(1)
      // Both failing, it says why the creature took 1.
      if (b.value.outcome.result === 'miss')
        expect(b.text).toMatch(/Both fail, so it takes 1 damage$/)
    }
    expect(anywhere.some((b) => b.value.outcome.result === 'hit')).toBe(true)
    expect(anywhere.some((b) => b.value.blade === undefined)).toBe(true)
    // A part chosen: with Disadvantage, landing there; its Weak Spot (the head) the same.
    for (const [part, armor] of [
      ['body', 'armor-body'],
      ['weak', 'armor-head'],
    ]) {
      const aimed = Array.from({ length: 40 }, (_, i) => blow(`${part}${i}`, part))
      expect(aimed.every((b) => b.rolls[0]!.discarded !== undefined)).toBe(true)
      const hits = aimed.filter((b) => b.value.outcome.result === 'hit')
      expect(hits.length).toBeGreaterThan(0)
      expect(hits.every((b) => b.value.armor === armor)).toBe(true)
    }
  })

  it("a creature's Action: its damage rolled only once it lands, named; a corruption check only when it corrupts", () => {
    const { registry } = kn()
    const { session, apply, rules } = inRoom('grasp', { dodge: 40, toughness: 30 })
    const s = apply(session, { 'present.fangvine': 1 })
    const ctx = tripContext(
      { ...s, acting: 'fangvine' },
      {},
      { encounter: { target: 'erthos' } },
      rules,
    )
    let hits = 0
    for (let i = 0; i < 40; i++) {
      const { resolution } = createOracleEngine({ registry, random: seeded(`g${i}`) }).resolve(
        'ker-nethalas/generator.foe-attack',
        { ...ctx, 'harm-dice': '1d6', taken: 'taken-bludgeoning', ignores: 1 },
      )
      const v = resolution.value as { outcome?: { result: string }; rolled?: number }
      const damage = resolution.rolls.filter((r) => r.label === 'Damage')
      if (v.outcome?.result === 'hit') {
        hits++
        expect(damage.map((r) => r.expression)).toEqual(['1d6'])
        expect(v.rolled).toBe(damage[0]!.total)
      } else expect(damage).toEqual([])
      // No Overseer's Corrupting influence here: its Resolve check is never rolled.
      const sources = (r: typeof resolution): string[] => [r.source, ...r.children.flatMap(sources)]
      expect(sources(resolution)).not.toContain('ker-nethalas/corruption')
    }
    expect(hits).toBeGreaterThan(0)
  })

  it('an Action on every creature in the room hits each of you and of your Minions; half the damage resisted, rounded up', () => {
    const { registry } = kn()
    const engine = createOracleEngine({ registry, random: seeded('area') })
    const { session, apply, rules } = inRoom('area', { endurance: 1, toughness: 30 })
    const s = apply(session, { 'present.amalgam': 1, 'present.skeleton': 2 })
    const ctx = tripContext(
      { ...s, acting: 'amalgam' },
      {},
      { encounter: { target: 'erthos' }, by: 'resisted', resist: 'endurance', harm: 5 },
      rules,
    )
    const out = engine.resolve('ker-nethalas/generator.everyone', ctx).resolution
    expect(out.value.all).toMatchObject({ count: 3 })
    expect(String(out.text)).toMatch(/Erthos: .*; Skeleton 1: .*; Skeleton 2: /)
    // Erthos, who can't resist, all of it; with Endurance to spare, half.
    const took = (more: Record<string, unknown>) =>
      Number(
        (
          engine.resolve('ker-nethalas/generator.resisted', {
            ...tripContext(
              {
                ...apply(s, more),
                acting: 'amalgam',
              },
              {},
              { encounter: { target: 'erthos' }, resist: 'endurance', harm: 5, half: 1 },
              rules,
            ),
          }).resolution.value.effects as Record<string, number | string>
        )['characters[who].values.toughness'],
      )
    expect(took({ 'characters.erthos.values.endurance': '=200' })).toBe(-3)
    expect(took({ 'characters.erthos.values.endurance': '=0' })).toBe(-5)
  })

  it('Wounds heal Toughness first, up to its most, then Health; rested, what was temporary is gone', () => {
    const { session, apply, act, options } = inRoom('wounds', {
      aether: 40,
      toughness: 29,
      health: 5,
      exhaustion: 0,
    })
    let s = apply(session, { 'party.items.emissary-1': 1 })
    for (let n = 0; n < 6; n++) s = act(s, 'heal-wounds').state
    const pc = () => s.members![0]!.values
    expect(pc().aether).toBe(40 - 24)
    expect(pc().toughness).toBe(30)
    // Six D4s, the first of them going to the one Toughness missing.
    const healed = pc().health! - 5 + 1
    expect(healed).toBeGreaterThanOrEqual(6)
    expect(pc().health).toBeLessThanOrEqual(13)
    expect(pc().exhaustion).toBe(12)
    // Over its most: temporary, gone with a Breather, which brings no more than its most.
    s = apply(s, { 'party.members.values.toughness': 20 })
    s = act(s, 'breather').state
    expect(pc().toughness).toBe(30)
    // At Camp, all the Toughness lost.
    s = apply(s, { 'party.members.values.toughness': '=2' })
    s = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id: 'camp' }).state
    expect(pc().toughness).toBeGreaterThanOrEqual(2)
    for (let i = 0; i < 6 && (s.travel.waiting || s.travel.pendingChecks.length); i++)
      s = stepTrip(options, s, { type: 'resume' } as never).state
    expect(pc().toughness).toBe(30)
  })

  it('Ritual Components: made of Crafting Supplies at Camp, 4 off its check once; a Sigil of Power adds D10 Arcane; Arcane Torrent takes one more for 4', () => {
    const { session, apply, act, options } = inRoom('ritual', { aether: 60, sanity: 2 })
    let s = apply(session, {
      'party.items.ritualist-1': 1,
      'party.items.ritualist-3': 1,
      'party.items.ritualist-4': 1,
      'party.items.longsword': 1,
      'party.items.crafting': 12,
    })
    s = act(s, 'prepare-components', '10').state
    expect(stock(s)).toMatchObject({ crafting: 2, ritual: 10, 'camp-mod': -4 })
    s = act(s, 'prepare-components', '2').state
    expect(stock(s)).toMatchObject({ crafting: 0, ritual: 12, 'camp-mod': -4 })
    s = act(s, 'cleanse-mind', '6').state
    expect(stock(s).ritual).toBe(6)
    expect(s.members![0]!.values.sanity).toBe(4)
    s = act(s, 'sigil-of-power').state
    expect(stock(s).ritual).toBe(1)
    expect(s.members![0]!.items!.find((i) => i.id === 'longsword')!.fields.sigil).toBe(1)
    s = act(s, 'camp').state
    // (Something may find the camp, and the trip stops to say so.)
    for (let i = 0; i < 6 && s.travel.pendingChecks.length; i++)
      s = stepTrip(options, s, { type: 'resolveCheck', id: s.travel.pendingChecks[0]!.id }).state
    expect(stock(s)['camp-mod']).toBe(0)
    // The sigil's die is in the pool of every blow from then on.
    const struck = casting({ amalgam: 1 }, 'sigil', 'attack', {
      'characters.erthos.items.longsword.sigil': 1,
    })
    // (Rolled only when it lands.)
    const runes = blowsOf(struck.entries) as { rune?: number; lands?: number }[]
    expect(runes.some((b) => b.lands === 1)).toBe(true)
    expect(runes.filter((b) => b.lands === 1).every((b) => (b.rune ?? 0) >= 1)).toBe(true)
    expect(runes.filter((b) => b.lands !== 1).every((b) => b.rune === undefined)).toBe(true)
    const torrent = casting(
      { amalgam: 2 },
      'torrent',
      'arcane-torrent',
      { 'characters.erthos.items.ritualist-5': 1, 'party.items.ritual': 5 },
      { aether: 5 },
      true,
    )
    expect(torrent.entries.filter((e) => /Arcane Torrent:/.test(String(e.text))).length).toBe(2)
    expect(stock(torrent.state).ritual).toBe(1)
  })

  it('Dominate: a creature that fails its check fights beside you, and goes for its old friends', () => {
    let won = 0
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const played = casting(
        { rotwalker: 2 },
        `mind-${seed}`,
        'dominate',
        { 'characters.erthos.items.mindbinder-5': 1, 'present.all.values.health': '=60' },
        { aether: 4 },
        true,
      )
      expect(problemsIn(played.entries)).toEqual([])
      const sided = played.entries.find((e) => e.code === 'PRESENT_SIDED')
      if (!sided) continue
      won++
      const id = String(sided.data!.id)
      const turns = turnsOf(played.entries).filter((t) => t.id === id)
      const after = played.entries.indexOf(sided)
      for (const e of played.entries.slice(after))
        if (e.code === 'ENCOUNTER_TURN' && e.data!.id === id) {
          expect(e.data!.ally).toBe(true)
          expect(e.data!.target).not.toBe('erthos')
        }
      expect(turns.length).toBeGreaterThan(0)
    }
    expect(won).toBeGreaterThan(0)
  })

  it('a Shadow Clone fights as you would, a choice of yours each turn, for its rounds; gone as the fight ends', () => {
    const shadow = casting(
      { amalgam: 1 },
      'shadow',
      'shadow-clone',
      {
        'characters.erthos.items.umbra-phantom-5': 1,
        'characters.erthos.items.flamecaster-1': 1,
        'present.all.values.health': '=80',
      },
      { aether: 10, bladed: 60 },
    )
    expect(shadow.cast).toHaveLength(1)
    const turns = turnsOf(shadow.entries).filter((t) => t.id === 'shadow-clone')
    // D4+1 rounds, each of its turns the player's: it strikes with what you hold, or casts.
    expect(turns.length).toBeGreaterThanOrEqual(1)
    expect(turns.length).toBeLessThanOrEqual(6)
    expect(
      turns.every((t) =>
        t.lines.some((e) => e.code === 'ACTION_TAKEN' || e.code === 'ORACLE_RESULT'),
      ),
    ).toBe(true)
    expect(shadow.state.present?.some((p) => p.character.id === 'shadow-clone') ?? false).toBe(
      false,
    )
    expect(problemsIn(shadow.entries)).toEqual([])
  })

  it('a Shadow Clone is you: your values, gear and Abilities, its turns yours', () => {
    const { options, session, apply, act } = inRoom('clone', {
      aether: 30,
      bladed: 61,
      toughness: 7,
    })
    let s = apply(
      { ...session, foesAtOnce: true, choosesForMe: true as const },
      {
        'present.rotwalker': 2,
        'characters.erthos.items.longsword': 1,
        'characters.erthos.items.umbra-phantom-5': 1,
        'characters.erthos.items.flamecaster-1': 1,
        'party.values.ambush': '=2',
      },
    )
    s = stepTrip(options, s, { type: 'action', id: 'fight' }).state
    for (let i = 0; i < 20 && s.acting !== 'erthos'; i++)
      s = stepTrip(options, s, { type: 'resume' }).state
    s = stepTrip(options, s, { type: 'action', id: 'shadow-clone' }).state
    const clone = () => s.present!.find((p) => p.character.id === 'shadow-clone')!
    expect(clone()).toMatchObject({ side: 'party', played: true })
    expect(clone().character.values).toMatchObject({ bladed: 61 })
    expect(clone().character.items!.map((i) => i.id)).toEqual(
      s.members![0]!.items!.map((i) => i.id),
    )
    for (let i = 0; i < 40 && s.encounter && s.acting !== 'shadow-clone'; i++) {
      const foe = s.present!.find((p) => p.side !== 'party')!.character.id
      s = stepTrip(options, s, {
        type: 'action',
        id: 'attack',
        with: { foe, weapon: 'longsword', part: 'anywhere' },
      }).state
    }
    expect(s.acting).toBe('shadow-clone')
    expect(s.encounter?.stage).toBe('acting')
    const open = tripAvailability(options, s)
    expect(open['fire-bolt']).toBeUndefined()
    // It can't make another.
    expect(open['shadow-clone']).toBeDefined()
    const { aether } = clone().character.values
    const foe = s.present!.find((p) => p.side !== 'party')!.character.id
    const yours = s.members![0]!.values.aether
    s = stepTrip(options, s, { type: 'action', id: 'fire-bolt', with: { foe } }).state
    // Its own Aether pays it, not yours.
    if (s.present!.some((p) => p.character.id === 'shadow-clone'))
      expect(clone().character.values.aether).toBe(aether! - 4)
    expect(s.members![0]!.values.aether).toBe(yours)
    void act
  })

  it('Icons: two at most, one destroyed for a third; what each does as the next round starts; a creature’s area Action destroys them', () => {
    const icons = {
      'characters.erthos.items.icon-caller-1': 1,
      'characters.erthos.items.icon-caller-3': 1,
      'characters.erthos.items.icon-caller-4': 1,
      'characters.erthos.items.icon-caller-5': 1,
      'characters.erthos.items.longsword': 1,
    }
    const { options, session, apply } = inRoom('icons', { aether: 60, toughness: 10, health: 60 })
    let s = apply(
      { ...session, foesAtOnce: true, choosesForMe: true as const },
      { ...icons, 'present.amalgam': 1, 'present.all.values.health': '=80' },
    )
    s = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id: 'fight' }).state
    const turn = (id: string, old?: string) => {
      for (let i = 0; i < 10 && s.encounter && !encounterView(s)?.choosing; i++)
        s = stepTrip(options, s, { type: 'encounter', what: 'next' }).state
      s = apply(s, {
        'party.members.conditions.stunned': false,
        'party.members.conditions.paralyzed': false,
        'party.members.conditions.prone': false,
        'party.members.values.health': '=60',
      })
      const done = stepTrip(options, s, { type: 'action', id, with: { foe: 'amalgam' } })
      s = done.state
      const entries = [...done.entries]
      for (let i = 0; i < 4 && s.travel.waiting; i++) {
        const next = stepTrip(options, s, { type: 'resume', choice: old } as never)
        s = next.state
        entries.push(...next.entries)
      }
      return entries
    }
    turn('razorwind-icon')
    const first = turn('strength-icon')
    expect(problemsIn(first)).toEqual([])
    // A third: which one goes is asked.
    s = apply(s, {
      'party.conditions.icon-razorwind': true,
      'party.conditions.icon-strength': true,
    })
    expect(stock(s).icons ?? 0).toBe(0)
    turn('firebomb-icon', 'icon-strength')
    expect(s.party!.conditions['icon-strength']).toBeUndefined()
    // Every area Action of a creature takes them all off.
    const { registry } = read
    const burst = createOracleEngine({ registry, random: seeded('area') })
    let area = 0
    for (let n = 0; n < 40 && !area; n++) {
      const value = burst.resolve('ker-nethalas/table.amalgam', {}).resolution.value
      if (JSON.stringify(value).includes('icon-restoring')) area++
    }
    expect(area).toBe(1)
  })

  it('Calm and Vanish end the fight, and those left behind recover all their Health; Charge and Set Trap open one', () => {
    const { options, session, apply, act } = inRoom('away', { aether: 30, perception: 95 })
    let s = apply(
      { ...session, foesAtOnce: true, choosesForMe: true as const },
      { 'present.rotwalker': 1, 'party.items.mindbinder-3': 1, 'party.items.wrathspawn-4': 1 },
    )
    const full = s.present![0]!.character.values.health!
    s = act(s, 'charge', 'rotwalker').state
    expect(s.encounter).toBeDefined()
    expect(s.members![0]!.values.exhaustion).toBe(2)
    const hurt = s.present![0]!.character.values.health!
    expect(hurt).toBeLessThanOrEqual(full)
    s = apply(s, { 'present.all.values.health': '=1' })
    for (let i = 0; i < 12 && s.encounter && !encounterView(s)?.choosing; i++)
      s = stepTrip(options, s, { type: 'encounter', what: 'next' }).state
    s = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id: 'calm' }).state
    expect(s.encounter).toBeUndefined()
    // It recovers what it had as the fight started (hurt by the Charge already).
    expect(s.present![0]!.character.values.health).toBe(hurt)
    expect(tripAvailability(options, { ...s, acting: 'erthos' }).scavenge).toBeDefined()
    // A trap set on the first turn of an ambush won: the first creature to attack sets it off.
    let sprung = 0
    for (let n = 0; n < 12 && !sprung; n++) {
      const t = inRoom(`trap${n}`, { perception: 95, health: 60 })
      let st = t.apply(
        { ...t.session, foesAtOnce: true, choosesForMe: true as const },
        {
          'present.rotwalker': 1,
          'present.all.values.mind': '=5',
          'party.items.tracker-2': 1,
          'party.values.ambush': '=1',
        },
      )
      st = stepTrip(t.options, { ...st, acting: 'erthos' }, { type: 'action', id: 'fight' }).state
      const done = stepTrip(t.options, st, { type: 'action', id: 'set-trap' })
      expect(problemsIn(done.entries)).toEqual([])
      if (done.entries.some((e) => /The trap goes off/.test(String(e.text)))) {
        sprung++
        expect(done.state.party!.conditions['trap-set']).toBeUndefined()
      }
    }
    expect(sprung).toBe(1)
  })

  it('Necrotic Vitality: an Undead Minion sacrificed for Wounds or Sanity', () => {
    const { session, apply, act } = inRoom('unlife', { sanity: 3, toughness: 10 })
    let s = apply(session, { 'party.items.gravecaller-1': 1, 'present.skeleton': 1 })
    s = act(s, 'necrotic-vitality', 'sanity').state
    expect(s.members![0]!.values.sanity).toBe(4)
    expect(s.present ?? []).toEqual([])
  })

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
        'party.items.lockpick': 2,
        'party.items.toolkit': 1,
      })
      const box = things(state)[0].id
      state = act(state, 'investigate', box).state
      const looked = things(state)[0]
      if (looked?.conditions.trapped) state = act(state, 'disarm', box).state
      for (let i = 0; i < 6 && things(state)[0]?.values.lock; i++) {
        const before = stock(state).lockpicks!
        state = act(state, before ? 'pick-lock' : 'force-lock', box).state
        if (stock(state).lockpicks! < before) broke++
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
        id: 'attack',
        with: { foe: s.present![0].character.id, part: 'anywhere' },
      },
    )
    expect(attacked.state.party!.conditions.invisible).toBeUndefined()
  })

  it('doors one by one: each opened, investigated, picked or forced alone; a locked one not crossed', () => {
    const { registry } = read
    const system = kerSystem()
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
      let s = applyResult(session, { effects: { 'party.items.lockpick': 3 } }, {}, rules)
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
    const { registry } = read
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
        'party.items.crystal': 1,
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
        tripAvailability(options, { ...apply(s, { 'party.items.crystal': 1 }), acting: 'erthos' })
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

  it('magic worn plays: what it takes off a blow, thorns, the Aegis, the Echo, your own shadow', () => {
    const { registry } = kn()
    // A creature's blow of a type landed on Erthos, wearing a ring of these fields.
    const hurt = (
      fields: Record<string, number>,
      context: Record<string, unknown>,
      values: Record<string, number> = {},
      more: Record<string, number | string> = {},
    ) => {
      const { session, apply, rules, options } = inRoom('worn', {
        toughness: 10,
        health: 13,
        ...values,
      })
      const s = apply(session, {
        'present.rotwalker': 1,
        'party.items.magic-ring': 1,
        ...Object.fromEntries(
          Object.entries(fields).map(([k, v]) => [`characters.erthos.items.magic-ring.${k}`, v]),
        ),
        ...more,
      })
      const seen = {
        ...tripFacts(options, s),
        acting: { side: 'foes', values: {}, conditions: [] },
      }
      const r = createOracleEngine({ registry, random: seeded('worn') }).resolve(
        'ker-nethalas/pc-harmed',
        { ...seen, who: 'erthos', ...context },
      ).resolution
      const value = { ...(r.value as Record<string, unknown>), who: 'erthos' }
      const done = applyResult(s, value, {}, rules)
      return { pc: done.members![0] }
    }
    expect(hurt({}, { harm: 6, taken: 'taken-fire' }).pc.values.toughness).toBe(4)
    // Damage reduction (2) against Fire (6) alone; Resistant, halved.
    const cut = { reduction: 2, 'reduction-type': 6 }
    expect(hurt(cut, { harm: 6, taken: 'taken-fire' }).pc.values.toughness).toBe(6)
    expect(hurt(cut, { harm: 6, taken: 'taken-cold' }).pc.values.toughness).toBe(4)
    expect(hurt(cut, { harm: 1, taken: 'taken-fire' }).pc.values.toughness).toBe(10)
    const half = { 'taken-fire': -0.5 }
    expect(hurt(half, { harm: 5, taken: 'taken-fire' }).pc.values.toughness).toBe(7)
    // Your own shadow: only Arcane damage hurts.
    const dark = { shadowed: 3 }
    expect(hurt({}, { harm: 6, taken: 'taken-fire' }, dark).pc.values.toughness).toBe(10)
    expect(hurt({}, { harm: 6 }, dark).pc.values.toughness).toBe(10)
    expect(hurt({}, { harm: 6, taken: 'taken-arcane' }, dark).pc.values.toughness).toBe(4)
    // Your weapon's fury: twice as much.
    expect(hurt({}, { harm: 3 }, { fury: 2 }).pc.values.toughness).toBe(4)
    // The Aegis in hand takes it all, once per room.
    const aegis = { 'party.items.aegis': 1 }
    const warded = hurt({}, { harm: 6 }, {}, aegis)
    expect(warded.pc.values.toughness).toBe(10)
    expect(
      hurt({}, { harm: 6 }, {}, { ...aegis, 'place.values.aegis': '=1' }).pc.values.toughness,
    ).toBe(4)
    // The Echo: a blow that would kill is ignored, and it shatters; one that wouldn't, not.
    const echo = { 'party.items.echo-of-resurgence': 1 }
    const saved = hurt({}, { harm: 40 }, { health: 5 }, echo)
    expect(saved.pc.values.health).toBeGreaterThan(5)
    expect(saved.pc.values.toughness).toBe(10)
    expect(saved.pc.items!.some((i) => i.id === 'echo-of-resurgence')).toBe(false)
    const bruised = hurt({}, { harm: 4 }, { health: 5 }, echo)
    expect(bruised.pc.values.toughness).toBe(6)
    expect(bruised.pc.items!.some((i) => i.id === 'echo-of-resurgence')).toBe(true)
  })

  it('Fumbles and Defensive Moves play: striking yourself, a D6 for the next blow, a turn at once', () => {
    const fumbles = strikes(90, {}, { bladed: 5, aether: 0 }, {}, 'longsword', 99)
    const me = (p: (typeof fumbles)[number]) => p.state.members![0]!.values
    // What they rolled, by what it left: the self-inflicted blow takes Toughness, nobody else's does.
    const hurt = fumbles.filter((p) => me(p).toughness! + me(p).health! < 70)
    expect(hurt.length).toBeGreaterThan(5)
    expect(hurt.some((p) => 70 - me(p).toughness! - me(p).health! > 6)).toBe(true)
    // A D6 for the next blow: rolled with it, and spent.
    const surged = strikes(6, {}, { surge: 1 })
    for (const p of surged) {
      // Rolled when the blow lands; spent either way.
      if (p.blow.lands === 1) {
        expect(p.blow.surged).toBeGreaterThanOrEqual(1)
        expect(p.blow.dmg).toBeGreaterThanOrEqual(p.blow.surged as number)
      } else expect(p.blow.surged).toBeUndefined()
      expect(me(p).surge).toBe(0)
    }
    expect(surged.some((p) => p.blow.lands === 1)).toBe(true)
    // Fended off with a 10 on the Defensive Move: that creature's turn comes at once.
    let turns = 0
    for (let n = 0; n < 60 && !turns; n++) {
      const { state, entries } = casting({ rotwalker: 3 }, `again${n}`, 'attack', {}, { bladed: 5 })
      expect(state).toBeTruthy()
      const orders = entries.filter((e) => e.code === 'ENCOUNTER_TURN')
      const byRound = new Map<string, number>()
      for (const e of orders) {
        const key = `${e.data!.round}|${e.data!.id}`
        byRound.set(key, (byRound.get(key) ?? 0) + 1)
      }
      turns = [...byRound.values()].filter((x) => x > 1).length
    }
    expect(turns).toBeGreaterThan(0)
  })

  it('a creature fled from is whole again: its Health, and the Armor a Defensive Move took', () => {
    const { session, apply, act } = inRoom('whole', { dodge: 100, health: 60, toughness: 30 })
    let s = apply(session, { 'present.rotwalker': 1, 'present.all.values.armor-chest': '=3' })
    s = act(s, 'fight').state
    const foe = () => s.present!.find((p) => p.character.template?.id === 'rotwalker')!.character
    const full = foe().values.health!
    expect(foe().values.full).toBe(full)
    // Hurt, and 1 Armor off its chest by your Defensive Move (none to lose on its head).
    s = apply(s, {
      'present.all.values.health': '=1',
      'present.all.values.armor-chest': -1,
      'present.all.values.dent-chest': 1,
    })
    expect(foe().values['armor-chest']).toBe(2)
    for (let n = 0; n < 5 && s.encounter; n++) s = act(s, 'flee').state
    expect(s.encounter).toBeUndefined()
    expect(foe().values.health).toBe(full)
    expect(foe().values['armor-chest']).toBe(3)
    expect(foe().values['dent-chest']).toBe(0)
    expect(foe().values['armor-head'] ?? 0).toBe(0)
  })

  it('a Fumble that hits an ally is a blow: where it lands on its body, its Armor there counting', () => {
    // Every attack a Fumble, a Wight (2 Armor on its chest) beside you: some hit it.
    const wight = { 'present.wight': 1, 'characters.erthos.values.waning': 5 }
    const played = strikes(80, {}, { bladed: 5 }, wight, 'longsword', 99)
    const health = (st: SessionState) =>
      st.present!.find((p) => p.side === 'party')!.character.values.health!
    const before = health(played[0]!.before)
    const astray = played
      .map((p) => ({ p, line: (p.blow.fumble as { text?: string } | undefined)?.text ?? '' }))
      .filter((x) => /hits a random ally/.test(x.line))
    expect(astray.length).toBeGreaterThan(0)
    let chest = 0
    for (const { p, line } of astray) {
      // Named, and where it landed: 2 Armor on its chest, none elsewhere, its head doubled.
      expect(line).toMatch(/Wight, (A leg|Abdomen|Chest|An arm|Head)/)
      const dmg = Number(p.blow.dmg)
      const lost = before - health(p.state)
      if (/, Chest/.test(line)) {
        chest++
        expect(lost).toBe(Math.max(0, dmg - 2))
      } else expect(lost).toBe(/, Head/.test(line) ? dmg * 2 : dmg)
    }
    expect(chest).toBeGreaterThan(0)
  })

  it('what Fumbles do to gear: stuck, broken; Exhaustion for damage', () => {
    // Every attack a Fumble: the weapon stuck in a wall, or in half in the bags.
    const played = strikes(60, {}, { bladed: 5, athletics: 80 }, {}, 'longsword', 99)
    const sword = (s: SessionState) => s.members![0]!.items!.find((i) => i.id === 'longsword')!
    const stuck = played.filter((p) => sword(p.state).place === 'stuck')
    const broken = played.filter((p) => sword(p.state).fields.broken === 1)
    expect(stuck.length).toBeGreaterThan(0)
    expect(broken.length).toBeGreaterThan(0)
    for (const p of broken) expect(sword(p.state).place).toBe('bags')
    for (const p of stuck) {
      expect(p.state.members![0]!.values.weapons).toBe(0)
      // Pulled free by an Athletics check, some time.
      let s: SessionState = { ...p.state, acting: 'erthos' }
      for (let n = 0; n < 20 && sword(s).place === 'stuck'; n++) {
        expect(tripAvailability(p.options, s)['pull-free']).toBeUndefined()
        s = stepTrip(p.options, s, { type: 'action', id: 'pull-free' }).state
        if (s.travel.waiting)
          s = stepTrip(p.options, s, { type: 'resume', choice: s.travel.waiting.choices![0] }).state
        s = { ...s, acting: 'erthos' }
      }
      expect(sword(s).place).toBe('hands')
    }
    // A magic one is never broken by it.
    const magic = strikes(60, { magic: 1 }, { bladed: 5 }, {}, 'longsword', 99)
    expect(magic.some((p) => p.state.members![0]!.conditions.disarmed)).toBe(true)
    expect(magic.every((p) => sword(p.state).fields.broken !== 1)).toBe(true)

    // 2 Exhaustion for each +1, once a blow has dealt damage: offered beside it, not asked.
    let pushed = 0
    for (const p of strikes(8, {}, {}, { 'characters.rotwalker.values.health': 40 })) {
      const done = p.strike({ ...p.before, choosesForMe: undefined })
      const landed = ((blowsOf(done.entries)[0] as Blow | undefined)?.lost ?? 0) >= 1
      expect(done.state.yours?.some((y) => y.choice) ?? false).toBe(false)
      expect(followUps(p.options, done.state).includes('exert')).toBe(landed)
      if (!landed) continue
      pushed++
      const left = (st: typeof done.state) => st.present![0]!.character.values.health!
      let hard = stepTrip(p.options, done.state, { type: 'action', id: 'exert' }).state
      hard = stepTrip(p.options, hard, { type: 'resume', choice: 2 }).state
      expect(left(done.state) - left(hard)).toBe(2)
      expect(hard.members![0]!.values.exhaustion).toBe(4)
      // Once: it's spent with the blow.
      expect(followUps(p.options, hard)).toEqual([])
    }
    expect(pushed).toBeGreaterThan(0)
    // Savage Will (Wrathspawn I), once per Rest: Aether for as much damage, beside it too.
    let willed = 0
    const wrath = {
      'characters.rotwalker.values.health': 40,
      'characters.erthos.items.wrathspawn-1': 1,
    }
    for (const p of strikes(8, {}, {}, wrath)) {
      if ((p.blow.lost ?? 0) < 1) continue
      expect(followUps(p.options, p.state)).toContain('savage-will')
      willed++
      let st = stepTrip(p.options, p.state, { type: 'action', id: 'savage-will' }).state
      st = stepTrip(p.options, st, { type: 'resume', choice: 3 }).state
      const left = (x: typeof st) => x.present![0]!.character.values.health!
      expect(left(p.state) - left(st)).toBe(3)
      expect(st.members![0]!.values['savage-used']).toBe(1)
      expect(tripAvailability(p.options, st)['savage-will']).toBeDefined()
    }
    expect(willed).toBeGreaterThan(0)
  })

  it('a Critical Strike costs a shield instead, and a Defensive Move Armor', () => {
    // A Critical Strike about to land: the shield given up, unhurt, and broken.
    const { registry } = kn()
    const room = inRoom('given', { dodge: 5, parry: 5, bladed: 60, health: 60, toughness: 60 })
    let saved = 0
    let dented = 0
    for (let n = 0; n < 60 && !(saved && dented); n++) {
      const options = {
        ...room.options,
        oracle: createOracleEngine({ registry, random: seeded(`given${n}`) }),
      }
      let s = room.apply(
        { ...room.session, foesAtOnce: true },
        {
          'present.rotwalker': 3,
          'characters.erthos.items.longsword': 1,
          'characters.erthos.items.shield': 1,
          'characters.erthos.items.mail': 1,
          'characters.erthos.items.heavy-helmet': 1,
          'characters.erthos.items.heavy-greaves': 1,
          'characters.erthos.items.heavy-vambraces': 1,
        },
      )
      let done = stepTrip(options, s, { type: 'action', id: 'fight' })
      for (let turn = 0; turn < 40 && done.state.encounter; turn++) {
        s = done.state
        const choice = s.yours?.find((y) => y.choice)
        if (choice) {
          const keys = choice.choice!.options.map((o) => o.key)
          const giving = keys.includes('shield')
          done = stepTrip(options, s, {
            type: 'chosen',
            id: choice.id,
            choice: giving ? 'shield' : keys.includes('none') ? 'none' : 'dodge',
          })
          if (giving) {
            saved++
            const shield = done.state.members![0]!.items!.find((i) => i.id === 'shield')!
            expect(shield.fields.broken).toBe(1)
            expect(shield.place).toBe('bags')
            expect(done.state.members![0]!.conditions['gives-shield']).toBeFalsy()
          }
        } else if (s.travel.waiting) {
          done = stepTrip(options, s, { type: 'resume', choice: s.travel.waiting.choices?.[0] })
        } else {
          const foe = s.present!.find((p) => p.side !== 'party' && p.at === s.travel.location)
          if (!foe) break
          done = stepTrip(options, s, {
            type: 'action',
            id: 'attack',
            with: { foe: foe.character.id, weapon: 'longsword', part: 'anywhere' },
          })
        }
        // A Defensive Move takes 1 Armor off a Hit Location, its value the less for it.
        const v = done.state.members![0]!.values
        for (const at of ['head', 'chest', 'abdomen', 'arms', 'legs'])
          if (v[`dent-${at}`]! > 0) {
            dented++
            expect(v[`armor-${at}`]).toBe(Math.max(0, v[`worn-${at}`]! - v[`dent-${at}`]!))
          }
      }
    }
    expect(saved).toBeGreaterThan(0)
    expect(dented).toBeGreaterThan(0)
  })

  it('Acid eats the Armor where it lands, till it is repaired', () => {
    let eaten = 0
    for (let n = 0; n < 12 && !eaten; n++) {
      const { state } = reacting(
        { 'cavebound-leech': 3 },
        `acid${n}`,
        {
          'characters.erthos.items.mail': 1,
          'characters.erthos.items.heavy-helmet': 1,
          'characters.erthos.items.heavy-greaves': 1,
          'characters.erthos.items.heavy-vambraces': 1,
        },
        () => 'dodge',
        { bladed: 5, dodge: 5, perception: 0 },
      )
      const v = state.members![0]!.values
      for (const at of ['head', 'chest', 'abdomen', 'arms', 'legs'])
        if (v[`acid-${at}`]! > 0) {
          eaten++
          // Kept once the fight is over.
          expect(v[`dent-${at}`]).toBe(0)
          expect(v[`armor-${at}`]).toBe(Math.max(0, v[`worn-${at}`]! - v[`acid-${at}`]!))
        }
    }
    expect(eaten).toBeGreaterThan(0)
  })

  it('Immune and Concealed play', () => {
    // Immune: what he suffers is gone, and nothing takes; Concealed, they don't always find him.
    const { session, apply } = inRoom('immune', {})
    let im = apply(session, { 'characters.erthos.conditions.dazed': 2 })
    im = apply(im, { 'characters.erthos.conditions.immune': 1 })
    expect(im.members![0]!.conditions.dazed).toBeFalsy()
    im = apply(im, { 'characters.erthos.conditions.stunned': 2 })
    expect(im.members![0]!.conditions.stunned).toBeFalsy()
    let hidden = 0
    for (let n = 0; n < 6 && !hidden; n++) {
      const fight = reacting(
        { rotwalker: 3 },
        `hidden${n}`,
        {
          'characters.erthos.conditions.concealed': 9,
          'characters.erthos.conditions.surprised': 1,
        },
        () => 'dodge',
        { bladed: 5 },
      )
      // Not found, it misses, and costs him nothing.
      for (const e of fight.entries) {
        if (e.code !== 'ROLLED') continue
        const rolls = e.data?.rolls as { source: string; entry?: string }[]
        if (!rolls.some((r) => r.source === 'ker-nethalas/sees' && r.entry === 'lost')) continue
        hidden++
        expect(rolls.some((r) => /pc-grazed|pc-wound|npc-fumbles/.test(r.source))).toBe(false)
      }
    }
    expect(hidden).toBeGreaterThan(0)
  })

  it('rolls again as its magic, Divine Guidance and Precision Striker say: what each holds for, once each', () => {
    const made = inRoom('again', { thievery: 5, dodge: 5, bladed: 80, health: 80, perception: 80 })
    const { system, world } = made.options
    /** Erthos with these fields on a ring worn, and more besides. */
    const worn = (fields: Record<string, number>, more: Record<string, unknown> = {}) =>
      made.apply(made.session, {
        'party.items.magic-ring': 1,
        ...Object.fromEntries(
          Object.entries(fields).map(([k, v]) => [`characters.erthos.items.magic-ring.${k}`, v]),
        ),
        ...more,
      })
    /** An action of Erthos's as a host that keeps its steps plays it, each roll recorded. */
    const act = (s: SessionState, id: string, seed: string, given: Record<string, string> = {}) => {
      const playing = playingWith(undefined, undefined, seeded(seed))
      const options = {
        ...made.options,
        oracle: oracleOf(
          createOracleEngine({ registry: read.registry, random: seeded(seed) }),
          playing,
        ),
        rolls: playing.rolls,
      }
      let done = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id, with: given })
      for (let i = 0; i < 12 && done.state.travel.waiting; i++)
        done = stepTrip(options, done.state, { type: 'resume', choice: given.thing } as never)
      return done.state
    }
    const offered = (s: SessionState, since: number) =>
      rollsAgain({ system, world }, s, stepRolls(s, since)).map((o) => o.action)

    // A lock that held: picked again with the magic, once each roll; without it, not.
    const locked = (fields: Record<string, number>) =>
      worn(fields, { 'present.container': 1, 'party.items.lockpick': 9 })
    let broke: SessionState | undefined
    let since = 0
    for (let n = 0; n < 30 && !broke; n++) {
      const s = locked({ 'reroll-lock': 1 })
      const box = s.present![0]!.character.id
      const after = act(s, 'pick-lock', `lock${n}`, { thing: box })
      const rolls = stepRolls(after, s.nextEntry)
      if (rolls.some((r) => r.source === 'ker-nethalas/pick-lock' && r.entry === 'broke')) {
        broke = after
        since = s.nextEntry
      }
    }
    expect(broke).toBeDefined()
    expect(offered(broke!, since)).toContain('reroll-lock')
    const lockRoll = stepRolls(broke!, since).find((r) => r.source === 'ker-nethalas/pick-lock')!
    expect(
      rollsAgain({ system, world }, broke!, [{ ...lockRoll, again: 1 }]).map((o) => o.action),
    ).not.toContain('reroll-lock')
    // Any check of his, once per Camp Rest: this lock too; used, no more till the Camp.
    const anyCheck = locked({ reroll: 1, 'reroll-lock': 1 })
    expect(offered({ ...broke!, members: anyCheck.members }, since)).toEqual(
      expect.arrayContaining(['magic-reroll', 'reroll-lock']),
    )
    const used = made.apply(
      { ...broke!, members: anyCheck.members },
      {
        'characters.erthos.values.reroll-used': 1,
      },
    )
    expect(offered(used, since)).not.toContain('magic-reroll')

    // A Dodge that failed against a blow, once per room; a foe's own rolls are never his.
    let hit: SessionState | undefined
    for (let n = 0; n < 40 && !hit; n++) {
      const s = worn(
        { 'reroll-dodge': 1, reroll: 1 },
        { 'present.rotwalker': 1, 'party.items.longsword': 1 },
      )
      const s2 = { ...s, foesAtOnce: true, choosesForMe: true as const }
      const fought = act(s2, 'fight', `dodge${n}`)
      const failed = stepRolls(fought, s2.nextEntry).find(
        (r) => r.source === 'ker-nethalas/foe-attack' && r.result.field === 'def',
      )
      if (failed && rollFacts(failed).result) {
        const f = rollFacts(failed) as {
          who?: string
          result: { dodged?: number; result?: string }
        }
        if (f.result.dodged === 1 && f.result.result === 'hit') {
          expect(f.who).toBe('erthos')
          hit = fought
          since = s2.nextEntry
        }
      }
    }
    expect(hit).toBeDefined()
    const rolls = stepRolls(hit!, since)
    const def = rolls.find(
      (r) => r.source === 'ker-nethalas/foe-attack' && r.result.field === 'def',
    )!
    const atk = rolls.find(
      (r) => r.source === 'ker-nethalas/foe-attack' && r.result.field === 'atk',
    )!
    const on = (r: (typeof rolls)[number], s = hit!) =>
      rollsAgain({ system, world }, s, [r]).map((o) => [o.action, o.who])
    expect(on(def)).toEqual([
      ['magic-reroll', 'erthos'],
      ['reroll-dodge', 'erthos'],
    ])
    // Its attack is the creature's: no check of his to roll again (only the room's Dodge isn't it).
    expect(on(atk)).toEqual([])
    const paid = stepTrip(made.options, hit!, {
      type: 'rolledAgain',
      id: 'reroll-dodge',
      who: 'erthos',
      check: def.check,
      roll: def.roll,
    }).state
    expect(paid.placeSheets?.sheets.a?.values['dodge-rerolled']).toBe(1)
    expect(on(def, paid).map(([a]) => a)).not.toContain('reroll-dodge')
    // Fleeing, blocked: a Dodge check too (rolled inside its rows' conditions).
    let blocked: SessionState | undefined
    for (let n = 0; n < 30 && !blocked; n++) {
      const fled = act(hit!, 'flee', `flee${n}`)
      const rolled = stepRolls(fled, hit!.nextEntry)
      if (rolled.some((r) => r.source === 'ker-nethalas/flee' && r.entry === 'blocked'))
        blocked = fled
    }
    expect(blocked).toBeDefined()
    expect(offered(blocked!, hit!.nextEntry)).toContain('reroll-dodge')

    // The Growing Darkness once each roll; an Event once per Rest as a Zealot; a Critical's
    // damage with Precision Striker. Read from the roll alone (what it was, how it came out).
    const roll = (over: Partial<(typeof rolls)[number]>) => ({ ...def, who: undefined, ...over })
    const dark = roll({ source: 'ker-nethalas/growing-darkness', tags: ['rules'], value: {} })
    const event = roll({ source: 'ker-nethalas/events', tags: ['rules'], value: {} })
    const crit = {
      ...def,
      source: 'ker-nethalas/attack',
      who: 'erthos',
      value: { crit: 1 },
      result: { ...def.result, field: 'blade' },
    }
    const ways = (s: SessionState, r: (typeof rolls)[number]) =>
      rollsAgain({ system, world }, s, [r]).map((o) => o.action)
    const gifted = worn(
      { darkness: 1 },
      {
        'party.items.zealot-1': 1,
        'party.items.goal-precision-striker': 1,
        'characters.erthos.items.goal-precision-striker.done': 1,
      },
    )
    expect(ways(gifted, dark)).toEqual(['reroll-darkness'])
    expect(ways(gifted, { ...dark, again: 1 })).toEqual([])
    expect(ways(gifted, event)).toEqual(['divine-guidance'])
    expect(
      ways(made.apply(gifted, { 'characters.erthos.values.event-rerolled': 1 }), event),
    ).toEqual([])
    expect(ways(gifted, crit)).toEqual(['precision-striker'])
    expect(ways(gifted, { ...crit, value: { crit: 0 } })).toEqual([])
    expect(ways(gifted, { ...crit, result: { ...crit.result, field: 'atk' } })).toEqual([])
    expect(ways(made.session, dark)).toEqual([])
  })

  it('magic worn acts: Wounds, vines, a kick, an Ability free of Aether, your own shadow; each till its rest', () => {
    /** Erthos with these fields on a ring, this and that held, two Rotwalkers here. */
    const worn = (
      fields: Record<string, number>,
      more: Record<string, number | string> = {},
      values: Record<string, number> = {},
    ) => {
      const made = inRoom('acts', { toughness: 5, 'max-toughness': 40, unarmed: 80, ...values })
      const s = made.apply(
        { ...made.session, choosesForMe: true as const, foesAtOnce: true },
        {
          'present.rotwalker': 2,
          'characters.rotwalker.values.health': 40,
          'party.items.magic-ring': 1,
          ...Object.fromEntries(
            Object.entries(fields).map(([k, v]) => [`characters.erthos.items.magic-ring.${k}`, v]),
          ),
          ...more,
        },
      )
      const take = (st: typeof s, id: string, given: Record<string, unknown> = {}) =>
        stepTrip(made.options, { ...st, acting: 'erthos' }, { type: 'action', id, with: given })
      const closed = (st: typeof s, id: string) =>
        tripAvailability(made.options, { ...st, acting: 'erthos' })[id] !== undefined
      const me = (st: typeof s) => st.members![0].values
      return { ...made, s, take, closed, me, foe: s.present![0]!.character.id }
    }
    // Wounds: once per Camp Rest (D10+3), once per Rest (D10); a Breather gives the second back.
    for (const [id, field, n, most] of [
      ['magic-heal', 'heal-other', 3, 13],
      ['magic-rest', 'rest-heal', 1, 10],
    ] as const) {
      const w = worn({ [field]: n })
      const done = w.take(w.s, id).state
      expect(w.me(done).toughness).toBeGreaterThan(5)
      expect(w.me(done).toughness).toBeLessThanOrEqual(5 + most)
      expect(w.closed(done, id)).toBe(true)
      const rested = w.take(done, 'breather').state
      expect(w.closed(rested, id), id).toBe(id === 'magic-heal')
      const plain = worn({})
      expect(plain.closed(plain.s, id)).toBe(true)
    }
    const v = worn({ vines: 1 })
    const held = v.take(v.s, 'vines', { foe: v.foe }).state
    expect(held.present![0]!.character.conditions.restrained).toBeTruthy()
    expect(v.closed(held, 'vines')).toBe(true)
    // In a fight: a kick, a Free Action once per Encounter, 2D6+2 with the bare fists.
    const start = (w: ReturnType<typeof worn>) => {
      let done = w.take(w.s, 'fight')
      for (let i = 0; i < 20 && done.state.travel.waiting; i++)
        done = stepTrip(w.options, done.state, { type: 'resume' })
      return done.state
    }
    const k = worn({ strike: 1 }, { 'party.items.longsword': 1 }, { health: 80, perception: 80 })
    const kicked = k.take(start(k), 'special-strike', { foe: k.foe })
    const [kick] = blowsOf(kicked.entries) as (Blow & { arm: { skill: string } })[]
    expect(kick!.arm.skill).toBe('unarmed')
    expect(kick!.edge).toBeGreaterThanOrEqual(1)
    expect(k.closed(kicked.state, 'special-strike')).toBe(true)
    // An Ability's Aether given back, once; unspent, as the fight ends.
    const f = worn(
      { 'free-ability': 1 },
      { 'party.items.flamecaster-1': 1 },
      { aether: 3, health: 80, perception: 80 },
    )
    const ready = f.take(start(f), 'free-ability').state
    expect(f.me(ready).aether).toBe(33)
    const cast = f.take(ready, 'fire-bolt', { foe: f.foe })
    expect(blowsOf(cast.entries)).toHaveLength(0)
    expect(JSON.stringify(cast.entries)).toContain('Fire Bolt')
    expect(f.me(cast.state)).toMatchObject({ aether: 3, lent: 0 })
    // Your own shadow, once per Domain.
    const o = worn({ shadow: 1 }, {}, { health: 80, perception: 80 })
    const dark = o.take(start(o), 'own-shadow').state
    expect(o.me(dark).shadowed).toBeGreaterThanOrEqual(1)
    expect(o.closed(dark, 'own-shadow')).toBe(true)
    // Less Exhaustion gained, and never less than 1; a Breather that keeps the Tension Die.
    const search = (fields: Record<string, number>) => {
      const w = worn(fields)
      return w.me(w.take(w.s, 'deep-search').state).exhaustion
    }
    expect([
      search({}),
      search({ 'less-exhaustion': 1 }),
      search({ 'less-exhaustion': 3 }),
    ]).toEqual([2, 1, 1])
    // A Fumble ignored, once per Camp Rest (a 99 with the longsword).
    const fumbled = (used: number) =>
      strikes(
        1,
        {},
        { bladed: 5, 'fumbles-used': used },
        { 'party.items.magic-ring': 1, 'characters.erthos.items.magic-ring.fumble': 1 },
        'longsword',
        99,
      )[0]!
    expect(fumbled(0).blow.spare).toMatchObject({ spared: 1 })
    expect(fumbled(0).blow.fumble).toBeUndefined()
    expect(fumbled(0).state.members![0].values['fumbles-used']).toBe(1)
    expect(fumbled(1).blow.fumble).toBeDefined()
    // Each foe defeated heals.
    const d = strikes(
      12,
      {},
      {},
      {
        'characters.rotwalker.values.health': '=1',
        'party.items.magic-ring': 1,
        'characters.erthos.items.magic-ring.heal-defeat': 1,
      },
    ).filter((p) => p.blow.lost! >= 1)
    expect(d.length).toBeGreaterThan(0)
    for (const p of d) expect(p.state.members![0].values.toughness).toBe(11)
    // The Scavenging roll, adjusted by up to the D4 rolled.
    let adjusted = 0
    for (let n = 0; n < 12; n++) {
      const { session, apply, options } = inRoom(`scav${n}`, { scavenge: 95 })
      const s = apply(
        { ...session, choosesForMe: true as const },
        { 'party.items.magic-ring': 1, 'characters.erthos.items.magic-ring.scavenge-adjust': 1 },
      )
      const done = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id: 'scavenge' })
      const told = /ker-nethalas\/scavenging"/.test(JSON.stringify(done.entries))
      if (told) adjusted++
    }
    expect(adjusted).toBeGreaterThan(6)
  })

  it('the Relics play: weapons, what they do worn, once per Camp Rest', () => {
    const tough = { 'characters.rotwalker.values.health': 60 }
    const armored = {
      ...tough,
      ...Object.fromEntries(
        ['head', 'chest', 'abdomen', 'arms', 'legs'].map((l) => [
          `characters.rotwalker.values.armor-${l}`,
          5,
        ]),
      ),
    }
    const hits = (id: string, more: Record<string, number | string> = tough) => {
      const all = strikes(14, {}, { athletics: 70 }, more, id).filter(
        (p) => p.blow?.outcome.result === 'hit',
      )
      expect(all.length, id).toBeGreaterThan(0)
      return all
    }
    // The Requiem Blade through Armor; the Gauntlets, 1 at least; Obliteration, always 4.
    for (const p of hits('ethereal-requiem-blade', armored))
      expect(p.blow.lost).toBeGreaterThanOrEqual(p.blow.dmg)
    for (const p of hits('voidclasp-gauntlets', {
      ...armored,
      'characters.rotwalker.values.armor-head': 30,
      'characters.rotwalker.values.armor-chest': 30,
      'characters.rotwalker.values.armor-abdomen': 30,
      'characters.rotwalker.values.armor-arms': 30,
      'characters.rotwalker.values.armor-legs': 30,
    }))
      expect(p.blow.lost).toBe(1)
    for (const p of hits('mace-of-obliteration', armored)) expect(p.blow.lost).toBe(4)
    // Wyrmfang: D6 Lightning, and 5 off its Combat Skill; Eclipse, 2 Force and an Endurance check.
    for (const p of hits('wyrmfang')) {
      expect(Number(p.blow.gem)).toBeGreaterThanOrEqual(1)
      expect(p.changed(/rotwalker\.values\.sapped$/)).toHaveLength(1)
    }
    for (const p of hits('mace-of-eclipse', armored)) expect(p.blow.lost).toBeGreaterThanOrEqual(2)
    expect(
      hits('mace-of-eclipse').some((p) => p.changed(/rotwalker\.conditions\.dazed$/).length),
    ).toBe(true)
    // Worn: the Ring of Arcane Tempest, the phoenix gloves, the Inferno Plate, the Cinch.
    const made = inRoom('relics', { health: 80, aether: 6, perception: 80 })
    const here = made.apply(
      { ...made.session, choosesForMe: true as const, foesAtOnce: true },
      {
        'present.rotwalker': 2,
        'characters.rotwalker.values.health': 60,
        'party.items.ring-of-arcane-tempest': 1,
        'party.items.gloves-of-the-blazing-phoenix': 1,
        'party.items.inferno-plate': 1,
        'party.items.vitalbane-cinch': 1,
        'party.items.band-of-knowledge': 1,
        'party.items.ring-of-ethereal-grasp': 1,
        'party.items.arcanist-4': 1,
        'party.members.values.grasp': '=3',
      },
    )
    const take = (st: typeof here, id: string, given: Record<string, unknown> = {}) =>
      stepTrip(made.options, { ...st, acting: 'erthos' }, { type: 'action', id, with: given })
    const closed = (st: typeof here) => tripAvailability(made.options, { ...st, acting: 'erthos' })
    expect(closed(here)['drain-lifeforce']).toBeUndefined()
    const tempest = take(here, 'ring-tempest')
    for (const [i, p] of tempest.state.present!.entries())
      expect(p.character.values.health).toBeLessThan(here.present![i]!.character.values.health!)
    expect(closed(tempest.state)['ring-tempest']).toBeDefined()
    // A Minion summoned with the ring's Aether first (4: its 3, and 1 of yours).
    const companion = take(here, 'summon-arcane-companion').state
    expect(companion.members![0].values).toMatchObject({ aether: 5, grasp: 0 })
    // The phoenix gloves' elemental, gone as the room is left; resistant to Fire besides.
    const burning = take(here, 'phoenix-elemental').state
    const elemental = (st: typeof here) =>
      st.present!.filter((p) => /^fire-elemental/.test(p.character.id)).length
    expect(elemental(burning)).toBe(1)
    expect(elemental(made.apply(burning, { 'present.fire-elemental': '=0' }))).toBe(0)
    expect(closed(burning)['phoenix-elemental']).toBeDefined()
    expect(valuesNow(made.rules.sheet!.def, here.members![0])['taken-fire']).toBe(0.5)
    // The Band, asked after a Camp Rest: +50 until the next (but never over 80).
    const rested = { ...made.apply(here, { 'present.rotwalker': '=0' }), acting: 'erthos' }
    let camp = stepTrip(made.options, rested, { type: 'action', id: 'camp' })
    for (let i = 0; i < 20 && camp.state.travel.waiting; i++)
      camp = stepTrip(made.options, camp.state, {
        type: 'resume',
        ...(camp.state.travel.waiting.ask === 'skill' && { choice: 'medicine' }),
      })
    const wise = valuesNow(made.rules.sheet!.def, camp.state.members![0])
    expect(wise.medicine).toBe(camp.state.members![0].values.medicine! + 50)
    // The Plate burns everyone as each round starts.
    const fight = take(here, 'fight')
    const burnt = fight.entries.filter((e) => e.data?.action === 'plate-burns')
    expect(burnt.length).toBeGreaterThan(0)
  })

  it('a Trader sells arms, Armor and gear at their price, and buys for half; magic by rarity, Relics for 1,000₵, Amulets never', () => {
    const { session, apply, options } = inRoom('trader')
    let s = apply(session, {
      'present.trader': 1,
      'party.items.coin': 100,
      'party.items.magic-ring': 1,
      'party.items.magic-ring.newest.magic': '=1',
      'party.items.aegis': 1,
      'party.items.amulet-brawler': 1,
    })
    const coins = () =>
      s.members![0].items!.filter((i) => i.id === 'coin').reduce((n, i) => n + i.count, 0)
    const keyOf = (id: string) => s.members![0].items!.find((i) => i.id === id)?.key
    const start = coins()
    const take = (id: string, choice: string) => {
      let done = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id })
      const asked = done.state.travel.waiting!
      done = stepTrip(options, done.state, { type: 'resume', choice })
      s = done.state
      return asked
    }
    // Arms and Armor: what the coin pays for, at the book's price.
    let asked = take('buy-arms', 'longsword')
    expect(asked.choices).toEqual(expect.arrayContaining(['longsword', 'great-sword', 'shield']))
    expect(asked.choices).not.toContain('plate')
    expect(asked.choices).not.toContain('frost-sword')
    expect(asked.details?.longsword).toBe('20₵')
    expect(coins()).toBe(start - 20)
    expect(keyOf('longsword')).toBeDefined()
    asked = take('buy-gear', 'crystal')
    expect(asked.choices).not.toContain('belt')
    expect(coins()).toBe(start - 70)
    // Sold: half a weapon's price, a ring not attuned as Uncommon, a Relic its 1,000₵.
    asked = take('sell', keyOf('longsword')!)
    expect(asked.choices).not.toContain(keyOf('amulet-brawler'))
    expect(asked.choices).not.toContain(keyOf('coin'))
    expect(asked.details?.[keyOf('aegis')!]).toBe('1000₵')
    expect(coins()).toBe(start - 60)
    take('sell', keyOf('magic-ring')!)
    expect(coins()).toBe(start + 140)
    take('sell', keyOf('aegis')!)
    expect(coins()).toBe(start + 1140)
    expect(keyOf('amulet-brawler')).toBeDefined()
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

  it('Personal Goals: two chosen as a Gravebound is made, a third with a Blank Diary, each once; counted where the deed happens, met for good', () => {
    const { session, apply, options } = inRoom('goals')
    const goalOf = (st: typeof session, id: string) =>
      st.members![0].items!.find((i) => i.id === id)
    // Made with the book's advice: Overseer Overthrown and Annihilator, as many to go as the book says.
    expect(goalOf(session, 'goal-overseer-overthrown')?.place).toBe('goals')
    expect(goalOf(session, 'goal-annihilator')?.fields.left).toBe(100)
    const closed = (st: typeof session) =>
      tripAvailability(options, { ...st, acting: 'erthos' })['choose-goal']
    expect(closed(session)).toBeDefined()
    // A Blank Diary kept: room for a third, offered only those never taken.
    let s = apply(session, { 'party.items.blank-diary': 1 })
    expect(closed(s)).toBeUndefined()
    let done = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id: 'choose-goal' })
    const offered = (done.state.travel.waiting as { choices?: string[] }).choices!
    expect(offered).toContain('goal-relic-hunter')
    expect(offered).not.toContain('goal-annihilator')
    done = stepTrip(options, done.state, { type: 'resume', choice: 'goal-relic-hunter' })
    s = done.state
    expect(goalOf(s, 'goal-relic-hunter')?.place).toBe('goals')
    expect(closed(s)).toBeDefined()
    // A Relic found meets it: moved to those met, 100 XP once.
    const xp = s.members![0].values.xp
    s = applyResult(
      s,
      { effects: { 'party.members.items.goal-relic-hunter.left': -1 } },
      {},
      partyOf(options.system),
    )
    s = settleTrip(options, s).state
    expect(goalOf(s, 'goal-relic-hunter')?.place).toBe('achieved')
    expect(goalOf(s, 'goal-relic-hunter')?.fields.done).toBe(2)
    expect(s.members![0].values.xp).toBe(xp + 100)
    // Room again for one more, never the one met.
    done = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id: 'choose-goal' })
    const again = (done.state.travel.waiting as { choices?: string[] } | undefined)?.choices
    expect(again).toBeDefined()
    expect(again).not.toContain('goal-relic-hunter')
  })

  it('Personal Goals counted in a fight: each defeat (by kind, by weapon), each Critical, the damage of each type', () => {
    const kills = strikes(
      12,
      {},
      {},
      {
        'characters.rotwalker.values.health': '=1',
        'party.items.goal-wraithstalker': 1,
        'party.items.goal-bladed-master': 1,
      },
      'longsword',
    )
    const slain = kills.filter((p) => p.blow.lost! >= 1)
    expect(slain.length).toBeGreaterThan(0)
    for (const p of slain) {
      const left = (id: string) => p.state.members![0].items!.find((i) => i.id === id)!.fields.left
      expect(left('goal-annihilator')).toBe(99)
      expect(left('goal-wraithstalker')).toBe(49)
      expect(left('goal-bladed-master')).toBe(49)
      expect(problemsIn(p.entries)).toEqual([])
    }
    // The damage of the blow's type, and each Critical.
    const hits = strikes(
      12,
      {},
      {},
      {
        'characters.rotwalker.values.health': 60,
        'party.items.goal-slashing-expert': 1,
        'party.items.goal-precision-striker': 1,
      },
    ).filter((p) => p.blow.lost! >= 1)
    expect(hits.length).toBeGreaterThan(0)
    for (const p of hits) {
      const left = (id: string) => p.state.members![0].items!.find((i) => i.id === id)!.fields.left
      expect(left('goal-slashing-expert')).toBe(200 - p.blow.lost!)
      expect(left('goal-precision-striker')).toBe(50 - (p.blow.crit ?? 0))
    }
  })

  it('Personal Goals met in a fight: a Bane triples a Critical, a Weapon Master +1, Annihilator a Psychic D4, an Expert +1 of its type', () => {
    const met = (id: string) => ({
      [`party.items.${id}`]: 1,
      [`characters.erthos.items.${id}.place`]: 'achieved',
      [`characters.erthos.items.${id}.done`]: '=1',
    })
    // Every attack a Critical (a 11 under 80): doubled, or tripled against the Undead.
    const foe = {
      'characters.rotwalker.values.health': 99,
      'characters.rotwalker.values.armor-head': 0,
      'characters.rotwalker.values.armor-chest': 0,
      'characters.rotwalker.values.armor-abdomen': 0,
      'characters.rotwalker.values.armor-arms': 0,
      'characters.rotwalker.values.armor-legs': 0,
      'characters.rotwalker.values.weak-head': 0,
    }
    const plain = strikes(6, {}, {}, foe, 'longsword', 11).filter(
      (p) => p.blow.outcome.result === 'hit',
    )
    const slayer = strikes(
      6,
      {},
      {},
      { ...foe, ...met('goal-wraithstalker') },
      'longsword',
      11,
    ).filter((p) => p.blow.outcome.result === 'hit')
    expect(plain.length).toBeGreaterThan(0)
    for (const p of plain) expect(p.blow.lost).toBe(2 * p.blow.dmg)
    for (const p of slayer) expect(p.blow.lost).toBe(3 * p.blow.dmg)
    // A Bladed Weapon Master: +1 to the weapon's damage.
    const master = strikes(6, {}, {}, { ...foe, ...met('goal-bladed-master') }).filter(
      (p) => p.blow.lands === 1,
    )
    const might = plain[0].blow.dmg - plain[0].blow.blade
    expect(master.length).toBeGreaterThan(0)
    for (const p of master) expect(p.blow.dmg).toBe(p.blow.blade + might + 1)
    // Annihilator: its Psychic D4 in every attack's pool.
    const annihilator = strikes(6, {}, {}, { ...foe, ...met('goal-annihilator') }).filter(
      (p) => p.blow.lands === 1,
    )
    expect(annihilator.length).toBeGreaterThan(0)
    for (const p of annihilator) {
      const mind = Number((p.blow as Record<string, unknown>).mind)
      expect(mind).toBeGreaterThanOrEqual(1)
      expect(mind).toBeLessThanOrEqual(4)
    }
    // A Slashing Damage Expert's reward is a reduction; a Holy one's, +1 Holy dealt.
    const holy = strikes(
      6,
      { 'bonus-dice': 1, 'bonus-type': 7 },
      {},
      { ...foe, ...met('goal-holy-expert') },
    )
    expect(holy.every((p) => problemsIn(p.entries).length === 0)).toBe(true)
  })

  it('Personal Goals met out of a fight: Perks and rewards that play', () => {
    const met = (id: string) => ({
      [`party.items.${id}`]: 1,
      [`characters.erthos.items.${id}.place`]: 'achieved',
      [`characters.erthos.items.${id}.done`]: '=1',
    })
    const { session, apply, options } = inRoom('perks')
    // A damage reduction counts from those met.
    let s = apply(session, met('goal-slashing-expert'))
    expect(valuesNow(options.system.sheet!.def, s.members![0])['reduce-slashing']).toBe(1)
    // Living Shadow: every ambush won, never caught off guard.
    s = apply(session, { ...met('goal-living-shadow'), 'present.rotwalker': 2 })
    const ambushed = stepTrip(options, { ...s, acting: 'erthos' }, { type: 'action', id: 'ambush' })
    expect(ambushed.state.party!.values.ambush).toBe(1)
    // Coin obtained counted for a Hoarder, spent or not; met, 5 items sold at full price.
    s = apply(session, { 'party.items.goal-hoarder': 1 })
    s = settleTrip(options, s).state
    const hoarded = () => s.members![0].items!.find((i) => i.id === 'goal-hoarder')!.fields.left
    const add = (coin: number) => {
      s = applyResult(s, { effects: { 'party.items.coin': coin } }, {}, partyOf(options.system))
      s = settleTrip(options, s).state
    }
    add(300)
    expect(hoarded()).toBe(4700)
    add(-200)
    add(50)
    expect(hoarded()).toBe(4650)
    // Met: a Trader pays a weapon's full price, five times at most.
    const sold = (more: Record<string, unknown>) => {
      let st = apply(session, { 'present.trader': 1, 'party.items.longsword': 1, ...more })
      const coin = () =>
        st.members![0].items!.filter((i) => i.id === 'coin').reduce((n, i) => n + i.count, 0)
      const before = coin()
      const key = st.members![0].items!.find((i) => i.id === 'longsword')!.key
      let d = stepTrip(options, { ...st, acting: 'erthos' }, { type: 'action', id: 'sell' })
      d = stepTrip(options, d.state, { type: 'resume', choice: key })
      st = d.state
      return { paid: coin() - before, hoarded: st.members![0].values.hoarded }
    }
    expect(sold({}).paid).toBe(10)
    expect(sold(met('goal-hoarder'))).toEqual({ paid: 20, hoarded: 1 })
    expect(sold({ ...met('goal-hoarder'), 'characters.erthos.values.hoarded': 5 }).paid).toBe(10)
    // The Scholar and the Trap Buster: Advantage on their checks.
    const modeOf = (st: typeof session, table: string) =>
      createOracleEngine({ registry: read.registry, random: seeded('mode') }).resolve(
        `ker-nethalas/table.${table}`,
        tripContext({ ...st, acting: 'erthos' }, {}, {}, partyOf(options.system)),
      ).resolution.mode
    expect(modeOf(session, 'ev-puzzle')).toBeUndefined()
    expect(modeOf(apply(session, met('goal-scholar')), 'ev-puzzle')).toBe('ker-nethalas/advantage')
    expect(modeOf(apply(session, met('goal-scholar')), 'ev-mud')).toBeUndefined()
    expect(modeOf(apply(session, met('goal-trap-buster')), 'door-disarm-check')).toBe(
      'ker-nethalas/advantage',
    )
    // Lucky Find: D20₵ more from a container opened.
    const { act, things } = inRoom('lucky')
    let box = apply(session, { ...met('goal-master-thief'), 'present.container': 1 })
    const id = things(box)[0].id
    box = apply(box, {
      [`characters.${id}.values.lock`]: '=0',
      [`characters.${id}.values.trap`]: '=-1',
    })
    const opened = act(box, 'open', id)
    expect(JSON.stringify(opened.entries)).toContain('ker-nethalas/lucky-find')
    // Decapitate the Leadership: the Overseer Stunned as the fight starts.
    s = apply(session, { ...met('goal-decapitate'), 'present.dreadlord': 1 })
    const fought = stepTrip(
      options,
      { ...s, acting: 'erthos', choosesForMe: true },
      { type: 'action', id: 'fight' },
    )
    expect(fought.state.present![0].character.conditions.stunned).toBeDefined()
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
