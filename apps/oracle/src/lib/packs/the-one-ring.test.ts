import { diceFacts } from '@open-tabletop/dice'
import { createOracleEngine, formatDiagnostic, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import {
  advanceMember,
  newMember,
  applyResult,
  partyOf,
  startTrip,
  stepTrip,
  travelSystems,
  type SessionState,
} from '@open-tabletop/session'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import {
  advanceSheet,
  advancesReady,
  buildProblems,
  settleCharacter,
  valuesNow,
} from '@open-tabletop/character-engine'
import { engineFiles } from '@open-tabletop/pack-ui'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { describe, expect, it } from 'vitest'

/**
 * The One Ring: a personal-use pack (packs-private/, a private checkout), so these skip
 * elsewhere. They play its rules (the skill roll and its dice), not its texts.
 */
const here = bundledPacks.some((p) => p.personal && p.root === 'the-one-ring')

/** What the journal says, in Spanish (it keeps each line in every language the pack has). */
const es = (text: unknown): string =>
  typeof text === 'object' && text !== null && 'es' in text
    ? String((text as Record<string, unknown>).es)
    : String(text)

describe.skipIf(!here)('The One Ring (personal use)', () => {
  const packs = bundledPacks.filter((p) => p.root === 'core' || p.root === 'the-one-ring')
  const { registry, diagnostics } = loadPacks(engineFiles(packs))
  const system = travelSystems(registry).systems.find((s) => s.id === 'the-one-ring')!
  const world: TravelWorld = {
    km: () => 16,
    place: () => ({ terrain: 'plains' }),
    neighbors: () => [],
    distance: () => 0,
    connections: () => [],
  }

  /** A hero with Fuerza 5 (TN 15), Alerta 2, as the book's Hanar; what else it says. */
  const hero = (more: { conditions?: string[]; tags?: string[]; esperanza?: number } = {}) => {
    const m = newMember(partyOf(system), { id: 'hanar', name: 'Hanar' })
    m.values = {
      ...m.values,
      fuerza: 5,
      'no-fuerza': 15,
      alerta: 2,
      esperanza: more.esperanza ?? 10,
    }
    m.conditions = Object.fromEntries((more.conditions ?? []).map((c) => [c, {}]))
    m.tags = more.tags ?? []
    return m
  }

  /** A skill roll of Alerta, answering its questions; the Oracle's result and the state. */
  function roll(
    seed: number,
    member = hero(),
    answers: { esperanza?: string; apoyo?: string } = {},
  ) {
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'es',
    }
    const { session } = startTrip({ system, location: 'a', members: [member], time: 9 * 60 })
    let out = stepTrip(options, { ...session, acting: 'hanar' } as SessionState, {
      type: 'action',
      id: 'habilidad',
    })
    const entries = [...out.entries]
    for (let i = 0; i < 4 && out.state.travel.waiting?.ask; i++) {
      const asked = out.state.travel.waiting.ask
      const choice =
        asked === 'habilidad'
          ? 'alerta'
          : asked === 'esperanza'
            ? (answers.esperanza ?? 'no')
            : (answers.apoyo ?? 'no')
      out = stepTrip(options, out.state, { type: 'resume', choice })
      entries.push(...out.entries)
    }
    const said = entries.find((e) => e.code === 'ORACLE_RESULT')
    const value = said?.data?.value as
      { entry?: string; rolls?: Parameters<typeof diceFacts>[0][] } | undefined
    return {
      state: out.state,
      said,
      value,
      today: { ...out.state.dayVars, ...out.state.travel.today },
    }
  }

  it('loads without problems', () => {
    const own = diagnostics.filter((d) => d.pack === 'the-one-ring' && d.severity === 'error')
    expect(own.map(formatDiagnostic)).toEqual([])
    expect(system.sheet?.def.values?.['no-fuerza']).toBeDefined()
  })

  it('the Feat die: the Eye counts 0, the rune is the best face', () => {
    const feat = registry.dice.get('the-one-ring/proeza')!
    expect(feat.faces).toHaveLength(12)
    expect(feat.faces[10]).toMatchObject({ value: 0, marks: ['ojo'] })
    expect(feat.faces[11]).toMatchObject({ value: 12, marks: ['runa'] })
    expect(registry.dice.get('the-one-ring/exito')!.faces[5]).toMatchObject({ marks: ['icono'] })
    expect(
      registry.dice
        .get('the-one-ring/exito-cansado')!
        .faces.slice(0, 3)
        .map((f) => f.value),
    ).toEqual([0, 0, 0])
  })

  it('a skill roll: the Feat die and the rank in Success dice against the TN of its attribute', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 80; i++) {
      const { today, said } = roll(i)
      expect(said).toBeDefined()
      expect(today.no).toBe(15)
      expect(today.dados).toBe(2)
      expect(today.dado).toBe('exito')
      seen.add(String(today.resultado))
    }
    // Each degree comes up somewhere in 80 rolls.
    expect([...seen].sort()).toEqual(['exito', 'extraordinario', 'fallo', 'gran'])
  })

  it('Hope spent: one point, one more Success die; two when inspired', () => {
    const spent = roll(1, hero(), { esperanza: 'si' })
    expect(spent.today.dados).toBe(3)
    expect(spent.state.members![0].values.esperanza).toBe(9)
    const inspired = roll(1, hero({ conditions: ['inspirado'] }), { esperanza: 'si', apoyo: 'si' })
    // Two for Hope, one for a companion's support.
    expect(inspired.today.dados).toBe(5)
  })

  it('a Weary hero throws the Success dice whose 1 to 3 count 0', () => {
    // Weary by itself: Endurance at or under Load and Fatigue.
    const weary = { ...hero(), values: { ...hero().values, aguante: 3, fatiga: 3 } }
    const { today, state } = roll(2, weary)
    expect(state.members![0].conditions.cansado).toBeDefined()
    expect(today.dado).toBe('exito-cansado')
  })

  /** The skill roll's table alone, rolled for a hero who is as given. */
  const table = (seed: number, acting: { conditions?: string[]; items?: string[] }) =>
    createOracleEngine({ registry, random: seeded(seed) }).resolve('the-one-ring/prueba', {
      today: { dados: 2, dado: 'exito', no: 15 },
      params: { habilidad: 'alerta' },
      acting: { conditions: acting.conditions ?? [], items: { tags: acting.items ?? [] } },
    }).resolution

  it('a Miserable hero fails on the Eye, whatever the total', () => {
    let eyes = 0
    for (let i = 0; i < 120; i++) {
      const r = table(i, { conditions: ['desanimado'] })
      const marks = diceFacts(r.rolls![0]).marks
      if (marks.ojo) {
        eyes++
        expect(r.entry).toBe('ojo')
      }
      if (marks.runa) expect(['runa', 'gran', 'extraordinario']).toContain(r.entry)
    }
    expect(eyes).toBeGreaterThan(0)
  })

  it('a favoured skill (an item of the hero’s) rolls two Feat dice and keeps the better, by itself', () => {
    const r = table(3, { items: ['favorecida', 'favorecida-alerta'] })
    const feat = r.rolls![0].terms.find((t) => t.kind === 'dice') as
      { rolls: number[]; kept: number[] } | undefined
    // The first term, the Feat die: two thrown, the better kept.
    expect(feat?.rolls).toHaveLength(2)
    expect(feat?.kept).toHaveLength(1)
    expect(feat!.rolls[feat!.kept[0]]).toBe(Math.max(...feat!.rolls))
    const plain = table(3, {}).rolls![0].terms.find((t) => t.kind === 'dice') as
      { rolls: number[] } | undefined
    expect(plain?.rolls).toHaveLength(1)
  })

  /** An item of the hero's war gear, its Load and tags as the catalogue gives them. */
  const gear = (id: string, carga: number, tags: string[]) => ({
    key: id,
    id,
    count: 1,
    place: 'equipo',
    tags,
    fields: { carga },
  })

  /** Takes an action as Hanar, answering what it asks; the state and the journal. */
  function act(
    seed: number,
    id: string,
    members = [hero()],
    answers: Record<string, string> = {},
    time = 9 * 60,
  ) {
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'es',
    }
    const { session } = startTrip({ system, location: 'a', members, time })
    let out = stepTrip(options, { ...session, acting: members[0].id } as SessionState, {
      type: 'action',
      id,
    })
    const entries = [...out.entries]
    for (let i = 0; i < 6 && out.state.travel.waiting?.ask; i++) {
      out = stepTrip(options, out.state, {
        type: 'resume',
        choice: answers[out.state.travel.waiting.ask] ?? 'no',
      })
      entries.push(...out.entries)
    }
    /** The entry a table of the pack came out on, as the journal tells it. */
    const entry = (table: string) =>
      entries
        .filter((e) => e.code === 'ROLLED')
        .flatMap((e) => (e.data?.rolls ?? []) as { source?: string; entry?: string }[])
        .find((r) => r.source === `the-one-ring/${table}`)?.entry
    return {
      state: out.state,
      entries,
      entry,
      member: (who = members[0].id) => out.state.members!.find((m) => m.id === who)!,
    }
  }

  it('Load: the gear’s, armour and helmet at half for a dwarf (Fornido); Weary at or under it with Fatigue', () => {
    const armed = {
      ...hero(),
      items: [
        gear('espada', 2, ['arma', 'espadas']),
        gear('cota-malla', 12, ['armadura']),
        gear('casco', 4, ['casco']),
      ],
    }
    const plain = act(1, 'descanso-corto', [armed]).member()
    expect(plain.values.carga).toBe(18)
    const dwarf = {
      ...armed,
      items: [...armed.items, { ...gear('fornido', 0, ['don']), place: 'rasgos' }],
    }
    // 2 + ceil(16 / 2).
    expect(act(1, 'descanso-corto', [dwarf]).member().values.carga).toBe(10)
    const tired = { ...armed, values: { ...armed.values, aguante: 15, fatiga: 2 } }
    expect(act(1, 'descanso-corto', [tired]).member().conditions.cansado).toBeDefined()
    const fresh = { ...armed, values: { ...armed.values, aguante: 16, fatiga: 2 } }
    expect(act(1, 'descanso-corto', [fresh]).member().conditions.cansado).toBeUndefined()
  })

  it('Miserable by itself while Shadow reaches Hope', () => {
    const m = { ...hero({ esperanza: 3 }), values: { ...hero().values, esperanza: 3, sombra: 3 } }
    expect(act(1, 'descanso-corto', [m]).member().conditions.desanimado).toBeDefined()
    const hopeful = { ...m, values: { ...m.values, sombra: 2 } }
    expect(act(1, 'descanso-corto', [hopeful]).member().conditions.desanimado).toBeUndefined()
  })

  it('a short rest: Fuerza back in Endurance, nothing while wounded; once a day', () => {
    const tired = { ...hero(), values: { ...hero().values, aguante: 5 } }
    const wounded = {
      ...hero(),
      id: 'beli',
      name: 'Beli',
      values: { ...hero().values, aguante: 5 },
      conditions: { herido: {} },
    }
    const done = act(1, 'descanso-corto', [tired, wounded])
    expect(done.member().values.aguante).toBe(10)
    expect(done.member('beli').values.aguante).toBe(5)
    expect(done.state.travel.time).toBe(10 * 60)
  })

  it('a long rest: Endurance full (Fuerza if wounded), 1 Hope at 0, a day off the wound, healed at 0', () => {
    const spent = { ...hero(), values: { ...hero().values, aguante: 2, esperanza: 0 } }
    const wounded = {
      ...hero(),
      id: 'beli',
      name: 'Beli',
      values: { ...hero().values, aguante: 2, herida: 1, auxilios: 1 },
      conditions: { herido: {} },
    }
    const night = act(1, 'descanso-largo', [spent, wounded], {}, 21 * 60)
    const a = night.member()
    expect(a.values.aguante).toBe(a.values['aguante-max'])
    expect(a.values.esperanza).toBe(1)
    const b = night.member('beli')
    expect(b.values.aguante).toBe(7)
    expect(b.values.herida).toBe(0)
    expect(b.conditions.herido).toBeUndefined()
    expect(b.values.auxilios).toBe(0)
    // A night in a safe haven takes a point of Fatigue too; one on the road doesn't.
    const weary = { ...hero(), values: { ...hero().values, fatiga: 3 } }
    expect(act(1, 'refugio', [weary], {}, 21 * 60).member().values.fatiga).toBe(2)
    expect(act(1, 'descanso-largo', [weary], {}, 21 * 60).member().values.fatiga).toBe(3)
  })

  it('a wound: the first marks Wounded and rolls its severity; a second leaves the hero Dying', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 60; i++) {
      const w = act(i, 'herida')
      const m = w.member()
      expect(m.conditions.herido).toBeDefined()
      const severity = w.entry('gravedad')!
      seen.add(severity)
      if (severity === 'grave') expect(m.values.herida).toBeGreaterThanOrEqual(1)
      if (severity === 'muy-grave') {
        expect(m.values.aguante).toBe(0)
        expect(m.conditions.moribundo).toBeDefined()
        expect(m.conditions.inconsciente).toBeDefined()
      }
    }
    expect([...seen].sort()).toEqual(['grave', 'moderada', 'muy-grave'])
    const again = act(1, 'herida', [{ ...hero(), conditions: { herido: {} } }])
    expect(again.entry('gravedad')).toBeUndefined()
    expect(again.member().values.aguante).toBe(0)
    expect(again.member().conditions.moribundo).toBeDefined()
  })

  it('the loss of Endurance: the Feat die, favoured when moderate; at 0 a fall wounds, cold leaves Dying', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 60; i++) {
      const d = act(i, 'dano', [hero()], { gravedad: 'grave', fuente: 'otra' })
      const entry = d.entry('perdida')!
      seen.add(entry)
      const left = d.member().values.aguante
      if (entry === 'ileso') expect(left).toBe(hero().values['aguante-max'] ?? left)
      if (entry === 'derribado') expect(left).toBe(0)
    }
    expect([...seen].sort()).toEqual(['derribado', 'ileso', 'magullado'])
    const low = { ...hero(), values: { ...hero().values, aguante: 1 } }
    for (let i = 0; i < 40; i++) {
      const fall = act(i, 'dano', [low], { gravedad: 'muy-grave', fuente: 'caida' })
      if (fall.entry('perdida') === 'ileso') continue
      expect(fall.member().conditions.herido).toBeDefined()
      const cold = act(i, 'dano', [low], { gravedad: 'muy-grave', fuente: 'frio' })
      expect(cold.member().conditions.moribundo).toBeDefined()
      expect(cold.member().conditions.herido).toBeUndefined()
    }
  })

  it('first aid: a Curar roll takes days off a wound (1 at least), once; it saves the dying', () => {
    const healer = {
      ...hero(),
      values: { ...hero().values, curar: 3, corazon: 6, 'no-corazon': 14 },
    }
    const wounded = {
      ...hero(),
      id: 'beli',
      name: 'Beli',
      values: { ...hero().values, herida: 8 },
      conditions: { herido: {} },
    }
    const dying = {
      ...hero(),
      id: 'beli',
      name: 'Beli',
      values: { ...hero().values, aguante: 0, herida: 3 },
      conditions: { herido: {}, moribundo: {} },
    }
    let healed = 0
    for (let i = 0; i < 40; i++) {
      const aid = act(i, 'auxilios', [healer, wounded], { paciente: 'beli' })
      const today = { ...aid.state.dayVars, ...aid.state.travel.today }
      const b = aid.member('beli')
      if (today.resultado === 'fallo') {
        expect(b.values.herida).toBe(8)
        continue
      }
      healed++
      expect(b.values.herida).toBe(Math.max(8 - 1 - Number(today.iconos), 1))
      expect(b.values.auxilios).toBe(1)
      const saved = act(i, 'auxilios', [healer, dying], { paciente: 'beli' }).member('beli')
      expect(saved.conditions.moribundo).toBeUndefined()
      expect(saved.values.aguante).toBe(1)
      expect(saved.values.herida).toBe(Math.max(3 + 9 - Number(today.iconos), 1))
    }
    expect(healed).toBeGreaterThan(0)
  })

  /** A line of cells c0…c<n-1>, a day's march each; what each cell is, by index. */
  const line = (
    n: number,
    cell: (i: number) => Record<string, unknown> = () => ({}),
  ): TravelWorld => {
    const at = (id: string) => Number(id.slice(1))
    return {
      km: () => 32,
      place: (id) => ({ terrain: 'plains', ...cell(at(id)) }),
      neighbors: (id) =>
        [at(id) - 1, at(id) + 1].filter((i) => i >= 0 && i < n).map((i) => `c${i}`),
      distance: (a, b) => Math.abs(at(a) - at(b)) * 32,
      connections: () => [],
    }
  }

  /** A journey from c0 to the line's end, every question answered no; its journal and state. */
  function journey(
    seed: number,
    world: TravelWorld,
    n: number,
    roles: Record<string, string>,
    time = 8 * 60,
    /** Enough seen: the journey stops there. */
    stop: (entries: { code: string; data?: Record<string, unknown> }[]) => boolean = () => false,
  ) {
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'es',
    }
    const members = [hero(), { ...hero(), id: 'bilba', name: 'Bilba' }]
    for (const m of members)
      m.values = {
        ...m.values,
        viajar: 2,
        explorar: 1,
        cazar: 1,
        'no-corazon': 14,
        'no-mente': 14,
        vigor: 0,
      }
    const { session } = startTrip({ system, location: 'c0', members, seed: `j${seed}`, time })
    let out = stepTrip(options, { ...session, acting: 'hanar', roles } as SessionState, {
      type: 'setDestination',
      place: `c${n - 1}`,
    })
    const entries = [...out.entries]
    for (let i = 0; i < 200 && out.state.travel.location !== `c${n - 1}` && !stop(entries); i++) {
      out = out.state.travel.waiting?.ask
        ? stepTrip(options, out.state, { type: 'resume', choice: 'no' })
        : stepTrip(options, out.state, {
            type: 'travel',
            until: 'destination',
            by: out.state.travel.time + 24 * 60,
          })
      entries.push(...out.entries)
    }
    for (let i = 0; i < 20 && out.state.travel.waiting?.ask; i++) {
      out = stepTrip(options, out.state, { type: 'resume', choice: 'no' })
      entries.push(...out.entries)
    }
    return { entries, state: out.state }
  }

  const roles = { guia: 'hanar', explorador: 'bilba', vigia: 'hanar', cazador: 'bilba' }
  /** What happened, in order: marching tests (how far), events (by whom), cells entered. */
  const story = (entries: { code: string; data?: Record<string, unknown> }[]) =>
    entries.flatMap((e) => {
      const d = e.data ?? {}
      if (e.code === 'SAID' && d.action === 'prueba-marcha') return [`test:${es(d.text)}`]
      if (e.code === 'PLACE_ENTERED') return [`enter:${String(d.place)}`]
      if (e.code === 'ACTION_TAKEN' && d.action === 'afrontar') return [`event:${String(d.by)}`]
      if (e.code === 'ACTION_TAKEN' && d.action === 'descansar-viaje')
        return [`arrive:${String(d.by)}`]
      return []
    })

  it('a journey: the guide’s marching tests place the events, each faced by the role a Success die names', () => {
    for (let seed = 0; seed < 8; seed++) {
      const { entries, state } = journey(seed, line(10), 10, roles)
      const told = story(entries)
      expect(state.travel.location).toBe('c9')
      // Every marching test is the guide's.
      const tests = entries.filter(
        (e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'prueba-marcha',
      )
      expect(tests.length).toBeGreaterThan(0)
      for (const t of tests) expect(t.data?.by).toBe('hanar')
      // Each event comes as many cells on as its test said, faced by the role's holder.
      let ahead: number | undefined
      let entered = 0
      let arriving = false
      for (const line of told) {
        const far = /a (\d+) casillas/.exec(line)?.[1]
        if (line.startsWith('test:')) {
          ;[ahead, entered, arriving] = [Number(far), 0, line.includes('Llegaréis')]
        } else if (line.startsWith('enter:')) entered++
        else if (line.startsWith('event:')) {
          expect(arriving).toBe(false)
          expect(entered).toBe(ahead)
          expect(['hanar', 'bilba']).toContain(line.slice(6))
        }
      }
      // Arriving: each hero shakes the journey off, and it's over.
      expect(told.slice(-2).sort()).toEqual(['arrive:bilba', 'arrive:hanar'])
      expect(state.party?.values.viaje).toBe(0)
    }
  })

  it('the marching test: a failure puts the event 2 cells on, 1 in autumn and winter; a success 3 and 1 a icon', () => {
    const far = (seed: number, time?: number) => {
      const { entries } = journey(seed, line(30), 30, roles, time, (es) =>
        es.some((e) => e.code === 'SAID' && e.data?.action === 'prueba-marcha'),
      )
      const first = entries.find((e) => e.code === 'SAID' && e.data?.action === 'prueba-marcha')
      const rolled = entries.find(
        (e) => e.code === 'ORACLE_RESULT' && e.data?.table === 'the-one-ring/prueba',
      )
      const value = rolled?.data?.value as { resultado: string; iconos: number }
      return { cells: Number(/a (\d+) casillas/.exec(es(first?.data?.text))?.[1]), ...value }
    }
    const seen = new Set<string>()
    for (let seed = 0; seed < 16; seed++) {
      const spring = far(seed)
      seen.add(spring.resultado)
      expect(spring.cells).toBe(spring.resultado === 'fallo' ? 2 : 3 + spring.iconos)
      // The same roll in autumn (the Generic calendar's third season, from day 181).
      const autumn = far(seed, 180 * 24 * 60 + 8 * 60)
      if (autumn.resultado === 'fallo') expect(autumn.cells).toBe(1)
    }
    expect(seen.has('fallo') && seen.size > 1).toBe(true)
  })

  it('the event: favoured in a border land, ill-favoured in a dark one; −1d in hard terrain, +1d on a road', () => {
    const rolledAs = (cell: Record<string, unknown>, road = false) => {
      const world = { ...line(30, () => cell), connections: () => (road ? ['road'] : []) }
      const { entries } = journey(1, world, 30, roles, undefined, (es) =>
        es.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'afrontar'),
      )
      const event = entries.find(
        (e) => e.code === 'ROLLED' && e.data?.check === 'table.acontecimiento',
      )
      const faced = entries.find(
        (e) =>
          e.code === 'ACTION_TAKEN' &&
          e.data?.action === 'habilidad' &&
          e.data?.params &&
          'mas' in (e.data.params as object),
      )
      return {
        modes: JSON.stringify(event?.data),
        params: faced?.data?.params as Record<string, unknown>,
      }
    }
    expect(rolledAs({ tierra: 'limitrofe' }).modes).toContain('favorecida')
    expect(rolledAs({ tierra: 'oscura' }).modes).toContain('desfavorecida')
    expect(rolledAs({ tierra: 'salvaje' }).modes).not.toContain('favorecida')
    expect(rolledAs({ terrain: 'forest' }).params).toMatchObject({ mas: 0, menos: 1 })
    expect(rolledAs({}, true).params).toMatchObject({ mas: 1, menos: 0 })
  })

  it('hard terrain takes two days a cell; a forced march two cells a day, a point of Fatigue more', () => {
    const { entries } = journey(
      1,
      line(4, (i) => (i === 1 ? { terrain: 'forest' } : {})),
      4,
      roles,
    )
    const at = (place: string) =>
      entries.find((e) => e.code === 'PLACE_ENTERED' && e.data?.place === place)!.time
    expect(Math.floor(Number(at('c1')) / 1440)).toBe(Math.floor((8 * 60) / 1440) + 1)
    const options = {
      system,
      world: line(10),
      oracle: createOracleEngine({ registry, random: seeded(1) }),
      locale: 'es',
    }
    const { session } = startTrip({
      system,
      location: 'c0',
      members: [hero()],
      seed: 'f',
      time: 8 * 60,
    })
    let out = stepTrip(
      options,
      { ...session, acting: 'hanar', roles: { guia: 'hanar' } } as SessionState,
      {
        type: 'setDestination',
        place: 'c9',
      },
    )
    out = stepTrip(options, out.state, { type: 'action', id: 'marcha-forzada' })
    for (let i = 0; i < 10 && out.state.travel.waiting?.ask; i++)
      out = stepTrip(options, out.state, { type: 'resume', choice: 'no' })
    const day = Math.floor(out.state.travel.time / 1440)
    for (let i = 0; i < 20 && Math.floor(out.state.travel.time / 1440) === day; i++)
      out = out.state.travel.waiting?.ask
        ? stepTrip(options, out.state, { type: 'resume', choice: 'no' })
        : stepTrip(options, out.state, {
            type: 'travel',
            until: 'destination',
            by: (day + 1) * 1440,
          })
    expect(['c2', 'c3']).toContain(out.state.travel.location)
    expect(out.state.members![0].values.fatiga).toBeGreaterThanOrEqual(1)
  })

  it('a dangerous area stops the company: as many events as its Peril, then on through it with no marching test', () => {
    const world = line(10, (i) => (i === 2 || i === 3 ? { danger: 2 } : {}))
    for (let seed = 0; seed < 4; seed++) {
      const { entries } = journey(seed, world, 10, roles)
      const told = story(entries)
      const inside = told.slice(told.indexOf('enter:c2'), told.indexOf('enter:c4'))
      // Two events as it enters, none more inside, no marching test until out of it.
      expect(inside.filter((l) => l.startsWith('event:'))).toHaveLength(2)
      expect(inside.filter((l) => l.startsWith('test:'))).toHaveLength(0)
      expect(told.indexOf('enter:c2') + 1).toBe(
        told.indexOf(inside.find((l) => l.startsWith('event:'))!),
      )
    }
  })

  it('a mishap costs a day, a short cut gains one', () => {
    const options = {
      system,
      world: line(10),
      oracle: createOracleEngine({ registry, random: seeded(1) }),
      locale: 'es',
    }
    const go = (dias: number) => {
      const { session } = startTrip({
        system,
        location: 'c0',
        members: [hero()],
        seed: 'd',
        time: 8 * 60,
      })
      const party = {
        ...session.party!,
        values: { ...session.party!.values, dias, viaje: 1, tramo: 5 },
      }
      let out = stepTrip(
        options,
        { ...session, party, acting: 'hanar', roles: { guia: 'hanar' } } as SessionState,
        {
          type: 'setDestination',
          place: 'c9',
        },
      )
      out = stepTrip(options, out.state, { type: 'travel', until: 'destination', by: 20 * 60 })
      return out
    }
    const lost = go(1)
    expect(lost.state.travel.location).toBe('c0')
    expect(
      lost.entries.some(
        (e) => e.code === 'SAID' && es(e.data?.text) === 'La compañía pierde el día: no avanza.',
      ),
    ).toBe(true)
    expect(lost.state.party?.values.dias).toBe(0)
    const gained = go(-1)
    expect(gained.state.travel.location).toBe('c2')
    expect(gained.state.party?.values.dias).toBe(0)
  })
})

