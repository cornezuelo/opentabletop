<script lang="ts">
  import {
    carriedOf,
    fieldBounds,
    fitsIn,
    hasRoom,
    itemFromCatalogue,
    placesOf,
    roomFor,
    roomUsed,
    sizeOf,
    type Catalogue,
    type CharacterAction,
    type CharacterState,
    type ItemState,
    type Place,
    type Sheet,
  } from '@open-tabletop/character-engine'
  import { ImageSlot, InfoTip, Markdown, SuggestInput, tooltip } from '@open-tabletop/ui-kit'
  import { itemPicture } from './pictures'
  import { valueView } from './display'
  import { translator } from './i18n'
  import { idName, itemId, itemName, sheetText } from './texts'
  import ValueControl from './ValueControl.svelte'

  /**
   * What a character has: its items, grouped by the places the sheet declares (and its own,
   * and the containers it carries), each with its count and the fields the sheet gives
   * items, moved, changed, dropped or added from the system's catalogues or by hand. Every
   * change goes through the character engine (`onaction`).
   */
  let {
    sheet,
    character,
    catalogues = [],
    locale,
    disabled = false,
    path,
    usable,
    onuse,
    onaction,
  }: {
    sheet: Sheet
    character: CharacterState
    /** The system's item catalogues, to add from. */
    catalogues?: readonly { id: string; def: Catalogue }[]
    locale: string
    disabled?: boolean
    /** How tables reach this character (`characters.kael`). */
    path: string
    /**
     * Whether an item can be used now (its entry's `use:`), from the host: undefined, it has
     * no **Use**; `''`, it can; else why not, in words.
     */
    usable?: (item: ItemState) => string | undefined
    /** An item used (its **Use**), where the host plays it (a trip). */
    onuse?: (item: ItemState) => void
    onaction: (action: CharacterAction) => void
  } = $props()

  const t = translator(() => locale)
  const text = (value: Parameters<typeof sheetText>[0], fallback = '') =>
    sheetText(value, locale) ?? (fallback ? idName(fallback) : '')

  const items = $derived(character.items ?? [])
  const fields = $derived(Object.entries(sheet.items?.fields ?? {}))
  const places = $derived(placesOf(sheet.items, character))
  const used = $derived(roomUsed(sheet.items, character))
  /** All it carries, against the sheet's total room (`items.room`), if it has one. */
  const carried = $derived(carriedOf(sheet.items, character))
  const nameOf = (item: ItemState) => itemName(item, catalogues, locale)
  /** A place's name: the sheet's, its own, or the container's. */
  function placeName(p: Place): string {
    if (p.item !== undefined) {
      const holder = items.find((i) => i.key === p.item)
      return t('items.inside', { name: holder ? nameOf(holder) : p.id })
    }
    return text(p.name as Parameters<typeof sheetText>[0], p.id)
  }
  /** The groups shown: each place with what's right in it, then what's in none. */
  const groups = $derived.by(() => {
    const ids = new Set(places.map((p) => p.id))
    const out: { place?: Place; items: ItemState[] }[] = places
      .filter((p) => p.item === undefined || items.some((i) => i.key === p.item))
      .map((place) => ({ place, items: items.filter((i) => i.place === place.id) }))
    const loose = items.filter((i) => i.place === undefined || !ids.has(i.place))
    if (loose.length || !places.length) out.push({ items: loose })
    return out
  })

  /** Whether `count` of an item (all of them, if none) may go to a place: it fits and has room. */
  const takes = (place: Place, item: ItemState, count = item.count) =>
    place.id === item.place ||
    (fitsIn(item, place, items) &&
      hasRoom(
        sheet.items,
        character,
        place,
        sizeOf(sheet.items, { ...item, count }),
        count < item.count ? undefined : item.key,
      ))
  /** The places an item may be moved to (where it is, and those with room for it). */
  const fitting = (item: ItemState) => places.filter((p) => takes(p, item))

  /** The item being dragged, if any; a drop with Shift held moves only one of it. */
  let dragging = $state<ItemState>()
  /** The place a drag is over (`''`: in no place). */
  let dragOver = $state<string>()
  const DRAG = 'application/x-opentabletop-item'
  const accepts = (place: Place | undefined, item: ItemState, one = false) =>
    place === undefined ? item.place !== undefined || one : takes(place, item, one ? 1 : item.count)
  function startDrag(e: DragEvent, item: ItemState) {
    dragging = item
    e.dataTransfer?.setData(DRAG, item.key)
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
  }
  function overPlace(e: DragEvent, place: Place | undefined) {
    if (!dragging || !e.dataTransfer?.types.includes(DRAG)) return
    if (!accepts(place, dragging, e.shiftKey)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    dragOver = place?.id ?? ''
  }
  function dropOn(e: DragEvent, place: Place | undefined) {
    const item = dragging
    dragging = dragOver = undefined
    if (!item || !accepts(place, item, e.shiftKey)) return
    e.preventDefault()
    const one = e.shiftKey && item.count > 1
    if (place?.id === item.place && !one) return
    onaction({
      type: 'moveItem',
      key: item.key,
      place: place?.id,
      ...(one && { count: 1 }),
    })
  }

  /** What the catalogues offer, by name. */
  const offered = $derived(
    catalogues.flatMap((c) =>
      Object.entries(c.def.items).map(([id, def]) => ({
        catalogue: c.id,
        id,
        def,
        name: text(def.name, id),
      })),
    ),
  )
  let adding = $state('')
  function add() {
    const typed = adding.trim()
    if (!typed) return
    const found = offered.find((o) => o.name === typed || o.id === typed)
    const item = found
      ? itemFromCatalogue(sheet.items, found.catalogue, found.id, found.def)
      : { id: itemId(typed), name: typed, count: 1, fields: {} }
    // By hand, what has no room is refused (never left behind, nor kept waiting).
    if (roomFor(sheet.items, character, item) < item.count) {
      refused = t('items.noRoom', { name: found?.name ?? typed })
      return
    }
    onaction({ type: 'addItem', item })
    adding = refused = ''
  }
  /** Why the last item written couldn't be added. */
  let refused = $state('')

  let placeName_ = $state('')
  let placeRoom = $state('')
  let placeTags = $state('')
  function addPlace() {
    const name = placeName_.trim()
    if (!name) return
    const room = Number(placeRoom)
    const tags = placeTags
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
    onaction({
      type: 'setPlace',
      id: itemId(name),
      place: {
        name,
        ...(tags.length && { tags }),
        ...(placeRoom.trim() && Number.isFinite(room) && { room }),
      },
    })
    placeName_ = placeRoom = placeTags = ''
  }

  /** An item's explanation: its description, tags and how tables read it. */
  /** What its catalogue says of an item, if anything (held unknown, what it's held as). */
  function descriptionOf(item: ItemState): string {
    const entry = catalogues.find((c) => c.id === item.from)?.def.items[item.id]
    return text(item.unknown && entry?.unknown ? entry.unknown.description : entry?.description)
  }
  function itemHelp(item: ItemState): string {
    // Held unknown, nothing that would say what it is (its tags, how tables name it).
    if (item.unknown) return [descriptionOf(item), t('items.unknown')].filter(Boolean).join('\n\n')
    return [
      descriptionOf(item),
      item.tags?.length && t('items.tagsOf', { list: item.tags.join(', ') }),
      !item.from && t('items.byHand'),
      t('items.readAs', { path, id: item.id, field: fields[0]?.[0] ?? 'count' }),
    ]
      .filter(Boolean)
      .join('\n\n')
  }
  function fieldHelp(id: string): string {
    const def = sheet.items?.fields?.[id]
    return [text(def?.description), def?.spent && t('items.spent')].filter(Boolean).join('\n\n')
  }
</script>

<!-- Its picture (its own, else its catalogue entry's): an empty one shows on hover. -->
{#snippet picture(item: ItemState)}
  {@const shown = itemPicture(item)}
  <span class="item-picture" class:empty={!shown}>
    <ImageSlot
      image={shown}
      shape="item"
      {locale}
      {disabled}
      title={t('items.pictureOf', { name: nameOf(item) })}
      onchange={(id) => onaction({ type: 'editItem', key: item.key, picture: id ?? null })}
    />
  </span>
{/snippet}

<div class="items">
  {#if carried.room !== undefined}
    <p class="carried">
      {t('items.carried')}<InfoTip markdown={t('items.carriedHelp', { path })} />
      <span class="room" class:over={carried.used > carried.room}
        >{t('items.room', { used: carried.used, room: carried.room })}</span
      >
    </p>
  {/if}
  {#each groups as group (group.place?.id ?? '')}
    <section
      class="place"
      class:target={dragOver === (group.place?.id ?? '')}
      class:dimmed={dragging && !accepts(group.place, dragging)}
      aria-label={group.place ? placeName(group.place) : t('items.nowhere')}
      ondragover={(e) => overPlace(e, group.place)}
      ondragleave={() => (dragOver = undefined)}
      ondrop={(e) => dropOn(e, group.place)}
    >
      {#if group.place}
        {@const room = group.place.room}
        {@const full = used[group.place.id] ?? 0}
        <h5 class="subhead">
          {placeName(group.place)}
          {#if room !== undefined}<span class="room" class:over={full > room}
              >{t('items.room', { used: full, room })}</span
            >{/if}
          {#if !disabled && group.place.item === undefined && character.places?.[group.place.id]}
            <button
              class="icon"
              aria-label={t('items.removePlace')}
              use:tooltip={t('items.removePlace')}
              onclick={() => onaction({ type: 'setPlace', id: group.place!.id, place: null })}
              >×</button
            >
          {/if}
        </h5>
      {:else if places.some((p) => !p.cards)}
        <h5 class="subhead">{t('items.nowhere')}</h5>
      {/if}
      {#each group.items as item (item.key)}
        {#if group.place?.cards}
          <!-- A place shown as cards (abilities): each one with what it says and its fields. -->
          <article class="card">
            <h6>
              {@render picture(item)}{nameOf(item)}{#if item.count > 1}<span class="ranks"
                  >×{item.count}</span
                >{/if}
              <InfoTip markdown={itemHelp(item)} />
              {#if !disabled}
                <button
                  class="icon"
                  aria-label={t('items.remove')}
                  use:tooltip={t('items.remove')}
                  onclick={() => onaction({ type: 'removeItem', key: item.key })}>×</button
                >
              {/if}
            </h6>
            {#if descriptionOf(item)}<Markdown text={descriptionOf(item)} />{/if}
            {#each fields as [id, def] (id)}
              {#if item.fields[id] !== undefined}
                <div class="item-field">
                  <span>{text(def.name, id)}</span>
                  <ValueControl
                    view={valueView(
                      def,
                      item.fields[id],
                      fieldBounds(sheet.items, id, character.values),
                      locale,
                    )}
                    label={text(def.name, id)}
                    {locale}
                    {disabled}
                    onset={(v) =>
                      onaction({ type: 'editItem', key: item.key, fields: { [id]: `=${v}` } })}
                  />
                </div>
              {/if}
            {/each}
          </article>
        {:else}
          <div class="item" class:moving={dragging?.key === item.key} class:loose={item.loose}>
            {#if !disabled && (places.length || item.count > 1)}
              <span
                class="grip"
                role="button"
                tabindex="-1"
                aria-label={t('items.drag')}
                draggable="true"
                ondragstart={(e) => startDrag(e, item)}
                ondragend={() => (dragging = dragOver = undefined)}
                use:tooltip={t('items.drag')}>⠿</span
              >
            {/if}
            {@render picture(item)}
            <span class="item-name" class:unknown={item.unknown}
              >{nameOf(item)}<InfoTip markdown={itemHelp(item)} /></span
            >
            <label class="count">
              <span>{t('items.count')}</span>
              <input
                type="number"
                min="0"
                step="1"
                value={item.count}
                {disabled}
                onchange={(e) =>
                  onaction({
                    type: 'editItem',
                    key: item.key,
                    count: `=${Math.max(0, Number(e.currentTarget.value) || 0)}`,
                  })}
              />
            </label>
            {#each fields as [id, def] (id)}
              {#if item.fields[id] !== undefined}
                <div class="item-field">
                  <span
                    >{text(def.name, id)}{#if fieldHelp(id)}<InfoTip
                        markdown={fieldHelp(id)}
                      />{/if}</span
                  >
                  <ValueControl
                    view={valueView(
                      def,
                      item.fields[id],
                      fieldBounds(sheet.items, id, character.values),
                      locale,
                    )}
                    label={text(def.name, id)}
                    {locale}
                    {disabled}
                    onset={(v) =>
                      onaction({ type: 'editItem', key: item.key, fields: { [id]: `=${v}` } })}
                  />
                </div>
              {/if}
            {/each}
            {#if places.length}
              <select
                aria-label={t('items.moveTo')}
                value={item.place ?? ''}
                {disabled}
                onchange={(e) =>
                  onaction({
                    type: 'moveItem',
                    key: item.key,
                    place: e.currentTarget.value || undefined,
                  })}
              >
                <option value="">{t('items.nowhere')}</option>
                {#each fitting(item) as p (p.id)}<option value={p.id}>{placeName(p)}</option>{/each}
              </select>
            {/if}
            {#if onuse && usable?.(item) !== undefined}
              {@const why = usable(item)}
              <button
                class="use"
                disabled={!!why}
                use:tooltip={why || t('items.useHelp')}
                onclick={() => onuse(item)}>{t('items.use')}</button
              >
            {/if}
            {#if !disabled && item.unknown}
              <button
                class="icon"
                aria-label={t('items.identify')}
                use:tooltip={t('items.identify')}
                onclick={() => onaction({ type: 'editItem', key: item.key, known: true })}>?</button
              >
            {/if}
            {#if !disabled}
              <button
                class="icon"
                aria-label={t('items.remove')}
                use:tooltip={t('items.remove')}
                onclick={() => onaction({ type: 'removeItem', key: item.key })}>×</button
              >
            {/if}
            {#if item.loose}<p class="loose-note">{t('items.loose')}</p>{/if}
          </div>
        {/if}
      {:else}
        <p class="empty">{t('items.empty')}</p>
      {/each}
    </section>
  {/each}

  {#if !disabled}
    <form
      class="add"
      onsubmit={(e) => {
        e.preventDefault()
        add()
      }}
    >
      <SuggestInput
        label={t('items.add')}
        placeholder={offered.length ? t('items.addPlaceholder') : t('items.addByHand')}
        value={adding}
        list={offered.map((o) => o.name)}
        onchange={(v) => (adding = v)}
      />
      <button type="submit">{t('items.addButton')}</button>
    </form>
    {#if refused}<p class="loose-note" role="status">{refused}</p>{/if}
    {#if sheet.items?.places}
      <details class="own">
        <summary>{t('items.ownPlaces')}<InfoTip markdown={t('items.ownPlacesHelp')} /></summary>
        <form
          class="add"
          onsubmit={(e) => {
            e.preventDefault()
            addPlace()
          }}
        >
          <input
            type="text"
            aria-label={t('items.placeName')}
            placeholder={t('items.placeName')}
            bind:value={placeName_}
          />
          <input
            type="text"
            aria-label={t('items.placeTags')}
            placeholder={t('items.placeTags')}
            bind:value={placeTags}
          />
          <input
            type="number"
            min="0"
            aria-label={t('items.placeRoom')}
            placeholder={t('items.placeRoom')}
            bind:value={placeRoom}
          />
          <button type="submit">{t('items.addPlace')}</button>
        </form>
      </details>
    {/if}
  {/if}
</div>

<style>
  .items {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .place {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 8px;
    border: 1px solid var(--panel-border);
    border-radius: 6px;
  }

  .subhead {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }

  .room {
    color: var(--text-muted);
    font-weight: normal;
  }

  .room.over {
    color: var(--danger);
  }

  .carried {
    display: flex;
    gap: 6px;
    margin: 0;
    font-weight: 600;
  }

  .item.loose {
    border-left: 3px solid var(--danger);
    padding-left: 4px;
  }

  .loose-note {
    flex-basis: 100%;
    margin: 0;
    color: var(--danger);
    font-size: 0.9em;
  }

  .place.target {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }

  .place.dimmed {
    opacity: 0.45;
  }

  .item.moving {
    opacity: 0.6;
  }

  .grip {
    align-self: center;
    padding: 0 2px;
    color: var(--text-muted);
    cursor: grab;
    user-select: none;
  }

  .item {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 4px 8px;
    color: var(--text);
  }

  .item-name {
    flex: 1 1 8em;
    align-self: center;
  }

  .item-picture {
    display: inline-flex;
    align-self: center;
    vertical-align: middle;
    margin-right: 4px;
  }

  /* No picture yet: its slot shows only while the item is pointed at or focused. */
  .item-picture.empty {
    opacity: 0;
    transition: opacity 0.15s;
  }

  .item:hover .item-picture.empty,
  .card:hover .item-picture.empty,
  .item-picture.empty:focus-within {
    opacity: 1;
  }

  /* Held unknown: by what it looks like. */
  .item-name.unknown {
    font-style: italic;
  }

  .use {
    align-self: center;
  }

  .count,
  .item-field {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 11px;
    color: var(--text-muted);
  }

  .count input {
    width: 4.5em;
  }

  .item-field {
    flex: 0 1 6em;
    min-width: 5em;
  }

  .item > select {
    flex: 1 1 7em;
    min-width: 0;
  }

  .item > .icon {
    align-self: center;
  }

  /* No pointing on a touch screen: an empty picture's slot always shows, faintly, so it can be
     tapped; the buttons a finger's size. */
  @media (pointer: coarse) {
    .item-picture.empty {
      opacity: 0.5;
    }

    .icon {
      min-width: 36px;
      min-height: 36px;
    }
  }

  .empty {
    margin: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  .add {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .add :global(input) {
    flex: 1;
    min-width: 8em;
  }

  .own summary {
    cursor: pointer;
    font-size: 12px;
    color: var(--text-muted);
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 8px;
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    background: var(--panel);
  }

  .card h6 {
    display: flex;
    align-items: center;
    gap: 4px;
    margin: 0;
  }

  .card .icon {
    margin-left: auto;
  }

  .ranks {
    color: var(--text-muted);
  }

  .icon {
    padding: 0 5px;
    color: var(--text-muted);
    background: none;
    border: none;
    cursor: pointer;
  }
</style>
