<script lang="ts">
  import {
    fieldBounds,
    type Catalogue,
    type CharacterState,
    type ItemState,
    type Sheet,
  } from '@open-tabletop/character-engine'
  import { valueView } from './display'
  import { idName, itemName, sheetText } from './texts'
  import ValueControl from './ValueControl.svelte'

  /**
   * One of a character's cards at a glance (a fight's track: an objective, a vow): its name,
   * one field drawn as the sheet says (`main`: a track counted in boxes, `3/10`) and others
   * said beside it (`glance`: a rank, by its level's name). Drawn, never changed: a click
   * goes to whatever holds it.
   */
  let {
    sheet,
    character,
    item,
    main,
    glance = [],
    catalogues = [],
    locale,
    holder = '',
  }: {
    sheet: Sheet | undefined
    /** Who holds it: its fields' bounds may be values of theirs. */
    character: CharacterState
    item: ItemState
    main: string
    glance?: readonly string[]
    catalogues?: readonly { id: string; def: Catalogue }[]
    locale: string
    /** Whose it is, said under its name when that matters (several in the party). */
    holder?: string
  } = $props()

  const fields = $derived(sheet?.items?.fields ?? {})
  const name = $derived(itemName(item, catalogues, locale))
  const viewOf = (id: string) =>
    valueView(
      fields[id] ?? {},
      item.fields[id] ?? 0,
      fieldBounds(sheet?.items, id, character.values, item),
      locale,
    )
  const label = (id: string) => sheetText(fields[id]?.name, locale) ?? idName(id)
  const view = $derived(fields[main] ? viewOf(main) : undefined)
  /** The fields said beside it, each by its level's name or its number. */
  const more = $derived(
    glance.flatMap((id) => {
      if (!fields[id] || item.fields[id] === undefined) return []
      const v = viewOf(id)
      const text =
        v.levels && v.level !== undefined
          ? (v.levels[v.level]?.name ?? '')
          : v.max !== undefined
            ? `${v.value}/${v.max}`
            : String(v.value)
      return [{ id, name: label(id), text }]
    }),
  )
</script>

<div class="item-glance">
  <span class="name">{name}</span>
  {#if holder}<span class="holder">{holder}</span>{/if}
  {#if more.length}
    <p class="more">
      {#each more as m, i (m.id)}{#if i}<span aria-hidden="true"> · </span>{/if}<span
          ><span class="sr">{m.name}: </span><strong>{m.text}</strong></span
        >{/each}
    </p>
  {/if}
  {#if view}
    <span class="main" aria-label={label(main)} inert>
      <ValueControl {view} label={label(main)} {locale} disabled onset={() => {}} />
      {#if view.display === 'ticks' && view.ticks && view.max !== undefined}
        <!-- A track is counted in boxes filled, as it's read. -->
        <span class="number"
          >{Math.floor(view.value / view.ticks)}/{Math.floor(view.max / view.ticks)}</span
        >
      {:else if view.max !== undefined}
        <span class="number">{view.value}/{view.max}</span>
      {/if}
    </span>
  {/if}
</div>

<style>
  .item-glance {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .name {
    overflow: hidden;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .holder,
  .more {
    margin: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  .more strong {
    font-weight: 600;
    color: var(--warning-text);
  }

  .main {
    display: flex;
    gap: 6px;
    align-items: center;
    font-size: 12px;
  }

  .main > :global(.control) {
    flex: 1;
    min-width: 0;
    pointer-events: none;
  }

  .number {
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
</style>