describe.skipIf(!here)('The One Ring (personal use): combat', () => {
  const packs = bundledPacks.filter((p) => p.root === 'core' || p.root === 'the-one-ring')
  const { registry } = loadPacks(engineFiles(packs))
  const system = travelSystems(registry).systems.find((s) => s.id === 'the-one-ring')!
  const world: TravelWorld = {
    km: () => 16,
    place: () => ({ terrain: 'plains' }),
    neighbors: () => [],
    distance: () => 0,
    connections: () => [],
  }
  const item = (id: string, tags: string[], fields: Record<string, number>) => ({
    key: id,
    id,
    count: 1,
    place: 'equipo',
    tags,
    fields: { carga: 0, ...fields },
  })
  /** A warrior: Fuerza 5 (TN 15), Espadas 3, a sword and a shield, mail. */
  const warrior = (id = 'hanar', more: Record<string, number> = {}) => {
    const m = newMember(partyOf(system), { id, name: id })
    m.values = {
      ...m.values,
      fuerza: 5,
      'no-fuerza': 15,
      espadas: 3,
      arcos: 2,
      impresionar: 2,
      alentar: 2,
      guerrear: 2,
      inspeccionar: 2,
      alerta: 2,
      sigilo: 2,
      parada: 3,
      aguante: 26,
      'aguante-max': 26,
      esperanza: 10,
      ...more,
    }
    m.items = [
      item('espada', ['arma', 'espadas'], { dano: 4, herida: 16 }),
      item('arco', ['arma', 'arcos', 'distancia'], { dano: 3, herida: 14 }),
      item('escudo', ['escudo', 'pieza'], { parada: 2 }),
      item('cota-malla', ['armadura'], { proteccion: 3 }),
    ]
    return m
  }

  type Step = Extract<Parameters<typeof stepTrip>[2], { type: 'action' }>
  /**
   * A fight with the adversaries given, played until it's over (or `rounds` rounds): each
   * question answered by `answer` (else its first choice), each hero's turn by `turn` (else
   * attacking the first adversary with the sword, the bow in volleys).
   */
  function fight(
    seed: number,
    foes: Record<string, number>,
    opts: {
      members?: ReturnType<typeof warrior>[]
      /** `by`: whom the action asking was taken by (the journal's last action taken). */
      answer?: (ask: string, s: SessionState, by?: string) => string | undefined
      turn?: (who: string, s: SessionState) => Step | undefined
      rounds?: number
    } = {},
  ) {
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'es',
    }
    const members = opts.members ?? [warrior()]
    const { session } = startTrip({ system, location: 'a', members, time: 12 * 60 })
    let s = applyResult(
      session,
      { effects: Object.fromEntries(Object.entries(foes).map(([t, n]) => [`present.${t}`, n])) },
      {},
      partyOf(system),
    )
    const entries: { code: string; data?: Record<string, unknown> }[] = []
    const answers: Record<string, string> = {
      voleas: '0',
      circunstancia: '0',
      sorpresa: 'no',
      posicion: 'vanguardia',
      esperanza: 'no',
      apoyo: 'no',
      ceder: 'no',
    }
    const go = (step: Parameters<typeof stepTrip>[2]) => {
      const out = stepTrip(options, s, step)
      s = out.state
      entries.push(...out.entries)
    }
    go({ type: 'action', id: 'combatir' })
    for (let i = 0; i < 400 && s.encounter; i++) {
      if ((opts.rounds ?? Infinity) < s.encounter.round) break
      const asked = s.travel.waiting?.ask
      if (asked) {
        const by = entries.findLast((e) => e.code === 'ACTION_TAKEN')?.data?.by as
          string | undefined
        const offered = s.travel.waiting?.choices
        const wanted = opts.answer?.(asked, s, by) ?? answers[asked]
        // One not offered (a stance not allowed): the first that is.
        const choice = wanted && (!offered || offered.includes(wanted)) ? wanted : offered?.[0]
        go({ type: 'resume', choice })
        continue
      }
      if (s.encounter.stage === 'shown' || s.encounter.stage === 'acted') {
        go({ type: 'encounter', what: 'next' })
        continue
      }
      const who = s.encounter.order[s.encounter.turn]
      if (!members.some((m) => m.id === who)) throw new Error(`stuck on ${who}'s turn`)
      const foe = (s.present ?? []).find((p) => p.side !== 'party')?.character.id
      const volley = s.encounter.round <= Number(s.party?.values?.voleas ?? 0)
      go(
        opts.turn?.(who, s) ?? {
          type: 'action',
          id: 'atacar',
          with: { foe, arma: volley ? 'arco' : 'espada' },
        },
      )
    }
    const said = (code: string) => entries.filter((e) => e.code === code)
    return {
      state: s,
      entries,
      said,
      member: (id = members[0].id) => s.members!.find((m) => m.id === id)!,
      foes: () => (s.present ?? []).filter((p) => p.side !== 'party').map((p) => p.character),
    }
  }

  it('a fight against orcs plays to its end: the heroes forward first, then the orcs', () => {
    const f = fight(
      1,
      { 'soldado-orco': 2 },
      {
        members: [warrior('hanar'), warrior('bilba')],
      },
    )
    expect(f.state.encounter).toBeUndefined()
    const turns = f.said('ENCOUNTER_TURN').map((e) => e.data?.id)
    expect(turns.slice(0, 2)).toEqual(['hanar', 'bilba'])
    expect(String(turns[2])).toMatch(/^soldado-orco/)
    // Each adversary's attack goes for the hero it's engaged with; engaged, counted.
    const aimed = f.said('ENCOUNTER_TURN').filter((e) => e.data?.side === 'foes')
    expect(aimed.every((e) => ['hanar', 'bilba'].includes(String(e.data?.target)))).toBe(true)
    // Over: the stances left, nobody engaged any more.
    for (const id of ['hanar', 'bilba']) {
      expect(f.member(id).values.posicion).toBe(0)
      expect(f.member(id).conditions.vanguardia).toBeUndefined()
    }
  })

  it('famous weapons in a fight: Terrifying radiance and Flame of hope on a hit, Luminescence against an ambush of its bane', () => {
    const famous = (tags: string[]) => {
      const w = warrior('gimli', { aguante: 20 })
      w.items = w.items!.map((i) =>
        i.id === 'espada' ? { ...i, tags: [...(i.tags ?? []), 'famosa', ...tags] } : i,
      )
      return w
    }
    const f = fight(
      5,
      { 'soldado-orco': 2 },
      {
        members: [famous(['enana', 'resplandor-aterrador', 'llama-esperanza'])],
        rounds: 3,
      },
    )
    const said = f.said('SAID').map((e) => es(e.data?.text))
    expect(said.some((t) => t.includes('pierde Odio ante el arma de gimli'))).toBe(true)
    expect(said.some((t) => t.startsWith('La llama de esperanza'))).toBe(true)
    // An Elvish blade, the bane of orcs: it glows, and nobody is taken unawares.
    const elf = fight(
      6,
      { 'soldado-orco': 1 },
      {
        members: [famous(['elfica', 'luminiscencia', 'perdicion-orco'])],
        answer: (ask) => (ask === 'sorpresa' ? 'emboscada' : undefined),
        rounds: 1,
      },
    )
    const glowed = elf.said('SAID').map((e) => es(e.data?.text))
    expect(glowed.some((t) => t.includes('no se deja sorprender'))).toBe(true)
    expect(elf.member('gimli').conditions.sorprendido).toBeUndefined()
  })

  it('Aparecen adversarios brings as many of the book’s as asked; ¡Al combate! only with some here', () => {
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded(1) }),
      locale: 'es',
    }
    const { session } = startTrip({ system, location: 'a', members: [warrior()], time: 12 * 60 })
    let out = stepTrip(options, session, { type: 'action', id: 'aparecen' })
    out = stepTrip(options, out.state, { type: 'resume', choice: 'lobo-salvaje' })
    out = stepTrip(options, out.state, { type: 'resume', choice: '3' })
    const wolves = (out.state.present ?? []).filter(
      (p) => p.character.template?.id === 'lobo-salvaje',
    )
    expect(wolves).toHaveLength(3)
    expect(wolves[0].character.values?.aguante).toBe(12)
    expect(
      stepTrip(options, session, { type: 'action', id: 'combatir' }).state.encounter,
    ).toBeUndefined()
  })

  it('stances order each round: forward, open, defensive, then the adversaries', () => {
    const stances: Record<string, string> = { a: 'defensiva', b: 'vanguardia', c: 'abierta' }
    const f = fight(
      2,
      { 'trol-piedra-jefe': 1 },
      {
        members: [warrior('a'), warrior('b'), warrior('c')],
        answer: (ask, _s, by) => (ask === 'posicion' ? stances[by!] : undefined),
        rounds: 1,
      },
    )
    const turns = f.said('ENCOUNTER_TURN').map((e) => e.data?.id)
    expect(turns.slice(0, 4)).toEqual(['b', 'c', 'a', 'trol-piedra-jefe'])
  })

  it('opening volleys: no stance, only bows and thrown weapons, a shield’s Parry twice', () => {
    const offered: string[][] = []
    const f = fight(
      3,
      { 'soldado-orco': 1 },
      {
        answer: (ask, s) => {
          if (ask === 'voleas') return '1'
          if (ask === 'arma') offered.push([...(s.travel.waiting?.choices ?? [])])
          return undefined
        },
        turn: (who, s) => ({
          type: 'action',
          id: 'atacar',
          with: { foe: (s.present ?? []).find((p) => p.side !== 'party')?.character.id },
        }),
        rounds: 1,
      },
    )
    const round2 = f.entries.findIndex((e) => e.code === 'ENCOUNTER_ROUND' && e.data?.round === 2)
    const firstRound = f.entries.slice(0, round2 < 0 ? undefined : round2)
    expect(firstRound.filter((e) => e.data?.action === 'posicion')).toHaveLength(0)
    // The bow the only one it may use: taken without asking, rolled with Arcos.
    const skill = firstRound.find((e) => e.data?.action === 'habilidad')
    expect(offered[0] ?? []).toEqual(offered[0] ? ['arco'] : [])
    expect((skill?.data?.params as { habilidad?: string })?.habilidad).toBe('arcos')
    // Parry 16 (the sheet's), the shield's 2 twice.
    const orc = f.said('ACTION_TAKEN').some((e) => e.data?.action === 'golpe-adversario')
    if (orc) expect(f.state.travel.today?.no ?? f.state.dayVars?.no).toBe(20)
  })

  it('the rearward: with two heroes in melee for each one, only shooting; no adversary goes for it', () => {
    const stances: Record<string, string> = { a: 'vanguardia', b: 'vanguardia', c: 'retaguardia' }
    const f = fight(
      4,
      { 'soldado-orco': 3 },
      {
        members: [warrior('a'), warrior('b'), warrior('c')],
        answer: (ask, _s, by) => (ask === 'posicion' ? stances[by!] : undefined),
        turn: (who, s) => ({
          type: 'action',
          id: 'atacar',
          with: {
            foe: (s.present ?? []).find((p) => p.side !== 'party')?.character.id,
            arma: who === 'c' ? 'arco' : 'espada',
          },
        }),
      },
    )
    const aimed = f.said('ENCOUNTER_TURN').filter((e) => e.data?.side === 'foes')
    expect(aimed.length).toBeGreaterThan(0)
    expect(aimed.some((e) => e.data?.target === 'c')).toBe(false)
    const cRolls = f
      .said('ACTION_TAKEN')
      .filter((e) => e.data?.action === 'habilidad' && e.data?.by === undefined)
    expect(cRolls.length).toBeGreaterThan(0)
    // Two heroes can't leave one in the rearward.
    const offered: string[][] = []
    fight(
      4,
      { 'soldado-orco': 1 },
      {
        members: [warrior('a'), warrior('b')],
        answer: (ask, s) => {
          if (ask === 'posicion') offered.push([...(s.travel.waiting?.choices ?? [])])
          return undefined
        },
        rounds: 1,
      },
    )
    expect(offered[0]).toEqual(['vanguardia', 'abierta', 'defensiva'])
  })

  it('a piercing blow on a hero: PROTECTION against the Injury, a Wound when it fails', () => {
    let pierced = 0
    let wounded = 0
    for (let seed = 0; seed < 20 && !wounded; seed++) {
      // A weak hero (Parry 0) and few armour dice, against a troll that hits hard.
      const m = warrior('hanar', { espadas: 0 })
      m.items = [item('espada', ['arma', 'espadas'], { dano: 4, herida: 16 })]
      const f = fight(seed, { 'trol-piedra-jefe': 1 }, { members: [m], rounds: 2 })
      const sayings = f.said('SAID').map((e) => es(e.data?.text))
      if (!sayings.some((t) => t.startsWith('¡Golpe perforante! hanar'))) continue
      pierced++
      const protection = f
        .said('ACTION_TAKEN')
        .filter(
          (e) =>
            e.data?.action === 'habilidad' &&
            (e.data?.params as { habilidad?: string })?.habilidad === 'proteccion',
        )
      expect(protection.length).toBeGreaterThan(0)
      if (f.member().conditions.herido) wounded++
    }
    expect(pierced).toBeGreaterThan(0)
    expect(wounded).toBeGreaterThan(0)
  })

  it('a hero’s piercing blow: the adversary’s PROTECTION, a Wound if it fails; as many as its Might kill it', () => {
    let wounds = 0
    for (let seed = 0; seed < 20 && !wounds; seed++) {
      const f = fight(
        seed,
        { 'trol-piedra-jefe': 1 },
        {
          members: [warrior('hanar', { espadas: 6 })],
          rounds: 3,
        },
      )
      const told = f.said('SAID').map((e) => es(e.data?.text))
      if (told.some((t) => t.includes('sufre una Herida.'))) wounds++
      const troll = f.foes()[0]
      if (troll) expect(troll.values?.heridas ?? 0).toBeLessThan(troll.values?.poder ?? 2)
    }
    expect(wounds).toBeGreaterThan(0)
  })

  it('Hideous toughness: a blow that would fell the troll is a piercing blow, its Endurance back', () => {
    let seen = 0
    for (let seed = 0; seed < 30 && !seen; seed++) {
      const f = fight(
        seed,
        { 'trol-piedra-jefe': 1 },
        {
          members: [warrior('hanar', { espadas: 6, fuerza: 9 })],
          rounds: 4,
        },
      )
      const told = f.said('SAID').map((e) => es(e.data?.text))
      if (!told.some((t) => t.includes('Dureza temible'))) continue
      seen++
      // Its Endurance set back to full right after (unless the Wound killed it).
      const at = f.entries.findIndex(
        (e) => e.code === 'SAID' && es(e.data?.text).includes('Dureza temible'),
      )
      const back = f.entries
        .slice(at)
        .find((e) => e.code === 'CHANGED' && String(e.data?.path).endsWith('.values.aguante'))
      const killed = f.entries.slice(at).some((e) => e.code === 'PRESENT_LEFT')
      if (!killed) expect(back?.data?.to).toBe(70)
    }
    expect(seen).toBe(1)
  })

  it('combat tasks: Intimidate Weary the foes, Protect a companion, Prepare a shot', () => {
    // Intimidate, forward: a success leaves Might-1 adversaries Weary for their next attack.
    let weary = 0
    for (let seed = 0; seed < 20 && !weary; seed++) {
      const f = fight(
        seed,
        { 'soldado-orco': 2 },
        {
          members: [warrior('hanar', { impresionar: 4 })],
          turn: () => ({ type: 'action', id: 'intimidar' }),
          rounds: 1,
        },
      )
      const roll = f.said('ORACLE_RESULT').find((e) => e.data?.table === 'the-one-ring/prueba')
      const got = (roll?.data?.value as { resultado?: string })?.resultado
      const changed = f
        .said('CHANGED')
        .filter((e) => String(e.data?.path).endsWith('.values.intimidado') && e.data?.to === 1)
      if (got === 'fallo') expect(changed).toHaveLength(0)
      else {
        expect(changed).toHaveLength(2)
        weary++
      }
    }
    expect(weary).toBeGreaterThan(0)
    // Protect, defensive: the companion's next attack against them loses dice.
    const stances: Record<string, string> = { a: 'defensiva', b: 'defensiva' }
    let guarded = 0
    for (let seed = 0; seed < 20 && !guarded; seed++) {
      const f = fight(
        seed,
        { 'soldado-orco': 1 },
        {
          members: [warrior('a', { guerrear: 4 }), warrior('b')],
          answer: (ask, _s, by) =>
            ask === 'posicion' ? stances[by!] : ask === 'quien' ? 'b' : undefined,
          turn: (who, s) =>
            who === 'a'
              ? { type: 'action', id: 'proteger' }
              : {
                  type: 'action',
                  id: 'atacar',
                  with: {
                    foe: (s.present ?? []).find((p) => p.side !== 'party')?.character.id,
                    arma: 'espada',
                  },
                },
          rounds: 1,
        },
      )
      const gave = f.said('CHANGED').find((e) => e.data?.path === 'characters.b.values.protegido')
      if (gave) guarded++
    }
    expect(guarded).toBeGreaterThan(0)
    // Prepare a shot, rearward: the next ranged attack gains its dice.
    let prepared = 0
    for (let seed = 0; seed < 20 && !prepared; seed++) {
      const roles: Record<string, string> = { a: 'vanguardia', b: 'vanguardia', c: 'retaguardia' }
      const f = fight(
        seed,
        { 'soldado-orco': 1 },
        {
          members: [warrior('a'), warrior('b'), warrior('c', { inspeccionar: 4 })],
          answer: (ask, _s, by) => (ask === 'posicion' ? roles[by!] : undefined),
          turn: (who, s) =>
            who === 'c'
              ? { type: 'action', id: 'preparar-disparo' }
              : {
                  type: 'action',
                  id: 'atacar',
                  with: {
                    foe: (s.present ?? []).find((p) => p.side !== 'party')?.character.id,
                    arma: 'espada',
                  },
                },
          rounds: 1,
        },
      )
      if (f.said('CHANGED').some((e) => e.data?.path === 'characters.c.values.preparado'))
        prepared++
    }
    expect(prepared).toBeGreaterThan(0)
  })

  it('an ambush: a hero who fails ALERTA is surprised and loses the first round', () => {
    let surprised = 0
    for (let seed = 0; seed < 20 && !surprised; seed++) {
      const f = fight(
        seed,
        { 'soldado-orco': 1 },
        {
          members: [warrior('hanar', { alerta: 0 })],
          answer: (ask) => (ask === 'sorpresa' ? 'emboscada' : undefined),
          rounds: 1,
        },
      )
      if (
        !f.said('CHANGED').some((e) => e.data?.path === 'characters.hanar.conditions.sorprendido')
      )
        continue
      surprised++
      expect(f.said('ACTION_TAKEN').some((e) => e.data?.action === 'atacar')).toBe(false)
    }
    expect(surprised).toBeGreaterThan(0)
    // The company that ambushes: all SIGILO, the adversaries surprised.
    let caught = 0
    for (let seed = 0; seed < 20 && !caught; seed++) {
      const f = fight(
        seed,
        { 'soldado-orco': 1 },
        {
          members: [warrior('hanar', { sigilo: 4 })],
          answer: (ask) => (ask === 'sorpresa' ? 'emboscar' : undefined),
          rounds: 1,
        },
      )
      if (!f.said('SAID').some((e) => es(e.data?.text).startsWith('La emboscada tiene éxito')))
        continue
      caught++
      expect(f.said('ACTION_TAKEN').some((e) => e.data?.action === 'golpe-adversario')).toBe(false)
    }
    expect(caught).toBeGreaterThan(0)
  })

  it('fleeing from the rearward: the hero leaves; one who fled loses every turn after', () => {
    const f = fight(
      5,
      { 'trol-piedra-jefe': 1 },
      {
        members: [warrior('a'), warrior('b'), warrior('c')],
        answer: (ask, _s, by) => (ask === 'posicion' && by === 'a' ? 'retaguardia' : undefined),
        turn: (who, s) =>
          who === 'a'
            ? { type: 'action', id: 'huir' }
            : {
                type: 'action',
                id: 'atacar',
                with: {
                  foe: (s.present ?? []).find((p) => p.side !== 'party')?.character.id,
                  arma: 'espada',
                },
              },
      },
    )
    expect(f.said('SAID').some((e) => es(e.data?.text) === 'a abandona el campo de batalla.')).toBe(
      true,
    )
    const fled = f.entries.findIndex(
      (e) => e.code === 'SAID' && es(e.data?.text) === 'a abandona el campo de batalla.',
    )
    const after = f.entries.slice(fled + 1)
    const turns = after.filter((e) => e.code === 'ENCOUNTER_TURN' && e.data?.id === 'a').length
    const lost = after.filter((e) => e.code === 'ENCOUNTER_SKIPPED' && e.data?.id === 'a').length
    expect(lost).toBe(turns)
    expect(f.member('a').values.huido).toBe(0)
  })

  it('the fight over, a moderate wound heals', () => {
    const m = warrior('hanar')
    m.conditions = { herido: {} }
    m.values = { ...m.values, herida: 0 }
    const f = fight(1, { 'soldado-orco': 1 }, { members: [m] })
    expect(f.state.encounter).toBeUndefined()
    if (!f.member().values.herida) expect(f.member().conditions.herido).toBeUndefined()
  })

  it('off-balance: half the Endurance lost, then the next main action is recovering', () => {
    let seen = 0
    for (let seed = 0; seed < 20 && !seen; seed++) {
      const f = fight(
        seed,
        { 'trol-piedra-jefe': 1 },
        {
          answer: (ask) => (ask === 'ceder' ? 'si' : undefined),
          turn: (_who, s) =>
            s.members![0].conditions.desequilibrado
              ? { type: 'action', id: 'recuperar' }
              : { type: 'action', id: 'atacar', with: { foe: 'trol-piedra-jefe', arma: 'espada' } },
          rounds: 3,
        },
      )
      const gave = f.entries.findIndex(
        (e) =>
          e.code === 'CHANGED' &&
          e.data?.path === 'characters.hanar.conditions.desequilibrado' &&
          e.data?.to === 1,
      )
      if (gave < 0) continue
      seen++
      const lost = f.entries
        .slice(gave)
        .find((e) => e.code === 'SAID' && es(e.data?.text).startsWith('hanar pierde'))
      // The troll's Damage 6, halved, and each heavy blow's 9 (its level) before halving.
      const turnAt = f.entries.slice(0, gave).findLastIndex((e) => e.code === 'ENCOUNTER_TURN')
      const heavy = f.entries
        .slice(turnAt, gave)
        .filter((e) => e.code === 'SAID' && es(e.data?.text).includes('Golpe potente')).length
      expect(es(lost?.data?.text)).toBe(
        `hanar pierde ${Math.ceil((6 + 9 * heavy) / 2)} de Aguante.`,
      )
      const next = f.entries
        .slice(gave)
        .find(
          (e) =>
            e.code === 'ACTION_TAKEN' &&
            e.data?.by === undefined &&
            ['atacar', 'recuperar'].includes(String(e.data?.action)),
        )
      if (next) expect(next.data?.action).toBe('recuperar')
    }
    expect(seen).toBe(1)
  })

  it('cultural virtues in a fight: Dragon-slayer favoured, Wrath takes Hate, Baruk Khazâd! once, then Intimidate', () => {
    const virtue = (id: string) => ({
      key: id,
      id,
      count: 1,
      place: 'rasgos',
      tags: ['don'],
      fields: {},
    })
    const m = warrior('gimli')
    m.items = [
      ...m.items!,
      virtue('matadragones'),
      virtue('destello-de-ira'),
      virtue('baruk-khazad'),
    ]
    let hit = 0
    for (let seed = 0; seed < 10; seed++) {
      const f = fight(
        seed,
        { 'trol-piedra-jefe': 1 },
        {
          members: [m],
          rounds: 1,
          answer: (ask) => (ask === 'baruk' ? 'si' : undefined),
        },
      )
      const rolls = JSON.stringify(f.said('ROLLED').map((e) => e.data?.rolls))
      expect(rolls).toContain('favorecida')
      expect(f.member('gimli').values['baruk-usado']).toBe(1)
      expect(f.said('ACTION_TAKEN').some((e) => e.data?.action === 'intimidar')).toBe(true)
      const ira = f.said('SAID').find((e) => es(e.data?.text).includes('ante la ira'))
      if (ira) {
        hit++
        expect(f.foes()[0]?.values?.odio).toBeLessThan(9)
      }
    }
    expect(hit).toBeGreaterThan(0)
  })
})

