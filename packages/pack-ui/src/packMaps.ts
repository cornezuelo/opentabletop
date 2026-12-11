import type { TravelSystem } from '@open-tabletop/session'

/** A map a system brings: an OTD bundle of its pack. */
export interface PackMap {
  /** Map id inside the bundle. */
  id: string
  name: string
  json: string
  /** The pack it comes in and its path there (`maps/frontier.otd.json`). */
  pack: string
  path: string
  /** The system that lists it. */
  system: TravelSystem
}

/**
 * The maps the systems list, each once (the first system that lists it): their examples
 * (`maps`) or the ones new maps start from (`startMaps`), read with `read` (a file of a pack
 * by its id and path); files missing or not a map are left out.
 */
export function packMaps(
  systems: TravelSystem[],
  list: 'maps' | 'startMaps',
  read: (pack: string, path: string) => string | undefined,
): PackMap[] {
  const out: PackMap[] = []
  for (const system of systems)
    for (const path of system[list] ?? []) {
      const pack = system.pack!
      if (out.some((m) => m.pack === pack && m.path === path)) continue
      const json = read(pack, path)
      if (!json) continue
      try {
        const map = (JSON.parse(json) as { maps?: { id: string; name?: string }[] }).maps?.[0]
        if (map) out.push({ id: map.id, name: map.name ?? map.id, json, pack, path, system })
      } catch {
        // Not JSON: the system's page in the Packs app says what's wrong with it.
      }
    }
  return out
}

/** Reads a file of a pack by the pack's id, for `packMaps`, from a pack library. */
export const packFileReader =
  (library: {
    rootOf(pack: string): string | undefined
    readFile(root: string, path: string): string | undefined
  }) =>
  (pack: string, path: string): string | undefined => {
    const root = library.rootOf(pack)
    return root === undefined ? undefined : library.readFile(root, path)
  }
