<script lang="ts" generics="T">
  import { dragHandle } from './dragDrop'
  import { tooltip } from './tooltip'

  /**
   * The handle (⠿) an entry of a list is dragged by, with a mouse or a finger
   * (`dragDrop.ts`): it's dropped on a `use:dropTarget` of the same `list`. On a touch screen
   * it's a finger's size.
   */
  let {
    list,
    data,
    label,
    ghost,
    onstart,
    onend,
  }: {
    list: string
    data: T
    /** Its name, said and shown as a tooltip ("Drag to move"). */
    label: string
    /** The entry shown moving, found from the handle by a selector (default: its parent). */
    ghost?: string
    onstart?: () => void
    onend?: () => void
  } = $props()
</script>

<span
  class="grip"
  role="button"
  tabindex="-1"
  aria-label={label}
  use:dragHandle={{ list, data, ghost, onstart, onend }}
  use:tooltip={label}>⠿</span
>

<style>
  .grip {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    padding: 0 2px;
    color: var(--text-muted);
    cursor: grab;
    user-select: none;
    touch-action: none;
  }

  .grip:hover {
    color: var(--text);
  }

  @media (pointer: coarse) {
    .grip {
      min-width: 36px;
      min-height: 36px;
      font-size: 18px;
    }
  }

  :global(body.ott-dragging),
  :global(body.ott-dragging *) {
    cursor: grabbing !important;
    user-select: none !important;
  }
</style>