describe.skipIf(!here)('The One Ring (personal use): councils and skill endeavours', () => {
  const packs = bundledPacks.filter((p) => p.root === 'core' || p.root === 'the-one-ring')
  const { registry } = loadPacks(engineFiles(packs))
  const system = travelSystems(registry).systems.find((s) => s.id === 'the-one-ring')!
  const world: TravelWorld = {
    km: () => 16,
    place: () => ({ terrain: 'plains' }),
    neighbors: () => [],
    distance: () => 0,
    connections: () => [],
  }
  const speaker = (id = 'bilbo', rank = 3) => {
    const m = newMember(partyOf(system), { id, name: id })
    m.values = {
      ...m.values,
      'no-fuerza': 14,
      'no-corazon': 14,
      'no-mente': 14,
      impresionar: rank,
      cortesia: rank,
      persuadir: rank,
      atletismo: rank,
      esperanza: 10,
    }
    return m
  }

  /**
   * A scene started by `start`, its questions answered by `answers`, then `act` taken over
   * and over (as the first hero) until it's over or `most` times; its journal and state.
   */
  function scene(
    seed: number,
    start: string,
    answers: Record<string, string>,
    act: { id: string; with?: Record<string, string> }[],
    most = 20,
  ) {
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'es',
    }
    const { session } = startTrip({ system, location: 'a', members: [speaker()], time: 12 * 60 })
    let s = session
    const entries: { code: string; data?: Record<string, unknown> }[] = []
    const go = (step: Parameters<typeof stepTrip>[2]) => {
      const out = stepTrip(options, s, step)
      s = out.state
      entries.push(...out.entries)
      for (let i = 0; i < 10 && s.travel.waiting?.ask; i++) {
        const ask = s.travel.waiting.ask
        const out2 = stepTrip(options, s, { type: 'resume', choice: answers[ask] ?? 'no' })
        s = out2.state
        entries.push(...out2.entries)
      }
    }
    go({ type: 'action', id: start })
    for (let i = 0; i < most && s.encounter; i++)
      go({ type: 'action', ...act[Math.min(i, act.length - 1)] })
    const said = entries.filter((e) => e.code === 'SAID').map((e) => es(e.data?.text))
    return { state: s, entries, said, values: s.party?.values ?? {} }
  }

  it('a council: the Resistance and the attitude, the introduction sets the time limit, the interaction counts successes', () => {
    const outcomes = new Set<string>()
    for (let seed = 0; seed < 30; seed++) {
      const c = scene(
        seed,
        'concilio',
        { resistencia: '6', actitud: '-1', habilidad: 'cortesia', argumento: '1', precio: 'no' },
        [{ id: 'presentacion' }, { id: 'intervenir' }],
      )
      expect(c.state.encounter).toBeUndefined()
      const intro = c.entries.find((e) => e.code === 'ORACLE_RESULT')?.data?.value as {
        resultado: string
        iconos: number
      }
      const limit = c.said.find((t) => t.startsWith('El concilio durará'))
      expect(limit).toBe(
        `El concilio durará ${6 + (intro.resultado === 'fallo' ? 0 : intro.iconos)} intentos.`,
      )
      // Reluctant: −1d on every roll; a relevant argument +1d on the interaction's.
      const rolls = c.entries.filter(
        (e) => e.data?.action === 'habilidad' && e.code === 'ACTION_TAKEN',
      )
      expect((rolls[0].data?.params as { menos?: number }).menos).toBe(1)
      expect((rolls[1].data?.params as { mas?: number }).mas).toBe(1)
      const won = Number(c.values.exitos) >= 6
      if (won) outcomes.add('exito')
      else if (c.values['mal-presentado']) outcomes.add('desastre')
      else outcomes.add('fracaso')
      if (won)
        expect(c.said).toContain('Éxito: la compañía logra lo que se propuso en el concilio.')
      else if (c.values['mal-presentado'])
        expect(c.said.some((t) => t.startsWith('¡Desastre!'))).toBe(true)
      else expect(c.said).toContain('Fracaso: la compañía no consigue lo que pedía.')
    }
    expect([...outcomes].sort()).toEqual(['desastre', 'exito', 'fracaso'])
  })

  it('a council failed may be a success at a price, if the company accepts it', () => {
    for (let seed = 0; seed < 30; seed++) {
      const c = scene(
        seed,
        'concilio',
        { resistencia: '9', actitud: '0', habilidad: 'cortesia', argumento: '0', precio: 'si' },
        [{ id: 'presentacion' }, { id: 'intervenir' }],
      )
      if (Number(c.values.exitos) >= 9 || c.values['mal-presentado']) continue
      expect(c.said.some((t) => t.startsWith('Éxito con un precio'))).toBe(true)
      return
    }
    throw new Error('no council failed after a good introduction')
  })

  it('a skill endeavour: its Resistance, a time limit or none, a disaster ends it', () => {
    // No limit: on until it's done.
    const done = scene(
      1,
      'tarea',
      { resistencia: '3', tiempo: 'sin', riesgo: '0', habilidad: 'atletismo' },
      [{ id: 'esforzarse' }],
    )
    expect(done.state.encounter).toBeUndefined()
    expect(Number(done.values.exitos)).toBeGreaterThanOrEqual(3)
    expect(done.said).toContain('La tarea se completa: la compañía logra su objetivo.')
    // Short of time: as many attempts as its Resistance.
    let failed = 0
    for (let seed = 0; seed < 20 && !failed; seed++) {
      const short = scene(
        seed,
        'tarea',
        { resistencia: '9', tiempo: '0', riesgo: '0', habilidad: 'atletismo' },
        [{ id: 'esforzarse' }],
      )
      expect(short.state.encounter).toBeUndefined()
      const tries = short.entries.filter(
        (e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'esforzarse',
      )
      if (Number(short.values.exitos) >= 9) continue
      expect(tries).toHaveLength(9)
      expect(short.said).toContain(
        'La tarea fracasa: se acabó el tiempo, o la compañía la abandonó.',
      )
      failed++
    }
    expect(failed).toBe(1)
    // A disaster: the first failed roll ends it.
    let ruined = 0
    for (let seed = 0; seed < 20 && !ruined; seed++) {
      const risky = scene(
        seed,
        'tarea',
        { resistencia: '9', tiempo: 'sin', riesgo: '2', habilidad: 'atletismo' },
        [{ id: 'esforzarse' }],
      )
      if (!risky.values.desastre) continue
      ruined++
      expect(risky.state.encounter).toBeUndefined()
      expect(risky.said).toContain(
        '¡Desastre! La tarea fracasa por completo y no se puede reanudar.',
      )
    }
    expect(ruined).toBe(1)
  })
})

