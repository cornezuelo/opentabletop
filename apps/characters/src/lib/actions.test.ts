import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { makeMember, makeMemberMade, roster } from '@open-tabletop/character-ui'
import { seeded } from '@open-tabletop/random'
import { emptyRoster, newMember, partyOf, rosterToOtd, startChoices } from '@open-tabletop/session'
import { validateBundle } from '@open-tabletop/schema'
import {
  deleteImage,
  getImage,
  IMAGE_FORMAT,
  putImage,
  withCarriedImages,
  type LibraryImage,
} from '@open-tabletop/storage'
import {
  applyCharacter,
  arrangeBuild,
  buildProblems as problemsOf,
  buildsOf,
  choicesDone,
  creationSteps,
  randomBuild,
  randomChoice,
  rolledAtStart,
  type Sheet,
} from '@open-tabletop/character-engine'
import {
  createCharacter,
  deleteCharacter,
  duplicateCharacter,
  entryOf,
  importCharacters,
} from './actions'
import { library, systems } from './packs.svelte'

const marches = () => systems.list.find((s) => s.id === 'grey-marches')!

describe('the roster in the Characters app', () => {
  beforeEach(() => roster.set(emptyRoster()))

  it('lists the systems with a characters’ sheet', () => {
    expect(systems.list.map((s) => s.id)).toEqual(expect.arrayContaining(['core', 'grey-marches']))
    expect(systems.ofSheet(marches().sheet.id)?.id).toBe('grey-marches')
  })

  it('a Core character’s harm and Down hold by themselves, from health', () => {
    const core = systems.list.find((s) => s.id === 'core')!
    const made = entryOf(createCharacter(core, 'Ash'))!.character
    expect(made.values).toMatchObject({ health: 3, harm: 0 })
    const sheet = core.sheet.def
    const down = applyCharacter(sheet, made, {
      type: 'change',
      effects: { 'values.health': -3 },
    }).state
    expect(down.values.harm).toBe(3)
    expect(down.conditions).toHaveProperty('down')
    const up = applyCharacter(sheet, down, { type: 'change', effects: { 'values.health': 1 } })
    expect(up.state.conditions).not.toHaveProperty('down')
  })

  it('a Grey Marches companion arranges 1, 1, 0, 0 among their skills, then spreads two points', () => {
    const sheet = marches().sheet.def
    const [skills] = buildsOf(sheet)
    const buildProblems = (_: Sheet, values: Record<string, number>, arranged = {}) =>
      problemsOf(sheet, values, arranged, [skills!])
    expect(skills).toMatchObject({ array: [1, 1, 0, 0], points: 2 })
    expect(buildProblems(sheet, {}, {})).toContainEqual({ code: 'ARRAY_LEFT', left: [1, 1, 0, 0] })
    // Trained in Charisma and Pathfinding: Survival and Stealth start at 0.
    let at = { arranged: {} as Record<string, number>, values: {} as Record<string, number> }
    for (const [id, n] of [
      ['charisma', 1],
      ['pathfinding', 1],
      ['survival', 0],
      ['stealth', 0],
    ] as const)
      at = arrangeBuild(sheet, at.arranged, at.values, id, n)
    expect(buildProblems(sheet, at.values, at.arranged)).toEqual([{ code: 'POINTS_LEFT', left: 2 }])
    expect(buildProblems(sheet, { ...at.values, charisma: 3 }, at.arranged)).toContainEqual({
      code: 'ABOVE_MAX',
      value: 'charisma',
      max: 2,
    })
    // None below the number it was given.
    expect(
      buildProblems(sheet, { ...at.values, charisma: 2, pathfinding: 2, stealth: -1 }, at.arranged),
    ).toContainEqual({ code: 'TOO_MANY_LOWER', lower: 0 })
    // A skill raised to 2 costs both points (`cost: [1, 2]`): one more besides is one too many.
    expect(buildProblems(sheet, { ...at.values, charisma: 2, survival: 1 }, at.arranged)).toEqual([
      { code: 'POINTS_OVER', over: 1 },
    ])
    const built = { ...at.values, charisma: 2 }
    expect(buildProblems(sheet, built, at.arranged)).toEqual([])
    const made = entryOf(createCharacter(marches(), 'Brenna', { values: built }))!.character
    expect(made.values).toMatchObject({ survival: 0, pathfinding: 1, charisma: 2, stealth: 0 })
    // Its description in Spanish from the pack's overlay.
    expect(skills!.description).toMatchObject({ es: expect.stringContaining('Compañía') })
  })

  it('a companion chooses two of their kit as made; one made elsewhere takes the defaults', () => {
    const [kit] = startChoices(marches())
    expect(kit!.entries).toEqual(['rope', 'torch', 'backpack', 'hunting-bow'])
    expect(kit!.choice.name).toMatchObject({ es: 'Equipo' })
    expect(choicesDone([kit!], { kit: ['rope'] })).toBe(false)
    const made = entryOf(
      createCharacter(marches(), 'Kael', { chosen: { kit: ['torch', 'backpack'] } }),
    )!.character
    expect(made.items?.map((i) => i.id).sort()).toEqual(['backpack', 'ration', 'torch'])
    expect(made.items?.find((i) => i.id === 'backpack')?.place).toBe('back')
    const elsewhere = newMember(partyOf(marches()), { id: 'on-a-trip' })
    expect(elsewhere.items?.map((i) => i.id).sort()).toEqual(['ration', 'rope', 'torch'])
    // Core's smallest: one of a rope or a torch, a torch by default.
    const core = systems.list.find((s) => s.id === 'core')!
    expect(startChoices(core)[0]!.entries).toEqual(['rope', 'torch'])
    expect(newMember(partyOf(core), { id: 'c' }).items?.map((i) => i.id)).toEqual(['torch'])
  })

  it('makes a character with its system’s sheet, duplicates and deletes it', () => {
    const id = createCharacter(marches(), 'Old Tóbin')
    expect(id).toBe('old-tobin')
    const made = entryOf(id)!.character
    expect(made.sheet).toBe(marches().sheet.id)
    // The sheet's starting values.
    expect(Object.keys(made.values)).toEqual(
      expect.arrayContaining(Object.keys(marches().sheet.def.values)),
    )
    expect(createCharacter(marches(), 'Old Tobin')).toBe('old-tobin-2')
    const copy = duplicateCharacter(id, 'Young Tobin')
    expect(entryOf(copy)!.character).toMatchObject({ name: 'Young Tobin', values: made.values })
    deleteCharacter(id)
    expect(entryOf(id)).toBeUndefined()
    // Kept for the next page load.
    expect(localStorage.getItem('opentabletop.characters')).toContain('young-tobin')
  })

  it('exports valid OTD, and imports it back with new ids where taken', async () => {
    const id = createCharacter(marches(), 'Kael')
    const file = rosterToOtd([{ ...entryOf(id)!, noteRef: 'People/Kael' }])
    expect(validateBundle(JSON.parse(JSON.stringify(file))).errors).toEqual([])
    expect(await importCharacters(JSON.stringify(file))).toEqual({ names: ['Kael'] })
    expect(entryOf('kael-2')).toMatchObject({ noteRef: 'People/Kael', character: { name: 'Kael' } })
    expect(await importCharacters('{')).toEqual({ error: 'broken' })
    expect(await importCharacters('{"otd":"0.2.0","characters":[]}')).toEqual({ names: [] })
  })

  it('carries a character’s portrait in its file, back into another browser’s library', async () => {
    const id = createCharacter(marches(), 'Mara')
    const face: LibraryImage = {
      id: 'mara-face',
      name: 'Mara',
      modified: '2026-11-20T00:00:00.000Z',
      format: IMAGE_FORMAT,
      data: 'data:image/webp;base64,UklGR',
      width: 512,
      height: 512,
      tags: [],
      use: 'portrait',
    }
    await putImage(face)
    const entry = entryOf(id)!
    const file = await withCarriedImages(
      rosterToOtd([{ ...entry, character: { ...entry.character, picture: 'mara-face' } }]),
    )
    expect(file.images).toEqual([expect.objectContaining({ id: 'mara-face', data: face.data })])
    expect(validateBundle(JSON.parse(JSON.stringify(file))).errors).toEqual([])
    // Another browser: the library hasn't got it until the file comes.
    await deleteImage('mara-face')
    await importCharacters(JSON.stringify(file))
    expect(entryOf('mara-2')!.character.picture).toBe('mara-face')
    expect(await getImage('mara-face')).toMatchObject({ name: 'Mara', data: face.data })
  })

  it('imports the company of the Grey Marches’ example map', async () => {
    const files = import.meta.glob('../../../../packs/grey-marches/maps/*.otd.json', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>
    const map = Object.entries(files).find(([path]) => path.endsWith('/grey-marches.otd.json'))?.[1]
    expect(map).toBeDefined()
    const done = await importCharacters(map!)
    expect(done).toEqual({ names: expect.arrayContaining(['Kael', 'Mara']) })
  })
})

describe('a character made step by step (CharacterWizard)', () => {
  beforeEach(() => roster.set(emptyRoster()))

  it('takes the steps each bundled sheet asks, and every one at random makes a right character', () => {
    const steps = (id: string) =>
      creationSteps(systems.list.find((s) => s.id === id)!.sheet.def).map((s) =>
        'id' in s ? `${s.kind}:${s.id}` : s.kind,
      )
    // In an order of their own (`order`): Core writes what moves them first, the Grey Marches
    // spread what the years left after the cards are read.
    expect(steps('core')).toEqual([
      'name',
      'write:goal',
      'rolls',
      'table:past',
      'choose:kit',
      'choose:supplies',
    ])
    expect(steps('grey-marches')).toEqual([
      'name',
      'build',
      'rolls',
      'table:before',
      'table:omen',
      'build',
      'choose:kit',
      'choose:knack',
      'choose:market',
      'write:why',
      'write:seen',
    ])
    expect(steps('ironsworn')).toEqual([
      'name',
      'build',
      'choose:bazas',
      'write:juramento',
      'write:lazos',
    ])
    for (const system of systems.list) {
      const sheet = system.sheet.def
      for (let n = 0; n < 5; n++) {
        const random = seeded(`${system.id}${n}`)
        const each = buildsOf(sheet).map((_, at) => randomBuild(sheet, random, at)!)
        const built = each.length
          ? {
              values: Object.assign({}, ...each.map((b) => b.values)) as Record<string, number>,
              arranged: Object.assign({}, ...each.map((b) => b.arranged)) as Record<string, number>,
            }
          : undefined
        if (built) expect(problemsOf(sheet, built.values, built.arranged)).toEqual([])
        const choices = startChoices(system)
        const chosen = Object.fromEntries(
          choices.map((c) => [c.id, randomChoice(c.choice, c.entries, random)]),
        )
        expect(choicesDone(choices, chosen)).toBe(true)
        // As the sheet beside the steps shows it, so it's made.
        const seed = `seed${n}`
        const start = { oracle: library.engine }
        const shown = makeMember(
          system,
          { id: 'preview', name: 'Kael', ...(built && { values: built.values }) },
          chosen,
          seed,
          start,
        )
        const made = entryOf(
          createCharacter(system, `Kael ${n}`, {
            ...(built && { values: built.values }),
            chosen,
            seed,
            start,
          }),
        )!.character
        expect(made.values).toEqual(shown.values)
        expect(made.items?.map((i) => i.id).sort()).toEqual(shown.items?.map((i) => i.id).sort())
      }
    }
  })

  it('rolls the starting values again only when that step is rolled', () => {
    const sheet = marches().sheet.def
    const make = (seed: string) =>
      makeMember(marches(), { id: 'preview', name: 'Kael' }, undefined, seed)
    expect(make('a').values).toEqual(make('a').values)
    const seen = new Set(
      Array.from({ length: 12 }, (_, n) => make(`roll${n}`).values[rolledAtStart(sheet)[0]!]),
    )
    expect(seen.size).toBeGreaterThan(1)
  })

  it('rolls where a companion comes from as they are made, and asks a knack only of one who knows the wild', () => {
    const start = { oracle: library.engine }
    const built = { survival: 1, charisma: 1, pathfinding: 0, stealth: 0 }
    const outcomes = new Map<string, ReturnType<typeof makeMemberMade>>()
    for (let n = 0; n < 40 && outcomes.size < 6; n++) {
      const made = makeMemberMade(
        marches(),
        { id: 'preview', name: 'Kael', values: built },
        { kit: ['rope', 'torch'], knack: ['woodwise'] },
        `before${n}`,
        start,
      )
      const text = made.steps.find((s) => s.step.kind === 'table')?.rolled?.text ?? ''
      outcomes.set(text.split(':')[0]!, made)
    }
    expect([...outcomes.keys()].sort()).toEqual(
      [
        'A guide of the Hollow Hills',
        'A hunter of the Greywood',
        'A pedlar’s child',
        'A veteran of Fort Keld',
        'Fen-born',
        'Haunted',
      ].sort(),
    )
    const knack = (m: ReturnType<typeof makeMemberMade>) =>
      m.steps.find((s) => s.step.kind === 'choose' && s.step.id === 'knack')!
    // The hunter: a bow, Survival 2, so Woodwise is asked and given.
    const hunter = outcomes.get('A hunter of the Greywood')!
    expect(hunter.character.values.survival).toBe(2)
    expect(knack(hunter).open).toBe(true)
    expect(hunter.character.items?.map((i) => i.id)).toEqual(
      expect.arrayContaining(['hunting-bow', 'woodwise']),
    )
    // The pedlar's child: Charisma raised, Survival 1, no knack.
    const pedlar = outcomes.get('A pedlar’s child')!
    expect(pedlar.character.values.charisma).toBe(2)
    expect(knack(pedlar).open).toBe(false)
    expect(pedlar.character.items?.map((i) => i.id)).not.toContain('woodwise')
    // Haunted: dread rolled as they're made (1d3, more with a low nerve).
    expect(outcomes.get('Haunted')!.character.values.dread).toBeGreaterThan(0)
    // The same seed, the same past: the sheet beside the steps is the character made.
    const id = createCharacter(marches(), 'Brenna', { values: built, seed: 'before0', start })
    expect(entryOf(id)!.character.values).toEqual(
      makeMember(marches(), { id: 'x', values: built }, undefined, 'before0', start).values,
    )
  })

  it('a Core character’s past: a soldier keeps their shield and chooses no kit', () => {
    const core = systems.list.find((s) => s.id === 'core')!
    const start = { oracle: library.engine }
    for (let n = 0; n < 30; n++) {
      const made = makeMemberMade(
        core,
        { id: 'p', name: 'Ash' },
        { kit: ['rope'] },
        `past${n}`,
        start,
      )
      const past = made.steps.find((s) => s.step.kind === 'table')!.rolled!.text!
      const kit = made.steps.find((s) => s.step.kind === 'choose')!
      const ids = made.character.items?.map((i) => i.id) ?? []
      if (past.startsWith('A soldier')) {
        expect(kit.open).toBe(false)
        expect(ids).toContain('shield')
        expect(ids).not.toContain('rope')
        return
      }
      expect(kit.open).toBe(true)
      expect(ids).toContain('rope')
    }
    throw new Error('no soldier in 30 rolls')
  })

  it('a companion buys from the market with their own purse, and keeps what is left', () => {
    const start = { oracle: library.engine }
    const made = makeMemberMade(
      marches(),
      { id: 'p', name: 'Mara' },
      { kit: ['rope', 'torch'], market: ['ration', 'ration', 'torch'] },
      'market1',
      start,
    )
    const market = made.steps.find((s) => s.step.kind === 'choose' && s.step.id === 'market')!
    const purse = market.buy!.budget
    expect(purse).toBeGreaterThanOrEqual(2)
    // Two rations at 1 and a torch at 1, while the purse pays for them.
    const bought = Math.min(3, purse)
    expect(market.buy!.spent).toBe(bought)
    expect(made.character.values.purse).toBe(purse - bought)
    expect(
      (made.character.items ?? [])
        .filter((i) => i.id === 'ration')
        .reduce((n, i) => n + i.count, 0),
    ).toBe(2 + Math.min(2, purse))
    // A purchase it can't pay for is marked, and not bought.
    const dear = makeMemberMade(
      marches(),
      { id: 'p' },
      { market: ['fen-cloak', 'fen-cloak'] },
      'market1',
      start,
    )
    const step = dear.steps.find((s) => s.step.kind === 'choose' && s.step.id === 'market')!
    expect(step.buy!.over).toBe(true)
    expect(dear.character.values.purse).toBe(step.buy!.budget - step.buy!.spent)
  })

  it('a companion’s years: 2 to their name or their dread, never their health, added to what they start with', () => {
    const sheet = marches().sheet.def
    const [, years] = buildsOf(sheet)
    const start = { arranged: {}, values: {} }
    expect(arrangeBuild(sheet, start.arranged, start.values, 'health', 2)).toEqual(start)
    let at = arrangeBuild(sheet, {}, {}, 'renown', 2)
    at = arrangeBuild(sheet, at.arranged, at.values, 'dread', 1)
    at = arrangeBuild(sheet, at.arranged, at.values, 'health', 1)
    expect(at.values).toEqual({ renown: 2, dread: 1, health: 4 })
    expect(problemsOf(sheet, at.values, at.arranged, [years!])).toEqual([])
  })

  it('a companion may choose where they come from, not what the cards say', () => {
    const make = (rows: Record<string, string>, seed = 'a') =>
      makeMemberMade(marches(), { id: 'p' }, {}, seed, { oracle: library.engine, rows })
    const table = (m: ReturnType<typeof make>, id: string) =>
      m.steps.find((s) => s.step.kind === 'table' && s.step.id === id)!.rolled!
    for (const seed of ['a', 'b', 'c']) {
      const made = make({ before: 'hunter', omen: 'raven' }, seed)
      expect(table(made, 'before')).toMatchObject({ row: 'hunter' })
      expect(table(made, 'before').rows).toHaveLength(6)
      expect(made.character.items?.map((i) => i.id)).toContain('hunting-bow')
      expect(table(made, 'omen').rows).toBeUndefined()
      expect(table(made, 'omen').row).toBe(table(make({}, seed), 'omen').row)
    }
  })

  it('keeps what they wrote, and asks what they saw only of one with much dread', () => {
    const write = { why: 'The road', seen: 'Lights' }
    const texts = (dread: number) =>
      entryOf(
        createCharacter(marches(), 'Mara', {
          values: { dread },
          texts: write,
          start: { oracle: library.engine, rows: { before: 'pedlar' } },
          seed: 'calm',
        }),
      )!.character.texts
    expect(texts(3)).toEqual(write)
    expect(texts(0)).toEqual({ why: 'The road' })
  })
})
