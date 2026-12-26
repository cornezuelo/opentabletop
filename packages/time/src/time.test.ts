import { describe, expect, it } from 'vitest'
import {
  defaultCalendar,
  formatClock,
  lightOf,
  nextAt,
  nextPartStart,
  parseClock,
  simpleCalendar,
} from './index'
import { calendarFrom, moonPhase, seasonStartDay, seasonsOf, validateCalendar } from './calendar'
import {
  divisionValues,
  equalParts,
  readDivisions,
  saysLight,
  validateDivisions,
} from './divisions'

describe('calendar', () => {
  it('describes absolute minutes as day, hour, watch and season', () => {
    const t = defaultCalendar.at(43, '09:05')
    expect(defaultCalendar.describe(t)).toEqual({
      day: 43,
      hour: 9,
      minute: 5,
      minuteOfDay: 545,
      season: 'spring',
      watch: 3,
      divisions: { watch: 3 },
      tags: [],
    })
    expect(defaultCalendar.describe(defaultCalendar.at(91, '00:00')).season).toBe('summer')
    expect(defaultCalendar.describe(defaultCalendar.at(361, '12:00')).season).toBe('spring')
  })

  it('supports custom calendars', () => {
    const cal = simpleCalendar({
      hoursPerDay: 20,
      seasons: [
        { id: 'dry', days: 3 },
        { id: 'wet', days: 2 },
      ],
      startDayOfYear: 3,
    })
    expect(cal.minutesPerDay).toBe(1200)
    expect(cal.describe(0).season).toBe('wet')
    expect(cal.describe(cal.at(3, '00:00')).season).toBe('dry')
    expect(cal.describe(cal.at(2, '19:59'))).toMatchObject({ day: 2, hour: 19 })
  })

  it('finds the next time a clock time comes around', () => {
    const morning = defaultCalendar.at(2, '06:00')
    expect(nextAt(defaultCalendar, defaultCalendar.at(2, '05:00'), '06:00')).toBe(morning)
    expect(nextAt(defaultCalendar, morning, '06:00')).toBe(morning)
    expect(nextAt(defaultCalendar, defaultCalendar.at(2, '07:00'), '06:00')).toBe(
      defaultCalendar.at(3, '06:00'),
    )
  })

  it('parses and formats clock times', () => {
    expect(parseClock('6:30')).toBe(390)
    expect(() => parseClock('noon')).toThrow()
    expect(formatClock({ hour: 9, minute: 5 })).toBe('09:05')
  })
})

describe('calendars as data', () => {
  const def = {
    months: [
      { id: 'thaw', days: 3, season: 'spring', name: { en: 'Thaw', es: 'Deshielo' } },
      { id: 'sun', days: 2, season: 'summer' },
      { id: 'frost', days: 2, season: 'winter' },
    ],
    weekdays: [{ id: 'one' }, { id: 'two' }],
    moons: [{ id: 'pale', cycle: 4 }],
    holidays: [{ id: 'feast', month: 'sun', day: 2 }],
    startYear: 300,
    start: { month: 'thaw', day: 2 },
    divisions: { watch: { every: 6 } },
  }

  it('find the game day of a date, and none for dates they don’t have', () => {
    const cal = calendarFrom(def)
    // Day 1 is the 2nd of Thaw, 300.
    expect(cal.dayOf({ year: 300, month: 'thaw', day: 2 })).toBe(1)
    expect(cal.dayOf({ year: 300, month: 'sun', day: 2 })).toBe(4)
    expect(cal.dayOf({ year: 301, month: 'thaw', day: 1 })).toBe(7)
    for (let day = 1; day <= 20; day++) {
      const p = cal.describe(cal.at(day, 0))
      expect(cal.dayOf({ year: p.year, month: p.month.id, day: p.month.day })).toBe(day)
    }
    expect(cal.dayOf({ year: 300, month: 'thaw', day: 1 })).toBeUndefined()
    expect(cal.dayOf({ year: 300, month: 'sun', day: 3 })).toBeUndefined()
    expect(cal.dayOf({ year: 300, month: 'nope', day: 1 })).toBeUndefined()
  })

  it('name every day: year, month, weekday, moons, holidays and season', () => {
    expect(validateCalendar(def)).toEqual([])
    const cal = calendarFrom(def)
    expect(cal.yearDays).toBe(7)
    const first = cal.describe(cal.at(1, '13:00'))
    expect(first).toMatchObject({
      day: 1,
      year: 300,
      month: { id: 'thaw', day: 2, name: { en: 'Thaw', es: 'Deshielo' } },
      weekday: { id: 'one' },
      season: 'spring',
      watch: 3,
      holidays: [],
    })
    // Day 4 is the 2nd of Sun: the feast.
    expect(cal.describe(cal.at(4, 0))).toMatchObject({
      month: { id: 'sun', day: 2 },
      holidays: [{ id: 'feast' }],
    })
    // Day 7 starts the next year.
    expect(cal.describe(cal.at(7, 0))).toMatchObject({ year: 301, month: { id: 'thaw', day: 1 } })
    expect(seasonStartDay(cal, 'winter')).toBe(5)
    expect(seasonsOf(cal)).toEqual(['spring', 'summer', 'winter'])
  })

  it('moons go through their phases', () => {
    expect([0, 1, 2, 3].map((d) => moonPhase(d, 4))).toEqual(['new', 'waxing', 'full', 'waning'])
    expect(moonPhase(-1, 4)).toBe('waning')
  })

  it('reports broken definitions', () => {
    expect(validateCalendar({ months: [] })).toEqual(['months: needs at least one month'])
    expect(
      validateCalendar({
        months: [{ id: 'a', days: 0 }],
        holidays: [{ id: 'h', month: 'b', day: 1 }],
      }),
    ).toEqual(['months[0].days: a whole number', 'holidays[0].month: no month "b"'])
  })
})

