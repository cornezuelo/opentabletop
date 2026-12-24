import type { OracleEngine } from '@open-tabletop/oracle-engine'
import {
  characterId,
  makeMemberSteps,
  offersOf,
  startChoices,
  startTableRoller,
  keepInRoster,
  keepPartyInRoster,
  newParty,
  partyOf,
  putInCampaign,
  type RosterPlace,
  type TravelSystem,
} from '@open-tabletop/session'
import type { CharacterState, MadeStep } from '@open-tabletop/character-engine'
import { roster } from './roster.svelte'
import type { Made } from './wizard'

/**
 * What rolls a sheet's `tables` as a character is made (absent: none is rolled): the Oracle
 * with the system's packs, and each table's own seed once rolled again (**Roll this step**).
 */
export interface StartTables {
  oracle: OracleEngine
  seeds?: Record<string, string>
  /** The row the player took of each table, instead of rolling it. */
  rows?: Record<string, string>
  locale?: string
}

/** What rolls the tables of a character made step by step, as they came out there. */
export const tablesOf = (
  made: Pick<Made, 'seeds' | 'rows'> | undefined,
  oracle: OracleEngine,
  locale?: string,
): StartTables => ({
  oracle,
  ...(made?.seeds && { seeds: made.seeds }),
  ...(made?.rows && { rows: made.rows }),
  ...(locale && { locale }),
})

/**
 * A new member of a system as it's being made (or made), step by step: its sheet's defaults,
 * the values of its build, its tables rolled and what it chose (each table and choice asked as
 * its `when` says) and, with `seed`, its starting rolls and tables rolled with that seed (the
 * same seed, the same dice: going back to a step keeps what was rolled); with each step,
 * whether it was asked and what it rolled.
 */
export function makeMemberMade(
  system: TravelSystem,
  init: {
    id: string
    name?: string
    values?: Record<string, number>
    texts?: Record<string, string>
  },
  chosen?: Record<string, string[]>,
  seed?: string,
  start?: StartTables,
  /** Made where nobody chooses: builds nobody spread take the sheet's defaults (`MakeOptions.whole`). */
  whole?: boolean,
): { character: CharacterState; steps: MadeStep[] } {
  const roll =
    start && system.sheet
      ? startTableRoller({
          oracle: start.oracle,
          sheet: system.sheet.id,
          seed: seed ?? init.id,
          ...(start.seeds && { seeds: start.seeds }),
          ...(start.rows && { rows: start.rows }),
          ...(start.locale && { locale: start.locale }),
        })
      : undefined
  return makeMemberSteps(partyOf(system), init, {
    ...(chosen && { chosen }),
    ...(roll && { roll }),
    offers: offersOf(startChoices(system)),
    ...(seed !== undefined && { seed }),
    ...(whole && { whole }),
  })
}

/** A new member of a system as it's made (`makeMemberMade`'s character). */
export function makeMember(
  system: TravelSystem,
  init: {
    id: string
    name?: string
    values?: Record<string, number>
    texts?: Record<string, string>
  },
  chosen?: Record<string, string[]>,
  seed?: string,
  start?: StartTables,
  whole?: boolean,
): CharacterState {
  return makeMemberMade(system, init, chosen, seed, start, whole).character
}

/** How a new character of the roster is made (`createCharacter`). */
export interface CreateOptions {
  /** A party of the system's party sheet, without members, instead. */
  party?: boolean
  /** The points spread among its values as it's made (the sheet's `build`). */
  values?: Record<string, number>
  /** What it chose among the catalogues as it's made (the sheet's `items.choose`), by choice. */
  chosen?: Record<string, string[]>
  /** What it wrote as it was made (the sheet's `texts`). */
  texts?: Record<string, string>
  /** The campaign it goes into, without a trip yet (absent: none). */
  place?: RosterPlace
  /** What its starting rolls were rolled with as it was made (absent: its id). */
  seed?: string
  /** What rolls its sheet's tables (absent: none is rolled). */
  start?: StartTables
  /** Made where nobody chooses: builds nobody spread take the sheet's defaults. */
  whole?: boolean
}

/**
 * A new character of a system's characters' sheet, in the roster (or, with `party`, a new
 * party of its party sheet, without members); its id.
 */
export function createCharacter(
  system: TravelSystem,
  name: string,
  { party = false, values, chosen, texts, place, seed, start, whole }: CreateOptions = {},
): string {
  const now = new Date().toISOString()
  const id = characterId(
    name,
    roster.roster.characters.map((e) => e.character.id),
  )
  if (party && system.partySheet) {
    const made = newParty(partyOf(system), { id, ...(name && { name }) })
    const kept = keepPartyInRoster(roster.roster, made, name || id, [], now)
    roster.set(place ? putInCampaign(kept.roster, kept.id, place, now) : kept.roster)
    return kept.id
  }
  const character = makeMember(
    system,
    { id, ...(name && { name }), ...(values && { values }), ...(texts && { texts }) },
    chosen,
    seed,
    start,
    whole,
  )
  const kept = keepInRoster(roster.roster, character, now)
  roster.set(place ? putInCampaign(kept.roster, kept.id, place, now) : kept.roster)
  return id
}