describe.skipIf(!here)('The One Ring (personal use): the Shadow', () => {
  const packs = bundledPacks.filter((p) => p.root === 'core' || p.root === 'the-one-ring')
  const { registry } = loadPacks(engineFiles(packs))
  const system = travelSystems(registry).systems.find((s) => s.id === 'the-one-ring')!
  const world: TravelWorld = {
    km: () => 16,
    place: () => ({ terrain: 'plains' }),
    neighbors: () => [],
    distance: () => 0,
    connections: () => [],
  }
  const trait = (id: string, tags: string[]) => ({
    key: id,
    id,
    count: 1,
    place: 'rasgos',
    tags,
    fields: {},
  })
  /** A hero of Corazón 5 (Hope 10 at most), Valor 2, Sabiduría 1; Shadow as given. */
  const hero = (id = 'frodo', sombra = 0, more: Record<string, number> = {}) => {
    const m = newMember(partyOf(system), { id, name: id })
    m.values = {
      ...m.values,
      corazon: 5,
      'no-corazon': 15,
      'no-mente': 14,
      valor: 2,
      sabiduria: 1,
      esperanza: 8,
      sombra,
      ...more,
    }
    m.items = [trait('atraccion-secretos', ['don', 'senda'])]
    return m
  }
  function act(seed: number, id: string, members = [hero()], answers: Record<string, string> = {}) {
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'es',
    }
    const { session } = startTrip({ system, location: 'a', members, time: 12 * 60 })
    let out = stepTrip(options, { ...session, acting: members[0].id } as SessionState, {
      type: 'action',
      id,
    })
    const entries = [...out.entries]
    for (let i = 0; i < 12 && out.state.travel.waiting?.ask; i++) {
      out = stepTrip(options, out.state, {
        type: 'resume',
        choice: answers[out.state.travel.waiting.ask] ?? 'no',
      })
      entries.push(...out.entries)
    }
    const results = entries
      .filter((e) => e.code === 'ORACLE_RESULT')
      .map((e) => e.data?.value as { resultado: string; iconos: number })
    return {
      state: out.state,
      entries,
      results,
      member: (who = members[0].id) => out.state.members!.find((m) => m.id === who)!,
    }
  }
  const esperanzaMax = (m: { values: Record<string, number> }) => m.values['esperanza-max']

  it('Dread: a VALOR Shadow test takes a point off and one an icon; a misdeed has none', () => {
    const seen = new Set<string>()
    for (let seed = 0; seed < 30; seed++) {
      const d = act(seed, 'sombra', [hero()], { fuente: 'pavor', puntos: '3', quienes: 'uno' })
      const r = d.results[0]
      seen.add(r.resultado === 'fallo' ? 'fallo' : 'exito')
      const want = r.resultado === 'fallo' ? 3 : Math.max(3 - 1 - r.iconos, 0)
      expect(d.member().values.sombra).toBe(want)
    }
    expect([...seen].sort()).toEqual(['exito', 'fallo'])
    const bad = act(1, 'sombra', [hero()], { fuente: 'fechoria', puntos: '2', quienes: 'uno' })
    expect(bad.results).toHaveLength(0)
    expect(bad.member().values.sombra).toBe(2)
    const murder = act(1, 'sombra', [hero()], { fuente: 'asesinato', quienes: 'uno' })
    expect(murder.member().values.sombra).toBe(5)
    expect(murder.member().values.cicatrices).toBe(1)
    // The whole company, each with their own test.
    const all = act(2, 'sombra', [hero('frodo'), hero('sam')], {
      fuente: 'fechoria',
      puntos: '1',
      quienes: 'todos',
    })
    expect(all.member('frodo').values.sombra).toBe(1)
    expect(all.member('sam').values.sombra).toBe(1)
  })

  it('never past maximum Hope; there, every roll is ill-favoured', () => {
    const m = hero()
    const max = esperanzaMax(act(1, 'descanso-corto', [m]).member())
    const full = act(1, 'sombra', [hero('frodo', max - 1)], {
      fuente: 'fechoria',
      puntos: '4',
      quienes: 'uno',
    })
    expect(full.member().values.sombra).toBe(max)
    expect(full.member().conditions.abrumado).toBeDefined()
    const roll = act(1, 'habilidad', [full.member()], { habilidad: 'alerta' })
    const rolled = roll.entries.find((e) => e.code === 'ROLLED')?.data?.rolls as {
      modes?: string[]
    }[]
    expect(JSON.stringify(rolled)).toContain('desfavorecida')
  })

  it('strengthening the will trades all the Shadow for a scar', () => {
    const f = act(1, 'fortalecer', [hero('frodo', 4, { cicatrices: 1 })])
    expect(f.member().values.cicatrices).toBe(2)
    expect(f.member().values.sombra).toBe(2)
  })

  it('a bout of madness: the Shadow back to its scars, a flaw of the path; with four, lost', () => {
    const max = esperanzaMax(act(1, 'descanso-corto', [hero()]).member())
    const b = act(1, 'brote', [hero('frodo', max, { cicatrices: 1 })])
    const m = b.member()
    expect(m.values.sombra).toBe(1)
    expect(m.values.defectos).toBe(1)
    expect(m.items!.some((i) => i.id === 'altanero')).toBe(true)
    expect(m.conditions.abrumado).toBeUndefined()
    // The third step of its path.
    const third = act(1, 'brote', [hero('frodo', max, { defectos: 2 })]).member()
    expect(third.items!.some((i) => i.id === 'intrigante')).toBe(true)
    // With all four: lost to the Shadow.
    const lost = act(1, 'brote', [hero('frodo', max, { defectos: 4 })]).member()
    expect(lost.conditions.sucumbido).toBeDefined()
    expect(lost.values.defectos).toBe(4)
    // A flaw that hampers the skill: ill-favoured.
    const flawed = { ...hero(), items: [...hero().items!, trait('altanero', ['don', 'defecto'])] }
    const r = act(1, 'habilidad', [flawed], { habilidad: 'cortesia', defecto: 'si' })
    const rolled = r.entries.find((e) => e.code === 'ROLLED')?.data?.rolls
    expect(JSON.stringify(rolled)).toContain('desfavorecida')
  })

  it('a dreadful foe: every hero tests VALOR as the fight begins, the failed daunted', () => {
    let daunted = 0
    for (let seed = 0; seed < 10 && !daunted; seed++) {
      const options = {
        system,
        world,
        oracle: createOracleEngine({ registry, random: seeded(seed) }),
        locale: 'es',
      }
      const { session } = startTrip({
        system,
        location: 'a',
        members: [hero('frodo', 0, { valor: 0 })],
        time: 22 * 60,
      })
      let s = applyResult(session, { effects: { 'present.tumulario': 1 } }, {}, partyOf(system))
      let out = stepTrip(options, s, { type: 'action', id: 'combatir' })
      const entries = [...out.entries]
      for (let i = 0; i < 12 && out.state.travel.waiting?.ask; i++) {
        const ask = out.state.travel.waiting.ask
        out = stepTrip(options, out.state, {
          type: 'resume',
          choice: { voleas: '0', circunstancia: '0', sorpresa: 'no' }[ask] ?? 'no',
        })
        entries.push(...out.entries)
      }
      s = out.state
      const said = entries.filter((e) => e.code === 'SAID').map((e) => es(e.data?.text))
      expect(said.some((t) => t.startsWith('Una presencia terrorífica'))).toBe(true)
      expect(
        entries.some((e) => e.code === 'ACTION_TAKEN' && e.data?.action === 'sombra-recibir'),
      ).toBe(true)
      const frodo = s.members!.find((m) => m.id === 'frodo')!
      if (frodo.conditions.amedrentado) daunted++
    }
    expect(daunted).toBe(1)
  })

  it('Strike fear and Dreadful spells: a point of Hate, once a fight; a spell may put a hero to sleep', () => {
    const options = (seed: number) => ({
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'es',
    })
    /** A fight against one of `foe`, played until its first adversary's turn is done. */
    const firstTurn = (seed: number, foe: string) => {
      const o = options(seed)
      const { session } = startTrip({
        system,
        location: 'a',
        members: [hero('frodo', 0, { valor: 0, sabiduria: 0 })],
        time: 22 * 60,
      })
      let s = applyResult(session, { effects: { [`present.${foe}`]: 1 } }, {}, partyOf(system))
      const entries: { code: string; data?: Record<string, unknown> }[] = []
      const go = (step: Parameters<typeof stepTrip>[2]) => {
        const out = stepTrip(o, s, step)
        s = out.state
        entries.push(...out.entries)
      }
      go({ type: 'action', id: 'combatir' })
      for (
        let i = 0;
        i < 40 &&
        s.encounter &&
        !entries.some((e) => e.code === 'ENCOUNTER_TURN' && e.data?.side === 'foes');
        i++
      ) {
        const ask = s.travel.waiting?.ask
        if (ask)
          go({
            type: 'resume',
            choice:
              { voleas: '0', circunstancia: '0', sorpresa: 'no', posicion: 'vanguardia' }[ask] ??
              s.travel.waiting?.choices?.[0] ??
              'no',
          })
        else if (s.encounter.stage === 'shown' || s.encounter.stage === 'acted')
          go({ type: 'encounter', what: 'next' })
        else go({ type: 'action', id: 'recuperar' })
      }
      // The foe's turn itself, and its questions.
      for (let i = 0; i < 12 && s.travel.waiting?.ask; i++) go({ type: 'resume', choice: 'no' })
      const said = entries.filter((e) => e.code === 'SAID').map((e) => es(e.data?.text))
      const foeOf = () => (s.present ?? []).find((p) => p.character.template?.id === foe)?.character
      return { s, said, foe: foeOf(), frodo: s.members!.find((m) => m.id === 'frodo')! }
    }
    const troll = firstTurn(1, 'gran-trol-cavernas')
    expect(troll.said.some((t) => t.includes('infunde temor'))).toBe(true)
    expect(troll.foe?.values?.temor).toBe(1)
    let slept = 0
    for (let seed = 0; seed < 10 && !slept; seed++) {
      const w = firstTurn(seed, 'tumulario')
      expect(w.said.some((t) => t.includes('lanza un conjuro terrible contra frodo'))).toBe(true)
      expect(w.foe?.values?.conjuro).toBe(1)
      if (w.frodo.conditions.hechizado) slept++
    }
    expect(slept).toBe(1)
  })
})

