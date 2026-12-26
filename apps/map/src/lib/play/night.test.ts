import { describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { createMap } from '@open-tabletop/map'
import { calendarOf } from '@open-tabletop/session'
import { lightNow, pacing } from '@open-tabletop/travel-ui'
import PlayNight from '../../components/PlayNight.svelte'
import PlayStrip from '../../components/PlayStrip.svelte'
import { editor } from '../store/editor.svelte'
import { exampleMaps } from '../io/examples'
import { parseMapFile } from '../io/otd'
import { activeSystem } from './systems'
import { clickHex, editSession, restartRules, sessionOf, setMode, step } from './play'

/** The trip's clock set to a time of its current day ("22:00"). */
function setClock(clock: string) {
  const calendar = calendarOf(activeSystem())
  editSession((s) => {
    const day = calendar.describe(s.travel.time).day
    return { ...s, travel: { ...s.travel, time: calendar.at(day, clock) } }
  })
}
const shade = () => /opacity: ([\d.]+)/.exec(render(PlayNight).body)?.[1]

describe('night falls on the map in play', () => {
  it('darkens the Grey Marches’ example map by its calendar’s light, and the bar shows the day', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.3)
    editor.open(parseMapFile(exampleMaps().find((m) => m.id === 'greymarches1')!.json))
    editor.switchMode('play')
    clickHex('7,7')
    setMode('rules')
    await restartRules(editor.campaign.system!, 'spring')
    const session = () => sessionOf(editor.map.play!)!
    setClock('12:00')
    expect(lightNow(activeSystem(), session())).toBe(1)
    expect(Number(shade())).toBe(0)
    // The evening, the night, the grey hour before dawn: darker each.
    setClock('19:00')
    expect(lightNow(activeSystem(), session())).toBe(0.75)
    setClock('23:00')
    expect(lightNow(activeSystem(), session())).toBe(0.25)
    expect(Number(shade())).toBeGreaterThan(0.5)
    setClock('05:00')
    expect(lightNow(activeSystem(), session())).toBe(0.45)
    // A day's march: the bar shows each place the trip was in, in its terrain's colour.
    setClock('08:00')
    clickHex('9,7')
    step({ type: 'action', id: 'march', with: { until: 'destination' } })
    expect(session().journal.some((e) => e.code === 'PLACE_ENTERED')).toBe(true)
    pacing.finish()
    const html = render(PlayStrip).body
    expect(html).toContain('class="day-bar')
    const colours = editor.terrains.map((t) => t.color).filter(Boolean)
    expect(colours.some((c) => html.includes(`background: ${c}`))).toBe(true)
    editor.switchMode('edit')
    expect(render(PlayNight).body).not.toContain('night-shade')
    vi.restoreAllMocks()
  })

  it('darkens a map played with Core’s calendar at night too', () => {
    editor.load(createMap())
    editor.switchMode('play')
    setMode('rules')
    clickHex('1,1')
    setClock('21:00')
    expect(lightNow(activeSystem(), sessionOf(editor.map.play!)!)).toBe(0.3)
    expect(Number(shade())).toBeGreaterThan(0.4)
    editor.switchMode('edit')
  })
})
