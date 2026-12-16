<script lang="ts">
  import { choiceCount, choiceDefault, type ItemChoice } from '@open-tabletop/character-engine'
  import { InfoTip, Markdown } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'
  import { itemName, sheetText } from './texts'
  import type { SheetText } from '@open-tabletop/character-engine'

  /**
   * What a new character chooses among a catalogue's entries as it's made (its sheet's
   * `items.choose`): each choice's entries, one (a radio) or several (boxes), its `default`
   * chosen to begin with; what each is, its first paragraph, the rest folded. `chosen` holds what's chosen by choice.
   */
  let {
    choices,
    catalogues,
    locale,
    chosen = $bindable({}),
  }: {
    choices: { id: string; choice: ItemChoice; entries: string[] }[]
    /** The system's catalogues, for the entries' names and descriptions. */
    catalogues: readonly {
      id: string
      def: { items: Record<string, { name?: SheetText; description?: SheetText }> }
    }[]
    locale: string
    chosen?: Record<string, string[]>
  } = $props()

  const t = $derived(translator(() => locale))

  // Each choice starts at its default (those it offers), once.
  $effect.pre(() => {
    const missing = choices.filter((c) => !(c.id in chosen))
    if (missing.length)
      chosen = {
        ...chosen,
        ...Object.fromEntries(
          missing.map((c) => [c.id, choiceDefault(c.choice).filter((e) => c.entries.includes(e))]),
        ),
      }
  })

  const descriptionOf = (id: string) =>
    sheetText(catalogues.find((c) => id in c.def.items)?.def.items[id]?.description, locale)

  function pick(c: (typeof choices)[number], entry: string, on: boolean) {
    const now = chosen[c.id] ?? []
    const count = choiceCount(c.choice)
    // One to choose: the new one replaces it; several: the oldest goes past the count.
    const next = on
      ? [...now.filter((e) => e !== entry), entry].slice(-count)
      : now.filter((e) => e !== entry)
    chosen = { ...chosen, [c.id]: next }
  }
</script>

{#each choices as c (c.id)}
  {@const count = choiceCount(c.choice)}
  {@const now = chosen[c.id] ?? []}
  {@const name = sheetText(c.choice.name, locale) ?? c.id}
  <fieldset class="choice">
    <legend class="overline">
      {count > 1 ? t('choose.several', { name, count }) : name}<InfoTip
        markdown={[t('choose.help'), sheetText(c.choice.description, locale) ?? '']
          .filter(Boolean)
          .join('\n')}
      />
      <span class="left" class:done={now.length === count}>
        {now.length < count ? t('choose.left', { left: count - now.length }) : t('choose.done')}
      </span>
    </legend>
    {#if c.entries.length}
      <ul>
        {#each c.entries as entry (entry)}
          {@const [first, ...rest] = (descriptionOf(entry) ?? '').split(/\n{2,}/)}
          <li>
            <label>
              <input
                type={count > 1 ? 'checkbox' : 'radio'}
                name="choose-{c.id}"
                checked={now.includes(entry)}
                onchange={(e) => pick(c, entry, e.currentTarget.checked)}
              />
              <span>
                <span class="name">{itemName({ id: entry }, catalogues, locale)}</span>
                {#if first}<span class="hint">{first}</span>{/if}
              </span>
            </label>
            {#if rest.length}
              <details>
                <summary class="hint">{t('choose.more')}</summary>
                <div class="hint"><Markdown text={rest.join('\n\n')} /></div>
              </details>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="hint">{t('choose.none')}</p>
    {/if}
  </fieldset>
{/each}

<style>
  .choice {
    margin: 0;
    padding: 8px 12px 10px;
    border: 1px solid var(--panel-border);
    border-radius: 8px;
  }

  legend {
    display: flex;
    gap: 8px;
    align-items: baseline;
    padding: 0 4px;
  }

  .left {
    color: var(--accent);
    text-transform: none;
    letter-spacing: 0;
  }

  .left.done {
    color: var(--text-muted);
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr));
    gap: 4px 16px;
    margin: 4px 0 0;
    padding: 0;
    list-style: none;
  }

  label {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    cursor: pointer;
  }

  label > span {
    display: flex;
    flex-direction: column;
  }

  details {
    margin-left: 24px;
  }

  summary {
    cursor: pointer;
  }

  input {
    margin-top: 3px;
  }

  .hint {
    margin: 0;
  }

  /* Boxes a finger can hit. */
  @media (pointer: coarse) {
    input {
      width: 20px;
      height: 20px;
      margin-top: 0;
    }
  }
</style>
