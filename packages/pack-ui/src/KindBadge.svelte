<script lang="ts">
  import type { Compiled } from '@open-tabletop/oracle-engine'
  import { tooltip } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'

  /**
   * What kind a definition is, as a small drawn icon in its kind's colour (docs/ui-review.md
   * §5.2): a die for a table, a question for an oracle, a cog for a generator, cards for a
   * deck; its name under the pointer, and beside it with `full`.
   */
  let {
    kind,
    locale,
    full = false,
  }: { kind: Compiled['kind']; locale: string; full?: boolean } = $props()
  const t = translator(() => locale)
</script>

<span
  class="badge {kind}"
  role="img"
  aria-label={t(`kinds.${kind}`)}
  use:tooltip={t(`kindTips.${kind}`)}
>
  <svg viewBox="0 0 16 16" aria-hidden="true">
    {#if kind === 'table'}
      <rect x="2" y="2" width="12" height="12" rx="2.5" />
      <circle class="pip" cx="5.5" cy="5.5" r="1.1" />
      <circle class="pip" cx="8" cy="8" r="1.1" />
      <circle class="pip" cx="10.5" cy="10.5" r="1.1" />
    {:else if kind === 'oracle'}
      <circle cx="8" cy="8" r="6.2" />
      <path d="M6.1 6.3a2 2 0 1 1 2.6 1.9c-.5.2-.7.6-.7 1.1v.5" />
      <circle class="pip" cx="8" cy="11.6" r=".9" />
    {:else if kind === 'generator'}
      <path
        d="M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6l1.4 1.4M11 11l1.4 1.4M3.6 12.4 5 11M11 5l1.4-1.4"
      />
      <circle cx="8" cy="8" r="3.3" />
    {:else}
      <rect x="2" y="4" width="8" height="10.5" rx="1.5" />
      <path d="M5.5 2.6 6 2.2c.4-.3.9-.4 1.4-.3l5.6 1.2c.8.2 1.3 1 1.1 1.8l-1.9 8.6" />
    {/if}
  </svg>
  {#if full}<span class="name">{t(`kinds.${kind}`)}</span>{/if}
</span>

<style>
  .badge {
    display: inline-flex;
    flex: none;
    gap: 5px;
    align-items: center;
    font-size: 12px;
  }

  svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .pip {
    fill: currentColor;
    stroke: none;
  }

  .table {
    color: var(--accent);
  }

  .oracle {
    color: #8fb3c9;
  }

  .generator {
    color: #a7c48b;
  }

  .deck {
    color: #c99090;
  }
</style>
