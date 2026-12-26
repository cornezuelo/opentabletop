import type { JournalEntry } from '@open-tabletop/session'
import { lightAt, saysLight, type Calendar, type GameTime } from '@open-tabletop/time'

/** A stretch of the day bar: where the trip was from one fraction of the bar to another. */
export interface DayStretch {
  /** From 0 (the bar's start) to 1 (its end). */
  from: number
  to: number
  /** The place it was in (as journalled) and its terrain, if the journal says. */
  place: string
  terrain?: string
}

/**
 * The trip's day as a bar: today and tomorrow, from yesterday's last quarter (last night is
 * seen after camping); how lit each part is
 * (as the calendar says), where the trip was hour by hour (a stretch a place, from the
 * journal's places entered), and where the time is now.
 */
export interface DayBar {
  /** The bar's first minute (yesterday's last quarter) and its length (two days). */
  start: GameTime
  length: number
  /** Where now is, from 0 to 1. */
  now: number
  /** The light along the bar, a stop every half hour (empty: the calendar says nothing of it). */
  light: { at: number; light: number }[]
  stretches: DayStretch[]
  /** Today and tomorrow, by their calendar day, and where each starts on the bar. */
  days: { at: number; day: number }[]
  /** Hours marked on the bar (a quarter of the day apart), where each is and its clock. */
  hours: { at: number; minuteOfDay: number }[]
}

const DAYS = 2
const LIGHT_STEP = 30

/** The day bar of a trip at `now`, from its journal's places entered. */
export function dayBarOf(
  calendar: Calendar,
  journal: readonly JournalEntry[],
  now: GameTime,
): DayBar {
  const perDay = calendar.minutesPerDay
  const day = calendar.describe(now).day
  const lead = perDay / 4
  const start = calendar.at(day, 0) - lead
  const length = DAYS * perDay
  const end = start + length
  const at = (time: GameTime) => Math.min(1, Math.max(0, (time - start) / length))

  const divisions = calendar.divisions ?? []
  const light = saysLight(divisions)
    ? Array.from({ length: length / LIGHT_STEP + 1 }, (_, i) => ({
        at: (i * LIGHT_STEP) / length,
        light: lightAt(divisions, (perDay - lead + i * LIGHT_STEP) % perDay, perDay),
      }))
    : []

  // Where the trip was: each place from when it was entered until the next, up to now.
  const entered = journal
    .filter((e) => e.code === 'PLACE_ENTERED' && e.time <= now && typeof e.data?.place === 'string')
    .sort((a, b) => a.time - b.time)
  const stretches: DayStretch[] = []
  entered.forEach((entry, i) => {
    const from = Math.max(entry.time, start)
    const to = Math.min(entered[i + 1]?.time ?? now, now, end)
    if (to <= from) return
    const terrain = entry.data?.terrain
    stretches.push({
      from: at(from),
      to: at(to),
      place: String(entry.data!.place),
      ...(typeof terrain === 'string' && { terrain }),
    })
  })

  // Every quarter of the day but midnight (where a day's name is), from the bar's start.
  const hours = Array.from({ length: DAYS * 4 }, (_, i) => i * lead)
    .filter((m) => (m + perDay - lead) % perDay !== 0)
    .map((m) => ({ at: m / length, minuteOfDay: (m + perDay - lead) % perDay }))
  return {
    start,
    length,
    now: at(now),
    light,
    stretches,
    days: Array.from({ length: DAYS }, (_, i) => ({
      at: (lead + i * perDay) / length,
      day: day + i,
    })),
    hours,
  }
}
