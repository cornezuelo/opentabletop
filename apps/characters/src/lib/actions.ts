import {
  characterId,
  deleteFromRoster,
  duplicateInRoster,
  keepInRoster,
  keepPartyInRoster,
  newMember,
  newParty,
  setMembers,
  splitParty,
  type PartySplit,
  partyOf,
  putInCampaign,
  rosterEntry,
  rosterFromOtd,
  rosterToOtd,
  type RosterEntry,
  type RosterPlace,
  type TravelSystem,
} from '@open-tabletop/session'
import { roster } from '@open-tabletop/character-ui'
import { validateBundle } from '@open-tabletop/schema'
import { carriedImages, keepCarriedImages, withCarriedImages } from '@open-tabletop/storage'

const now = () => new Date().toISOString()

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
  const id = characterId(
    name,
    roster.roster.characters.map((e) => e.character.id),
  )
  if (party && system.partySheet) {
    const made = newParty(partyOf(system), { id, ...(name && { name }) })
    const kept = keepPartyInRoster(roster.roster, made, name || id, [], now())
    roster.set(place ? putInCampaign(kept.roster, kept.id, place, now()) : kept.roster)
    return kept.id
  }
  const character = newMember(
    partyOf(system),
    {
      id,
      ...(name && { name }),
      ...(values && { values }),
    },
    chosen,
  )
  const kept = keepInRoster(roster.roster, character, now())
  roster.set(place ? putInCampaign(kept.roster, kept.id, place, now()) : kept.roster)
  return id
}

/** A party's members, set while it plays nowhere (each leaves the party it was in). */
export function setPartyMembers(id: string, members: string[]): void {
  roster.set(setMembers(roster.roster, id, members, now()))
}

/** The new party a split makes starts as any new party of the sheet: its starting values, nothing else. */
export const partyStart = (system: TravelSystem, id: string) =>
  newParty(partyOf(system), { id, items: [] })

/** Splits a party (**Split the party**); the new one's id. */
export function splitTheParty(id: string, split: PartySplit): string {
  const made = splitParty(roster.roster, id, split, now())
  roster.set(made.roster)
  return made.id
}

/** A copy of a character, in the roster only; its id. */
export function duplicateCharacter(id: string, name: string): string {
  const copy = duplicateInRoster(roster.roster, id, name, now())
  roster.set(copy.roster)
  return copy.id
}

export function deleteCharacter(id: string): void {
  roster.set(deleteFromRoster(roster.roster, id))
}

/**
 * The characters of an OTD file, added to the roster (new ids where taken), and the pictures
 * it carries to the image library; their names.
 */
export async function importCharacters(
  text: string,
): Promise<{ names: string[] } | { error: 'broken' }> {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { error: 'broken' }
  }
  if (validateBundle(raw).errors.length) return { error: 'broken' }
  let next = roster.roster
  const names: string[] = []
  for (const { character, noteRef } of rosterFromOtd(raw)) {
    const kept = keepInRoster(next, character, now())
    next = kept.roster
    if (noteRef)
      next = {
        characters: next.characters.map((e) =>
          e.character.id === kept.id ? { ...e, noteRef } : e,
        ),
      }
    names.push(character.name || kept.id)
  }
  roster.set(next)
  await keepCarriedImages(carriedImages(raw))
  return { names }
}

/** Downloads characters as an .otd.json file, with the pictures they name. */
export async function exportCharacters(entries: RosterEntry[], name: string): Promise<void> {
  const json = JSON.stringify(await withCarriedImages(rosterToOtd(entries)), null, 2)
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() || 'characters'}.otd.json`
  link.click()
  URL.revokeObjectURL(url)
}

export const entryOf = (id: string) => rosterEntry(roster.roster, id)
