<script lang="ts">
  import { tooltip } from './tooltip'

  /**
   * A list's filter by tags: the tags its entries have, as pills; choosing some keeps only
   * the entries that have every one chosen (`hasTags`). Nothing is shown when no entry has a tag.
   * Many tags are folded to the first few (those chosen first) and a pill that shows the rest
   * (`+N`), so they don't push the list far down (on a phone, a whole screen of them).
   */
  let {
    tags,
    chosen,
    label,
    clear,
    onchange,
  }: {
    /** Every tag the list's entries have. */
    tags: readonly string[]
    chosen: readonly string[]
    /** What the pills are, for screen readers. */
    label: string
    /** The name of the button that clears the choice. */
    clear: string
    onchange: (chosen: string[]) => void
  } = $props()

  /** How many pills are shown while folded. */
  const FOLDED = 12
  let open = $state(false)
  const all = $derived([...new Set([...chosen, ...tags])].sort((a, b) => a.localeCompare(b)))
  const folds = $derived(all.length > FOLDED + 2)
  const shown = $derived(
    !folds || open
      ? all
      : [
          ...chosen,
          ...all.filter((t) => !chosen.includes(t)).slice(0, Math.max(0, FOLDED - chosen.length)),
        ].sort((a, b) => a.localeCompare(b)),
  )
  const toggle = (tag: string) =>
    onchange(chosen.includes(tag) ? chosen.filter((t) => t !== tag) : [...chosen, tag])
</script>

{#if shown.length}
  <div class="tag-filter" role="group" aria-label={label}>
    {#each shown as tag (tag)}
      <button
        class="pill"
        class:on={chosen.includes(tag)}
        aria-pressed={chosen.includes(tag)}
        onclick={() => toggle(tag)}>{tag}</button
      >
    {/each}
    {#if folds}
      <button
        class="pill more"
        aria-expanded={open}
        aria-label={label}
        onclick={() => (open = !open)}>{open ? '−' : `+${all.length - shown.length}`}</button
      >
    {/if}
    {#if chosen.length}
      <button class="clear" use:tooltip={clear} aria-label={clear} onclick={() => onchange([])}
        >×</button
      >
    {/if}
  </div>
{/if}

<style>
  .tag-filter {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .pill,
  .clear {
    padding: 0 7px;
    font-size: 11px;
    line-height: 18px;
    color: var(--text-muted);
    background: none;
    border: 1px solid var(--panel-border);
    border-radius: 9px;
    cursor: pointer;
  }

  .pill.on {
    color: var(--accent);
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 12%, transparent);
  }

  .clear {
    border-color: transparent;
  }

  .more {
    border-style: dashed;
  }

  /* Pills a finger can hit. */
  @media (pointer: coarse) {
    .pill,
    .clear {
      padding: 0 10px;
      font-size: 13px;
      line-height: 28px;
      border-radius: 14px;
    }
  }
</style>
