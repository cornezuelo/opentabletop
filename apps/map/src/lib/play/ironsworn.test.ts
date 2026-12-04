import { describe, expect, it } from 'vitest'
import { bundledPacks } from '@open-tabletop/pack-ui/bundled'
import { createOracleEngine, loadPacks } from '@open-tabletop/oracle-engine'
import { engineFiles } from '@open-tabletop/pack-ui'
import { seeded } from '@open-tabletop/random'
import type { HexKey } from '@open-tabletop/map'
import { editor } from '../store/editor.svelte'
import { exampleMaps } from '../io/examples'
import { parseMapFile } from '../io/otd'
import { clickHex, partyLocation, sessionOf, setMode } from './play'
import { rollContext } from './oracle'

/** Personal-use packs here: only on machines with packs-private/. */
const here =
  bundledPacks.some((p) => p.personal && p.root === 'ironsworn') &&
  bundledPacks.some((p) => p.personal && p.root === 'ironsworn-world')

describe.skipIf(!here)('Ironsworn: the Ironlands map', () => {
  const example = () => exampleMaps().find((m) => m.id === 'ironlands1')!

  it('comes with Ironsworn: its nine regions, played with its rules', () => {
    const opened = parseMapFile(example().json)
    expect(opened.map.regions.map((r) => r.name)).toHaveLength(9)
    editor.open(opened)
    setMode('rules')
    // A cell of the Havens, then the next one.
    const havens = opened.map.regions.find((r) => r.name === 'El Refugio')!.id
    const cells = Object.entries(opened.map.hexes)
      .filter(([, h]) => h.region === havens)
      .map(([k]) => k as HexKey)
    clickHex(cells[0])
    expect(partyLocation()).toBe(cells[0])
    clickHex(cells[1])
    expect(editor.map.play?.rules?.system).toBe('ironsworn')
    expect(sessionOf(editor.map.play!)?.travel.location).toBe(cells[0])
  })

  it('what you see here reads the region of the cell: each region of the map has its table', () => {
    const opened = parseMapFile(example().json)
    editor.open(opened)
    const { registry } = loadPacks(engineFiles(bundledPacks))
    const engine = createOracleEngine({ registry, random: seeded('map') })
    for (const region of opened.map.regions) {
      const [cell] = Object.entries(opened.map.hexes).find(([, h]) => h.region === region.id)!
      // The cell selected: what the map's Oracle rolls with.
      editor.selected = cell as HexKey
      const context = rollContext()
      expect((context.place as { region?: string }).region).toBe(region.name)
      const r = engine.resolve('ironsworn-world/aqui', context).resolution
      expect(r.entry, region.name).not.toBe('otra')
    }
  })
})
