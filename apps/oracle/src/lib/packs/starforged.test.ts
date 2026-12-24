import { createOracleEngine, formatDiagnostic, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import {
  applyResult,
  rollsAgain,
  stepRolls,
  newMember,
  partyOf,
  settleTrip,
  startTrip,
  stepTrip,
  travelSystems,
  meetDraft,
  sceneTracks,
  systemSheets,
  type SessionState,
} from '@open-tabletop/session'
import { entryEffects, oracleOf, playingWith, type Playing } from '@open-tabletop/campaign'
import { createWorld, initialWorld, worldFacts, type WorldState } from '@open-tabletop/world-engine'
import { defaultCalendar } from '@open-tabletop/time'
import { applyCharacter, buildProblems, valuesNow } from '@open-tabletop/character-engine'
import { type TravelWorld } from '@open-tabletop/travel-engine'
import { describe, expect, it } from 'vitest'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { engineFiles } from '@open-tabletop/pack-ui'

/**
 * Ironsworn: Starforged (its Reference Guide and asset cards, CC BY 4.0), built in the private
 * packs until it plays whole (then public, as Ironsworn): these skip where they aren't.
 */
const here = bundledPacks.some((p) => p.personal && p.root === 'starforged')

describe.skipIf(!here)('Starforged', () => {
  const { registry, diagnostics } = loadPacks(engineFiles(bundledPacks))
  const system = () => travelSystems(registry).systems.find((s) => s.id === 'starforged')!

  it('loads without problems', () => {
    const own = diagnostics.filter((d) => d.pack === 'starforged')
    expect(own.map(formatDiagnostic)).toEqual([])
    const problems = travelSystems(registry).problems.filter((d) => d.pack === 'starforged')
    expect(problems.map(formatDiagnostic)).toEqual([])
  })

  const flat: TravelWorld = {
    km: () => 10,
    place: (hex) => (+hex >= 0 && +hex < 10 ? { terrain: 'plains' } : null),
    neighbors: (hex) =>
      [String(Number(hex) - 1), String(Number(hex) + 1)].filter((h) => +h >= 0 && +h < 10),
    distance: (a, b) => Math.abs(Number(a) - Number(b)),
    connections: () => [],
  }

  it('makes a character as the book: 3, 2, 2, 1, 1 arranged, meters at +5, momentum +2, an epic background vow', () => {
    const sheet = system().sheet!.def
    expect(buildProblems(sheet, {}, {})).toEqual([{ code: 'ARRAY_LEFT', left: [3, 2, 2, 1, 1] }])
    const arranged = { filo: 3, corazon: 2, hierro: 2, sombra: 1, ingenio: 1 }
    expect(buildProblems(sheet, arranged, arranged)).toEqual([])
    const pc = newMember(partyOf(system()), { id: 'vex', values: arranged })
    expect(pc.values).toMatchObject({
      filo: 3,
      ingenio: 1,
      salud: 5,
      espiritu: 5,
      impulso: 2,
      'impulso-max': 10,
      reinicio: 2,
      experiencia: 0,
      'legado-misiones': 0,
    })
    const vow = pc.items!.find((i) => i.id === 'trasfondo')!
    expect(vow).toMatchObject({ place: 'votos', fields: { rango: 5, progreso: 0 } })
    const crew = system().partySheet!.def.values
    expect([crew.suministros.default, crew.integridad.default]).toEqual([5, 5])
  })

  it('lowers max momentum by one for each impact, and the reset to +1, then 0', () => {
    const sheet = system().sheet!.def
    let pc = newMember(partyOf(system()), { id: 'vex' })
    const mark = (effects: Record<string, string | number | boolean>) =>
      (pc = applyCharacter(sheet, pc, { type: 'change', effects }).state)
    mark({ 'values.impulso': 8 })
    expect(pc.values.impulso).toBe(10)
    mark({ 'conditions.herido': true })
    expect(valuesNow(sheet, pc)).toMatchObject({ 'impulso-max': 9, reinicio: 1, impulso: 9 })
    mark({ 'conditions.traumatizado': true, 'conditions.endeudado': true })
    expect(valuesNow(sheet, pc)).toMatchObject({ 'impulso-max': 7, reinicio: 0, impulso: 7 })
    mark({
      'conditions.herido': false,
      'conditions.traumatizado': false,
      'conditions.endeudado': false,
    })
    expect(valuesNow(sheet, pc)).toMatchObject({ 'impulso-max': 10, reinicio: 2 })
    mark({ 'values.impulso': -20 })
    expect(pc.values.impulso).toBe(-6)
  })

  it('earns experience as legacy boxes fill: 2 a box, 1 a box once a track is completed', () => {
    const sheet = system().sheet!.def
    let pc = newMember(partyOf(system()), { id: 'vex' })
    const mark = (effects: Record<string, string | number | boolean>) =>
      (pc = applyCharacter(sheet, pc, { type: 'change', effects }).state)
    // Three ticks: no box yet.
    mark({ 'values.legado-misiones': 3 })
    expect(pc.values.experiencia).toBe(0)
    // Two boxes of quests and one of discoveries.
    mark({ 'values.legado-misiones': 5, 'values.legado-descubrimientos': 4 })
    expect(pc.values).toMatchObject({ 'experiencia-ganada': 6, experiencia: 6 })
    // Spent on an asset.
    mark({ 'values.experiencia-gastada': 3 })
    expect(pc.values.experiencia).toBe(3)
    // Bonds filled whole (20) and cleared, then two boxes more at 1 each.
    mark({ 'values.legado-vinculos': '=0', 'values.completo-vinculos': 1 })
    expect(pc.values['experiencia-ganada']).toBe(26)
    mark({ 'values.legado-vinculos': 8 })
    expect(pc.values['experiencia-ganada']).toBe(28)
    // Written by nothing: it follows the tracks.
    mark({ 'values.experiencia': 50 })
    expect(pc.values.experiencia).toBe(25)
  })

  it("counts the starship's troubles as an impact of everyone aboard, and only aboard", () => {
    const opts = { system: system(), world: flat, locale: 'es' }
    const pc = newMember(partyOf(system()), { id: 'vex' })
    const { session } = startTrip({ system: system(), location: '0', members: [pc] })
    let s = applyResult(
      session,
      { effects: { 'party.conditions.maltrecha': true } },
      {},
      partyOf(system()),
    )
    s = settleTrip(opts, s).state
    const vex = () => s.members!.find((m) => m.id === 'vex')!
    expect(s.party?.conditions).toHaveProperty('maltrecha')
    // On foot, the ship's trouble isn't yours.
    expect(vex().conditions ?? {}).not.toHaveProperty('a-bordo-maltrecha')
    s = settleTrip(opts, { ...s, travel: { ...s.travel, mode: 'nave' } }).state
    expect(vex().conditions).toHaveProperty('a-bordo-maltrecha')
    expect(valuesNow(system().sheet!.def, vex())).toMatchObject({ 'impulso-max': 9, reinicio: 1 })
  })
  /** The texts a player reads, each in Spanish (the base) and in English (from the books). */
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

  it('every text of its rules, sheets and items is in English too', () => {
    const s = system()
    const missing = untranslated(
      {
        name: s.name,
        description: s.description,
        rules: s.rules,
        sheet: s.sheet?.def,
        partySheet: s.partySheet?.def,
        items: s.items,
      },
      'starforged',
      [],
    )
    expect(missing).toEqual([])
  })

  describe("the Reference Guide's oracles", () => {
    const engine = createOracleEngine({ registry, random: seeded('starforged-oracles') })
    const own = engine.list().filter((d) => d.id.startsWith('starforged/') && d.kind !== 'deck')
    const text = (id: string, context: Record<string, unknown> = {}, locale = 'es') =>
      engine.resolve(id, context, undefined, { locale }).resolution.text ?? ''

    it('roll every one, in Spanish and in English, nothing left unread', () => {
      expect(own.length).toBeGreaterThan(200)
      for (const def of own)
        for (const locale of ['es', 'en'])
          for (let i = 0; i < 20; i++) {
            const out = text(def.id, {}, locale)
            expect(out, `${def.id} ${locale}`).toBeTruthy()
            expect(out, `${def.id} ${locale}`).not.toMatch(/\{\{|undefined|NaN/)
          }
    })

    it('say every row in English: no Spanish of ours left in the overlay', () => {
      for (const def of own)
        for (let i = 0; i < 20; i++)
          expect(text(def.id, {}, 'en'), def.id).not.toMatch(
            /Tira dos veces|Acción \+|Descriptor \+ Enfoque|Primera zona|Población:|Quiere:/,
          )
    })

    it('roll a table again on its own rows that say so, two other rows', () => {
      let twice = 0
      for (let i = 0; i < 400 && twice < 5; i++) {
        const out = engine.resolve('starforged/creatures-encountered-behavior', {}).resolution
        if (out.entry !== 'r96') continue
        twice++
        expect(out.children).toHaveLength(2)
        expect(out.children[0]!.entry).not.toBe(out.children[1]!.entry)
        expect(out.text).toMatch(/^Tira dos veces: [^;]+; [^;]+$/)
      }
      expect(twice).toBe(5)
    })

    it("read the region where it matters: a settlement's population, a starship's mission", () => {
      const of = (region: string) =>
        engine.resolve('starforged/settlements-population', { region }).resolution.value.region
      expect(of('expanse')).toBe('expanse')
      // Rolled within a settlement, the region it was rolled for reaches its population.
      const many = Array.from({ length: 60 }, () =>
        text('starforged/settlement', { region: 'expanse' }),
      )
      // In the Expanse, few live anywhere: never tens of thousands (the book's 96-100 there).
      expect(many.filter((t) => t.includes('Decenas de miles')).length).toBeLessThan(10)
      expect(
        many.every((t) => /Población: (Pocos|Decenas|Cientos|Miles|Decenas de miles)\./.test(t)),
      ).toBe(true)
    })

    it("make a derelict whose first zone is one of what it was: a starship's or a settlement's", () => {
      const starship = [
        'Acceso',
        'Comunidad',
        'Ingeniería',
        'Vivienda',
        'Medicina',
        'Operaciones',
        'Producción',
        'Investigación',
      ]
      for (let i = 0; i < 30; i++) {
        const out = engine.resolve('starforged/derelict', {}).resolution
        const kind = out.value.kind
        expect(['starship', 'settlement']).toContain(kind)
        const zone = out.children.find((c) => c.source === 'starforged/derelicts-zones')!
        expect(zone.value.kind).toBe(kind)
        expect(starship.some((z) => out.text!.includes(`Primera zona: ${z}`))).toBe(true)
      }
    })

    it('name factions in Spanish with "of" agreeing with the word after it', () => {
      const names = Array.from({ length: 200 }, () => text('starforged/factions-name-template'))
      expect(names.some((n) => /\b(del|de la|de los|de las) /.test(n))).toBe(true)
      // Never a masculine "del" before a word of the feminine list, nor the other way round.
      expect(
        names.filter((n) =>
          /del (Alianza|Liga|Orden|Unión|Corte)\b|de la (Pacto|Consejo|Imperio)\b|de los (Espadas|Sombras|Llamas)\b/.test(
            n,
          ),
        ),
      ).toEqual([])
      expect(names.every((n) => !n.includes('{{'))).toBe(true)
      const english = Array.from({ length: 50 }, () =>
        text('starforged/factions-name-template', {}, 'en'),
      )
      expect(english.some((n) => / of the /.test(n))).toBe(true)
    })

    it('give a vital world as many biomes as its diversity says', () => {
      for (let i = 0; i < 40; i++) {
        const out = engine.resolve('starforged/planets-vital-diversity', {}).resolution
        const n = { r1: 2, r21: 3, r71: 4, r91: 5 }[out.entry as 'r1']
        expect(out.text!.split(': ').slice(1).join(': ').split(', ')).toHaveLength(n)
      }
    })
  })
  describe('its moves (step 3: the action roll and the moves that need no track)', () => {
    /** The campaign's world the trip is played in (its clocks), when a test gives one. */
    let campaignWorld: WorldState | undefined
    const options = (seed: string) => ({
      system: system(),
      world: flat,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'es',
      ...(campaignWorld && { facts: worldFacts(campaignWorld, defaultCalendar) }),
    })
    /** A trip with Vex acting (Edge 3, Heart 2, Iron 2, Shadow 1, Wits 1), Rho beside her. */
    const crew = (values: Record<string, number> = {}, party: Record<string, unknown> = {}) => {
      const vex = newMember(partyOf(system()), {
        id: 'vex',
        values: { filo: 3, corazon: 2, hierro: 2, sombra: 1, ingenio: 1, ...values },
      })
      const rho = newMember(partyOf(system()), {
        id: 'rho',
        values: { filo: 1, corazon: 1, hierro: 3, sombra: 2, ingenio: 2 },
      })
      const { session } = startTrip({ system: system(), location: '0', members: [vex, rho] })
      const s = Object.keys(party).length
        ? applyResult(session, { effects: party as never }, {}, partyOf(system()))
        : session
      return { ...s, acting: 'vex' } as SessionState
    }
    const who = (s: SessionState, id = 'vex') => s.members!.find((m) => m.id === id)!
    /** Takes a move and answers what it asks by `action.param` (else its first choice). */
    const play = (
      seed: string,
      state: SessionState,
      id: string,
      /** Several, for a question that chooses several (`most:`). */
      answers: Record<string, string | string[]> = {},
      /** Played as a host that keeps its steps plays it: each roll recorded. */
      playing?: Playing,
    ) => {
      const plain = options(seed)
      const opts = playing
        ? { ...plain, oracle: oracleOf(plain.oracle, playing), rolls: playing.rolls }
        : plain
      let done = stepTrip(opts, state, { type: 'action', id })
      const asked: string[] = []
      const offered: Record<string, unknown[]> = {}
      const entries = [...done.entries]
      for (let i = 0; i < 40 && done.state.travel.waiting; i++) {
        const w = done.state.travel.waiting
        const key = `${w.action}.${w.ask ?? 'pause'}`
        asked.push(key)
        offered[key] = [...(w.choices ?? [])]
        // Whether to resist, or trade momentum, only when the test says so.
        const no = /\.(resistir|cambiar|usar|quemar|probar)$/.test(key) ? 'no' : undefined
        const choice = w.ask ? (answers[key] ?? w.choices?.[0] ?? no) : undefined
        if (w.ask && choice === undefined) throw new Error(`no answer for ${key}`)
        done = stepTrip(opts, done.state, { type: 'resume', ...(choice && { choice }) })
        entries.push(...done.entries)
      }
      expect(done.state.travel.waiting).toBeUndefined()
      return { state: done.state, asked, offered, entries }
    }
    const today = (s: SessionState, key: string) =>
      (s.travel.today as Record<string, unknown> | undefined)?.[key] ??
      (s.travel.yesterday as Record<string, unknown> | undefined)?.[key]
    const noBurn = { 'tirada-dados.quemar': 'no' }
    const price = { 'pay-the-price.como': 'obvio', 'pay-the-price.coste': 'nada' }

    it('faces danger: +1 momentum on a strong hit, a suffer move (-1) on a weak one, the price on a miss', () => {
      const seen = new Set<string>()
      for (let i = 0; i < 40; i++) {
        const { state, asked } = play(`danger-${i}`, crew(), 'face-danger', {
          'face-danger.stat': 'filo',
          'sufrir.cual': 'impulso',
          ...noBurn,
          ...price,
        })
        const r = today(state, 'r-peligro') as string
        seen.add(r)
        // Edge 3 and the action die, Ironsworn's roll read the same.
        expect(today(state, 'accion')).toBeGreaterThanOrEqual(4)
        expect(today(state, 'accion')).toBeLessThanOrEqual(9)
        const momentum = who(state).values.impulso
        if (r === 'fuerte') expect(momentum).toBe(3)
        if (r === 'debil') {
          expect(asked).toContain('sufrir.cual')
          expect(momentum).toBe(1)
        }
        if (r === 'fallo') expect(asked).toContain('pay-the-price.como')
      }
      expect([...seen].sort()).toEqual(['debil', 'fallo', 'fuerte'])
    })

    it('secures an advantage for an ally: both on a strong hit, theirs; one chosen on a weak hit', () => {
      const seen = new Set<string>()
      for (let i = 0; i < 30; i++) {
        const { state } = play(`advantage-${i}`, crew(), 'secure-advantage', {
          'secure-advantage.para': 'rho',
          'secure-advantage.stat': 'filo',
          'secure-advantage.opcion': 'mas',
          ...noBurn,
          ...price,
        })
        const r = today(state, 'r-ventaja') as string
        seen.add(r)
        const rho = who(state, 'rho').values
        if (r === 'fuerte') expect([rho.impulso, rho.mas]).toEqual([4, 1])
        if (r === 'debil') expect([rho.impulso, rho.mas]).toEqual([2, 1])
        expect(who(state).values.mas).toBe(0)
      }
      expect(seen).toContain('fuerte')
    })

    it('spends +1 on the next move as it rolls', () => {
      const { state } = play('forward', crew({ mas: 1 }), 'gather-information', {
        ...noBurn,
        ...price,
      })
      expect(who(state).values.mas).toBe(0)
      // Wits 1 and the +1: at least 3.
      expect(today(state, 'accion')).toBeGreaterThanOrEqual(3)
    })

    it('checks its gear with the crew’s supply as the stat', () => {
      const { state } = play('gear', crew(), 'check-gear', { ...noBurn, ...price })
      // Supply 5: at least 6 (10 at most).
      expect(today(state, 'accion')).toBeGreaterThanOrEqual(6)
    })

    it('endures harm: past health it loses momentum; at 0 it rolls unasked and a miss marks wounded', () => {
      let marked = 0
      for (let i = 0; i < 40; i++) {
        const { state, asked } = play(`harm-${i}`, crew({ salud: 1 }), 'endure-harm', {
          'endure-harm.dano': '3',
          'endure-harm.opcion': 'abrazar',
          'endure-harm.peor': 'impulso',
          'endure-harm.grave': 'herido',
          ...noBurn,
        })
        const vex = who(state)
        expect(vex.values.salud, asked.join()).toBe(0)
        expect(asked, asked.join()).not.toContain('endure-harm.resistir')
        const r = today(state, 'r-dano')
        // 2 of harm past health off momentum (+2 → 0), then the outcome's.
        if (r === 'fuerte') expect(vex.values.impulso).toBe(1)
        if (r === 'debil') expect(vex.values.impulso).toBe(0)
        if (r === 'fallo') {
          expect(vex.values.impulso).toBe(-2)
          expect(vex.conditions.herido).toBeDefined()
          marked++
        }
      }
      expect(marked).toBeGreaterThan(0)
    })

    it('endures harm without rolling when health is left and you don’t resist', () => {
      const { state, asked } = play('harm-light', crew(), 'endure-harm', {
        'endure-harm.dano': '2',
        'endure-harm.resistir': 'no',
      })
      expect(who(state).values.salud).toBe(3)
      expect(asked).toEqual(['endure-harm.dano', 'endure-harm.resistir'])
      expect(today(state, 'r-dano')).toBe('ninguno')
    })

    it('endures stress at 0 spirit: the table on a miss, Face Desolation when it says so', () => {
      let tabled = 0
      for (let i = 0; i < 60; i++) {
        const { state, entries } = play(`stress-${i}`, crew({ espiritu: 0 }), 'endure-stress', {
          'endure-stress.estres': '1',
          'endure-stress.peor': 'espiritu',
          'endure-stress.grave': 'tabla',
          'face-desolation.eleccion': 'vision',
          ...noBurn,
        })
        if (today(state, 'r-estres') !== 'fallo') continue
        tabled++
        expect(entries.some((e) => e.data?.table === 'starforged/endure-stress')).toBe(true)
        if (today(state, 'grave') === 'desolacion')
          expect(today(state, 'r-desolacion')).toBeDefined()
      }
      expect(tabled).toBeGreaterThan(0)
    })

    it('loses momentum at -6 another way: the cost of another suffer move, straight', () => {
      const { state, asked } = play('setback', crew({ impulso: -6 }), 'lose-momentum', {
        'lose-momentum.cuanto': '2',
        'lose-momentum.cambio': 'salud',
      })
      expect(asked).toContain('lose-momentum.cambio')
      expect(who(state).values).toMatchObject({ impulso: -6, salud: 3 })
      // Above -6, momentum alone.
      const plain = play('setback-2', crew(), 'lose-momentum', { 'lose-momentum.cuanto': '3' })
      expect(plain.asked).toEqual(['lose-momentum.cuanto'])
      expect(who(plain.state).values.impulso).toBe(-1)
    })

    it('withstands damage on the starship: +integrity rolled at 0, battered on a miss', () => {
      let battered = 0
      for (let i = 0; i < 40; i++) {
        const s = crew({}, { 'party.values.integridad': '=1' })
        const { state } = play(`ship-${i}`, s, 'withstand-damage', {
          'withstand-damage.dano': '2',
          'withstand-damage.opcion': 'aguantar',
          'withstand-damage.peor': 'impulso',
          'withstand-damage.grave': 'maltrecha',
          ...noBurn,
        })
        expect(state.party?.values?.integridad).toBe(0)
        // Integrity 0: the action die alone.
        expect(today(state, 'accion')).toBeLessThanOrEqual(6)
        if (today(state, 'r-nave') === 'fallo') {
          expect(state.party?.conditions).toHaveProperty('maltrecha')
          battered++
        }
      }
      expect(battered).toBeGreaterThan(0)
    })

    it('sacrifices resources to 0: everyone unprepared; Resupply clears it for all', () => {
      let s = crew({}, { 'party.values.suministros': '=1' })
      s = play('supply', s, 'sacrifice-resources', { 'sacrifice-resources.cuanto': '1' }).state
      expect(s.party?.values?.suministros).toBe(0)
      expect(who(s).conditions.desprovisto).toBeDefined()
      expect(who(s, 'rho').conditions.desprovisto).toBeDefined()
      // Unprepared, a loss is paid with another suffer move.
      const again = play('supply-2', s, 'sacrifice-resources', {
        'sacrifice-resources.cuanto': '2',
        'sacrifice-resources.cambio': 'impulso',
      })
      expect(who(again.state).values.impulso).toBe(0)
      let cleared = 0
      for (let i = 0; i < 20; i++) {
        const { state } = play(`resupply-${i}`, s, 'resupply', {
          'resupply.stat': 'corazon',
          'resupply.opcion': 'suministros',
          ...noBurn,
          ...price,
        })
        if (today(state, 'r-reabastecer') === 'fallo') continue
        cleared++
        expect(state.party?.values?.suministros).toBe(1)
        expect(who(state).conditions.desprovisto).toBeUndefined()
        expect(who(state, 'rho').conditions.desprovisto).toBeUndefined()
      }
      expect(cleared).toBeGreaterThan(0)
    })

    it('heals: yourself with the lower of iron and wits; wounded cleared and +2, else +3', () => {
      const asked = new Set<string>()
      for (let i = 0; i < 20; i++) {
        const s = applyResult(
          crew({ salud: 1 }),
          { effects: { 'characters.vex.conditions.herido': true } },
          {},
          partyOf(system()),
        )
        const done = play(`heal-${i}`, s, 'heal', {
          'heal.quien': 'vex',
          'heal.como': 'propias',
          'heal.coste': 'impulso',
          ...noBurn,
          ...price,
        })
        done.asked.forEach((a) => asked.add(a))
        // Wits 1 is the lower: at most 7.
        expect(today(done.state, 'accion')).toBeLessThanOrEqual(7)
        if (today(done.state, 'r-curar') !== 'fallo') {
          expect(who(done.state).conditions.herido).toBeUndefined()
          expect(who(done.state).values.salud).toBe(3)
        }
      }
      // Rho's care is wits: "provide care" is all there is for another, unasked.
      const care = play('care', crew({}, {}), 'heal', {
        'heal.quien': 'rho',
        'heal.coste': 'impulso',
        ...noBurn,
        ...price,
      })
      expect(care.asked).not.toContain('heal.como')
      expect(care.asked).not.toContain('heal.stat')
      expect(today(care.state, 'r-curar')).toBeDefined()
    })

    it('repairs at a facility: points by the hit, battered cleared, integrity raised', () => {
      let repaired = 0
      for (let i = 0; i < 30; i++) {
        const s = crew({}, { 'party.values.integridad': '=1', 'party.conditions.maltrecha': true })
        const { state, asked } = play(`repair-${i}`, s, 'repair', {
          'repair.stat': 'ingenio',
          'repair.donde': 'instalacion',
          'repair.extra': '0',
          'repair.maltrecha': 'si',
          'repair.integridad': '1',
          ...noBurn,
          ...price,
        })
        const r = today(state, 'r-reparar')
        if (r === 'fallo') continue
        repaired++
        expect(state.party?.conditions ?? {}).not.toHaveProperty('maltrecha')
        // 5 points (3 on a weak hit): 2 for battered, 1 for integrity; the rest discarded.
        expect(
          state.party?.values?.integridad,
          `${r} ${asked.join()} ${today(state, 'puntos')}`,
        ).toBe(2)
      }
      expect(repaired).toBeGreaterThan(0)
    })

    it('sojourns: on a strong hit two recover moves without rolling, Hearten +1 more', () => {
      let refuge = 0
      for (let i = 0; i < 30; i++) {
        const { state, asked } = play(`sojourn-${i}`, crew({ espiritu: 1 }), 'sojourn', {
          'sojourn-recover.uno': 'hearten',
          'sojourn-recover.dos': 'heal',
          'heal.quien': 'vex',
          'sojourn.fallo': 'precio',
          ...noBurn,
          ...price,
        })
        if (today(state, 'r-estancia') !== 'fuerte') continue
        refuge++
        // +2 spirit, +1 more on a sojourn; heal +3 (health 5 at most), neither rolled.
        expect(who(state).values.espiritu).toBe(4)
        expect(asked).not.toContain('heal.como')
        expect(today(state, 'r-relajarse')).toBe('fuerte')
      }
      expect(refuge).toBeGreaterThan(0)
    })

    it('overcomes destruction against the bonds legacy (10 once completed): indebted unless strong, a whole starship', () => {
      for (let i = 0; i < 10; i++) {
        const s = crew(
          { 'completo-vinculos': 1 },
          { 'party.values.integridad': '=0', 'party.conditions.maldita': true },
        )
        const { state } = play(`destroyed-${i}`, s, 'overcome-destruction')
        expect(today(state, 'accion')).toBe(10)
        const r = today(state, 'r-destruccion')
        if (r === 'fuerte') expect(who(state).conditions.endeudado).toBeUndefined()
        else expect(who(state).conditions.endeudado).toBeDefined()
        expect(state.party?.values?.integridad).toBe(5)
        expect(state.party?.conditions ?? {}).not.toHaveProperty('maldita')
      }
    })

    it('faces death: dead on a miss, doomed on a weak hit with a quest', () => {
      const seen = new Set<string>()
      for (let i = 0; i < 30; i++) {
        const { state } = play(`death-${i}`, crew(), 'face-death', {
          'face-death.eleccion': 'mision',
          ...noBurn,
        })
        const r = today(state, 'r-muerte') as string
        seen.add(r)
        if (r === 'fallo') expect(who(state).conditions.muerto).toBeDefined()
        if (r === 'debil') expect(who(state).conditions.condenado).toBeDefined()
      }
      expect(seen.size).toBeGreaterThan(1)
    })

    it('begins a session: a vignette rolled and everyone +1 momentum; takes a break with +1 for an ally', () => {
      const begun = play('begin', crew(), 'begin-session', { 'begin-session.foco': 'si' })
      expect(begun.entries.some((e) => e.data?.table === 'starforged/begin-session')).toBe(true)
      expect([who(begun.state).values.impulso, who(begun.state, 'rho').values.impulso]).toEqual([
        3, 3,
      ])
      const rest = play('break', crew(), 'take-break', {
        'take-break.opcion': 'seguir',
        'take-break.para': 'rho',
      })
      expect(who(rest.state, 'rho').values.mas).toBe(1)
      const ended = play('stop', crew(), 'take-break', {
        'take-break.opcion': 'parar',
        'end-session.foco': 'si',
      })
      expect(who(ended.state).values.impulso).toBe(3)
    })

    it('pays the price from its own table, then a suffer move of the size chosen', () => {
      const { state, entries } = play('price', crew(), 'pay-the-price', {
        'pay-the-price.como': 'tabla',
        'pay-the-price.coste': 'sufrir',
        'pay-the-price.cuanto': '2',
        'sufrir.cual': 'suministros',
      })
      expect(entries.some((e) => e.data?.table === 'starforged/pay-the-price')).toBe(true)
      expect(state.party?.values?.suministros).toBe(3)
    })

    describe('quests and legacy (step 4)', () => {
      /** Vex with a vow of that rank and progress, beside her background vow. */
      const sworn = (rango: number, progreso: number, values: Record<string, number> = {}) => {
        const s = crew(values)
        const vex = who(s)
        const items = [
          ...(vex.items ?? []),
          { id: 'voto', key: 'voto', count: 1, place: 'votos', fields: { rango, progreso } },
        ]
        return {
          ...s,
          members: s.members!.map((m) => (m.id === 'vex' ? { ...m, items } : m)),
        } as SessionState
      }
      const vow = (s: SessionState) => who(s).items?.find((i) => i.key === 'voto')

      it('swears a vow: a card of its rank, +heart +2 with a bond, momentum by the hit', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 30; i++) {
          const { state } = play(`swear-${i}`, crew(), 'swear-vow', {
            'swear-vow.rango': '3',
            'swear-vow.a-quien': 'vinculo',
            ...noBurn,
          })
          const r = today(state, 'r-juramento') as string
          seen.add(r)
          expect(vow(state)?.fields).toMatchObject({ rango: 3, progreso: 0 })
          // Heart 2, the bond's +2 and the die.
          expect(today(state, 'accion')).toBeGreaterThanOrEqual(5)
          expect(who(state).values.impulso).toBe({ fuerte: 4, debil: 3, fallo: 2 }[r])
        }
        expect(seen.size).toBe(3)
      })

      it('reaches a milestone: 3 boxes troublesome, 1 formidable, 1 tick on the epic background vow', () => {
        const ticks = (rango: number) => {
          const { state } = play(`mile-${rango}`, sworn(rango, 0), 'reach-milestone', {
            'reach-milestone.voto': 'voto',
          })
          return vow(state)!.fields!.progreso
        }
        expect([1, 2, 3, 4, 5].map(ticks)).toEqual([12, 8, 4, 2, 1])
        const { state } = play('mile-bg', crew(), 'reach-milestone', {
          'reach-milestone.voto': 'trasfondo',
        })
        expect(who(state).items!.find((i) => i.id === 'trasfondo')!.fields!.progreso).toBe(1)
      })

      it('fulfills a vow: its reward on the quests legacy for her and an ally who shared it, a rank lower on a weak hit', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 30; i++) {
          // Extreme, five boxes filled.
          const { state } = play(`fulfill-${i}`, sworn(4, 20), 'fulfill-vow', {
            'fulfill-vow.voto': 'voto',
            'fulfill-vow.aliados': 'rho',
            'fulfill-vow.arreglar': 'no',
            'fulfill-vow.fallo': 'recomprometerse',
          })
          const r = today(state, 'r-cumplir') as string
          seen.add(r)
          expect(today(state, 'accion')).toBe(5)
          const mine = who(state).values['legado-misiones']
          if (r === 'fuerte') {
            expect(vow(state)).toBeUndefined()
            expect([mine, who(state, 'rho').values['legado-misiones']]).toEqual([8, 8])
            expect(who(state).values.experiencia).toBe(4)
          }
          if (r === 'debil') {
            expect(vow(state)).toBeUndefined()
            expect([mine, who(state, 'rho').values['legado-misiones']]).toEqual([4, 4])
          }
          if (r === 'fallo') {
            // Recommitted: the lowest challenge die's boxes cleared, the rank up to epic.
            const borrar = today(state, 'borrar') as number
            expect(vow(state)!.fields).toEqual({ rango: 5, progreso: Math.max(20 - 4 * borrar, 0) })
            expect(mine).toBe(0)
          }
        }
        expect(seen.size).toBe(3)
      })

      it('fulfills on a weak hit swearing to set things right: the whole reward, and a new vow', () => {
        for (let i = 0; i < 40; i++) {
          const { state } = play(`right-${i}`, sworn(3, 24), 'fulfill-vow', {
            'fulfill-vow.voto': 'voto',
            'fulfill-vow.arreglar': 'si',
            'fulfill-vow.fallo': 'renunciar',
            'forsake-vow.estres': 'no',
            'swear-vow.rango': '2',
            'swear-vow.a-quien': 'nadie',
            ...noBurn,
          })
          if (today(state, 'r-cumplir') !== 'debil') continue
          expect(who(state).values['legado-misiones']).toBe(4)
          expect(vow(state)?.fields).toMatchObject({ rango: 2, progreso: 0 })
          return
        }
        throw new Error('no weak hit')
      })

      it('forsakes a vow: cleared, and Endure Stress of the size chosen', () => {
        const { state, asked } = play('forsake', sworn(2, 8), 'forsake-vow', {
          'forsake-vow.voto': 'voto',
          'forsake-vow.estres': '2',
        })
        expect(vow(state)).toBeUndefined()
        expect(asked).toContain('endure-stress.resistir')
        expect(who(state).values.espiritu).toBe(3)
      })

      it('clears a full legacy track, the ticks past it kept: by a reward, or filled by hand', () => {
        // Epic, fulfilled: 12 ticks on 36, the track cleared with 8 left, 20 + 2 experience.
        for (let i = 0; i < 30; i++) {
          const { state } = play(
            `full-${i}`,
            sworn(5, 40, { 'legado-misiones': 36 }),
            'fulfill-vow',
            {
              'fulfill-vow.voto': 'voto',
              'fulfill-vow.arreglar': 'si',
              'swear-vow.rango': '1',
              'swear-vow.a-quien': 'nadie',
              ...noBurn,
            },
          )
          if (today(state, 'r-cumplir') !== 'fuerte') continue
          expect(who(state).values).toMatchObject({
            'legado-misiones': 8,
            'completo-misiones': 1,
            'experiencia-ganada': 22,
          })
          break
        }
        // An ally's track filled by hand: cleared as it fills.
        const s = applyResult(
          crew(),
          { effects: { 'characters.rho.values.legado-vinculos': 40 } },
          {},
          partyOf(system()),
        )
        const settled = settleTrip(options('hand'), s).state
        expect(who(settled, 'rho').values).toMatchObject({
          'legado-vinculos': 0,
          'completo-vinculos': 1,
          'experiencia-ganada': 20,
        })
      })

      it('advances: 3 experience for a new asset, 2 for an upgrade; only what can be paid', () => {
        const rich = crew({ 'legado-descubrimientos': 12 })
        expect(who(rich).values.experiencia).toBe(6)
        const bought = play('buy', rich, 'advance', {
          'advance.que': 'nueva',
          'advance.tipo': 'senda',
          'advance.baza': 'as',
        })
        expect(who(bought.state).values.experiencia).toBe(3)
        expect(who(bought.state).items!.some((i) => i.id === 'as')).toBe(true)
        // Paths held aren't offered again.
        expect(bought.offered['advance.baza']).not.toContain('navegante')
        const poor = crew({ 'legado-descubrimientos': 4 })
        const { state, asked, offered } = play('upgrade', poor, 'advance', {
          'advance.tipo': 'senda',
          'advance.capacidad': 'navegante-2',
        })
        // Only the upgrade can be paid: not asked; only abilities of the paths held.
        expect(asked).not.toContain('advance.que')
        expect(offered['advance.capacidad']).toEqual([
          'manitas-2',
          'manitas-3',
          'navegante-2',
          'navegante-3',
        ])
        expect(who(state).values.experiencia).toBe(0)
        expect(who(state).items!.some((i) => i.id === 'navegante-2')).toBe(true)
      })

      it('continues a legacy: a progress roll against each of the three tracks', () => {
        const { state, entries } = play(
          'legacy',
          crew({ 'legado-misiones': 20, 'completo-vinculos': 1 }),
          'continue-legacy',
        )
        expect(entries.filter((e) => e.data?.table === 'starforged/legacy-roll').length).toBe(3)
        for (const t of ['misiones', 'vinculos', 'descubrimientos'])
          expect(['fuerte', 'debil', 'fallo']).toContain(today(state, `r-legado-${t}`))
      })
    })

    describe('exploration (step 5)', () => {
      /** The crew with an expedition of that rank and progress, bound for cell 9. */
      const bound = (rango = 0, expedicion = 0, values: Record<string, number> = {}) => {
        const s = crew(
          values,
          rango
            ? {
                'party.values.rango-expedicion': `=${rango}`,
                'party.values.expedicion': `=${expedicion}`,
              }
            : {},
        )
        return {
          ...stepTrip(options('to-9'), s, { type: 'setDestination', place: '9' }).state,
          acting: 'vex',
        } as SessionState
      }
      const expedition = (s: SessionState) => [
        s.party?.values?.['rango-expedicion'],
        s.party?.values?.expedicion,
      ]

      it('undertakes an expedition: its rank once, a waypoint marks progress and moves the party as far along its route', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state, asked } = play(`expedition-${i}`, bound(), 'undertake-expedition', {
            'undertake-expedition.rango': '1',
            'undertake-expedition.enfoque': 'filo',
            'undertake-expedition.coste': 'uno',
            'sufrir.cual': 'suministros',
            ...noBurn,
            ...price,
          })
          expect(asked.slice(0, 2)).toEqual([
            'undertake-expedition.rango',
            'undertake-expedition.enfoque',
          ])
          const r = today(state, 'r-expedicion') as string
          seen.add(r)
          // Edge 3 and the die.
          expect(today(state, 'accion')).toBeGreaterThanOrEqual(4)
          if (r === 'fallo') {
            expect(expedition(state)).toEqual([1, 0])
            expect(state.travel.location).toBe('0')
          } else {
            // Troublesome: three boxes; nine cells left, three of every ten boxes: 3 cells.
            expect(expedition(state)).toEqual([1, 12])
            expect(state.travel.location).toBe('3')
            expect(state.party?.values?.suministros).toBe(r === 'debil' ? 3 : 5)
          }
        }
        expect(seen.size).toBe(3)
        // Under way, the rank isn't asked again: a formidable one marks a box.
        const on = play('on', bound(3, 8), 'undertake-expedition', {
          'undertake-expedition.enfoque': 'ingenio',
          'undertake-expedition.coste': 'peligro',
          ...noBurn,
          ...price,
        })
        expect(on.asked).not.toContain('undertake-expedition.rango')
        if (today(on.state, 'r-expedicion') !== 'fallo')
          expect(expedition(on.state)).toEqual([3, 12])
      })

      it('costs two suffer moves of -1 on a weak hit when chosen so', () => {
        for (let i = 0; i < 60; i++) {
          const { state, asked } = play(`two-${i}`, bound(2), 'undertake-expedition', {
            'undertake-expedition.enfoque': 'filo',
            'undertake-expedition.coste': 'dos',
            'sufrir.cual': 'suministros',
            ...noBurn,
            ...price,
          })
          if (today(state, 'r-expedicion') !== 'debil') continue
          expect(asked.filter((a) => a === 'sufrir.cual')).toHaveLength(2)
          expect(state.party?.values?.suministros).toBe(3)
          return
        }
        throw new Error('no weak hit')
      })

      it('explores a waypoint: an opportunity or progress, a discovery on a strong hit with a match, chaos on a miss with one', () => {
        const seen = new Set<string>()
        let discovered = 0
        let chaos = 0
        for (let i = 0; i < 300; i++) {
          const { state, entries } = play(`waypoint-${i}`, bound(2, 4), 'explore-waypoint', {
            'explore-waypoint.descubrir': 'si',
            'explore-waypoint.opcion': 'progreso',
            'explore-waypoint.caos': 'si',
            'make-discovery.como': 'tirar',
            'make-discovery.aliados': 'rho',
            'confront-chaos.como': 'tirar',
            'confront-chaos.aspectos': '2',
            'confront-chaos.aliados': 'rho',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-punto') as string
          const match = today(state, 'coincidencia') === true
          seen.add(r)
          const legacy = [
            who(state).values['legado-descubrimientos'],
            who(state, 'rho').values['legado-descubrimientos'],
          ]
          if (r === 'fuerte' && match) {
            discovered++
            expect(entries.some((e) => e.data?.table === 'starforged/make-discovery')).toBe(true)
            expect(legacy).toEqual([2, 2])
            expect(expedition(state)).toEqual([2, 4])
          } else if (r === 'fuerte') {
            // Dangerous: two boxes, and on along the route.
            expect(expedition(state)).toEqual([2, 12])
            expect(Number(state.travel.location)).toBeGreaterThan(0)
          }
          if (r === 'debil') expect(who(state).values.impulso).toBe(3)
          if (r === 'fallo' && match) {
            chaos++
            expect(
              entries.filter((e) => e.data?.table === 'starforged/confront-chaos'),
            ).toHaveLength(2)
            expect(legacy).toEqual([2, 2])
          }
        }
        expect(seen.size).toBe(3)
        expect(discovered).toBeGreaterThan(0)
        expect(chaos).toBeGreaterThan(0)
      })

      it('finishes an expedition: there and its reward on the discoveries legacy for her and an ally on a hit, one rank lower on a weak one', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          // Extreme, five boxes filled.
          const { state, asked } = play(`finish-${i}`, bound(4, 20), 'finish-expedition', {
            'finish-expedition.aliados': 'rho',
            'finish-expedition.fallo': 'volver',
          })
          expect(asked).not.toContain('tirada-dados.quemar')
          expect(today(state, 'accion')).toBe(5)
          const r = today(state, 'r-terminar') as string
          seen.add(r)
          const legacy = [
            who(state).values['legado-descubrimientos'],
            who(state, 'rho').values['legado-descubrimientos'],
          ]
          if (r !== 'fallo') {
            expect(state.travel.location).toBe('9')
            expect(expedition(state)).toEqual([0, 0])
            expect(legacy).toEqual(r === 'fuerte' ? [8, 8] : [4, 4])
          } else {
            const borrar = today(state, 'borrar') as number
            expect(expedition(state)).toEqual([5, Math.max(20 - 4 * borrar, 0)])
            expect(legacy).toEqual([0, 0])
            expect(state.travel.location).toBe('0')
          }
        }
        expect(seen.size).toBe(3)
        // Troublesome, on a weak hit: no reward at all.
        for (let i = 0; i < 60; i++) {
          const { state } = play(`small-${i}`, bound(1, 20), 'finish-expedition', {
            'finish-expedition.fallo': 'abandonar',
            ...price,
          })
          if (today(state, 'r-terminar') !== 'debil') continue
          expect(who(state).values['legado-descubrimientos']).toBe(0)
          return
        }
        throw new Error('no weak hit')
      })

      it('sets a course on a known route: +supply, there on a hit, and on a miss only once the obstacle is overcome', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state } = play(`course-${i}`, bound(0, 0), 'set-course', {
            'set-course.coste': 'complicacion',
            'set-course.superas': i % 2 ? 'si' : 'no',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-ruta') as string
          seen.add(r)
          // Supply 5 and the die.
          expect(today(state, 'accion')).toBeGreaterThanOrEqual(6)
          if (r === 'fuerte') expect(who(state).values.impulso).toBe(3)
          const there = r !== 'fallo' || i % 2 === 1
          expect(state.travel.location).toBe(there ? '9' : '0')
        }
        expect(seen.size).toBe(3)
      })
    })

    describe('connections (step 6)', () => {
      /** Vex with a connection of that rank and progress, and the fields given. */
      const connected = (
        rango: number,
        progreso: number,
        fields: Record<string, number> = {},
        values: Record<string, number> = {},
      ) => {
        const s = crew(values)
        const vex = who(s)
        const card = {
          id: 'contacto',
          key: 'contacto',
          count: 1,
          place: 'contactos',
          fields: { rango, progreso, vinculo: 0, influencia: 0, pendiente: 0, ...fields },
        }
        return {
          ...s,
          members: s.members!.map((m) =>
            m.id === 'vex' ? { ...m, items: [...(vex.items ?? []), card] } : m,
          ),
        } as SessionState
      }
      const card = (s: SessionState) => who(s).items?.find((i) => i.key === 'contacto')
      const vowOf = (s: SessionState) => who(s).items?.find((i) => i.key === 'voto')

      it('makes a connection: a card of its rank on a hit, the price on a miss', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 30; i++) {
          const { state, asked } = play(`connect-${i}`, crew(), 'make-connection', {
            'make-connection.rango': '2',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-contacto') as string
          seen.add(r)
          if (r === 'fallo') {
            expect(card(state)).toBeUndefined()
            expect(asked).toContain('pay-the-price.como')
          } else
            expect(card(state)).toMatchObject({
              place: 'contactos',
              fields: { rango: 2, progreso: 0, vinculo: 0, influencia: 0, pendiente: 0 },
            })
        }
        expect(seen.size).toBe(3)
      })

      it('aids the next roll: +1, +2 bolstered, and +1 momentum on a hit; never while proving loyalty', () => {
        for (const [influencia, add] of [
          [0, 1],
          [1, 2],
        ]) {
          const aided = play('aid', connected(1, 0, { influencia }), 'connection-aid', {
            'connection-aid.contacto': 'contacto',
          }).state
          expect(who(aided).values).toMatchObject({ mas: add, ayuda: 1 })
          for (let i = 0; i < 20; i++) {
            const { state } = play(`aided-${i}`, aided, 'face-danger', {
              'face-danger.stat': 'filo',
              'sufrir.cual': 'impulso',
              ...noBurn,
              ...price,
            })
            const r = today(state, 'r-peligro') as string
            // Edge 3, the add and the die.
            expect(today(state, 'accion')).toBeGreaterThanOrEqual(Math.min(4 + add, 10))
            expect(who(state).values).toMatchObject({ mas: 0, ayuda: 0 })
            expect(who(state).values.impulso).toBe({ fuerte: 4, debil: 2, fallo: 2 }[r])
          }
        }
        // Proving their loyalty, they aid you with nothing: the move isn't offered.
        const proving = connected(1, 0, { pendiente: 1 })
        const opts = options('none')
        const done = stepTrip(opts, proving, { type: 'action', id: 'connection-aid' })
        expect(who(done.state).values.ayuda ?? 0).toBe(0)
      })

      it('develops a relationship: progress by rank, or with a bond a roll +rank for the bonds legacy', () => {
        const ticks = (rango: number) =>
          card(
            play(`develop-${rango}`, connected(rango, 0), 'develop-relationship', {
              'develop-relationship.contacto': 'contacto',
            }).state,
          )!.fields!.progreso
        expect([1, 2, 3, 4, 5].map(ticks)).toEqual([12, 8, 4, 2, 1])
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state } = play(
            `bonded-${i}`,
            connected(3, 40, { vinculo: 1 }),
            'develop-relationship',
            {
              'develop-relationship.contacto': 'contacto',
              'develop-relationship.subir': 'si',
              ...noBurn,
            },
          )
          const r = today(state, 'r-desarrollar') as string
          seen.add(r)
          // Its rank (3) and the die; no stat.
          expect(today(state, 'accion')).toBeGreaterThanOrEqual(4)
          expect(today(state, 'accion')).toBeLessThanOrEqual(9)
          expect(card(state)!.fields!.progreso).toBe(40)
          const vex = who(state).values
          expect(vex['legado-vinculos']).toBe(r === 'fuerte' ? 2 : 0)
          expect(vex.impulso).toBe(r === 'debil' ? 4 : 2)
          // A strong hit with a match: their rank up.
          if (r === 'fuerte' && today(state, 'coincidencia') === true)
            expect(card(state)!.fields!.rango).toBe(4)
          else expect(card(state)!.fields!.rango).toBe(3)
        }
        expect(seen.size).toBe(3)
      })

      it('tests a relationship: developed on a hit; on a miss lost, or loyalty proved by a formidable vow', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state } = play(`test-${i}`, connected(2, 0), 'test-relationship', {
            'test-relationship.contacto': 'contacto',
            'test-relationship.fallo': 'perder',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-prueba') as string
          seen.add(r)
          if (r === 'fallo') expect(card(state)).toBeUndefined()
          else expect(card(state)!.fields!.progreso).toBe(8)
        }
        expect(seen.size).toBe(3)
        // Proving loyalty: a vow formidable or greater, the connection no aid till it's fulfilled.
        let proving: SessionState | undefined
        for (let i = 0; !proving && i < 40; i++) {
          const { state, offered } = play(`loyal-${i}`, connected(2, 0), 'test-relationship', {
            'test-relationship.contacto': 'contacto',
            'test-relationship.fallo': 'lealtad',
            'swear-vow.rango': '4',
            'swear-vow.a-quien': 'contacto',
            ...noBurn,
            ...price,
          })
          if (today(state, 'r-prueba') !== 'fallo') continue
          expect(offered['swear-vow.rango']).toEqual(['3', '4', '5'])
          expect(card(state)!.fields!.pendiente).toBe(1)
          expect(vowOf(state)!.fields!.rango).toBe(4)
          proving = state
        }
        expect(proving).toBeDefined()
        // Fulfilled: the connection aids you again; forsaken: it's permanently undone.
        const vow = (s: SessionState) =>
          ({
            ...s,
            members: s.members!.map((m) =>
              m.id === 'vex'
                ? {
                    ...m,
                    items: m.items!.map((it) =>
                      it.key === 'voto' ? { ...it, fields: { ...it.fields, progreso: 40 } } : it,
                    ),
                  }
                : m,
            ),
          }) as SessionState
        for (let i = 0; i < 20; i++) {
          const { state } = play(`proven-${i}`, vow(proving!), 'fulfill-vow', {
            'fulfill-vow.voto': 'voto',
            'fulfill-vow.arreglar': 'no',
            'fulfill-vow.fallo': 'renunciar',
            'forsake-vow.estres': 'no',
            'vow-for-connection.contacto': 'contacto',
          })
          if (today(state, 'r-cumplir') === 'fallo') expect(card(state)).toBeUndefined()
          else expect(card(state)!.fields!.pendiente).toBe(0)
        }
        const { state } = play('forsaken', proving!, 'forsake-vow', {
          'forsake-vow.voto': 'voto',
          'forsake-vow.estres': 'no',
          'vow-for-connection.contacto': 'contacto',
        })
        expect(card(state)).toBeUndefined()
      })

      it('forges a bond: the reward on the bonds legacy for her and an ally, then their influence; a request sworn first', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          // Formidable, six boxes filled.
          const { state } = play(`bond-${i}`, connected(3, 24), 'forge-bond', {
            'forge-bond.contacto': 'contacto',
            'forge-bond.peticion': 'hecho',
            'forge-bond.fallo': 'recomprometerse',
            'bond-forged.aliados': 'rho',
            'bond-forged.influencia': 'reforzar',
          })
          const r = today(state, 'r-vinculo') as string
          seen.add(r)
          expect(today(state, 'accion')).toBe(6)
          const fields = card(state)!.fields!
          if (r === 'fallo') {
            const borrar = today(state, 'borrar') as number
            expect(fields).toMatchObject({
              vinculo: 0,
              rango: 4,
              progreso: Math.max(24 - 4 * borrar, 0),
            })
          } else {
            expect(fields).toMatchObject({ vinculo: 1, influencia: 1, pendiente: 0 })
            expect([
              who(state).values['legado-vinculos'],
              who(state, 'rho').values['legado-vinculos'],
            ]).toEqual([4, 4])
          }
        }
        expect(seen.size).toBe(3)
        // A weak hit, sworn to: the bond waits on that vow, and comes as it's fulfilled.
        let sworn: SessionState | undefined
        for (let i = 0; !sworn && i < 60; i++) {
          const { state } = play(`ask-${i}`, connected(1, 20), 'forge-bond', {
            'forge-bond.contacto': 'contacto',
            'forge-bond.peticion': 'jurar',
            'forge-bond.fallo': 'dejar',
            'swear-vow.rango': '1',
            'swear-vow.a-quien': 'contacto',
            ...noBurn,
            ...price,
          })
          if (today(state, 'r-vinculo') !== 'debil') continue
          expect(card(state)!.fields).toMatchObject({ vinculo: 0, pendiente: 2 })
          expect(who(state).values['legado-vinculos']).toBe(0)
          sworn = state
        }
        expect(sworn).toBeDefined()
        const full = {
          ...sworn!,
          members: sworn!.members!.map((m) =>
            m.id === 'vex'
              ? {
                  ...m,
                  items: m.items!.map((it) =>
                    it.key === 'voto' ? { ...it, fields: { ...it.fields, progreso: 40 } } : it,
                  ),
                }
              : m,
          ),
        } as SessionState
        const { state } = play('kept', full, 'fulfill-vow', {
          'fulfill-vow.voto': 'voto',
          'fulfill-vow.aliados': 'rho',
          'vow-for-connection.contacto': 'contacto',
          'bond-forged.influencia': 'ampliar',
        })
        expect(today(state, 'r-cumplir')).toBe('fuerte')
        expect(card(state)!.fields).toMatchObject({ vinculo: 1, influencia: 2, pendiente: 0 })
        // Troublesome: 1 tick on the bonds legacy, besides the vow's own on quests.
        expect(who(state).values['legado-vinculos']).toBe(1)
      })
    })

    describe('combat (step 7)', () => {
      /** Vex in a fight: objectives of those ranks and progress, in control or in a bad spot. */
      const fighting = (
        objectives: [number, number][],
        control: boolean,
        values: Record<string, number> = {},
      ) => {
        const s = crew(values)
        const sheet = system().sheet!.def
        const cards = objectives.map(([rango, progreso], i) => ({
          id: 'objetivo',
          key: i ? `objetivo-${i + 1}` : 'objetivo',
          count: 1,
          place: 'objetivos',
          tags: ['objetivo'],
          fields: { rango, progreso },
        }))
        return {
          ...s,
          members: s.members!.map((m) => {
            if (m.id !== 'vex') return m
            const pc = { ...m, items: [...(m.items ?? []), ...cards] }
            return control
              ? applyCharacter(sheet, pc, {
                  type: 'change',
                  effects: { 'conditions.en-control': true },
                }).state
              : pc
          }),
        } as SessionState
      }
      const goals = (s: SessionState) => who(s).items?.filter((i) => i.place === 'objetivos') ?? []
      const inControl = (s: SessionState) => 'en-control' in (who(s).conditions ?? {})
      const offered = (s: SessionState) =>
        stepTrip(options('offer'), s, { type: 'action', id: 'strike' }).state.travel.waiting !==
        undefined

      it('enters the fray: an objective of its rank, in control by the hit', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state } = play(`fray-${i}`, crew(), 'enter-fray', {
            'enter-fray.contra': 'nadie',
            'enter-fray.rango': '3',
            'enter-fray.stat': 'corazon',
            'enter-fray.opcion': 'control',
            ...noBurn,
          })
          const r = today(state, 'r-refriega') as string
          seen.add(r)
          expect(goals(state)).toEqual([
            expect.objectContaining({ place: 'objetivos', fields: { rango: 3, progreso: 0 } }),
          ])
          expect(inControl(state)).toBe(r !== 'fallo')
          expect(who(state).values.impulso).toBe(r === 'fuerte' ? 4 : 2)
        }
        expect(seen.size).toBe(3)
        // Choosing momentum on a weak hit leaves you in a bad spot.
        for (let i = 0; i < 40; i++) {
          const { state } = play(`fray-m-${i}`, crew(), 'enter-fray', {
            'enter-fray.contra': 'nadie',
            'enter-fray.rango': '1',
            'enter-fray.stat': 'filo',
            'enter-fray.opcion': 'impulso',
            ...noBurn,
          })
          if (today(state, 'r-refriega') !== 'debil') continue
          expect(inControl(state)).toBe(false)
          expect(who(state).values.impulso).toBe(4)
          return
        }
        throw new Error('no weak hit')
      })

      it('offers Strike and Gain Ground only in control, React Under Fire and Clash only in a bad spot', () => {
        const opts = options('which')
        const takes = (s: SessionState, id: string) =>
          stepTrip(opts, s, { type: 'action', id }).state.travel.waiting !== undefined
        const ahead = fighting([[2, 0]], true)
        const behind = fighting([[2, 0]], false)
        expect([takes(ahead, 'strike'), takes(ahead, 'gain-ground')]).toEqual([true, true])
        expect([takes(ahead, 'clash'), takes(ahead, 'react-under-fire')]).toEqual([false, false])
        expect([takes(behind, 'strike'), takes(behind, 'gain-ground')]).toEqual([false, false])
        expect([takes(behind, 'clash'), takes(behind, 'react-under-fire')]).toEqual([true, true])
        // No fight, no combat move.
        expect(offered(crew())).toBe(false)
      })

      it('strikes: progress twice by rank on a hit, in control on a strong one, the price on a miss', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state, asked } = play(`strike-${i}`, fighting([[2, 0]], true), 'strike', {
            'strike.stat': 'hierro',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-atacar') as string
          seen.add(r)
          // Dangerous: 2 boxes a mark, twice.
          expect(goals(state)[0]!.fields!.progreso).toBe(r === 'fallo' ? 0 : 16)
          expect(inControl(state)).toBe(r === 'fuerte')
          expect(asked.includes('pay-the-price.como')).toBe(r === 'fallo')
        }
        expect(seen.size).toBe(3)
      })

      it('clashes: twice on a strong hit and in control, once on a weak one with the price', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state, asked } = play(`clash-${i}`, fighting([[1, 0]], false), 'clash', {
            'clash.stat': 'filo',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-contraatacar') as string
          seen.add(r)
          // Troublesome: 3 boxes a mark.
          expect(goals(state)[0]!.fields!.progreso).toBe({ fuerte: 24, debil: 12, fallo: 0 }[r])
          expect(inControl(state)).toBe(r === 'fuerte')
          expect(asked.includes('pay-the-price.como')).toBe(r !== 'fuerte')
        }
        expect(seen.size).toBe(3)
      })

      it('gains ground: two of three on a strong hit, one on a weak one, in control on a hit', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state } = play(`ground-${i}`, fighting([[3, 0]], true), 'gain-ground', {
            'gain-ground.stat': 'filo',
            'gain-ground.deja': 'mas',
            'gain-ground.elige': 'progreso',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-terreno') as string
          seen.add(r)
          const vex = who(state).values
          // Formidable: 1 box. Strong: progress and +2 momentum, not the add; weak: progress.
          expect(goals(state)[0]!.fields!.progreso).toBe(r === 'fallo' ? 0 : 4)
          expect(vex.impulso).toBe(r === 'fuerte' ? 4 : 2)
          expect(vex.mas).toBe(0)
          expect(inControl(state)).toBe(r !== 'fallo')
        }
        expect(seen.size).toBe(3)
        const { state } = play('ground-add', fighting([[3, 0]], true), 'gain-ground', {
          'gain-ground.stat': 'hierro',
          'gain-ground.deja': 'progreso',
          'gain-ground.elige': 'mas',
          ...noBurn,
          ...price,
        })
        if (today(state, 'r-terreno') !== 'fallo') expect(who(state).values.mas).toBe(1)
      })

      it('reacts under fire: in control and +1 on a strong hit; a suffer move on a weak one, still in a bad spot', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state, asked } = play(
            `fire-${i}`,
            fighting([[2, 0]], false),
            'react-under-fire',
            { 'react-under-fire.stat': 'filo', 'sufrir.cual': 'impulso', ...noBurn, ...price },
          )
          const r = today(state, 'r-fuego') as string
          seen.add(r)
          expect(inControl(state)).toBe(r === 'fuerte')
          expect(who(state).values.impulso).toBe({ fuerte: 3, debil: 1, fallo: 2 }[r])
          expect(asked.includes('pay-the-price.como')).toBe(r === 'fallo')
        }
        expect(seen.size).toBe(3)
      })

      it('sets your position by any other roll in a fight, and leaves it alone outside one', () => {
        for (let i = 0; i < 30; i++) {
          const { state } = play(`pos-${i}`, fighting([[2, 0]], false), 'face-danger', {
            'face-danger.stat': 'filo',
            'sufrir.cual': 'impulso',
            ...noBurn,
            ...price,
          })
          expect(inControl(state)).toBe(today(state, 'r-peligro') === 'fuerte')
        }
        const { state } = play('pos-out', crew(), 'face-danger', {
          'face-danger.stat': 'filo',
          'sufrir.cual': 'impulso',
          ...noBurn,
          ...price,
        })
        expect(inControl(state)).toBe(false)
      })

      it('takes decisive action: in a bad spot a strong hit without a match is weak, a weak hit a miss', () => {
        const outcomes = (control: boolean) => {
          const seen: Record<string, number> = {}
          for (let i = 0; i < 60; i++) {
            const { state, asked } = play(
              `decisive-${i}`,
              fighting([[2, 24]], control),
              'take-decisive-action',
              { 'take-decisive-action.coste': 'breve', ...price },
            )
            const raw = today(state, 'resultado') as string
            const r = today(state, 'r-decisiva') as string
            seen[r] = (seen[r] ?? 0) + 1
            if (control) expect(r).toBe(raw)
            else if (raw === 'debil') expect(r).toBe('fallo')
            else if (raw === 'fuerte' && today(state, 'coincidencia') !== true)
              expect(r).toBe('debil')
            // The only objective, done whatever came out: the fight is over.
            expect(goals(state)).toEqual([])
            expect(inControl(state)).toBe(false)
            expect(who(state).values.impulso).toBe(r === 'fuerte' ? 3 : 2)
            expect(asked.includes('take-decisive-action.coste')).toBe(r === 'debil')
            expect(asked.includes('pay-the-price.como')).toBe(r === 'fallo')
          }
          return seen
        }
        const ahead = outcomes(true)
        const behind = outcomes(false)
        // Six boxes against two d10: worse from a bad spot.
        expect((behind.fallo ?? 0) > (ahead.fallo ?? 0)).toBe(true)
      })

      it('takes decisive action with another objective left: in control on a strong hit, a cost rolled on a weak one', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state, asked } = play(
            `decisive-2-${i}`,
            fighting(
              [
                [1, 28],
                [3, 0],
              ],
              true,
            ),
            'take-decisive-action',
            {
              'take-decisive-action.objetivo': 'objetivo',
              'take-decisive-action.coste': 'tirar',
              'sufrir.cual': 'impulso',
              ...price,
            },
          )
          const r = today(state, 'r-decisiva') as string
          seen.add(r)
          expect(goals(state).map((g) => g.fields)).toEqual([{ rango: 3, progreso: 0 }])
          expect(today(state, 'sigue')).toBe(1)
          expect(inControl(state)).toBe(r === 'fuerte')
          if (r === 'debil') {
            const cost = today(state, 'coste') as string
            expect(cost).not.toBe('ninguno')
            // The worse of the table: a suffer move (-2).
            expect(asked.includes('sufrir.cual')).toBe(cost === 'peor')
          }
        }
        expect(seen.size).toBe(3)
      })

      it('faces defeat: the objective cleared, the price, a new one if chosen, in a bad spot', () => {
        const { state, asked } = play('defeat', fighting([[2, 8]], true), 'face-defeat', {
          'face-defeat.nuevo': '4',
          ...price,
        })
        expect(asked).toContain('pay-the-price.como')
        expect(goals(state)).toEqual([
          expect.objectContaining({ fields: { rango: 4, progreso: 0 } }),
        ])
        expect(inControl(state)).toBe(false)
        const over = play('defeat-over', fighting([[2, 8]], true), 'face-defeat', {
          'face-defeat.nuevo': 'no',
          ...price,
        }).state
        expect(goals(over)).toEqual([])
      })

      it('enters the fray against someone new: the objective on its card, one about nobody a card of its own (step 8b3)', () => {
        const opts = options('meet')
        let done = stepTrip(opts, crew(), { type: 'action', id: 'enter-fray' })
        done = stepTrip(opts, done.state, { type: 'resume', choice: 'enemigo' })
        expect(done.state.travel.waiting).toMatchObject({ ask: 'foe', choices: [], meet: true })
        // A starship, named on the Oracle's names, given notes before it comes.
        const rules = { ...partyOf(system()), nameFrom: () => 'Tormenta Roja' }
        const draft = meetDraft(done.state, rules, 'nave', 'seed')!
        expect(draft).toMatchObject({ name: 'Tormenta Roja', tags: ['nave'] })
        done = stepTrip(opts, done.state, {
          type: 'met',
          character: { ...draft, texts: { notas: 'Corsarios del Velo' } },
        })
        const answers: Record<string, string> = {
          oraculo: 'nave',
          rango: '2',
          stat: 'corazon',
          opcion: 'control',
          quemar: 'no',
        }
        for (let i = 0; i < 20 && done.state.travel.waiting; i++) {
          const w = done.state.travel.waiting
          done = stepTrip(opts, done.state, {
            type: 'resume',
            ...(w.ask && { choice: answers[w.ask] ?? w.choices?.[0] }),
          })
        }
        const state = done.state
        const foe = state.present!.find((p) => p.character.name === 'Tormenta Roja')!.character
        // Its objective is about it, and drawn on its card; the fight goes in no turns.
        expect(goals(state)).toEqual([
          expect.objectContaining({ about: foe.id, fields: { rango: 2, progreso: 0 } }),
        ])
        expect(state.encounter?.turnless).toBe(true)
        const encounter = system().encounter
        const sheets = (c: { sheet: string }) => systemSheets(system())[c.sheet]
        expect(sceneTracks(state, encounter, sheets)).toEqual([
          { holder: 'vex', key: 'objetivo', on: foe.id },
        ])
        // Another, about nobody (escape): a card of its own.
        const more = play('escape', state, 'set-objective', {
          'set-objective.contra': 'nadie',
          'set-objective.rango': '1',
        }).state
        expect(sceneTracks(more, encounter, sheets)).toEqual([
          { holder: 'vex', key: 'objetivo', on: foe.id },
          { holder: 'vex', key: 'objetivo-2' },
        ])
      })

      it('takes decisive action against a foe: once you prevail, it is out of the fight (step 8b3)', () => {
        const s = fighting([[1, 40]], true)
        const foe = {
          ...meetDraft(s, partyOf(system()), 'persona', 'seed')!,
          id: 'raider',
          name: 'Raider',
        }
        const facing = {
          ...s,
          encounter: undefined,
          present: [{ at: s.travel.location, character: foe }],
          members: s.members!.map((m) =>
            m.id === 'vex' ? { ...m, items: m.items!.map((i) => ({ ...i, about: 'raider' })) } : m,
          ),
        } as unknown as SessionState
        const seen = new Set<string>()
        for (let i = 0; i < 30; i++) {
          const { state } = play(`decisive-${i}`, facing, 'take-decisive-action', {
            'take-decisive-action.coste': 'colateral',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-decisiva') as string
          seen.add(r)
          expect(today(state, 'rival')).toBe('raider')
          const raider = state.present?.find((p) => p.character.id === 'raider')
          expect(!raider).toBe(r !== 'fallo')
        }
        expect(seen.has('fuerte')).toBe(true)
      })

      it('sets another objective without changing your position', () => {
        const { state } = play('another', fighting([[2, 8]], true), 'set-objective', {
          'set-objective.contra': 'nadie',
          'set-objective.rango': '5',
        })
        expect(goals(state).map((g) => g.fields)).toEqual([
          { rango: 2, progreso: 8 },
          { rango: 5, progreso: 0 },
        ])
        expect(inControl(state)).toBe(true)
      })

      it('battles: +2 momentum for her and the allies who joined on a strong hit, the price otherwise', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state, asked } = play(`battle-${i}`, crew(), 'battle', {
            'battle.stat': 'filo',
            'battle.aliados': 'rho',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-batalla') as string
          seen.add(r)
          expect(who(state).values.impulso).toBe(r === 'fuerte' ? 4 : 2)
          expect(who(state, 'rho').values.impulso).toBe(r === 'fuerte' ? 4 : 2)
          expect(asked.includes('pay-the-price.como')).toBe(r !== 'fuerte')
          expect(goals(state)).toEqual([])
        }
        expect(seen.size).toBe(3)
      })
    })

    describe('scene challenges (step 8b4)', () => {
      const challenge = (s: SessionState) =>
        who(s).items?.find((i) => i.tags?.includes('reto') && i.place === 'objetivos')
      const takes = (s: SessionState, id: string) =>
        stepTrip(options('which'), s, { type: 'action', id }).state.travel.waiting !== undefined

      it('begins the scene: a challenge of its rank, its clock at 0, a scene challenge on the stage', () => {
        const { state } = play('scene', crew(), 'begin-scene', { 'begin-scene.rango': '2' })
        expect(challenge(state)).toEqual(
          expect.objectContaining({ fields: { rango: 2, progreso: 0, segmentos: 4, tension: 0 } }),
        )
        expect(state.encounter?.scene).toBe('reto')
        // Its own moves within it, not the fight's.
        expect([takes(state, 'scene-face-danger'), takes(state, 'finish-scene')]).toEqual([
          true,
          true,
        ])
        expect(takes(state, 'strike')).toBe(false)
        // No scene, no scene move.
        expect(takes(crew(), 'scene-face-danger')).toBe(false)
      })

      it('faces danger within it: progress on a hit, the clock on a weak hit or a miss', () => {
        const started = play('scene', crew(), 'begin-scene', { 'begin-scene.rango': '2' }).state
        const seen = new Set<string>()
        for (let i = 0; i < 60; i++) {
          const { state, asked } = play(`scene-danger-${i}`, started, 'scene-face-danger', {
            'scene-face-danger.stat': 'filo',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-reto') as string
          const match = today(state, 'coincidencia') === true
          seen.add(r)
          const { progreso, tension } = challenge(state)!.fields!
          // Dangerous: 2 boxes a mark (8 ticks).
          expect(progreso).toBe(r === 'fallo' ? 0 : r === 'fuerte' && match ? 16 : 8)
          expect(tension).toBe(r === 'debil' ? 1 : r === 'fallo' ? (match ? 2 : 1) : 0)
          expect(asked.includes('pay-the-price.como')).toBe(r === 'fallo')
          expect(state.encounter?.scene).toBe('reto')
        }
        expect(seen.size).toBe(3)
      })

      it('finishes the scene: its progress rolled, the challenge cleared and the scene over', () => {
        const started = play('scene', crew(), 'begin-scene', { 'begin-scene.rango': '1' }).state
        const seen = new Set<string>()
        for (let i = 0; i < 40; i++) {
          const { state, entries } = play(`scene-end-${i}`, started, 'finish-scene', {
            ...noBurn,
            ...price,
          })
          seen.add(today(state, 'r-escena') as string)
          expect(challenge(state)).toBeUndefined()
          expect(state.encounter).toBeUndefined()
          expect(
            entries.some((e) => e.code === 'ENCOUNTER_ENDED' && e.data?.scene === 'reto'),
          ).toBe(true)
        }
        // With no progress, never a strong hit.
        expect(seen.has('fuerte')).toBe(false)
        expect(seen.has('fallo')).toBe(true)
      })
    })

    describe('clocks (step 9)', () => {
      /** What a move's lines changed in the campaign's world: its clocks, by id. */
      const ticked = (entries: { data?: Record<string, unknown> }[]) => {
        const out: Record<string, number> = {}
        for (const e of entries)
          for (const [path, n] of Object.entries(entryEffects(e) ?? {})) {
            const id = /^world\.clocks\.(.+)$/.exec(path)?.[1]
            if (id) out[id] = (out[id] ?? 0) + Number(n)
          }
        return out
      }
      const clocks = () => {
        const world = createWorld({ calendar: defaultCalendar })
        let state = initialWorld(0)
        for (const clock of [
          { name: 'La Flota Sombría llega', segments: 6, filled: 2 },
          { name: 'El motín de Nube Alta', segments: 4, filled: 4 },
          { name: 'Los Hijos del Vacío se alzan', segments: 8 },
        ])
          state = world.apply(state, { type: 'addClock', clock }).state
        return state
      }
      const begin = { 'begin-session.foco': 'no' }

      it('begins a session asking of each campaign clock not full how it advances', () => {
        campaignWorld = clocks()
        try {
          const sure = play('session', crew(), 'begin-session', {
            ...begin,
            'campaign-clock.como': 'uno',
          })
          // The full one isn't asked of; each of the others is, in turn.
          expect(sure.asked.filter((a) => a === 'campaign-clock.como')).toHaveLength(2)
          expect(ticked(sure.entries)).toEqual({
            'la-flota-sombria-llega': 1,
            'los-hijos-del-vacio-se-alzan': 1,
          })
          const said = sure.entries.flatMap((e) =>
            e.code === 'SAID' ? [e.text ?? e.data?.text] : [],
          )
          expect(JSON.stringify(said)).toContain('La Flota Sombría llega: 2 de 6.')
          const pushed = play('session', crew(), 'begin-session', {
            ...begin,
            'campaign-clock.como': 'dos',
          })
          expect(Object.values(ticked(pushed.entries))).toEqual([2, 2])
          const still = play('session', crew(), 'begin-session', {
            ...begin,
            'campaign-clock.como': 'nada',
          })
          expect(ticked(still.entries)).toEqual({})
          // In doubt, the Oracle at the odds chosen fills it itself: one, two with a match, none.
          const seen = new Set<number>()
          for (let i = 0; i < 60; i++) {
            const { entries } = play(`clock-${i}`, crew(), 'begin-session', {
              ...begin,
              'campaign-clock.como': 'fifty-fifty',
            })
            const rolled = entries.filter(
              (e) => e.code === 'ORACLE_RESULT' && String(e.data?.table).endsWith('campaign-clock'),
            )
            expect(rolled).toHaveLength(2)
            for (const n of Object.values(ticked(entries))) seen.add(n)
            for (const id of ['la-flota-sombria-llega', 'los-hijos-del-vacio-se-alzan'])
              seen.add(ticked(entries)[id] ?? 0)
          }
          expect([...seen].sort()).toEqual([0, 1, 2])
        } finally {
          campaignWorld = undefined
        }
      })

      it('sets a tension clock of its size, filled as you Pay the Price, until time is up', () => {
        const clock = (s: SessionState) => who(s).items?.find((i) => i.tags?.includes('reloj'))
        const set = play('tension', crew(), 'set-tension-clock', {
          'set-tension-clock.segmentos': '6',
        }).state
        expect(clock(set)).toEqual(
          expect.objectContaining({
            place: 'relojes',
            fields: { segmentos: 6, tension: 0 },
          }),
        )
        // Paying the price with it: two segments, a dramatic failure.
        const pay = (s: SessionState, n: string) =>
          play('price', s, 'pay-the-price', {
            'pay-the-price.como': 'obvio',
            'pay-the-price.coste': 'reloj',
            'pay-the-price.segmentos': n,
          })
        let state = pay(set, '2').state
        expect(clock(state)?.fields.tension).toBe(2)
        state = pay(pay(state, '2').state, '1').state
        expect(clock(state)?.fields.tension).toBe(5)
        // Full at its own six, never past them: time is up.
        const full = pay(state, '2')
        expect(clock(full.state)?.fields.tension).toBe(6)
        const said = (e: (typeof full.entries)[number]) =>
          e.code === 'SAID' ? ((e.data?.text as Record<string, string>).en ?? '') : ''
        expect(full.entries.some((e) => said(e).startsWith('Time is up'))).toBe(true)
        expect(pay(set, '1').entries.some((e) => said(e).startsWith('Time is up'))).toBe(false)
        // No clock, no such way to pay.
        const none = play('price', crew(), 'pay-the-price', { ...price })
        expect(none.offered['pay-the-price.coste'] ?? []).not.toContain('reloj')
        // Stopped, it's gone.
        expect(clock(play('stop', full.state, 'stop-tension-clock').state)).toBeUndefined()
      })
    })

    describe('assets (step 8)', () => {
      const rules = () => partyOf(system())
      /** Changes to the trip, by their full names (`characters.vex.items.motores.rota`). */
      const given = (s: SessionState, effects: Record<string, unknown>) =>
        applyResult(s, { effects: effects as never }, {}, rules())
      /** A card of hers, by its id (undefined once it's gone). */
      const card = (s: SessionState, id: string, who_ = 'vex') =>
        who(s, who_).items!.find((i) => i.id === id)
      /** Vex given these cards (and whatever values). */
      const holding = (items: string[], values: Record<string, number> = {}) =>
        applyResult(
          crew(values),
          { effects: Object.fromEntries(items.map((i) => [`characters.vex.items.${i}`, 1])) },
          {},
          rules(),
        )
      const has = (s: SessionState, id: string, who_ = 'vex') =>
        who(s, who_).items!.some((i) => i.id === id)

      it('makes a character with the STARSHIP, two paths and a final asset', () => {
        const pc = newMember(partyOf(system()), { id: 'vex' })
        const held = pc.items!.filter((i) => i.place === 'bazas').map((i) => i.id)
        expect(held.sort()).toEqual(['manitas', 'nave', 'navegante', 'robot-utilitario'])
        const bot = pc.items!.find((i) => i.id === 'robot-utilitario')!
        expect(bot.fields).toMatchObject({ salud: 4 })
        // Deeds aren't chosen as it's made.
        const sheet = system().sheet!.def
        const where = sheet.items!.choose!.ultima!
        expect(where.from).toBe('items.bazas')
      })

      it('leverages an asset that helps the move: +1, and +1 momentum on a hit', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 30; i++) {
          const s = holding(['as'])
          const { state, offered } = play(`ace-${i}`, s, 'face-danger', {
            'face-danger.stat': 'filo',
            'tirada.usar': 'si',
            'tirada.baza': 'as',
            'sufrir.cual': 'impulso',
            ...noBurn,
            ...price,
          })
          // Only the cards that help this move: the ace, and the utility bot (any move).
          expect([...offered['tirada.baza']!].sort()).toEqual(['as', 'manitas', 'robot-utilitario'])
          expect(today(state, 'aprovecha')).toBe(1)
          const r = today(state, 'r-peligro') as string
          seen.add(r)
          const dado = today(state, 'dado') as number
          expect(today(state, 'accion')).toBe(Math.min(10, dado + 3 + 1))
          // +1 for the move on a strong hit, +1 for the ace on any hit; -1 for a weak one's cost.
          expect(who(state).values.impulso).toBe({ fuerte: 4, debil: 2, fallo: 2 }[r])
          expect(who(state).values.mas).toBe(0)
        }
        expect(seen.size).toBe(3)
      })

      it("rolls a companion's health, the card it belongs to found by itself", () => {
        for (let i = 0; i < 10; i++) {
          const s = holding(['robot-utilitario-3'])
          const { state, asked } = play(`gear-${i}`, s, 'check-gear', {
            'tirada.usar': 'si',
            'tirada.baza': 'robot-utilitario-3',
            'check-gear.coste': 'suministros',
            ...noBurn,
            ...price,
          })
          expect(asked).not.toContain('tirada.de')
          expect(today(state, 'con')).toBe('ninguna')
          const dado = today(state, 'dado') as number
          expect(today(state, 'accion')).toBe(Math.min(10, dado + 4))
        }
      })

      it("doesn't help with its companion at 0 health, nor broken", () => {
        let s = holding(['robot-utilitario-3'])
        s = applyResult(
          s,
          { effects: { 'characters.vex.items.robot-utilitario.salud': '=0' } },
          {},
          rules(),
        )
        const { state } = play('out', s, 'check-gear', {
          'tirada.usar': 'si',
          'tirada.baza': 'robot-utilitario-3',
          'check-gear.coste': 'suministros',
          ...noBurn,
          ...price,
        })
        expect(today(state, 'aprovecha')).toBe(0)
        expect(today(state, 'con')).toBe('suministros')
        let m = holding(['laboratorio'])
        m = applyResult(
          m,
          { effects: { 'characters.vex.items.laboratorio.rota': '=1' } },
          {},
          rules(),
        )
        const lab = play('broken', m, 'gather-information', {
          'tirada.usar': 'si',
          'tirada.baza': 'laboratorio',
          ...noBurn,
          ...price,
        })
        expect(today(lab.state, 'aprovecha')).toBe(0)
        expect(who(lab.state).values.mas).toBe(0)
      })

      it("asks which of a card's two options, and rolls what it says", () => {
        for (const [opcion, stat] of [
          ['a', 'corazon'],
          ['b', 'filo'],
        ] as const) {
          let s = holding(['maestro-hoja', 'maestro-hoja-2'])
          s = applyResult(s, { effects: { 'characters.vex.items.objetivo': 1 } }, {}, rules())
          s = applyResult(
            s,
            { effects: { 'characters.vex.conditions.en-control': true } },
            {},
            rules(),
          )
          const { state, asked } = play(`blade-${opcion}`, s, 'gain-ground', {
            'gain-ground.stat': 'ingenio',
            'tirada.usar': 'si',
            'tirada.baza': 'maestro-hoja-2',
            'tirada.opcion': opcion,
            'gain-ground.deja': 'mas',
            'gain-ground.elige': 'impulso',
            ...noBurn,
            ...price,
          })
          expect(asked).toContain('tirada.opcion')
          expect(today(state, 'con')).toBe(stat)
        }
      })

      it('marks ticks on a legacy track on a strong hit with a match', () => {
        let ticked = 0
        for (let i = 0; i < 80; i++) {
          const s = holding(['naturalista'])
          const { state } = play(`nat-${i}`, s, 'gather-information', {
            'tirada.usar': 'si',
            'tirada.baza': 'naturalista',
            ...noBurn,
            ...price,
          })
          const match =
            today(state, 'coincidencia') === true && today(state, 'resultado') === 'fuerte'
          expect(who(state).values['legado-descubrimientos']).toBe(match ? 1 : 0)
          if (match) ticked++
        }
        expect(ticked).toBeGreaterThan(0)
      })

      it('buys a shared module once for the crew, a support vehicle for 1 less with a vehicle bay', () => {
        const xp = { 'legado-descubrimientos': 12 }
        let s = holding(['hangar'], xp)
        const { offered } = play('bay', { ...s, acting: 'rho' } as SessionState, 'advance', {
          'advance.que': 'nueva',
          'advance.tipo': 'modulo',
        })
        void offered
        // Rho has no experience: Vex buys, and the vehicle bay is not offered again.
        const bought = play('bay', s, 'advance', {
          'advance.que': 'nueva',
          'advance.tipo': 'modulo',
          'advance.baza': 'casco',
        })
        expect(bought.offered['advance.baza']).not.toContain('hangar')
        expect(who(bought.state).values.experiencia).toBe(3)
        s = holding(['hangar'], xp)
        const vehicle = play('rover', s, 'advance', {
          'advance.que': 'nueva',
          'advance.tipo': 'apoyo',
          'advance.baza': 'todoterreno',
        })
        expect(has(vehicle.state, 'todoterreno')).toBe(true)
        expect(who(vehicle.state).values.experiencia).toBe(4)
      })

      it('offers a deed only once what it needs has happened', () => {
        const xp = { 'legado-descubrimientos': 12 }
        const before = play('deed', crew(xp), 'advance', {
          'advance.que': 'nueva',
          'advance.tipo': 'hazana',
        })
        expect(before.offered['advance.baza'] ?? []).toEqual([])
        const after = play(
          'deed',
          crew({ ...xp, 'legado-vinculos': 16, renuncias: 1 }),
          'advance',
          {
            'advance.que': 'nueva',
            'advance.tipo': 'hazana',
            'advance.baza': 'perjuro',
          },
        )
        expect(after.offered['advance.baza']).toEqual(['vinculado', 'arraigado', 'perjuro'])
        // OATHBREAKER counts as an impact.
        expect(valuesNow(system().sheet!.def, who(after.state))['impulso-max']).toBe(9)
      })

      describe('harm and repair (step 8b)', () => {
        const bot = (s: SessionState) => card(s, 'robot-utilitario')?.fields

        it("takes a companion's hit on its own health, unrolled while it has some and you don't test it", () => {
          // Her final asset, the utility bot: health 4, as its card.
          expect(bot(crew())).toMatchObject({ salud: 4, 'salud-max': 4 })
          const { state, asked } = play('hit', crew(), 'companion-hit', {
            'companion-hit.dano': '2',
            'companion-hit.probar': 'no',
          })
          expect(asked).not.toContain('companion-hit.acompanante')
          expect(bot(state)!.salud).toBe(2)
          expect(today(state, 'r-acompanante')).toBe('ninguno')
          expect(who(state).values.impulso).toBe(2)
        })

        it('at 0 loses momentum for the rest and rolls +0: rallies on a strong hit, and dies on a miss with a match, its card gone', () => {
          const seen = new Set<string>()
          let dead = 0
          for (let i = 0; i < 150; i++) {
            const s = given(holding(['robot-utilitario-2']), {
              'characters.vex.items.robot-utilitario.salud': '=1',
            })
            const { state } = play(`down-${i}`, s, 'companion-hit', {
              'companion-hit.dano': '3',
              'companion-hit.peor': 'impulso',
              ...noBurn,
            })
            const r = today(state, 'r-acompanante') as string
            seen.add(r)
            const dado = today(state, 'dado') as number
            // Its health 0: the action die alone (nothing leveraged).
            expect(today(state, 'accion')).toBe(dado)
            // -2 for the harm past its health, -2 more on a miss.
            expect(who(state).values.impulso).toBe(r === 'fallo' ? -2 : 0)
            if (r === 'fallo' && today(state, 'coincidencia') === true) {
              expect(card(state, 'robot-utilitario')).toBeUndefined()
              // The abilities it had go with it.
              expect(card(state, 'robot-utilitario-2')).toBeUndefined()
              dead++
            } else expect(bot(state)!.salud).toBe(r === 'fuerte' ? 1 : 0)
          }
          expect(seen).toEqual(new Set(['fuerte', 'debil', 'fallo']))
          expect(dead).toBeGreaterThan(0)
        })

        it('is a suffer move with a companion only, and the starship’s rough ride may cost one', () => {
          const s = crew()
          const plain = given(s, { 'characters.vex.items.robot-utilitario': -1 })
          const cost = {
            'pay-the-price.como': 'obvio',
            'pay-the-price.coste': 'sufrir',
            'pay-the-price.cuanto': '1',
          }
          const offer = (x: SessionState) =>
            play('suffer', x, 'pay-the-price', { ...cost, 'sufrir.cual': 'impulso' }).offered[
              'sufrir.cual'
            ]
          expect(offer(s)).toContain('acompanante')
          expect(offer(plain)).not.toContain('acompanante')
          const hit = play('suffer', s, 'pay-the-price', { ...cost, 'sufrir.cual': 'acompanante' })
          expect(bot(hit.state)!.salud).toBe(4 - 1)
        })

        it("withstands damage on a support vehicle: its own integrity rolled, battered on a miss, the starship's untouched", () => {
          let battered = 0
          for (let i = 0; i < 40; i++) {
            const { state, offered } = play(
              `rover-${i}`,
              holding(['aeromoto']),
              'withstand-damage',
              {
                'withstand-damage.dano': '3',
                'withstand-damage.vehiculo': 'aeromoto',
                'danos-apoyo.opcion': 'aguantar',
                'danos-apoyo.peor': 'impulso',
                'danos-apoyo.grave': 'maltrecho',
                ...noBurn,
              },
            )
            expect([...offered['withstand-damage.vehiculo']!].sort()).toEqual(['aeromoto', 'nave'])
            const bike = card(state, 'aeromoto')!.fields
            expect(bike.integridad).toBe(0)
            expect(state.party?.values?.integridad).toBe(5)
            expect(today(state, 'accion')).toBe(today(state, 'dado'))
            const r = today(state, 'r-apoyo')
            expect(today(state, 'r-nave')).toBe('ninguno')
            expect(bike.maltrecho ?? 0).toBe(r === 'fallo' ? 1 : 0)
            if (r === 'fallo') battered++
          }
          expect(battered).toBeGreaterThan(0)
        })

        it('discards a support vehicle the table destroys, with its abilities', () => {
          let destroyed = 0
          for (let i = 0; i < 120; i++) {
            const s = given(holding(['aeromoto', 'aeromoto-2']), {
              'characters.vex.items.aeromoto.maltrecho': '=1',
            })
            const { state, asked } = play(`wreck-${i}`, s, 'withstand-damage', {
              'withstand-damage.dano': '3',
              'withstand-damage.vehiculo': 'aeromoto',
              'danos-apoyo.opcion': 'aguantar',
              'danos-apoyo.peor': 'impulso',
              'danos-apoyo.sufres': 'estres',
              'endure-stress.resistir': 'no',
              ...noBurn,
              ...price,
            })
            if (today(state, 'r-apoyo') !== 'fallo') continue
            // Battered already: only the table.
            expect(asked).not.toContain('danos-apoyo.grave')
            const gone = ['destruida', 'inminente'].includes(today(state, 'grave') as string)
            expect(card(state, 'aeromoto') === undefined).toBe(gone)
            expect(card(state, 'aeromoto-2') === undefined).toBe(gone)
            if (gone) destroyed++
          }
          expect(destroyed).toBeGreaterThan(0)
        })

        it("breaks a module of the starship's at 0 on a miss, held by anyone of the crew, and destroys a broken one", () => {
          let broke = 0
          let lost = 0
          for (let i = 0; i < 60; i++) {
            const s = given(holding([]), {
              'characters.rho.items.motores': 1,
              'party.values.integridad': '=1',
            })
            const { state } = play(`module-${i}`, s, 'withstand-damage', {
              'withstand-damage.dano': '2',
              'withstand-damage.opcion': 'aguantar',
              'withstand-damage.peor': 'impulso',
              'withstand-damage.grave': 'modulo',
              ...noBurn,
            })
            if (today(state, 'r-nave') !== 'fallo') continue
            expect(card(state, 'motores', 'rho')!.fields.rota).toBe(1)
            broke++
            // Broken, it may be destroyed next time.
            const again = play(`module-again-${i}`, state, 'withstand-damage', {
              'withstand-damage.dano': '1',
              'withstand-damage.opcion': 'aguantar',
              'withstand-damage.peor': 'impulso',
              'withstand-damage.grave': 'destruir',
              ...noBurn,
            })
            if (today(again.state, 'r-nave') !== 'fallo') continue
            expect(again.offered['withstand-damage.grave']).toEqual([
              'maltrecha',
              'maldita',
              'destruir',
              'tabla',
            ])
            expect(card(again.state, 'motores', 'rho')).toBeUndefined()
            lost++
          }
          expect(broke).toBeGreaterThan(0)
          expect(lost).toBeGreaterThan(0)
        })

        it('repairs a support vehicle, a mechanical companion, armour and modules, as far as the points go', () => {
          let repaired = 0
          for (let i = 0; i < 40; i++) {
            let s = holding(['aeromoto', 'acorazado', 'laboratorio'])
            s = given(s, {
              'characters.vex.items.aeromoto.integridad': '=1',
              'characters.vex.items.aeromoto.maltrecho': '=1',
              'characters.vex.items.robot-utilitario.salud': '=2',
              'characters.vex.items.acorazado.rota': '=1',
              'characters.rho.items.motores': 1,
              'characters.rho.items.motores.rota': '=1',
              'characters.vex.items.laboratorio.rota': '=1',
              'party.values.suministros': '=5',
            })
            const { state, asked } = play(`fix-${i}`, s, 'repair', {
              'repair.stat': 'ingenio',
              'repair.donde': 'instalacion',
              'repair.extra': '3',
              'repair.apoyo-maltrecho': 'si',
              'repair.apoyo-integridad': '1',
              'repair.acompanante-salud': '2',
              'repair.senda-arreglar': 'no',
              'repair.aparato': 'no',
              'repair.modulos': ['motores'],
              ...noBurn,
              ...price,
            })
            const r = today(state, 'r-reparar')
            if (r === 'fallo') continue
            repaired++
            // 8 points (6 on a weak hit): battered 2, integrity 1, the bot 2; then 3 (or 1) left.
            const bike = card(state, 'aeromoto')!.fields
            expect(bike.maltrecho ?? 0).toBe(0)
            expect(bike.integridad).toBe(2)
            expect(bot(state)!.salud).toBe(4)
            // Armour costs 5: not offered with 3 left.
            expect(asked).not.toContain('repair.senda-arreglar')
            const fixed = [card(state, 'motores', 'rho'), card(state, 'laboratorio')].filter(
              (c) => !c!.fields.rota,
            ).length
            // 2 a module: one of the two chosen, with 3 left on a strong hit; none with 1.
            expect(fixed, `${r}`).toBe(r === 'fuerte' ? 1 : 0)
            expect(card(state, 'motores', 'rho')!.fields.rota).toBe(r === 'fuerte' ? 0 : 1)
            expect(asked.includes('repair.modulos')).toBe(r === 'fuerte')
          }
          expect(repaired).toBeGreaterThan(0)
        })

        it('clears battered on a support vehicle for 1 point with a vehicle bay, and fixes armour for 5', () => {
          let s = holding(['aeromoto', 'hangar', 'acorazado'])
          s = given(s, {
            'characters.vex.items.aeromoto.maltrecho': '=1',
            'characters.vex.items.acorazado.rota': '=1',
            'party.values.suministros': '=5',
          })
          let strong = 0
          for (let i = 0; i < 30; i++) {
            const { state } = play(`bay-fix-${i}`, s, 'repair', {
              'repair.stat': 'ingenio',
              'repair.donde': 'instalacion',
              'repair.extra': '1',
              'repair.apoyo-maltrecho': 'si',
              'repair.senda-arreglar': 'si',
              ...noBurn,
              ...price,
            })
            if (today(state, 'r-reparar') !== 'fuerte') continue
            strong++
            // 6 points: 1 for battered, 5 for the armour.
            expect(card(state, 'aeromoto')!.fields.maltrecho ?? 0).toBe(0)
            expect(card(state, 'acorazado')!.fields.rota ?? 0).toBe(0)
            expect(today(state, 'puntos')).toBe(0)
          }
          expect(strong).toBeGreaterThan(0)
        })

        it('heals a companion with heart: +3, never past its card’s health', () => {
          let healed = 0
          for (let i = 0; i < 30; i++) {
            const s = given(crew(), { 'characters.vex.items.robot-utilitario.salud': '=2' })
            const { state } = play(`vet-${i}`, s, 'heal', {
              'heal.quien': 'vex',
              'heal.como': 'acompanante',
              'heal.coste': 'impulso',
              ...noBurn,
              ...price,
            })
            expect(today(state, 'con')).toBe('corazon')
            if (today(state, 'r-curar') === 'fallo') continue
            healed++
            expect(bot(state)!.salud).toBe(4)
            expect(who(state).values.salud).toBe(5)
          }
          expect(healed).toBeGreaterThan(0)
        })
      })

      it('rerolls with an asset that says so', () => {
        const s = holding(['laboratorio-2'])
        const danger = {
          'face-danger.stat': 'ingenio',
          'sufrir.cual': 'impulso',
          ...noBurn,
          ...price,
        }
        const recorded = () => playingWith(undefined, undefined, seeded('lab'))
        const { state } = play('lab', s, 'face-danger', danger, recorded())
        const offers = rollsAgain(
          { system: system(), world: flat },
          state,
          stepRolls(state, s.nextEntry),
        )
        expect([...new Set(offers.map((o) => o.action))]).toEqual(['repetir-baza'])
        const plain = play('lab', crew(), 'face-danger', danger, recorded()).state
        expect(
          rollsAgain({ system: system(), world: flat }, plain, stepRolls(plain, s.nextEntry)),
        ).toEqual([])
      })
    })

    describe('the dice of the assets (step 8c)', () => {
      const rules = () => partyOf(system())
      const holding = (items: string[], party: Record<string, unknown> = {}) =>
        applyResult(
          crew({}, party),
          { effects: Object.fromEntries(items.map((i) => [`characters.vex.items.${i}`, 1])) },
          {},
          rules(),
        )
      const danger = {
        'face-danger.stat': 'filo',
        'sufrir.cual': 'impulso',
        ...noBurn,
        ...price,
      }
      const recorded = (seed: string) => playingWith(undefined, undefined, seeded(seed))
      const offersOf = (before: SessionState, state: SessionState) =>
        rollsAgain({ system: system(), world: flat }, state, stepRolls(state, before.nextEntry))

      it('presets the action die: Veiled’s 5 or 6, Armored’s 4, the sensors’ automated scan', () => {
        for (let i = 0; i < 8; i++) {
          const veiled = play(`veil-${i}`, holding(['umbrio']), 'face-danger', {
            ...danger,
            'tirada.usar': 'si',
            'tirada.baza': 'umbrio',
            'tirada.opcion': 'b',
          }).state
          expect(today(veiled, 'dado')).toBe(6)
          expect(today(veiled, 'accion')).toBe(9)
          const armored = play(`armor-${i}`, holding(['acorazado']), 'face-danger', {
            ...danger,
            'tirada.usar': 'si',
            'tirada.baza': 'acorazado',
          }).state
          expect(today(armored, 'dado')).toBe(4)
        }
        const scan = play(
          'scan',
          holding(['sensores', 'sensores-2'], { 'party.values.integridad': '=3' }),
          'gather-information',
          {
            'gather-information.stat': 'ingenio',
            'tirada.usar': 'si',
            'tirada.baza': 'sensores-2',
            'tirada.opcion': 'b',
            ...noBurn,
            ...price,
          },
        )
        expect(today(scan.state, 'dado')).toBe(3)
        // Shown as preset, never rolled again; the next roll rolls it as ever.
        const rolled = scan.entries.find(
          (e) => e.code === 'ROLLED' && JSON.stringify(e.data).includes('move-roll'),
        )!
        const die = (rolled.data!.rolls as { results?: { field?: string; preset?: true }[] }[])
          .flatMap((r) => r.results ?? [])
          .find((r) => r.field === 'dado')
        expect(die?.preset).toBe(true)
        const faces = new Set<unknown>()
        for (let i = 0; i < 20; i++)
          faces.add(today(play(`plain-${i}`, crew(), 'face-danger', danger).state, 'dado'))
        expect(faces.size).toBeGreaterThan(2)
      })

      it('rerolls the action die while it’s lower than the sidekick’s health, outside a fight', () => {
        let low = 0
        for (let i = 0; i < 20; i++) {
          const s = holding(['compinche'])
          const { state } = play(`side-${i}`, s, 'face-danger', danger, recorded(`side-${i}`))
          const offers = offersOf(s, state).filter((o) => o.action === 'repetir-dado')
          const dado = today(state, 'dado') as number
          // Only the action die, only while it's below 4.
          expect(offers.map((o) => o.roll.result.field)).toEqual(dado < 4 ? ['dado'] : [])
          if (dado < 4) low++
        }
        expect(low).toBeGreaterThan(0)
        // Without the card, nothing.
        const { state } = play('side-0', crew(), 'face-danger', danger, recorded('side-0'))
        expect(offersOf(crew(), state).filter((o) => o.action === 'repetir-dado')).toEqual([])
      })

      it('leaves your position alone outside a fight: no objective, no “in control”', () => {
        let strong = 0
        for (let i = 0; i < 20; i++) {
          const { state } = play(`calm-${i}`, crew(), 'face-danger', danger)
          if (today(state, 'r-peligro') !== 'fuerte') continue
          strong++
          expect(who(state).conditions ?? {}).not.toHaveProperty('en-control')
        }
        expect(strong).toBeGreaterThan(0)
        // The combat moves need an objective: none without one.
        const struck = stepTrip(options('nofight'), crew(), { type: 'action', id: 'strike' })
        expect(
          struck.entries.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'strike'),
        ).toBe(false)
      })

      it('rerolls one challenge die with a shared card someone else holds: the exosuit', () => {
        const s = applyResult(
          crew({}, { 'party.values.integridad': '=1' }),
          { effects: { 'characters.rho.items.exotraje': 1, 'characters.rho.items.exotraje-3': 1 } },
          {},
          rules(),
        )
        const { state } = play(
          'exo',
          s,
          'withstand-damage',
          {
            // Down to 0: the move is rolled.
            'withstand-damage.dano': '2',
            'withstand-damage.opcion': 'aguantar',
            'withstand-damage.peor': 'impulso',
            'withstand-damage.grave': 'maltrecha',
            ...noBurn,
          },
          recorded('exo'),
        )
        const offers = offersOf(s, state).filter((o) => o.action === 'repetir-desafio')
        expect(offers.map((o) => o.roll.result.field).sort()).toEqual(['desafio1', 'desafio2'])
        expect(offers.every((o) => o.who === 'vex' && !o.chooses)).toBe(true)
        // Not in another move.
        const other = play('exo', s, 'face-danger', danger, recorded('exo')).state
        expect(offersOf(s, other).filter((o) => o.action === 'repetir-desafio')).toEqual([])
      })
    })

    describe('the meters of the assets (step 8c2)', () => {
      const rules = () => partyOf(system())
      const holding = (items: string[], party: Record<string, unknown> = {}, values = {}) =>
        applyResult(
          crew(values, party),
          { effects: Object.fromEntries(items.map((i) => [`characters.vex.items.${i}`, 1])) },
          {},
          rules(),
        )
      const given = (s: SessionState, effects: Record<string, unknown>) =>
        applyResult(s, { effects: effects as never }, {}, rules())
      const meter = (s: SessionState, id: string, who_ = 'vex') =>
        who(s, who_).items!.find((i) => i.id === id)?.fields?.marcador
      const crewOf = (s: SessionState) => s.party!.values as Record<string, number>

      it('raises the shields by a roll: 4, 3, or 2 and -1 momentum', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 30; i++) {
          const { state } = play(`shields-${i}`, holding(['escudos']), 'raise-shields', {
            'raise-shields.stat': 'integridad',
            ...noBurn,
          })
          const r = today(state, 'r-escudos') as string
          seen.add(r)
          expect(meter(state, 'escudos')).toBe({ fuerte: 4, debil: 3, fallo: 2 }[r])
          expect(who(state).values.impulso).toBe(r === 'fallo' ? 1 : 2)
        }
        expect(seen.size).toBe(3)
      })

      it("stops the starship's damage up to the shields, and they drop by 1", () => {
        const up = given(holding(['escudos']), { 'characters.vex.items.escudos.marcador': '=4' })
        const all = play('shield-hit', up, 'withstand-damage', {
          'withstand-damage.dano': '2',
          ...noBurn,
        })
        expect(crewOf(all.state).integridad).toBe(5)
        expect(meter(all.state, 'escudos')).toBe(3)
        expect(all.asked).not.toContain('withstand-damage.resistir')
        const low = given(holding(['escudos']), { 'characters.vex.items.escudos.marcador': '=1' })
        const some = play('shield-low', low, 'withstand-damage', {
          'withstand-damage.dano': '3',
          ...noBurn,
        })
        expect(crewOf(some.state).integridad).toBe(3)
        expect(meter(some.state, 'escudos')).toBe(0)
        // Without shields up, all of it.
        const none = play('shield-none', holding(['escudos']), 'withstand-damage', {
          'withstand-damage.dano': '2',
          ...noBurn,
        })
        expect(crewOf(none.state).integridad).toBe(3)
      })

      it('raises the shields to 3 on a strong hit as you enter the fray, with Shields III', () => {
        let strong = 0
        for (let i = 0; i < 20; i++) {
          const { state } = play(
            `fray-shields-${i}`,
            holding(['escudos', 'escudos-3']),
            'enter-fray',
            {
              'enter-fray.contra': 'nadie',
              'enter-fray.rango': '1',
              'enter-fray.stat': 'filo',
              'enter-fray.escudos': 'si',
              'enter-fray.opcion': 'impulso',
              ...noBurn,
            },
          )
          if (today(state, 'r-refriega') !== 'fuerte') continue
          strong++
          expect(meter(state, 'escudos')).toBe(3)
          expect(who(state).values.impulso).toBe(5)
        }
        expect(strong).toBeGreaterThan(0)
      })

      it('gathers fire, never past 5; Firebrand III spends 3 or more for an automatic strong hit', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 30; i++) {
          const s = given(holding(['igneo']), { 'characters.vex.items.igneo.marcador': '=1' })
          const { state } = play(`fire-${i}`, s, 'gather-fire', {
            'endure-harm.opcion': 'abrazar',
            'endure-harm.peor': 'impulso',
            ...noBurn,
          })
          const r = today(state, 'r-igneo') as string
          seen.add(r)
          expect(meter(state, 'igneo')).toBe(r === 'fuerte' ? 4 : 3)
          if (r === 'fallo') expect(who(state).values.salud).toBeLessThan(5)
        }
        expect(seen.size).toBe(3)
        const full = given(holding(['igneo']), { 'characters.vex.items.igneo.marcador': '=4' })
        const strong = Array.from(
          { length: 20 },
          (_, i) => play(`fire-full-${i}`, full, 'gather-fire', noBurn).state,
        ).find((st) => today(st, 'r-igneo') === 'fuerte')!
        expect(meter(strong, 'igneo')).toBe(5)
        // Unleashing hell: in a fight, in control, no dice.
        const fight = (fire: number) =>
          given(holding(['igneo', 'igneo-3']), {
            'characters.vex.items.igneo.marcador': `=${fire}`,
            'characters.vex.items.objetivo': 1,
            'characters.vex.conditions.en-control': true,
          })
        const hell = play('hell', fight(3), 'strike', {
          'strike.stat': 'filo',
          'tirada.usar': 'si',
          'tirada.baza': 'igneo-3',
          'mark-progress.voto': 'objetivo',
          ...noBurn,
        })
        expect(today(hell.state, 'resultado')).toBe('fuerte')
        expect(
          hell.entries.some(
            (e) => e.code === 'ROLLED' && JSON.stringify(e.data).includes('move-roll'),
          ),
        ).toBe(false)
        expect(meter(hell.state, 'igneo')).toBe(0)
        // Strike's progress (rank 1: 3 boxes, twice) and the card's.
        const goal = who(hell.state).items!.find((i) => i.id === 'objetivo')!
        expect(goal.fields!.progreso).toBe(36)
        const short = play('no-hell', fight(2), 'strike', {
          'strike.stat': 'filo',
          'tirada.usar': 'si',
          'tirada.baza': 'igneo-3',
          ...noBurn,
          ...price,
        })
        expect(today(short.state, 'aprovecha')).toBe(0)
        expect(meter(short.state, 'igneo')).toBe(2)
      })

      it('crafts ammo up to 6; the bow spends it and helps no more without it', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 30; i++) {
          const s = given(holding(['arquero']), { 'characters.vex.items.arquero.marcador': '=1' })
          const { state } = play(`ammo-${i}`, s, 'craft-ammo', {
            'sacrifice-resources.carga': '0',
            ...noBurn,
          })
          const r = today(state, 'r-flechas') as string
          seen.add(r)
          expect(meter(state, 'arquero')).toBe({ fuerte: 6, debil: 5, fallo: 1 }[r])
          expect(crewOf(state).suministros).toBe(r === 'fuerte' ? 5 : 4)
        }
        expect(seen.size).toBe(3)
        const fight = (ammo: number) =>
          given(holding(['arquero']), {
            'characters.vex.items.arquero.marcador': `=${ammo}`,
            'characters.vex.items.objetivo': 1,
            'characters.vex.conditions.en-control': true,
          })
        const shot = {
          'strike.stat': 'filo',
          'tirada.usar': 'si',
          'tirada.baza': 'arquero',
          'tirada.opcion': 'b',
          ...noBurn,
          ...price,
        }
        expect(meter(play('bow', fight(3), 'strike', shot).state, 'arquero')).toBe(1)
        const dry = play('bow-dry', fight(1), 'strike', shot).state
        expect([today(dry, 'aprovecha'), meter(dry, 'arquero')]).toEqual([0, 1])
      })

      it('stows supply as cargo, and pays Sacrifice Resources with it', () => {
        const s = holding(['bodega'])
        const stowed = play('stow', s, 'stow-cargo', { 'stow-cargo.cuanto': '2' }).state
        expect([crewOf(stowed).suministros, meter(stowed, 'bodega')]).toEqual([3, 2])
        // Only as much as fits: 3 at most.
        const nearly = given(s, { 'characters.vex.items.bodega.marcador': '=2' })
        const full = play('stow-full', nearly, 'stow-cargo')
        expect(full.asked).not.toContain('stow-cargo.cuanto')
        expect([crewOf(full.state).suministros, meter(full.state, 'bodega')]).toEqual([4, 3])
        const paid = play('sacrifice', stowed, 'sacrifice-resources', {
          'sacrifice-resources.cuanto': '3',
          'sacrifice-resources.carga': '2',
        }).state
        expect([crewOf(paid).suministros, meter(paid, 'bodega')]).toEqual([2, 0])
      })

      it('exchanges the supply a Resupply earns for missile ammo', () => {
        const s = given(holding(['misiles']), {
          'characters.vex.items.misiles.marcador': '=3',
          'party.values.suministros': '=2',
        })
        let hits = 0
        for (let i = 0; i < 20; i++) {
          const { state } = play(`missiles-${i}`, s, 'resupply', {
            'resupply.stat': 'corazon',
            'resupply.opcion': 'suministros',
            'resupply.municion': '2',
            ...noBurn,
            ...price,
          })
          if (today(state, 'r-reabastecer') === 'fallo') continue
          hits++
          expect([crewOf(state).suministros, meter(state, 'misiles')]).toEqual([2, 5])
        }
        expect(hits).toBeGreaterThan(0)
      })

      it("swears a courier mission: safety 5, paid as a journey's cost; at 0 a complication, overcome for progress twice", () => {
        const s = holding(['mensajero'])
        const sworn = play('courier', s, 'swear-vow', {
          'swear-vow.rango': '1',
          'swear-vow.a-quien': 'nadie',
          'swear-vow.mision': '1',
          ...noBurn,
        }).state
        expect(meter(sworn, 'mensajero')).toBe(5)
        const vow = who(sworn).items!.find((i) => i.id === 'voto')!
        expect(vow.fields).toMatchObject({ mision: 1 })
        // A weak hit's cost, paid with safety.
        let weak: SessionState | undefined
        for (let i = 0; i < 30 && !weak; i++) {
          const st = play(
            `route-${i}`,
            given(sworn, { 'characters.vex.items.mensajero.marcador': '=1' }),
            'set-course',
            {
              'set-course.coste': 'seguridad',
              'set-course.seguridad': 'si',
              'set-course.superas': 'no',
              ...noBurn,
            },
          )
          if (today(st.state, 'r-ruta') !== 'debil') continue
          weak = st.state
          expect(st.entries.some((e) => JSON.stringify(e).includes('llega a 0'))).toBe(true)
        }
        expect(meter(weak!, 'mensajero')).toBe(0)
        const over = play('overcome', weak!, 'courier-complication', {
          'courier-complication.voto': vow.key ?? 'voto',
        }).state
        expect(meter(over, 'mensajero')).toBe(3)
        expect(who(over).items!.find((i) => i.id === 'voto')!.fields!.progreso).toBe(24)
      })
    })

    describe('the moves of the assets that roll, and rerolls that add (step 8c2b)', () => {
      const rules = () => partyOf(system())
      const holding = (items: string[], party: Record<string, unknown> = {}, values = {}) =>
        applyResult(
          crew(values, party),
          { effects: Object.fromEntries(items.map((i) => [`characters.vex.items.${i}`, 1])) },
          {},
          rules(),
        )
      const given = (s: SessionState, effects: Record<string, unknown>) =>
        applyResult(s, { effects: effects as never }, {}, rules())
      const field = (s: SessionState, id: string, key: string, who_ = 'vex') =>
        who(s, who_).items!.find((i) => i.id === id)?.fields?.[key]
      const recorded = (seed: string) => playingWith(undefined, undefined, seeded(seed))
      const offersOf = (before: SessionState, state: SessionState) =>
        rollsAgain({ system: system(), world: flat }, state, stepRolls(state, before.nextEntry))
      /** What a reroll gives the roll before it's played again (its steps before `reroll:`). */
      const before = (s: SessionState, id: string, who_ = 'vex') =>
        stepTrip(options('before'), s, { type: 'rolledAgain', id, who: who_, before: true }).state
      const danger = {
        'face-danger.stat': 'ingenio',
        'sufrir.cual': 'impulso',
        ...noBurn,
        ...price,
      }

      it('readies the grappler (charged, overcharged with Grappler II) and fires it for an automatic strong hit', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 30; i++) {
          const { state } = play(`grapple-${i}`, holding(['arpon', 'arpon-2']), 'ready-grappler', {
            'ready-grappler.stat': 'integridad',
            'ready-grappler.sobrecargar': 'si',
            'withstand-damage.peor': 'impulso',
            'withstand-damage.grave': 'maltrecha',
            ...noBurn,
          })
          const r = today(state, 'r-arpon') as string
          seen.add(r)
          expect(field(state, 'arpon', 'marcador')).toBe({ fuerte: 2, debil: 1, fallo: 0 }[r])
          if (r === 'fuerte') expect(state.party!.values.suministros).toBe(4)
          if (r === 'fallo') expect(state.party!.values.integridad).toBeLessThan(5)
        }
        expect(seen.size).toBe(3)
        // Fired overcharged: no dice, a strong hit, +2 momentum more; then empty.
        const charged = given(holding(['arpon', 'arpon-2']), {
          'characters.vex.items.arpon.marcador': '=2',
        })
        const fired = play('fire', charged, 'face-danger', {
          ...danger,
          'tirada.usar': 'si',
          'tirada.baza': 'arpon',
        }).state
        expect(today(fired, 'auto')).toBe(1)
        expect(today(fired, 'r-peligro')).toBe('fuerte')
        expect(who(fired).values.impulso).toBe(5)
        expect(field(fired, 'arpon', 'marcador')).toBe(0)
        // Not charged, no help.
        const cold = play('cold', holding(['arpon']), 'face-danger', {
          ...danger,
          'tirada.usar': 'si',
          'tirada.baza': 'arpon',
        })
        expect(today(cold.state, 'aprovecha')).toBe(0)
      })

      it('reads a being: +2 momentum and +1 to the next roll on a strong hit; Empath II influences it', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 30; i++) {
          const { state } = play(`read-${i}`, holding(['empatico', 'empatico-2']), 'read-being', {
            'read-being.influir': 'si',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-empatia') as string
          seen.add(r)
          const momentum = who(state).values.impulso
          if (r === 'fuerte') {
            expect(momentum).toBe(5)
            expect(who(state).values.mas).toBe(1)
          }
          if (r === 'debil') expect(momentum).toBe(4)
        }
        expect(seen.size).toBe(3)
      })

      it('takes out a minor foe from afar: entering the fray against the rest marks progress', () => {
        let hit: SessionState | undefined
        for (let i = 0; i < 30 && !hit; i++) {
          const { state } = play(`snipe-${i}`, holding(['francotirador']), 'snipe', {
            ...noBurn,
            ...price,
          })
          if (today(state, 'r-francotirador') === 'fuerte') hit = state
        }
        expect(today(hit!, 'abatido')).toBe(1)
        const fray = play('fray-sniped', hit!, 'enter-fray', {
          'enter-fray.contra': 'nadie',
          'enter-fray.rango': '1',
          'enter-fray.stat': 'filo',
          'enter-fray.opcion': 'impulso',
          ...noBurn,
        }).state
        const objective = who(fray).items!.find((i) => i.id === 'objetivo')!
        expect(objective.fields!.progreso).toBe(12)
        expect(today(fray, 'abatido')).toBe(0)
        // Not in a fight.
        expect(system().rules.actions!.snipe).toBeDefined()
      })

      it('a memorial work: 2 ticks on the bonds legacy on a strong hit, 1 on a weak one', () => {
        const seen = new Set<string>()
        for (let i = 0; i < 30; i++) {
          const { state } = play(`art-${i}`, holding(['artista', 'artista-3']), 'memorial', {
            'memorial.stat': 'corazon',
            ...noBurn,
            ...price,
          })
          const r = today(state, 'r-obra') as string
          seen.add(r)
          expect(who(state).values['legado-vinculos']).toBe({ fuerte: 2, debil: 1, fallo: 0 }[r])
        }
        expect(seen.size).toBe(3)
      })

      it('seeks a haven against the discoveries legacy: +2 in a recovery move there, lost on a miss', () => {
        const s = holding(['vanguardia'], {}, { 'legado-descubrimientos': 40 })
        let haven: SessionState | undefined
        for (let i = 0; i < 20 && !haven; i++) {
          const { state } = play(`haven-${i}`, s, 'seek-haven', { ...price })
          if (today(state, 'r-refugio') === 'fuerte') haven = state
        }
        expect(field(haven!, 'vanguardia', 'marcador')).toBe(2)
        // Healing there, leveraging the haven: +2 to the roll; a miss there, no longer safe.
        let missed = false
        for (let i = 0; i < 40 && !missed; i++) {
          const { state } = play(`rest-${i}`, haven!, 'heal', {
            'tirada.usar': 'si',
            'tirada.baza': 'vanguardia',
            'heal.coste': 'impulso',
            ...noBurn,
            ...price,
          })
          expect(today(state, 'aprovecha')).toBe(1)
          if (today(state, 'resultado') !== 'fallo') continue
          missed = true
          expect(field(state, 'vanguardia', 'marcador')).toBe(0)
        }
        expect(missed).toBe(true)
      })

      it('gives basic care with Healer III: 1 or 2 health to everyone above 0, for a supply', () => {
        const hurt = given(holding(['sanador', 'sanador-3']), {
          'characters.vex.values.salud': '=2',
          'characters.rho.values.salud': '=1',
        })
        const seen = new Set<number>()
        for (let i = 0; i < 20; i++) {
          const { state } = play(`care-${i}`, hurt, 'basic-care', {
            'basic-care.aliados': ['rho'],
            'basic-care.acompanantes': [],
          })
          const care = today(state, 'cuidado') as number
          seen.add(care)
          expect(who(state).values.salud).toBe(2 + care)
          expect(who(state, 'rho').values.salud).toBe(1 + care)
          expect(state.party!.values.suministros).toBe(4)
        }
        expect([...seen].sort()).toEqual([1, 2])
      })

      it('lets the armor take the hit with Armored III: no harm, broken on a 1-3', () => {
        const seen = new Set<number>()
        for (let i = 0; i < 20; i++) {
          const { state, asked } = play(
            `armor-${i}`,
            holding(['acorazado', 'acorazado-3']),
            'endure-harm',
            {
              'endure-harm.dano': '3',
              'endure-harm.armadura': 'si',
            },
          )
          expect(who(state).values.salud).toBe(5)
          expect(asked).not.toContain('endure-harm.resistir')
          seen.add(field(state, 'acorazado', 'rota') as number)
        }
        expect([...seen].sort()).toEqual([0, 1])
      })

      it('demolitionist: a challenge die at or under the charge makes a weak hit strong; else the action die a miss', () => {
        let changed = 0
        for (let i = 0; i < 60; i++) {
          const { state } = play(`boom-${i}`, holding(['dinamitero']), 'face-danger', {
            ...danger,
            'tirada.usar': 'si',
            'tirada.baza': 'dinamitero',
            'tirada.carga': '3',
          })
          const e = today(state, 'explosion')
          const [d1, d2, dado] = ['desafio1', 'desafio2', 'dado'].map(
            (k) => today(state, k) as number,
          )
          if (e === 'fuerte') {
            expect(Math.min(d1, d2)).toBeLessThanOrEqual(3)
            expect(today(state, 'resultado')).toBe('fuerte')
          }
          if (e === 'fallo') {
            expect(Math.min(d1, d2)).toBeGreaterThan(3)
            expect(dado).toBeLessThanOrEqual(3)
            expect(today(state, 'resultado')).toBe('fallo')
          }
          if (e !== 'ninguna') changed++
        }
        expect(changed).toBeGreaterThan(0)
      })

      it('keeps a firing position with Ace II: the Strike’s action die preset to it', () => {
        const kept = given(holding(['as', 'as-2']), {
          'characters.vex.items.as.marcador': '=5',
          'characters.vex.items.objetivo': 1,
          'characters.vex.conditions.en-control': true,
        })
        const strike = play('ace-strike', kept, 'strike', {
          'strike.stat': 'filo',
          'tirada.usar': 'si',
          'tirada.baza': 'as-2',
          ...noBurn,
          ...price,
        }).state
        expect(today(strike, 'dado')).toBe(5)
        const r = today(strike, 'resultado')
        expect(field(strike, 'as', 'marcador')).toBe(r === 'fuerte' ? 5 : 0)
      })

      it('offers the rerolls that add, each where the card says, and gives the roll its add first', () => {
        // Tech: a weak hit leveraging it, +1 more before rolling again (+2 with Looper III).
        let weak: { s: SessionState; st: SessionState } | undefined
        for (let i = 0; i < 40 && !weak; i++) {
          const s = holding(['tecnico', 'bucle', 'bucle-3'])
          const st = play(
            `tech-${i}`,
            s,
            'face-danger',
            {
              ...danger,
              'tirada.usar': 'si',
              'tirada.baza': 'tecnico',
            },
            recorded(`tech-${i}`),
          ).state
          if (today(st, 'resultado') === 'debil') weak = { s, st }
        }
        const offers = offersOf(weak!.s, weak!.st).map((o) => o.action)
        expect(offers).toContain('repetir-tecnico')
        expect(offers).not.toContain('repetir-diplomatico')
        expect(who(before(weak!.st, 'repetir-tecnico')).values.mas).toBe(2)
        // Looper: a miss on a suffer move; Lose Momentum (-2) before rolling again.
        let missed: { s: SessionState; st: SessionState } | undefined
        for (let i = 0; i < 40 && !missed; i++) {
          const s = holding(['bucle'])
          const st = play(
            `loop-${i}`,
            s,
            'endure-harm',
            {
              'endure-harm.dano': '1',
              'endure-harm.resistir': 'si',
              'endure-harm.stat': 'hierro',
              'endure-harm.peor': 'impulso',
              ...noBurn,
            },
            recorded(`loop-${i}`),
          ).state
          if (today(st, 'r-dano') === 'fallo') missed = { s, st }
        }
        expect(today(missed!.st, 'ultima')).toBe('endure-harm')
        expect(offersOf(missed!.s, missed!.st).map((o) => o.action)).toContain('repetir-bucle')
        const m = who(missed!.st).values.impulso as number
        expect(who(before(missed!.st, 'repetir-bucle')).values.impulso).toBe(m - 2)
        // A failed Face Danger is no suffer move.
        let plain: { s: SessionState; st: SessionState } | undefined
        for (let i = 0; i < 40 && !plain; i++) {
          const s = holding(['bucle'])
          const st = play(`noloop-${i}`, s, 'face-danger', danger, recorded(`noloop-${i}`)).state
          if (today(st, 'r-peligro') === 'fallo') plain = { s, st }
        }
        expect(offersOf(plain!.s, plain!.st).map((o) => o.action)).not.toContain('repetir-bucle')
        // Expanded Hold II: +cargo before rolling again, -1 cargo after.
        const hold = given(holding(['bodega', 'bodega-2']), {
          'characters.vex.items.bodega.marcador': '=2',
        })
        expect(who(before(hold, 'repetir-bodega')).values.mas).toBe(2)
      })

      it('Tech II: Withstand Damage rolled again with +wits, a weak hit counting as a miss', () => {
        const s = given(holding(['tecnico', 'tecnico-2']), {}) as SessionState
        const set = before(s, 'repetir-tecnico-2')
        expect(today(set, 'tecnico-2')).toBe(1)
        expect(who(set).values.impulso).toBe(0)
        for (let i = 0; i < 30; i++) {
          const { state } = play(`reboot-${i}`, set, 'withstand-damage', {
            'withstand-damage.dano': '1',
            'withstand-damage.resistir': 'si',
            'withstand-damage.peor': 'impulso',
            'withstand-damage.grave': 'maltrecha',
            ...noBurn,
          })
          expect(today(state, 'con')).toBe('ingenio')
          expect(today(state, 'r-nave')).not.toBe('debil')
          expect(today(state, 'tecnico-2')).toBe(0)
        }
      })

      it('unleashes all the missiles before a decisive action: its challenge dice rolled again', () => {
        const armed = given(holding(['misiles', 'misiles-3']), {
          'characters.vex.items.misiles.marcador': '=5',
          'characters.vex.items.objetivo': 1,
        })
        let salvo: SessionState | undefined
        for (let i = 0; i < 20 && !salvo; i++) {
          const { state } = play(`salvo-${i}`, armed, 'launch-missiles')
          expect(field(state, 'misiles', 'marcador')).toBe(0)
          if (today(state, 'misiles') === 1) salvo = state
        }
        const decisive = play(
          'decisive',
          salvo!,
          'take-decisive-action',
          { ...price },
          recorded('d'),
        ).state
        expect(today(decisive, 'lanzados')).toBe(1)
        expect(offersOf(salvo!, decisive).map((o) => o.action)).toContain('repetir-misiles')
      })

      it('loops back to a link with Looper II: health and supply as they were, no burning momentum', () => {
        const s = holding(['bucle', 'bucle-2'])
        const linked = play('link', s, 'create-link').state
        expect(field(linked, 'bucle-2', 'enlace')).toBe(1)
        const hurt = given(linked, {
          'characters.vex.values.salud': '=1',
          'party.values.suministros': '=2',
        })
        const { state, asked } = play('loop', hurt, 'loop-back', {
          'loop-back.hueco': '4',
          'endure-stress.peor': 'impulso',
          ...price,
        })
        expect(asked).not.toContain('tirada-dados.quemar')
        expect(who(state).values.salud).toBe(5)
        expect(state.party!.values.suministros).toBe(5)
        expect(field(state, 'bucle-2', 'enlace')).toBe(0)
      })
    })

    describe('automatic hits, what holds by itself and what Fulfill Your Vow reads (step 8c2c)', () => {
      const rules = () => partyOf(system())
      const holding = (items: string[], party: Record<string, unknown> = {}, values = {}) =>
        applyResult(
          crew(values, party),
          { effects: Object.fromEntries(items.map((i) => [`characters.vex.items.${i}`, 1])) },
          {},
          rules(),
        )
      const given = (s: SessionState, effects: Record<string, unknown>) =>
        applyResult(s, { effects: effects as never }, {}, rules())
      const field = (s: SessionState, id: string, key: string, who_ = 'vex') =>
        who(s, who_).items!.find((i) => i.id === id)?.fields?.[key]
      const has = (s: SessionState, id: string, who_ = 'vex') =>
        who(s, who_).items!.some((i) => i.id === id)
      const sheetNow = (s: SessionState, who_ = 'vex') =>
        valuesNow(system().sheet!.def, who(s, who_))
      const danger = {
        'face-danger.stat': 'ingenio',
        'sufrir.cual': 'impulso',
        ...noBurn,
        ...price,
      }
      /** Her vow (`voto`) of that rank, progress and kind of quest. */
      const vowed = (s: SessionState, rango: number, progreso: number, mision = 0) => {
        const vex = who(s)
        const items = [
          ...(vex.items ?? []),
          {
            id: 'voto',
            key: 'voto',
            count: 1,
            place: 'votos',
            tags: ['voto'],
            fields: { rango, progreso, mision },
          },
        ]
        return {
          ...s,
          members: s.members!.map((m) => (m.id === 'vex' ? { ...m, items } : m)),
        } as SessionState
      }

      it('Fugitive improves a result to a strong hit, the hunters closer; never with the clock full', () => {
        let improved = 0
        for (let i = 0; i < 20; i++) {
          const { state, asked } = play(`fugitive-${i}`, holding(['fugitivo']), 'face-danger', {
            ...danger,
            'fugitive-improve.mejorar': 'si',
          })
          expect(today(state, 'r-peligro')).toBe('fuerte')
          const was = asked.includes('fugitive-improve.mejorar')
          if (was) improved++
          expect(field(state, 'fugitivo', 'marcador')).toBe(was ? 1 : 0)
        }
        expect(improved).toBeGreaterThan(0)
        const full = given(holding(['fugitivo']), {
          'characters.vex.items.fugitivo.marcador': '=4',
        })
        for (let i = 0; i < 10; i++) {
          const { asked } = play(`found-${i}`, full, 'face-danger', danger)
          expect(asked).not.toContain('fugitive-improve.mejorar')
        }
        // Overcome or escaped: the clock reset, a tick on the quests legacy.
        const shaken = play('shake', full, 'escape-hunters').state
        expect(field(shaken, 'fugitivo', 'marcador')).toBe(0)
        expect(who(shaken).values['legado-misiones']).toBe(1)
      })

      it('Kinetic III: at max momentum, reset it for an automatic strong hit; not below it', () => {
        const kinetic = { ...danger, 'tirada.usar': 'si', 'tirada.baza': 'cinetico-3' }
        const { state, asked } = play(
          'kinetic',
          holding(['cinetico', 'cinetico-3'], {}, { impulso: 10 }),
          'face-danger',
          kinetic,
        )
        expect(asked).not.toContain('tirada-dados.quemar')
        expect([today(state, 'auto'), today(state, 'r-peligro')]).toEqual([1, 'fuerte'])
        // Reset to +2, then the strong hit's +1.
        expect(who(state).values.impulso).toBe(3)
        const low = play(
          'kinetic-low',
          holding(['cinetico', 'cinetico-3'], {}, { impulso: 6 }),
          'face-danger',
          kinetic,
        )
        expect(today(low.state, 'aprovecha')).toBe(0)
        expect(today(low.state, 'auto')).toBe(0)
      })

      it("a Gearhead's device: readied on a hit as you Secure an Advantage, then one automatic strong hit", () => {
        let ready: SessionState | undefined
        for (let i = 0; i < 20 && !ready; i++) {
          const { state } = play(`device-${i}`, holding(['manitas-3']), 'secure-advantage', {
            'secure-advantage.stat': 'ingenio',
            'secure-advantage.opcion': 'mas',
            'tirada.usar': 'si',
            'tirada.baza': 'manitas-3',
            'tirada.opcion': 'a',
            ...noBurn,
            ...price,
          })
          if (today(state, 'r-ventaja') === 'fallo')
            expect(field(state, 'manitas', 'marcador')).toBe(0)
          else ready = state
        }
        expect(field(ready!, 'manitas', 'marcador')).toBe(1)
        const use = {
          ...danger,
          'tirada.usar': 'si',
          'tirada.baza': 'manitas-3',
          'tirada.opcion': 'b',
        }
        const used = play('device-used', ready!, 'face-danger', use).state
        expect(today(used, 'r-peligro')).toBe('fuerte')
        expect(field(used, 'manitas', 'marcador')).toBe(0)
        // Spent: no help the second time.
        const again = play('device-again', used, 'face-danger', use).state
        expect(today(again, 'aprovecha')).toBe(0)
      })

      it('Sleuth III and Homesteader II: an automatic weak hit, no dice', () => {
        const { state } = play(
          'informant',
          holding(['detective', 'detective-3']),
          'make-connection',
          {
            'make-connection.rango': '2',
            'tirada.usar': 'si',
            'tirada.baza': 'detective-3',
            ...noBurn,
            ...price,
          },
        )
        expect([today(state, 'auto'), today(state, 'r-contacto')]).toEqual([2, 'debil'])
        expect(who(state).items!.some((i) => i.place === 'contactos')).toBe(true)
        // Homesteader II's first choice: don't linger.
        const home = play('home', holding(['arraigado', 'arraigado-2']), 'sojourn', {
          'tirada.usar': 'si',
          'tirada.baza': 'arraigado-2',
          'tirada.opcion': 'a',
          'sojourn-recover.uno': 'hearten',
          ...noBurn,
          ...price,
        }).state
        expect([today(home, 'auto'), today(home, 'r-estancia')]).toEqual([2, 'debil'])
      })

      it('Navigator III makes a weak hit or miss of an expedition strong, once per expedition, yours or an ally’s', () => {
        const bound = (s: SessionState) =>
          ({
            ...stepTrip(options('to-9'), s, { type: 'setDestination', place: '9' }).state,
            acting: 'vex',
          }) as SessionState
        const answers = {
          'undertake-expedition.rango': '3',
          'undertake-expedition.enfoque': 'filo',
          'undertake-expedition.coste': 'peligro',
          'undertake-expedition.trazar': 'si',
          ...noBurn,
          ...price,
        }
        // Rho holds it: Vex's expedition reads it.
        const s = bound(
          applyResult(
            crew(),
            { effects: { 'characters.rho.items.navegante-3': 1 } as never },
            {},
            rules(),
          ),
        )
        let plotted: SessionState | undefined
        for (let i = 0; i < 30 && !plotted; i++) {
          const { state, asked } = play(`plot-${i}`, s, 'undertake-expedition', answers)
          if (!asked.includes('undertake-expedition.trazar')) continue
          expect(today(state, 'r-expedicion')).toBe('fuerte')
          expect(field(state, 'navegante-3', 'marcador', 'rho')).toBe(1)
          plotted = state
        }
        expect(plotted).toBeDefined()
        for (let i = 0; i < 15; i++) {
          const { asked } = play(`plot-again-${i}`, plotted!, 'undertake-expedition', answers)
          expect(asked).not.toContain('undertake-expedition.trazar')
        }
        // A new expedition: unused again, offered on its first weak hit or miss.
        const next = given(plotted!, { 'party.values.rango-expedicion': '=0' })
        for (let i = 0; i < 30; i++) {
          const { state, asked } = play(`plot-new-${i}`, next, 'undertake-expedition', {
            ...answers,
            'undertake-expedition.trazar': 'no',
          })
          if (today(state, 'r-expedicion') === 'fuerte') continue
          expect(asked).toContain('undertake-expedition.trazar')
          expect(field(state, 'navegante-3', 'marcador', 'rho')).toBe(0)
          return
        }
        throw new Error('no weak hit nor miss')
      })

      it('raises the reset by itself: Veteran in a fight, Voidborn aboard; Survivor III excuses one lasting effect', () => {
        const opts = { system: system(), world: flat, locale: 'es' }
        let s = holding(['veterano', 'nacido-vacio'])
        s = settleTrip(opts, s).state
        expect(sheetNow(s).reinicio).toBe(2)
        s = settleTrip(opts, given(s, { 'characters.vex.items.objetivo': 1 })).state
        expect(sheetNow(s).reinicio).toBe(3)
        s = settleTrip(opts, { ...s, travel: { ...s.travel, mode: 'nave' } }).state
        expect(sheetNow(s).reinicio).toBe(4)
        let t = holding(['superviviente', 'superviviente-3'])
        t = settleTrip(opts, given(t, { 'characters.vex.conditions.traumatizado': true })).state
        expect(sheetNow(t)).toMatchObject({ 'impulso-max': 10, reinicio: 2 })
        t = settleTrip(opts, given(t, { 'characters.vex.conditions.danado': true })).state
        expect(sheetNow(t)).toMatchObject({ 'impulso-max': 9, reinicio: 1 })
      })

      it('Veteran: burning momentum in a fight adds +1 on the next move', () => {
        const s = given(holding(['veterano'], {}, { impulso: 10 }), {
          'characters.vex.items.objetivo': 1,
        })
        for (let i = 0; i < 30; i++) {
          const { state, asked } = play(`veteran-${i}`, s, 'face-danger', {
            ...danger,
            'tirada-dados.quemar': 'si',
          })
          if (!asked.includes('tirada-dados.quemar')) continue
          expect(who(state).values.mas).toBe(1)
          return
        }
        throw new Error('nothing to burn')
      })

      it('Fated: a box of the background vow ticks the quests legacy; its fulfilling a strong hit; Fated II at death', () => {
        // Three ticks on the epic background vow: the fourth fills a box.
        let s = holding(['predestinado', 'predestinado-2'])
        s = given(s, { 'characters.vex.items.trasfondo.progreso': '=3' })
        const box = play('fated-box', s, 'reach-milestone', {
          'reach-milestone.voto': 'trasfondo',
        }).state
        expect(who(box).values['legado-misiones']).toBe(1)
        const tick = play('fated-tick', box, 'reach-milestone', {
          'reach-milestone.voto': 'trasfondo',
        }).state
        expect(who(tick).values['legado-misiones']).toBe(1)
        // Facing death: an automatic strong hit, then an impact until a milestone on it.
        const { state, asked } = play('fated-death', s, 'face-death', { 'face-death.hora': 'si' })
        expect(asked).not.toContain('tirada-dados.quemar')
        expect(today(state, 'r-muerte')).toBe('fuerte')
        expect(field(state, 'predestinado-2', 'marcador')).toBe(1)
        const opts = { system: system(), world: flat, locale: 'es' }
        const marked = settleTrip(opts, state).state
        expect(sheetNow(marked)).toMatchObject({ 'impulso-max': 9, reinicio: 1 })
        const again = play('fated-again', marked, 'face-death', {})
        expect(again.asked).not.toContain('face-death.hora')
        const freed = play('fated-free', marked, 'reach-milestone', {
          'reach-milestone.voto': 'trasfondo',
        }).state
        expect(field(freed, 'predestinado-2', 'marcador')).toBe(0)
        // Fulfilling the background vow: no dice, a strong hit.
        const end = play('fated-end', s, 'fulfill-vow', { 'fulfill-vow.voto': 'trasfondo' }).state
        expect(today(end, 'r-cumplir')).toBe('fuerte')
        expect(has(end, 'trasfondo')).toBe(false)
      })

      it('asks the kind of quest only of the cards that read it, at the ranks they ask', () => {
        const swear = (s: SessionState, rango: string) =>
          play(`kind-${rango}`, s, 'swear-vow', {
            'swear-vow.rango': rango,
            'swear-vow.a-quien': 'nadie',
            'swear-vow.mision': '0',
            ...noBurn,
          })
        expect(swear(crew(), '3').asked).not.toContain('swear-vow.mision')
        const lore = swear(holding(['cazador-saberes', 'mercenario']), '2')
        expect(lore.offered['swear-vow.mision']).toEqual(['0', '3'])
        expect(
          swear(holding(['cazador-saberes', 'mercenario']), '3').offered['swear-vow.mision'],
        ).toEqual(['0', '2', '3'])
        const sworn = play('kind-lore', holding(['cazador-saberes']), 'swear-vow', {
          'swear-vow.rango': '3',
          'swear-vow.a-quien': 'nadie',
          'swear-vow.mision': '2',
          ...noBurn,
        }).state
        expect(who(sworn).items!.find((i) => i.key === 'voto')!.fields).toMatchObject({ mision: 2 })
      })

      it('Lore Hunter: +2 momentum at a milestone of its quest, 2 discovery ticks fulfilling it', () => {
        const s = vowed(holding(['cazador-saberes']), 3, 36, 2)
        const mile = play('lore-mile', s, 'reach-milestone', {
          'reach-milestone.voto': 'voto',
        }).state
        expect(who(mile).values.impulso).toBe(4)
        for (let i = 0; i < 20; i++) {
          const { state } = play(`lore-${i}`, s, 'fulfill-vow', {
            'fulfill-vow.voto': 'voto',
            'fulfill-vow.arreglar': 'no',
            'fulfill-vow.fallo': 'recomprometerse',
          })
          const hit = today(state, 'r-cumplir') !== 'fallo'
          expect(who(state).values['legado-descubrimientos']).toBe(hit ? 2 : 0)
        }
      })

      it('Mercenary: the legacy reward a rank higher, an extra box when epic', () => {
        for (const [rango, reward] of [
          [3, 8],
          [5, 16],
        ] as const) {
          for (let i = 0; i < 30; i++) {
            const { state } = play(
              `war-${rango}-${i}`,
              vowed(holding(['mercenario']), rango, 40, 3),
              'fulfill-vow',
              {
                'fulfill-vow.voto': 'voto',
                'fulfill-vow.arreglar': 'no',
                'fulfill-vow.fallo': 'recomprometerse',
              },
            )
            if (today(state, 'r-cumplir') !== 'fuerte') continue
            expect(who(state).values['legado-misiones']).toBe(reward)
            break
          }
        }
        // Not a war: as usual.
        const { state } = play('no-war', vowed(holding(['mercenario']), 3, 40, 0), 'fulfill-vow', {
          'fulfill-vow.voto': 'voto',
          'fulfill-vow.arreglar': 'no',
          'fulfill-vow.fallo': 'recomprometerse',
        })
        if (today(state, 'r-cumplir') === 'fuerte')
          expect(who(state).values['legado-misiones']).toBe(4)
      })

      it('Diplomat, Devotant II, Slayer II, Homesteader: 2 bonds ticks for their quest fulfilled', () => {
        const cases: [string[], number, number, number][] = [
          [['diplomatico'], 5, 3, 2],
          [['diplomatico'], 5, 2, 0],
          [['devoto', 'devoto-2'], 6, 4, 2],
          [['cazamonstruos', 'cazamonstruos-2'], 7, 3, 2],
          [['arraigado'], 8, 3, 2],
          [['arraigado'], 5, 3, 0],
        ]
        for (const [cards, mision, rango, ticks] of cases) {
          const { state } = play(
            `bonds-${mision}-${rango}`,
            vowed(holding(cards), rango, 40, mision),
            'fulfill-vow',
            {
              'fulfill-vow.voto': 'voto',
              'fulfill-vow.arreglar': 'si',
              'swear-vow.rango': '1',
              'swear-vow.a-quien': 'nadie',
              ...noBurn,
            },
          )
          if (today(state, 'r-cumplir') === 'fallo') continue
          expect(who(state).values['legado-vinculos'], cards.join()).toBe(ticks)
        }
      })

      it('Oathbreaker: its marked vow fulfilled redeems you (a stat +1, the card gone for good); forsaken, the impact kept', () => {
        const s = vowed(
          given(holding(['perjuro']), { 'characters.vex.items.perjuro.marcador': '=1' }),
          4,
          40,
          9,
        )
        for (let i = 0; i < 30; i++) {
          const { state } = play(`redeem-${i}`, s, 'fulfill-vow', {
            'fulfill-vow.voto': 'voto',
            'fulfill-vow.stat': 'ingenio',
            'fulfill-vow.arreglar': 'no',
          })
          if (today(state, 'r-cumplir') === 'fallo') continue
          expect(has(state, 'perjuro')).toBe(false)
          expect(who(state).values).toMatchObject({ ingenio: 2, redimido: 1 })
          break
        }
        const { state } = play('forsake-redemption', s, 'forsake-vow', {
          'forsake-vow.voto': 'voto',
          'forsake-vow.estres': 'no',
        })
        expect(has(state, 'perjuro')).toBe(false)
        expect(who(state).conditions).toHaveProperty('perjuro-conservado')
      })

      it('Haunted III: gained in service to the spirit; let go for bonds ticks, or bolstered for momentum', () => {
        const s = vowed(holding(['embrujado', 'embrujado-2']), 4, 40, 10)
        for (let i = 0; i < 30; i++) {
          const { state } = play(`spirit-${i}`, s, 'fulfill-vow', {
            'fulfill-vow.voto': 'voto',
            'fulfill-vow.espiritu': 'soltar',
            'fulfill-vow.arreglar': 'no',
          })
          if (today(state, 'r-cumplir') === 'fallo') continue
          // Three abilities marked: 6 ticks; the asset discarded.
          expect(who(state).values['legado-vinculos']).toBe(6)
          expect(has(state, 'embrujado')).toBe(false)
          expect(has(state, 'embrujado-3')).toBe(false)
          break
        }
        for (let i = 0; i < 30; i++) {
          const { state } = play(`bolster-${i}`, s, 'fulfill-vow', {
            'fulfill-vow.voto': 'voto',
            'fulfill-vow.espiritu': 'reforzar',
            'fulfill-vow.arreglar': 'no',
          })
          if (today(state, 'r-cumplir') === 'fallo') continue
          expect(field(state, 'embrujado-3', 'marcador')).toBe(1)
          return
        }
        throw new Error('no hit')
      })

      it('Fugitive III and Courier II read the quest fulfilled', () => {
        for (let i = 0; i < 30; i++) {
          const { state } = play(
            `name-${i}`,
            vowed(holding(['fugitivo']), 4, 40, 11),
            'fulfill-vow',
            {
              'fulfill-vow.voto': 'voto',
              'fulfill-vow.arreglar': 'no',
            },
          )
          if (today(state, 'r-cumplir') === 'fallo') continue
          expect(has(state, 'fugitivo-3')).toBe(true)
          break
        }
        // A courier mission for a connection with no bond: progress twice on it.
        let s = vowed(holding(['mensajero', 'mensajero-2', 'contacto']), 1, 40, 1)
        s = given(s, { 'characters.vex.items.contacto.rango': '=2' })
        for (let i = 0; i < 30; i++) {
          const { state } = play(`courier-${i}`, s, 'fulfill-vow', {
            'fulfill-vow.voto': 'voto',
            'fulfill-vow.relacion': 'contacto',
            'fulfill-vow.arreglar': 'no',
          })
          if (today(state, 'r-cumplir') === 'fallo') continue
          expect(field(state, 'contacto', 'progreso')).toBe(16)
          return
        }
        throw new Error('no hit')
      })

      it("Marked II: a miss again stains your reputation; at six, the asset's gone", () => {
        let s = holding(['condecorado', 'condecorado-2'])
        let missed: SessionState | undefined
        for (let i = 0; i < 40 && !missed; i++) {
          const st = play(`marked-${i}`, s, 'face-danger', danger).state
          if (today(st, 'r-peligro') === 'fallo') missed = st
        }
        const after = (st: SessionState) =>
          stepTrip(options('marked'), st, {
            type: 'rolledAgain',
            id: 'repetir-reputacion',
            who: 'vex',
          }).state
        const once = after(missed!)
        expect(field(once, 'condecorado-2', 'marcador')).toBe(1)
        s = given(missed!, { 'characters.vex.items.condecorado-2.marcador': '=5' })
        const gone = after(s)
        expect(has(gone, 'condecorado')).toBe(false)
        expect(has(gone, 'condecorado-2')).toBe(false)
      })

      it('Snub Fighter III tallies victories: every fifth, 2 quests ticks', () => {
        let s = holding(['caza', 'caza-3'])
        for (let i = 0; i < 4; i++) s = play(`victory-${i}`, s, 'victory-mark').state
        expect(field(s, 'caza-3', 'marcador')).toBe(4)
        expect(who(s).values['legado-misiones']).toBe(0)
        s = play('victory-5', s, 'victory-mark').state
        expect(field(s, 'caza-3', 'marcador')).toBe(0)
        expect(who(s).values['legado-misiones']).toBe(2)
      })

      it('Blademaster III: a vow bound to the blade fills its box on a hit; cleared to reroll a miss', () => {
        let bound: SessionState | undefined
        for (let i = 0; i < 20 && !bound; i++) {
          const { state } = play(
            `blade-${i}`,
            holding(['maestro-hoja', 'maestro-hoja-3']),
            'swear-vow',
            {
              'swear-vow.rango': '2',
              'swear-vow.a-quien': 'nadie',
              'tirada.usar': 'si',
              'tirada.baza': 'maestro-hoja-3',
              ...noBurn,
            },
          )
          if (today(state, 'r-juramento') !== 'fallo') bound = state
        }
        expect(field(bound!, 'maestro-hoja', 'marcador')).toBe(1)
        const cleared = stepTrip(options('blade'), bound!, {
          type: 'rolledAgain',
          id: 'repetir-hoja',
          who: 'vex',
        }).state
        expect(field(cleared, 'maestro-hoja', 'marcador')).toBe(0)
      })
    })

    it('asks the oracle: a yes on the odds or less, the reverse of Ironsworn', () => {
      const engine = createOracleEngine({ registry, random: seeded('ask') })
      for (let i = 0; i < 60; i++) {
        const out = engine.resolve('starforged/ask', { odds: 'likely' }).resolution
        const roll = out.rolls[0]!.total
        expect(out.entry!.startsWith('yes')).toBe(roll <= 75)
      }
      const { state } = play('ask', crew(), 'ask-the-oracle', { 'ask-the-oracle.odds': 'likely' })
      expect(today(state, 'odds')).toBe('likely')
    })
  })
})

