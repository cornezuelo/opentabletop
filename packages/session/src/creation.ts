import type { RollStartTable, StartRolled } from '@open-tabletop/character-engine'
import { OracleError, type OracleEngine } from '@open-tabletop/oracle-engine'
import { seeded } from '@open-tabletop/random'
import { onceRoller, resolveChange } from '@open-tabletop/variables'
import { effectsOf } from './effects'
import { definitionId } from './refs'

/**
 * Rolls a sheet's `tables` as a character is made (character-engine's `RollStartTable`), on
 * the Oracle: each table with a randomness of its own from `seed` and the table's id (the same
 * seed, the same result, so the sheet shown beside the steps is the character made), seeing
 * the character as `self.*` and what was chosen as `chosen.*`. Its result's text, and its
 * effects with their dice rolled (`self.values.might: '{{1d3}}'` → a number); the table's
 * id written `table.<id>` is the sheet's own pack's.
 */
export function startTableRoller(options: {
  oracle: OracleEngine
  /** The sheet's id (`pack/id`): its pack is the one a short reference names. */
  sheet: string
  /** The seed of each table's roll, by the table's id (absent: `seed`). */
  seeds?: Record<string, string>
  seed: string
  locale?: string
}): RollStartTable {
  const pack = options.sheet.includes('/') ? options.sheet.split('/')[0] : undefined
  return (id, table, context) => {
    const random = seeded(`${options.seeds?.[id] ?? options.seed}|tables.${id}`)
    try {
      const out = options.oracle.resolve(definitionId(table.table, pack), context, undefined, {
        ...(options.locale && { locale: options.locale }),
        random,
      })
      const value = out.resolution.value
      const roller = onceRoller(random)
      const seen = { ...context, ...value }
      const effects: StartRolled['effects'] = {}
      for (const [path, written] of Object.entries(effectsOf(value))) {
        if (!path.startsWith('self.')) continue
        const change = resolveChange(written, seen, roller)
        effects[path] = typeof change === 'number' ? change : String(change)
      }
      return { text: out.resolution.text, effects }
    } catch (error) {
      if (!(error instanceof OracleError)) throw error
      return { effects: {}, error: error.message }
    }
  }
}
