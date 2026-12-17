import { createOracleEngine, formatDiagnostic, loadPacks } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import {
  applyResult,
  newMember,
  partyOf,
  settleTrip,
  startTrip,
  travelSystems,
} from '@open-tabletop/session'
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
})
