<script lang="ts">
  import { packFileReader, packMaps } from '@open-tabletop/pack-ui'
  import { packTexts } from '@open-tabletop/oracle-ui'
  import { contextSuggestions, systemName, systemUses } from '@open-tabletop/session'
  import { TripRoom } from '@open-tabletop/travel-ui'
  import { appUrl } from '@open-tabletop/ui-kit'
  import { getLocale, t } from '../lib/i18n'
  import { go } from '../lib/nav.svelte'
  import { library, systems } from '../lib/packs.svelte'
  import { trip } from '../lib/trip.svelte'

  /** One system: a trip with it. Its rules are edited in the Packs app. */
  let { id }: { id: string } = $props()

  const system = $derived(systems.get(id))
  const texts = packTexts(() => library.registry, getLocale)
  /** Tags the packs' tables and checks look for (landmark, toll, haunted…). */
  const tags = $derived(contextSuggestions(library.registry).tags ?? [])
  /** Where its names are used, for the trip panel's help. */
  const uses = $derived(system ? systemUses(library.registry, system) : [])
  /** The maps it's played on: a trip may start on one, in Map. */
  const startMaps = $derived(system ? packMaps([system], 'startMaps', packFileReader(library)) : [])
</script>

{#if system}
  <article class="system">
    <header>
      <h1 class="page-title">{systemName(system, getLocale())}</h1>
      <a class="edit" href={`${appUrl('packs')}#/system/${encodeURIComponent(id)}/rules`}
        >{t('nav.editInSystems')}</a
      >
    </header>
    <div class="body">
      <TripRoom
        {trip}
        {system}
        systems={systems.list}
        locale={getLocale()}
        {tags}
        nameOf={texts.nameOf}
        rowsOf={texts.rowsOf}
        {uses}
        {startMaps}
        onsystem={(other) => go({ name: 'system', id: other })}
      />
    </div>
  </article>
{:else}
  <p class="help">{id}?</p>
{/if}

<style>
  .system {
    display: flex;
    flex-direction: column;
    gap: 12px;
    height: 100%;
    min-height: 0;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    align-items: baseline;
  }

  .edit {
    font-size: 13px;
    color: var(--accent);
  }

  .body {
    flex: 1;
    min-height: 0;
  }

  .help {
    margin: 6px 0 0;
    color: var(--text-muted);
  }
</style>
