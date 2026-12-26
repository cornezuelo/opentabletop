<script lang="ts">
  import {
    calendarOf,
    systemIdOf,
    systemName,
    type Season,
    type TravelSystem,
    type Use,
  } from '@open-tabletop/session'
  import { defaultCalendar } from '@open-tabletop/time'
  import { roster } from '@open-tabletop/character-ui'
  import {
    busy,
    campaignUrl,
    confirmAction,
    groupByCampaign,
    InfoTip,
    playing as playingCampaign,
    startMapUrl,
  } from '@open-tabletop/ui-kit'
  import { untrack } from 'svelte'
  import { idText, translator } from './i18n'
  import { terrainName } from './terrains'
  import NeedsCharacters from './NeedsCharacters.svelte'
  import TripPanel from './TripPanel.svelte'
  import type { TableRow } from './turns'
  import TripSetup from './TripSetup.svelte'
  import type { Saved, TripStore } from './trips.svelte'
  import { wayWorld } from './way'
  import WayEditor from './WayEditor.svelte'
  import WayLine from './WayLine.svelte'
  import PlayView from './PlayView.svelte'
  import { pacing } from './pacing.svelte'

  /** Play a trip without a map with one system: the way on the left, the trip on the right. */
  let {
    trip,
    system,
    systems,
    locale,
    tags,
    nameOf,
    rowsOf,
    uses = [],
    startMaps = [],
    undoKeys = true,
    onsystem,
  }: {
    trip: TripStore
    system: TravelSystem
    systems: TravelSystem[]
    locale: string
    /** Tags the packs' tables and checks look for, suggested on the way. */
    tags: string[]
    /** A definition's name in the UI's language (`@kind/id` → name), for the journal. */
    nameOf?: (ref: string) => string
    /** A table's rows (full id), for what a roll can give (oracle-ui's `packTexts`). */
    rowsOf?: (id: string) => readonly TableRow[] | undefined
    /** Where the system's names are used (session's `systemUses`), for the trip panel's help. */
    uses?: Use[]
    /** The maps the system is played on, to start on one in Map instead: its name and place. */
    startMaps?: { name: string; pack: string; path: string }[]
    /** Whether Ctrl+Z undoes the trip's last step (not where the host undoes its own). */
    undoKeys?: boolean
    /** The open trip is another system's: the host shows that system. */
    onsystem: (id: string) => void
  } = $props()

  const t = translator(() => locale)
  const session = $derived(trip.saved.session)
  const playing = $derived(!!session && trip.saved.system === system.id)
  const name = (s: TravelSystem) => systemName(s, locale)
  const find = (id: string) => systems.find((s) => s.id === id)
  let season = $state<Season>(trip.saved.season)
  /** The season the open trip is in now, which the choice of season follows as it changes. */
  const seasonNow = $derived(
    session && calendarOf(trip.system).describe(session.travel.time).season,
  )
  $effect(() => {
    if (seasonNow) season = seasonNow
  })

  /** Starts the open trip again (with this or another system). */
  /** A trip being started (its button turns until it's going). */
  let starting = $state(false)

  async function start(id: string, s: Season) {
    const target = find(id) ?? system
    // Only a trip with something in its journal has anything to lose.
    if (
      session?.journal.length &&
      !(await confirmAction(t('play.switchConfirm', { system: name(target) })))
    )
      return
    // The system is the campaign's: in one shared with others, asked first.
    if (!(await trip.chooseSystem(target.id))) return
    starting = true
    try {
      // Let the button show it before the first day is played.
      await new Promise((resolve) => setTimeout(resolve, 30))
      // One not started yet begins with its campaign; one going on starts again.
      if (session) trip.start(target.id, s)
      else await trip.begin(target.id, s)
    } finally {
      starting = false
    }
    if (target.id !== system.id) onsystem(target.id)
  }

  // Under a system, a trip of that system: its latest, else a new one not started yet (never
  // another system's).
  $effect(() => {
    const id = system.id
    untrack(() => {
      if (trip.saved.system === id) return
      const mine = trip.trips.filter((saved) => saved.system === id).at(-1)
      if (mine) trip.open(mine.id)
      else trip.draft(id, season)
    })
  })

  /** The open trip's system page (trips of other systems open there). */
  function follow() {
    if (trip.saved.system !== system.id) onsystem(trip.saved.system)
  }

  function openTrip(id: string) {
    trip.open(id)
    follow()
  }

  async function removeTrip() {
    if (
      session?.journal.length &&
      !(await confirmAction(t('trips.deleteConfirm', { trip: tripLabel(trip.saved) })))
    )
      return
    trip.remove()
    follow()
  }

  /** The campaigns the open trip may join (kept in this browser), read when it changes. */
  let campaigns = $state<{ id: string; name: string }[]>([])
  $effect(() => {
    void trip.saved.campaign
    void trip.campaign
    void trip.campaigns().then((list) => (campaigns = list))
  })
  /** The trips by campaign (the one being played first), as the trip's choice lists them. */
  const tripGroups = $derived(
    groupByCampaign(
      trip.trips,
      (saved) => (trip.inCampaigns ? saved.campaign : undefined),
      Object.fromEntries(campaigns.map((c) => [c.id, c.name])),
      playingCampaign.id,
      locale,
    ),
  )
  /** Other campaigns than the trip's own (a map's, another trip's). */
  const others = $derived(campaigns.filter((c) => c.id !== trip.saved.id))

  // The roster changed (the Characters app, another tab): the trip's characters catch up.
  $effect(() => {
    void roster.roster
    untrack(() => trip.pullRoster())
  })

  const tripLabel = (saved: Saved) => {
    if (saved.name) return saved.name
    const of = find(saved.system)
    const calendar = of ? calendarOf(of) : defaultCalendar
    const day = saved.session
      ? calendar.describe(saved.session.travel.time).day - saved.startDay + 1
      : 1
    return t('trips.unnamed', { system: of ? name(of) : saved.system, day })
  }

  /** The trip's campaign, in the summary line: its own, or the one it's in by name. */
  const campaignLabel = $derived(
    trip.saved.campaign === trip.saved.id
      ? t('trips.ownCampaign')
      : trip.campaign?.name ||
          campaigns.find((c) => c.id === trip.saved.campaign)?.name ||
          t('trips.ownCampaign'),
  )

  /** The campaign a map started from here joins: the trip's, when it plays this system. */
  const ownCampaign = $derived(
    trip.campaign && systemIdOf(trip.campaign.system) === system.id ? trip.campaign.id : undefined,
  )

  const hexLabel = (hex: string) => {
    const h = trip.saved.way[Number(hex)]
    return `${t('play.hex', { n: Number(hex) + 1 })}${h ? ` (${terrainName(t, h.terrain, { system, locale })})` : ''}`
  }