describe.skipIf(!here)('The One Ring (personal use): the fellowship phase', () => {
  const packs = bundledPacks.filter((p) => p.root === 'core' || p.root === 'the-one-ring')
  const { registry } = loadPacks(engineFiles(packs))
  const system = travelSystems(registry).systems.find((s) => s.id === 'the-one-ring')!
  // A skipped suite still runs this body to collect its tests: no private pack in CI, no system.
  const sheet = system?.sheet as NonNullable<typeof system.sheet>
  const world: TravelWorld = {
    km: () => 16,
    place: () => ({ terrain: 'plains' }),
    neighbors: () => [],
    distance: () => 0,
    connections: () => [],
  }
  const item = (id: string, tags: string[] = []) => ({
    key: id,
    id,
    count: 1,
    place: 'rasgos',
    tags,
    fields: {},
  })
  /** A hero of Corazón 5 and Mente 4; more values and items as given. */
  const hero = (id: string, more: Record<string, number> = {}, items: string[] = []) => {
    const m = newMember(partyOf(system), { id, name: id })
    m.values = { ...m.values, corazon: 5, mente: 4, esperanza: 2, sombra: 0, ...more }
    m.items = items.map((i) => item(i))
    return m
  }
  /** An action played, each ask answered from its queue (else its first choice). */
  function play(
    seed: number,
    id: string,
    members: ReturnType<typeof hero>[],
    answers: Record<string, string[]> = {},
    party: Record<string, number> = {},
    session?: SessionState,
  ) {
    const options = {
      system,
      world,
      oracle: createOracleEngine({ registry, random: seeded(seed) }),
      locale: 'es',
    }
    let state = session ?? startTrip({ system, location: 'a', members, time: 12 * 60 }).session
    if (Object.keys(party).length)
      state = applyResult(
        state,
        {
          effects: Object.fromEntries(
            Object.entries(party).map(([k, v]) => [`party.values.${k}`, `=${v}`]),
          ),
        },
        {},
        partyOf(system),
      )
    const queue = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, [...v]]))
    let out = stepTrip(options, { ...state, acting: members[0]!.id } as SessionState, {
      type: 'action',
      id,
    })
    const entries = [...out.entries]
    const offered: Record<string, string[]> = {}
    for (let i = 0; i < 30 && out.state.travel.waiting?.ask; i++) {
      const w = out.state.travel.waiting
      offered[w.ask!] = [...(w.choices ?? [])]
      const choice = queue[w.ask!]?.shift() ?? w.choices?.[0] ?? 'no'
      out = stepTrip(options, out.state, { type: 'resume', choice })
      entries.push(...out.entries)
    }
    const said = entries.filter((e) => e.code === 'SAID').map((e) => es(e.data?.text))
    return {
      state: out.state,
      entries,
      said,
      offered,
      member: (who: string) => out.state.members!.find((m) => m.id === who)!,
      party: () => out.state.party!.values as Record<string, number>,
    }
  }

  it('its points: one a hero, one more a Man of Bree, the patron’s; spent for Hope, renewed as a session ends', () => {
    const company = [hero('frodo'), hero('cebadilla', {}, ['sangre-de-bree'])]
    const g = play(1, 'mecenas', company, { quien: ['gandalf'] })
    expect(g.party()).toMatchObject({ mecenas: 4, 'comunidad-max': 5, comunidad: 5 })
    expect(g.said).toContain('La compañía tiene 5 puntos de Comunidad.')
    const used = play(1, 'usar-comunidad', company, { heroe: ['frodo'] }, {}, g.state)
    expect(used.member('frodo').values.esperanza).toBe(3)
    expect(used.party().comunidad).toBe(4)
    const ended = play(1, 'fin-sesion', company, {}, {}, used.state)
    expect(ended.party().comunidad).toBe(5)
    expect(ended.member('frodo').values).toMatchObject({
      'puntos-habilidad': 3,
      'puntos-aventura': 3,
    })
  })

  it('a phase: Hope back by Heart (a Ranger, half), Shadow off for what was achieved, an undertaking and a free one', () => {
    const company = [
      hero('frodo', { sombra: 4, cicatrices: 1, 'ocupacion-erudito': 1 }),
      hero('trancos', { sombra: 1 }, ['lealtad-dunedain']),
    ]
    const p = play(2, 'fase-comunidad', company, {
      yule: ['no'],
      logros: ['2'],
      cual: ['fortalecer', 'mapas'],
    })
    expect(p.member('frodo').values).toMatchObject({ esperanza: 7, sombra: 2, 'en-fase': 1 })
    expect(p.member('trancos').values).toMatchObject({ esperanza: 5, sombra: 0 })
    // Two heroes and Fortalecer la comunidad; Estudiar mapas free, by the Scholar.
    expect(p.party()).toMatchObject({ 'comunidad-max': 3, comunidad: 3, mapas: 1, fases: 1 })
    // Without a Scholar, no maps for free.
    const none = play(2, 'fase-comunidad', [hero('sam')], {
      yule: ['no'],
      logros: ['0'],
      cual: ['rumores', 'mapas'],
    })
    expect(none.party().mapas).toBe(0)
    // A second phase starts only once this one is over.
    const back = play(2, 'volver', company, {}, {}, p.state)
    expect(back.member('frodo').values['en-fase']).toBe(0)
  })

  it('at Yule: all Hope, Mind’s Skill points, an undertaking each: a scar healed for 5 Adventure points', () => {
    const company = [hero('frodo', { sombra: 3, cicatrices: 2, 'puntos-aventura': 6 }), hero('sam')]
    const y = play(3, 'fase-comunidad', company, {
      yule: ['si'],
      logros: ['0'],
      cual: ['cicatrices', 'cancion', 'ninguna'],
      tipo: ['victoria'],
    })
    const frodo = y.member('frodo')
    expect(frodo.values).toMatchObject({
      'puntos-habilidad': 4,
      'puntos-aventura': 1,
      cicatrices: 1,
      sombra: 2,
    })
    expect(frodo.values.esperanza).toBe(frodo.values['esperanza-max'])
    expect(y.party().victorias).toBe(1)
  })

  it('experience spent on the card: a rank a skill, a proficiency, VALOR with a reward or SABIDURÍA with a virtue', () => {
    const ready = hero('frodo', {
      'en-fase': 1,
      'puntos-habilidad': 14,
      'puntos-aventura': 12,
      cantar: 1,
      sigilo: 0,
      valor: 1,
      sabiduria: 1,
    })
    expect(advancesReady(sheet.def, ready)).toEqual([
      'entrenamiento',
      'desarrollo',
      'valor-sabiduria',
    ])
    const trained = advanceMember(system, sheet, ready, 'entrenamiento', {
      seed: 'e',
      values: { cantar: 2, sigilo: 1 },
    })
    expect(trained.character.values).toMatchObject({
      cantar: 2,
      sigilo: 1,
      'puntos-habilidad': 2,
      entrenado: 1,
    })
    expect(advancesReady(sheet.def, trained.character)).not.toContain('entrenamiento')
    const lessons = advanceSheet(sheet.def, 'entrenamiento', ready)
    expect(buildProblems(lessons, { cantar: 3 })).toContainEqual({
      code: 'ABOVE_MAX',
      value: 'cantar',
      max: 2,
    })
    // VALOR: a reward; SABIDURÍA: a virtue; not both.
    const brave = advanceMember(system, sheet, ready, 'valor-sabiduria', {
      seed: 'v',
      values: { valor: 2 },
      rows: { recompensa: 'afilada' },
      oracle: createOracleEngine({ registry, random: seeded(1) }),
      locale: 'es',
    })
    expect(brave.character.values).toMatchObject({ valor: 2, 'puntos-aventura': 4, crecido: 1 })
    expect(brave.steps.find((x) => 'id' in x.step && x.step.id === 'recompensa')?.open).toBe(true)
    expect(brave.steps.find((x) => 'id' in x.step && x.step.id === 'virtud')?.open).toBe(false)
    const wise = advanceMember(system, sheet, ready, 'valor-sabiduria', {
      seed: 'w',
      values: { sabiduria: 2 },
      rows: { virtud: 'confianza' },
      oracle: createOracleEngine({ registry, random: seeded(1) }),
      locale: 'es',
    })
    expect(wise.character.values).toMatchObject({
      sabiduria: 2,
      'esperanza-base': (ready.values['esperanza-base'] as number) + 2,
    })
    expect(
      buildProblems(advanceSheet(sheet.def, 'valor-sabiduria', ready), { valor: 2, sabiduria: 2 }),
    ).toContainEqual({ code: 'TOO_MANY_HIGHER', higher: 1 })
    // Outside a fellowship phase, nothing.
    expect(
      advancesReady(sheet.def, { ...ready, values: { ...ready.values, 'en-fase': 0 } }),
    ).toEqual([])
  })

  it('a song: once an adventuring phase, Weary ignored by those whose SONG succeeds', () => {
    const tired = hero('frodo', { aguante: 1, cantar: 3 })
    const sung = play(4, 'cantar', [tired], { tipo: ['victoria'] }, { victorias: 1 })
    expect(sung.party()['victorias-cantadas']).toBe(1)
    const frodo = sung.member('frodo')
    if (frodo.conditions.cancion) expect(frodo.conditions.cansado).toBeUndefined()
    // Sung: no song of victory left.
    const again = play(4, 'cantar', [tired], { tipo: ['victoria'] }, {}, sung.state)
    expect(again.said.join()).not.toContain('CANTAR')
    expect(again.party()['victorias-cantadas']).toBe(1)
  })

  it('the bond: a Wound to it costs a point of Shadow; supporting it gives (2d)', () => {
    const sam = { ...hero('sam'), relations: [{ kind: 'vinculo', to: 'character:frodo' }] }
    const w = play(5, 'herida', [hero('frodo'), sam, hero('pippin')])
    expect(w.member('sam').values.sombra).toBe(1)
    expect(w.member('pippin').values.sombra).toBe(0)
    expect(w.said.join()).toContain('sam sufre por su vínculo')
  })

  it('Gandalf: a point of Fellowship makes a Shadow test favoured', () => {
    const p = play(
      6,
      'sombra',
      [hero('frodo')],
      { gandalf: ['si'], fuente: ['pavor'], puntos: ['2'], quienes: ['uno'] },
      { mecenas: 4, 'comunidad-max': 3, comunidad: 3 },
    )
    expect(p.party().comunidad).toBe(2)
    const rolled = p.entries.find((e) => e.code === 'ROLLED')?.data?.rolls
    expect(JSON.stringify(rolled)).toContain('favorecida')
  })

  describe('treasure', () => {
    const blessed = (skill: string) => ({
      key: 'artefacto',
      id: 'artefacto',
      count: 1,
      place: 'tesoros',
      tags: ['magico', 'artefacto', `bendicion-${skill}`],
      fields: { carga: 1 },
    })

    it('a hoard: its worth for each hero, carried as Load; the magical rolls of whoever searches it', () => {
      const t = play(1, 'tesoro', [hero('frodo'), hero('sam')], { nivel: ['mayor'] })
      const frodo = t.member('frodo').values.tesoro as number
      expect(frodo).toBeGreaterThanOrEqual(2)
      expect(frodo).toBeLessThanOrEqual(12)
      expect(t.member('sam').values.tesoro).toBe(frodo)
      expect(t.said).toContain(
        `Cada héroe se lleva ${frodo} puntos de Riqueza (${frodo * 2} en total).`,
      )
      const carga = (c: ReturnType<typeof hero>) =>
        settleCharacter(sheet.def, c).state.values.carga as number
      const load = carga(t.member('sam'))
      const before = carga({ ...t.member('sam'), values: { ...t.member('sam').values, tesoro: 0 } })
      expect(load).toBe((before as number) + frodo)
      // A mount carries ten of them.
      const mounted = { ...t.member('sam'), values: { ...t.member('sam').values, vigor: 1 } }
      expect(carga(mounted)).toBe((before as number) + Math.max(frodo - 10, 0))
      // Some seed finds something enchanted: kept by whoever searched, its blessings its tags.
      let found: ReturnType<typeof play> | undefined
      for (let seed = 1; seed < 80 && !found; seed++) {
        const f = play(seed, 'tesoro', [hero('frodo'), hero('sam')], { nivel: ['maravilloso'] })
        if ((f.member('frodo').items ?? []).some((i) => i.tags?.includes('magico'))) found = f
      }
      expect(found).toBeDefined()
      const things = found!.member('frodo').items!.filter((i) => i.tags?.includes('magico'))
      for (const thing of things) {
        const blessings = thing.tags!.filter((x) => x.startsWith('bendicion-'))
        expect(blessings).toHaveLength(thing.id === 'artefacto' ? 1 : 2)
        expect(new Set(blessings).size).toBe(blessings.length)
      }
      expect((found!.member('sam').items ?? []).some((i) => i.tags?.includes('magico'))).toBe(false)
    })

    it('a blessing: (2d) on its skill, and a point of Hope for a magical success', () => {
      const bearer = { ...hero('frodo', { sigilo: 0, 'no-mente': 30 }), items: [blessed('sigilo')] }
      const m = play(2, 'habilidad', [bearer], { habilidad: ['sigilo'], esperanza: ['magico'] })
      expect(m.member('frodo').values.esperanza).toBe(1)
      const told = m.entries.find((e) => e.code === 'TABLE_RESOLVED' || e.code === 'ROLLED')
      expect(JSON.stringify(m.entries)).toMatch(/éxito mágico|Éxito extraordinario|Gran éxito/)
      expect(told).toBeDefined()
      // Its two Success dice, with no rank in the skill.
      const rolled = JSON.stringify(m.entries.find((e) => e.code === 'ROLLED')?.data)
      expect(rolled).toContain('2d(dice.exito)')
      // Without the blessing, no magical success offered.
      const options = {
        system,
        world,
        oracle: createOracleEngine({ registry, random: seeded(2) }),
        locale: 'es',
      }
      const plain = hero('sam')
      const { session } = startTrip({ system, location: 'a', members: [plain], time: 12 * 60 })
      let out = stepTrip(options, { ...session, acting: 'sam' } as SessionState, {
        type: 'action',
        id: 'habilidad',
      })
      out = stepTrip(options, out.state, { type: 'resume', choice: 'sigilo' })
      expect(out.state.travel.waiting?.ask).toBe('esperanza')
      expect(out.state.travel.waiting?.choices).not.toContain('magico')
    })

    it('the fellowship phase: the treasure carried into their Treasure, the standard of living rising', () => {
      const rich = hero('frodo', { tesoro: 40, riqueza: 0, 'nivel-vida': 1 })
      const f = play(3, 'fase-comunidad', [rich], { yule: ['no'], logros: ['0'] })
      expect(f.member('frodo').values).toMatchObject({ tesoro: 0, riqueza: 40, 'nivel-vida': 2 })
    })

    it('treasure hidden where it was found, and taken back', () => {
      const h = play(4, 'esconder-tesoro', [hero('frodo', { tesoro: 7 }), hero('sam')])
      expect(h.member('frodo').values.tesoro).toBe(0)
      expect(h.party().escondido).toBe(7)
      const back = play(4, 'recuperar-tesoro', [h.member('sam')], {}, {}, h.state)
      expect(back.member('sam').values.tesoro).toBe(7)
      expect(back.party().escondido).toBe(0)
    })
  })

  describe('famous weapons and armour', () => {
    const forge = () =>
      play(1, 'crear-famosa', [hero('aragorn', { valor: 3 })], {
        pieza: ['espada'],
        manufactura: ['numenoreana'],
        perdicion: ['orco'],
        perdicion2: ['trol'],
        q1: ['cruel-mayor'],
        q2: ['afilada'],
        q3: ['rasgadora'],
      })
    const sword = (c: {
      items?: { id: string; tags?: string[]; fields?: Record<string, number> }[]
    }) => (c.items ?? []).find((i) => i.id === 'espada' && i.tags?.includes('famosa'))!

    it('Heritage of Arnor: once, an heirloom weapon with a single enchanted quality (or a blessed artefact)', () => {
      const ranger = hero('aragorn', {}, ['herencia-de-arnor'])
      const h = play(7, 'herencia-arnor', [ranger], {
        tipo: ['famosa'],
        pieza: ['espada'],
        manufactura: ['numenoreana'],
        perdicion: ['orco'],
        perdicion2: ['trol'],
        q1: ['cruel-mayor'],
      })
      const blade = sword(h.member('aragorn'))
      expect(blade.tags).toEqual(expect.arrayContaining(['reliquia', 'numenoreana', 'cruel-mayor']))
      expect(blade.tags).not.toContain('latente')
      // Only enchanted qualities offered, and no second one asked.
      expect(h.offered.q1).not.toContain('afilada')
      expect(h.offered.q1).toContain('cruel-mayor')
      expect(h.offered.q2).toBeUndefined()
      expect(h.said).toContain('aragorn guarda la herencia de Arnor de su linaje.')
      // Once: never again.
      const again = play(8, 'herencia-arnor', [h.member('aragorn')], {}, {}, h.state)
      expect(again.entries.some((e) => e.code === 'ACTION_TAKEN')).toBe(false)
      // Or a marvellous artefact, blessing the skill chosen.
      const a = play(9, 'herencia-arnor', [ranger], {
        tipo: ['artefacto'],
        habilidad: ['explorar'],
      })
      const relic = a.member('aragorn').items!.find((i) => i.id === 'artefacto')!
      expect(relic.tags).toEqual(expect.arrayContaining(['bendicion-explorar', 'reliquia']))
    })

    it('made with its make, its banes and three qualities, the first awake and the rest latent in order', () => {
      const f = forge()
      const blade = sword(f.member('aragorn'))
      expect(blade.tags).toEqual(
        expect.arrayContaining([
          'famosa',
          'numenoreana',
          'perdicion-orco',
          'perdicion-trol',
          'cruel-mayor',
          'latente',
          'latente-2-afilada',
          'latente-3-rasgadora',
        ]),
      )
      expect(blade.tags).not.toContain('nueva')
      expect(blade.tags).not.toContain('afilada')
      // Cruel superior, Númenórean: +2 Injury now; Keen not yet.
      expect(blade.fields).toMatchObject({ herida: 18, despiertas: 1, latentes: 2 })
      expect(blade.fields?.perforante ?? 10).toBe(10)
      // What the first could be: a weapon's, of its make; never armour's or a Dwarf's.
      expect(f.offered.q1).toEqual(
        expect.arrayContaining(['cruel', 'cruel-mayor', 'exterminadora']),
      )
      expect(f.offered.q1).not.toContain('ajustado')
      expect(f.offered.q1).not.toContain('arma-runica')
      // Never two of a kind: Cruel superior taken, no Cruel.
      expect(f.offered.q2).not.toContain('cruel')
      expect(f.offered.q2).toContain('ninguna')
    })

    it('a rank of VALOR instead of a reward awakens the next latent quality, in order', () => {
      const f = forge()
      const aragorn = f.member('aragorn')
      const grown = advanceMember(
        system,
        sheet,
        { ...aragorn, values: { ...aragorn.values, 'en-fase': 1, 'puntos-aventura': 20 } },
        'valor-sabiduria',
        {
          seed: 'c',
          values: { valor: 4 },
          rows: { recompensa: 'despertar' },
          oracle: createOracleEngine({ registry, random: seeded(1) }),
          locale: 'es',
        },
      )
      expect(grown.character.values.despertares).toBe(1)
      const a = play(2, 'despertar-latente', [grown.character as ReturnType<typeof hero>])
      // Only the next in order: taken without asking.
      expect(a.offered.q).toBeUndefined()
      const blade = sword(a.member('aragorn'))
      expect(blade.tags).toContain('afilada')
      expect(blade.tags).not.toContain('latente-2-afilada')
      expect(blade.fields).toMatchObject({ perforante: 9, despiertas: 2, latentes: 1 })
      expect(a.member('aragorn').values.despertares).toBe(0)
    })

    it('a treasury: a better piece given to their people awakens as many latent qualities as its rewards', () => {
      const f = forge()
      const aragorn = f.member('aragorn')
      const shield = {
        key: 'escudo',
        id: 'escudo',
        count: 1,
        place: 'equipo',
        tags: ['escudo', 'pieza'],
        fields: { parada: 3, carga: 4 },
      }
      const giver = { ...aragorn, items: [...aragorn.items!, shield] } as ReturnType<typeof hero>
      const t = play(4, 'fase-comunidad', [giver], {
        yule: ['no'],
        logros: ['0'],
        cual: ['tesoreria', 'ninguna'],
        donada: ['escudo'],
        recompensas: ['2'],
      })
      const after = t.member('aragorn')
      expect(after.items!.some((i) => i.id === 'escudo')).toBe(false)
      expect(after.values.despertares).toBe(2)
      // The famous sword is never offered as the gift: the shield alone, taken without asking.
      expect(t.offered.donada).toBeUndefined()
      // Two awakened in order: Keen, then Rending.
      let s = t.state
      for (const seed of [5, 6]) s = play(seed, 'despertar-latente', [after], {}, {}, s).state
      const blade = sword(s.members!.find((m) => m.id === 'aragorn')!)
      expect(blade.tags).toEqual(expect.arrayContaining(['afilada', 'rasgadora']))
      expect(blade.tags).not.toContain('latente')
      expect(blade.fields).toMatchObject({ despiertas: 3, latentes: 0 })
    })
  })

  describe('the Eye of Mordor and the Hunt', () => {
    const famous = {
      key: 'espada',
      id: 'espada',
      count: 1,
      place: 'equipo',
      tags: ['arma', 'famosa'],
      fields: {},
    }
    // Settled, as heroes in play are: their values made of others worked out.
    const settled = (h: ReturnType<typeof hero>) => ({
      ...h,
      values: settleCharacter(sheet.def, h).state.values,
    })
    const company = () => [
      settled(hero('frodo')),
      settled({
        ...hero('trancos', { valor: 4 }),
        items: [{ ...item('reyes-de-los-hombres'), fields: { ojo: 3 } }, famous],
      }),
    ]

    it('starts from who they are: the most hated culture, VALOUR 4 or more, each famous piece', () => {
      const a = play(1, 'atencion-inicial', company())
      // A Dúnadan 3, Strider's VALOUR 1, his famous sword 2.
      expect(a.party()).toMatchObject({ 'atencion-inicial': 6, atencion: 6 })
      expect(a.said).toContain('La Atención del Ojo empieza en 6.')
      // Hobbits alone: nothing.
      expect(play(1, 'atencion-inicial', [hero('frodo'), hero('sam')]).party().atencion).toBe(0)
    })

    it('rises out of a fight: an Eye on the Feat die, Shadow gained, magic shown', () => {
      let eye: ReturnType<typeof play> | undefined
      for (let seed = 1; seed < 80 && !eye; seed++) {
        const r = play(seed, 'habilidad', [hero('frodo')], {
          habilidad: ['saber'],
          esperanza: ['no'],
        })
        if (
          r.entries.some(
            (e) => e.code === 'ORACLE_RESULT' && JSON.stringify(e.data).includes('"proeza":0'),
          )
        )
          eye = r
      }
      expect(eye).toBeDefined()
      expect(eye!.party().atencion).toBe(1)
      const shadow = play(2, 'sombra', [hero('frodo')], {
        fuente: ['fechoria'],
        puntos: ['2'],
        quienes: ['uno'],
      })
      expect(shadow.member('frodo').values.sombra).toBe(2)
      expect(shadow.party().atencion).toBe(2)
      const magic = play(3, 'magia', [hero('frodo')], { cuanto: ['3'] })
      expect(magic.party().atencion).toBe(3)
      expect(magic.said).toContain('La Atención del Ojo sube a 3 (el Umbral de caza es 16).')
    })

    it('the Hunt: at the threshold of the region (and its modifiers) revealed, an episode, back to the start', () => {
      // A wild land: 16. At 15, a minor spell reveals them.
      const r = play(
        4,
        'magia',
        [hero('frodo')],
        { cuanto: ['1'] },
        { atencion: 15, 'atencion-inicial': 4 },
      )
      expect(r.said).toContain(
        'La Atención del Ojo llega a 16, el Umbral de caza es 16: ¡la compañía queda revelada!',
      )
      expect(
        r.entries.some(
          (e) => e.code === 'ORACLE_RESULT' && JSON.stringify(e.data).includes('revelacion'),
        ),
      ).toBe(true)
      expect(r.party().atencion).toBe(4)
      // Under a wizard's protection (+4): 20, still hidden.
      const m = play(
        5,
        'caza-modificadores',
        [hero('frodo')],
        { protegida: ['si'] },
        { atencion: 15 },
      )
      expect(m.party()['caza-mod']).toBe(4)
      const hidden = play(5, 'magia', [hero('frodo')], { cuanto: ['1'] }, {}, m.state)
      expect(hidden.party().atencion).toBe(16)
      // From the frying pan into the fire: −1d until the plight ends.
      let pan: ReturnType<typeof play> | undefined
      for (let seed = 1; seed < 80 && !pan; seed++) {
        const t = play(seed, 'magia', [hero('frodo')], { cuanto: ['1'] }, { atencion: 15 })
        if (t.party().sarten === 1) pan = t
      }
      expect(pan).toBeDefined()
      const over = play(6, 'aprieto-fin', [hero('frodo')], {}, {}, pan!.state)
      expect(over.party().sarten).toBe(0)
    })
  })

  describe('cursed items', () => {
    const thing = (id: string, tags: string[], fields: Record<string, number> = {}) => ({
      key: id,
      id,
      count: 1,
      place: 'tesoros',
      tags,
      fields: { carga: 1, ...fields },
    })
    const curse = (who: ReturnType<typeof hero>, answers: Record<string, string[]>, seed = 1) =>
      play(seed, 'maldecir', [who], answers)

    it('Weakening: the TN of its attribute 2 higher while carried; broken, as it was', () => {
      const bearer = {
        ...hero('frodo', { 'no-mente': 14 }),
        items: [thing('artefacto', ['magico', 'artefacto', 'bendicion-sigilo'])],
      }
      const c = curse(bearer, {
        cosa: ['artefacto'],
        maldicion: ['debilitante'],
        atributo: ['mente'],
      })
      const cursed = c.member('frodo')
      expect(cursed.items![0].tags).toEqual(
        expect.arrayContaining(['maldito', 'maldicion-debilitante', 'debilita-mente']),
      )
      expect(cursed.conditions['debilitado-mente']).toBeTruthy()
      expect(valuesNow(sheet.def, cursed)['no-mente']).toBe(
        (cursed.values['no-mente'] as number) + 2,
      )
      const broken = play(2, 'romper-maldicion', [cursed], { cosa: ['artefacto'] }, {}, c.state)
      const after = broken.member('frodo')
      expect(after.items![0].tags).toEqual(['magico', 'artefacto', 'bendicion-sigilo'])
      expect(after.conditions['debilitado-mente']).toBeFalsy()
    })

    it('Shadow-marked: Shadow while carried that no fellowship phase takes away, until broken', () => {
      const bearer = {
        ...hero('frodo', { sombra: 1 }),
        items: [thing('extraordinario', ['magico', 'extraordinario'])],
      }
      const c = curse(bearer, { cosa: ['extraordinario'], maldicion: ['marcado'] })
      expect(c.member('frodo').values).toMatchObject({ sombra: 3, marca: 2 })
      const phase = play(
        3,
        'fase-comunidad',
        [c.member('frodo')],
        { yule: ['no'], logros: ['3'], cual: ['rumores', 'rumores'] },
        {},
        c.state,
      )
      expect(phase.member('frodo').values.sombra).toBe(2)
      const broken = play(4, 'romper-maldicion', [phase.member('frodo')], {}, {}, phase.state)
      const after = broken.member('frodo')
      expect(after.values.sombra).toBe(0)
      expect(settleCharacter(sheet.def, after).state.values.marca).toBe(0)
    })

    it('Owned: before its owner, its blessing gives nothing; Malicious: no Hope for its dice', () => {
      const bearer = {
        ...hero('frodo', { sigilo: 0, esperanza: 3 }),
        items: [thing('artefacto', ['magico', 'artefacto', 'bendicion-sigilo'])],
      }
      const owned = curse(bearer, { cosa: ['artefacto'], maldicion: ['aduenado'], quien: ['orco'] })
      const ownedBy = owned.member('frodo')
      expect(ownedBy.items![0].tags).toContain('dueno-orco')
      // Orcs here: no (2d), no magical success offered.
      const here = applyResult(
        owned.state,
        { effects: { 'present.soldado-orco': 1 } },
        {},
        partyOf(system),
      )
      const r = play(
        5,
        'habilidad',
        [ownedBy],
        { habilidad: ['sigilo'], esperanza: ['no'] },
        {},
        here,
      )
      const rolled = JSON.stringify(r.entries.find((e) => e.code === 'ROLLED')?.data)
      expect(rolled).toContain('0d(dice.exito)')
      expect(r.offered.esperanza).not.toContain('magico')
      // Away from them: (2d) again.
      const away = play(
        5,
        'habilidad',
        [ownedBy],
        { habilidad: ['sigilo'], esperanza: ['no'] },
        {},
        owned.state,
      )
      expect(JSON.stringify(away.entries.find((e) => e.code === 'ROLLED')?.data)).toContain(
        '2d(dice.exito)',
      )
      // Malicious: only No, or a magical success, for a roll its blessing helps.
      const malice = curse(bearer, { cosa: ['artefacto'], maldicion: ['maligno'] })
      const m = play(
        6,
        'habilidad',
        [malice.member('frodo')],
        { habilidad: ['sigilo'], esperanza: ['no'] },
        {},
        malice.state,
      )
      expect(m.offered.esperanza).toEqual(['no', 'magico'])
    })

    it('the Curse of weakness: the worst flaw of their Shadow path while it lasts, never counted', () => {
      const bearer = {
        ...hero('bilbo', {}, ['mal-del-dragon']),
        items: [
          ...(hero('bilbo', {}, ['mal-del-dragon']).items ?? []),
          thing('artefacto', ['magico', 'artefacto']),
        ],
      }
      const c = curse(bearer, { cosa: ['artefacto'], maldicion: ['debilidad'] })
      const cursed = c.member('bilbo')
      expect(cursed.items!.some((i) => i.id === 'ladron')).toBe(true)
      expect(cursed.values.defectos ?? 0).toBe(0)
      const broken = play(2, 'romper-maldicion', [cursed], {}, {}, c.state)
      expect(broken.member('bilbo').items!.some((i) => i.id === 'ladron')).toBe(false)
    })

    it('Ill-fortune: the Eye fails, as if Miserable', () => {
      const bearer = {
        ...hero('frodo', { 'no-mente': 1, saber: 3 }),
        items: [thing('artefacto', ['magico', 'artefacto', 'maldito', 'maldicion-mala-suerte'])],
      }
      let eye: ReturnType<typeof play> | undefined
      for (let seed = 1; seed < 60 && !eye; seed++) {
        const r = play(seed, 'habilidad', [bearer], { habilidad: ['saber'], esperanza: ['no'] })
        if (JSON.stringify(r.entries).includes('la mala suerte te persigue')) eye = r
      }
      expect(eye).toBeDefined()
      expect(
        eye!.entries.some(
          (e) =>
            e.code === 'ORACLE_RESULT' && JSON.stringify(e.data).includes('"resultado":"fallo"'),
        ),
      ).toBe(true)
    })
  })

  describe('the cultural virtues', () => {
    const wiser = (blessing: string) =>
      hero('legolas', { 'en-fase': 1, 'puntos-aventura': 8, sabiduria: 1, valor: 1 }, [blessing])
    const grow = (who: ReturnType<typeof hero>, row: string) =>
      advanceMember(system, sheet, who, 'valor-sabiduria', {
        seed: 'c',
        values: { sabiduria: 2 },
        rows: { virtud: row },
        oracle: createOracleEngine({ registry, random: seeded(1) }),
        locale: 'es',
      })
    const has = (c: { items?: { id: string }[] }, id: string) =>
      (c.items ?? []).some((i) => i.id === id)

    it('offered instead of a virtue, from SABIDURÍA 2, only to their culture, each once', () => {
      const elf = grow(wiser('habilidad-elfica'), 'elbereth')
      expect(has(elf.character, 'elbereth')).toBe(true)
      expect(elf.character.values['esperanza-base']).toBe(
        (wiser('habilidad-elfica').values['esperanza-base'] as number) + 1,
      )
      const rows = elf.steps.find((x) => 'id' in x.step && x.step.id === 'virtud')?.rolled?.rows
      const ids = (rows ?? []).map((r) => r.id)
      expect(ids).toEqual(expect.arrayContaining(['confianza', 'suenos-elficos']))
      expect(ids).not.toContain('baruk-khazad')
      // A dwarf has none of the Elves'.
      const dwarf = grow(wiser('naugrim'), 'elbereth')
      expect(has(dwarf.character, 'elbereth')).toBe(false)
      // Held already: not offered again.
      const again = grow({ ...wiser('habilidad-elfica'), items: elf.character.items }, 'elbereth')
      const offered = again.steps.find((x) => 'id' in x.step && x.step.id === 'virtud')?.rolled
      expect((offered?.rows ?? []).map((r) => r.id)).not.toContain('elbereth')
    })

    it('Desperate courage and Elbereth: inspired for a point of Shadow, or counted', () => {
      const bree = hero('cebadilla', { saber: 1 }, ['valor-desesperada'])
      const p = play(7, 'habilidad', [bree], { habilidad: ['saber'], esperanza: ['sombra'] })
      expect(p.member('cebadilla').values).toMatchObject({ sombra: 1, esperanza: 1 })
      const elf = hero('legolas', { saber: 1, sabiduria: 2 }, ['elbereth'])
      const e = play(7, 'habilidad', [elf], { habilidad: ['saber'], esperanza: ['elbereth'] })
      expect(e.member('legolas').values).toMatchObject({ 'usos-elbereth': 1, esperanza: 1 })
    })

    it('Shadow tests: Proof against the unseen favoured against Dread, Strength of will a die more', () => {
      const p = play(8, 'sombra', [hero('legolas', {}, ['contra-lo-invisible'])], {
        fuente: ['pavor'],
        puntos: ['2'],
        quienes: ['uno'],
        espiritu: ['si'],
      })
      const rolled = p.entries.find((e) => e.code === 'ROLLED')?.data?.rolls
      expect(JSON.stringify(rolled)).toContain('favorecida')
    })

    it('a short rest: Elvish dreams a long one, Cram for everyone, old tree-roots twice the Strength', () => {
      const company = [
        hero('legolas', { aguante: 5, fuerza: 3 }, ['suenos-elficos']),
        hero('bardo', { aguante: 2, fuerza: 3, sabiduria: 2 }, ['cram']),
        hero('sam', { aguante: 2, fuerza: 3 }, ['resistente-viejas-raices']),
      ]
      const r = play(9, 'descanso-corto', company)
      const legolas = r.member('legolas')
      expect(legolas.values.aguante).toBe(legolas.values['aguante-max'])
      expect(r.member('bardo').values.aguante).toBe(2 + 3 + 2)
      expect(r.member('sam').values.aguante).toBe(2 + 6 + 2)
    })

    it('Three is company and the art of smoking: a point of Fellowship more, a point of Hope more', () => {
      const company = [
        hero('frodo', {}, ['tres-es-compania']),
        hero('cebadilla', {}, ['arte-de-fumar']),
      ]
      const g = play(10, 'reunir', company)
      expect(g.party()['comunidad-max']).toBe(3)
      const used = play(10, 'usar-comunidad', company, { heroe: ['cebadilla'] }, {}, g.state)
      expect(used.member('cebadilla').values.esperanza).toBe(4)
    })

    it('High destiny: once, a Wound that would kill leaves the hero alive, maximum Hope 2 higher', () => {
      const bard = hero('bardo', { aguante: 10 }, ['destino-elevado'])
      bard.conditions = { herido: {} }
      const w = play(11, 'herida', [bard])
      const saved = w.member('bardo')
      expect(saved.conditions.moribundo).toBeFalsy()
      expect(saved.values).toMatchObject({
        'destino-cumplido': 1,
        'esperanza-base': (bard.values['esperanza-base'] as number) + 2,
      })
      expect(w.said.join()).toContain('se salva por un milagro')
      const again = play(11, 'herida', [saved])
      expect(again.member('bardo').conditions.moribundo).toBeTruthy()
    })

    it('Strange as news from Bree: once a fellowship phase, a roll for a rumour', () => {
      const bree = hero('cebadilla', { 'en-fase': 1, perspicacia: 2 }, ['noticias-de-bree'])
      const n = play(12, 'noticias', [bree], { habilidad: ['perspicacia'] })
      expect(n.member('cebadilla').values['noticias-oidas']).toBe(1)
      expect(n.said.join()).toMatch(/rumor|nada que valga/)
    })
  })
})

