import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LibraryEntry } from '@open-tabletop/storage'
import type { HexKey } from '@open-tabletop/map'

/** The maps a system is played on (`startMaps`): a new map from one, ready to play. */

const maps = new Map<string, LibraryEntry>()
const kept = new Map<string, LibraryEntry>()
const list = (store: Map<string, LibraryEntry>) => async () => [...store.values()]
vi.mock('@open-tabletop/storage', async (original) => ({
  ...(await original<typeof import('@open-tabletop/storage')>()),
  getLibraryMap: async (id: string) => maps.get(id) ?? null,
  putLibraryMap: async (entry: LibraryEntry) => void maps.set(entry.id, entry),
  deleteLibraryMap: async (id: string) => void maps.delete(id),
  allLibraryMaps: list(maps),
  listLibrary: list(maps),
  getCampaign: async (id: string) => kept.get(id) ?? null,
  putCampaign: async (entry: LibraryEntry) => void kept.set(entry.id, entry),
  deleteCampaign: async (id: string) => void kept.delete(id),
  listCampaigns: list(kept),
  allCampaigns: list(kept),
}))

const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0))
}

async function app() {
  vi.resetModules()
  const { editor } = await import('../store/editor.svelte')
  const actions = await import('./actions.svelte')
  const { startMaps } = await import('./examples')
  const play = await import('../play/play')
  const { dialog } = await import('@open-tabletop/ui-kit')
  const { newMapDialog } = await import('./newMapDialog.svelte')
  const page = { addEventListener: () => {}, removeEventListener: () => {} }
  vi.stubGlobal('document', {
    ...page,
    visibilityState: 'visible',
    documentElement: { lang: 'en' },
  })
  vi.stubGlobal('window', page)
  const stop = await actions.startPersistence()
  const source = (path: string) => startMaps().find((m) => m.path === `maps/${path}.otd.json`)!
  return { editor, actions, play, dialog, newMapDialog, source, stop }
}

type App = Awaited<ReturnType<typeof app>>

/** New map, answered, its question about the open one too. */
async function make(
  actions: App['actions'],
  newMapDialog: App['newMapDialog'],
  dialog: App['dialog'],
  answer: Parameters<App['newMapDialog']['answer']>[0],
) {
  const making = actions.newMap()
  newMapDialog.answer(answer)
  await settle()
  dialog.current?.resolve('create')
  await making
}

