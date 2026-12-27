import { resolveRef, type Registry } from '@open-tabletop/oracle-engine'
import { definitionId } from '@open-tabletop/session'

/**
 * The full id (`pack/id`) of the roll mode a ref written in `pack` names: its own, or a
 * dependency's (`roll-modes.advantage` in a pack that depends on Core is Core's), as rolling
 * finds it.
 */
export const modeOf = (registry: Registry, pack: string, ref: string): string =>
  resolveRef(
    registry,
    pack,
    ref,
    (kind, id) => kind === 'roll-modes' && registry.rollModes.has(id),
  ) ?? definitionId(ref, pack)
