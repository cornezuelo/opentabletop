import { describe, expect, it } from 'vitest'
import { cellCenter } from '@open-tabletop/hex'
import { createMap, mapWalls, mapWorld } from '@open-tabletop/map'
import { createTravelEngine, initialTravelState } from '@open-tabletop/travel-engine'
import { coreSystem } from '../../../../../packages/session/src/core.testing'
import { editor } from '../store/editor.svelte'
import { currentTool, grabsToken, type PointerInfo } from './tools'
import { setNameHitTest, setTokenHitTest } from '../render/hitTest'

const press = (more: Partial<PointerInfo> = {}): PointerInfo => ({
  button: 0,
  alt: false,
  ctrl: false,
  shift: false,
  world: { x: 0, y: 0 },
  pickRadius: 1,
  ...more,
})

describe('painting a dungeon', () => {
  it('Shift+drag paints a rectangle of floor, one step of the history', () => {
    const map = createMap()
    map.grid = { ...map.grid, kind: 'square' }
    map.terrains = [{ id: 'stone', color: '#888888', floor: true }]
    editor.load(map)
    editor.tool = 'terrain'
    editor.terrainMode = 'brush'
    editor.terrainId = 'stone'
    const tool = currentTool()
    tool.down({ col: 1, row: 1 }, press({ shift: true }))
    tool.move({ col: 3, row: 2 }, press({ shift: true }))
    tool.up()
    const painted = Object.keys(editor.map.hexes).filter(
      (k) => editor.map.hexes[k as `${number},${number}`].terrain,
    )
    expect(painted.sort()).toEqual(['1,1', '1,2', '2,1', '2,2', '3,1', '3,2'])
    expect(editor.paintFrom).toBeNull()
    editor.undo()
    expect(Object.values(editor.map.hexes).some((h) => h.terrain)).toBe(false)
  })

  it('walls stand round the floor and between rooms; a door opens one', () => {
    const map = createMap()
    map.grid = { ...map.grid, kind: 'square' }
    map.terrains = [
      { id: 'stone', color: '#888888', floor: true },
      { id: 'grass', color: '#33aa33' },
    ]
    map.regions = [
      { id: 'hallroom01', name: 'Hall', color: '#000000', onePlace: true },
      { id: 'cellroom01', name: 'Cell', color: '#000000', onePlace: true },
    ]
    for (const key of ['1,1', '2,1'] as const)
      map.hexes[key] = { terrain: 'stone', region: 'hallroom01' }
    map.hexes['3,1'] = { terrain: 'stone', region: 'cellroom01' }
    map.hexes['1,2'] = { terrain: 'stone' }
    map.hexes['0,1'] = { terrain: 'grass' }
    const walls = mapWalls(map)
    expect(walls.between('1,1', '0,1')).toBe(true) // floor and the ground outside
    expect(walls.between('1,1', '2,1')).toBe(false) // one room
    expect(walls.between('2,1', '3,1')).toBe(true) // two rooms
    expect(walls.between('1,1', '1,2')).toBe(false) // a corridor joins a room openly
    expect(mapWorld(map).neighbors('area:hallroom01')).not.toContain('3,1')
    map.connections = [{ id: 'door000001', between: ['2,1', '3,1'], kind: 'door' }]
    expect(mapWalls(map).between('2,1', '3,1')).toBe(false)
    const world = mapWorld(map)
    // Next to the hall, the cell's cell through the door, and the corridor.
    expect(world.neighbors('area:hallroom01')).toEqual(expect.arrayContaining(['3,1', '1,2']))
    expect(world.placeOf?.('3,1')).toBe('area:cellroom01')
    expect(world.connections('area:hallroom01', 'area:cellroom01')).toEqual(['door'])
    expect(world.placeOf?.('2,1')).toBe('area:hallroom01')
    expect(world.place('area:hallroom01')).toMatchObject({ name: 'Hall', floor: true })
  })

  it('a new dungeon is squares of floors and rock, walked with the Generic rules round its walls', () => {
    const map = createMap('Crypt', { template: 'dungeon' })
    expect(map.grid.kind).toBe('square')
    expect(map.scale.cellKm).toBe(0.003)
    expect(map.terrains.filter((t) => t.floor).map((t) => t.id)).toEqual([
      'stone-floor',
      'cave-floor',
      'rubble',
      'pool',
    ])
    // Two rooms joined by a corridor that bends: row 1 and row 3, the corridor down column 4.
    for (const key of ['1,1', '2,1', '3,1', '4,1', '4,2', '4,3', '3,3', '2,3', '1,3'] as const)
      map.hexes[key] = { terrain: 'stone-floor' }
    const { rules, calendar } = coreSystem()
    const world = mapWorld(map, rules.travel.cellKm)
    const engine = createTravelEngine({ world, rules, calendar })
    const at = initialTravelState({ location: '1,1', mode: 'foot', time: calendar!.at(1, '06:00') })
    // Rock between the rows: the way goes round by the corridor, never across the wall.
    expect(engine.plan(at, '1,3')).toEqual([
      '1,1',
      '2,1',
      '3,1',
      '4,1',
      '4,2',
      '4,3',
      '3,3',
      '2,3',
      '1,3',
    ])
  })
})

