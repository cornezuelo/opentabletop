<script lang="ts">
  import { placeLabel } from '../lib/io/submaps'
  import HexSubMaps from './hex/HexSubMaps.svelte'
  import { openLibraryMap } from '../lib/io/actions.svelte'
  import { systemName, travels } from '@open-tabletop/session'
  import { NeedsCharacters, pacing, TripPanel, TripSetup } from '@open-tabletop/travel-ui'
  import { getLocale, t, type MessageKey } from '../lib/i18n/index.svelte'
  import {
    clearTrail,
    editSession,
    shareSession,
    resetParty,
    restartRules,
    sessionOf,
    setDiscover,
    setMode,
    step,
    undoLastStep,
    rollLastAgain,
    updatePlay,
    type Season,
    playWorld,
    destinationHelp,
  } from '../lib/play/play'
  import { canUndoStep, lastStepRolls } from '../lib/play/steps.svelte'
  import { oracleUi } from '../lib/play/oracle'
  import { mapPlace } from '../lib/play/roster'
  import { answerWorld, worldFactsNow, worldWaiting as waitingNow } from '../lib/play/world.svelte'
  import {
    activeSystem,
    getSystem,
    mapSystemId,
    oracle,
    playSystems,
    systemUsesOf,
  } from '../lib/play/systems'
  import { editor } from '../lib/store/editor.svelte'
  import { terrainLabel } from '../lib/terrainName'
  import type { HexKey } from '@open-tabletop/map'
  import { InfoTip, confirmAction, Select, WholePicture } from '@open-tabletop/ui-kit'

  /** The party is a token: its look is edited in Tokens, its position by playing. */
  const party = $derived(editor.tokens.find((t) => t.kind === 'party'))

  const play = $derived(editor.play)
  /** A march told a place at a time is shown as it's told (travel-ui's `pacing`). */
  const toldSession = (s: ReturnType<typeof sessionOf>) => s && pacing.view(s)
  const session = $derived(play ? toldSession(sessionOf(play)) : null)
  /** What the campaign's world waits for: the trip doesn't move until it's answered. */
  const worldWaiting = $derived.by(() => {
    void editor.waiting
    return editor.waiting ? waitingNow() : undefined
  })
  // The trip plays the system it was started with; new trips, the map's.
  const system = $derived(activeSystem())
  const mapSystem = $derived(mapSystemId())
  const otherSystem = $derived(session && play?.rules && play.rules.system !== mapSystem)
  /** The map the trip went on into: a sub-map or the parent, by name. */
  const awayName = (id: string) =>
    [editor.linked.parent, ...(editor.linked.children ?? [])].find((m) => m?.meta.id === id)?.meta
      .name ||
    editor.linked.ancestors.find((a) => a.id === id)?.name ||
    id
  const coord = (key: string) => {
    void editor.grid
    return placeLabel(key)
  }

  let newSeason = $state<Season>('spring')

  const systemLabel = (id: string) => systemName(getSystem(id), getLocale())
  /** A system that isn't loaded is one that doesn't travel, named by its id. */
  const loaded = $derived(playSystems().some((s) => s.id === system.id))

  /**
   * What the characters' relations may point at on this map: its places, its regions and
   * its named hexes (by reference: `poi:<id>`, `region:<name>`, `hex:<col,row>`).
   */
  function relationTargets(): { ref: string; label: string }[] {
    const out: { ref: string; label: string }[] = []
    for (const [key, hex] of Object.entries(editor.map.hexes)) {
      for (const poi of hex?.pois ?? [])
        if (poi.name) out.push({ ref: `poi:${poi.id}`, label: poi.name })
      if (hex?.name) out.push({ ref: `hex:${key}`, label: `${hex.name} (${coord(key)})` })
    }
    for (const region of editor.map.regions)
      if (region.name) out.push({ ref: `region:${region.name}`, label: region.name })
    return out
  }
  /** The map as a place of the roster (its name follows the map's). */
  const rosterPlace = $derived((void editor.meta.name, mapPlace()))

  /** The picture of a cell: its own, else the first of its places that has one. */
  function pictureAt(key: HexKey): { id: string; name: string } | undefined {
    void editor.revision
    const cell = editor.map.hexes[key]
    if (cell?.picture) return { id: cell.picture, name: cell.name ?? '' }
    const poi = cell?.pois?.find((p) => p.picture)
    return poi?.picture ? { id: poi.picture, name: poi.name } : undefined
  }
</script>

