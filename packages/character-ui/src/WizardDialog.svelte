<script lang="ts">
  import type { Snippet } from 'svelte'
  import { portal } from '@open-tabletop/ui-kit'

  /** The box a wizard opens in over the page: Escape leaves it. */
  let { title, oncancel, children }: { title: string; oncancel: () => void; children: Snippet } =
    $props()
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
  <div class="box">{@render children()}</div>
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
