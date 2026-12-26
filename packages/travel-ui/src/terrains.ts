import { DEFAULT_TERRAINS, TERRAIN_GROUPS, TERRAIN_SETS, terrainGroup } from '@open-tabletop/map'
import { localize, type TravelSystem } from '@open-tabletop/session'
import { vocabulary } from '@open-tabletop/ui-kit'
import { idText, type Translate } from './i18n'
import { LINES } from './way'

/** Terrain ids of Map's default palette, so trips can use them with any system. */
export const PALETTE = Object.keys(vocabulary.en.terrains)

/** Terrains to choose from: the palette plus any the system's rules name. */
export function terrainChoices(system: TravelSystem): string[] {
  return [...new Set([...PALETTE, ...Object.keys(system.rules.terrains)])]
}

/** The same terrains in Map's palette groups, with no empty group. */
export function terrainChoiceGroups(system: TravelSystem) {
  const groupOf = (id: string) =>
    terrainGroup(DEFAULT_TERRAINS.find((terrain) => terrain.id === id) ?? { id })
  const choices = terrainChoices(system)
  return TERRAIN_GROUPS.map((id) => ({
    id,
    terrains: choices.filter((terrain) => groupOf(terrain) === id),
  })).filter((group) => group.terrains.length)
}

/** Kinds of line to choose from: the usual ones plus any the rules name. */
export function connectionChoices(system: TravelSystem): string[] {
  return [...new Set([...LINES, ...Object.keys(system.rules.connections ?? {})])]
}

/** Where a system's own names are read: the system and the language shown. */
export type NamedBy = { system: TravelSystem; locale: string }

/** The name the system gives a terrain, then the app's for the usual ones, then the id. */
export const terrainName = (t: Translate, id: string, by?: NamedBy): string =>
  (by && localize(by.system.rules.terrains[id]?.name, by.locale, 'en')) ||
  idText(t, `terrains.${id}`, id)

/** The name the system gives a kind of connection, then the app's, then the id. */
export const connectionName = (t: Translate, id: string, by?: NamedBy): string =>
  (by && localize(by.system.rules.connections?.[id]?.name, by.locale, 'en')) ||
  idText(t, `connectionKinds.${id}`, id)

/** Every terrain of Map's palettes by id, for their colours where there's no map. */
const PAINTED = new Map(
  Object.values(TERRAIN_SETS)
    .flat()
    .map((terrain) => [terrain.id, terrain.color]),
)

/**
 * A terrain's colour where there's no map to say it (Travel's way, a scene's place): the
 * colour Map's palettes give it; a terrain only a system names has none.
 */
export const paletteColor = (id: string): string | undefined => PAINTED.get(id)
