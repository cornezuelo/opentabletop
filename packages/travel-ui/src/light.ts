import { calendarOf, type SessionState, type TravelSystem } from '@open-tabletop/session'
import { lightOf } from '@open-tabletop/time'

/**
 * How lit the world is where the trip stands now, from 0 (dark) to 1 (daylight), as its
 * system's calendar says (each part of the day's `light`): what a map in play is darkened by.
 */
export function lightNow(system: TravelSystem, session: SessionState): number {
  return lightOf(calendarOf(system), session.travel.time)
}
