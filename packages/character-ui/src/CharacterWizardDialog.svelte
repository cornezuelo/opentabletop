<script lang="ts">
  import type { TravelSystem } from '@open-tabletop/session'
  import type { OracleEngine } from '@open-tabletop/oracle-engine'
  import { portal } from '@open-tabletop/ui-kit'
  import NewCharacterWizard from './NewCharacterWizard.svelte'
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

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      oncancel()
    }
  }}
/>

<div class="wizard-dialog" use:portal role="dialog" aria-modal="true" aria-label={title}>
  <div class="box">
    <NewCharacterWizard
      {system}
      {title}
      {create}
      {locale}
      {oracle}
      {initial}
      {oncancel}
      {oncreate}
    />
  </div>
</div>

<style>
  .wizard-dialog {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 24px 16px;
    overflow: auto;
    background: rgb(0 0 0 / 0.55);
  }

  .box {
    width: min(1100px, 100%);
    padding: 16px 20px 20px;
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 10px;
    box-shadow: 0 12px 40px rgb(0 0 0 / 0.5);
  }
</style>