</script>

<div class="room">
  <div class="play">
    <section class="left">
      <!-- What's set once, in one line; Change… unfolds it. -->
      <details class="setup">
        <summary
          ><span class="line"
            >{[
              tripLabel(trip.saved),
              trip.inCampaigns && campaignLabel,
              idText(t, `seasons.${season}`, season),
            ]
              .filter(Boolean)
              .join(' · ')}</span
          ><span class="change">{t('trips.change')}</span></summary
        >
        <div class="rows">
          <div class="trips">
            <label class="field">
              <span>{t('trips.title')}<InfoTip text={t('trips.help')} /></span>
              <select value={trip.saved.id} onchange={(e) => openTrip(e.currentTarget.value)}>
                {#each tripGroups as group (group.campaign ?? '')}
                  {#if tripGroups.length > 1 || group.campaign}
                    <optgroup label={group.campaign ? group.name : t('trips.ownCampaigns')}>
                      {#each group.items as saved (saved.id)}
                        <option value={saved.id}>{tripLabel(saved)}</option>
                      {/each}
                    </optgroup>
                  {:else}
                    {#each group.items as saved (saved.id)}
                      <option value={saved.id}>{tripLabel(saved)}</option>
                    {/each}
                  {/if}
                {/each}
              </select>
            </label>
            <label class="field">
              <span>{t('trips.name')}</span>
              <input
                type="text"
                value={trip.saved.name}
                placeholder={tripLabel({ ...trip.saved, name: '' })}
                onchange={(e) => trip.rename(e.currentTarget.value)}
              />
            </label>
            <button onclick={() => trip.create(system.id, season)}>{t('trips.new')}</button>
            <button class="danger" onclick={removeTrip}>{t('trips.delete')}</button>
          </div>
          {#if trip.inCampaigns}
            <label class="field campaign">
              <span>{t('campaign.title')}<InfoTip text={t('campaign.help')} /></span>
              <select
                value={trip.saved.campaign}
                onchange={async (e) => {
                  const select = e.currentTarget
                  // Cancelled: the choice shows the campaign the trip is still in.
                  if (!(await trip.joinCampaign(select.value))) select.value = trip.saved.campaign
                }}
              >
                <option value={trip.saved.id}>{t('campaign.own')}</option>
                {#each others as c (c.id)}
                  <option value={c.id}>{c.name}</option>
                {/each}
                {#if trip.saved.campaign !== trip.saved.id && !others.some((c) => c.id === trip.saved.campaign)}
                  <option value={trip.saved.campaign}
                    >{trip.campaign?.name || trip.saved.campaign}</option
                  >
                {/if}
              </select>
              <a class="open" href={campaignUrl(trip.saved.campaign)}>{t('campaign.open')}</a>
            </label>
          {/if}
          <TripSetup {systems} system={system.id} {locale} bind:season onrestart={start} />
        </div>
      </details>
      {#if playing && session}
        <!-- The trip played where a map would be: the way as a line, the day, the moment. -->
        {@const shown = pacing.view(session)}
        <PlayView
          {system}
          session={shown}
          startDay={trip.saved.startDay}
          {locale}
          {hexLabel}
          destinationHint={t('play.destinationHint')}
          arrivedHint={t('play.arrivedHint')}
          terrainName={(id) => terrainName(t, id, { system, locale })}
          {nameOf}
          onstep={(action) => trip.step(action)}
        >
          <WayLine way={trip.saved.way} session={shown} {system} {locale} />
        </PlayView>
        <!-- The way's cells, folded while it's played; open while there's only one, to lay it. -->
        <details class="edit-way" open={trip.saved.way.length < 2}>
          <summary
            >{t('play.editWay')}<span class="hint"
              >{t('play.editWayLine', { count: trip.saved.way.length })}</span
            ></summary
          >
          <WayEditor {trip} {system} {locale} {tags} />
        </details>
      {:else}
        <WayEditor {trip} {system} {locale} {tags} />
      {/if}
      {#if !session}
        <!-- No trip going on: the way above, then the one thing to do. -->
        <NeedsCharacters {system} campaign={trip.saved.campaign} {locale} />
        <button class="primary start" use:busy={starting} onclick={() => start(system.id, season)}
          >{t('play.switch', { system: name(system) })}</button
        >
        {#each startMaps as map (map.path)}
          <!-- The system is played on a map of its own: a trip there, in this trip's campaign. -->
          <a class="button on-map" href={startMapUrl(map.pack, map.path, ownCampaign)}
            >{t('play.onMap', { map: map.name })}</a
          >
        {/each}
        {#if startMaps.length}<p class="hint">{t('play.onMapHelp')}</p>{/if}
      {/if}
    </section>
    <section class="right">
      {#if playing && session}
        <!-- A march told a place at a time is shown as it's told. -->
        <TripPanel
          {system}
          oracle={trip.oracle}
          session={pacing.view(session)}
          startDay={trip.saved.startDay}
          {locale}
          {hexLabel}
          relationTargets={trip.saved.way.map((_, i) => ({
            ref: `hex:${i}`,
            label: hexLabel(String(i)),
          }))}
          terrainName={(id) => terrainName(t, id, { system, locale })}
          world={wayWorld(trip.saved.way, trip.cellKm)}
          title={tripLabel(trip.saved)}
          {nameOf}
          {rowsOf}
          destinationHint={t('play.destinationHint')}
          arrivedHint={t('play.arrivedHint')}
          onstep={(action) => trip.step(action)}
          place={trip.place}
          systemWhere={t('play.systemWhere')}
          {uses}
          onedit={(update) => trip.edit(update)}
          onshare={(moved) => trip.share(moved)}
          worldWaiting={trip.worldWaiting()}
          onworld={(choice) => trip.answerWorld(choice)}
          canUndo={trip.canUndo}
          onundo={() => void trip.undoStep()}
          rolls={trip.lastRolls}
          onreroll={(offer, picked) => void trip.rollAgain(offer, picked)}
          {undoKeys}
          status={false}
        />
      {/if}
    </section>
  </div>
</div>

<style>
  /* Stacks by the room it has, not the window: the manual column can take half of it. */
  .room {
    --trip-pin-bg: var(--bg);
    container-type: inline-size;
  }

  .play {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(280px, 380px);
    gap: 24px;
    align-items: start;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }

  .setup > summary {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    align-items: baseline;
    cursor: pointer;
  }

  .setup .line {
    font-weight: 600;
  }

  .setup .change {
    font-size: 12px;
    color: var(--accent);
  }

  .setup[open] .change {
    display: none;
  }

  .setup .rows {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 10px;
  }

  .edit-way > summary {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    align-items: baseline;
    font-weight: 600;
    cursor: pointer;
  }

  .edit-way > summary .hint {
    font-weight: 400;
  }

  .edit-way[open] > summary {
    margin-bottom: 10px;
  }

  .start {
    align-self: flex-start;
  }

  .on-map {
    align-self: flex-start;
  }

  .hint {
    margin: 0;
  }

  .trips {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) auto auto;
    gap: 8px;
    align-items: end;
  }

  .campaign {
    display: flex;
    flex-direction: column;
    gap: 3px;
    max-width: 360px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .campaign .open {
    align-self: flex-start;
    color: var(--accent);
  }

  .trips .field {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .trips button {
    padding: 6px 10px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  .trips .danger {
    color: var(--danger-text);
  }

  .primary {
    padding: 6px 12px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  .primary {
    color: var(--bg);
    background: var(--accent);
    border-color: var(--accent);
  }

  @container (max-width: 760px) {
    /* One column no wider than the room: the way's row scrolls instead of widening it. */
    .play {
      grid-template-columns: minmax(0, 1fr);
    }

    /* One column (a phone): the way first, as it's played (the day, the moment at its foot)
       or to be laid, then the trip's panel (docs/mobile.md §2.4). */
  }
</style>
