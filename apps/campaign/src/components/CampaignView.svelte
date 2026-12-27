<script lang="ts">
  import { WorldClock, WorldWaiting } from '@open-tabletop/campaign-ui'
  import { placeApp, placeUrl } from '@open-tabletop/character-ui'
  import { calendarOf, systemName, systemUses } from '@open-tabletop/session'
  import { CampaignLog } from '@open-tabletop/journal-ui'
  import { SceneRoom } from '@open-tabletop/travel-ui'
  import { packTexts } from '@open-tabletop/oracle-ui'
  import {
    appName,
    appUrl,
    InfoTip,
    MoreMenu,
    Spinner,
    NoteRefInput,
    playIn,
    Tabs,
    tooltip,
  } from '@open-tabletop/ui-kit'
  import { open, removeCampaign, scenes } from '../lib/campaign.svelte'
  import { library, nameFaction, systems } from '../lib/packs.svelte'
  import { getLocale, t } from '../lib/i18n'
  import { go, TABS, type Tab } from '../lib/nav.svelte'
  import Cast from './Cast.svelte'
  import Factions from './Factions.svelte'
  import Overview from './Overview.svelte'
  import PlaceList from './PlaceList.svelte'

  /**
   * A campaign: its name, system and notes, and its world in tabs (an Overview first). The
   * one opened is the one being played: Campaign opens it again next time.
   */
  let {
    id,
    tab,
    faction,
    scene,
    world,
  }: { id: string; tab: Tab; faction?: string; scene?: string; world?: boolean } = $props()

  $effect(() => {
    void open.open(id)
  })
  $effect(() => {
    if (open.found && open.id === id) playIn(id)
  })
  const campaign = $derived(open.campaign)
  const system = $derived(open.system)
  const calendar = $derived(calendarOf(system))
  const label = $derived(campaign?.name || t('nav.untitled'))
  const texts = packTexts(() => library.registry, getLocale)
  const nameOf = (app: string) => {
    const of = placeApp({ app })
    return of ? appName(of, getLocale()) : app
  }

  function rename(input: HTMLInputElement) {
    const name = input.value.trim()
    if (campaign && name !== campaign.name) open.set({ ...campaign, name })
  }

  function setNote(value: string) {
    if (!campaign) return
    const next = { ...campaign }
    if (value.trim()) next.noteRef = value.trim()
    else delete next.noteRef
    open.set(next)
  }

  async function remove() {
    if (campaign && (await removeCampaign(campaign))) {
      playIn(undefined)
      go({ name: 'welcome' }, true)
    }
  }

  const tabName = (tab: Tab) => t(`tabs.${tab}`)
  /** Its note's field, open on ✎ Note (or always, once it has one). */
  let noting = $state(false)
</script>

