import { packFileReader, packMaps, type PackMap } from '@open-tabletop/pack-ui'
import { tablesOf, createCharacter, roster, type Made } from '@open-tabletop/character-ui'
import { defaultBuild } from '@open-tabletop/character-engine'
import {
  campaignPlace,
  putInCampaign,
  travels,
  type RosterEntry,
  type TravelSystem,
} from '@open-tabletop/session'
import { inCampaignUrl, startBlankUrl, startMapUrl } from '@open-tabletop/ui-kit'
import { library } from './packs.svelte'

/** Where a campaign is played: a map its system brings, a blank one, or none (Travel). */
export type Where =
  { kind: 'start' | 'example'; map: PackMap } | { kind: 'blank' } | { kind: 'none' }

/** Whether an example map hangs under another (a sub-map isn't where a game starts). */
function hangs(map: PackMap): boolean {
  try {
    return !!(JSON.parse(map.json) as { maps?: { parent?: unknown }[] }).maps?.[0]?.parent
  } catch {
    return false
  }
}

/**
 * Where a system may be played, the first the one chosen at first: the maps it's played on,
 * its example maps (each once, without sub-maps), no map and a blank one. None for a system
 * that plays no trips.
 */
export function wheres(system: TravelSystem): Where[] {
  if (!travels(system)) return []
  const read = packFileReader(library)
  const start = packMaps([system], 'startMaps', read)
  const examples = packMaps([system], 'maps', read).filter(
    (m) => !start.some((s) => s.path === m.path) && !hangs(m),
  )
  return [
    ...start.map((map): Where => ({ kind: 'start', map })),
    ...examples.map((map): Where => ({ kind: 'example', map })),
    { kind: 'none' },
    { kind: 'blank' },
  ]
}

/** The address that starts playing a campaign there. */
export const playUrl = (campaign: string, where: Where): string =>
  where.kind === 'blank'
    ? startBlankUrl(campaign)
    : where.kind === 'none'
      ? inCampaignUrl('travel', campaign)
      : startMapUrl(where.map.pack, where.map.path, campaign, true)

/**
 * One of those who play a new campaign: a character of the roster, or a new one by name
 * (`made`: made step by step, else with its sheet's defaults).
 */
export type Player = { id: string } | { name: string; made?: Made }

/** Puts a campaign's players in it, waiting for its trip, the new ones made first. */
export function bringPlayers(
  system: TravelSystem,
  campaign: { id: string; name: string },
  players: readonly Player[],
): void {
  const sheet = system.sheet?.def
  if (!sheet) return
  const place = campaignPlace(campaign.id, campaign.name)
  for (const p of players)
    if ('id' in p) roster.set(putInCampaign(roster.roster, p.id, place, new Date().toISOString()))
    else
      createCharacter(system, p.name, {
        values: p.made?.values ?? defaultBuild(sheet),
        ...(p.made?.chosen && { chosen: p.made.chosen }),
        ...(p.made?.texts && { texts: p.made.texts }),
        place,
        ...(p.made?.seed && { seed: p.made.seed }),
        start: tablesOf(p.made, library.engine),
        // Not made step by step: what nobody spread, as the sheet gives it by default.
        ...(!p.made && { whole: true }),
      })
}

/** The roster's characters of a system that play nowhere, to bring. */
export const freeCharacters = (system: TravelSystem): RosterEntry[] =>
  roster.roster.characters.filter(
    (e) => !e.members && !e.playing && e.character.sheet === system.sheet?.id,
  )
