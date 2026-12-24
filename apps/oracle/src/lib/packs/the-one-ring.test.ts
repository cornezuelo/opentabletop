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
    const { today } = roll(2, hero({ conditions: ['cansado'] }))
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
})
