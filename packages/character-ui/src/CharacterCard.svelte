<script lang="ts">
  import {
    applyCharacter,
    addedTo,
    boundsOf,
    lookupItems,
    holdsByItself,
    isMadeOf,
    endsAt,
    readsWorld,
    type Catalogue,
    type ItemState,
    type CharacterAction,
    type CharacterState,
    type Display,
    type Sheet,
  } from '@open-tabletop/character-engine'
  import {
    durationText,
    ImageSlot,
    InfoTip,
    SuggestInput,
    TagInput,
    tooltip,
    WholePicture,
  } from '@open-tabletop/ui-kit'
  import { characterValueView, levelValue, valueView } from './display'
  import { translator } from './i18n'
  import { idName, sheetText } from './texts'
  import ValueControl from './ValueControl.svelte'
  import ValueBreakdown from './ValueBreakdown.svelte'
  import ItemList from './ItemList.svelte'
  import Face from './Face.svelte'
  import { characterPicture } from './pictures'

  /**
   * One character made from a sheet, edited by hand: its name, its values (each drawn as
   * the sheet says, its groups as cards), its conditions and its tags. Changes go through the
   * character engine, so they keep the sheet's bounds. It knows nothing of trips: the host
   * says what a change means (`onchange`) and how tables read the character (`path`).
   */
  let {
    sheet,
    character,
    locale,
    disabled = false,
    path,
    time,
    names = (id) => id,
    targets = [],
    named = true,
    banner,
    catalogues = [],
    tagChoices = [],
    usable,
    onuse,
    onchange,
  }: {
    sheet: Sheet
    character: CharacterState
    locale: string
    disabled?: boolean
    /** How tables and conditions reach this character (default `characters.<id>`). */
    path?: string
    /** Game time, for when a condition began. */
    time?: number
    /** Names of what a condition blocks (`actions.forage`, `travel.move`, `modes.horse`), in words. */
    names?: (id: string) => string
    /**
     * What a relation may point at, by reference (`character:mara`, `poi:inn`,
     * `region:The Vale`, `hex:5,7`), with a name for each: suggested, and shown by name.
     */
    targets?: { ref: string; label: string }[]
    /** Whether it shows its own Name box (off where the host names it, like a map token). */
    named?: boolean
    /**
     * A banner on top in place of a portrait, for a sheet that stands for a group (a party): the
     * picker's title (_The Company's banner_). Kept as its `picture`, as a portrait is.
     */
    banner?: string
    /** The system's item catalogues, for adding items and effects that give them. */
    catalogues?: readonly { id: string; def: Catalogue }[]
    /** Tags to suggest (those its system's characters already use: session's `tagsInUse`). */
    tagChoices?: readonly string[]
    /** Whether an item can be used now: undefined, no **Use**; `''`, it can; else why not. */
    usable?: (item: ItemState) => string | undefined
    /** An item used (its **Use**), where the host plays it (a trip). */
    onuse?: (item: ItemState) => void
    onchange: (next: CharacterState) => void
  } = $props()

  const t = translator(() => locale)
  /** The token's icons shown, to choose one. */
  let choosingToken = $state(false)
  /** A named character's picture shows whole (a party's is its banner). */
  const pictured = $derived(named && !banner)
  let pictureAspect = $state<number>()
  const where = $derived(path ?? `characters.${character.id}`)
  /** A sheet's text; without one, the id made readable. */
  const text = (value: Parameters<typeof sheetText>[0], fallback = '') =>
    sheetText(value, locale) ?? (fallback ? idName(fallback) : '')

  /** What it may write: its sheet's texts, and those its advances had it write. */
  const written = $derived({
    ...sheet.texts,
    ...Object.fromEntries(
      Object.values(sheet.advances ?? {})
        .flatMap((a) => Object.entries(a.texts ?? {}))
        .filter(([id]) => character.texts?.[id] !== undefined),
    ),
  })
  /** What it has written (`texts.<id>`), set or, emptied, taken away. */
  function setText(id: string, value: string) {
    const texts = { ...character.texts }
    if (value.trim()) texts[id] = value.trim()
    else delete texts[id]
    const next: CharacterState = { ...character, texts }
    if (!Object.keys(texts).length) delete next.texts
    onchange(next)
  }

  /** The values by group, those without one first, in the sheet's order. */
  const groups = $derived.by(() => {
    const out: { group: string; ids: string[] }[] = []
    for (const [id, v] of Object.entries(sheet.values)) {
      const group = v.group ?? ''
      let entry = out.find((g) => g.group === group)
      if (!entry) out.push((entry = { group, ids: [] }))
      entry.ids.push(id)
    }
    // Those without a group first, then in the order the sheet lists its groups.
    const order = Object.keys(sheet.groups ?? {})
    const rank = (g: string) =>
      g === '' ? -1 : order.includes(g) ? order.indexOf(g) : order.length
    return out.sort((a, b) => rank(a.group) - rank(b.group))
  })

  function change(action: CharacterAction) {
    onchange(
      applyCharacter(sheet, character, action, { items: lookupItems([...catalogues]) }).state,
    )
  }
  /** Its portrait (or banner): a library picture's id, or none. */
  function setPicture(picture: string | undefined) {
    const next = { ...character }
    if (picture) next.picture = picture
    else delete next.picture
    onchange(next)
  }
  const setValue = (id: string, value: number) =>
    change({ type: 'change', effects: { [`values.${id}`]: `=${value}` } })
  const setCondition = (id: string, on: boolean) =>
    change({
      type: 'change',
      effects: { [`conditions.${id}`]: on },
      ...(time !== undefined && { time }),
    })
  const setTags = (tags: string[]) => onchange({ ...character, tags: [...new Set(tags)] })

  const kinds = $derived(Object.keys(sheet.relations))
  let newKind = $state('')
  let newTo = $state('')
  /** A reference by its target's name, or as it's written. */
  const targetName = (ref: string) => targets.find((x) => x.ref === ref)?.label ?? ref
  /** What's typed: a target's name, or a reference as it's written. */
  const refOf = (text: string) => targets.find((x) => x.label === text)?.ref ?? text.trim()
  function relate() {
    const kind = newKind || kinds[0]
    const to = refOf(newTo)
    if (!kind || !to) return
    change({ type: 'relate', to, kind, ...(sheet.relations[kind]?.value && { value: 0 }) })
    newTo = ''
  }
  function setRelationValue(to: string, kind: string, value: number) {
    const r = character.relations.find((x) => x.to === to && x.kind === kind)
    change({ type: 'relate', to, kind, value: value - (r?.value ?? 0) })
  }

  /** A written condition or value on one line (`self.values.dread: { gte: 6 }`). */
  const inline = (v: unknown, top = true): string =>
    Array.isArray(v)
      ? `[${v.map((x) => inline(x, false)).join(', ')}]`
      : v && typeof v === 'object'
        ? (top ? '' : '{ ') +
          Object.entries(v)
            .map(([k, x]) => `${k}: ${inline(x, false)}`)
            .join(', ') +
          (top ? '' : ' }')
        : String(v)

  /** The displays that take a whole row of their group. */
  const WIDE: readonly Display[] = ['bar', 'boxes', 'ticks', 'pips']
  /** The folded groups unfolded here. */
  let unfolded = $state<string[]>([])
  /** The values of a group shown: folded, those that aren't as a new character has them. */
  function shownIn(group: string, ids: string[]): string[] {
    if (!sheet.groups?.[group]?.folded || unfolded.includes(group)) return ids
    return ids.filter((id) => {
      const start = sheet.values[id].default ?? 0
      return typeof start !== 'number' || viewOf(id).value !== start
    })
  }

  /** How a value looks now, as its sheet says. */
  const viewOf = (id: string) => characterValueView(sheet, character, id, locale)

  /** A value's explanation: its description, its levels, its bounds, how tables read it. */
  function valueHelp(id: string): string {
    const def = sheet.values[id]
    const bounds = boundsOf(sheet, character, id)
    const levels = viewOf(id).levels
    return [
      text(def.description),
      def.from !== undefined &&
        t('madeOf', {
          from: `\`${typeof def.from === 'string' ? def.from : inline(def.from, false)}\``,
        }),
      levels &&
        levels
          .map(
            (l, i) =>
              `• ${levelValue(i, bounds.min)}: **${l.name}**${l.description ? ` — ${l.description}` : ''}`,
          )
          .join('\n'),
      bounds.min !== undefined && t('min', { min: bounds.min }),
      bounds.max !== undefined && t('max', { max: bounds.max }),
      t('readAs', { keys: `\`${where}.values.${id}\`` }),
      addedTo(sheet, character, id) !== 0 && t('addedHelp'),
    ]
      .filter(Boolean)
      .join('\n\n')
  }
  /** What's left of a condition given for a while: a time when it lasts minutes. */
  const leftText = (id: string, left: number) =>
    sheet.conditions[id]?.lasts === 'minutes' ? durationText(left) : left
  function conditionHelp(id: string): string {
    const def = sheet.conditions[id]
    return [
      text(def.description),
      def.when !== undefined && t('holdsWhen', { when: `\`${inline(def.when)}\`` }),
      def.unless !== undefined && t('immuneWhen', { when: `\`${inline(def.unless)}\`` }),
      readsWorld(sheet, id) && t('lastSeen'),
      def.blocks?.length && t('blocks', { list: def.blocks.map(names).join(', ') }),
      def.lasts &&
        (def.lasts === 'places'
          ? t('lastsPlaces', { key: `\`${where}.left.${id}\`` })
          : def.lasts === 'minutes'
            ? t('lastsMinutes', { key: `\`${where}.left.${id}\`` })
            : t('lasts', { unit: t(`lastsUnit.${def.lasts}`), key: `\`${where}.left.${id}\`` })),
      endsAt(def).length &&
        t('until', {
          list: endsAt(def)
            .map((m) => `\`${m}\``)
            .join(', '),
        }),
      def.givers && t('givers', { key: `\`${where}.by.${id}\`` }),
      t('readAs', { keys: `\`${where}.conditions: ${id}\`` }),
    ]
      .filter(Boolean)
      .join('\n\n')
  }