describe.skipIf(!here)('The One Ring (personal use) in English', () => {
  const packs = bundledPacks.filter((p) => p.root === 'core' || p.root === 'the-one-ring')
  const { registry, diagnostics } = loadPacks(engineFiles(packs))
  const system = () => travelSystems(registry).systems.find((s) => s.id === 'the-one-ring')!

  /**
   * The texts a player reads, wherever they are: each in Spanish (the base) and in English
   * (from the English core rules), so the whole system plays in either language.
   */
  function untranslated(value: unknown, path: string, out: string[]): string[] {
    const TEXT = new Set(['name', 'description', 'say', 'pause', 'label', 'nothing', 'detail'])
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

  it('its English overlays match what they translate', () => {
    const own = diagnostics.filter((d) => d.pack === 'the-one-ring')
    expect(own.map(formatDiagnostic)).toEqual([])
  })

  it('every text of its rules, sheets, items and adversaries is in English too', () => {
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
      'the-one-ring',
      [],
    )
    expect(missing).toEqual([])
  })

  it('its tables read in English: the skill roll, journey events, treasure', () => {
    const english = createOracleEngine({ registry, random: seeded('en'), locale: 'en' })
    expect(english.resolve('the-one-ring/tesoro-magico').resolution.text).toMatch(
      /Marvellous Artefact|Wondrous Item|Famous Weapon/,
    )
    expect(english.resolve('the-one-ring/acontecimiento').resolution.text).not.toMatch(
      /[áéíóúñ¿]|Desgracia|Percance|Atajo/,
    )
    expect(english.resolve('the-one-ring/precioso-forma').resolution.text).toMatch(
      /jewel|brooch|necklace|circlet|belt|ring/i,
    )
  })
})
