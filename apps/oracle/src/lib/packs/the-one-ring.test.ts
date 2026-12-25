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
})