{#if open.found === false && open.id === id}
  <p class="hint">{t('campaign.missing')}</p>
{:else if campaign}
  <article class="campaign">
    <!-- Like a character's sheet: its name, one quiet line (its system, a link to where it's
         made), its buttons; the note's field only when asked for or written. -->
    <header>
      <div class="who">
        <input
          class="title"
          type="text"
          value={campaign.name}
          placeholder={t('nav.untitled')}
          aria-label={t('campaign.name')}
          onchange={(e) => rename(e.currentTarget)}
        />
        <p class="subtitle">
          <span>{t('campaign.system')}<InfoTip markdown={t('campaign.systemHelp')} /></span>
          <a
            href="{appUrl('packs')}#/system/{encodeURIComponent(system.id)}"
            use:tooltip={t('campaign.editSystem')}
            >{campaign.system ? systemName(system, getLocale()) : t('campaign.noSystem')}</a
          >
        </p>
      </div>
      <div class="actions">
        <button
          class="button"
          aria-expanded={noting || !!campaign.noteRef}
          use:tooltip={t('campaign.notesHelp')}
          onclick={() => (noting = !noting)}>✎ {t('campaign.note')}</button
        >
        <MoreMenu label={t('campaign.more')}>
          <button class="danger" onclick={remove}>{t('campaign.delete')}</button>
        </MoreMenu>
      </div>
    </header>

    {#if noting || campaign.noteRef}
      <div class="note">
        <span>{t('campaign.notes')}<InfoTip markdown={t('campaign.notesHelp')} /></span>
        <NoteRefInput
          value={campaign.noteRef ?? ''}
          placeholder={label}
          suggest={campaign.name}
          context={{ campaign: campaign.id, from: `campaign:${campaign.id}` }}
          label={t('campaign.notes')}
          locale={getLocale()}
          onchange={setNote}
        />
      </div>
    {/if}

    {#if campaign.playing}
      {@const url = placeUrl(campaign.playing)}
      <p class="playing">
        {campaign.playing.app === 'scene'
          ? t('campaign.playingScene', { name: campaign.playing.name || label })
          : t('campaign.playing', {
              name: campaign.playing.name || label,
              app: nameOf(campaign.playing.app),
            })}<InfoTip markdown={t('campaign.playingHelp')} />
        {#if url}<a href={url}>{t('campaign.open')}</a>{/if}
      </p>
    {/if}

    <!-- What the world waits for shows on every tab (the World tab's clock shows it itself). -->
    {#if open.waiting() && tab !== 'world'}
      <WorldWaiting
        locale={getLocale()}
        waiting={open.waiting()!}
        onanswer={(choice) => open.controls.answer(choice)}
      />
    {/if}

    <Tabs
      locale={getLocale()}
      tabs={TABS.map((each) => ({ id: each, label: tabName(each) }))}
      value={tab}
      label={t('tabs.label')}
      prefix="campaign"
      onchange={(each) => go({ name: 'campaign', id, tab: each }, true)}
    />

    <div class="tab" id="campaign-panel" role="tabpanel" aria-labelledby="campaign-tab-{tab}">
      {#if tab === 'overview'}
        <Overview {campaign} />
      {:else if tab === 'world'}
        <WorldClock
          locale={getLocale()}
          world={campaign.world}
          {calendar}
          controls={open.controls}
          weather={open.weather()}
          clocks={system.clocks}
          worldRules={system.world}
          missing={open.missing()}
          defaultStart={calendar.at(1, '06:00')}
          timeline={false}
          waiting={open.waiting()}
        />
      {:else if tab === 'factions'}
        <Factions {campaign} {faction} />
      {:else if tab === 'log'}
        <!-- Keyed: the timeline's link opens it again on the world's lines alone. -->
        {#key world}<CampaignLog
            worldOnly={!!world}
            {campaign}
            {calendar}
            locale={getLocale()}
            nameOf={texts.nameOf}
            factionName={nameFaction}
          />{/key}
      {:else if tab === 'maps'}
        <PlaceList {campaign} app="map" />
      {:else if tab === 'trips'}
        <PlaceList {campaign} app="travel" />
      {:else if tab === 'scenes'}
        <SceneRoom
          {scenes}
          {campaign}
          systems={systems.list}
          locale={getLocale()}
          open={scene}
          nameOf={texts.nameOf}
          rowsOf={texts.rowsOf}
          uses={systemUses(library.registry, system)}
          onopen={(each) => go({ name: 'campaign', id, tab: 'scenes', scene: each }, true)}
        />
      {:else}
        <Cast {campaign} />
      {/if}
    </div>
  </article>
{:else}
  <Spinner label={t('nav.loading')} shown />
{/if}

<style>
  .campaign {
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-width: 1100px;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: flex-start;
    justify-content: space-between;
  }

  .who {
    display: flex;
    flex: 1 1 260px;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .subtitle {
    display: flex;
    gap: 6px;
    align-items: baseline;
    margin: 0 0 0 5px;
    font-size: 13px;
    color: var(--text-muted);
  }

  .actions {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .note {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 10px;
    align-items: center;
    font-size: 13px;
    color: var(--text-muted);
  }

  .title {
    min-width: 0;
    padding: 2px 4px;
    font-family: Georgia, serif;
    font-size: 24px;
    color: var(--text);
    background: none;
    border: 1px solid transparent;
  }

  .title:hover,
  .title:focus {
    border-color: var(--panel-border);
  }

  a {
    color: var(--accent);
  }

  .playing {
    margin: 0;
    padding: 6px 10px;
    font-size: 13px;
    background: color-mix(in srgb, var(--accent) 8%, transparent);
    border-left: 2px solid var(--accent);
    border-radius: 0 4px 4px 0;
  }

  .tab {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
</style>
