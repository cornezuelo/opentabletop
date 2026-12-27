<script lang="ts">
  import {
    isTicked,
    mainValue,
    valuesNow,
    type CharacterState,
    type Sheet,
  } from '@open-tabletop/character-engine'
  import { durationText } from '@open-tabletop/ui-kit'
  import { characterValueView } from './display'
  import { translator } from './i18n'
  import { idName, sheetText } from './texts'
  import ValueControl from './ValueControl.svelte'

  /**
   * A character at a glance, where there's no room for its whole sheet (a fight's cards, the
   * party in rows): its name, its sheet's main value drawn as the sheet says (health as a
   * bar; a plain number with a top, as a bar too, `2 / 5`) and the conditions it has, each with what's left of one given for a while. `change`
   * is what just happened to its main value (`-2`), shown beside it for a moment. The value
   * is what it reads now (with what its conditions add), marked ↑ / ↓ when that's other than
   * what's kept; why is told on its whole sheet, never in a tooltip here.
   */
  let {
    sheet,
    character,
    locale,
    name = character.name ?? character.id,
    change = 0,
    gear = [],
    hide = [],
  }: {
    sheet: Sheet | undefined
    character: CharacterState
    locale: string
    name?: string
    change?: number
    /** What it carries, by name, said under it (a foe's weapon and armour); none: nothing. */
    gear?: readonly string[]
    /** Conditions not listed here, said otherwise by whatever holds it (a fight's position). */
    hide?: readonly string[]
  } = $props()

  const t = translator(() => locale)
  /** Displays that don't say their number themselves: it's said beside them (`3/5`). */
  const COUNTED = ['boxes', 'ticks', 'pips', 'dial']
  /** Displays drawn as marks; any other (a number, a level, a die) is said as text, never a box. */
  const DRAWN = ['bar', 'boxes', 'ticks', 'pips', 'dial']
  const main = $derived(sheet ? mainValue(sheet) : undefined)
  /** What it reads now (a condition adding to it), and whether that's other than what's kept. */
  const now = $derived(sheet ? valuesNow(sheet, character) : character.values)
  const moved = $derived(main ? (now[main] ?? 0) - (character.values[main] ?? 0) : 0)
  const view = $derived(
    sheet && main ? characterValueView(sheet, { ...character, values: now }, main, locale) : null,
  )
  /** Plain numbers with a top (a max, or what it's drawn against): drawn as a bar at a glance. */
  const PLAIN = ['number', 'of']
  /** How it's drawn here: a plain number with a top as a bar, else as its sheet says. */
  const drawn = $derived(
    view && PLAIN.includes(view.display) && view.fill !== undefined
      ? { ...view, display: 'bar' as const }
      : view,
  )
  /** The value in words, when it isn't drawn: its level's name, its die (`d8`), its number. */
  const said = $derived.by(() => {
    if (!drawn || DRAWN.includes(drawn.display)) return ''
    if (drawn.levels && drawn.level !== undefined) return drawn.levels[drawn.level]?.name ?? ''
    if (drawn.display === 'check') return isTicked(drawn.value, drawn.min) ? '✓' : '—'
    return drawn.display === 'die' ? `d${drawn.value}` : String(drawn.value)
  })
  const mainName = $derived(
    sheet && main ? (sheetText(sheet.values[main]!.name, locale) ?? idName(main)) : '',
  )
  /** What just changed, as it's read: a track's in boxes (with quarters), any other as it is. */
  const changed = (n: number): string => {
    const per = view?.display === 'ticks' ? view.ticks : undefined
    if (!per) return String(n)
    const boxes = Math.floor(n / per)
    const part = { 0: '', 1: '¼', 2: '½', 3: '¾' }[Math.round(((n % per) / per) * 4) % 4] ?? ''
    return `${boxes || !part ? boxes : ''}${part}`
  }
  /** The sheet's other values said at a glance (`glance`: a rank), each as its name and level. */
  const more = $derived(
    (sheet?.glance ?? []).flatMap((id) => {
      if (!sheet?.values[id] || id === main) return []
      const v = characterValueView(sheet, { ...character, values: now }, id, locale)
      const text =
        v.levels && v.level !== undefined
          ? (v.levels[v.level]?.name ?? '')
          : v.display === 'die'
            ? `d${v.value}`
            : v.display === 'check'
              ? isTicked(v.value, v.min)
                ? '✓'
                : '—'
              : v.max !== undefined
                ? `${v.value}/${v.max}`
                : String(v.value)
      return [{ id, name: sheetText(sheet.values[id]!.name, locale) ?? idName(id), text }]
    }),
  )
  /** The conditions it has, by the sheet's names, with what's left of them. */
  const conditions = $derived(
    Object.entries(character.conditions)
      .filter(([id]) => !hide.includes(id))
      .map(([id, held]) => ({
        id,
        name: sheetText(sheet?.conditions[id]?.name, locale) ?? idName(id),
        left:
          held.left !== undefined && sheet?.conditions[id]?.lasts === 'minutes'
            ? durationText(held.left)
            : held.left,
      })),
  )
