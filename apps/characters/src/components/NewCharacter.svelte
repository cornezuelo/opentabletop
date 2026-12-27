<script lang="ts">
  import { systemName, type RosterPlace } from '@open-tabletop/session'
  import {
    tablesOf,
    NewCharacterWizard,
    sheetText,
    type Made,
    type WizardState,
  } from '@open-tabletop/character-ui'
  import {
    appUrl,
    confirmAction,
    InfoTip,
    Markdown,
    readLastSystem,
    rememberSystem,
    Select,
  } from '@open-tabletop/ui-kit'
  import CampaignChoice from './CampaignChoice.svelte'
  import { createCharacter } from '../lib/actions'
  import { draftId, worthKeeping } from '../lib/drafts'
  import { drafts } from '../lib/drafts.svelte'
  import { getLocale, t } from '../lib/i18n'
  import { go } from '../lib/nav.svelte'
  import { library, systems } from '../lib/packs.svelte'

  /**
   * Makes a character step by step with a system's characters' sheet (the last system
   * chosen, if it has one), or a party with its party sheet (its name alone). What's decided
   * is kept as a draft as it goes (`draft`: one taken up again), until it's made.
   */
  let { draft: opened }: { draft?: string } = $props()
  // svelte-ignore state_referenced_locally
  const kept = opened ? drafts.get(opened) : undefined
  let id = $state(kept?.id)

  const last = readLastSystem()
  let system = $state(
    systems.list.find((s) => s.id === (kept?.system ?? last))?.id ?? systems.list[0]?.id ?? '',
  )
  /** Its characters' sheet, or its party sheet (a party, its members chosen afterwards). */
  let party = $state(kept?.party ?? false)
  const chosen = $derived(systems.list.find((s) => s.id === system))
  const asParty = $derived(party && !!chosen?.partySheet)

  /** The campaign it goes into: the one being played, unless another is chosen. */
  let place = $state<RosterPlace>()
  let wizard = $state<WizardState>()

  // Kept as a draft once something's decided, its address following it.
  $effect(() => {
    if (!wizard || !chosen || !worthKeeping(wizard)) return
    const now = new Date().toISOString()
    const fresh = !id
    id ??= draftId()
    drafts.keep({
      id,
      system: chosen.id,
      ...(asParty && { party: true }),
      campaign: place?.id ?? '',
      state: wizard,
      updated: now,
    })
    if (fresh) go({ name: 'new', draft: id }, true)
  })

  /** Throws the draft away, and starts afresh. */
  async function throwAway() {
    if (!id || !(await confirmAction(t('new.throwAwayConfirm')))) return
    drafts.drop(id)
    go({ name: 'new' })
  }

  function create(made: Made) {
    if (!chosen || !made.name) return
    rememberSystem(chosen.id)
    const madeId = createCharacter(
      chosen,
      made.name,
      asParty
        ? { party: true, ...(place && { place }) }
        : {
            ...(made.values && { values: made.values }),
            chosen: made.chosen,
            ...(made.texts && { texts: made.texts }),
            ...(place && { place }),
            seed: made.seed,
            start: tablesOf(made, library.engine),
          },
    )
    if (id) drafts.drop(id)
    go({ name: 'character', id: madeId })
  }
</script>

{#if systems.list.length && chosen}
  <NewCharacterWizard
    system={chosen}
    party={asParty}
    title={t('new.title')}
    locale={getLocale()}
    oracle={library.engine}
    create={t('new.create')}
    initial={kept?.state}
    onstate={(s) => (wizard = s)}
    oncreate={create}
  >
    {#snippet start()}
      <div class="field">
        <span>{t('new.system')}<InfoTip markdown={t('new.systemHelp')} /></span>
        <Select
          wide
          label={t('new.system')}
          value={system}
          options={systems.list.map((s) => ({ value: s.id, label: systemName(s, getLocale()) }))}
          onchange={(v) => (system = v)}
        />
      </div>
      {#if chosen.partySheet}
        <div class="field">
          <span>{t('new.sheet')}<InfoTip markdown={t('new.sheetHelp')} /></span>
          <Select
            wide
            label={t('new.sheet')}
            value={party ? 'party' : 'character'}
            options={[
              {
                value: 'character',
                label: sheetText(chosen.sheet.def.name, getLocale()) ?? chosen.sheet.id,
              },
              {
                value: 'party',
                label: sheetText(chosen.partySheet.def.name, getLocale()) ?? chosen.partySheet.id,
                detail: t('new.aParty'),
              },
            ]}
            onchange={(v) => (party = v === 'party')}
          />
        </div>
      {/if}
      <CampaignChoice bind:place initial={kept?.campaign} />
    {/snippet}
    {#snippet more()}
      {#if id}
        <p class="hint draft">
          {t('new.draftKept')}
          <button type="button" class="link" onclick={throwAway}>{t('new.throwAway')}</button>
        </p>
      {/if}
    {/snippet}
  </NewCharacterWizard>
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

  .draft {
    margin: 4px 0 0;
  }

  .link {
    padding: 0;
    border: none;
    background: none;
    color: var(--accent);
    text-decoration: underline;
    cursor: pointer;
  }
</style>
