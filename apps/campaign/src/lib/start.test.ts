import { beforeEach, describe, expect, it } from 'vitest'
import { roster } from '@open-tabletop/character-ui'
import { buildSpent, buildsOf, defaultBuild } from '@open-tabletop/character-engine'
import { emptyRoster } from '@open-tabletop/session'
import { parseStartMap } from '@open-tabletop/ui-kit'
import { systems } from './packs.svelte'
import { bringPlayers, freeCharacters, playUrl, wheres } from './start'

describe('starting a campaign', () => {
  beforeEach(() => roster.set(emptyRoster()))

  it('lists where a system is played, its own maps first, and the address that plays there', () => {
    const marches = wheres(systems.get('grey-marches'))
    expect(marches[0]).toMatchObject({ kind: 'start', map: { name: 'An Unmapped March' } })
    // Its examples, but those that hang under another; a map once.
    const examples = marches.flatMap((w) => (w.kind === 'example' ? [w.map.path] : []))
    expect(examples).toContain('maps/grey-marches.otd.json')
    expect(examples).not.toContain('maps/barrow-halls.otd.json')
    expect(examples).not.toContain('maps/deep-barrows.otd.json')
    const hash = new URL(playUrl('c 1', marches[0]), 'http://x/a/').hash
    expect(parseStartMap(hash)).toEqual({
      pack: 'grey-marches',
      path: 'maps/unmapped-march.otd.json',
      campaign: 'c 1',
      play: true,
    })
    // A system without maps starts without one.
    expect(wheres(systems.get('core')).map((w) => w.kind)).toEqual(['none', 'blank'])
    expect(wheres(systems.get('gone'))).toEqual([])
  })

  it('puts its players in it, the new ones made whole and those of the roster brought', () => {
    for (const id of ['grey-marches', 'ironsworn']) {
      const system = systems.get(id)
      bringPlayers(system, { id, name: 'One' }, [{ name: 'Ash' }])
      const made = roster.roster.characters.find((e) => e.playing?.id === id)!
      expect(made.playing).toMatchObject({ app: 'campaign', id })
      expect(made.character.name).toBe('Ash')
      // Its points spread as its sheet asks.
      const values = Object.fromEntries(
        buildsOf(system.sheet!.def).flatMap((b) =>
          b.values.map((v) => [v, made.character.values[v]!]),
        ),
      )
      // Those asked first as Create now spreads them; those asked late (the Marches' years,
      // after the cards) spread by default where the steps before left them.
      expect(values).toMatchObject(defaultBuild(system.sheet!.def)!)
      expect(
        buildsOf(system.sheet!.def).every(
          (b) => buildSpent(system.sheet!.def, b, values) === (b.points ?? 0) || !b.points,
        ),
      ).toBe(true)
      expect(Object.values(values).some((n) => n > 0)).toBe(true)
    }
    const marches = systems.get('grey-marches')
    expect(freeCharacters(marches)).toEqual([])
    roster.set({
      characters: roster.roster.characters.map(({ character, modified }) => ({
        character,
        modified,
      })),
    } as typeof roster.roster)
    const [ash] = freeCharacters(marches)
    bringPlayers(marches, { id: 'two', name: 'Two' }, [{ id: ash.character.id }])
    expect(freeCharacters(marches)).toEqual([])
  })
  it('makes a new player as it was made step by step: its values, its choices, its rolls', () => {
    const marches = systems.get('grey-marches')
    const made = {
      name: 'Wren',
      values: { survival: 1, charisma: 0, pathfinding: 3, stealth: 0 },
      chosen: { kit: ['torch', 'backpack'] },
      seed: 'wren',
    }
    bringPlayers(marches, { id: 'three', name: 'Three' }, [{ name: 'Wren', made }])
    const wren = roster.roster.characters.find((e) => e.playing?.id === 'three')!.character
    expect(wren.name).toBe('Wren')
    expect(wren.values.pathfinding).toBe(3)
    const kit = JSON.stringify(wren.items ?? [])
    expect(kit).toContain('backpack')
    expect(kit).not.toContain('rope')
  })
})
