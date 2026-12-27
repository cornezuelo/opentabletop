<script lang="ts">
  import { isTicked } from '@open-tabletop/character-engine'
  import { ClockDial, NumberText } from '@open-tabletop/ui-kit'
  import { levelValue, type ValueView } from './display'
  import { translator } from './i18n'

  /**
   * One number of a sheet drawn as the sheet says (`display:`): a number as text (− and + under the pointer, a click to type), the number
   * with its max, a bar, boxes, boxes of ticks, rating dots, a round dial, a choice of named levels or of
   * its steps (a die's sizes, `d8`, with `display: die`), a yes or no (`check`), in
   * the tone of the threshold it has reached. Clicking it asks for a new value (`onset`);
   * the host keeps it within its bounds.
   */
  let {
    view,
    label,
    locale,
    disabled = false,
    onset,
  }: {
    view: ValueView
    /** What it's called, for screen readers. */
    label: string
    locale: string
    disabled?: boolean
    onset: (value: number) => void
  } = $props()

  const t = translator(() => locale)
  const max = $derived(view.max ?? 0)
  /** What `of` and a bar show it against: its `of`, else its max. */
  const against = $derived(view.of ?? view.max)
  /** The boxes or dots, from 1 to its max. */
  const marks = $derived(Array.from({ length: Math.max(0, Math.round(max)) }, (_, i) => i + 1))
  /** Clicking the last filled mark empties it; never under the min. */
  const markTo = (mark: number) => Math.max(view.min ?? 0, mark === view.value ? mark - 1 : mark)
  const step = (by: number) => onset(view.value + by)
  /** A click on a bar: the value at that point of it. */
  function barAt(e: MouseEvent) {
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const from = Math.min(view.min ?? 0, 0)
    onset(Math.round(from + ((e.clientX - box.left) / box.width) * ((against ?? 0) - from)))
  }
</script>