describe('the light of the day', () => {
  const light = calendarFrom({
    months: [{ id: 'm', days: 30 }],
    divisions: {
      part: {
        parts: [
          { id: 'dawn', from: '05:00', light: 0.5 },
          { id: 'day', from: '07:00' },
          { id: 'dusk', from: '19:00', light: 0.6 },
          { id: 'night', from: '21:00', light: 0.2 },
        ],
      },
      // Another division that darkens: the least light of the two counts.
      fog: { parts: [{ id: 'thick', from: '06:00', until: '08:00', light: 0.3 }] },
    },
  })
  it('reads a part of the day’s light, the least of the parts it falls in, 1 when none says', () => {
    expect(lightOf(light, light.at(2, '12:00'))).toBe(1)
    expect(lightOf(light, light.at(2, '05:30'))).toBe(0.5)
    expect(lightOf(light, light.at(2, '06:30'))).toBe(0.3)
    expect(lightOf(light, light.at(2, '07:30'))).toBe(0.3)
    expect(lightOf(light, light.at(2, '08:00'))).toBe(1)
    expect(lightOf(light, light.at(2, '20:00'))).toBe(0.6)
    // Past midnight, the night goes on until dawn.
    expect(lightOf(light, light.at(3, '02:00'))).toBe(0.2)
    expect(saysLight(light.divisions ?? [])).toBe(true)
  })
  it('keeps the day lit when the calendar says nothing of the light', () => {
    expect(lightOf(defaultCalendar, 23 * 60)).toBe(1)
    expect(saysLight(defaultCalendar.divisions ?? [])).toBe(false)
  })
  it('refuses a light out of 0..1', () => {
    expect(validateDivisions({ part: { parts: [{ id: 'a', from: '06:00', light: 2 }] } })).toEqual([
      'divisions.part.parts[0].light: a number from 0 (dark) to 1 (daylight)',
    ])
    expect(
      validateDivisions({ part: { parts: [{ id: 'a', from: '06:00', light: 'dim' }] } }),
    ).toHaveLength(1)
  })
})

