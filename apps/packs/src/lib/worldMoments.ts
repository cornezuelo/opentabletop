import { localize, type TravelSystem } from '@open-tabletop/session'
import {
  ENCOUNTER_MOMENTS,
  PRESENT_LEAVE,
  WORLD_DO_TURN as WORLD_TURN,
} from '@open-tabletop/travel-engine'

/** A moment of the world a trip hears: one of the system's clocks filling. */
const FULL = /^world\.clocks\.(.+)\.full$/

/** The clocks a system declares filling (`world.clocks.<id>.full`). */
export function clockMoments(system: TravelSystem | undefined): string[] {
  return Object.keys(system?.clocks?.def.clocks ?? {}).map((id) => `world.clocks.${id}.full`)
}

/**
 * The moments of the world a system's actions (`on:`) and checks (`at:`) may name,
 * suggested in the forms: a world turn (`world.turn`), if it declares factions to take one,
 * each clock it declares filling, an encounter's moments if its fights go in turns (and those of
 * each other kind of scene it declares), and one of
 * those present leaving (`present.leave`) if it has a bestiary.
 */
export function tripWorldMoments(system: TravelSystem | undefined): string[] {
  return [
    ...(system?.factions ? [WORLD_TURN] : []),
    ...clockMoments(system),
    ...(system?.encounter ? ENCOUNTER_MOMENTS : []),
    // Each other kind of scene's own (`encounter.chase.end`).
    ...Object.keys(system?.scenes ?? {}).flatMap((id) =>
      ENCOUNTER_MOMENTS.map((m) => m.replace(/^encounter\./, `encounter.${id}.`)),
    ),
    ...(system?.bestiary?.length ? [PRESENT_LEAVE] : []),
  ]
}

/** The clock a moment of the world names, by its name ("The Wyrm wakes"); undefined if it isn't one. */
export function clockOfMoment(
  system: TravelSystem | undefined,
  moment: string,
  locale: string,
): string | undefined {
  const id = FULL.exec(moment)?.[1]
  if (!id) return undefined
  const clock = system?.clocks?.def.clocks[id]
  return localize(clock?.name, locale, system?.locale) ?? id
}