describe('walls drawn by hand', () => {
  /** A map of squares 10 wide: a cell's centre and the middle of its east side. */
  const squares = () => {
    const map = createMap()
    map.grid = { ...map.grid, kind: 'square', hexSize: 10 }
    editor.load(map)
    editor.tool = 'wall'
  }
  const centre = (col: number, row: number) =>
    cellCenter({ col, row }, editor.map.grid, editor.map.grid.hexSize)

  it('a click walls the nearest side, a drag the sides it runs along, a right click takes one off', () => {
    squares()
    const tool = currentTool()
    const at = (col: number, row: number, dx: number, dy: number) =>
      press({ world: { x: centre(col, row).x + dx, y: centre(col, row).y + dy } })
    // Near the east side of 2,2: a wall between it and 3,2.
    tool.down({ col: 2, row: 2 }, at(2, 2, 8, 1))
    tool.up()
    expect(editor.map.walls).toEqual([['2,2', '3,2']])
    // Trips no longer step across it, on a map with no floor at all.
    const world = mapWorld(editor.map, 1)
    expect(world.neighbors('2,2')).not.toContain('3,2')
    expect(mapWalls(editor.map).drawn('3,2', '2,2')).toBe(true)
    // A drag along the south sides of 4,4 and 5,4: two walls, one undo step.
    tool.down({ col: 4, row: 4 }, at(4, 4, 0, 9))
    tool.move({ col: 5, row: 4 }, at(5, 4, 0, 9))
    // Through a cell's middle, far from any side: nothing.
    tool.move({ col: 6, row: 4 }, at(6, 4, 0, 0))
    tool.up()
    expect(editor.map.walls).toEqual([
      ['2,2', '3,2'],
      ['4,4', '4,5'],
      ['5,4', '5,5'],
    ])
    editor.undo()
    expect(editor.map.walls).toHaveLength(1)
    editor.redo()
    // A right click near the same side, from the other cell, takes it off.
    tool.down({ col: 3, row: 2 }, { ...at(3, 2, -8, 0), button: 2 })
    tool.up()
    expect(editor.map.walls).toHaveLength(2)
    // A side on the map's edge takes no wall; a locked layer, none at all.
    tool.down({ col: 0, row: 0 }, at(0, 0, -9, 0))
    tool.up()
    expect(editor.map.walls).toHaveLength(2)
    editor.setLayer('walls', { locked: true })
    tool.down({ col: 7, row: 7 }, at(7, 7, 9, 0))
    tool.up()
    expect(editor.map.walls).toHaveLength(2)
  })

  it('a connection drawn across a wall opens it', () => {
    squares()
    editor.map.walls = [['2,2', '3,2']]
    editor.map.connections = [{ id: 'd', between: ['2,2', '3,2'], kind: 'door' }]
    expect(mapWorld(editor.map, 1).neighbors('2,2')).toContain('3,2')
    expect(mapWalls(editor.map).between('2,2', '3,2')).toBe(false)
  })
})

