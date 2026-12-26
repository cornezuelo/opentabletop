import { describe, expect, it } from 'vitest'
import { drawnAgain, mathRandom, seeded, sequence } from '@open-tabletop/random'
import {
  createOracleEngine,
  withRandom,
  emptyState,
  formatDiagnostic,
  loadPackFiles,
  loadPacks,
  OracleError,
  packImage,
  packImages,
  PACK_FORMAT,
  parseRef,
  splitRolls,
  writeRef,
  type OracleState,
  type PackFile,
  type WantedChoice,
  type WantedRoll,
} from './index'

/** RNG values that make a dN roll show the given faces, one die at a time. */
const faces = (n: number, ...values: number[]) => sequence(values.map((v) => (v - 1 + 0.5) / n))

const core: PackFile[] = [
  { path: 'core/pack.yaml', content: 'id: core\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
  {
    path: 'core/oracles.yaml',
    content: `
kind: oracle
id: yes-no
inputs:
  likelihood: { options: [unlikely, even, likely], default: even }
roll: d100
variants:
  unlikely:
    entries:
      - { id: yes, range: 1-25, result: 'Yes', set: { answer: yes } }
      - { id: no, range: 26-100, result: 'No', set: { answer: no } }
  even:
    entries:
      - { id: yes, range: 1-50, result: 'Yes', set: { answer: yes } }
      - { id: no, range: 51-100, result: 'No', set: { answer: no } }
  likely:
    entries:
      - { id: yes, range: 1-75, result: 'Yes', set: { answer: yes } }
      - { id: no, range: 76-100, result: 'No', set: { answer: no } }
---
kind: table
id: weather
entries:
  - { id: clear, weight: 3, result: Clear }
  - { id: rain, weight: 1, result: Rain }
`,
  },
]

const test: PackFile[] = [
  {
    path: 'test/pack.yaml',
    content: `
id: test
version: 1.0.0
locale: es
dependencies: { core: ^0.1.0 }
aliases: { table.omens: core/table.weather }
`,
  },
  {
    path: 'test/tables.yaml',
    content: `
kind: table
id: encounters
roll: 1d6
entries:
  - { id: wolves, range: 1-2, result: '{{count}} lobos', set: { count: '{{2d6}}', kind: beast } }
  - { id: traders, range: 3-4, result: 'Mercaderes', set: { kind: humans } }
  - { id: ruin, range: 5, table: table.ruins }
  - { id: omen, range: 6, table: table.omens }
---
kind: table
id: ruins
roll: 1d2
entries:
  - { id: tower, range: 1, result: 'Torre en ruinas', set: { site: tower } }
  - { id: crypt, range: 2, result: 'Cripta', set: { site: crypt } }
---
kind: roll-modes
modes:
  advantage: { name: Ventaja, repeat: 2, keep: highest, cancels: roll-modes.disadvantage }
  disadvantage: { name: Desventaja, repeat: 2, keep: lowest }
---
kind: table
id: reaction
roll: '2d6 + {{pre}}'
modes: [roll-modes.advantage, roll-modes.disadvantage]
entries:
  - { id: hostile, range: 2-6, result: Hostil }
  - { id: neutral, range: 7-9, result: Neutral }
  - { id: friendly, range: 10-12, result: Amistoso }
---
kind: table
id: terrain-encounter
roll: 1d6
entries:
  - { id: forest, range: 1-6, when: { terrain: forest }, result: Osos }
  - { id: desert, range: 1-6, when: { terrain: desert }, result: Escorpiones }
---
kind: table
id: roll-under
roll: 1d6
entries:
  - id: made
    range: 1-6
    when: { skill: { gte: '{{roll}}' } }
    result: '{{roll}}, at or under {{skill}}'
    effects: { gold: '{{roll}}' }
  - { id: missed, range: 1-6, result: '{{roll}}, over {{skill}}' }
---
kind: table
id: usage-die
roll: '1d{{usage}}'
entries:
  - { id: drop, range: 1-2, result: It drops }
  - { id: hold, range: 3-12, result: It holds }
---
kind: table
id: scout
roll: 1d6
against: { lte: '{{skill + 1}}' }
entries:
  - { id: well, when: { against.margin: { gte: 2 } }, result: 'Well: {{roll}} against {{against.target}}' }
  - { id: made, when: { against.success: true }, result: 'Made it by {{against.margin}}' }
  - { id: missed, result: 'Missed by {{against.margin}}' }
---
kind: table
id: beat
roll: 2d6
against: { gt: 7 }
entries:
  - { id: yes, when: { against.success: true }, result: 'Over' }
  - { id: no, result: 'Not over' }
---
kind: table
id: doubles
roll: 2d6
entries:
  - { id: crit, range: 2-12, when: { dice.doubles: true }, result: 'Double {{dice.faces}}' }
  - { id: plain, range: 2-12, result: '{{roll}}' }
---
kind: roll-modes
id: swaps
modes:
  either-way: { name: Either way, swap: true, keep: lowest }
---
kind: table
id: percentile
roll: d%
modes: [roll-modes.either-way]
entries:
  - { id: low, range: 1-50, result: '{{roll}}' }
  - { id: high, range: 51-100, result: '{{roll}}' }
---
# Two rolls, Advantage on the first alone when it's had (Ker Nethalas' attack).
kind: generator
id: duel
fields:
  atk: { roll: d%, modeWhen: { roll-modes.either-way: { edge: true } } }
  def: { roll: d% }
template: '{{atk}} against {{def}}'
---
# Once for each of a list, each read by a name or at a path.
kind: generator
id: roll-call
fields:
  all: { table: table.hit, each: '{{band}}', as: aim.at }
template: '{{all}}'
---
kind: table
id: hit
entries:
  - { result: '{{aim.at}} is hit by {{aim.how}}', effects: { 'who[aim.at].health': -1, tally: 1 } }
---
kind: table
id: weather-by-season
roll: 1d2
entries:
  - { range: 1-2, table: 'table.weather-{{season}}' }
---
kind: table
id: weather-winter
roll: 1d2
entries:
  - { id: snow, range: 1-2, result: Nieve }
---
kind: table
id: unique
roll: 1d2
onExhausted: next
entries:
  - { id: dragon, range: 1, result: Dragón, once: true }
  - { id: rats, range: 2, result: Ratas }
---
kind: generator
id: encounter-check
fields:
  check: { roll: 1d6 }
  encounter: { when: { check: { gte: 5 } }, table: table.encounters }
  reaction: { when: { check: { gte: 5 } }, table: table.reaction, context: { pre: '{{pre}}' } }
template: '{{encounter}} ({{reaction}})'
---
kind: deck
id: events
cards:
  - { id: storm, result: Tormenta, count: 2 }
  - { id: ambush, result: Emboscada }
---
kind: deck
id: one-shot
reshuffle: manual
cards:
  - { id: only, result: Única }
`,
  },
  {
    path: 'test/locales/en/tables.yaml',
    content: `
encounters:
  name: Encounters
  entries:
    wolves: '{{count}} wolves'
    traders: Traders
ruins:
  entries:
    tower: Ruined tower
encounter-check:
  template: '{{encounter}} [{{reaction}}]'
events:
  cards:
    storm: Storm
`,
  },
]

const load = (extra: PackFile[] = []) => loadPacks([...core, ...test, ...extra])

describe('a field rolled once for each of a list (each)', () => {
  const { registry } = loadPacks([...core, ...test])
  const engine = createOracleEngine({ registry, random: seeded(1) })

  it('reads each one at its path, and puts together what each brings', () => {
    const { resolution } = engine.resolve('test/generator.roll-call', {
      band: ['ana', 'bo'],
      aim: { at: 'nobody', how: 'a blast' },
    })
    expect(resolution.text).toBe('ana is hit by a blast; bo is hit by a blast')
    expect(resolution.value).toMatchObject({
      all: { count: 2 },
      effects: { 'who.ana.health': -1, 'who.bo.health': -1, tally: 2 },
    })
  })

  it('of none, nothing', () => {
    const { resolution } = engine.resolve('test/generator.roll-call', { band: [] })
    expect(resolution.value.effects).toBeUndefined()
    expect(resolution.value.all).toMatchObject({ count: 0 })
  })
})

describe('loading and validation', () => {
  it('loads valid packs without diagnostics', () => {
    const { ok, diagnostics, registry } = load()
    expect(diagnostics.map(formatDiagnostic)).toEqual([])
    expect(ok).toBe(true)
    expect(registry.definitions.has('test/encounters')).toBe(true)
    expect(registry.definitions.has('core/yes-no')).toBe(true)
  })

  it('reports semantic problems clearly', () => {
    const bad: PackFile[] = [
      {
        path: 'bad/pack.yaml',
        content: 'id: bad\nversion: 0.1.0\nlocale: en\ndependencies: { ghost: ^1.0.0 }\n',
      },
      {
        path: 'bad/defs.yaml',
        content: `
kind: table
id: overlap
roll: 1d6
entries:
  - { range: 1-3, result: A }
  - { range: 3-6, result: B }
---
kind: table
id: gaps
roll: 2d6
entries:
  - { range: 2-6, result: A }
  - { range: 9-12, result: B }
  - { range: 13-15, result: C }
---
kind: table
id: broken-ref
entries:
  - { table: table.nowhere }
---
kind: table
id: bad-dice
roll: 2x6
entries:
  - { range: 1, result: A }
---
kind: table
id: bad-when
entries:
  - { result: A, when: { danger: { between: [1, 2] } } }
---
kind: table
id: loop-a
entries:
  - { table: table.loop-b }
---
kind: table
id: loop-b
entries:
  - { table: table.loop-a }
---
kind: table
id: no-roll
entries:
  - { range: 1-2, result: A }
---
kind: deck
id: empty
cards: []
`,
      },
      { path: 'bad/broken.yaml', content: 'kind: table\nid: [unclosed\n' },
    ]
    const { ok, diagnostics } = loadPacks(bad)
    const messages = diagnostics.map(formatDiagnostic)
    const has = (fragment: string) =>
      expect(
        messages.some((m) => m.includes(fragment)),
        fragment,
      ).toBe(true)
    expect(ok).toBe(false)
    has('Missing dependency "ghost"')
    has('Ranges of entries "0" and "1" overlap')
    has('No entry for roll results: 7, 8')
    has('Entry "2" can never come up')
    has('Unknown table "table.nowhere"')
    has('bad-dice.roll')
    has('unknown operator "between"')
    has('Circular reference')
    has('Ranges need a roll on the table')
    has('a deck needs at least one card')
    has('Invalid YAML')
  })

  it('keeps definitions for other engines as extras instead of failing', () => {
    const { packs, diagnostics } = loadPackFiles([
      ...core,
      {
        path: 'core/travel.yaml',
        content: 'kind: travel-rules\nid: default\nday: { start: "06:00" }\n',
      },
    ])
    expect(diagnostics).toEqual([])
    expect(packs[0].extras).toMatchObject([{ kind: 'travel-rules', id: 'default' }])
  })

  it('warns about translations that point nowhere', () => {
    const { diagnostics } = load([
      {
        path: 'test/locales/en/extra.yaml',
        content: 'ghost:\n  name: Ghost\nruins:\n  entries:\n    cellar: Cellar\n',
      },
    ])
    const messages = diagnostics.map((d) => d.message)
    expect(messages).toContain('Translation for unknown definition "ghost"')
    expect(messages).toContain('Translation for unknown entry "cellar" of "ruins"')
  })

  it('reads the pack format a pack was written for, warns about a newer one and refuses an older one', () => {
    const pack = (format: string) =>
      loadPacks([{ path: 'p/pack.yaml', content: `id: p\nversion: 0.1.0\nlocale: en\n${format}` }])
    expect(pack('').registry.packs.get('p')?.manifest.format).toBeUndefined()
    expect(pack(`format: ${PACK_FORMAT}\n`).diagnostics).toEqual([])
    const newer = pack(`format: ${PACK_FORMAT + 1}\n`)
    expect(newer.ok).toBe(true)
    expect(newer.diagnostics).toEqual([
      expect.objectContaining({
        severity: 'warning',
        message: expect.stringContaining(`pack format ${PACK_FORMAT + 1}`),
      }),
    ])
    expect(pack('format: 0\n').ok).toBe(false)
    // An older format isn't read: the pack isn't loaded, and it says why.
    const older = pack(`format: ${PACK_FORMAT - 1}\n`)
    expect(older.registry.packs.has('p')).toBe(false)
    expect(older.diagnostics).toEqual([
      expect.objectContaining({
        severity: 'error',
        message: expect.stringContaining(
          `pack format ${PACK_FORMAT - 1}, which this version no longer reads`,
        ),
      }),
    ])
  })
  it("keeps a pack's images, SVG as text and the others as data: URLs, and refuses what isn't one", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>'
    const png = 'data:image/png;base64,iVBORw0KGgo='
    const { registry, diagnostics } = loadPacks([
      {
        path: 'art/pack.yaml',
        content: `id: art\nversion: 0.1.0\nlocale: en\nformat: ${PACK_FORMAT}\n`,
      },
      { path: 'art/relief/hill.svg', content: svg },
      { path: 'art/paper.png', content: png },
      { path: 'art/broken.webp', content: 'not an image' },
      { path: 'art/fake.svg', content: 'hello' },
    ])
    expect(packImages(registry)).toEqual(['art/paper.png', 'art/relief/hill.svg'])
    expect(packImage(registry, 'art/paper.png')).toBe(png)
    expect(packImage(registry, 'art/relief/hill.svg')).toBe(
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    )
    expect(packImage(registry, 'art/missing.svg')).toBeUndefined()
    expect(packImage(registry, 'other/relief/hill.svg')).toBeUndefined()
    expect(diagnostics.map((d) => `${d.file}: ${d.message}`)).toEqual([
      'art/broken.webp: Not an image (expected its bytes as a data: URL)',
      'art/fake.svg: Not an SVG image',
    ])
  })
})

