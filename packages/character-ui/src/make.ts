import {
  characterId,
  keepInRoster,
  keepPartyInRoster,
  newMember,
  newParty,
  partyOf,
  putInCampaign,
  type RosterPlace,
  type TravelSystem,
} from '@open-tabletop/session'
import { rollAgain, type CharacterState } from '@open-tabletop/character-engine'
import { roster } from './roster.svelte'

/**
 * A new member of a system as it's being made (or made): its sheet's defaults, the values
 * of its build, what it chose and, with `seed`, its starting rolls rolled with that seed (the
 * same seed, the same dice: going back to a step keeps what was rolled).
 */
export function makeMember(
  system: TravelSystem,
  init: { id: string; name?: string; values?: Record<string, number> },
  chosen?: Record<string, string[]>,
  seed?: string,
): CharacterState {
  const made = newMember(partyOf(system), init, chosen)
  return seed && system.sheet ? rollAgain(system.sheet.def, made, seed) : made
}

/**
 * A new character of a system's characters' sheet, in the roster (or, with `party`, a new
 * party of its party sheet, without members); its id.
 */
export function createCharacter(
  system: TravelSystem,
  name: string,
  party = false,
  /** The points spread among its values as it's made (the sheet's `build`). */
  values?: Record<string, number>,
  /** What it chose among the catalogues as it's made (the sheet's `items.choose`), by choice. */
  chosen?: Record<string, string[]>,
  /** The campaign it goes into, without a trip yet (absent: none). */
  place?: RosterPlace,
  /** What its starting rolls were rolled with as it was made (absent: its id). */
  seed?: string,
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
    { id, ...(name && { name }), ...(values && { values }) },
    chosen,
    seed,
  )
  const kept = keepInRoster(roster.roster, character, now)
  roster.set(place ? putInCampaign(kept.roster, kept.id, place, now) : kept.roster)
  return id
}
