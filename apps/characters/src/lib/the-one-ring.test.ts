import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { makeMemberMade } from '@open-tabletop/character-ui'
import { buildProblems, buildsOf, buildSpent, creationSteps } from '@open-tabletop/character-engine'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { library, systems } from './packs.svelte'

/**
 * The One Ring: a personal-use pack (packs-private/, a private checkout), so these skip
 * elsewhere. They make a hero as its book does (chapter 3), step by step.
 */
const here = bundledPacks.some((p) => p.personal && p.root === 'the-one-ring')

describe.skipIf(!here)('The One Ring: a hero made as the book makes one (personal use)', () => {
  const ring = () => systems.list.find((s) => s.id === 'the-one-ring')!
  const sheet = () => ring().sheet.def

  /** Bilbo's like: a hobbit of the Shire, set 2, a burglar who looks for treasure. */
  const rows = {
    cultura: 'hobbits',
    atributos: 'hobbits-2',
    'competencia-cultura': 'hobbits-arcos',
    'competencia-libre': 'espadas',
    ocupacion: 'buscador-tesoros',
    recompensa: 'afilada',
    virtud: 'confianza',
  }
  const chosen = {
    'favorecida-cultura': ['fav-sigilo'],
    rasgos: ['inquisitivo', 'rustico'],
    'favorecidas-ocupacion': ['fav-explorar', 'fav-inspeccionar'],
    'arma-espadas': ['espada-corta'],
    'arma-arcos': ['arco'],
    armadura: ['coleto-cuero'],
    'casco-escudo': ['rodela'],
    utiles: ['buena-pipa', 'mapas'],
    'recompensa-pieza': ['espada-corta'],
  }
  // Previous experience, 10 points: Acertijos 3 → 4 (5), Atletismo 0 → 2 (1 + 2),
  // Curar 1 → 2 (2).
  const experience = { acertijos: 4, atletismo: 2, curar: 2 }
  const make = (
    more: Record<string, string[]> = {},
    values: Record<string, number> = experience,
    row: Record<string, string> = rows,
  ) =>
    makeMemberMade(
      ring(),
      { id: 'bilbo', name: 'Bilbo', values },
      { ...chosen, ...more },
      'bilbo',
      { oracle: library.engine, rows: row },
    )

  it('asks the steps in the book’s order, the points after the culture', () => {
    const steps = creationSteps(sheet()).map((s) =>
      s.kind === 'build' ? 'build' : `${s.kind}:${'id' in s ? s.id : ''}`,
    )
    expect(steps.slice(0, 5)).toEqual([
      'name:',
      'table:cultura',
      'table:atributos',
      'table:reyes',
      'choose:favorecida-cultura',
    ])
    expect(steps.indexOf('build')).toBeGreaterThan(steps.indexOf('table:ocupacion'))
    expect(steps.indexOf('build')).toBeLessThan(steps.indexOf('choose:arma-espadas'))
  })

  it('a hobbit: the culture’s skills and blessing, set 2 of its attributes, Endurance, Hope and Parry', () => {
    const { character: c, steps } = make()
    expect(c.values).toMatchObject({ fuerza: 3, corazon: 7, mente: 4 })
    expect(c.values).toMatchObject({ 'no-fuerza': 17, 'no-corazon': 13, 'no-mente': 16 })
    // Endurance Fuerza + 18; Hope Corazón + 10 (+2, Confianza); Parry Mente + 12.
    expect(c.values).toMatchObject({ 'aguante-max': 21, aguante: 21, parada: 16 })
    expect(c.values).toMatchObject({ 'esperanza-max': 19, esperanza: 19 })
    expect(c.values).toMatchObject({ sigilo: 3, perspicacia: 2, arcos: 2, espadas: 1 })
    expect(c.values).toMatchObject({ valor: 1, sabiduria: 1, 'nivel-vida': 2, vigor: 1 })
    const ids = (c.items ?? []).map((i) => i.id)
    expect(ids).toEqual(
      expect.arrayContaining(['buen-sentido-hobbit', 'medianos', 'hurtar', 'mal-del-dragon']),
    )
    expect(ids).toEqual(expect.arrayContaining(['fav-sigilo', 'fav-explorar', 'fav-inspeccionar']))
    expect(ids).toEqual(expect.arrayContaining(['inquisitivo', 'rustico', 'confianza']))
    // Kings of Men, the Champion's enemy and Perfeccionamiento aren't asked of this one.
    const open = (id: string) => steps.find((s) => 'id' in s.step && s.step.id === id)!.open
    expect([open('reyes'), open('enemigo'), open('perfeccionamiento'), open('maestria')]).toEqual([
      false,
      false,
      false,
      false,
    ])
  })

  it('previous experience: 10 points from the culture’s ranks, each rank dearer, combat dearer still', () => {
    const s = sheet()
    const [build] = buildsOf(s)
    const { steps, character } = make()
    const starts = steps.find((x) => x.step.kind === 'build')!.starts!
    // From where the culture left them: Acertijos 3, Atletismo 0, Arcos 2.
    expect(starts).toMatchObject({ acertijos: 3, atletismo: 0, arcos: 2, espadas: 1 })
    // Acertijos to 4 costs 5; Atletismo to 2, 1 + 2; Curar 1 → 2, 2: 10 in all.
    expect(buildSpent(s, build!, character.values, {}, starts)).toBe(10)
    expect(buildProblems(s, character.values, {}, [build!], starts)).toEqual([])
    // Arcos 2 → 3 costs 6 alone: with Acertijos to 4 (5), more than 10.
    const dear = { ...character.values, atletismo: 0, curar: 1, arcos: 3 }
    expect(buildProblems(s, dear, {}, [build!], starts)).toContainEqual(
      expect.objectContaining({ code: 'POINTS_OVER' }),
    )
  })

  it('gear: a weapon for each proficiency, armour and a shield its standard allows, useful items it can pay for', () => {
    const { character: c, steps } = make()
    const ids = (c.items ?? []).map((i) => i.id)
    expect(ids).toEqual(
      expect.arrayContaining([
        'espada-corta',
        'arco',
        'coleto-cuero',
        'rodela',
        'buena-pipa',
        'mapas',
      ]),
    )
    const offered = (id: string) =>
      steps.find((s) => s.step.kind === 'choose' && s.step.id === id)!.entries!
    // A hobbit has no long bow, nor a great shield; a common standard, no coat of mail.
    expect(offered('arma-arcos')).toContain('arco')
    expect(offered('arma-arcos')).not.toContain('arco-largo')
    expect(offered('arma-espadas')).not.toContain('espada-larga')
    expect(offered('casco-escudo')).toEqual(expect.arrayContaining(['casco', 'rodela', 'escudo']))
    expect(offered('casco-escudo')).not.toContain('escudo-paves')
    expect(offered('armadura')).toContain('camisote-malla')
    expect(offered('armadura')).not.toContain('cota-malla')
    // No Hachas nor Lanzas: their weapons aren't asked.
    const open = (id: string) => steps.find((s) => 'id' in s.step && s.step.id === id)!.open
    expect([open('arma-hachas'), open('arma-lanzas')]).toEqual([false, false])
    // What it all weighs: its Load, not Weary at full Endurance.
    // Short sword 1, bow 2, buckler 2, leather shirt 3.
    expect(c.values).toMatchObject({ carga: 8, 'carga-armadura': 3, fatiga: 0 })
    expect(c.conditions.cansado).toBeUndefined()
    expect(c.conditions.desanimado).toBeUndefined()
    // Two useful items for a common standard: a third isn't bought.
    const three = make({ utiles: ['buena-pipa', 'mapas', 'balsamo'] })
    expect((three.character.items ?? []).map((i) => i.id)).not.toContain('balsamo')
  })

  it('the starting reward betters the piece chosen: a keen short sword pierces on 9', () => {
    const { character: c } = make()
    const sword = c.items!.find((i) => i.id === 'espada-corta')!
    expect(sword.fields).toMatchObject({ dano: 3, herida: 16, perforante: 9 })
    const cruel = make({}, experience, { ...rows, recompensa: 'cruel' }).character
    expect(cruel.items!.find((i) => i.id === 'espada-corta')!.fields).toMatchObject({ herida: 18 })
  })

  it('the favoured skills are offered by culture and calling, never twice', () => {
    const { steps } = make()
    const offered = (id: string) =>
      steps.find((s) => s.step.kind === 'choose' && s.step.id === id)!.entries!
    expect(offered('favorecida-cultura').sort()).toEqual(['fav-cortesia', 'fav-sigilo'])
    expect(offered('favorecidas-ocupacion').sort()).toEqual(['fav-explorar', 'fav-inspeccionar'])
    // A Ranger of the North raises an attribute (Kings of Men), and a Champion knows an enemy.
    const ranger = make(
      {
        'favorecida-cultura': ['fav-cazar'],
        rasgos: ['alto', 'severo'],
        'favorecidas-ocupacion': ['fav-atletismo', 'fav-impresionar'],
        'arma-espadas': ['espada'],
        'arma-arcos': [],
        'arma-lanzas': ['lanza'],
        'recompensa-pieza': ['espada'],
      },
      {},
      {
        ...rows,
        cultura: 'montaraces',
        atributos: 'montaraces-1',
        reyes: 'mente',
        'competencia-cultura': 'montaraces-espadas',
        'competencia-libre': 'lanzas',
        ocupacion: 'campeon',
        enemigo: 'orcos',
        virtud: 'perfeccionamiento',
        perfeccionamiento: 'fuerza',
      },
    ).character
    expect(ranger.values).toMatchObject({ fuerza: 7, corazon: 5, mente: 3, 'no-fuerza': 12 })
    const has = (ranger.items ?? []).map((i) => i.id)
    expect(has).toEqual(expect.arrayContaining(['saber-del-enemigo-orcos', 'maldicion-venganza']))
    expect(has).not.toContain('saber-del-enemigo')
  })
})
