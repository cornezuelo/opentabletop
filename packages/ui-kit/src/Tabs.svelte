<script lang="ts" generics="Id extends string">
  import MoreMenu from './MoreMenu.svelte'
  import { vocabulary } from './vocabulary'

  /**
   * A row of tabs that never wraps: when its tabs don't fit the room it has (a side panel,
   * a narrow window), they're drawn closer together, and when even that doesn't fit, those
   * that fit stay in the row (the chosen one always) and the rest go under **More ▾**
   * (docs/ui-review.md §3.5). The host draws the tab's panel
   * with `id="<prefix>-panel"` and `aria-labelledby="<prefix>-tab-<chosen>"`. A tab's `count`
   * (what's new there) is shown beside its name when above 0, its room always kept, so a
   * count coming and going never turns the tabs into a choice.
   */
  let {
    tabs,
    value,
    label,
    prefix,
    locale,
    onchange,
  }: {
    tabs: { id: Id; label: string; count?: number }[]
    value: Id
    /** What the tabs are, for screen readers (and the choice's name when narrow). */
    label: string
    /** Prefix of the tabs' and panel's ids, unique in the page. */
    prefix: string
    /** The UI's language, for **More**. */
    locale: string
    onchange: (id: Id) => void
  } = $props()

  /** The room the row has, and what its tabs need side by side. */
  let room = $state(0)
  let needed = $state(0)
  /** What they need closer together. */
  let close = $state(0)
  // Not measured yet (rendered on a server, hidden): the tabs, as they usually fit.
  const tight = $derived(room > 0 && needed > room)
  const narrow = $derived(tight && close > room)
  /** Each tab's width closer together, and **More ▾**'s. */
  let widths = $state<number[]>([])
  let moreWidth = $state(0)
  const words = $derived(vocabulary[locale as keyof typeof vocabulary] ?? vocabulary.en)
  /** The tabs in the row when they don't all fit: the chosen one, then as many as fit, in order. */
  const shown = $derived.by(() => {
    if (!narrow) return tabs.map((t) => t.id)
    const at = tabs.findIndex((t) => t.id === value)
    let used = moreWidth + (widths[at] ?? 0) + 4
    const keep: Id[] = [value]
    tabs.forEach((tab, i) => {
      if (keep.includes(tab.id)) return
      const w = (widths[i] ?? 0) + 2
      if (used + w <= room) {
        used += w
        keep.push(tab.id)
      }
    })
    return tabs.filter((t) => keep.includes(t.id)).map((t) => t.id)
  })
  const hidden = $derived(tabs.filter((t) => !shown.includes(t.id)))
  /** What's new under **More**, together. */
  const hiddenCount = $derived(hidden.reduce((n, t) => n + (t.count ?? 0), 0))
</script>

<div class="tabs" bind:clientWidth={room}>
  <!-- The tabs side by side, out of sight, only to know whether they fit: in a box with no
       size, so tabs wider than the row never make what holds it scroll sideways. -->
  <div class="measure" aria-hidden="true">
    <div class="all" bind:clientWidth={needed}>
      {#each tabs as tab (tab.id)}<span class="tab"
          >{tab.label}{#if tab.count !== undefined}<span class="count">99</span>{/if}</span
        >{/each}
    </div>
    <div class="all tight" bind:clientWidth={close}>
      {#each tabs as tab, i (tab.id)}<span class="tab" bind:clientWidth={widths[i]}
          >{tab.label}{#if tab.count !== undefined}<span class="count">99</span>{/if}</span
        >{/each}
    </div>
    <div class="all tight">
      <span class="tab" bind:clientWidth={moreWidth}
        >{words.tabsMore} ▾<span class="count">99</span></span
      >
    </div>
  </div>
  <div class="row" class:tight role="tablist" aria-label={label}>
    {#each tabs.filter((t) => shown.includes(t.id)) as tab (tab.id)}
      <button
        role="tab"
        class="tab"
        id="{prefix}-tab-{tab.id}"
        aria-selected={value === tab.id}
        aria-controls="{prefix}-panel"
        class:on={value === tab.id}
        onclick={() => onchange(tab.id)}
        >{tab.label}{#if tab.count}<span class="count">{tab.count}</span>{/if}</button
      >
    {/each}
  </div>
  {#if hidden.length}
    <MoreMenu label={words.tabsMore} plain align="right">
      {#snippet button()}{words.tabsMore} ▾{#if hiddenCount}<span class="count">{hiddenCount}</span
          >{/if}{/snippet}
      {#each hidden as tab (tab.id)}
        <button onclick={() => onchange(tab.id)}
          >{tab.label}{#if tab.count}<span class="count">{tab.count}</span>{/if}</button
        >
      {/each}
    </MoreMenu>
  {/if}
</div>

<style>
  .tabs {
    position: relative;
    display: flex;
    align-items: end;
    min-width: 0;
    border-bottom: 1px solid var(--panel-border);
  }

  .row {
    display: flex;
    flex-wrap: nowrap;
    gap: 2px;
    min-width: 0;
  }

  .measure {
    position: absolute;
    width: 0;
    height: 0;
    overflow: hidden;
    visibility: hidden;
    pointer-events: none;
  }

  .all {
    display: inline-flex;
    gap: 2px;
    width: max-content;
    white-space: nowrap;
  }

  .tab {
    flex: none;
    margin-bottom: -1px;
    padding: 5px 10px;
    font-size: 12px;
    white-space: nowrap;
    color: var(--text-muted);
    background: none;
    border: 1px solid transparent;
    border-radius: 6px 6px 0 0;
    cursor: pointer;
  }

  /* Closer together where they'd otherwise not fit. */
  .tight .tab {
    padding: 5px 5px;
  }

  .tight .count {
    margin-left: 3px;
  }

  .tab.on {
    color: var(--accent);
    background: var(--bg);
    border-color: var(--panel-border);
    border-bottom-color: var(--bg);
  }

  .count {
    display: inline-block;
    min-width: 16px;
    margin-left: 5px;
    padding: 0 4px;
    font-size: 10px;
    line-height: 16px;
    text-align: center;
    color: var(--bg);
    background: var(--accent);
    border-radius: 8px;
  }
</style>