</script>

<div class="glance">
  <span class="name">{name}</span>
  {#if view}
    <!-- Drawn, not changed: a click goes to whatever holds the glance (a card to pick). -->
    <span class="main" aria-label={mainName} inert>
      {#if said}
        <span class="said">{mainName ? `${mainName} ` : ''}<strong>{said}</strong></span>
      {:else}
        <ValueControl view={drawn!} label={mainName} {locale} disabled onset={() => {}} />
      {/if}
      {#if moved}
        <!-- Other than what's kept: why is on its whole sheet. -->
        <span class="moved" aria-hidden="true">{moved > 0 ? '↑' : '↓'}</span>
      {/if}
      {#if view.display === 'ticks' && view.ticks && view.max !== undefined}
        <!-- A track is counted in boxes filled, as it's read. -->
        <span class="number"
          >{Math.floor(view.value / view.ticks)}/{Math.floor(view.max / view.ticks)}</span
        >
      {:else if COUNTED.includes(view.display)}
        <span class="number"
          >{view.max !== undefined ? `${view.value}/${view.max}` : view.value}</span
        >
      {/if}
      {#if change}
        <span class="change" class:down={change < 0}
          >{change > 0 ? '+' : '−'}{changed(Math.abs(change))}</span
        >
      {/if}
    </span>
  {/if}
  {#if more.length}
    <p class="more">
      {#each more as m, i (m.id)}{#if i}<span aria-hidden="true"> · </span>{/if}<span
          ><span class="sr">{m.name}: </span><strong>{m.text}</strong></span
        >{/each}
    </p>
  {/if}
  {#if gear.length}
    <ul class="gear" aria-label={t('gear')}>
      {#each gear as g, i (i)}<li>{g}</li>{/each}
    </ul>
  {/if}
  {#if conditions.length}
    <ul class="conditions">
      {#each conditions as c (c.id)}
        <li>
          {c.name}{#if c.left !== undefined}<small> {t('left', { n: c.left })}</small>{/if}
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .glance {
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

  .said {
    flex: 1;
    min-width: 0;
    color: var(--text-muted);
  }

  .said strong {
    font-size: 15px;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }

  .moved {
    color: var(--text-muted);
  }

  .number {
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  /* What just happened to it, for a moment: a blow in the danger colour, a gain in the accent. */
  .change {
    font-weight: 700;
    color: var(--accent);
    animation: change 1.6s ease-out both;
  }

  .change.down {
    color: var(--danger-text);
  }

  @keyframes change {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
    20% {
      opacity: 1;
      transform: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .change {
      animation: none;
    }
  }

  .conditions {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .more {
    margin: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  .more strong {
    font-weight: 600;
    color: var(--warning-text);
  }

  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }

  .gear {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .gear li {
    padding: 0 6px;
    font-size: 11px;
    color: var(--text);
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 999px;
  }

  .conditions li {
    padding: 0 6px;
    font-size: 11px;
    border: 1px solid var(--warning);
    border-radius: 999px;
  }
</style>