describe('names moved by hand', () => {
  const at = (x: number, y: number) => press({ world: { x, y }, pickRadius: 3 })

  it('Select drags a cell name and a region name, kept where dropped; undo puts them back', () => {
    const map = createMap()
    map.regions = [{ id: 'forest0001', name: 'Old Wood', color: '#225522' }]
    map.hexes['1,1'] = { name: 'Ashford', region: 'forest0001' }
    editor.load(map)
    editor.tool = 'select'
    const hs = editor.map.grid.hexSize
    setNameHitTest(
      (world) =>
        world.x < 0
          ? { target: { kind: 'region', id: 'forest0001' }, at: world, from: { x: -10, y: 0 } }
          : { target: { kind: 'cell', key: '1,1' }, at: world, from: { x: 0, y: 0 } },
      () => {},
    )
    const tool = currentTool()
    tool.down({ col: 1, row: 1 }, at(0, 0))
    tool.move({ col: 1, row: 1 }, at(hs / 2, hs))
    tool.up()
    expect(editor.map.hexes['1,1'].nameOffset).toEqual([0.5, 1])
    tool.down({ col: 0, row: 0 }, at(-10, 0))
    tool.move({ col: 0, row: 0 }, at(-10, -hs * 2))
    tool.up()
    expect(editor.map.regions[0].nameOffset).toEqual([0, -2])
    editor.undo()
    expect(editor.map.regions[0].nameOffset).toBeUndefined()
    editor.undo()
    expect(editor.map.hexes['1,1'].nameOffset).toBeUndefined()
  })

  it('Select picks a token over its cell, and a second click goes down to the cell', () => {
    const map = createMap()
    map.tokens = [{ id: 'hero', name: 'Hero', kind: 'pc', hex: '2,3', iconId: '' }] as never
    editor.load(map)
    editor.tool = 'select'
    setTokenHitTest(() => 'hero')
    const click = () => {
      const tool = currentTool()
      tool.down({ col: 2, row: 3 }, press())
      tool.up()
    }
    click()
    expect(editor.picked).toEqual({ kind: 'token', id: 'hero' })
    expect(editor.selectedToken).toBe('hero')
    expect(editor.selected).toBe('2,3')
    click()
    expect(editor.picked).toBeNull()
    expect(editor.selected).toBe('2,3')
    // And down on the cell, a third click picks it again.
    click()
    expect(editor.picked).toEqual({ kind: 'token', id: 'hero' })
    setTokenHitTest(() => null)
  })

  it('Select picks a region by its name and a connection by its mark; beside them, the cell', () => {
    const map = createMap()
    map.regions = [{ id: 'vale', name: 'Vale', color: '#000000' }]
    map.connections = [{ id: 'gate', between: ['1,1', '2,1'], kind: 'gate' }] as never
    editor.load(map)
    editor.tool = 'select'
    const tool = currentTool()
    setNameHitTest(
      () =>
        ({
          target: { kind: 'region', id: 'vale' },
          at: { x: 0, y: 0 },
          from: { x: 0, y: 0 },
        }) as never,
      () => {},
    )
    tool.down({ col: 5, row: 5 }, press())
    tool.up()
    expect(editor.picked).toEqual({ kind: 'region', id: 'vale' })
    expect(editor.regionId).toBe('vale')
    setNameHitTest(
      () => null,
      () => {},
    )
    tool.down({ col: 5, row: 5 }, press({ world: { x: -9999, y: -9999 } }))
    tool.up()
    expect(editor.picked).toBeNull()
    expect(editor.selected).toBe('5,5')
  })

  it('in Play, Select keeps to the cell', () => {
    const map = createMap()
    map.tokens = [{ id: 'hero', name: 'Hero', kind: 'pc', hex: '2,3', iconId: '' }] as never
    editor.load(map)
    editor.switchMode('play')
    editor.tool = 'select'
    setTokenHitTest(() => 'hero')
    currentTool().down({ col: 2, row: 3 }, press())
    currentTool().up()
    expect(editor.picked).toBeNull()
    expect(editor.selected).toBe('2,3')
    setTokenHitTest(() => null)
    editor.switchMode('edit')
  })

  it('a press on a cell name that does not move selects its own cell', () => {
    const map = createMap()
    map.hexes['2,2'] = { name: 'Ashford' }
    editor.load(map)
    editor.tool = 'select'
    setNameHitTest(
      (world) => ({ target: { kind: 'cell', key: '2,2' }, at: world, from: world }),
      () => {},
    )
    const tool = currentTool()
    tool.down({ col: 5, row: 5 }, at(0, 0))
    tool.move({ col: 2, row: 2 }, at(0.5, 0))
    tool.up()
    expect(editor.selected).toBe('2,2')
    expect(editor.map.hexes['2,2'].nameOffset).toBeUndefined()
    setNameHitTest(
      () => null,
      () => {},
    )
  })
})

describe('Select on a token', () => {
  it('shows the cell the token stands on', () => {
    const map = createMap()
    map.tokens = [{ id: 'hero', name: 'Hero', kind: 'pc', hex: '2,3', iconId: 'game:hood' }]
    editor.load(map)
    editor.tool = 'select'
    editor.selected = '0,0'
    const tool = currentTool()
    setTokenHitTest(() => 'hero')
    tool.down({ col: 2, row: 3 }, press())
    tool.up()
    expect(editor.selected).toBe('2,3')
    expect(editor.selectedToken).toBe('hero')
    setTokenHitTest(() => null)
  })
})