describe('tables', () => {
  const { registry } = load()

  it('resolves ranges with structured values and inline dice', () => {
    // d6 → 1 (wolves), then 2d6 → 3 + 4 for the count
    const engine = createOracleEngine({ registry, random: faces(6, 1, 3, 4) })
    const { resolution } = engine.resolve('test/encounters')
    expect(resolution.entry).toBe('wolves')
    expect(resolution.value).toEqual({ count: 7, kind: 'beast' })
    expect(resolution.text).toBe('7 lobos')
    // The 1d6 asked for, then the 2d6 its row rolled inside it: kept apart, so a 1d6 is drawn
    // as one die and the row's dice after it.
    expect(resolution.inside).toBe(1)
    const { asked, inside } = splitRolls(resolution)
    expect(asked.map((r) => r.expression)).toEqual(['1d6'])
    expect(inside.map((r) => [r.expression, r.total])).toEqual([['2d6', 7]])
    // A row that rolls nothing inside it marks nothing.
    const plain = createOracleEngine({ registry, random: sequence([0.75, 0.25]) })
    const ruins = plain.resolve('test/encounters').resolution
    expect(ruins.inside).toBeUndefined()
    expect(splitRolls(ruins).asked).toHaveLength(1)
  })

  it('numbers its rolls, and rolls one of them again with randomness of its own', () => {
    // d6 → 1 (wolves), then 2d6 → 3 + 4: the 1d6 is roll 0, the row's 2d6 roll 1.
    const first = createOracleEngine({ registry, random: faces(6, 1, 3, 4) })
    const { resolution } = first.resolve('test/encounters')
    expect(splitRolls(resolution).asked[0].n).toBe(0)
    expect(splitRolls(resolution).inside[0].n).toBe(1)
    // Roll 1 again, its second die alone: the 3 stays, a 6 comes in place of the 4, and the
    // wolves (roll 0) stay as they came.
    const again = createOracleEngine({ registry, random: faces(6, 1, 3, 4) })
    const main = faces(6, 1, 3, 4)
    const out = again.resolve('test/encounters', {}, undefined, {
      random: main,
      rolling: (n) => (n === 1 ? drawnAgain(main, faces(6, 6), [1]) : undefined),
    }).resolution
    expect(out.entry).toBe('wolves')
    expect(out.value).toEqual({ count: 9, kind: 'beast' })
    // Every resolution of an engine with a step's randomness rolls with it, unless it gives its own.
    const engine = withRandom(
      createOracleEngine({ registry, random: faces(6, 3) }),
      faces(6, 1, 2, 2),
    )
    expect(engine.resolve('test/encounters').resolution.text).toBe('4 lobos')
    expect(
      engine.resolve('test/encounters', {}, undefined, { random: faces(6, 3) }).resolution.text,
    ).toBe('Mercaderes')
  })

  it("the player's rolls: each roll in order asks for its total, the dice within the entry too", () => {
    const wanted: WantedRoll[] = []
    const totals = [2, 9]
    const engine = createOracleEngine({ registry, random: faces(6) })
    const { resolution, record } = engine.resolve('test/encounters', {}, undefined, {
      yours: (roll) => {
        wanted.push(roll)
        return totals.shift()
      },
    })
    // The player's 2 is wolves; their count, 2d6, is the player's too, said inside its row.
    expect(wanted).toEqual([
      { dice: '1d6', source: 'test/encounters' },
      { dice: '2d6', source: 'test/encounters', within: '… lobos' },
    ])
    expect(resolution.text).toBe('9 lobos')
    expect(record.rolls[0]).toEqual({ expression: '1d6', terms: [], total: 2, byHand: true, n: 0 })
    // A roll left to the engine (undefined) is rolled: a 5 follows the ruins, whose 1d2 is the engine's.
    const nested = createOracleEngine({ registry, random: sequence([0.75]) })
    const given = [5]
    const asked: WantedRoll[] = []
    expect(
      nested.resolve('test/encounters', {}, undefined, {
        yours: (roll) => (asked.push(roll), given.shift()),
      }).resolution.text,
    ).toBe('Cripta')
    // The table a row leads to says its own name (its source); a row with no text says none.
    expect(asked[1]).toEqual({ dice: '1d2', source: 'test/ruins' })
  })

  it("says a player's roll with the values it reads", () => {
    const engine = createOracleEngine({ registry, random: faces(6) })
    const said = (context: Record<string, unknown>) => {
      let dice = ''
      engine.resolve('test/reaction', context, undefined, {
        yours: (roll) => {
          dice ||= roll.dice
          return 7
        },
      })
      return dice
    }
    expect(said({ pre: 2 })).toBe('2d6 + 2')
    // A value missing adds nothing; a negative one is taken off.
    expect(said({})).toBe('2d6')
    expect(said({ pre: -1 })).toBe('2d6 - 1')
    expect(said({ pre: 10 })).toBe('2d6 + 10')
  })

  it("a resolution stopped for a roll of the player's plays the same again with its own random", () => {
    class Wait extends Error {}
    // Rolled by weight before the player's dice: its own random makes it the same each time.
    const engine = createOracleEngine({ registry, random: mathRandom() })
    const play = (given: number[]) => {
      let i = 0
      return engine.resolve('test/encounters', {}, undefined, {
        random: seeded('once'),
        yours: () => {
          if (i < given.length) return given[i++]
          throw new Wait()
        },
      })
    }
    expect(() => play([])).toThrow(Wait)
    expect(() => play([2])).toThrow(Wait)
    expect(play([2, 5]).resolution.text).toBe('5 lobos')
  })

  it('follows nested tables and merges their values', () => {
    const engine = createOracleEngine({ registry, random: sequence([4.5 / 6, 0.75]) })
    const { resolution } = engine.resolve('test/encounters')
    expect(resolution.entry).toBe('ruin')
    expect(resolution.value).toEqual({ site: 'crypt' })
    expect(resolution.text).toBe('Cripta')
    expect(resolution.children).toHaveLength(1)
  })

  it('resolves references through aliases and dependencies', () => {
    const engine = createOracleEngine({ registry, random: sequence([5.5 / 6, 0.1]) })
    const { resolution } = engine.resolve('test/encounters')
    expect(resolution.children[0].source).toBe('core/weather')
    expect(resolution.text).toBe('Clear')
  })

  it('picks weighted entries by weight', () => {
    const engine = createOracleEngine({ registry, random: sequence([0.7, 0.8]) })
    expect(engine.resolve('core/weather').resolution.entry).toBe('clear')
    expect(engine.resolve('core/weather').resolution.entry).toBe('rain')
  })

  it('applies context modifiers and clamps out-of-range totals', () => {
    const engine = createOracleEngine({ registry, random: faces(6, 1, 1, 6, 6) })
    expect(engine.resolve('test/reaction', { pre: -2 }).resolution.entry).toBe('hostile') // 2-2 → clamps low
    expect(engine.resolve('test/reaction', { pre: 3 }).resolution.entry).toBe('friendly') // 15 → clamps high
  })

  it('rolls with a roll mode the table offers', () => {
    const engine = createOracleEngine({ registry, random: faces(6, 1, 1, 5, 5, 3, 3) })
    const mode = { mode: 'test/advantage' }
    const { resolution } = engine.resolve('test/reaction', { pre: 0 }, undefined, mode)
    expect(resolution.entry).toBe('friendly')
    expect(resolution.mode).toBe('test/advantage')
    expect(resolution.rolls[0].discarded?.map((d) => d.total)).toEqual([2])
    // A mode the table doesn't offer isn't used.
    const plain = engine.resolve('test/terrain-encounter', {}, undefined, mode).resolution
    expect(plain.mode).toBeUndefined()
  })

  it('a die whose size is a value says what it needs when the value is missing', () => {
    const engine = () => createOracleEngine({ registry, random: faces(8, 7) })
    expect(engine().resolve('test/usage-die', { usage: 8 }).resolution.entry).toBe('hold')
    expect(() => engine().resolve('test/usage-die', {})).toThrow(/needs "usage" for its die's size/)
  })

  it("reads the table's own roll as `roll`: in conditions, texts and effects", () => {
    const roll = (face: number, skill: number) =>
      createOracleEngine({ registry, random: faces(6, face) }).resolve('test/roll-under', { skill })
        .resolution
    const made = roll(2, 3)
    expect(made.entry).toBe('made')
    expect(made.text).toBe('2, at or under 3')
    expect(made.value.effects).toEqual({ gold: 2 })
    expect(made.rolls).toHaveLength(1)
    expect(roll(4, 3)).toMatchObject({ entry: 'missed', text: '4, over 3' })
  })

  it('a list rolled `against:` a number reads how it came out, its entries with no range', () => {
    const scout = (face: number, skill: number) =>
      createOracleEngine({ registry, random: faces(6, face) }).resolve('test/scout', { skill })
        .resolution
    // A roll-under of 1d6 against skill + 1: at or under it, by how much.
    expect(scout(1, 2)).toMatchObject({ entry: 'well', text: 'Well: 1 against 3' })
    expect(scout(3, 2)).toMatchObject({ entry: 'made', text: 'Made it by 0' })
    expect(scout(5, 2)).toMatchObject({ entry: 'missed', text: 'Missed by -2' })
    expect(scout(3, 2).against).toEqual({
      op: 'lte',
      target: 3,
      total: 3,
      success: true,
      margin: 0,
    })
    // `gt`: over it, not at it.
    const beat = (...values: number[]) =>
      createOracleEngine({ registry, random: faces(6, ...values) }).resolve('test/beat').resolution
    expect(beat(3, 4)).toMatchObject({ entry: 'no', against: { target: 7, success: false } })
    expect(beat(4, 4)).toMatchObject({ entry: 'yes', against: { margin: 1, success: true } })
  })

  it('tells the player rolling it the number to beat', () => {
    const asked: WantedRoll[] = []
    createOracleEngine({ registry, random: seeded('x') }).resolve(
      'test/scout',
      { skill: 3 },
      undefined,
      { yours: (roll) => (asked.push(roll), 2) },
    )
    expect(asked).toEqual([
      expect.objectContaining({ dice: '1d6', against: { op: 'lte', target: 4 } }),
    ])
  })

  it("says what a generator's roll is for and whose it is, in the player's language", () => {
    const { registry: own, diagnostics } = loadPacks([
      { path: 'g/pack.yaml', content: 'id: g\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
      {
        path: 'g/fight.yaml',
        content: `kind: generator
id: blow
fields:
  foe: { value: '{{params.foe}}' }
  atk: { roll: 1d100, label: Your attack }
  def: { roll: 1d100, label: Its defence, by: '{{foe}}' }
  dmg: { roll: 1d6 }
template: '{{atk}} {{def}} {{dmg}}'
`,
      },
      {
        path: 'g/locales/es/fight.yaml',
        content: 'blow:\n  labels: { atk: Tu ataque, nope: Nada }\n',
      },
    ])
    // A label for a roll that has none is warned of.
    expect(diagnostics.map((d) => d.message)).toEqual([
      expect.stringContaining('the label of "nope"'),
    ])
    const asked: WantedRoll[] = []
    const { resolution } = createOracleEngine({ registry: own, random: seeded('l') }).resolve(
      'g/blow',
      { params: { foe: 'wolf' } },
      undefined,
      { locale: 'es', yours: (roll) => (asked.push(roll), roll.by ? undefined : 4) },
    )
    expect(asked.map(({ label, by }) => ({ label, by }))).toEqual([
      { label: 'Tu ataque', by: undefined },
      { label: 'Its defence', by: 'wolf' },
      { label: undefined, by: undefined },
    ])
    // Its dice keep what each was for: the player's and the engine's alike.
    expect(resolution.rolls.map((r) => [r.label, !!r.byHand])).toEqual([
      ['Tu ataque', true],
      ['Its defence', false],
      [undefined, true],
    ])
    // Only a field that rolls takes them.
    const refused = loadPacks([
      { path: 'h/pack.yaml', content: 'id: h\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
      {
        path: 'h/x.yaml',
        content: 'kind: generator\nid: x\nfields: { a: { value: 1, label: A } }\n',
      },
    ]).diagnostics.filter((d) => d.severity === 'error')
    expect(refused[0]?.message).toContain('only a field that rolls takes a label')
  })

  it("presets a generator's roll when its `preset` reads a number, else rolls it", () => {
    const { registry: own } = loadPacks([
      { path: 'p/pack.yaml', content: 'id: p\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
      {
        path: 'p/x.yaml',
        content: `kind: generator
id: check
fields:
  die: { roll: 1d6, label: Action die, preset: '{{params.die}}' }
  sum: { roll: 2d6, preset: '{{params.sum}}' }
  total: { value: '{{die + sum}}' }
template: '{{total}}'
`,
      },
    ])
    const asked: WantedRoll[] = []
    const engine = createOracleEngine({ registry: own, random: faces(6, 2, 3, 4) })
    const preset = engine.resolve('p/check', { params: { die: 5, sum: '7' } }, undefined, {
      yours: (roll) => (asked.push(roll), undefined),
    }).resolution
    // Neither is rolled nor asked of the player: a die shows its face, any other roll its total.
    expect(asked).toEqual([])
    expect(preset.text).toBe('12')
    expect(preset.rolls.map((r) => [r.total, r.preset, r.label, r.terms.length])).toEqual([
      [5, true, 'Action die', 1],
      [7, true, undefined, 0],
    ])
    expect(preset.rolls[0]!.terms[0]).toMatchObject({ kind: 'dice', sides: 6, rolls: [5] })
    // Anything that isn't a number (missing, empty, a word) rolls as ever.
    const rolled = engine.resolve('p/check', { params: { die: '', sum: 'no' } }).resolution
    expect(rolled.rolls.map((r) => [r.total, !!r.preset])).toEqual([
      [2, false],
      [7, false],
    ])
    // Only a field that rolls can be preset.
    const refused = loadPacks([
      { path: 'h/pack.yaml', content: 'id: h\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
      {
        path: 'h/x.yaml',
        content: "kind: generator\nid: x\nfields: { a: { value: 1, preset: '3' } }\n",
      },
    ]).diagnostics.filter((d) => d.severity === 'error')
    expect(refused[0]?.message).toContain('only a field that rolls can be preset')
  })

  it('rolls the dice a value holds: a roll that is only that value (`{{harm-dice}}`)', () => {
    const { registry: own } = loadPacks([
      { path: 'd/pack.yaml', content: 'id: d\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
      {
        path: 'd/x.yaml',
        content:
          "kind: generator\nid: hit\nfields:\n  dmg: { roll: '{{harm-dice}}', label: Damage }\ntemplate: '{{dmg}}'\n",
      },
    ])
    const engine = createOracleEngine({ registry: own, random: seeded('h') })
    const rolled = engine.resolve('d/hit', { 'harm-dice': '2d6kh1' }).resolution.rolls[0]!
    expect(rolled.expression).toBe('2d6kh1')
    expect(rolled.label).toBe('Damage')
    // A number is rolled as one, as always; something else is refused, saying what it needs.
    expect(engine.resolve('d/hit', { 'harm-dice': 4 }).resolution.text).toBe('4')
    expect(() => engine.resolve('d/hit', { 'harm-dice': 'd-nope' })).toThrow(
      /needs dice or a number/,
    )
  })

  it('refuses an `against:` with no roll, or two comparisons, or not a number', () => {
    const problems = (body: string) =>
      loadPacks([
        { path: 't/pack.yaml', content: 'id: t\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
        { path: 't/x.yaml', content: `kind: table\nid: x\n${body}` },
      ])
        .diagnostics.filter((d) => d.severity === 'error')
        .map((d) => d.message)
    expect(problems('against: { lte: 3 }\nentries:\n  - { result: a }')).toEqual([
      expect.stringMatching(/needs a roll/),
    ])
    expect(problems('roll: 1d6\nagainst: { lte: 3, gte: 1 }\nentries:\n  - { result: a }')).toEqual(
      [expect.stringMatching(/one number/)],
    )
    expect(problems('roll: 1d6\nagainst: { lte: lots }\nentries:\n  - { result: a }')).toEqual([
      expect.stringMatching(/not a number/),
    ])
    expect(problems('roll: 1d6\nagainst: { lte: 3 }\nentries:\n  - { result: a }')).toEqual([])
  })

  it('reads what its dice show as `dice.*`: doubles and faces', () => {
    const at = (...values: number[]) =>
      createOracleEngine({ registry, random: faces(6, ...values) }).resolve('test/doubles')
        .resolution
    expect(at(4, 4)).toMatchObject({ entry: 'crit', text: 'Double 4, 4' })
    expect(at(4, 5)).toMatchObject({ entry: 'plain', text: '9' })
  })

  it('a roll mode may read a percentile die either way round (`swap`)', () => {
    const at = (value: number, mode?: string) =>
      createOracleEngine({ registry, random: faces(100, value) }).resolve(
        'test/percentile',
        {},
        undefined,
        mode ? { mode } : undefined,
      ).resolution
    expect(at(73)).toMatchObject({ entry: 'high', text: '73' })
    const swapped = at(73, 'test/either-way')
    expect(swapped).toMatchObject({ entry: 'low', text: '37', mode: 'test/either-way' })
    expect(swapped.rolls[0].discarded?.map((d) => d.total)).toEqual([73])
  })

  it("a generator's rolled field may take roll modes of its own, when they hold", () => {
    const duel = (context: Record<string, unknown>) =>
      createOracleEngine({ registry, random: faces(100, 73, 73) }).resolve('test/duel', context)
        .resolution
    expect(duel({}).text).toBe('73 against 73')
    // With the edge, the first roll is read either way round, the lower kept; the second isn't.
    expect(duel({ edge: true }).text).toBe('37 against 73')
  })

  it('filters entries by conditions on the context', () => {
    const engine = createOracleEngine({ registry, random: seeded(1) })
    expect(engine.resolve('test/terrain-encounter', { terrain: 'desert' }).resolution.text).toBe(
      'Escorpiones',
    )
    expect(
      engine.resolve('test/terrain-encounter', { terrain: 'sea' }).resolution.entry,
    ).toBeUndefined()
  })

  it('resolves dynamic references from the context', () => {
    const engine = createOracleEngine({ registry, random: seeded(1) })
    expect(engine.resolve('test/weather-by-season', { season: 'winter' }).resolution.text).toBe(
      'Nieve',
    )
    expect(() => engine.resolve('test/weather-by-season', { season: 'summer' })).toThrow(
      OracleError,
    )
  })

  it('treats missing roll values as 0 but rejects non-numbers', () => {
    const engine = createOracleEngine({ registry, random: faces(6, 4, 4) })
    expect(engine.resolve('test/reaction', {}).resolution.entry).toBe('neutral') // 8 + 0
    expect(() => engine.resolve('test/reaction', { pre: 'two' })).toThrow(/needs a number/)
  })

  it('reads a number written as text (a parameter’s choice) as that number in a roll', () => {
    const engine = () => createOracleEngine({ registry, random: faces(6, 4, 4) })
    expect(engine().resolve('test/reaction', { pre: '-2' }).resolution.entry).toBe('hostile') // 8 - 2
    expect(engine().resolve('test/reaction', { pre: '2' }).resolution.entry).toBe('friendly') // 8 + 2
  })

  it('honors once-only entries through the state', () => {
    const engine = createOracleEngine({ registry, random: faces(2, 1, 1) })
    const first = engine.resolve('test/unique')
    expect(first.resolution.entry).toBe('dragon')
    const second = engine.resolve('test/unique', {}, first.state)
    expect(second.resolution.entry).toBe('rats') // onExhausted: next
    expect(second.state.occurrences['test/unique#dragon']).toBe(1)
    expect(engine.reset('test/unique', second.state).occurrences).toEqual({})
  })

  it('is reproducible with the same seed', () => {
    const a = createOracleEngine({ registry, random: seeded('kal-arath') })
    const b = createOracleEngine({ registry, random: seeded('kal-arath') })
    for (let i = 0; i < 5; i++)
      expect(a.resolve('test/encounters').resolution.value).toEqual(
        b.resolve('test/encounters').resolution.value,
      )
  })
})

describe('nested values', () => {
  it('fill in templates inside maps, and the text reads the value rolled', () => {
    const { registry } = load([
      {
        path: 'test/nested.yaml',
        content: `
kind: table
id: found
entries:
  - { result: 'Food for {{resources.food}} days', set: { resources: { food: '{{1d3+1}}' }, tags: [a, b] } }
`,
      },
    ])
    // The weighted pick takes one value, then the d3 shows 2.
    const engine = createOracleEngine({ registry, random: sequence([0.1, 1.5 / 3]) })
    const { resolution } = engine.resolve('test/found')
    expect(resolution.value).toEqual({ resources: { food: 3 }, tags: ['a', 'b'] })
    expect(resolution.text).toBe('Food for 3 days')
  })
})

describe('oracles', () => {
  const { registry } = load()

  it('picks the variant from the input, with a default', () => {
    const engine = createOracleEngine({ registry, random: sequence([0.6, 0.6]) })
    expect(engine.resolve('core/yes-no', { likelihood: 'likely' }).resolution.value).toEqual({
      likelihood: 'likely',
      answer: 'yes',
    })
    expect(engine.resolve('core/yes-no').resolution.value).toEqual({
      likelihood: 'even',
      answer: 'no',
    })
  })
})

describe('once-only oracle entries', () => {
  const { registry } = load([
    {
      path: 'test/oracle-once.yaml',
      content: `
kind: oracle
id: omen
inputs:
  mood: { options: [dark, bright] }
variants:
  dark:
    entries:
      - { result: Raven, once: true }
      - { result: Crow }
  bright:
    entries:
      - { result: Dove, once: true }
      - { result: Lark }
`,
    },
  ])

  it('count each variant on its own when entries have no id', () => {
    // 0.1 picks the first entry; a pick of an exhausted one is rerolled (0.9 → the second).
    const engine = createOracleEngine({ registry, random: sequence([0.1, 0.1, 0.1, 0.9]) })
    const dark = engine.resolve('test/omen', { mood: 'dark' })
    expect(dark.resolution.text).toBe('Raven')
    const bright = engine.resolve('test/omen', { mood: 'bright' }, dark.state)
    expect(bright.resolution.text).toBe('Dove')
    const again = engine.resolve('test/omen', { mood: 'dark' }, bright.state)
    expect(again.resolution.text).toBe('Crow')
  })
})

describe('generators', () => {
  const { registry } = load()

  it('resolves fields in order with conditions, context and a template', () => {
    // check d6=5 → encounter d6=3 (traders) → reaction 2d6=4+4 + pre 1 = 9 (neutral)
    const engine = createOracleEngine({ registry, random: faces(6, 5, 3, 4, 4) })
    const { resolution, record } = engine.resolve('test/encounter-check', { pre: 1 })
    expect(resolution.value.check).toBe(5)
    expect(resolution.value.encounter).toEqual({ kind: 'humans', text: 'Mercaderes' })
    expect(resolution.value.reaction).toEqual({ text: 'Neutral' })
    expect(resolution.text).toBe('Mercaderes (Neutral)')
    expect(record.rolls.map((r) => r.total)).toEqual([5, 3, 9])
  })

  it('skips fields whose condition fails', () => {
    const engine = createOracleEngine({ registry, random: faces(6, 2) })
    const { resolution } = engine.resolve('test/encounter-check', { pre: 0 })
    expect(resolution.value).toEqual({ check: 2 })
    expect(resolution.text).toBe(' ()')
  })
})

describe('unless', () => {
  it('keeps entries and generator fields out when its condition holds', () => {
    const { registry, diagnostics } = loadPacks([
      { path: 'u/pack.yaml', content: 'id: u\nversion: 0.1.0\nlocale: en\n' },
      {
        path: 'u/t.yaml',
        content: `
kind: table
id: road
entries:
  - { id: bandits, result: Bandits, when: { terrain: forest }, unless: { tags: patrolled } }
  - { id: quiet, result: Quiet, unless: { terrain: forest } }
  - { id: bad, result: X, unless: { danger: { gte: x } } }
---
kind: generator
id: night
fields:
  watch: { value: Wolves, unless: { tags: [lit, walled] } }
  sky: { value: Stars, when: { timeOfDay: night }, unless: { weather: fog } }
template: '{{watch}}/{{sky}}'
`,
      },
    ])
    expect(diagnostics.map((d) => d.at)).toEqual(['road.entries[2].unless'])
    const engine = createOracleEngine({ registry, random: seeded('unless') })
    const entry = (context: Record<string, unknown>) =>
      engine.resolve('u/road', context).resolution.entry
    for (let i = 0; i < 10; i++) {
      expect(entry({ terrain: 'forest' })).not.toBe('quiet')
      expect(entry({ terrain: 'forest', tags: ['patrolled'] })).not.toBe('bandits')
      expect(entry({ terrain: 'plains' })).not.toBe('bandits')
    }
    const night = (context: Record<string, unknown>) =>
      engine.resolve('u/night', context).resolution.text
    expect(night({ timeOfDay: 'night' })).toBe('Wolves/Stars')
    expect(night({ timeOfDay: 'night', tags: ['walled'], weather: 'fog' })).toBe('/')
  })
})

describe('tables chosen', () => {
  const { registry, diagnostics } = loadPacks([
    { path: 'c/pack.yaml', content: 'id: c\nversion: 0.1.0\nlocale: en\n' },
    {
      path: 'c/t.yaml',
      content: `
kind: table
id: react
name: How do you react?
choose: { by: '{{who}}', score: guard }
entries:
  - { id: dodge, result: 'Dodge', set: { guard: '{{dodge - penalty}}' } }
  - { id: parry, result: 'Parry', when: { shield: 1 }, set: { guard: '{{parry - penalty}}' } }
  - { id: ice, result: 'Ice Shield: 3 Aether', when: { aether: { gte: 3 } }, set: { guard: '{{parry + 30 - penalty}}' }, effects: { aether: -3 } }
---
kind: generator
id: attack
fields:
  atk: { roll: 1d100 }
  how: { table: table.react }
  hit: { value: '{{atk > guard}}' }
template: '{{atk}} against {{guard}}'
---
kind: table
id: turn
roll: 1d6
entries:
  - { range: 1-3, result: 'A claw', generator: generator.attack }
  - { range: 4-6, result: 'A bite', generator: generator.attack }
---
kind: table
id: plain
entries:
  - { result: Nothing to choose }
`,
    },
  ])
  const engine = createOracleEngine({ registry, random: seeded('chosen') })
  const context = { who: 'kael', dodge: 40, parry: 50, penalty: 20, shield: 1, aether: 5 }

  it('loads, and refuses a chosen table with a roll', () => {
    expect(diagnostics).toEqual([])
    const bad = loadPacks([
      { path: 'b/pack.yaml', content: 'id: b\nversion: 0.1.0\nlocale: en\n' },
      {
        path: 'b/t.yaml',
        content:
          'kind: table\nid: x\nchoose: true\nroll: 1d6\nentries:\n  - { range: 1-6, result: X }\n',
      },
    ])
    expect(bad.ok).toBe(false)
  })

  it('asks the player among the rows that hold, each with its score, and plays the one chosen', () => {
    const asked: WantedChoice[] = []
    const out = engine.resolve('c/turn', context, undefined, {
      yoursChoice: (choice) => {
        asked.push(choice)
        return 'ice'
      },
    })
    expect(asked).toHaveLength(1)
    expect(asked[0]).toMatchObject({
      table: 'c/react',
      by: 'kael',
      best: 'ice',
      options: [
        { key: 'dodge', text: 'Dodge', score: 20 },
        { key: 'parry', text: 'Parry', score: 30 },
        { key: 'ice', text: 'Ice Shield: 3 Aether', score: 60 },
      ],
    })
    expect(asked[0]!.within).toMatch(/A (claw|bite)/)
    expect(out.resolution.value).toMatchObject({ guard: 60, effects: { aether: -3 } })
  })

  it('chooses the highest score for the player who gives none, and asks nothing with one row', () => {
    const best = engine.resolve('c/attack', context, undefined, { yoursChoice: () => undefined })
    expect(best.resolution.value.guard).toBe(60)
    let asked = 0
    const alone = engine.resolve('c/attack', { ...context, shield: 0, aether: 0 }, undefined, {
      yoursChoice: () => {
        asked++
        return undefined
      },
    })
    expect(asked).toBe(0)
    expect(alone.resolution.value.guard).toBe(20)
    // A row not offered is the computer's choice.
    const wrong = engine.resolve('c/attack', { ...context, aether: 0 }, undefined, {
      yoursChoice: () => 'ice',
    })
    expect(wrong.resolution.value.guard).toBe(30)
  })

  it('says which rolls may reach a chosen table', () => {
    expect(engine.chooses('c/react')).toBe(true)
    expect(engine.chooses('c/attack')).toBe(true)
    expect(engine.chooses('c/turn')).toBe(true)
    expect(engine.chooses('c/plain')).toBe(false)
  })
})

describe('a row that rolls its own table again', () => {
  const { registry, diagnostics } = loadPacks([
    { path: 'a/pack.yaml', content: 'id: a\nversion: 0.1.0\nlocale: en\nformat: 15\n' },
    {
      path: 'a/t.yaml',
      content: `
kind: table
id: peril
roll: 1d6
entries:
  - { id: fire, range: 1, result: Fire, effects: { hull: -1 } }
  - { id: ice, range: 2, result: Ice, effects: { hull: -2 } }
  - { id: void, range: 3-4, result: Void, set: { lost: true } }
  - { id: twice, range: 5, result: 'Roll twice: {{result}}', again: 2 }
  - { id: same, range: 6, result: 'Twice more, alike or not: {{result}}', again: { times: 2, repeats: true } }
`,
    },
  ])

  it('loads without problems', () => expect(diagnostics).toEqual([]))

  it('rolls it twice more, rolling anew a row that rolls again or came up already', () => {
    // 5: roll twice. Then 6 (rolls again: anew), 1 (Fire); then 1 (Fire again: anew), 2 (Ice).
    const engine = createOracleEngine({ registry, random: faces(6, 5, 6, 1, 1, 2) })
    const out = engine.resolve('a/peril', {}).resolution
    expect(out.entry).toBe('twice')
    expect(out.text).toBe('Roll twice: Fire; Ice')
    expect(out.children.map((c) => c.entry)).toEqual(['fire', 'ice'])
    // What each brings, put together.
    expect(out.value.effects).toEqual({ hull: -3 })
  })

  it('lets a row come up again when it says so', () => {
    // 6: twice more, repeats allowed. Then 3 and 4, both Void.
    const engine = createOracleEngine({ registry, random: faces(6, 6, 3, 4) })
    const out = engine.resolve('a/peril', {}).resolution
    expect(out.text).toBe('Twice more, alike or not: Void; Void')
    expect(out.value.lost).toBe(true)
  })

  it('refuses a row that both rolls again and rolls another table', () => {
    const bad = loadPacks([
      { path: 'b/pack.yaml', content: 'id: b\nversion: 0.1.0\nlocale: en\nformat: 15\n' },
      {
        path: 'b/t.yaml',
        content: 'kind: table\nid: x\nentries:\n  - { result: X, again: 2, table: table.x }\n',
      },
    ])
    expect(bad.ok).toBe(false)
  })
})

describe('variables and rolls in conditions', () => {
  const { registry, diagnostics } = loadPacks([
    { path: 'v/pack.yaml', content: 'id: v\nversion: 0.1.0\nlocale: en\nformat: 15\n' },
    {
      path: 'v/t.yaml',
      content: `
kind: table
id: climb
entries:
  - { id: up, result: Up, when: { str: { gte: '{{1d20}}' } } }
  - { id: fall, result: Fall, unless: { str: { gte: '{{1d20}}' } } }
---
kind: table
id: spot
entries:
  - { id: seen, result: Seen, when: { danger: { gt: '{{stealth}}' } } }
  - { id: hidden, result: Hidden, unless: { danger: { gt: '{{stealth}}' } } }
`,
    },
  ])

  it('load without problems', () => expect(diagnostics).toEqual([]))

  it('roll the same dice once in a resolution, and tell the roll', () => {
    // 1d20 shows 8: under a strength of 10 it's Up, the Fall entry sees the same 8.
    const engine = createOracleEngine({ registry, random: faces(20, 8, 1) })
    const out = engine.resolve('v/climb', { str: 10 }).resolution
    expect(out.entry).toBe('up')
    expect(out.rolls.map((r) => r.total)).toEqual([8])
    const counts = { up: 0, fall: 0 }
    const seededEngine = createOracleEngine({ registry, random: seeded('climb') })
    for (let i = 0; i < 40; i++)
      counts[seededEngine.resolve('v/climb', { str: 10 }).resolution.entry as 'up' | 'fall']++
    expect(counts.up).toBeGreaterThan(0)
    expect(counts.fall).toBeGreaterThan(0)
  })

  it('compare with another value', () => {
    const engine = createOracleEngine({ registry, random: seeded(1) })
    expect(engine.resolve('v/spot', { danger: 3, stealth: 2 }).resolution.entry).toBe('seen')
    expect(engine.resolve('v/spot', { danger: 3, stealth: 4 }).resolution.entry).toBe('hidden')
  })
})

describe('decks', () => {
  const { registry } = load()

  it('draws its cards with their faces: the deck’s, each card’s own, upside down when it holds', () => {
    const files: PackFile[] = [
      { path: 'look/pack.yaml', content: 'id: look\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
      {
        path: 'look/cards.yaml',
        content: `
kind: table
id: way
roll: 1d2
entries:
  - { range: 1, result: upright }
  - { range: 2, result: reversed, set: { reversed: true } }
---
kind: deck
id: arcana
face: { ink: black, turned: { reversed: true } }
cards:
  - { id: fool, result: 'The Fool, {{result}}', table: table.way, face: { image: look/fool.webp } }
---
kind: generator
id: spread
fields:
  heart: { deck: deck.arcana, shuffle: true, at: [1, 1] }
  across: { deck: deck.arcana, shuffle: true, at: [1, 1], across: true }
  later: { deck: deck.arcana, shuffle: true }
`,
      },
    ]
    const { registry: look, diagnostics } = loadPacks(files)
    expect(diagnostics).toEqual([])
    const draw = (way: number) =>
      createOracleEngine({ registry: look, random: faces(2, way) }).resolve('look/arcana', {})
        .resolution
    expect(draw(1).face).toEqual({ ink: 'black', image: 'look/fool.webp' })
    expect(draw(2).face).toEqual({ ink: 'black', image: 'look/fool.webp', turned: true })
    expect(draw(2).text).toBe('The Fool, reversed')
    // A spread says where each card lies; one without a place lies in a row.
    const spread = createOracleEngine({ registry: look, random: seeded(1) }).resolve(
      'look/spread',
      {},
    ).resolution
    expect(spread.children.map((c) => c.place)).toEqual([
      { at: [1, 1] },
      { at: [1, 1], across: true },
      undefined,
    ])
    // A face that isn't one is refused.
    const bad = loadPacks([
      files[0],
      {
        path: 'look/cards.yaml',
        content: 'kind: deck\nid: d\ncards:\n  - { id: a, face: { ink: pink } }\n',
      },
    ])
    expect(bad.diagnostics.map((d) => d.message).join()).toMatch(/red, black or a colour/)
  })

  it('draws the cards of a reversible deck either way up: upside down, its reversed text, `reversed` seen', () => {
    const files = (reversible: string): PackFile[] => [
      { path: 'way/pack.yaml', content: 'id: way\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
      {
        path: 'way/cards.yaml',
        content: `
kind: table
id: omen
entries:
  - { result: dark, when: { reversed: true } }
  - { result: bright, unless: { reversed: true } }
---
kind: deck
id: tarot
reversible: ${reversible}
face: { ink: black }
cards:
  - { id: sun, result: 'The Sun: joy', reversed: 'The Sun, reversed: joy delayed', set: { gift: 1 } }
  - { id: moon, result: 'The Moon ({{result}})', table: table.omen }
`,
      },
      {
        path: 'way/locales/es/cards.yaml',
        content: `tarot:\n  cards: { sun: 'El Sol: alegría' }\n  reversed: { sun: 'El Sol, invertido: alegría que tarda' }\n`,
      },
    ]
    const { registry: way, diagnostics } = loadPacks(files('true'))
    expect(diagnostics).toEqual([])
    const engine = createOracleEngine({ registry: way, random: seeded('either way') })
    const drawn = Array.from({ length: 40 }, () => engine.resolve('way/tarot', {}).resolution)
    const sun = drawn.filter((d) => d.value.card === 'sun')
    const moon = drawn.filter((d) => d.value.card === 'moon')
    for (const d of sun) {
      expect(d.text).toBe(d.value.reversed ? 'The Sun, reversed: joy delayed' : 'The Sun: joy')
      expect(d.face).toEqual(d.value.reversed ? { ink: 'black', turned: true } : { ink: 'black' })
      expect(d.value.gift).toBe(1)
    }
    // What the card leads to sees which way up it came (a table's condition); without a
    // reversed text of its own, a card reads its usual one.
    for (const d of moon)
      expect(d.text).toBe(d.value.reversed ? 'The Moon (dark)' : 'The Moon (bright)')
    expect(new Set(drawn.map((d) => d.value.reversed))).toEqual(new Set([true, false]))
    // Translated, the reversed text has its own overlay.
    const es = createOracleEngine({ registry: way, random: seeded('either way') })
    const spanish = Array.from(
      { length: 40 },
      () => es.resolve('way/tarot', {}, undefined, { locale: 'es' }).resolution,
    ).filter((d) => d.value.card === 'sun')
    expect(new Set(spanish.map((d) => d.text))).toEqual(
      new Set(['El Sol: alegría', 'El Sol, invertido: alegría que tarda']),
    )
    // The chance is the deck's: never, always.
    const never = createOracleEngine({
      registry: loadPacks(files('{ chance: 0 }')).registry,
      random: seeded(1),
    })
    expect(never.resolve('way/tarot', {}).resolution.value.reversed).toBe(false)
    const always = createOracleEngine({
      registry: loadPacks(files('{ chance: 1 }')).registry,
      random: seeded(1),
    })
    expect(always.resolve('way/tarot', {}).resolution.value.reversed).toBe(true)
    // A deck that isn't reversible says nothing of it, and its cards may not have a reversed text.
    const plain = loadPacks([
      files('true')[0],
      { path: 'way/cards.yaml', content: 'kind: deck\nid: d\ncards:\n  - { id: a }\n' },
    ]).registry
    const once = createOracleEngine({ registry: plain, random: seeded(1) }).resolve('way/d', {})
    expect(once.resolution.value).not.toHaveProperty('reversed')
    expect(
      loadPacks(files('false'))
        .diagnostics.map((d) => d.message)
        .join(),
    ).toMatch(/only a reversible deck/)
  })

  it("draws the player's own card when they draw it, which way up they say", () => {
    const { registry: own } = loadPacks([
      { path: 'own/pack.yaml', content: 'id: own\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
      {
        path: 'own/cards.yaml',
        content: `
kind: deck
id: fates
reversible: true
cards:
  - { id: sun, result: 'The Sun', reversed: 'The Sun, reversed', count: 2 }
  - { id: moon, result: 'The Moon ({{result}})', table: table.way }
---
kind: table
id: way
entries:
  - { result: dark, when: { reversed: true } }
  - { result: bright, unless: { reversed: true } }
`,
      },
    ])
    const asked: unknown[] = []
    const engine = createOracleEngine({ registry: own, random: seeded('mine') })
    const first = engine.draw(
      'own/fates',
      emptyState(),
      {},
      {
        yoursCard: (draw) => {
          asked.push(draw)
          return { card: 'moon', reversed: true }
        },
      },
    )
    // What it asked: every card the pile may give, each once with how many, as they read.
    expect(asked).toEqual([
      {
        deck: 'own/fates',
        cards: [
          { key: 'sun', count: 2, text: 'The Sun' },
          { key: 'moon', count: 1, text: 'The Moon (…)' },
        ],
        reversible: 0.5,
      },
    ])
    expect(first.resolution.value).toMatchObject({ card: 'moon', reversed: true })
    expect(first.resolution.text).toBe('The Moon (dark)')
    // The card is gone from the pile: the next draw can't give it.
    const next = engine.draw(
      'own/fates',
      first.state,
      {},
      {
        yoursCard: (draw) => {
          expect(draw.cards.map((c) => c.key)).toEqual(['sun'])
          return { card: 'sun', reversed: false }
        },
      },
    )
    expect(next.resolution.text).toBe('The Sun')
    // Nothing said: the engine draws it.
    expect(
      engine.draw('own/fates', next.state, {}, { yoursCard: () => undefined }).resolution.value
        .card,
    ).toBe('sun')
  })

  describe('drawn by a generator', () => {
    const files: PackFile[] = [
      { path: 'cards/pack.yaml', content: 'id: cards\nversion: 0.1.0\nlocale: en\nlicense: MIT\n' },
      {
        path: 'cards/cards.yaml',
        content: `
kind: deck
id: three
cards:
  - { id: a, result: Ace, set: { suit: spades }, effects: { party.stats.luck: 1 } }
  - { id: b, result: Bee, set: { suit: hearts }, effects: { party.stats.luck: 1 } }
  - { id: c, result: Sea, set: { suit: clubs }, effects: { party.stats.luck: 1 } }
---
kind: generator
id: hand
fields:
  first: { deck: deck.three, shuffle: true }
  second: { deck: deck.three }
template: '{{first}} and {{second}} ({{first.suit}})'
---
kind: generator
id: next
fields:
  card: { deck: deck.three }
`,
      },
    ]
    const cards = loadPacks(files)

    it('never repeats a card in a hand, however often it is dealt', () => {
      const engine = createOracleEngine({ registry: cards.registry, random: seeded(3) })
      let state = emptyState()
      for (let i = 0; i < 20; i++) {
        const outcome = engine.resolve('cards/hand', {}, state)
        state = outcome.state
        const [first, second] = outcome.resolution.children.map((c) => c.entry)
        expect(first).not.toBe(second)
        expect(state.decks['cards/three'].draw).toHaveLength(1)
      }
    })

    it('reads a card by its field, and adds up the effects', () => {
      const engine = createOracleEngine({ registry: cards.registry, random: seeded(3) })
      const { resolution } = engine.resolve('cards/hand', {})
      expect(resolution.text).toMatch(/^\w+ and \w+ \((spades|hearts|clubs)\)$/)
      expect(resolution.value.effects).toEqual({ 'party.stats.luck': 2 })
    })

    it('leaves the deck as it is without shuffle', () => {
      const engine = createOracleEngine({ registry: cards.registry, random: seeded(3) })
      const first = engine.resolve('cards/next', {})
      const second = engine.resolve('cards/next', {}, first.state)
      expect(second.state.decks['cards/three'].discard).toHaveLength(2)
    })

    it('refuses what is no deck, and a shuffle without one', () => {
      const broken = (fields: string) =>
        loadPacks([
          files[0],
          { path: 'cards/g.yaml', content: `kind: generator\nid: g\nfields:\n  ${fields}\n` },
          { path: 'cards/t.yaml', content: 'kind: table\nid: t\nentries: [{ result: x }]\n' },
        ]).diagnostics.map(formatDiagnostic)
      expect(broken('a: { deck: table.t }').join()).toContain('is not a deck')
      expect(broken('a: { table: table.t, shuffle: true }').join()).toContain(
        'only a field that draws from a deck can shuffle it',
      )
    })
  })

  it('draws without replacement and reshuffles when empty', () => {
    const engine = createOracleEngine({ registry, random: seeded(5) })
    let state = emptyState()
    const drawn: string[] = []
    for (let i = 0; i < 3; i++) {
      const outcome = engine.draw('test/events', state)
      drawn.push(outcome.resolution.entry!)
      state = outcome.state
    }
    expect(drawn.sort()).toEqual(['ambush', 'storm', 'storm'])
    expect(state.decks['test/events']).toEqual({ draw: [], discard: expect.any(Array) })
    const fourth = engine.draw('test/events', state)
    expect(fourth.state.decks['test/events'].draw).toHaveLength(2)
  })

  it('reports an empty manual deck until shuffled', () => {
    const engine = createOracleEngine({ registry, random: seeded(5) })
    const first = engine.draw('test/one-shot')
    expect(first.resolution.text).toBe('Única')
    const second = engine.draw('test/one-shot', first.state)
    expect(second.resolution.value).toEqual({ empty: true })
    const shuffled = engine.shuffle('test/one-shot', second.state)
    expect(engine.draw('test/one-shot', shuffled).resolution.text).toBe('Única')
  })

  it('keeps working after the deck is edited', () => {
    const engine = createOracleEngine({ registry, random: seeded(5) })
    // Saved piles mention a card that no longer exists and lack the ambush card.
    const state: OracleState = {
      ...emptyState(),
      decks: { 'test/events': { draw: ['gone', 'storm'], discard: ['storm'] } },
    }
    const drawn: string[] = []
    let current = state
    for (let i = 0; i < 2; i++) {
      const outcome = engine.draw('test/events', current)
      drawn.push(outcome.resolution.entry!)
      current = outcome.state
    }
    expect(drawn.sort()).toEqual(['ambush', 'storm'])
    expect(current.decks['test/events'].draw).toEqual([])
    expect(current.decks['test/events'].discard.sort()).toEqual(['ambush', 'storm', 'storm'])
  })

  it('refuses to draw from something that is not a deck', () => {
    const engine = createOracleEngine({ registry, random: seeded(5) })
    expect(() => engine.draw('test/encounters')).toThrow(OracleError)
  })
})

describe('localization', () => {
  const { registry } = load()

  it('uses translations and falls back to the base locale per string', () => {
    const engine = createOracleEngine({ registry, random: faces(6, 1, 3, 4), locale: 'en' })
    expect(engine.resolve('test/encounters').resolution.text).toBe('7 wolves')

    const crypt = createOracleEngine({ registry, random: sequence([4.5 / 6, 0.75]), locale: 'en' })
    expect(crypt.resolve('test/encounters').resolution.text).toBe('Cripta') // no translation for crypt

    const gen = createOracleEngine({ registry, random: faces(6, 5, 3, 4, 4), locale: 'en' })
    expect(gen.resolve('test/encounter-check', { pre: 1 }).resolution.text).toBe(
      'Traders [Neutral]',
    )
  })

  it('can switch locale per call', () => {
    const engine = createOracleEngine({ registry, random: faces(6, 3, 3), locale: 'en' })
    expect(engine.resolve('test/encounters').resolution.text).toBe('Traders')
    expect(engine.resolve('test/encounters', {}, undefined, { locale: 'es' }).resolution.text).toBe(
      'Mercaderes',
    )
  })
})

describe('references', () => {
  const pack = (body: string) =>
    loadPacks([
      { path: 'r/pack.yaml', content: 'id: r\nversion: 0.1.0\nlocale: en\n' },
      { path: 'r/t.yaml', content: body },
    ]).diagnostics.map((d) => [d.at, d.message])
  const defs = `
kind: table
id: ruins
entries: [{ result: A ruin }]
---
kind: generator
id: npc
fields: { name: { value: Ann } }
`

  it('say the kind of what they name, and the pack goes first', () => {
    const { registry, diagnostics } = loadPacks([
      ...core,
      ...test,
      {
        path: 'test/more.yaml',
        content: `kind: table\nid: more\nentries:\n  - { table: core/table.weather }\n`,
      },
    ])
    expect(diagnostics.filter((d) => d.severity === 'error')).toEqual([])
    const more = registry.definitions.get('test/more')
    expect(more?.kind === 'table' && more.entries[0].ref?.target).toBe('core/weather')
    expect(parseRef('core/table.weather')).toEqual({ pack: 'core', kind: 'table', id: 'weather' })
    expect(parseRef('weather')).toBeUndefined()
    expect(writeRef('roll-modes', 'advantage')).toBe('roll-modes.advantage')
  })

  it('without their kind, or with the wrong one, say what was meant', () => {
    expect(
      pack(`${defs}
---
kind: table
id: t
entries:
  - { table: ruins }
  - { table: generator.ruins }
  - { generator: table.npc }
  - { table: core/ruins }
  - { table: 'ruins-{{x}}' }
`),
    ).toEqual([
      ['t.entries[0]', `"ruins" doesn't say what it names: write table.ruins`],
      ['t.entries[1]', `"generator.ruins" is a table: write table.ruins`],
      ['t.entries[2]', `"table.npc" is a generator: write generator.npc`],
      [
        't.entries[3]',
        `Unknown table "core/ruins": a reference says what it names (core/table.ruins)`,
      ],
      ['t.entries[4]', expect.stringContaining('write its kind first (table.ruins-{{x}})')],
    ])
  })
})

describe('safety', () => {
  it('stops runaway recursion with maxDepth', () => {
    const { registry } = loadPacks([
      { path: 'r/pack.yaml', content: 'id: r\nversion: 0.1.0\nlocale: en\n' },
      { path: 'r/t.yaml', content: "kind: table\nid: self\nentries:\n  - { table: '{{next}}' }\n" },
    ])
    const engine = createOracleEngine({ registry, random: seeded(1), maxDepth: 5 })
    expect(() => engine.resolve('r/self', { next: 'table.self' })).toThrow(/Maximum depth/)
  })

  it('treats templates as data, never code', () => {
    const { registry } = loadPacks([
      { path: 'x/pack.yaml', content: 'id: x\nversion: 0.1.0\nlocale: en\n' },
      {
        path: 'x/t.yaml',
        content:
          "kind: table\nid: t\nentries:\n  - { result: '{{constructor.constructor}}{{alert(1)}}' }\n",
      },
    ])
    const engine = createOracleEngine({ registry, random: seeded(1) })
    expect(engine.resolve('x/t').resolution.text).toBe('')
  })
})

describe('oracle input labels', () => {
  const pack: PackFile[] = [
    { path: 'lab/pack.yaml', content: 'id: lab\nversion: 0.1.0\nlocale: en\n' },
    {
      path: 'lab/oracles.yaml',
      content: `
kind: oracle
id: mood
inputs:
  attitude:
    label: Attitude
    options: [hostile, friendly]
    labels: { hostile: Hostile, ghost: Nobody }
variants:
  hostile: { entries: [{ id: a, weight: 1, result: Attacks }] }
  friendly: { entries: [{ id: a, weight: 1, result: Helps }] }
`,
    },
    {
      path: 'lab/locales/es/oracles.yaml',
      content: `
mood:
  inputs:
    attitude: { label: Actitud, labels: { hostile: Hostil } }
`,
    },
  ]

  it('keeps labels, translates them and warns about unknown options', () => {
    const { registry, diagnostics } = loadPacks(pack)
    const def = registry.definitions.get('lab/mood')
    expect(def?.kind === 'oracle' && def.inputs.attitude.label).toBe('Attitude')
    expect(registry.overlays.get('es')?.get('lab/mood')?.inputs?.attitude).toEqual({
      label: 'Actitud',
      labels: { hostile: 'Hostil' },
    })
    expect(diagnostics.map(formatDiagnostic)).toEqual([
      expect.stringContaining('Label for unknown option "ghost"'),
    ])
  })
})

describe('generator field translations', () => {
  const pack: PackFile[] = [
    { path: 'g/pack.yaml', content: 'id: g\nversion: 0.1.0\nlocale: en\n' },
    {
      path: 'g/gen.yaml',
      content: `
kind: generator
id: ruin
fields:
  danger: { roll: 1d6 }
  rating: { value: 'danger {{danger}}' }
  level: { value: 3 }
template: '{{rating}}, level {{level}}'
`,
    },
    {
      path: 'g/locales/es/gen.yaml',
      content: `
ruin:
  template: '{{rating}}, nivel {{level}}'
  fields: { rating: 'peligro {{danger}}', level: tres, ghost: nadie }
`,
    },
  ]

  it('translates text values, falls back to the base and warns about the rest', () => {
    const { registry, diagnostics } = loadPacks(pack)
    const roll = (locale: string) =>
      createOracleEngine({ registry, random: faces(6, 4), locale }).resolve('g/ruin').resolution
        .text
    expect(roll('es')).toBe('peligro 4, nivel 3')
    expect(roll('en')).toBe('danger 4, level 3')
    expect(diagnostics.map(formatDiagnostic)).toEqual([
      expect.stringContaining('"level" of "ruin"'),
      expect.stringContaining('"ghost" of "ruin"'),
    ])
  })
})

describe('roll modes', () => {
  const pack = (body: string) =>
    loadPacks([
      { path: 'm/pack.yaml', content: 'id: m\nversion: 0.1.0\nlocale: en\n' },
      { path: 'm/t.yaml', content: body },
    ])
  const modes = `
kind: roll-modes
modes:
  advantage: { name: Advantage, repeat: 2, keep: highest, cancels: roll-modes.disadvantage }
  disadvantage: { name: Disadvantage, repeat: 2, keep: lowest }
  steady: { name: Steady, repeat: 3, keep: middle }
`

  it('take their texts in the pack’s language: several languages in the file are an error', () => {
    const { diagnostics } = pack(`
kind: roll-modes
modes:
  bold: { name: { en: Bold, es: Audaz }, repeat: 2, keep: highest }
`)
    expect(diagnostics.map((d) => [d.severity, d.message])).toEqual([
      [
        'error',
        expect.stringContaining('roll-modes/default: modes.bold.name: write it in the pack'),
      ],
    ])
  })

  it('are declared by packs, with names, and referenced by tables', () => {
    const { registry, diagnostics } = pack(`${modes}
---
kind: table
id: t
roll: 1d6
modes: [roll-modes.advantage, roll-modes.steady, roll-modes.nope]
modeWhen: { roll-modes.disadvantage: { tired: true } }
entries: [{ range: 1-6, result: X }]
---
kind: table
id: old
roll: 1d6
advantage: true
entries: [{ range: 1-6, result: X }]
`)
    expect(diagnostics.map((d) => [d.severity, d.at, d.message])).toEqual([
      ['error', 't.modes[2]', 'Unknown roll mode "roll-modes.nope"'],
      ['warning', 'old.advantage', expect.stringContaining('no longer does anything')],
    ])
    expect(registry.rollModes.get('m/advantage')).toMatchObject({
      name: 'Advantage',
      repeat: 2,
      keep: 'highest',
      cancels: ['m/disadvantage'],
    })
    const t = registry.definitions.get('m/t')
    expect(t?.kind === 'table' && [t.modes, Object.keys(t.modeWhen)]).toEqual([
      ['m/advantage', 'm/steady'],
      ['m/disadvantage'],
    ])
  })

  it('apply by themselves on a condition, and cancelling ones drop out', () => {
    const { registry } = pack(`${modes}
---
kind: table
id: forage
roll: 1d6
modes: [roll-modes.advantage, roll-modes.disadvantage, roll-modes.steady]
modeWhen:
  roll-modes.advantage: { explorer: { gte: 1 } }
  roll-modes.disadvantage: { yesterday.lost: true }
entries: [{ range: 1-6, result: X }]
`)
    const engine = createOracleEngine({ registry, random: seeded('modes') })
    const mode = (context: Record<string, unknown>, chosen?: string) =>
      engine.resolve('m/forage', context, undefined, { mode: chosen }).resolution.mode
    expect(mode({})).toBeUndefined()
    expect(mode({ explorer: 1 })).toBe('m/advantage')
    expect(mode({ yesterday: { lost: true } })).toBe('m/disadvantage')
    expect(mode({ explorer: 1, yesterday: { lost: true } })).toBeUndefined()
    // Chosen by hand: the three rolls of "steady" keep the middle one.
    const steady = engine.resolve('m/forage', {}, undefined, { mode: 'm/steady' }).resolution
    expect(steady.rolls[0].discarded).toHaveLength(2)
    // Chosen advantage and automatic disadvantage cancel out.
    expect(mode({ yesterday: { lost: true } }, 'm/advantage')).toBeUndefined()
  })

  it('apply by themselves unless a condition holds', () => {
    const { registry, diagnostics } = pack(`${modes}
---
kind: table
id: cursed
roll: 1d6
modeUnless: { roll-modes.disadvantage: { blessed: true } }
modeWhen: { roll-modes.steady: { calm: true } }
entries: [{ range: 1-6, result: X }]
---
kind: table
id: night
roll: 1d6
modeWhen: { roll-modes.disadvantage: { timeOfDay: night } }
modeUnless: { roll-modes.disadvantage: { tags: lit }, roll-modes.nope: { x: 1 } }
entries: [{ range: 1-6, result: X }]
`)
    expect(diagnostics.map((d) => [d.at, d.message])).toEqual([
      ['night.modeUnless.roll-modes.nope', 'Unknown roll mode "roll-modes.nope"'],
    ])
    const engine = createOracleEngine({ registry, random: seeded('unless') })
    const mode = (id: string, context: Record<string, unknown>) =>
      engine.resolve(id, context).resolution.mode
    // Only in modeUnless: always, but when the condition holds.
    expect(mode('m/cursed', {})).toBe('m/disadvantage')
    expect(mode('m/cursed', { blessed: true })).toBeUndefined()
    expect(mode('m/cursed', { blessed: true, calm: true })).toBe('m/steady')
    // In both: when the first holds and the second doesn't.
    expect(mode('m/night', {})).toBeUndefined()
    expect(mode('m/night', { timeOfDay: 'night' })).toBe('m/disadvantage')
    expect(mode('m/night', { timeOfDay: 'night', tags: ['lit'] })).toBeUndefined()
  })

  it('apply to every roll of whoever rolls when their own condition holds', () => {
    const { registry, diagnostics } = pack(`
kind: roll-modes
modes:
  advantage: { repeat: 2, keep: highest, cancels: roll-modes.disadvantage }
  disadvantage:
    repeat: 2
    keep: lowest
    when: { roller.values.weary: { gte: 3 } }
    unless: { any: [{ roller.conditions: rested }, { rolled.tags: luck }] }
---
kind: table
id: climb
roll: 1d6
tags: [rules]
modeWhen: { roll-modes.advantage: { roller.values.rope: 1 } }
entries: [{ range: 1-6, result: X }]
---
kind: table
id: resist
roll: 1d6
by: '{{who}}'
entries: [{ range: 1-6, result: X }]
---
kind: generator
id: duel
fields:
  mine: { roll: 1d6 }
  theirs: { roll: 1d6, by: '{{foe}}' }
`)
    expect(diagnostics).toEqual([])
    const broken = pack(`
kind: roll-modes
modes: { broken: { repeat: 2, keep: lowest, when: { a: { nope: 1 } } } }
`)
    expect(broken.diagnostics.map((d) => d.at)).toEqual(['roll-modes.broken.when'])
    const engine = createOracleEngine({ registry, random: seeded('every') })
    const mode = (context: Record<string, unknown>) =>
      engine.resolve('m/climb', context).resolution.mode
    const weary = { values: { weary: 3 }, conditions: [] }
    // No one rolling (the Oracle by hand): nobody's to apply it to.
    expect(mode({})).toBeUndefined()
    expect(mode({ acting: { values: { weary: 2 }, conditions: [] } })).toBeUndefined()
    expect(mode({ acting: weary })).toBe('m/disadvantage')
    expect(mode({ acting: { ...weary, conditions: ['rested'] } })).toBeUndefined()
    // A table's own Advantage and every roll's Disadvantage cancel out.
    expect(mode({ acting: { ...weary, values: { weary: 3, rope: 1 } } })).toBeUndefined()
    expect(mode({ acting: { values: { rope: 1 }, conditions: [] } })).toBe('m/advantage')
    // What's rolled is read too: not on a table of luck.
    const lucky = pack(`
kind: roll-modes
modes: { worse: { repeat: 2, keep: lowest, unless: { rolled.tags: luck } } }
---
kind: table
id: fate
tags: [luck]
roll: 1d6
entries: [{ range: 1-6, result: X }]
---
kind: table
id: blow
roll: 1d6
modeWhen: { roll-modes.worse: { rolled.id: table.blow, rolled.pack: m } }
entries: [{ range: 1-6, result: X }]
`)
    const luck = createOracleEngine({ registry: lucky.registry, random: seeded('luck') })
    expect(luck.resolve('m/fate', { acting: weary }).resolution.mode).toBeUndefined()
    expect(luck.resolve('m/blow', { acting: weary }).resolution.mode).toBe('m/worse')
    // A field that says whose roll it is reads them, not who's acting.
    const duel = (acting: unknown, foe: unknown) =>
      engine
        .resolve('m/duel', { acting, foe: 'troll', characters: { troll: foe } })
        .resolution.rolls.map((r) => r.discarded?.length ?? 0)
    // Rolled twice (Disadvantage), one kept: the roll of whoever's weary.
    expect(duel(weary, { values: {}, conditions: [] })).toEqual([1, 0])
    expect(duel({ values: {}, conditions: [] }, weary)).toEqual([0, 1])
    // A table that says whose roll it is, too.
    const resist = (who: string) =>
      engine.resolve('m/resist', { acting: {}, who, characters: { troll: weary, elf: {} } })
        .resolution.mode
    expect([resist('troll'), resist('elf')]).toEqual(['m/disadvantage', undefined])
  })
})

describe('YAML syntax errors', () => {
  it('carry the line where they are', () => {
    const { diagnostics } = loadPacks([
      { path: 'bad/pack.yaml', content: 'id: bad\nversion: 0.1.0\nlocale: en\n' },
      {
        path: 'bad/t.yaml',
        content: 'kind: table\nid: t\nentries:\n  - { result: A }\n  - { result: B\n',
      },
    ])
    expect(diagnostics.length).toBeGreaterThan(0)
    expect(diagnostics[0]).toMatchObject({ file: 'bad/t.yaml' })
    expect(diagnostics[0].line).toBe(5)
    expect(diagnostics[0].message).not.toContain('\n')
  })
})

describe('translations of definitions that are not tables', () => {
  it('fold into them as texts in several languages, keyed by kind/id', () => {
    const { registry, diagnostics } = loadPacks([
      { path: 'sys/pack.yaml', content: 'id: sys\nversion: 0.1.0\nlocale: en\n' },
      {
        path: 'sys/rules.yaml',
        content: `kind: calendar
id: reckoning
name: The reckoning
months:
  - { id: thaw, name: Thaw, days: 30 }
  - { id: sun, name: Sun, days: 30 }
---
kind: travel-rules
id: default
actions:
  forage: { name: Forage, nothing: 'nothing on {terrain}' }
checks:
  - { event: FORAGE, name: Foraging, at: actions.forage }
`,
      },
      {
        path: 'sys/locales/es/rules.yaml',
        content: `calendar/reckoning:
  name: El cómputo
  months: { thaw: Deshielo, sun: { name: Sol }, ghost: Nada }
travel-rules/default:
  actions:
    forage: { name: Buscar comida, nothing: 'nada en {terrain}' }
  checks:
    FORAGE: { name: Buscar comida }
tables-are-still-here: { name: X }
calendar/nope: { name: Y }
`,
      },
    ])
    const extras = registry.extras.get('sys')!
    const calendar = extras.find((e) => e.kind === 'calendar')!.data
    expect(calendar.name).toEqual({ en: 'The reckoning', es: 'El cómputo' })
    expect(calendar.months).toEqual([
      { id: 'thaw', name: { en: 'Thaw', es: 'Deshielo' }, days: 30 },
      { id: 'sun', name: { en: 'Sun', es: 'Sol' }, days: 30 },
    ])
    const rules = extras.find((e) => e.kind === 'travel-rules')!.data as {
      actions: Record<string, unknown>
      checks: unknown[]
    }
    expect(rules.actions.forage).toEqual({
      name: { en: 'Forage', es: 'Buscar comida' },
      nothing: { en: 'nothing on {terrain}', es: 'nada en {terrain}' },
    })
    expect(rules.checks[0]).toMatchObject({ name: { en: 'Foraging', es: 'Buscar comida' } })
    expect(diagnostics.map((d) => d.message)).toEqual([
      'Translation of "calendar/reckoning" for something it doesn\'t have: months.ghost',
      'Translation for unknown definition "calendar/nope"',
      'Translation for unknown definition "tables-are-still-here"',
    ])
  })
})

describe('effects', () => {
  it('fill in their templates and add up with the tables they roll', () => {
    const { registry, diagnostics } = loadPacks([
      { path: 'fx/pack.yaml', content: 'id: fx\nversion: 0.1.0\nlocale: en\n' },
      {
        path: 'fx/t.yaml',
        content: `kind: table
id: forage
entries:
  - { result: 'Game: {{result}}', table: table.hunt, effects: { party.resources.food: '{{1d1+1}}', party.stats.morale: 1 } }
---
kind: table
id: hunt
entries:
  - { result: a deer, effects: { party.resources.food: 1, party.stats.fatigue: '=0' } }
---
kind: deck
id: omens
cards: [{ id: cache, result: A cache, effects: { party.resources.food: 2 } }]
`,
      },
    ])
    expect(diagnostics).toEqual([])
    const engine = createOracleEngine({ registry, random: seeded('fx') })
    expect(engine.resolve('fx/forage').resolution.value.effects).toEqual({
      'party.resources.food': 3,
      'party.stats.fatigue': '=0',
      'party.stats.morale': 1,
    })
    expect(engine.draw('fx/omens').resolution.value.effects).toEqual({
      'party.resources.food': 2,
    })
  })
})

describe('names the host fills in after the roll (hostReads)', () => {
  it('an entry setting one leaves its effects as written; the others are read as always', () => {
    const { registry, diagnostics } = loadPacks([
      { path: 'h/pack.yaml', content: 'id: h\nversion: 0.1.0\nlocale: en\n' },
      {
        path: 'h/t.yaml',
        content: `kind: table
id: sweep
entries:
  - { result: All of you, set: { target: party.members.all }, effects: { 'characters[target].values.health': '-{{1d4}}', party.stats.dread: '{{1d1}}' } }
---
kind: table
id: blow
entries:
  - { result: A blow, effects: { party.stats.health: '-{{1d1}}' } }
`,
      },
    ])
    expect(diagnostics).toEqual([])
    const engine = createOracleEngine({ registry, random: seeded('h') })
    expect(
      engine.resolve('h/sweep', {}, undefined, { hostReads: ['target'] }).resolution.value,
    ).toEqual({
      target: 'party.members.all',
      effects: { 'characters[target].values.health': '-{{1d4}}', 'party.stats.dread': '{{1d1}}' },
    })
    expect(
      engine.resolve('h/blow', {}, undefined, { hostReads: ['target'] }).resolution.value.effects,
    ).toEqual({
      'party.stats.health': '-1',
    })
    // Without it (the Oracle alone), read as always.
    expect(engine.resolve('h/sweep').resolution.value.effects).toMatchObject({
      'party.stats.dread': 1,
    })
  })
})

describe('a generator’s tables reach the host as a table’s do', () => {
  it('their set values, their effects added up and a pause; its own fields win', () => {
    const { registry, diagnostics } = loadPacks([
      { path: 'g/pack.yaml', content: 'id: g\nversion: 0.1.0\nlocale: en\n' },
      {
        path: 'g/t.yaml',
        content: `
kind: table
id: loot
entries:
  - { result: A map, set: { mapped: true, site: lost }, effects: { party.stats.morale: 1 } }
---
kind: table
id: guard
entries:
  - { result: Wolves, pause: true, effects: { party.stats.morale: 1, party.resources.food: -1 } }
---
kind: generator
id: delve
fields:
  site: { value: barrow }
  loot: { table: table.loot }
  guard: { table: table.guard }
template: '{{site}}: {{loot}}, {{guard}}'
`,
      },
    ])
    expect(diagnostics).toEqual([])
    const { resolution } = createOracleEngine({ registry, random: seeded('g') }).resolve('g/delve')
    expect(resolution.text).toBe('barrow: A map, Wolves')
    expect(resolution.value).toMatchObject({
      mapped: true,
      site: 'barrow',
      pause: true,
      effects: { 'party.stats.morale': 2, 'party.resources.food': -1 },
    })
  })
})

describe('a result says whether it’s an important moment (notable)', () => {
  it('an entry’s or a card’s word comes up in the result, its own over what it rolled', () => {
    const { registry, diagnostics } = loadPacks([
      { path: 'n/pack.yaml', content: 'id: n\nversion: 0.1.0\nlocale: en\n' },
      {
        path: 'n/t.yaml',
        content: `
kind: table
id: sign
entries:
  - { result: A dragon overhead, notable: true }
---
kind: table
id: quiet
entries:
  - { result: Only the wind, table: table.sign, notable: false }
---
kind: table
id: plain
entries:
  - { result: Rain }
---
kind: deck
id: omens
cards:
  - { id: comet, result: A comet, notable: true }
`,
      },
    ])
    expect(diagnostics).toEqual([])
    const oracle = createOracleEngine({ registry, random: seeded('n') })
    expect(oracle.resolve('n/sign').resolution.value.notable).toBe(true)
    expect(oracle.resolve('n/quiet').resolution.value.notable).toBe(false)
    expect(oracle.resolve('n/plain').resolution.value).not.toHaveProperty('notable')
    expect(oracle.resolve('n/omens').resolution.value.notable).toBe(true)
  })
})

describe('styled texts ([text]{red})', () => {
  it('reach the result as written, and a style there isn’t is warned about', () => {
    const { registry, diagnostics } = loadPacks([
      { path: 's/pack.yaml', content: 'id: s\nversion: 0.1.0\nlocale: en\n' },
      {
        path: 's/t.yaml',
        content: `kind: table
id: t
roll: 1d2
entries:
  - { range: 1, result: '[{{2}} wolves]{red underline}' }
  - { range: 2, result: '[Calm]{crimson}' }
`,
      },
      {
        path: 's/locales/es/t.yaml',
        content: `t:\n  name: '[Lobos]{bold}'\n`,
      },
    ])
    expect(diagnostics.map((d) => [d.severity, d.file, d.message])).toEqual([
      ['warning', 's/t.yaml', expect.stringContaining('Unknown style "crimson"')],
      ['warning', 's/locales/es/t.yaml', expect.stringContaining('Unknown style "bold"')],
    ])
    const engine = createOracleEngine({ registry, random: faces(2, 1) })
    expect(engine.resolve('s/t').resolution.text).toBe('[2 wolves]{red underline}')
  })
})