describe('divisions of the day', () => {
  it('splits the day into equal numbered parts, read as numbers like every', () => {
    expect(equalParts(4)).toEqual([
      { id: '1', from: '00:00' },
      { id: '2', from: '04:00' },
      { id: '3', from: '08:00' },
      { id: '4', from: '12:00' },
      { id: '5', from: '16:00' },
      { id: '6', from: '20:00' },
    ])
    expect(equalParts(1.5, 6).map((p) => p.from)).toEqual(['00:00', '01:30', '03:00', '04:30'])
    const written = readDivisions({ watch: { parts: equalParts(4) } })
    const every = readDivisions({ watch: { every: 4 } })
    expect(written[0].numbered).toBe(true)
    expect(divisionValues(written, 5 * 60, 1440).values).toEqual({ watch: 2 })
    expect(divisionValues(every, 5 * 60, 1440).values).toEqual({ watch: 2 })
    // Parts with names stay names.
    const named = readDivisions({ meal: { parts: [{ id: '1st', from: '07:00' }] } })
    expect(named[0].numbered).toBe(false)
  })

  // A hobbit's day: meals that cover it, watches only at night, bells of half an hour.
  const shire = calendarFrom({
    months: [{ id: 'm', days: 30 }],
    divisions: {
      meal: {
        name: 'Meals',
        parts: [
          { id: 'first-breakfast', from: '07:00' },
          { id: 'elevenses', from: '11:00', tags: ['meal'] },
          { id: 'supper', from: '21:00', tags: ['meal', 'dark'] },
        ],
      },
      watch: {
        parts: [
          { id: 'first', from: '21:00' },
          { id: 'middle', from: '01:00' },
          { id: 'morning', from: '04:00', until: '07:00' },
        ],
      },
      bell: { every: 0.5 },
    },
  })
  const at = (clock: string) => shire.describe(shire.at(2, clock))

  it('says what the moment is in each division, and the tags of its parts', () => {
    expect(at('11:20')).toMatchObject({
      divisions: { meal: 'elevenses', bell: 23 },
      tags: ['meal'],
    })
    // No watch by day: the morning watch ends at 07:00.
    expect(at('11:20').watch).toBeUndefined()
    expect(at('06:59')).toMatchObject({ watch: 'morning', divisions: { meal: 'supper' } })
    // Before the first part of the day, the last one goes on since yesterday.
    expect(at('02:00')).toMatchObject({
      watch: 'middle',
      divisions: { meal: 'supper', watch: 'middle', bell: 5 },
      tags: ['meal', 'dark'],
    })
    expect(at('23:00').divisions).toMatchObject({ meal: 'supper', watch: 'first' })
  })

  it('finds when a part (or any part of a division) next begins', () => {
    const now = shire.at(2, '11:20')
    expect(nextPartStart(shire, now, 'meal.supper')).toBe(shire.at(2, '21:00'))
    expect(nextPartStart(shire, now, 'meal.first-breakfast')).toBe(shire.at(3, '07:00'))
    expect(nextPartStart(shire, now, 'watch')).toBe(shire.at(2, '21:00'))
    expect(nextPartStart(shire, now, 'bell')).toBe(shire.at(2, '11:30'))
    expect(nextPartStart(shire, now, 'bell.1')).toBe(shire.at(3, '00:00'))
    // A moment that is now is the next one, not this one.
    expect(nextPartStart(shire, shire.at(2, '21:00'), 'meal.supper')).toBe(shire.at(3, '21:00'))
    expect(nextPartStart(shire, now, 'meal.lunch')).toBeUndefined()
    expect(nextPartStart(shire, now, 'tide')).toBeUndefined()
  })

  it('reads numbered watches; no divisions, none', () => {
    const old = calendarFrom({
      months: [{ id: 'm', days: 30 }],
      divisions: { watch: { every: 4 } },
    })
    expect(old.divisions?.map((d) => [d.id, d.parts.length])).toEqual([['watch', 6]])
    expect(old.describe(old.at(1, '09:05'))).toMatchObject({ watch: 3, divisions: { watch: 3 } })
    const none = calendarFrom({ months: [{ id: 'm', days: 30 }] })
    expect(none.divisions).toEqual([])
    expect(none.describe(0)).not.toHaveProperty('divisions')
  })

  it('reports broken divisions', () => {
    const months = [{ id: 'm', days: 30 }]
    expect(
      validateCalendar({
        months,
        divisions: {
          watch: { every: 2 },
          day: { every: 4 },
          meal: {
            parts: [
              { id: 'a', from: '09:00' },
              { id: 'a', from: '09:00' },
            ],
          },
          tide: { parts: [], every: 6 },
          bell: { every: 30 },
          night: {
            parts: [
              { id: 'dusk', from: '20:00', until: '23:00' },
              { id: 'dark', from: '22:00' },
            ],
          },
        },
      }),
    ).toEqual([
      'divisions.day: "day" is already a name of the moment; choose another',
      'divisions.meal.parts[1].id: "a" is repeated',
      'divisions.meal.parts[1].from: another part starts then too',
      'divisions.tide: needs parts or every (one of them)',
      'divisions.bell.every: hours, more than 0 and at most 24',
      "divisions.night.parts[0].until: after its from, and not past the next part's",
    ])
  })
})
