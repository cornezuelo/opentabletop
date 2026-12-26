import type { RollStartTable, StartRolled } from '@open-tabletop/character-engine'
import { OracleError, type OracleEngine } from '@open-tabletop/oracle-engine'
import { randomInt, seeded } from '@open-tabletop/random'
import { namedPath, onceRoller, resolveChange } from '@open-tabletop/variables'
import { effectsOf } from './effects'
import { definitionId } from './refs'

/**
 * Rolls a sheet's `tables` as a character is made (character-engine's `RollStartTable`), on
 * the Oracle: each table with a randomness of its own from `seed` and the table's id (the same
 * seed, the same result, so the sheet shown beside the steps is the character made), seeing
 * the character as `self.*` and what was chosen as `chosen.*`. Its result's text, and its
 * effects with their dice rolled (`self.values.might: '{{1d3}}'` → a number); the table's
 * id written `table.<id>` is the sheet's own pack's. A table its row leads to that is chosen
 * (`choose:`) is the player's to choose, in the same step (`rows`, by `<step>>pack/table`):
 * until they do, one of its rows at random, from the same seed.
 */
export function startTableRoller(options: {
  oracle: OracleEngine
  /** The sheet's id (`pack/id`): its pack is the one a short reference names. */
  sheet: string
  /** The seed of each table's roll, by the table's id (absent: `seed`). */
  seeds?: Record<string, string>
  /**
   * The row the player took of each table instead of rolling it, by the table's id; of a
   * chosen table a row leads to, by `<id>>pack/table`.
   */
  rows?: Record<string, string>
  seed: string
  locale?: string
}): RollStartTable {
  const pack = options.sheet.includes('/') ? options.sheet.split('/')[0] : undefined
  return (id, table, context) => {
    const ref = definitionId(table.table, pack)
    const locale = { ...(options.locale && { locale: options.locale }) }
    const may = !table.rolledOnly
    const random = seeded(`${options.seeds?.[id] ?? options.seed}|tables.${id}`)
    try {
      // Only chosen: nothing comes up until the player takes one of those that hold now.
      if (table.chosenOnly) {
        const rows = options.oracle.rows(ref, context, locale)
        if (!rows.some((row) => row.id === options.rows?.[id])) return { effects: {}, rows }
      }
      // A chosen table a row leads to: the player's row, else one at random (seeded).
      const choices: NonNullable<StartRolled['choices']> = []
      const out = options.oracle.resolve(ref, context, undefined, {
        ...locale,
        random,
        ...(may && options.rows?.[id] !== undefined && { row: options.rows[id] }),
        yoursChoice: (wanted) => {
          const key = `${id}>${wanted.table}`
          const keys = wanted.options.map((o) => o.key)
          const theirs = options.rows?.[key]
          const row =
            theirs !== undefined && keys.includes(theirs)
              ? theirs
              : keys[
                  randomInt(
                    seeded(`${options.seeds?.[id] ?? options.seed}|${key}`),
                    0,
                    keys.length - 1,
                  )
                ]!
          choices.push({
            key,
            table: wanted.table,
            name: options.oracle.nameOf(wanted.table, options.locale),
            rows: wanted.options.map((o) => ({ id: o.key, text: o.text ?? o.key })),
            row,
          })
          return row
        },
      })
      const value = out.resolution.value
      const roller = onceRoller(random)
      const seen = { ...context, ...value }
      const effects: StartRolled['effects'] = {}
      for (const [named, written] of Object.entries(effectsOf(value))) {
        if (!named.startsWith('self.')) continue
        // One named by what came up (`self.items[found]`).
        const path = (named.includes('[') && namedPath(seen, named)) || named
        const change = resolveChange(written, seen, roller)
        effects[path] = typeof change === 'number' ? change : String(change)
      }
      const rows = may ? options.oracle.rows(ref, context, locale) : []
      return {
        text: out.resolution.text,
        effects,
        ...(out.resolution.entry !== undefined && { row: out.resolution.entry }),
        ...(rows.length > 1 && { rows }),
        ...(choices.length && { choices }),
      }
    } catch (error) {
      if (!(error instanceof OracleError)) throw error
      return { effects: {}, error: error.message }
    }
  }
}

/**
 * What a table suggests for something a character writes (a sheet's `texts.<id>.suggest`):
 * its result's text, rolled on the Oracle with the character as `self.*`; undefined when it
 * can't be rolled.
 */
export function suggestText(options: {
  oracle: OracleEngine
  /** The sheet's id (`pack/id`): its pack is the one a short reference names. */
  sheet: string
  ref: string
  self?: Record<string, unknown>
  locale?: string
}): string | undefined {
  const pack = options.sheet.includes('/') ? options.sheet.split('/')[0] : undefined
  try {
    const out = options.oracle.resolve(
      definitionId(options.ref, pack),
      { self: options.self ?? {} },
      undefined,
      { ...(options.locale && { locale: options.locale }) },
    )
    return out.resolution.text || undefined
  } catch (error) {
    if (!(error instanceof OracleError)) throw error
    return undefined
  }
}
