<script lang="ts">
  import {
    mainValue,
    valuesNow,
    type CharacterState,
    type Sheet,
  } from '@open-tabletop/character-engine'
  import { tooltip } from '@open-tabletop/ui-kit'
  import { characterValueView } from './display'
  import { idName, sheetText } from './texts'

  /**
   * A character's main value as a thin bar (a list's row under its name: who's hurt, at a
   * glance), with its name and number on hover. Nothing when its sheet has no main value
   * drawn against a top.
   */
  let { sheet, character, locale }: { sheet: Sheet; character: CharacterState; locale: string } =
    $props()

  const main = $derived(mainValue(sheet))
  const view = $derived(
    main
      ? characterValueView(
          sheet,
          { ...character, values: valuesNow(sheet, character) },
          main,
          locale,
        )
      : null,
  )
  const words = $derived(
    main && view
      ? `${sheetText(sheet.values[main]!.name, locale) ?? idName(main)}: ${view.value}${
          (view.of ?? view.max) ? `/${view.of ?? view.max}` : ''
        }`
      : '',
  )
</script>

{#if view?.fill !== undefined}
  <span class="bar" role="img" aria-label={words} use:tooltip={words}
    ><span
      class="fill"
      class:low={view.fill <= 0.34}
      style:width="{Math.max(0, Math.min(1, view.fill)) * 100}%"
    ></span></span
  >
{/if}

<style>
  .bar {
    display: block;
    width: 100%;
    max-width: 120px;
    height: 4px;
    margin-top: 3px;
    overflow: hidden;
    background: color-mix(in srgb, var(--text-muted) 25%, transparent);
    border-radius: 2px;
  }

  .fill {
    display: block;
    height: 100%;
    background: var(--accent);
  }

  .fill.low {
    background: var(--danger);
  }
</style>
