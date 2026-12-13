<script lang="ts">
  import {
    newParty,
    partyOf,
    startChoices,
    systemName,
    type RosterPlace,
  } from '@open-tabletop/session'
  import { CharacterWizard, makeMember, sheetText, type Made } from '@open-tabletop/character-ui'
  import { appUrl, InfoTip, Markdown, readLastSystem, rememberSystem } from '@open-tabletop/ui-kit'
  import CampaignChoice from './CampaignChoice.svelte'
  import { createCharacter } from '../lib/actions'
  import { getLocale, t } from '../lib/i18n'
  import { go } from '../lib/nav.svelte'
  import { systems } from '../lib/packs.svelte'

  /**
   * Makes a character step by step with a system's characters' sheet (the last system
   * chosen, if it has one), or a party with its party sheet (its name alone).
   */
  const last = readLastSystem()
  let system = $state(systems.list.find((s) => s.id === last)?.id ?? systems.list[0]?.id ?? '')
  /** Its characters' sheet, or its party sheet (a party, its members chosen afterwards). */
  let party = $state(false)
  const chosen = $derived(systems.list.find((s) => s.id === system))
  const asParty = $derived(party && !!chosen?.partySheet)
  const sheet = $derived(asParty ? chosen?.partySheet : chosen?.sheet)
  const choices = $derived(!asParty && chosen ? startChoices(chosen) : [])

  /** The campaign it goes into: the one being played, unless another is chosen. */
  let place = $state<RosterPlace>()

  function preview(made: Made) {
    if (!chosen) return undefined
    if (asParty) return newParty(partyOf(chosen), { id: 'preview', name: made.name })
    return makeMember(
      chosen,
      { id: 'preview', name: made.name, ...(made.values && { values: made.values }) },
      made.chosen,
      made.seed,
    )
  }

  function create(made: Made) {
    if (!chosen || !made.name) return
    rememberSystem(chosen.id)
    go({
      name: 'character',
      id: createCharacter(
        chosen,
        made.name,
        asParty,
        asParty ? undefined : made.values,
        choices.length ? made.chosen : undefined,
        place,
        made.seed,
      ),
    })
  }
</script>

{#if systems.list.length && chosen && sheet}
  <CharacterWizard
    title={t('new.title')}
    sheet={sheet.def}
    steps={asParty ? [{ kind: 'name' }] : undefined}
    {choices}
    catalogues={chosen.items ?? []}
    locale={getLocale()}
    create={t('new.create')}
    {preview}
    oncreate={create}
  >
    {#snippet start()}
      <label class="field">
        <span>{t('new.system')}<InfoTip markdown={t('new.systemHelp')} /></span>
        <select bind:value={system}>
          {#each systems.list as s (s.id)}
            <option value={s.id}>{systemName(s, getLocale())}</option>
          {/each}
        </select>
      </label>
      {#if chosen.partySheet}
        <label class="field">
          <span>{t('new.sheet')}<InfoTip markdown={t('new.sheetHelp')} /></span>
          <select
            value={party ? 'party' : 'character'}
            onchange={(e) => (party = e.currentTarget.value === 'party')}
          >
            <option value="character"
              >{sheetText(chosen.sheet.def.name, getLocale()) ?? chosen.sheet.id}</option
            >
            <option value="party"
              >{sheetText(chosen.partySheet.def.name, getLocale()) ?? chosen.partySheet.id} ({t(
                'new.aParty',
              )})</option
            >
          </select>
        </label>
      {/if}
      <CampaignChoice bind:place />
    {/snippet}
  </CharacterWizard>
{:else}
  <h1>{t('new.title')}</h1>
  <div class="help"><Markdown text={t('new.noSystems')} /></div>
  <a href={appUrl('packs')}>{t('nav.makeSystems')}</a>
{/if}

<style>
  h1 {
    margin: 0 0 16px;
  }

  .help {
    color: var(--text-muted);
  }

  a {
    color: var(--accent);
  }
</style>
