import { describe, expect, it } from 'vitest'
import type { JournalEntry } from '@open-tabletop/session'
import { calendarFrom } from '@open-tabletop/time'
import { dayBarOf } from './dayBar'

const lit = calendarFrom({
  months: [{ id: 'm', days: 30 }],
  divisions: {
    part: {
      parts: [
        { id: 'day', from: '06:00' },
        { id: 'night', from: '20:00', light: 0.2 },
      ],
    },
  },
})
const plain = calendarFrom({ months: [{ id: 'm', days: 30 }] })
const entered = (time: number, place: string, terrain?: string): JournalEntry => ({
  id: `${time}`,
  time,
  at: '',
  source: 'travel',
  code: 'PLACE_ENTERED',
  data: { place, ...(terrain && { terrain }) },
})

describe('the day bar', () => {
  // Day 3, 16:00: the trip came into one place yesterday and two today.
  const day3 = lit.at(3, 0)
  const journal = [
    entered(lit.at(2, '15:00'), '0807', 'farmland'),
    entered(lit.at(3, '10:00'), '0808', 'forest'),
    entered(lit.at(3, '13:00'), '0909'),
    entered(lit.at(3, '18:00'), 'later'),
  ]
  const bar = dayBarOf(lit, journal, lit.at(3, '16:00'))

  // Hours along the bar: it starts at 18:00 the day before.
  const h = (hours: number) => (hours + 6) / 48

  it('spans today and tomorrow from last evening, with now where the time is', () => {
    expect(bar.start).toBe(day3 - 6 * 60)
    expect(bar.length).toBe(2 * 1440)
    expect(bar.now).toBeCloseTo(h(16))
    expect(bar.days).toEqual([
      { at: h(0), day: 3 },
      { at: h(24), day: 4 },
    ])
    expect(bar.hours.map((x) => x.minuteOfDay / 60)).toEqual([18, 6, 12, 18, 6, 12])
    expect(bar.hours[1]!.at).toBeCloseTo(h(6))
  })

  it('draws a stretch for each place the trip was in today, up to now', () => {
    expect(bar.stretches).toEqual([
      // In since yesterday afternoon: from the bar's start, last evening.
      { from: 0, to: h(10), place: '0807', terrain: 'farmland' },
      { from: h(10), to: h(13), place: '0808', terrain: 'forest' },
      { from: h(13), to: h(16), place: '0909' },
    ])
  })

  it('shades the bar by the calendar’s light, or not at all when it says none', () => {
    const at = (clock: number) => bar.light.find((s) => Math.abs(s.at - h(clock)) < 1e-9)?.light
    // Last night, from the bar's start, and today's noon.
    expect(at(-6)).toBe(1)
    expect(at(-2)).toBe(0.2)
    expect(at(12)).toBe(1)
    expect(at(21)).toBe(0.2)
    // Tomorrow's small hours: still night.
    expect(at(24 + 3)).toBe(0.2)
    expect(dayBarOf(plain, journal, plain.at(3, '16:00')).light).toEqual([])
  })
})
