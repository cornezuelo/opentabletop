<script lang="ts">
  import type { TravelSystem } from '@open-tabletop/session'
  import type { OracleEngine } from '@open-tabletop/oracle-engine'
  import NewCharacterWizard from './NewCharacterWizard.svelte'
  import WizardDialog from './WizardDialog.svelte'
  import type { Made, WizardState } from './wizard'

  /**
   * A new character made step by step over the page (`NewCharacterWizard` in a dialog), for
   * the places that make one without a page of their own: a trip's **Add a character**, a
   * token's sheet, a new campaign's players. Escape or **Cancel** leaves it.
   */
  let {
    system,
    title,
    create,
    locale,
    oracle,
    initial,
    oncancel,
    oncreate,
  }: {
    system: TravelSystem
    title: string
    create: string
    locale: string
    /** The Oracle with the system's packs, to roll the sheet's `tables`. */
    oracle?: OracleEngine
    initial?: Partial<WizardState>
    oncancel: () => void
    oncreate: (made: Made) => void
  } = $props()
</script>

<WizardDialog {title} {oncancel}>
  <NewCharacterWizard {system} {title} {create} {locale} {oracle} {initial} {oncancel} {oncreate} />
</WizardDialog>