describe('the maps a system is played on', () => {
  beforeEach(() => {
    maps.clear()
    kept.clear()
    localStorage.clear()
    let seed = 7
    vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('New map starts from one, in a campaign of its system, and it plays', async () => {
    const { editor, actions, play, dialog, newMapDialog, source, stop } = await app()
    await make(actions, newMapDialog, dialog, { name: '', start: {}, from: source('deep-barrows') })
    const { map } = editor
    // A copy: its own id and campaign, hanging from nothing.
    expect(map.meta).toMatchObject({ name: 'The Deep Barrows', campaign: map.meta.id })
    expect(map.meta.id).not.toBe('deepbarrows1')
    expect(map.meta.parent).toBeUndefined()
    expect(map.grid).toMatchObject({ kind: 'square', width: 24 })
    expect(map.play).toMatchObject({ mode: 'rules', discover: { on: true, reveal: 'pieces' } })
    expect(map.play?.rules).toBeUndefined()
    expect(editor.setup.system).toBe('grey-marches')
    expect(editor.mode).toBe('play')
    expect(kept.get(map.meta.id)).toBeDefined()
    // Start playing: its first piece is laid under the party.
    play.startOnBlankMap()
    expect(editor.map.pieces?.length).toBe(1)
    expect(play.sessionOf(editor.map.play!)?.travel.location).toBeDefined()
    // Another from the same one is another map.
    await make(actions, newMapDialog, dialog, {
      name: 'More barrows',
      start: {},
      from: source('deep-barrows'),
    })
    expect(editor.map.meta.name).toBe('More barrows')
    expect(editor.map.meta.id).not.toBe(map.meta.id)
    expect(editor.map.pieces).toBeUndefined()
    stop()
  })

  it('an unmapped land is found hex by hex from its first', async () => {
    const { editor, actions, play, dialog, newMapDialog, source, stop } = await app()
    await make(actions, newMapDialog, dialog, {
      name: '',
      start: {},
      from: source('unmapped-march'),
    })
    expect(editor.map.scale.cellKm).toBe(10)
    play.startOnBlankMap()
    play.walkTo('16,10' as HexKey)
    for (let i = 0; i < 8; i++) {
      const s = play.sessionOf(editor.map.play!)!
      const [check] = s.travel.pendingChecks
      if (check) play.resolvePending(check.id)
      else if (s.encounter) play.step({ type: 'encounter', what: 'end' })
      else if (s.travel.waiting) play.step({ type: 'resume' })
      else play.walkTo('16,10' as HexKey)
    }
    expect(Object.values(editor.map.hexes).filter((h) => h.terrain).length).toBeGreaterThan(1)
    stop()
  })

  it('choosing the system on an empty map offers to make it so, and one drawn on is left', async () => {
    const { editor, actions, dialog, source, stop } = await app()
    const { id } = editor.map.meta
    let choosing = actions.chooseSystem('grey-marches')
    await settle()
    expect(dialog.current?.message).toMatch(/“An Unmapped March”/)
    dialog.current?.resolve('ok')
    expect(await choosing).toBe(true)
    // The same map, made like it.
    expect(editor.map.meta.id).toBe(id)
    expect(editor.map.grid.width).toBe(30)
    expect(editor.map.play?.discover?.on).toBe(true)
    expect(editor.mode).toBe('play')
    expect(editor.setup.system).toBe('grey-marches')
    expect(maps.has(id)).toBe(true)

    // Refused, nothing changes but the system; with something on it, it isn't asked.
    await actions.chooseSystem('core')
    editor.load(actions.startMap('Mine', {}))
    choosing = actions.chooseSystem('grey-marches')
    await settle()
    dialog.current?.resolve('cancel')
    expect(await choosing).toBe(true)
    expect(editor.map.play).toBeUndefined()
    editor.map.hexes['1,1' as HexKey] = { terrain: 'plains' }
    await actions.chooseSystem('core')
    expect(await actions.chooseSystem('grey-marches')).toBe(true)
    await actions.prepareMap(source('deep-barrows'))
    expect(editor.map.hexes['1,1' as HexKey]).toBeDefined()
    stop()
  })

  it('started from another app, it joins the campaign kept here; a campaign’s new map is one', async () => {
    const { editor, actions, stop } = await app()
    const { createCampaign, serializeCampaign } = await import('@open-tabletop/campaign')
    const mine = { ...createCampaign('mine', 'My Marches'), system: 'grey-marches' }
    const entry = { id: 'mine', name: 'My Marches', modified: '', json: serializeCampaign(mine) }
    kept.set('mine', entry)
    expect(await actions.startOnMap('grey-marches', 'maps/deep-barrows.otd.json', 'mine')).toBe(
      true,
    )
    expect(editor.map.meta).toMatchObject({ name: 'The Deep Barrows', campaign: 'mine' })
    expect(editor.setup.system).toBe('grey-marches')
    expect(editor.mode).toBe('play')
    expect(await actions.startOnMap('grey-marches', 'maps/gone.otd.json')).toBe(false)
    expect(await actions.openInCampaign('mine')).toBe(true)
    expect(editor.map.meta).toMatchObject({ name: 'An Unmapped March', campaign: 'mine' })
    stop()
  })

  it('a campaign made to play starts at once: its trip begun, its characters in the party', async () => {
    const { editor, actions, play, stop } = await app()
    const { createCampaign, serializeCampaign } = await import('@open-tabletop/campaign')
    const { createCharacter, roster } = await import('@open-tabletop/character-ui')
    const { campaignPlace } = await import('@open-tabletop/session')
    const { getSystem } = await import('../play/systems')
    const system = getSystem('grey-marches')
    for (const id of ['one', 'two']) {
      const campaign = { ...createCampaign(id, id), system: 'grey-marches' }
      kept.set(id, { id, name: id, modified: '', json: serializeCampaign(campaign) })
    }
    const place = campaignPlace('one', 'one')
    const brenna = createCharacter(system, 'Brenna', false, undefined, undefined, place)
    const hild = createCharacter(system, 'Hild', false, undefined, undefined, place)
    expect(
      await actions.startOnMap('grey-marches', 'maps/deep-barrows.otd.json', 'one', true),
    ).toBe(true)
    const session = play.sessionOf(editor.map.play!)!
    expect(session.members?.map((m) => m.id)).toEqual([brenna, hild])
    expect(editor.map.pieces?.length).toBe(1)
    for (const id of [brenna, hild])
      expect(roster.roster.characters.find((e) => e.character.id === id)?.playing).toMatchObject({
        app: 'map',
        id: editor.map.meta.id,
      })
    // An example map of the system's: a copy, the trip begun where its party stands.
    expect(
      await actions.startOnMap('grey-marches', 'maps/grey-marches.otd.json', 'two', true),
    ).toBe(true)
    expect(editor.map.meta.id).not.toBe('greymarches1')
    expect(editor.map.meta.campaign).toBe('two')
    expect(play.sessionOf(editor.map.play!)?.travel.location).toBe('5,7')
    expect(play.sessionOf(editor.map.play!)?.members).toBeUndefined()
    // Blank, though its system has a map of its own.
    await actions.openInCampaign('two', undefined, true)
    expect(editor.map.play).toBeUndefined()
    expect(editor.map.meta.campaign).toBe('two')
    stop()
  })
})
