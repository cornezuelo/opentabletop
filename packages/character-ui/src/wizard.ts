import type { BuildArranged } from '@open-tabletop/character-engine'

/**
 * A character as it's being made step by step (`CharacterWizard`): its name, the values of
 * its sheet's build and how its array was arranged, what it chose of each choice, and the
 * seed its starting rolls are rolled with.
 */
export interface Made {
  name: string
  /** The build's values; absent until its step is right (or for a sheet without one). */
  values?: Record<string, number>
  arranged?: BuildArranged
  chosen: Record<string, string[]>
  seed: string
  /** Each table's own seed, once rolled again (absent: `seed`'s). */
  seeds?: Record<string, string>
  /** The row taken of each table by the player (absent: the one rolled). */
  rows?: Record<string, string>
  /** What it wrote, by the sheet's `texts` (absent: nothing). */
  texts?: Record<string, string>
}

/**
 * Where a character being made stands (`CharacterWizard`'s `initial` and `onstate`): the
 * step at hand and what each decided, even what isn't right yet, so it can be kept as a draft
 * and taken up again where it was left.
 */
export interface WizardState {
  at: number
  name: string
  values: Record<string, number>
  arranged: BuildArranged
  chosen: Record<string, string[]>
  seed: string
  seeds?: Record<string, string>
  rows?: Record<string, string>
  texts?: Record<string, string>
}
