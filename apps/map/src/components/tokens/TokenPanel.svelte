<script lang="ts">
  import type { CharacterState } from '@open-tabletop/character-engine'
  import FieldEditor from '../FieldEditor.svelte'
  import {
    Advances,
    tablesOf,
    CharacterCard,
    CharacterWizardDialog,
    makeMember,
    type Made,
    characterPicture,
    characterUrl,
    roster,
    SheetOrigin,
    sheetText,
  } from '@open-tabletop/character-ui'
  import { templateChoices, tripTab } from '@open-tabletop/travel-ui'
  import {
    characterId,
    keepInRoster,
    partyOf,
    playingAt,
    rosterCreatures,
    systemSheets,
    tagsInUse,
    takeFromRoster,
  } from '@open-tabletop/session'
  import { tokenPlace } from '../../lib/play/roster'
  import { activeSystem, oracle } from '../../lib/play/systems'
  import { ImageSlot, InfoTip, confirmAction, tooltip } from '@open-tabletop/ui-kit'
  import { formatCoord, parseKey } from '@open-tabletop/hex'
  import { RemoveTokenCommand } from '../../lib/commands/tokens'
  import { getLocale, t, t as tr, type MessageKey } from '../../lib/i18n/index.svelte'
  import {
    DEFAULT_TOKEN_ICONS,
    type MapToken,
    TOKEN_KINDS,
    tokenColor,
    type TokenKind,
  } from '@open-tabletop/map'
  import { partyChanged, partyMoved } from '../../lib/play/play'
  import { editor } from '../../lib/store/editor.svelte'
  import { view } from '../../lib/store/view'
  import ColorPicker from '../ColorPicker.svelte'
  import { NoteRefInput } from '@open-tabletop/ui-kit'
  import { noteContext } from '../../lib/noteContext'
  import NameDisplay from '../NameDisplay.svelte'
  import TokenIconPicker from './TokenIconPicker.svelte'

  /** New tokens are characters or creatures; the party is placed from Play mode. */
  const PLACEABLE: TokenKind[] = ['pc', 'npc', 'enemy']

  const selected = $derived(
    editor.selectedToken ? editor.tokens.find((t) => t.id === editor.selectedToken) : undefined,
  )
  const groups = $derived(
    TOKEN_KINDS.map((kind) => ({
      kind,
      tokens: editor.tokens.filter((t) => t.kind === kind),
    })).filter((g) => g.tokens.length),
  )
  const coord = (hex: string) =>
    formatCoord(parseKey(hex as MapToken['hex'] & string), editor.grid.coordFormat, editor.grid)

  function setTemplateKind(kind: TokenKind) {
    const t = editor.tokenTemplate
    // Keep a custom icon; swap a default one for the new kind's.
    const iconId = Object.values(DEFAULT_TOKEN_ICONS).includes(t.iconId)
      ? DEFAULT_TOKEN_ICONS[kind]
      : t.iconId
    editor.tokenTemplate = { ...t, kind, iconId, from: undefined }
  }

  /** The templates of the system's bestiary (and those its campaign's packs add). */
  const bestiary = $derived(templateChoices(activeSystem(), getLocale()))
  /** New tokens are copies of a template, with its look and its sheet (none: plain tokens). */
  function fromBestiary(id: string) {
    const choice = bestiary.find((c) => c.id === id)
    if (!choice) {
      editor.tokenTemplate = { ...editor.tokenTemplate, from: undefined }
      return
    }
    const look = partyOf(activeSystem()).bestiary?.(id)?.template.token ?? {}
    const kind = look.kind ?? 'enemy'
    editor.tokenTemplate = {
      kind,
      iconId: look.icon ?? DEFAULT_TOKEN_ICONS[kind],
      ...(look.color && { color: look.color }),
      from: { id, name: choice.name },
    }
  }

  /** The party's sheet, stats and characters are Play's: its Party tab. */
  function openParty() {
    tripTab.choose('party')
    editor.tool = 'play'
  }

  function update(change: (token: MapToken) => MapToken) {
    if (selected) editor.updateToken(selected.id, change)
  }

  /** The token's character as edited, without what the token itself keeps (its id and name). */
  function keepSheet(next: CharacterState) {
    update((tk) => {
      const character: Partial<CharacterState> = { ...next }
      delete character.id
      delete character.name
      return { ...tk, character: character as MapToken['character'] }
    })
  }

  /** The sheet of the map's system, for its characters and creatures (a statblock). */
  const sheet = $derived(activeSystem().sheet)
  const sheetName = $derived(
    (sheet && sheetText(sheet.def.name, getLocale())) || t('tokens.sheetDefault'),
  )
  /** The token's sheet being made step by step (`CharacterWizardDialog`). */
  let making = $state(false)
  function giveSheet(made: Made) {
    making = false
    if (!sheet || !selected) return
    const name = made.name || selected.name
    const built = makeMember(
      activeSystem(),
      {
        id: selected.id,
        ...(name && { name }),
        ...(made.values && { values: made.values }),
        ...(made.texts && { texts: made.texts }),
      },
      made.chosen,
      made.seed,
      tablesOf(made, oracle()),
    )
    const character: Partial<typeof built> = { ...built }
    delete character.id
    delete character.name
    update((tk) => ({
      ...tk,
      ...(name && { name }),
      character: character as MapToken['character'],
    }))
  }

  /**
   * The sheet the token's character is made with: the system's characters' one, or another of
   * its sheets (a creature placed from the bestiary is made with its template's).
   */
  const own = $derived.by(() => {
    const id = selected?.character?.sheet
    const def = id ? systemSheets(activeSystem())[id] : undefined
    return id && def ? { id, def } : sheet
  })

  /** The roster character the token's sheet is, if any. */
  const linked = $derived(
    selected ? playingAt(roster.roster, tokenPlace(selected.id))[0] : undefined,
  )
  /** Roster characters that could be this token (a recurring NPC, a creature). */
  const available = $derived(
    sheet && selected
      ? rosterCreatures(activeSystem(), roster.roster, tokenPlace(selected.id))
      : [],
  )

  function keep() {
    if (!selected?.character) return
    const id = characterId(
      selected.name || selected.id,
      roster.roster.characters.map((e) => e.character.id),
    )
    const character = { ...selected.character, id, ...(selected.name && { name: selected.name }) }
    roster.set(
      keepInRoster(roster.roster, character, new Date().toISOString(), tokenPlace(selected.id))
        .roster,
    )
  }

  /** The token becomes a roster character (taken from where it was, after asking). */
  async function fromRoster(id: string) {
    const entry = available.find((e) => e.character.id === id)
    if (!entry || !selected) return
    const name = entry.character.name || entry.character.id
    if (
      entry.playing &&
      !(await confirmAction(t('tokens.rosterTake', { name, place: entry.playing.name })))
    )
      return
    const taken = takeFromRoster(
      roster.roster,
      id,
      tokenPlace(selected.id),
      new Date().toISOString(),
    )
    if (!taken) return
    roster.set(taken.roster)
    const character: Partial<typeof taken.character> = { ...taken.character }
    delete character.id
    delete character.name
    update((tk) => ({
      ...tk,
      ...(!tk.name && { name }),
      character: character as MapToken['character'],
    }))
  }

  /**
   * Changing the kind keeps the token's look: an automatic color is fixed first, since
   * the automatic one depends on the kind. Becoming the party demotes the current one.
   */
  async function setKind(kind: TokenKind) {
    if (!selected || selected.kind === kind) return
    const trip = !!editor.play?.rules?.session
    const party = editor.tokens.find((t) => t.kind === 'party' && t.id !== selected.id)
    const name = (t: MapToken) => t.name || tr(`tokens.kinds.${t.kind}` as MessageKey)
    if (kind === 'party' && (party || trip)) {
      const message = trip ? 'tokens.confirmPartyTrip' : 'tokens.confirmParty'
      if (
        !(await confirmAction(tr(message, { name: name(selected), old: party ? name(party) : '' })))
      )
        return
    }
    if (selected.kind === 'party' && trip && !(await confirmAction(tr('tokens.confirmNoParty'))))
      return
    const keepColor = (t: MapToken): MapToken => ({ ...t, color: tokenColor(t, editor.tokens) })
    const wasParty = selected.kind === 'party'
    if (kind === 'party' && party)
      editor.updateToken(party.id, (t) => ({ ...keepColor(t), kind: 'pc' }))
    update((t) => ({ ...keepColor(t), kind }))
    // The trip follows the party token.
    if (kind === 'party' || wasParty) partyChanged()
  }

  /** The token before a slider drag: the drag previews live and is recorded once. */
  let before: MapToken | null = null

  function restyle(nameStyle: MapToken['nameStyle'], live: boolean) {
    if (!selected) return
    const id = selected.id
    before ??= structuredClone(editor.getToken(id)!)
    editor.map.tokens = editor.map.tokens.map((t) => (t.id === id ? { ...t, nameStyle } : t))
    editor.notify({ kind: 'tokens' })
    if (live) return
    const after = structuredClone(editor.getToken(id)!)
    const start = before
    before = null
    editor.map.tokens = editor.map.tokens.map((t) => (t.id === id ? start : t))
    editor.updateToken(id, () => after)
  }

  function select(token: MapToken) {
    editor.selectedToken = token.id
    if (token.hex) view.centerOn(parseKey(token.hex))
  }

  function takeOff() {
    if (!selected) return
    update((t) => ({ ...t, hex: undefined }))
    if (selected.kind === 'party') partyMoved(undefined)
  }

  async function remove() {
    if (!selected) return
    const trip = selected.kind === 'party' && !!editor.play?.rules?.session
    const name = selected.name || tr(`tokens.kinds.${selected.kind}` as MessageKey)
    if (
      !(await confirmAction(
        tr(trip ? 'tokens.confirmDeleteParty' : 'tokens.confirmDelete', { name }),
      ))
    )
      return
    editor.execute(new RemoveTokenCommand(structuredClone(selected)))
    if (selected.kind === 'party') partyMoved(undefined)
    editor.selectedToken = null
  }
