<script lang="ts">
  import {
    Advances,
    CharacterCard,
    placeApp,
    placeUrl,
    roster,
    sheetText,
    StartRolls,
  } from '@open-tabletop/character-ui'
  import type { CharacterState } from '@open-tabletop/character-engine'
  import {
    campaignPlace,
    editInRoster,
    partyWith,
    putInCampaign,
    takenFromPlay,
    rosterEntry,
    systemName,
    tagsInUse,
    type RosterPlace,
  } from '@open-tabletop/session'
  import {
    appName,
    appUrl,
    campaignUrl,
    confirmAction,
    InfoTip,
    MoreMenu,
    NoteRefInput,
    showToast,
    tooltip,
  } from '@open-tabletop/ui-kit'
  import { placeCampaign } from '@open-tabletop/travel-ui'
  import { listCampaigns } from '@open-tabletop/storage'
  import { deleteCharacter, duplicateCharacter, exportCharacters } from '../lib/actions'
  import { getLocale, t } from '../lib/i18n'
  import { go } from '../lib/nav.svelte'
  import { library, systems } from '../lib/packs.svelte'
  import PartyMembersBox from './PartyMembersBox.svelte'
  import SplitParty from './SplitParty.svelte'

  /** One character of the roster: its card, its notes, where it plays, and what to do with it. */
  let { id }: { id: string } = $props()

  const entry = $derived(rosterEntry(roster.roster, id))
  const character = $derived(entry?.character)
  const found = $derived(character ? systems.sheetOf(character.sheet) : undefined)
  const system = $derived(found?.system)
  /** The Packs tab its sheet is edited in. */
  const sheetTab = $derived(
    !system || !character
      ? 'sheet'
      : character.sheet === system.sheet.id || character.sheet === system.partySheet?.id
        ? 'sheet'
        : character.sheet === system.factions?.sheet.id
          ? 'factions'
          : 'bestiary',
  )
  /** The template it's a copy of, named, if its bestiary is one of its system's. */
  const madeFrom = $derived.by(() => {
    const from = character?.template
    if (!from) return undefined
    const bestiary = system?.bestiary?.find((b) => b.id === from.from)
    const def = bestiary?.def.templates[from.id]
    return {
      ...from,
      name: sheetText(def?.name, getLocale()) ?? from.id,
      bestiaryName: bestiary && (sheetText(bestiary.def.name, getLocale()) ?? from.from),
    }
  })
  const label = $derived(character ? character.name || character.id : '')
  /** A party (its sheet and members), and the party a character is in. */
  const isParty = $derived(!!entry?.members)
  const party = $derived(isParty ? undefined : partyWith(roster.roster, id))
  let splitting = $state(false)
  /** Its note's field, open or not (open when it has one). */
  let noting = $state(false)
  /** The other roster characters, for its relations (`character:<id>`). */
  const targets = $derived(
    roster.roster.characters
      .filter((e) => e.character.id !== id)
      .map((e) => ({
        ref: `character:${e.character.id}`,
        label: e.character.name || e.character.id,
      })),
  )

  const now = () => new Date().toISOString()
  function edit(change: (e: NonNullable<typeof entry>) => NonNullable<typeof entry>) {
    roster.set(editInRoster(roster.roster, id, change, now()))
  }
  const setCharacter = (next: CharacterState) => edit((e) => ({ ...e, character: next }))
  function setNote(value: string) {
    edit((e) => {
      const next = { ...e }
      if (value.trim()) next.noteRef = value.trim()
      else delete next.noteRef
      return next
    })
  }

  const nameOf = (place: RosterPlace) => {
    const app = placeApp(place)
    return app ? appName(app, getLocale()) : place.app
  }
  const placeText = (place: RosterPlace) =>
    place.app === 'campaign'
      ? t('character.inCampaignOnly', { campaign: place.name })
      : t(place.token ? 'character.playsAsToken' : 'character.playsIn', {
          place: place.name,
          app: nameOf(place),
        })

  /** The campaigns it can be in without a trip (a quick game). */
  let campaigns = $state<{ id: string; name: string }[]>([])
  $effect(() => {
    void listCampaigns()
      .then((list) => (campaigns = list.map((c) => ({ id: c.id, name: c.name }))))
      .catch(() => {})
  })
  /** Puts it (a party, with its members) in a campaign without a trip, or in none. */
  async function setCampaign(campaign: string) {
    const taken = takenFromPlay(roster.roster, id)
    if (
      taken.length &&
      !(await confirmAction(
        t('character.leaveConfirm', {
          list: taken
            .map((e) => `${e.character.name || e.character.id} (${e.playing!.name})`)
            .join(', '),
        }),
      ))
    )
      return
    const found = campaigns.find((c) => c.id === campaign)
    roster.set(
      putInCampaign(
        roster.roster,
        id,
        found ? campaignPlace(found.id, found.name || t('character.untitledCampaign')) : undefined,
        now(),
      ),
    )
  }

  /** The campaign the place it plays in is in (read from the map library or Travel's trips). */
  let campaign = $state<{ id: string; name: string }>()
  $effect(() => {
    const place = entry?.playing
    campaign = undefined
    if (place) void placeCampaign(place).then((found) => (campaign = found))
  })

  function duplicate() {
    go({ name: 'character', id: duplicateCharacter(id, t('character.copyName', { name: label })) })
  }

  async function remove() {
    const place = entry?.playing
    const question = place
      ? t('character.confirmDeletePlaying', { name: label, place: placeText(place) })
      : t('character.confirmDelete', { name: label })
    if (!(await confirmAction(question))) return
    deleteCharacter(id)
    showToast(t('character.deleted', { name: label }))
    go({ name: 'welcome' }, true)
  }
