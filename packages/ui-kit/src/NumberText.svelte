<script lang="ts">
  import { tick } from 'svelte'

  /**
   * A number read as text, not a form's box (docs/ui-review.md §3.3): the figure alone at
   * rest; − and + beside it under the pointer or focus (always on a touch screen); a click on
   * the figure types a new one (Enter or leaving keeps it, Escape doesn't). The host keeps it
   * within its bounds: after typing, the figure shows what the value really is.
   */
  let {
    value,
    label,
    lessLabel,
    moreLabel,
    min,
    max,
    step = 1,
    onset,
  }: {
    value: number
    /** What it's called, for screen readers. */
    label: string
    /** The − and + buttons' names, for screen readers and their tooltips. */
    lessLabel: string
    moreLabel: string
    min?: number
    max?: number
    step?: number
    onset: (value: number) => void
  } = $props()

  let editing = $state(false)
  let input = $state<HTMLInputElement>()

  async function edit() {
    editing = true
    await tick()
    input?.focus()
    input?.select()
  }

  function done(keep: boolean) {
    if (!editing) return
    editing = false
    if (keep && input && input.value.trim() !== '') {
      const typed = Number(input.value)
      if (Number.isFinite(typed) && typed !== value) onset(typed)
    }
  }
</script>

<span class="number-text" class:editing>
  {#if editing}
    <input
      bind:this={input}
      type="number"
      step="any"
      aria-label={label}
      {min}
      {max}
      value={String(value)}
      onblur={() => done(true)}
      onkeydown={(e) => {
        if (e.key === 'Enter') done(true)
        else if (e.key === 'Escape') done(false)
      }}
    />
  {:else}
    <button
      type="button"
      class="step"
      aria-label={lessLabel}
      disabled={min !== undefined && value - step < min}
      onclick={() => onset(value - step)}>−</button
    >
    <button type="button" class="figure" aria-label="{label}: {value}" onclick={edit}
      >{value}</button
    >
    <button
      type="button"
      class="step"
      aria-label={moreLabel}
      disabled={max !== undefined && value + step > max}
      onclick={() => onset(value + step)}>+</button
    >
  {/if}
</span>

<style>
  .number-text {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .figure {
    min-width: 1.2em;
    padding: 0 2px;
    font-size: 17px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: inherit;
    text-align: center;
    background: none;
    border: none;
    border-radius: 4px;
    cursor: text;
  }

  .figure:hover,
  .figure:focus-visible {
    background: var(--panel-border);
    outline: none;
  }

  /* − and + keep their room, so the figure doesn't move when they show. */
  .step {
    width: 22px;
    height: 22px;
    padding: 0;
    font-size: 14px;
    line-height: 1;
    color: var(--text-muted);
    visibility: hidden;
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 50%;
    cursor: pointer;
  }

  .step:hover:not(:disabled) {
    color: var(--text);
    border-color: var(--accent);
  }

  .number-text:hover .step,
  .number-text:focus-within .step {
    visibility: visible;
  }

  input {
    width: 5em;
    font-size: 16px;
    text-align: center;
  }

  /* A finger's size, and always there: a touch screen has no pointer to hover with. */
  @media (pointer: coarse) {
    .step {
      width: 32px;
      height: 32px;
      font-size: 18px;
      visibility: visible;
    }
  }
</style>
