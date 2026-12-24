import { describe, expect, it } from 'vitest'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import type { HexKey } from '@open-tabletop/map'
import { editor } from '../store/editor.svelte'
import { exampleMaps } from '../io/examples'
import { parseMapFile } from '../io/otd'
import { clickHex, partyLocation, sessionOf, setMode } from './play'

/** Starforged lives in the private packs until it plays whole: this skips where it isn't. */
const here = bundledPacks.some((p) => p.personal && p.root === 'starforged')

describe.skipIf(!here)('Starforged: the example sector', () => {
  const example = () => exampleMaps().find((m) => m.id === 'faucesdeldiablo1')!

  it('comes with Starforged: three settlements, two passages, one of them to another sector', () => {
    const opened = parseMapFile(example().json)
    const settlements = Object.entries(opened.map.hexes).filter(([, h]) =>
      h.tags?.includes('asentamiento'),
    )
    expect(settlements.map(([, h]) => h.name).sort()).toEqual([
      'Bastión Amistad',
      'Estación Véspero',
      'Puerto Freya',
    ])
    const passages = opened.map.paths.filter((p) => p.kind === 'road')
    expect(passages).toHaveLength(2)
    const at = (name: string) => settlements.find(([, h]) => h.name === name)![0]
    // Amity and Freya are joined; Vesper has no passage (an expedition reaches it).
    expect(passages.some((p) => p.hexes.includes(at('Bastión Amistad') as HexKey))).toBe(true)
    expect(passages.every((p) => p.hexes.includes(at('Puerto Freya') as HexKey))).toBe(true)
    expect(passages.some((p) => p.hexes.includes(at('Estación Véspero') as HexKey))).toBe(false)
    // The other one leads off the map's edge, toward another sector.
    const { width, height } = opened.map.grid
    const edge = (k: string) => {
      const [c, r] = k.split(',').map(Number)
      return c === 0 || r === 0 || c === width - 1 || r === height - 1
    }
    expect(passages.some((p) => edge(p.hexes.at(-1)!))).toBe(true)
  })

  it('is played with its rules, the party starting at a settlement', () => {
    const opened = parseMapFile(example().json)
    editor.open(opened)
    setMode('rules')
    const amity = Object.entries(opened.map.hexes).find(
      ([, h]) => h.name === 'Bastión Amistad',
    )![0] as HexKey
    clickHex(amity)
    expect(partyLocation()).toBe(amity)
    expect(editor.map.play?.rules?.system).toBe('starforged')
    expect(sessionOf(editor.map.play!)?.travel.location).toBe(amity)
  })
})
