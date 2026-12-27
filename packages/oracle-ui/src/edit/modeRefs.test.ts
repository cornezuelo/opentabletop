import { loadPacks } from '@open-tabletop/oracle-engine'
import { describe, expect, it } from 'vitest'
import { modeOf } from './modeRefs'

const { registry } = loadPacks([
  { path: 'base/pack.yaml', content: 'id: base\nversion: 0.1.0\nlocale: en\n' },
  {
    path: 'base/modes.yaml',
    content: `kind: roll-modes
id: default
modes: { advantage: { name: Advantage, repeat: 2, keep: highest } }
`,
  },
  {
    path: 'mine/pack.yaml',
    content: 'id: mine\nversion: 0.1.0\nlocale: en\ndependencies: { base: "*" }\n',
  },
  {
    path: 'mine/modes.yaml',
    content: `kind: roll-modes
id: default
modes: { careful: { name: Carefully, repeat: 3, keep: middle } }
`,
  },
])

describe('a roll mode named in a table', () => {
  it('is found in its own pack or in a dependency, as rolling finds it', () => {
    expect(modeOf(registry, 'mine', 'roll-modes.careful')).toBe('mine/careful')
    expect(modeOf(registry, 'mine', 'roll-modes.advantage')).toBe('base/advantage')
    expect(modeOf(registry, 'mine', 'base/roll-modes.advantage')).toBe('base/advantage')
  })
})