/** Launching a campaign (the Rulebook, CC BY-NC-SA): a pack of its own beside Starforged. */
describe.skipIf(!bundledPacks.some((p) => p.personal && p.root === 'starforged-world'))(
  'Starforged: launching your campaign',
  () => {
    const { registry, diagnostics } = loadPacks(engineFiles(bundledPacks))

    it('loads without problems', () => {
      const own = diagnostics.filter((d) => d.pack === 'starforged-world')
      expect(own.map(formatDiagnostic)).toEqual([])
    })

    it('rolls the fourteen truths at once, each with its quest starter and its own choice', () => {
      for (const seed of ['a', 'b', 'c', 'd', 'e']) {
        const engine = createOracleEngine({ registry, random: seeded(seed) })
        const text = engine.resolve('starforged-world/verdades').resolution.text ?? ''
        expect(text.match(/Ejemplo de misión:/g)).toHaveLength(14)
        // A sub-choice is always filled in.
        expect(text).not.toMatch(/: \.|\{\{/)
      }
      const english = createOracleEngine({ registry, random: seeded('en'), locale: 'en' })
      const en = english.resolve('starforged-world/verdades').resolution.text ?? ''
      expect(en.match(/Quest starter:/g)).toHaveLength(14)
      expect(en).toContain('**Horrors.**')
      // Every option of a category with a choice of its own names what it rolled.
      const cataclysm = createOracleEngine({ registry, random: seeded('cat') })
      const seen = new Set<string>()
      for (let i = 0; i < 60; i++) {
        const r = cataclysm.resolve('starforged-world/verdad-cataclismo').resolution
        seen.add(r.entry!)
        expect(r.children[0]?.source).toMatch(/^starforged-world\/verdad-cataclismo-/)
        expect(r.text).not.toContain('{{')
      }
      expect([...seen].sort()).toEqual(['a', 'b', 'c'])
    })

    it('makes a starting sector by its region: four, three or two settlements, a planet only for those on or around one', () => {
      const engine = createOracleEngine({ registry, random: seeded('sector') })
      const count = { terminus: 4, outlands: 3, expanse: 2 }
      for (const [region, n] of Object.entries(count))
        for (let i = 0; i < 20; i++) {
          const r = engine.resolve(`starforged-world/sector-${region}`).resolution
          const text = r.text ?? ''
          expect(text.match(/Población:/g), region).toHaveLength(n)
          expect(text.match(/Su estrella:/g), region).toHaveLength(n)
          expect(text).not.toContain('{{')
          expect(text).toContain('Tu contacto')
        }
      // A deep-space settlement has no planet; one on or around a planet always has it.
      let deep = 0
      let near = 0
      for (let i = 0; i < 80; i++) {
        const text =
          engine.resolve('starforged-world/sector-asentamiento', { region: 'expanse' }).resolution
            .text ?? ''
        if (text.includes('espacio profundo')) {
          deep++
          expect(text).not.toContain('Su planeta')
        } else {
          near++
          expect(text).toMatch(/Su planeta: \S/)
        }
      }
      expect(deep).toBeGreaterThan(0)
      expect(near).toBeGreaterThan(0)
      const english = createOracleEngine({ registry, random: seeded('en'), locale: 'en' })
      const en = english.resolve('starforged-world/sector-outlands').resolution.text ?? ''
      expect(en).toContain('Population:')
      expect(en).toContain('in the Outlands')
    })

    it('rolls a start for your character and an inciting incident, in Spanish and English', () => {
      const engine = createOracleEngine({ registry, random: seeded('start') })
      const english = createOracleEngine({ registry, random: seeded('start'), locale: 'en' })
      expect(engine.resolve('starforged-world/comienzo').resolution.text).toContain('**Sendas.**')
      expect(english.resolve('starforged-world/comienzo').resolution.text).toContain('**Paths.**')
      for (const id of ['incidente', 'sector-problema', 'trasfondo'])
        expect(english.resolve(`starforged-world/${id}`).resolution.text, id).toMatch(/^[A-Z]/)
    })
  },
)