</script>

<div class="card">
  {#if banner}
    <ImageSlot
      image={character.picture}
      shape="banner"
      {locale}
      {disabled}
      title={banner}
      onchange={setPicture}
    />
  {/if}
  <!-- Its picture whole (docs/character-pictures.md §10): beside the rest when upright and
  there's room, on top when it's wide. -->
  <div class="layout" class:pictured class:wide={pictured && (pictureAspect ?? 1) > 1.2}>
    {#if pictured}
      <div class="picture">
        <WholePicture
          image={character.picture}
          shape="portrait"
          {locale}
          {disabled}
          maxHeight={(pictureAspect ?? 1) > 1.2 ? 200 : 320}
          onaspect={(aspect) => (pictureAspect = aspect)}
          title={t('portraitOf', { name: character.name ?? character.id })}
          onchange={setPicture}
        />
      </div>
    {/if}
    <div class="body">
      {#if named}
        <div class="head">
          <div class="head-fields">
            <label class="field name">
              <span>{t('name')}</span>
              <input
                type="text"
                value={character.name ?? ''}
                placeholder={character.id}
                {disabled}
                onchange={(e) =>
                  onchange({ ...character, name: e.currentTarget.value.trim() || undefined })}
              />
            </label>
            <!-- Its face where it's shown small: its own token's icon, chosen here when wanted. -->
            <details class="token" bind:open={choosingToken}>
              <summary
                ><Face
                  name={character.name ?? character.id}
                  icon={character.token?.icon}
                  picture={characterPicture(character)}
                /><span>{t('token')}<InfoTip markdown={t('tokenHelp')} /></span></summary
              >
              {#if choosingToken}
                {#await import('@open-tabletop/ui-kit/icons') then { IconPicker }}
                  <IconPicker
                    value={character.token?.icon}
                    none
                    {locale}
                    label={t('token')}
                    onchange={(icon) => {
                      const next = { ...character }
                      if (icon) next.token = { icon }
                      else delete next.token
                      onchange(next)
                    }}
                  />
                {/await}
              {/if}
            </details>
          </div>
        </div>
      {/if}

      <!-- What it has written (a vow, a bond): the sheet's texts. -->
      {#if Object.keys(written).length}
        <div class="texts">
          {#each Object.entries(written) as [id, def] (id)}
            <label class="field">
              <span
                >{text(def.name, id)}{#if text(def.description)}<InfoTip
                    markdown={text(def.description)}
                  />{/if}</span
              >
              {#if (def.lines ?? 1) > 1}
                <textarea
                  rows={def.lines}
                  value={character.texts?.[id] ?? ''}
                  {disabled}
                  onchange={(e) => setText(id, e.currentTarget.value)}></textarea>
              {:else}
                <input
                  type="text"
                  value={character.texts?.[id] ?? ''}
                  {disabled}
                  onchange={(e) => setText(id, e.currentTarget.value)}
                />
              {/if}
            </label>
          {/each}
        </div>
      {/if}

      <div class="groups">
        {#each groups as { group, ids } (group)}
          {@const shown = shownIn(group, ids)}
          <section class="group">
            {#if group}
              {@const about = text(sheet.groups?.[group]?.description)}
              <h4 class="subhead">
                {text(sheet.groups?.[group]?.name, group)}{#if about}<InfoTip
                    markdown={about}
                  />{/if}
                {#if sheet.groups?.[group]?.folded}
                  {@const open = unfolded.includes(group)}
                  <button
                    class="unfold"
                    aria-expanded={open}
                    onclick={() =>
                      (unfolded = open
                        ? unfolded.filter((g) => g !== group)
                        : [...unfolded, group])}
                    >{open ? t('foldGroup') : t('unfoldGroup', { n: ids.length })}</button
                  >
                {/if}
              </h4>
            {/if}
            <div class="values">
              {#each shown as id (id)}
                {@const view = viewOf(id)}
                <div class="field" class:wide={WIDE.includes(view.display)}>
                  <span>{text(sheet.values[id].name, id)}<InfoTip markdown={valueHelp(id)} /></span>
                  <!-- Its base, what it reads now beside it, and why on a click. -->
                  <div class="reads">
                    <ValueControl
                      {view}
                      label={text(sheet.values[id].name, id)}
                      {locale}
                      disabled={disabled || isMadeOf(sheet, id)}
                      onset={(v) => setValue(id, v)}
                    />
                    <ValueBreakdown {sheet} {character} {id} {locale} {catalogues} />
                  </div>
                </div>
              {/each}
            </div>
          </section>
        {/each}
      </div>

      {#if Object.keys(sheet.conditions).length}
        <div class="field">
          <span>{t('conditions')}</span>
          <div class="conditions">
            {#each Object.keys(sheet.conditions) as id (id)}
              <label
                class="condition"
                class:on={id in character.conditions}
                class:auto={holdsByItself(sheet, id)}
              >
                <input
                  type="checkbox"
                  checked={id in character.conditions}
                  disabled={disabled || holdsByItself(sheet, id)}
                  onchange={(e) => setCondition(id, e.currentTarget.checked)}
                />
                <span
                  >{text(sheet.conditions[id].name, id)}<InfoTip
                    markdown={conditionHelp(id)}
                  /></span
                >
                {#if character.conditions[id]?.left !== undefined}
                  <small class="left"
                    >{t('left', { n: leftText(id, character.conditions[id].left!) })}</small
                  >
                {/if}
              </label>
            {/each}
          </div>
        </div>
      {/if}

      {#if kinds.length}
        <div class="field">
          <span>{t('relations')}<InfoTip markdown={t('relationsHelp', { path: where })} /></span>
          {#each character.relations as r (`${r.kind}|${r.to}`)}
            <div class="relation">
              <span class="kind"
                >{text(
                  sheet.relations[r.kind]?.name,
                  r.kind,
                )}{#if text(sheet.relations[r.kind]?.description)}<InfoTip
                    markdown={text(sheet.relations[r.kind]?.description)}
                  />{/if}</span
              >
              <span class="to">{targetName(r.to)}</span>
              {#if sheet.relations[r.kind]?.value}
                {@const looks = sheet.relations[r.kind].value!}
                <span class="relation-value">
                  <ValueControl
                    view={valueView(
                      looks,
                      r.value ?? 0,
                      { min: looks.min, max: looks.max },
                      locale,
                    )}
                    label={t('relationValue')}
                    {locale}
                    {disabled}
                    onset={(v) => setRelationValue(r.to, r.kind, v)}
                  />
                </span>
              {/if}
              {#if !disabled}
                <button
                  class="icon"
                  aria-label={t('unrelate')}
                  use:tooltip={t('unrelate')}
                  onclick={() => change({ type: 'unrelate', to: r.to, kind: r.kind })}>×</button
                >
              {/if}
            </div>
          {/each}
          {#if !disabled}
            <form
              class="relation new"
              onsubmit={(e) => {
                e.preventDefault()
                relate()
              }}
            >
              <select
                aria-label={t('relationKind')}
                value={newKind || kinds[0]}
                onchange={(e) => (newKind = e.currentTarget.value)}
              >
                {#each kinds as kind (kind)}<option value={kind}
                    >{text(sheet.relations[kind].name, kind)}</option
                  >{/each}
              </select>
              <SuggestInput
                label={t('relationTo')}
                placeholder={t('relationToPlaceholder')}
                value={newTo}
                list={targets
                  .filter((x) => x.ref !== `character:${character.id}`)
                  .map((x) => x.label)}
                onchange={(v) => (newTo = v)}
              />
              <button type="submit">{t('relate')}</button>
            </form>
          {/if}
        </div>
      {/if}

      {#if sheet.items || character.items?.length}
        <div class="field">
          <span>{t('items.title')}<InfoTip markdown={t('items.help', { path: where })} /></span>
          <ItemList
            {sheet}
            {character}
            {catalogues}
            {locale}
            {disabled}
            path={where}
            {usable}
            {onuse}
            onaction={change}
          />
        </div>
      {/if}

      <div class="field">
        <span>{t('tags')}<InfoTip markdown={t('tagsHelp')} /></span>
        <TagInput
          label={t('tags')}
          value={character.tags}
          choices={tagChoices}
          placeholder={t('tagsPlaceholder')}
          removeLabel={t('removeTag')}
          {disabled}
          onchange={setTags}
        />
      </div>
    </div>
  </div>
</div>

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: 8px;
    container-type: inline-size;
  }

  .layout,
  .body {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .picture {
    display: flex;
    justify-content: center;
  }

  /* Upright, beside the rest when the card is wide enough. */
  @container (min-width: 560px) {
    .layout.pictured:not(.wide) {
      display: grid;
      grid-template-columns: 220px minmax(0, 1fr);
      gap: 16px;
      align-items: start;
    }
  }

  .head {
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }

  .head-fields {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }

  .token > summary {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 12px;
    color: var(--text-muted);
    cursor: pointer;
  }

  .token[open] > summary {
    margin-bottom: 6px;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  .reads {
    display: flex;
    gap: 4px;
    align-items: center;
    min-width: 0;
  }

  .reads > :global(:first-child) {
    flex: 1;
    min-width: 0;
  }

  /* Marks drawn one by one keep their size, so what it reads now sits right after them. */
  .reads > :global(:is(.boxes, .pips, .ticks, .dial)) {
    flex: 0 1 auto;
  }

  .field input[type='text'],
  .field textarea {
    width: 100%;
    min-width: 0;
  }

  .texts {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .texts textarea {
    resize: vertical;
    font: inherit;
    color: var(--text);
  }

  /* Each group of the sheet a card, as many side by side as fit. */
  .groups {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    align-items: start;
    gap: 8px;
  }

  .group {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    padding: 6px 8px;
    border: 1px solid var(--panel-border);
    border-radius: 6px;
  }

  .group .subhead {
    margin: 0;
  }

  .unfold {
    margin-left: 6px;
    padding: 0 4px;
    border: 0;
    background: none;
    color: var(--text-dim);
    font-size: 12px;
    font-weight: normal;
    cursor: pointer;
    text-decoration: underline;
  }

  .values {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(80px, 1fr));
    align-items: end;
    gap: 6px;
  }

  .wide {
    grid-column: 1 / -1;
  }

  .conditions {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
  }

  .condition {
    display: flex;
    align-items: center;
    gap: 4px;
    color: var(--text);
  }

  .condition.on span {
    color: var(--accent);
  }

  .condition .left {
    color: var(--text-muted);
  }

  /* Holds by itself: shown, never ticked by hand. */
  .condition.auto span {
    font-style: italic;
  }

  .relation {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--text);
  }

  .relation .kind {
    color: var(--text-muted);
  }

  .relation-value {
    min-width: 4em;
  }

  .relation.new {
    flex-wrap: wrap;
  }

  .relation.new :global(input) {
    flex: 1;
    min-width: 8em;
  }

  .icon {
    padding: 0 5px;
    color: var(--text-muted);
    background: none;
    border: none;
    cursor: pointer;
  }
</style>
