<script lang="ts">
  import { Select } from '@open-tabletop/ui-kit'
  import type { TravelSystem } from '@open-tabletop/session'
  import { t } from '../lib/i18n'
  import { wheres, type Where } from '../lib/start'

  /** Where a campaign is played: the system's maps, its examples, no map or a blank one. */
  let { system, where = $bindable() }: { system: TravelSystem; where?: Where } = $props()

  const all = $derived(wheres(system))
  const tiles = $derived(all.filter((w) => w.kind !== 'example'))
  const examples = $derived(all.filter((w) => w.kind === 'example'))
  // Another system starts on its first.
  $effect(() => {
    where = all[0]
  })

  const same = (a: Where | undefined, b: Where) =>
    a?.kind === b.kind && (!('map' in b) || ('map' in a! && a.map.path === b.map.path))
  const name = (w: Where) => ('map' in w ? w.map.name : t(`start.where.${w.kind as 'blank'}`))
</script>

<div class="tiles" role="radiogroup" aria-label={t('start.whereTitle')}>
  {#each tiles as w (name(w))}
    <button
      type="button"
      class="tile"
      role="radio"
      aria-checked={same(where, w)}
      onclick={() => (where = w)}
    >
      <b>{name(w)}</b>
      <small>{t(`start.whereHelp.${w.kind as 'blank'}`)}</small>
    </button>
  {/each}
  {#if examples.length}
    <div class="tile" class:chosen={where?.kind === 'example'}>
      <b>{t('start.where.example')}</b>
      <Select
        label={t('start.where.example')}
        value={where?.kind === 'example' ? where.map.path : ''}
        placeholder={t('start.where.choose')}
        options={examples.flatMap((w) =>
          'map' in w ? [{ value: w.map.path, label: w.map.name }] : [],
        )}
        onchange={(path) => {
          where = examples.find((w) => 'map' in w && w.map.path === path) ?? all[0]
        }}
      />
    </div>
  {/if}
</div>

<style>
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 8px;
  }

  .tile {
    display: grid;
    gap: 2px;
    align-content: start;
    padding: 10px 12px;
    text-align: left;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 8px;
    cursor: pointer;
  }

  .tile:hover {
    border-color: var(--text-muted);
  }

  .tile[aria-checked='true'],
  .tile.chosen {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }

  .tile :global(.select) {
    min-width: 0;
  }

  small {
    color: var(--text-muted);
  }
</style>
