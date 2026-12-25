import { diceFacts } from '@open-tabletop/dice'
import { createOracleEngine, formatDiagnostic, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import {
  newMember,
  partyOf,
  startTrip,
  stepTrip,
  travelSystems,
  type SessionState,
} from '@open-tabletop/session'
import type { TravelWorld } from '@open-tabletop/travel-engine'
import { engineFiles } from '@open-tabletop/pack-ui'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { describe, expect, it } from 'vitest'

/**
 * The One Ring: a personal-use pack (packs-private/, a private checkout), so these skip
 * elsewhere. They play its rules (the skill roll and its dice), not its texts.
 */
const here = bundledPacks.some((p) => p.personal && p.root === 'the-one-ring')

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
      if (e.code === 'SAID' && d.action === 'prueba-marcha') return [`test:${String(d.text)}`]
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
      return { cells: Number(/a (\d+) casillas/.exec(String(first?.data?.text))?.[1]), ...value }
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
        (e) => e.code === 'SAID' && e.data?.text === 'La compañía pierde el día: no avanza.',
      ),
    ).toBe(true)
    expect(lost.state.party?.values.dias).toBe(0)
    const gained = go(-1)
    expect(gained.state.travel.location).toBe('c2')
    expect(gained.state.party?.values.dias).toBe(0)
  })
})