</script>

{#if selected}
  <div class="group">
    <div class="head">
      <strong>{selected.name || t(`tokens.kinds.${selected.kind}` as MessageKey)}</strong>
      <button class="link" onclick={() => (editor.selectedToken = null)}
        >{t('tokens.deselect')}</button
      >
    </div>
    <label class="field">
      <span>{t('tokens.name')}</span>
      <input
        type="text"
        value={selected.name}
        onchange={(e) => {
          const name = e.currentTarget.value
          update((t) => ({ ...t, name }))
        }}
      />
    </label>
    <div class="segmented" role="radiogroup" aria-label={t('tokens.kind')}>
      {#each TOKEN_KINDS as kind (kind)}
        <button
          role="radio"
          aria-checked={selected.kind === kind}
          class:active={selected.kind === kind}
          onclick={() => setKind(kind)}>{t(`tokens.kinds.${kind}` as MessageKey)}</button
        >
      {/each}
    </div>
    <TokenIconPicker
      value={selected.iconId}
      onchange={(iconId) => iconId && update((t) => ({ ...t, iconId }))}
    />
    <ColorPicker
      value={selected.color}
      auto
      onchange={(color) => update((t) => ({ ...t, color }))}
    />
    <label class="check">
      <input
        type="checkbox"
        checked={selected.halo !== false}
        onchange={(e) => {
          const halo = e.currentTarget.checked
          update((t) => ({ ...t, halo: halo ? undefined : false }))
        }}
      />
      {t('iconStyle.halo')}<InfoTip text={t('iconStyle.haloHelp')} />
    </label>
    <NameDisplay
      kind="tokenNames"
      show={!!selected.showName}
      style={selected.nameStyle}
      onshow={(show) => update((t) => ({ ...t, showName: show || undefined }))}
      onstyle={(nameStyle, live) => restyle(nameStyle, live)}
    />
    <label class="field">
      <span>{t('tokens.note')}</span>
      <NoteRefInput
        locale={getLocale()}
        value={selected.note ?? ''}
        placeholder={t('tokens.notePlaceholder')}
        suggest={selected.name}
        context={noteContext(selected.hex)}
        label={t('tokens.note')}
        onchange={(note) => update((t) => ({ ...t, note: note.trim() || undefined }))}
      />
    </label>
    {#if sheet && selected.kind !== 'party'}
      <div class="field">
        <span>{t('tokens.sheet')}<InfoTip text={t('tokens.sheetHelp')} /></span>
        <SheetOrigin
          sheet={own ?? sheet}
          system={activeSystem()}
          locale={getLocale()}
          where={t('play.systemWhere')}
        />
        {#if selected.character}
          {@const picture = characterPicture({
            ...selected.character,
            id: selected.id,
            name: selected.name,
          })}
          <!-- Its portrait (its sheet's, or its template's), drawn on the map in place of its icon when asked. -->
          <div class="picture">
            <ImageSlot
              image={picture}
              shape="portrait"
              size={64}
              locale={getLocale()}
              title={t('tokens.portraitOf', {
                name: selected.name || t(`tokens.kinds.${selected.kind}` as MessageKey),
              })}
              onchange={(id) =>
                update((tk) => {
                  if (!tk.character) return tk
                  const character = { ...tk.character }
                  if (id) character.picture = id
                  else delete character.picture
                  return { ...tk, character }
                })}
            />
            <label class="check">
              <input
                type="checkbox"
                checked={!!selected.showPicture}
                disabled={!picture && !selected.showPicture}
                onchange={(e) => {
                  const show = e.currentTarget.checked
                  update((tk) => ({ ...tk, showPicture: show || undefined }))
                }}
              />
              {t('tokens.showPicture')}<InfoTip markdown={t('tokens.showPictureHelp')} />
            </label>
          </div>
          <Advances
            system={activeSystem()}
            sheet={own ?? sheet}
            character={{ ...selected.character, id: selected.id, name: selected.name }}
            locale={getLocale()}
            oracle={oracle()}
            onadvance={(next) => keepSheet(next)}
          />
          <CharacterCard
            sheet={(own ?? sheet).def}
            catalogues={activeSystem().items}
            tagChoices={tagsInUse(activeSystem(), roster.roster)}
            character={{ ...selected.character, id: selected.id, name: selected.name }}
            locale={getLocale()}
            named={false}
            path="token"
            onchange={keepSheet}
          />
          {#if linked}
            <a class="link" href={characterUrl(linked.character.id)} target="_blank" rel="noopener"
              >{t('tokens.openInCharacters')} ↗</a
            >
          {:else}
            <button class="link" use:tooltip={t('tokens.keepInRosterTip')} onclick={keep}
              >{t('tokens.keepInRoster')}</button
            >
          {/if}
          <button
            class="link"
            onclick={async () =>
              (await confirmAction(t('tokens.confirmNoSheet'))) &&
              update((tk) => ({ ...tk, character: undefined }))}>{t('tokens.removeSheet')}</button
          >
        {:else}
          <button onclick={() => (making = true)}
            >{t('tokens.giveSheet', { sheet: sheetName })}</button
          >
          {#if making}
            <CharacterWizardDialog
              system={activeSystem()}
              title={t('tokens.giveSheet', { sheet: sheetName })}
              create={t('tokens.giveSheetCreate')}
              locale={getLocale()}
              oracle={oracle()}
              initial={{ name: selected.name ?? '' }}
              oncancel={() => (making = false)}
              oncreate={giveSheet}
            />
          {/if}
          {#if available.length}
            <label class="from">
              <span>{t('tokens.fromRoster')}<InfoTip markdown={t('tokens.fromRosterHelp')} /></span>
              <select
                value=""
                onchange={(e) => {
                  const id = e.currentTarget.value
                  e.currentTarget.value = ''
                  if (id) void fromRoster(id)
                }}
              >
                <option value="">{t('tokens.rosterChoose')}</option>
                {#each available as e (e.character.id)}
                  <option value={e.character.id}
                    >{e.character.name || e.character.id}{e.playing
                      ? ` (${t('tokens.rosterPlaysIn', { place: e.playing.name })})`
                      : ''}</option
                  >
                {/each}
              </select>
            </label>
          {/if}
        {/if}
      </div>
    {/if}
    {#if selected.kind === 'party'}
      <!-- The party is played in Play: its sheet, stats and characters live there. -->
      <p class="help">
        {t('tokens.partyHere')}
        <button class="link" onclick={openParty}>{t('tokens.openParty')}</button>
      </p>
    {:else}
      <FieldEditor
        scope="token"
        fields={selected.fields ?? []}
        help={tr('fields.tokenHelp')}
        onchange={(fields) => update((t) => ({ ...t, fields: fields.length ? fields : undefined }))}
      />
    {/if}
    <p class="help">
      {selected.hex ? t('tokens.at', { hex: coord(selected.hex) }) : t('tokens.offMapHelp')}
    </p>
    <div class="actions">
      {#if selected.hex}
        <button onclick={takeOff}>{t('tokens.takeOff')}</button>
      {/if}
      <button class="danger" onclick={remove}>{t('tokens.delete')}</button>
    </div>
  </div>
{:else}
  <div class="group">
    <span class="title">{t('tokens.newTitle')}</span>
    <div class="segmented three" role="radiogroup" aria-label={t('tokens.kind')}>
      {#each PLACEABLE as kind (kind)}
        <button
          role="radio"
          aria-checked={editor.tokenTemplate.kind === kind}
          class:active={editor.tokenTemplate.kind === kind}
          onclick={() => setTemplateKind(kind)}>{t(`tokens.kinds.${kind}` as MessageKey)}</button
        >
      {/each}
    </div>
    <TokenIconPicker
      value={editor.tokenTemplate.iconId}
      onchange={(iconId) => iconId && (editor.tokenTemplate = { ...editor.tokenTemplate, iconId })}
    />
    <ColorPicker
      value={editor.tokenTemplate.color}
      auto
      onchange={(color) => (editor.tokenTemplate = { ...editor.tokenTemplate, color })}
    />
    {#if bestiary.length}
      <label class="field">
        <span>{t('tokens.fromBestiary')}<InfoTip markdown={t('tokens.fromBestiaryHelp')} /></span>
        <select
          value={editor.tokenTemplate.from?.id ?? ''}
          onchange={(e) => fromBestiary(e.currentTarget.value)}
        >
          <option value="">{t('tokens.noTemplate')}</option>
          {#each bestiary as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
        </select>
      </label>
    {/if}
  </div>
{/if}

<div class="field">
  <span>{t('tokens.list')}</span>
  {#each groups as group (group.kind)}
    <span class="kind">{t(`tokens.kindsPlural.${group.kind}` as MessageKey)}</span>
    <ul>
      {#each group.tokens as token (token.id)}
        <li>
          <button class:active={token.id === editor.selectedToken} onclick={() => select(token)}>
            <span class="dot" style:background={tokenColor(token, editor.tokens)}></span>
            <span class="name">{token.name || t(`tokens.kinds.${token.kind}` as MessageKey)}</span>
            <span class="where">{token.hex ? coord(token.hex) : t('tokens.offMap')}</span>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="help">{t('tokens.empty')}</p>
  {/each}
</div>

<p class="help">{t('tokens.help')}</p>

<style>
  .group {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px;
    background: var(--bg);
    border-radius: 6px;
  }

  .head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }

  .title,
  .kind {
    font-size: 12px;
    color: var(--text-muted);
  }

  .kind {
    margin-top: 4px;
  }

  .segmented {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 4px;
  }

  .segmented.three {
    grid-template-columns: repeat(3, 1fr);
  }

  .segmented button,
  .actions button {
    padding: 5px 4px;
    font-size: 12px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  .segmented button.active {
    color: var(--accent);
    border-color: var(--accent);
  }

  .actions {
    display: flex;
    gap: 6px;
  }

  .actions .danger:hover {
    color: var(--danger);
    border-color: var(--danger);
  }

  .check {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li button {
    display: flex;
    gap: 6px;
    align-items: center;
    width: 100%;
    padding: 3px 4px;
    text-align: left;
    background: none;
    border: none;
    border-radius: 4px;
    cursor: pointer;
  }

  li button:hover,
  li button.active {
    background: color-mix(in srgb, var(--accent) 12%, transparent);
  }

  .dot {
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }

  .name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .where {
    font-size: 11px;
    color: var(--text-muted);
  }

  .help {
    margin: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  .link {
    align-self: flex-start;
    padding: 0;
    font-size: 12px;
    color: var(--accent);
    background: none;
    border: none;
    cursor: pointer;
  }

  a.link {
    text-decoration: none;
  }

  .picture {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .from {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 12px;
    color: var(--text-muted);
  }
</style>
