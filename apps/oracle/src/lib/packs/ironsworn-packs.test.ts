import { createOracleEngine, formatDiagnostic, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import {
  applyResult,
  encounterView,
  meetDraft,
  newMember,
  partyOf,
  startTrip,
  stepTrip,
  travelSystems,
  tripAvailability,
  rollsAgain,
  stepRolls,
  type SessionState,
} from '@open-tabletop/session'
import {
  againOf,
  oracleOf,
  playAgain,
  playingWith,
  standing,
  withStep,
  type Playing,
} from '@open-tabletop/campaign'
import { applyCharacter, buildProblems, valuesNow } from '@open-tabletop/character-engine'
import { type TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { engineFiles } from '@open-tabletop/pack-ui'

/**
 * Ironsworn (CC BY 4.0) and Ironsworn, your world (CC BY-NC-SA 4.0), bundled open packs:
 * their rules played on trips, their oracles rolled, their English overlay walked.
 */
describe('Ironsworn', () => {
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
    /** Played as a host that keeps its steps plays it: each roll recorded. */
    playing?: Playing,
  ) => {
    const plain = options(seed)
    const opts = playing
      ? { ...plain, oracle: oracleOf(plain.oracle, playing), rolls: playing.rolls }
      : plain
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
      // +supply, the party's 5: the action die and 5, at most 10.
      expect(outcome(state, 'accion')).toBeGreaterThanOrEqual(6)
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
    // With no vow sworn there's nothing to mark: the move isn't taken.
    const none = stepTrip(options('none'), withKira(), { type: 'action', id: 'reach-milestone' })
    expect(
      none.entries.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'reach-milestone'),
    ).toBe(false)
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

  it('swears a second vow fresh, and forsakes the one chosen, not the last', () => {
    const s = sworn([{ rango: 1, progreso: 12 }])
    let { state } = play('second', s, 'swear-vow', {
      'swear-vow.rango': '2',
      'swear-vow.vinculo': 'no',
      'swear-vow.fallo': 'seguir',
      'tirada-dados.quemar': 'no',
    })
    expect(vowsOf(state).map(({ rango, progreso }) => [rango, progreso])).toEqual([
      [1, 12],
      [2, 0],
    ])
    const first = vowsOf(state)[0]!.key
    state = play('forsake-first', state, 'forsake-vow', {
      'forsake-vow.voto': first,
      'endure-stress.opcion': 'abrazar',
      'endure-stress.grave': 'choque',
      'tirada-dados.quemar': 'no',
    }).state
    expect(vowsOf(state).map(({ rango, progreso }) => [rango, progreso])).toEqual([[2, 0]])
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

  it('rerolls the dice picked of a move with an asset that says so, each roll once; Forge a Bond too', async () => {
    const vow = {
      'swear-vow.rango': '3',
      'swear-vow.vinculo': 'no',
      'swear-vow.fallo': 'seguir',
      'tirada-dados.quemar': 'no',
    }
    const rules = partyOf(system())
    const slayer = applyResult(
      withKira(),
      { effects: { 'characters.kira.items.matador-2': 1 } },
      {},
      rules,
    )
    expect(kira(slayer).items!.some((i) => i.id === 'matador-2')).toBe(true)
    const offered = (s: SessionState, since: number) =>
      rollsAgain({ system: system(), world: flat }, s, stepRolls(s, since))
    // Swearing a vow: the action die and both challenge dice, any of them picked.
    let playing = playingWith(undefined, undefined, seeded('reroll'))
    const sworn = play('reroll', slayer, 'swear-vow', vow, playing).state
    const offers = offered(sworn, slayer.nextEntry)
    expect(offers.map((o) => [o.action, o.who, o.chooses, o.roll.result.field])).toEqual([
      ['repetir-baza', 'kira', true, 'dado'],
      ['repetir-baza', 'kira', true, 'desafio1'],
      ['repetir-baza', 'kira', true, 'desafio2'],
    ])
    // Not another move, nor without the asset; Forge a Bond, for a vow fulfilled.
    const faced = play(
      'reroll',
      slayer,
      'face-danger',
      {
        'face-danger.stat': 'filo',
        'tirada-dados.quemar': 'no',
        'face-danger.coste': 'impulso',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      },
      playingWith(undefined, undefined, seeded('f')),
    ).state
    expect(offered(faced, slayer.nextEntry)).toEqual([])
    const plain = withKira()
    expect(
      offered(
        play('reroll', plain, 'swear-vow', vow, playingWith(undefined, undefined, seeded('p')))
          .state,
        plain.nextEntry,
      ),
    ).toEqual([])
    const bond = play(
      'reroll',
      plain,
      'forge-bond',
      {
        'forge-bond.premio': 'impulso',
        'forge-bond.piden': 'hacerlo',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
      },
      playingWith(undefined, undefined, seeded('b')),
    ).state
    expect(offered(bond, plain.nextEntry).map((o) => o.action)).toContain('vinculo-juramento')

    // Played again with the action die and the first challenge die picked: the second kept.
    playing = playingWith(undefined, undefined, seeded('again'))
    let trip = play('again', slayer, 'swear-vow', vow, playing).state
    const once = trip
    const steps = withStep([], standing(slayer, undefined, 0), standing(once, undefined, 0), {
      tape: playing.tape,
      play: () => void (trip = play('again', slayer, 'swear-vow', vow, current).state),
      again: [],
    })
    let current: Playing | undefined
    const [dado, d1, d2] = offered(once, slayer.nextEntry)
    const faces = (s: SessionState) => stepRolls(s, slayer.nextEntry).map((r) => r.result.total)
    const before = faces(once)
    let after = before
    for (let n = 0; n < 20 && after[0] === before[0] && after[1] === before[1]; n++) {
      const again = againOf(dado!, [
        { roll: dado!.roll.roll, dice: [0] },
        { roll: d1!.roll.roll, dice: [0] },
      ])
      expect(again.roll.with).toEqual([{ roll: d1!.roll.roll, dice: [0] }])
      await playAgain(steps[0]!, again, {
        putBack: async () => void (trip = slayer),
        playing: (p, go) => {
          current = p
          try {
            go()
          } finally {
            current = undefined
          }
        },
        step: (action) => void (trip = stepTrip(options('again'), trip, action).state),
        now: () => trip,
        base: seeded(`new${n}`),
      })
      after = faces(trip)
    }
    expect([after[0], after[1]]).not.toEqual([before[0], before[1]])
    expect(after[2]).toBe(before[2])
    // Each picked roll counts as rolled again: no asset offers them a second time.
    const told = trip.journal.findLast((e) => e.code === 'ROLLED_AGAIN')!
    expect(told.data).toMatchObject({ action: 'repetir-baza', also: [d1!.roll.roll] })
    const left = offered(trip, slayer.nextEntry).map((o) => o.roll.result.field)
    expect(left).toEqual(['desafio2'])
    void d2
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
  })

  it('enters the fray against someone new: asked against whom, made in place, its rank set', () => {
    // Nobody here: still open, and it asks whom, someone new allowed.
    const alone = withKira()
    expect(tripAvailability(options('x'), alone)['enter-fray']).toBeUndefined()
    let done = stepTrip(options('meet'), alone, { type: 'action', id: 'enter-fray' })
    expect(done.state.travel.waiting).toMatchObject({ ask: 'foe', choices: [], meet: true })
    // A dangerous foe, named on the book's names, made formidable and given notes.
    const rules = { ...partyOf(system()), nameFrom: () => 'Torgan' }
    const draft = meetDraft(done.state, rules, 'dangerous', 'seed')!
    expect(draft).toMatchObject({ name: 'Torgan', values: { rango: 2 } })
    done = stepTrip(options('meet'), done.state, {
      type: 'met',
      character: {
        ...draft,
        values: { ...draft.values, rango: 3 },
        texts: { notas: 'A raider chief with a grudge' },
      },
    })
    // On to the roll: how Kira enters.
    expect(done.state.travel.waiting).toMatchObject({ ask: 'stat' })
    expect(done.state.encounter).toBeDefined()
    expect(foeOf(done.state)).toMatchObject({
      name: 'Torgan',
      values: { rango: 3, dano: 3 },
      texts: { notas: 'A raider chief with a grudge' },
    })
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

  it('fights on a stage with no turns: entering the fray opens it, initiative is where you stand, the last foe out ends it', () => {
    // A seed where Kira enters with a strong hit, then strikes.
    let found = false
    for (let i = 0; i < 40 && !found; i++) {
      const answers = {
        'enter-fray.stat': 'corazon',
        'enter-fray.opcion': 'iniciativa',
        'strike.stat': 'hierro',
        'tirada-dados.quemar': 'no',
        'pay-the-price.como': 'obvio',
        'pay-the-price.coste': 'nada',
        'end-fight.coste': 'venganza',
      }
      let { state } = play(`stage-${i}`, facing('troublesome'), 'enter-fray', answers)
      if (outcome(state, 'r-refriega') !== 'fuerte') continue
      found = true
      // The fight goes on in no turns, Kira in control.
      expect(state.encounter).toMatchObject({ stage: 'acting', turnless: true })
      const view = encounterView(state)!
      expect(view.choosing).toBe(true)
      expect(view.fighters.find((f) => f.acting)?.id).toBe('kira')
      expect(kira(state).conditions.iniciativa).toBeDefined()
      expect(kira(state).conditions['sin-iniciativa']).toBeUndefined()
      // Travelling waits, any other move doesn't.
      const open = tripAvailability(options('x'), state)
      expect(open.travel).toBeDefined()
      expect(open['face-danger']).toBeUndefined()
      // Striking again and again until a miss or a weak hit hands the initiative over.
      for (let j = 0; j < 10 && kira(state).conditions.iniciativa; j++)
        state = play(`stage-${i}-${j}`, state, 'strike', answers).state
      if (!kira(state).conditions.iniciativa) {
        // The foe has it now: held by itself while the fight lasts.
        expect(kira(state).conditions['sin-iniciativa']).toBeDefined()
        expect(state.encounter?.stage).toBe('acting')
      }
      // Its track full: End the Fight until it's out, and with it the fight.
      const foe = foeOf(state)!.id
      state = applyResult(
        state,
        { effects: { [`characters.${foe}.values.progreso`]: '=40' } },
        {},
        partyOf(system()),
      )
      for (let j = 0; j < 10 && state.encounter; j++)
        state = play(`stage-end-${i}-${j}`, state, 'end-fight', answers).state
      expect(state.encounter).toBeUndefined()
      expect(foeOf(state)).toBeUndefined()
      // Out of the fight, nobody is said to be without initiative.
      expect(kira(state).conditions['sin-iniciativa']).toBeUndefined()
    }
    expect(found).toBe(true)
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

describe('Ironsworn, your world (CC BY-NC-SA, a pack of its own)', () => {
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

describe('Ironsworn in English', () => {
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
