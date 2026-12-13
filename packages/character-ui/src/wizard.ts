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
}
