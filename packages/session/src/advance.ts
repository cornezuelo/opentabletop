import {
  advanceCharacter,
  advanceSheet,
  type CharacterState,
  type MadeStep,
  type Sheet,
} from '@open-tabletop/character-engine'
import type { OracleEngine } from '@open-tabletop/oracle-engine'
import { startTableRoller } from './creation'
import { partyOf, startChoices, type StartChoice, type TravelSystem } from './trip'

/** What's decided as a character gets better: what it spreads, takes, chooses and writes. */
export interface AdvanceDecided {
  /** What its tables' rolls are rolled with. */
  seed: string
  values?: Record<string, number>
  chosen?: Record<string, string[]>
  /** The row taken of each table. */
  rows?: Record<string, string>
  /** Each table's own seed, once rolled again. */
  seeds?: Record<string, string>
  texts?: Record<string, string>
  /** Rolls its tables (absent: none is). */
  oracle?: OracleEngine
  locale?: string
}

/** What an advance of a sheet chooses among the system's catalogues, with each one's entries. */
export const advanceChoices = (system: TravelSystem, sheet: Sheet, id: string): StartChoice[] =>
  startChoices(system, advanceSheet(sheet, id))

/** The entries of each choice of a catalogue, as the character engine takes them (`offers`). */
export const offersOf = (choices: readonly StartChoice[]): Record<string, string[]> =>
  Object.fromEntries(
    choices.flatMap((c) => (c.choice.from.startsWith('self.') ? [] : [[c.id, c.entries]])),
  )

/**
 * A character getting better (its sheet's `advances.<id>`) with what was decided step by step,
 * and how each step went: its tables rolled on the Oracle, its choices among the system's
 * catalogues.
 */
export function advanceMember(
  system: TravelSystem,
  sheet: { id: string; def: Sheet },
  state: CharacterState,
  id: string,
  { seed, values, chosen, rows, seeds, texts, oracle, locale }: AdvanceDecided,
): { character: CharacterState; steps: MadeStep[] } {
  return advanceCharacter(sheet.def, state, id, {
    items: partyOf(system).items,
    offers: offersOf(advanceChoices(system, sheet.def, id)),
    seed,
    ...(chosen && { chosen }),
    ...(values && { values }),
    ...(texts && { texts }),
    ...(oracle && {
      roll: startTableRoller({
        oracle,
        sheet: sheet.id,
        seed,
        ...(seeds && { seeds }),
        ...(rows && { rows }),
        ...(locale && { locale }),
      }),
    }),
  })
}
