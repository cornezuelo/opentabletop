import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Why the main button can't be pressed is said right under its group, not after every group,
 * where a system with many buttons leaves it out of sight.
 */
describe('why the march is off', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.spyOn(Math, 'random').mockReturnValue(0.42)
  })

  it('is said under the group of the march, before the next group', async () => {
    vi.resetModules()
    const { render } = await import('svelte/server')
    const { TripRoom, pacing } = await import('@open-tabletop/travel-ui')
    const { trip } = await import('./trip.svelte')
    const { systems } = await import('./packs.svelte')
    pacing.setPace('instant')
    await trip.create('grey-marches', 'spring')
    for (let i = 0; i < 12; i++) trip.addHex()
    await trip.step({ type: 'action', id: 'march' })
    // A march takes the day's hours: the march is off until a new day.
    expect(trip.saved.session!.travel.travelledToday).toBeGreaterThanOrEqual(8 * 60)
    const page = render(TripRoom, {
      props: {
        trip,
        system: trip.system,
        systems: systems.list,
        locale: 'en',
        tags: [],
        onsystem: () => {},
      },
    }).body.replace(/<!--[^>]*-->/g, '')
    const said = page.indexOf('class="stuck')
    expect(said).toBeGreaterThan(0)
    expect(page.slice(said, said + 400)).toContain('Not possible now')
    // Under the march's group: after March, before the next group's name.
    expect(page.indexOf('>March<')).toBeLessThan(said)
    expect(page.indexOf('Rest and camp')).toBeGreaterThan(said)
  })
})