{#snippet mapOptions()}
  <span class="label">{t('play.mode')}<InfoTip text={t('play.modeHelp')} /></span>
  <div class="segmented" role="radiogroup" aria-label={t('play.mode')}>
    {#each ['simple', 'rules'] as const as mode (mode)}
      <button
        role="radio"
        aria-checked={(play?.mode ?? 'simple') === mode}
        class:active={(play?.mode ?? 'simple') === mode}
        onclick={() => setMode(mode)}>{t(`play.modes.${mode}` as MessageKey)}</button
      >
    {/each}
  </div>

  {#if play?.mode === 'rules'}
    <TripSetup
      systems={playSystems()}
      system={mapSystem}
      locale={getLocale()}
      bind:season={newSeason}
      startNote={editor.world ? t('play.worldStart') : undefined}
      systemNote={t('play.systemNote')}
      primary={!session}
      onrestart={async (system, season) =>
        (play?.away
          ? await confirmAction(t('submap.confirmNewTrip', { name: awayName(play.away) }))
          : !session?.journal.length || (await confirmAction(t('play.confirmNewTrip')))) &&
        restartRules(system, season)}
    />
    {#if otherSystem}
      <p class="hint">
        {t('play.otherSystem', { trip: systemLabel(system.id), map: systemLabel(mapSystem) })}
      </p>
    {/if}
  {/if}

  {@render settings()}
{/snippet}

<!-- What's set once: how the map is discovered, the trail, the party taken off. -->
{#snippet settings()}
  {#if system.bindings?.discover}
    {@const discover = play?.discover}
    <div class="discover">
      <label class="check">
        <input
          type="checkbox"
          checked={!!discover?.on}
          onchange={(e) => setDiscover({ ...discover, on: e.currentTarget.checked })}
        />
        {t('play.discover')}
        <InfoTip text={t('play.discoverHelp')} />
      </label>
      {#if discover?.on}
        <Select
          label={t('play.reveal')}
          value={discover.reveal ?? system.bindings.discover.reveal ?? 'neighbors'}
          options={[
            { value: 'neighbors', label: t('play.revealNeighbors') },
            { value: 'entered', label: t('play.revealEntered') },
            ...(system.bindings.discover.piece
              ? [{ value: 'pieces', label: t('play.revealPieces') }]
              : []),
          ]}
          onchange={(v) =>
            setDiscover({ on: true, reveal: v as 'neighbors' | 'entered' | 'pieces' })}
        />
      {/if}
    </div>
  {/if}

  <label class="check">
    <input
      type="checkbox"
      checked={play?.showTrail ?? true}
      onchange={(e) => updatePlay((p) => ({ ...p, showTrail: e.currentTarget.checked }))}
    />
    {t('play.showTrail')}<InfoTip text={t('play.showTrailHelp')} />
  </label>
  <label class="check">
    <input
      type="checkbox"
      checked={play?.straightTrail ?? false}
      onchange={(e) =>
        updatePlay((p) => ({ ...p, straightTrail: e.currentTarget.checked || undefined }))}
    />
    {t('play.straightTrail')}<InfoTip text={t('play.straightTrailHelp')} />
  </label>
  {#if session?.present?.length}
    <label class="check">
      <input
        type="checkbox"
        checked={play?.copiesApart ?? false}
        onchange={(e) =>
          updatePlay((p) => ({ ...p, copiesApart: e.currentTarget.checked || undefined }))}
      />
      {t('play.copiesApart')}<InfoTip markdown={t('play.copiesApartHelp')} />
    </label>
  {/if}

  {#if party?.hex}
    <div class="actions">
      <button
        onclick={async () => (await confirmAction(t('play.confirmClearTrail'))) && clearTrail()}
        >{t('play.clearTrail')}</button
      >
      <button
        class="danger"
        onclick={async () =>
          (await confirmAction(
            t(session ? 'play.confirmRemovePartyTrip' : 'play.confirmRemoveParty'),
          )) && resetParty()}>{t('play.removeParty')}</button
      >
    </div>
  {/if}
{/snippet}

{#snippet ways()}
  {#if party?.hex}
    <!-- The picture of where the party stands, above the journal, as it arrives. -->
    {@const shown = pictureAt(party.hex)}
    {#if shown}
      <WholePicture
        image={shown.id}
        title={shown.name}
        locale={getLocale()}
        shape="place"
        maxHeight={160}
        disabled
        onchange={() => {}}
      />
    {/if}
    <!-- Where the party stands leads into another map: Go in / Go out from here. -->
    <HexSubMaps key={party.hex} editing={false} />
  {/if}
{/snippet}

{#if play?.away}
  {@const away = play.away}
  <p class="away">
    {t('submap.away', { name: awayName(away) })}
    <button class="link" onclick={() => openLibraryMap(away)}>{t('submap.openAway')}</button>
  </p>
{/if}

<!-- On a trip the panel is for playing: these options wait in its Options tab. -->
{#if play?.mode === 'rules' && session && play.rules && travels(system)}
  <TripPanel
    {system}
    oracle={oracle()}
    {session}
    startDay={play.rules.startDay}
    locale={getLocale()}
    hexLabel={coord}
    relationTargets={relationTargets()}
    terrainName={terrainLabel}
    world={playWorld(system)}
    facts={worldFactsNow()}
    title={editor.map.meta.name || t('map.untitled')}
    nameOf={oracleUi.nameOf}
    rowsOf={oracleUi.rowsOf}
    destinationHint={destinationHelp()}
    arrivedHint={destinationHelp(true)}
    onstep={step}
    place={rosterPlace}
    systemWhere={t('play.systemWhere')}
    uses={systemUsesOf(system)}
    onedit={editSession}
    onshare={shareSession}
    {worldWaiting}
    onworld={answerWorld}
    canUndo={canUndoStep()}
    onundo={() => void undoLastStep()}
    rolls={lastStepRolls()}
    onreroll={(offer, picked) => void rollLastAgain(offer, picked)}
    status={false}
    here={ways}
    options={mapOptions}
  />
{:else}
  <!-- No trip yet: the one thing to do first, then how to do without rules; what's set once
       folded under it. -->
  <div class="start">
    {#if !party?.hex}
      <p class="hint">{t('play.placeHelp')}</p>
    {:else if (play?.mode ?? 'simple') === 'simple'}
      <p class="hint">{t('play.simpleHelp', { hex: coord(party.hex) })}</p>
    {/if}
    {#if travels(system)}
      <NeedsCharacters
        {system}
        campaign={editor.campaign.id}
        bringing={play?.rules?.system === system.id
          ? (sessionOf(play)?.members ?? play.rules.members ?? []).length
          : 0}
        locale={getLocale()}
      />
      <TripSetup
        systems={playSystems()}
        system={mapSystem}
        locale={getLocale()}
        bind:season={newSeason}
        startNote={editor.world ? t('play.worldStart') : undefined}
        systemNote={t('play.systemNote')}
        primary
        startLabel={t('play.start')}
        onrestart={async (system, season) =>
          (!play?.away ||
            (await confirmAction(t('submap.confirmNewTrip', { name: awayName(play.away) })))) &&
          restartRules(system, season)}
      />
    {:else}
      <p class="hint">
        {loaded
          ? t('play.noTravel', { system: systemLabel(system.id) })
          : t('map.systemMissing', { system: system.id })}
      </p>
    {/if}
    {#if (play?.mode ?? 'simple') !== 'simple' || !party?.hex}
      <span class="without"
        ><button class="link" onclick={() => setMode('simple')}>{t('play.withoutRules')}</button
        ><InfoTip markdown={t('play.withoutRulesHelp')} /></span
      >
    {/if}
  </div>
  <details class="settings">
    <summary class="overline">{t('play.settings')}</summary>
    <div class="settings-body">{@render settings()}</div>
  </details>
{/if}

<style>
  .start {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    border: 1px solid var(--panel-border);
    border-radius: 6px;
  }

  .start .hint {
    margin: 0;
  }

  .without {
    align-self: flex-start;
    font-size: 13px;
  }

  .without .link {
    text-align: left;
  }

  .settings {
    margin-top: 10px;
  }

  .settings summary {
    cursor: pointer;
  }

  .settings-body {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 8px;
  }

  .away {
    margin: 0 0 8px;
    padding: 6px 8px;
    font-size: 13px;
    border: 1px solid var(--accent);
    border-radius: 4px;
  }

  .away .link {
    padding: 0;
    font: inherit;
    color: var(--accent);
    background: none;
    border: none;
    cursor: pointer;
    text-decoration: underline;
  }

  .segmented {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
  }

  .segmented button,
  .actions button {
    padding: 5px 8px;
    font-size: 12px;
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  .segmented button.active {
    color: var(--accent);
    border-color: var(--accent);
  }

  .actions button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .danger:hover {
    color: var(--danger);
    border-color: var(--danger);
  }

  .label {
    font-size: 12px;
    color: var(--text-muted);
  }

  /* Discovering and what it reveals, on one line. */
  .discover {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
    align-items: center;
  }

  .discover :global(.select) {
    flex: 1 1 8em;
    min-width: 0;
  }
</style>