<div class="control {view.display}" class:toned={!!view.tone} data-tone={view.tone}>
  {#if view.display === 'check'}
    {@const ticked = isTicked(view.value, view.min)}
    <button
      type="button"
      class="tick"
      class:on={ticked}
      role="checkbox"
      aria-checked={ticked}
      aria-label={label}
      {disabled}
      onclick={() => onset(ticked ? (view.min ?? 0) : (view.max ?? 1))}
      >{#if ticked}✓{/if}</button
    >
  {:else if view.display === 'of'}
    <span class="of">
      {#if disabled}<span class="read" aria-label={label}>{view.value}</span>{:else}<NumberText
          value={view.value}
          {label}
          lessLabel={t('less', { name: label })}
          moreLabel={t('more', { name: label })}
          min={view.min}
          max={view.max}
          {onset}
        />{/if}
      <span class="max">/ {against}</span>
    </span>
  {:else if view.display === 'bar'}
    <span class="bar-row">
      {#if !disabled}<button
          type="button"
          class="step"
          aria-label={t('less', { name: label })}
          onclick={() => step(-1)}>−</button
        >{/if}
      {#if disabled}
        <!-- Only drawn (a card at a glance): no button, so what holds it takes the click. -->
        <span class="bar drawn" role="img" aria-label={`${label}: ${view.value} / ${against}`}>
          <span class="fill" style:width="{(view.fill ?? 0) * 100}%"></span>
          <span class="count">{view.value} / {against}</span>
        </span>
      {:else}
        <button
          type="button"
          class="bar"
          aria-label={`${label}: ${view.value} / ${against}`}
          onclick={barAt}
        >
          <span class="fill" style:width="{(view.fill ?? 0) * 100}%"></span>
          <span class="count">{view.value} / {against}</span>
        </button>
      {/if}
      {#if !disabled}<button
          type="button"
          class="step"
          aria-label={t('more', { name: label })}
          onclick={() => step(1)}>+</button
        >{/if}
    </span>
  {:else if view.display === 'boxes' || view.display === 'pips'}
    <div class="marks" role="group" aria-label={label}>
      {#each marks as mark (mark)}
        <button
          type="button"
          class:on={mark <= view.value}
          aria-label={t('box', { value: mark, max })}
          aria-pressed={mark <= view.value}
          {disabled}
          onclick={() => onset(markTo(mark))}
        ></button>
      {/each}
    </div>
  {:else if view.display === 'ticks' && view.boxes && view.ticks}
    {@const per = view.ticks}
    <span class="ticks-row">
      {#if !disabled}<button
          type="button"
          class="step"
          aria-label={t('less', { name: label })}
          onclick={() => step(-1)}>−</button
        >{/if}
      <span class="marks" role="group" aria-label={`${label}: ${view.value} / ${view.max}`}>
        {#each view.boxes as filled, i (i)}
          <button
            type="button"
            class="tick-box"
            class:on={filled === per}
            aria-label={t('box', { value: i + 1, max: view.boxes.length })}
            aria-pressed={filled === per}
            {disabled}
            onclick={() =>
              onset(
                Math.max(view.min ?? 0, view.value === (i + 1) * per ? i * per : (i + 1) * per),
              )}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              {#if filled >= 1}<line x1="3" y1="3" x2="13" y2="13" />{/if}
              {#if filled >= 2}<line x1="13" y1="3" x2="3" y2="13" />{/if}
              {#if filled >= 3}<line x1="8" y1="2" x2="8" y2="14" />{/if}
              {#if filled >= 4}<line x1="2" y1="8" x2="14" y2="8" />{/if}
            </svg>
          </button>
        {/each}
      </span>
      {#if !disabled}<button
          type="button"
          class="step"
          aria-label={t('more', { name: label })}
          onclick={() => step(1)}>+</button
        >{/if}
    </span>
  {:else if view.display === 'dial'}
    <span class="dial-row">
      <ClockDial
        segments={max}
        filled={view.value}
        size={40}
        {label}
        onfill={disabled ? undefined : (n) => onset(Math.max(view.min ?? 0, n))}
      />
      <span class="count">{view.value} / {view.max}</span>
    </span>
  {:else if view.display === 'levels' && view.levels}
    <select
      aria-label={label}
      value={view.level === undefined ? '' : String(view.level)}
      {disabled}
      onchange={(e) => onset(levelValue(Number(e.currentTarget.value), view.min))}
    >
      {#if view.level === undefined}<option value="">{view.value}</option>{/if}
      {#each view.levels as level, i (level.id)}
        <option value={String(i)}>{level.name}</option>
      {/each}
    </select>
  {:else if view.steps}
    <select
      aria-label={label}
      value={String(view.value)}
      {disabled}
      onchange={(e) => onset(Number(e.currentTarget.value))}
    >
      {#if !view.steps.includes(view.value)}<option value={String(view.value)}>{view.value}</option
        >{/if}
      {#each view.steps as n (n)}
        <option value={String(n)}>{view.display === 'die' ? `d${n}` : n}</option>
      {/each}
    </select>
  {:else}
    {#if view.display === 'die'}<span class="die">d</span>{/if}
    <!-- Only drawn (made of others, a card at a glance): the number, not a box to type in. -->
    {#if disabled}<span class="read" aria-label={label}>{view.value}</span>{:else}<NumberText
        value={view.value}
        {label}
        lessLabel={t('less', { name: label })}
        moreLabel={t('more', { name: label })}
        min={view.min}
        max={view.max}
        {onset}
      />{/if}
  {/if}
</div>

<style>
  .tick {
    width: 22px;
    height: 22px;
    padding: 0;
    font-size: 15px;
    font-weight: 700;
    line-height: 1;
    color: var(--bg);
    background: var(--bg);
    border: 1.5px solid var(--text-muted);
    border-radius: 4px;
    cursor: pointer;
  }

  .tick.on {
    background: var(--accent);
    border-color: var(--accent);
  }

  .tick:disabled {
    cursor: default;
    opacity: 0.8;
  }

  @media (pointer: coarse) {
    .tick {
      width: 32px;
      height: 32px;
    }
  }

  /* A tone is the theme's colour for it, put in place of the accent (dials take it too). */
  .control[data-tone='good'] {
    --accent: var(--good);
  }

  .control[data-tone='warning'] {
    --accent: var(--warning);
  }

  .control[data-tone='danger'] {
    --accent: var(--danger);
  }

  .toned .read,
  .toned :global(.number-text),
  .toned select,
  .toned .count {
    color: var(--accent);
  }

  select {
    width: 100%;
    min-width: 0;
  }

  .control.die,
  .ticks-row,
  .of,
  .bar-row,
  .dial-row {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .read {
    padding: 2px 0;
    font-size: 16px;
    font-variant-numeric: tabular-nums;
    color: var(--text);
  }

  .die,
  .max,
  .count {
    color: var(--text-muted);
    white-space: nowrap;
  }

  .bar {
    position: relative;
    flex: 1;
    height: 18px;
    padding: 0;
    overflow: hidden;
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 9px;
    cursor: pointer;
  }

  /* Its tone on the frame too, so an empty bar still shows it. */
  .toned .bar {
    border-color: var(--accent);
  }

  .bar.drawn {
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: inherit;
  }

  .fill {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--accent);
    transition: width 0.12s;
  }

  .bar .count {
    position: relative;
    font-size: 11px;
    color: var(--text);
    text-shadow: 0 0 3px var(--bg);
  }

  .step {
    padding: 0 6px;
    color: var(--text-muted);
    background: none;
    border: none;
    cursor: pointer;
  }

  .marks {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
  }

  .marks button {
    width: 16px;
    height: 16px;
    padding: 0;
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 4px;
    cursor: pointer;
  }

  .pips .marks button {
    border-radius: 50%;
  }

  .marks button.on {
    background: var(--accent);
    border-color: var(--accent);
  }

  .tick-box svg {
    display: block;
    width: 100%;
    height: 100%;
    stroke: var(--accent);
    stroke-width: 2;
    stroke-linecap: round;
  }

  .marks button.tick-box.on {
    background: var(--bg);
  }

  .marks button:disabled {
    cursor: default;
  }

  /* A finger's size on a touch screen: boxes, pips, the bar and its − and +; those only
     drawn (a card at a glance) stay small. */
  @media (pointer: coarse) {
    .marks:has(button:enabled) {
      gap: 6px;
    }

    .marks button:enabled {
      width: 28px;
      height: 28px;
    }

    .bar:not(.drawn) {
      height: 28px;
      border-radius: 14px;
    }

    .step {
      min-width: 36px;
      min-height: 36px;
      font-size: 18px;
    }
  }
</style>
