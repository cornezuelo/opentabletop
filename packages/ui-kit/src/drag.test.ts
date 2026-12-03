import { describe, expect, it } from 'vitest'
import { edgeScroll, isDrag, moveEntry, SCROLL_EDGE, SCROLL_SPEED } from './drag'

describe('isDrag', () => {
  it('is a drag once the press moved far enough, either way', () => {
    expect(isDrag(0, 0)).toBe(false)
    expect(isDrag(3, 3)).toBe(false)
    expect(isDrag(5, 0)).toBe(true)
    expect(isDrag(-4, -4)).toBe(true)
  })
})

describe('edgeScroll', () => {
  it('stays still away from the edges', () => {
    expect(edgeScroll(300, 0, 600)).toBe(0)
  })
  it('scrolls up near the top and down near the bottom, faster nearer', () => {
    expect(edgeScroll(SCROLL_EDGE / 2, 0, 600)).toBeLessThan(0)
    expect(edgeScroll(0, 0, 600)).toBe(-SCROLL_SPEED)
    expect(edgeScroll(-40, 0, 600)).toBe(-SCROLL_SPEED)
    expect(edgeScroll(590, 0, 600)).toBeGreaterThan(edgeScroll(560, 0, 600))
    expect(edgeScroll(700, 0, 600)).toBe(SCROLL_SPEED)
  })
  it('keeps the middle third of a small box still', () => {
    expect(edgeScroll(50, 0, 90)).toBe(0)
    expect(edgeScroll(10, 0, 90)).toBeLessThan(0)
    expect(edgeScroll(5, 0, 0)).toBe(0)
  })
})

describe('moveEntry', () => {
  it('moves an entry to the place of the one it was dropped on', () => {
    expect(moveEntry(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(moveEntry(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c'])
  })
  it('leaves the list as it was for a drop on itself or out of it', () => {
    const list = ['a', 'b']
    expect(moveEntry(list, 1, 1)).toEqual(list)
    expect(moveEntry(list, 0, 5)).toEqual(list)
    expect(moveEntry(list, 0, 1)).not.toBe(list)
  })
})
