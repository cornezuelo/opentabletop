<script lang="ts" module>
  /** One choice of a `Select`. */
  export interface SelectOption {
    value: string
    /** What it's called, in words. */
    label: string
    /** A quiet line under it (what it does, what it costs). */
    detail?: string
    /** Why it can't be chosen now, in words: shown under it, greyed. Absent: it can. */
    unavailable?: string
    /** The group it's listed under (terrains by kind, trips by campaign): a heading above the first of each. */
    group?: string
  }
</script>

<script lang="ts">
  /**
   * A choice among a few, drawn by us, not the browser (docs/ui-review.md §3.5): a button with
   * what's chosen and **▾**, opening a list under it (above it near the window's foot). A choice
   * that can't be taken now shows greyed, with why in words. Arrows move, Enter chooses,
   * Escape closes, typing finds a choice by its first letters; a click outside closes it.
   */
  let {
    value,
    options,
    label,
    disabled = false,
    placeholder = '',
    wide = false,
    onchange,
  }: {
    value: string
    options: readonly SelectOption[]
    /** What it chooses, for screen readers. */
    label: string
    disabled?: boolean
    /** Shown while nothing is chosen. */
    placeholder?: string
    /** As wide as where it sits (a form's field), not as its words. */
    wide?: boolean
    onchange: (value: string) => void
  } = $props()

  const uid = $props.id()
  let open = $state(false)
  let up = $state(false)
  /** The choice the keyboard is on. */
  let active = $state(0)
  let root: HTMLDivElement
  let toggle: HTMLButtonElement

  const chosen = $derived(options.find((o) => o.value === value))
  const takeable = (i: number) => !!options[i] && !options[i].unavailable

  function show() {
    if (disabled) return
    const box = toggle.getBoundingClientRect()
    up = box.bottom + Math.min(320, options.length * 40) > window.innerHeight && box.top > 240
    active = Math.max(
      0,
      options.findIndex((o) => o.value === value),
    )
    open = true
  }
  function choose(i: number) {
    if (!takeable(i)) return
    open = false
    toggle.focus()
    if (options[i].value !== value) onchange(options[i].value)
  }
  function move(by: number) {
    for (let n = 1; n <= options.length; n++) {
      const i = (active + by * n + options.length * n) % options.length
      if (takeable(i)) {
        active = i
        return
      }
    }
  }
  let typed = ''
  let typedAt = 0
  function find(key: string) {
    const now = Date.now()
    typed = (now - typedAt < 800 ? typed : '') + key.toLowerCase()
    typedAt = now
    const i = options.findIndex((o, n) => takeable(n) && o.label.toLowerCase().startsWith(typed))
    if (i >= 0) active = i
  }
  function keydown(e: KeyboardEvent) {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        show()
      }
      return
    }
    if (e.key === 'Escape' || e.key === 'Tab') open = false
    else if (e.key === 'ArrowDown') move(1)
    else if (e.key === 'ArrowUp') move(-1)
    else if (e.key === 'Enter' || e.key === ' ') choose(active)
    else if (e.key.length === 1) find(e.key)
    else return
    if (e.key !== 'Tab') e.preventDefault()
  }
</script>

<svelte:window
  onpointerdown={(e) => {
    if (open && !root.contains(e.target as Node)) open = false
  }}
/>

<div class="select" class:wide bind:this={root}>
  <button
    type="button"
    class="toggle"
    bind:this={toggle}
    role="combobox"
    aria-label={label}
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-controls="{uid}-list"
    aria-activedescendant={open ? `${uid}-${active}` : undefined}
    {disabled}
    onclick={() => (open ? (open = false) : show())}
    onkeydown={keydown}
    ><span class="chosen" class:empty={!chosen}>{chosen?.label ?? (value || placeholder)}</span
    ><span class="caret" aria-hidden="true">▾</span></button
  >
  {#if open}
    <ul class="list" class:up id="{uid}-list" role="listbox" aria-label={label}>
      {#each options as option, i (option.value)}
        {#if option.group !== undefined && option.group !== options[i - 1]?.group}
          <li class="group" role="presentation">{option.group}</li>
        {/if}
        <li
          id="{uid}-{i}"
          role="option"
          aria-selected={option.value === value}
          aria-disabled={!!option.unavailable}
          class:active={i === active}
          class:unavailable={!!option.unavailable}
          onpointerenter={() => takeable(i) && (active = i)}
          onclick={() => choose(i)}
          onkeydown={keydown}
        >
          <span class="label"
            >{option.label}{#if option.value === value}<span class="tick" aria-hidden="true">✓</span
              >{/if}</span
          >
          {#if option.unavailable}<span class="why">{option.unavailable}</span>
          {:else if option.detail}<span class="detail">{option.detail}</span>{/if}
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .group {
    padding: 8px 10px 2px;
    font-size: 11px;
    font-weight: 600;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    cursor: default;
  }

  .select {
    position: relative;
    display: inline-block;
    max-width: 100%;
  }

  .wide {
    display: block;
    width: 100%;
  }

  .wide .toggle {
    width: 100%;
  }

  .toggle {
    display: inline-flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    max-width: 100%;
    padding: 4px 8px 4px 10px;
    font: inherit;
    font-size: 13px;
    color: var(--text);
    text-align: left;
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  .toggle:hover:not(:disabled),
  .toggle[aria-expanded='true'] {
    border-color: var(--accent);
  }

  .toggle:disabled {
    cursor: default;
    opacity: 0.6;
  }

  .chosen {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .chosen.empty {
    color: var(--text-muted);
  }

  .caret {
    font-size: 11px;
    color: var(--text-muted);
  }

  .list {
    position: absolute;
    z-index: 20;
    top: calc(100% + 4px);
    left: 0;
    min-width: max(100%, 180px);
    max-width: min(360px, 90vw);
    max-height: 320px;
    margin: 0;
    padding: 4px;
    overflow-y: auto;
    list-style: none;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 8px;
    box-shadow: 0 10px 28px rgb(0 0 0 / 0.45);
  }

  .list.up {
    top: auto;
    bottom: calc(100% + 4px);
  }

  li {
    display: flex;
    flex-direction: column;
    gap: 1px;
    padding: 6px 10px;
    font-size: 13px;
    color: var(--text);
    border-radius: 5px;
    cursor: pointer;
  }

  li.active {
    background: var(--panel-border);
  }

  li.unavailable {
    color: var(--text-muted);
    cursor: default;
  }

  .label {
    display: flex;
    gap: 8px;
    justify-content: space-between;
  }

  .tick {
    color: var(--accent);
  }

  .detail,
  .why {
    font-size: 12px;
    color: var(--text-muted);
  }

  .why {
    font-style: italic;
  }

  @media (pointer: coarse) {
    .toggle {
      min-height: 36px;
    }

    li {
      padding: 10px 12px;
    }
  }
</style>
