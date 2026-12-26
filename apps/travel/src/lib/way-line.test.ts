import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Travel played where a map would be (docs/travel-stage.md §5.5): the way drawn as a line
 * with the party's token, the day's strip over it, the way's cells folded under it.
 */
describe("Travel's way as a line", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.spyOn(Math, 'random').mockReturnValue(0.42)
  })

  it('draws the way walked, the party and the route ahead, the cells folded', async () => {
    vi.resetModules()
    const { render } = await import('svelte/server')
    const { TripRoom, pacing } = await import('@open-tabletop/travel-ui')
    const { trip } = await import('./trip.svelte')
    const { systems } = await import('./packs.svelte')
    pacing.setPace('instant')
    const html = () =>
      render(TripRoom, {
        props: {
          trip,
          system: trip.system,
          systems: systems.list,
          locale: 'en',
          tags: [],
          onsystem: () => {},
        },
      }).body
    await trip.create('grey-marches', 'spring')
    // One cell yet: the cells unfolded, to lay the way.
    expect(html()).toMatch(/<details class="edit-way[^"]*" open/)
    for (let i = 0; i < 5; i++) trip.addHex()
    trip.updateHex(2, (h) => ({ ...h, terrain: 'forest', tags: ['haunted'] }))
    await trip.step({ type: 'action', id: 'march' })
    const here = Number(trip.saved.session!.travel.location)
    expect(here).toBeGreaterThan(0)
    const page = html()
    // The line: one cell each, the party's marked, those walked behind it.
    const states = [...page.matchAll(/<li class="(passed|here|ahead|off)[^"]*" data-cell="(\d+)"/g)]
    expect(states.map((m) => Number(m[2]))).toEqual([0, 1, 2, 3, 4, 5])
    expect(states[here]![1]).toBe('here')
    expect(states.slice(0, here).every((m) => m[1] === 'passed')).toBe(true)
    expect(page).toContain(`The way: the party at cell ${here + 1} of 6`)
    // Its terrain's colour, and a tag under its name.
    expect(page).toContain('--terrain: #4f7a3a')
    expect(page).toContain('haunted')
    // The day's strip over it, the trip's panel without a status of its own.
    expect(page).toContain('day-bar')
    expect(page.match(/class="status\b[^"]*"/g)).toEqual([expect.stringContaining('strip')])
    // The cells to edit, folded under the line.
    expect(page).toMatch(/<details class="edit-way[^"]*">\s*<summary[^>]*>Edit the way/)
  })
})
