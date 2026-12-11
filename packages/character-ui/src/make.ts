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
import { roster } from './roster.svelte'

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
  const character = newMember(
    partyOf(system),
    { id, ...(name && { name }), ...(values && { values }) },
    chosen,
  )
  const kept = keepInRoster(roster.roster, character, now)
  roster.set(place ? putInCampaign(kept.roster, kept.id, place, now) : kept.roster)
  return id
}