describe('Edit and Play', () => {
  it('from a tool of one mode, Play goes to the trip and Edit back to that tool', () => {
    editor.load(createMap())
    editor.tool = 'terrain'
    editor.switchMode('play')
    expect([editor.mode, editor.tool]).toEqual(['play', 'play'])
    editor.switchMode('edit')
    expect([editor.mode, editor.tool]).toEqual(['edit', 'terrain'])
  })

  it('Play opens on the trip, whatever was open; Edit comes back to Select', () => {
    editor.load(createMap())
    editor.tool = 'select'
    editor.selected = '2,3'
    editor.panelView = 'oracle'
    editor.switchMode('play')
    expect([editor.mode, editor.tool, editor.panelView]).toEqual(['play', 'play', 'tool'])
    editor.switchMode('edit')
    expect([editor.mode, editor.tool]).toEqual(['edit', 'select'])
  })

  it('the World is played: going back to Edit closes it', () => {
    editor.load(createMap())
    editor.switchMode('play')
    editor.panelView = 'world'
    editor.switchMode('edit')
    expect(editor.panelView).toBe('tool')
  })

  it('draws with the keyboard: a corridor, a room and a door', async () => {
    const { drawByKey } = await import('./keyboardDraw')
    editor.load(createMap('', { template: 'dungeon' }))
    editor.tool = 'terrain'
    editor.terrainId = 'stone-floor'
    // The first arrow starts in the middle of the map; each next one extends the corridor.
    drawByKey('arrowright', false)
    const start = editor.selected!
    drawByKey('arrowright', false)
    drawByKey('arrowdown', false)
    const [col, row] = start.split(',').map(Number)
    expect(editor.selected).toBe(`${col + 1},${row + 1}`)
    expect(editor.map.hexes[`${col + 1},${row}`]?.terrain).toBe('stone-floor')
    // With Shift it only moves.
    drawByKey('arrowright', true)
    expect(editor.map.hexes[editor.selected!]).toBeUndefined()
    // A room round it, in one undo step.
    expect(drawByKey('r', false)).toBe(true)
    expect(editor.map.hexes[editor.selected!]?.terrain).toBe('stone-floor')
    editor.undo()
    expect(editor.map.hexes[editor.selected!]).toBeUndefined()
    // A door to the cell it came from, once a kind is known.
    editor.connectionKind = 'door'
    drawByKey('d', false)
    expect(editor.map.connections).toHaveLength(1)
    expect(drawByKey('escape', false)).toBe(true)
    expect(editor.selected).toBeNull()
    // Keys go back to what they do: R is Roads again, and other tools don't draw.
    expect(drawByKey('r', false)).toBe(false)
    editor.tool = 'select'
    expect(drawByKey('arrowright', false)).toBe(false)
  })

  it('draws with the keyboard on hexes too', async () => {
    const { drawByKey } = await import('./keyboardDraw')
    editor.load(createMap())
    editor.tool = 'terrain'
    editor.terrainId = 'plains'
    drawByKey('arrowright', false)
    const start = editor.selected
    drawByKey('arrowright', false)
    expect(editor.selected).not.toBe(start)
    expect(Object.keys(editor.map.hexes)).toHaveLength(2)
    editor.selected = null
  })

  it('going to a tool that edits leaves Play, as a link to a token does', () => {
    editor.load(createMap())
    editor.switchMode('play')
    editor.tool = 'token'
    expect(editor.mode).toBe('edit')
    editor.switchMode('edit')
    expect(editor.tool).toBe('token')
  })
})

describe('a finger on a token', () => {
  it('grabs it to drag: Select on the token, the token tool and Play anywhere on its hex', () => {
    const map = createMap()
    map.tokens = [{ id: 'hero', name: 'Hero', kind: 'party', hex: '2,3', iconId: '' }] as never
    editor.load(map)
    const on = cellCenter({ col: 2, row: 3 }, map.grid, map.grid.hexSize)
    setTokenHitTest(() => null)
    // Beside the token, on its hex: Select drags the map, the token tool and Play the token.
    expect(grabsToken('select', { col: 2, row: 3 }, on)).toBe(false)
    expect(grabsToken('token', { col: 2, row: 3 }, on)).toBe(true)
    expect(grabsToken('play', { col: 2, row: 3 }, on)).toBe(true)
    // On another hex, nothing; tools that don't move tokens, nothing.
    expect(grabsToken('play', { col: 4, row: 4 }, on)).toBe(false)
    expect(grabsToken('icon', { col: 2, row: 3 }, on)).toBe(false)
    setTokenHitTest(() => 'hero')
    expect(grabsToken('select', { col: 2, row: 3 }, on)).toBe(true)
    // A locked layer grabs nothing: the finger drags the map.
    editor.setLayer('tokens', { locked: true })
    expect(grabsToken('play', { col: 2, row: 3 }, on)).toBe(false)
    setTokenHitTest(() => null)
  })
})
