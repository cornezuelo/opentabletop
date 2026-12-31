<script lang="ts">
  import type { ItemChoice, SheetText } from '@open-tabletop/character-engine'
  import { InfoTip } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'
  import { itemName, sheetText } from './texts'

  /**
   * A choice that buys as a character is made (its sheet's `items.choose` with `buy`): each
   * entry with its price and how many are bought (− and +), what the value paid with had and
   * what's left of it. `chosen` holds what's bought, an entry once for each one.
   */
  let {
    id,
    choice,
    entries,
    catalogues,
    locale,
    budget,
    paid,
    price,
    chosen = $bindable({}),
  }: {
    id: string
    choice: ItemChoice
    entries: string[]
    catalogues: readonly {
      id: string
      def: { items: Record<string, { name?: SheetText; description?: SheetText }> }
    }[]
    locale: string
    /** What the value it pays with has, as the steps before left it. */
    budget: number
    /** The name of the value it pays with. */
    paid: string
    price: (entry: string) => number
    chosen?: Record<string, string[]>
  } = $props()

  const t = $derived(translator(() => locale))
  const now = $derived(chosen[id] ?? [])
  const spent = $derived(now.reduce((sum, e) => sum + price(e), 0))
  const left = $derived(budget - spent)
  const most = $derived(choice.count)
  const countOf = (entry: string) => now.filter((e) => e === entry).length
  const descriptionOf = (entry: string) =>
    sheetText(catalogues.find((c) => entry in c.def.items)?.def.items[entry]?.description, locale)

  function add(entry: string) {
    chosen = { ...chosen, [id]: [...now, entry] }
  }
  function take(entry: string) {
    const at = now.lastIndexOf(entry)
    if (at >= 0) chosen = { ...chosen, [id]: now.filter((_, i) => i !== at) }
  }
</script>

<fieldset class="choice">
  <legend class="overline">
    {sheetText(choice.name, locale) ?? id}<InfoTip
      markdown={[t('buy.help'), sheetText(choice.description, locale) ?? '']
        .filter(Boolean)
        .join('\n')}
    />
  </legend>
  <p class="purse" class:over={left < 0}>
    {t('buy.left', { left, budget, name: paid })}
    {#if most !== undefined}<span class="hint">· {t('buy.most', { n: now.length, most })}</span
      >{/if}
  </p>
  {#if entries.length}
    <ul>
      {#each entries as entry (entry)}
        {@const n = countOf(entry)}
        {@const cost = price(entry)}
        {@const description = descriptionOf(entry)}
        <li class:bought={n > 0} class:dear={cost > left}>
          <span class="what">
            <span class="name">{itemName({ id: entry }, catalogues, locale)}</span>
            {#if description}<span class="hint">{description}</span>{/if}
          </span>
          <span class="cost">{cost}</span>
          <span class="count">
            <button
              type="button"
              class="button"
              aria-label={t('buy.less', { name: itemName({ id: entry }, catalogues, locale) })}
              disabled={n === 0}
              onclick={() => take(entry)}>−</button
            >
            <strong>{n}</strong>
            <button
              type="button"
              class="button"
              aria-label={t('buy.more', { name: itemName({ id: entry }, catalogues, locale) })}
              disabled={cost > left || (most !== undefined && now.length >= most)}
              onclick={() => add(entry)}>+</button
            >
          </span>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="hint">{t('choose.none')}</p>
  {/if}
</fieldset>

<style>
  .choice {
    margin: 0;
    padding: 8px 12px 10px;
    border: 1px solid var(--panel-border);
    border-radius: 8px;
  }

  legend {
    padding: 0 4px;
  }

  .purse {
    margin: 0 0 6px;
    color: var(--accent);
  }

  .purse.over {
    color: var(--danger-text);
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 1fr auto auto;
    gap: 12px;
    align-items: center;
    padding: 4px 6px;
    border-radius: 6px;
  }

  li.bought {
    background: var(--panel);
  }

  .what {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .cost {
    font-variant-numeric: tabular-nums;
    color: var(--text-muted);
  }

  .count {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .count strong {
    min-width: 1.5em;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  .count button {
    width: 28px;
    padding: 2px 0;
  }

  .count button:disabled {
    opacity: 0.35;
    cursor: default;
  }

  /* What there isn't enough left for. */
  li.dear .cost {
    color: var(--danger-text);
  }
</style>