</script>

{#if entry && character}
  <article class="character">
    {#if found && system}
      {#if noting}
        <label class="field note">
          <span>{t('character.notes')}<InfoTip markdown={t('character.notesHelp')} /></span>
          <NoteRefInput
            value={entry.noteRef ?? ''}
            placeholder={t('character.notesPlaceholder', { name: label })}
            label={t('character.notes')}
            locale={getLocale()}
            suggest={label}
            context={{ from: `character:${id}` }}
            onchange={setNote}
          />
        </label>
      {/if}

      {#snippet subtitle()}
        {sheetText(found!.def.name, getLocale()) ?? character!.sheet} · {systemName(
          system!,
          getLocale(),
        )} ·
        {#if entry!.playing}
          {@const url = placeUrl(entry!.playing)}
          {#if url}<a href={url}>{placeText(entry!.playing)}</a>{:else}{placeText(
              entry!.playing,
            )}{/if}{#if campaign && entry!.playing.app !== 'campaign'}
            · <a href={campaignUrl(campaign.id)}
              >{t('character.inCampaign', {
                campaign: campaign.name || t('character.untitledCampaign'),
              })}</a
            >{/if}
        {:else}
          <span
            >{t('character.inRoster')}<InfoTip
              markdown={`${t('character.whereHelp')}\n${isParty ? t('party.nowhere') : t('character.nowhere')}`}
            /></span
          >
        {/if}
        {#if party}
          · <a
            href="#/character/{encodeURIComponent(party.character.id)}"
            onclick={(e) => {
              e.preventDefault()
              go({ name: 'character', id: party!.character.id })
            }}>{t('character.ofParty', { party: party.character.name || party.character.id })}</a
          >
        {/if}
      {/snippet}

      {#snippet actions()}
        <button
          class="button"
          class:on={!!entry!.noteRef}
          aria-expanded={noting}
          use:tooltip={t('character.notesHelp')}
          onclick={() => (noting = !noting)}>✎ {t('character.note')}</button
        >
        <button
          class="button"
          use:tooltip={isParty ? t('party.duplicateTip') : t('character.duplicateTip')}
          onclick={duplicate}>{t('character.duplicate')}</button
        >
        <button
          class="button"
          use:tooltip={t('character.exportTip')}
          onclick={() => void exportCharacters([entry!], label)}>{t('character.export')}</button
        >
        <MoreMenu label={t('character.more')}>
          {#if isParty && system?.partySheet && !entry!.playing && entry!.members?.length}
            <button use:tooltip={t('party.splitTip')} onclick={() => (splitting = true)}
              >{t('party.split')}</button
            >
          {/if}
          <a href="{appUrl('packs')}#/system/{encodeURIComponent(system!.id)}/{sheetTab}"
            >{t('character.editSheet')}</a
          >
          {#if madeFrom?.bestiaryName}
            <button
              onclick={() =>
                go({ name: 'bestiary', bestiary: madeFrom!.from, template: madeFrom!.id })}
              >{t('character.openTemplate')}</button
            >
          {/if}
          <button class="danger" onclick={remove}>{t('character.delete')}</button>
        </MoreMenu>
      {/snippet}

      {#snippet notice()}
        <!-- What needs you, when something does: advances ready, what it rolled as it was made. -->
        <div class="needs">
          <Advances
            system={system!}
            sheet={{ id: character!.sheet, def: found!.def }}
            character={character!}
            locale={getLocale()}
            oracle={library.engine}
            onadvance={(next) => setCharacter(next)}
          />
          {#if !entry?.playing}
            <StartRolls
              sheet={found!.def}
              character={character!}
              locale={getLocale()}
              onchange={setCharacter}
            />
          {/if}
        </div>
      {/snippet}

      <CharacterCard
        sheet={found.def}
        {character}
        catalogues={system.items}
        tagChoices={tagsInUse(system, roster.roster)}
        locale={getLocale()}
        {targets}
        banner={isParty ? t('party.bannerOf', { name: character.name ?? character.id }) : undefined}
        {subtitle}
        {actions}
        {notice}
        onchange={setCharacter}
      />

      {#if isParty}
        <PartyMembersBox {entry} {system} />
      {/if}

      <details class="made">
        <summary>{t('character.howMade')}</summary>
        <dl class="facts">
          <dt>{t('character.sheet')}<InfoTip markdown={t('character.sheetHelp')} /></dt>
          <dd><code>{character.sheet}</code></dd>
          {#if madeFrom}
            <dt>{t('character.madeFrom')}<InfoTip markdown={t('character.madeFromHelp')} /></dt>
            <dd>
              {madeFrom.bestiaryName
                ? `${madeFrom.name} (${madeFrom.bestiaryName})`
                : `${madeFrom.name} · ${madeFrom.from}`}
            </dd>
          {/if}
          <dt>{t('character.id')}<InfoTip markdown={t('character.idHelp', { id })} /></dt>
          <dd><code>{id}</code></dd>
          {#if campaigns.length}
            <dt>{t('character.campaign')}<InfoTip markdown={t('character.campaignHelp')} /></dt>
            <dd>
              <select
                value={entry.playing?.app === 'campaign' ? entry.playing.id : ''}
                onchange={(e) => {
                  const value = e.currentTarget.value
                  e.currentTarget.value = entry.playing?.app === 'campaign' ? entry.playing.id : ''
                  void setCampaign(value)
                }}
              >
                <option value="">{t('character.noCampaign')}</option>
                {#each campaigns as c (c.id)}
                  <option value={c.id}>{c.name || t('character.untitledCampaign')}</option>
                {/each}
              </select>
            </dd>
          {/if}
        </dl>
      </details>
    {:else}
      <h1 class="page-title">{label}</h1>
      <p class="help">{t('character.missingSheet', { sheet: character.sheet })}</p>
      <dl class="facts">
        {#each Object.entries(character.values) as [key, value] (key)}
          <dt>{key}</dt>
          <dd>{value}</dd>
        {/each}
      </dl>
      <div>
        <button class="button danger" onclick={remove}>{t('character.delete')}</button>
      </div>
    {/if}
  </article>
  {#if splitting && system}
    <SplitParty {entry} {system} onclose={() => (splitting = false)} />
  {/if}
{:else}
  <p class="help">{t('character.notFound')}</p>
{/if}

<style>
  .character {
    display: flex;
    flex-direction: column;
    gap: 18px;
    max-width: 1400px;
  }

  .needs {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .needs:empty {
    display: none;
  }

  .needs > :global(*) {
    margin: 0;
  }

  .button.on {
    border-color: var(--accent);
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-width: 420px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .made > summary {
    font-size: 13px;
    color: var(--text-muted);
    cursor: pointer;
  }

  .made .facts {
    margin-top: 8px;
  }

  .help {
    color: var(--text-muted);
  }
</style>
