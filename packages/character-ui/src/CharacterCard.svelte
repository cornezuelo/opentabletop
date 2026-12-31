<script lang="ts">
  import type { Snippet } from 'svelte'
  import {
    applyCharacter,
    addedTo,
    mainValue,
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
    Select,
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
   * One character made from a sheet, edited by hand, read first and changed when wanted
   * (docs/ui-review.md §4): its face and name; at a glance its main value, the conditions it
   * has (as chips, **+ Condition** to add one) and what it has written; its values as a sheet
   * reads (each group a heading, a value a row, the groups flowing in columns); its items,
   * relations and tags. One column where the card is narrow. Changes go through the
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
    subtitle,
    actions,
    notice,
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
    /** A quiet line under its name (what it is, where it plays), where a page shows it. */
    subtitle?: Snippet
    /** Buttons at the head's right (duplicate, export, ⋯), where a page shows it. */
    actions?: Snippet
    /** What needs the player, under the head (an advance ready, what it just rolled). */
    notice?: Snippet
    onchange: (next: CharacterState) => void
  } = $props()

  const t = translator(() => locale)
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

  /** The values said at a glance (the main one, then the sheet's `glance`), not again below. */
  const atGlance = $derived.by(() => {
    const main = mainValue(sheet)
    return [...new Set([...(main ? [main] : []), ...(sheet.glance ?? [])])].filter(
      (id) => sheet.values[id],
    )
  })
  /** The conditions it has, in the sheet's order. */
  const held = $derived(Object.keys(sheet.conditions).filter((id) => id in character.conditions))
  /** Choosing a condition to add: its search, open or not. */
  let adding = $state(false)
  let findText = $state('')
  const addable = $derived(
    Object.keys(sheet.conditions).filter(
      (id) =>
        !(id in character.conditions) &&
        !holdsByItself(sheet, id) &&
        text(sheet.conditions[id].name, id).toLowerCase().includes(findText.trim().toLowerCase()),
    ),
  )
  function addCondition(id: string) {
    setCondition(id, true)
    adding = false
    findText = ''
  }
  /** The text being written (its id), or none. */
  let writing = $state<string | null>(null)
  /** The relation's form, open or not. */
  let relating = $state(false)
  /** Its face's menu (the portrait, the token's icon), open or not. */
  let faceOpen = $state(false)
  /** How a value at a glance is drawn: a plain number with a top (`of`, a max) as a bar. */
  function glanceView(id: string) {
    const view = viewOf(id)
    return (view.display === 'number' || view.display === 'of') && view.fill !== undefined
      ? { ...view, display: 'bar' as const }
      : view
  }
  /** A display drawn on a line of its own under its name (a bar, many marks). */
  const stacked = (id: string) => {
    const view = viewOf(id)
    return view.display === 'bar' || (WIDE.includes(view.display) && (view.max ?? 0) > 8)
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
  /**
   * The values of a group shown: folded, those play has changed (not as a new character has
   * them, and not made of others).
   */
  function shownIn(group: string, ids: string[]): string[] {
    if (!sheet.groups?.[group]?.folded || unfolded.includes(group))
      return ids.filter((id) => !atGlance.includes(id))
    return ids.filter((id) => {
      // Made of others: what the rules work out, never what play has changed.
      if (atGlance.includes(id) || isMadeOf(sheet, id)) return false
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

  {#if named}
    <!-- Who it is: its face (its portrait, its token) and its name, renamed in place. -->
    <div class="head">
      <button
        type="button"
        class="face"
        aria-expanded={faceOpen}
        aria-label={t('face')}
        use:tooltip={t('face')}
        {disabled}
        onclick={() => (faceOpen = !faceOpen)}
        ><Face
          name={character.name ?? character.id}
          icon={character.token?.icon}
          picture={characterPicture(character)}
        /></button
      >
      <div class="who">
        <input
          class="name"
          class:page={!!subtitle}
          type="text"
          aria-label={t('name')}
          value={character.name ?? ''}
          placeholder={character.id}
          {disabled}
          onchange={(e) =>
            onchange({ ...character, name: e.currentTarget.value.trim() || undefined })}
        />
        {#if subtitle}<div class="subtitle">{@render subtitle()}</div>{/if}
      </div>
      {#if actions}<div class="actions">{@render actions()}</div>{/if}
    </div>
    {#if notice}{@render notice()}{/if}
    {#if faceOpen}
      <div class="face-menu">
        {#if !character.picture}
          <div class="field">
            <span>{t('addPortrait')}</span>
            <WholePicture
              image={character.picture}
              shape="portrait"
              {locale}
              {disabled}
              maxHeight={200}
              title={t('portraitOf', { name: character.name ?? character.id })}
              onchange={setPicture}
            />
          </div>
        {/if}
        <div class="field">
          <span>{t('token')}<InfoTip markdown={t('tokenHelp')} /></span>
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
        </div>
      </div>
    {/if}
  {/if}

  <div class="layout">
    <!-- At a glance: how it is now. -->
    <div class="glance">
      {#if pictured && character.picture}
        <div class="picture">
          <WholePicture
            image={character.picture}
            shape="portrait"
            {locale}
            {disabled}
            maxHeight={(pictureAspect ?? 1) > 1.2 ? 180 : 280}
            onaspect={(aspect) => (pictureAspect = aspect)}
            title={t('portraitOf', { name: character.name ?? character.id })}
            onchange={setPicture}
          />
        </div>
      {/if}

      {#each atGlance as id, i (id)}
        {@const view = glanceView(id)}
        <section class="at-glance" class:main={i === 0}>
          <h4 class="subhead">
            <span>{text(sheet.values[id].name, id)}<InfoTip markdown={valueHelp(id)} /></span>
            {#if view.display === 'bar' && (view.of ?? view.max) !== undefined}<span class="figure"
                >{view.value} / {view.of ?? view.max}</span
              >{/if}
          </h4>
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
        </section>
      {/each}

      {#if Object.keys(sheet.conditions).length}
        <section class="conditions-part">
          <h4 class="subhead">{t('conditions')}</h4>
          {#if held.length}
            <div class="chips">
              {#each held as id (id)}
                {@const auto = holdsByItself(sheet, id)}
                <span class="chip" class:auto>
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
                  {#if !auto && !disabled}
                    <button
                      type="button"
                      class="x"
                      aria-label={t('removeCondition', {
                        name: text(sheet.conditions[id].name, id),
                      })}
                      use:tooltip={t('removeCondition', {
                        name: text(sheet.conditions[id].name, id),
                      })}
                      onclick={() => setCondition(id, false)}>✕</button
                    >
                  {/if}
                </span>
              {/each}
            </div>
          {/if}
          {#if !disabled}
            <div class="add-condition">
              <button
                type="button"
                class="link"
                aria-expanded={adding}
                onclick={() => {
                  adding = !adding
                  findText = ''
                }}>{t('addCondition')}</button
              >
              {#if adding}
                <div class="finder">
                  <!-- svelte-ignore a11y_autofocus -->
                  <input
                    type="search"
                    aria-label={t('findCondition')}
                    placeholder={t('findCondition')}
                    autofocus
                    bind:value={findText}
                    onkeydown={(e) => {
                      if (e.key === 'Escape') adding = false
                      else if (e.key === 'Enter' && addable[0]) addCondition(addable[0])
                    }}
                  />
                  <ul>
                    {#each addable as id (id)}
                      <li>
                        <button type="button" onclick={() => addCondition(id)}
                          >{text(sheet.conditions[id].name, id)}</button
                        >
                      </li>
                    {:else}
                      <li class="hint">{t('noConditionFound')}</li>
                    {/each}
                  </ul>
                </div>
              {/if}
            </div>
          {:else if !held.length}
            <p class="hint">{t('noConditions')}</p>
          {/if}
        </section>
      {/if}

      <!-- What it has written (a vow, a bond): text, written on a click. -->
      {#each Object.entries(written) as [id, def] (id)}
        {@const value = character.texts?.[id] ?? ''}
        <section class="written">
          {#if writing === id}
            <label class="field">
              <span>{text(def.name, id)}</span>
              <!-- svelte-ignore a11y_autofocus -->
              <textarea
                rows={Math.max(def.lines ?? 1, 2)}
                autofocus
                {value}
                onblur={(e) => {
                  setText(id, e.currentTarget.value)
                  writing = null
                }}
                onkeydown={(e) => {
                  if (e.key === 'Escape') writing = null
                }}></textarea>
            </label>
          {:else if value}
            <span class="written-name"
              >{text(def.name, id)}{#if text(def.description)}<InfoTip
                  markdown={text(def.description)}
                />{/if}</span
            >
            <button
              type="button"
              class="prose"
              aria-label={t('editText', { name: text(def.name, id) })}
              {disabled}
              onclick={() => (writing = id)}>{value}</button
            >
          {:else if !disabled}
            <button type="button" class="link" onclick={() => (writing = id)}
              >{t('addText', { name: text(def.name, id) })}</button
            >
          {/if}
        </section>
      {/each}
    </div>

    <div class="sheet">
      <!-- Its values as a sheet reads: each group a heading, each value a row. -->
      <div class="groups">
        {#each groups as { group, ids } (group)}
          {@const shown = shownIn(group, ids)}
          {@const folded = !!sheet.groups?.[group]?.folded}
          {@const hidden = ids.filter((id) => !atGlance.includes(id)).length - shown.length}
          {#if shown.length || folded}
            <section class="group">
              {#if group}
                {@const about = text(sheet.groups?.[group]?.description)}
                <h4 class="subhead">
                  <span
                    >{text(sheet.groups?.[group]?.name, group)}{#if about}<InfoTip
                        markdown={about}
                      />{/if}</span
                  >
                  {#if folded && (hidden > 0 || unfolded.includes(group))}
                    {@const open = unfolded.includes(group)}
                    <button
                      class="link unfold"
                      aria-expanded={open}
                      onclick={() =>
                        (unfolded = open
                          ? unfolded.filter((g) => g !== group)
                          : [...unfolded, group])}
                      >{open ? t('foldGroup') : t('moreValues', { n: hidden })}</button
                    >
                  {/if}
                </h4>
              {/if}
              {#each shown as id (id)}
                {@const view = viewOf(id)}
                <div class="row" class:stacked={stacked(id)} class:made={isMadeOf(sheet, id)}>
                  <span class="label"
                    >{text(sheet.values[id].name, id)}<InfoTip markdown={valueHelp(id)} /></span
                  >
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
            </section>
          {/if}
        {/each}
      </div>

      <div class="rest">
        {#if sheet.items || character.items?.length}
          <section class="items-part">
            <h4 class="subhead">
              <span>{t('items.title')}<InfoTip markdown={t('items.help', { path: where })} /></span>
            </h4>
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
          </section>
        {/if}

        <div class="side">
          {#if kinds.length}
            <section>
              <h4 class="subhead">
                <span
                  >{t('relations')}<InfoTip markdown={t('relationsHelp', { path: where })} /></span
                >
              </h4>
              {#each character.relations as r (`${r.kind}|${r.to}`)}
                <div class="row relation">
                  <span class="label"
                    >{text(
                      sheet.relations[r.kind]?.name,
                      r.kind,
                    )}{#if text(sheet.relations[r.kind]?.description)}<InfoTip
                        markdown={text(sheet.relations[r.kind]?.description)}
                      />{/if} · <span class="to">{targetName(r.to)}</span></span
                  >
                  <span class="reads">
                    {#if sheet.relations[r.kind]?.value}
                      {@const looks = sheet.relations[r.kind].value!}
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
                    {/if}
                    {#if !disabled}
                      <button
                        class="x"
                        aria-label={t('unrelate')}
                        use:tooltip={t('unrelate')}
                        onclick={() => change({ type: 'unrelate', to: r.to, kind: r.kind })}
                        >✕</button
                      >
                    {/if}
                  </span>
                </div>
              {/each}
              {#if !disabled}
                {#if relating}
                  <form
                    class="relate"
                    onsubmit={(e) => {
                      e.preventDefault()
                      relate()
                      relating = false
                    }}
                  >
                    <Select
                      label={t('relationKind')}
                      value={newKind || kinds[0]}
                      options={kinds.map((kind) => ({
                        value: kind,
                        label: text(sheet.relations[kind].name, kind),
                      }))}
                      onchange={(v) => (newKind = v)}
                    />
                    <SuggestInput
                      label={t('relationTo')}
                      placeholder={t('relationToPlaceholder')}
                      value={newTo}
                      list={targets
                        .filter((x) => x.ref !== `character:${character.id}`)
                        .map((x) => x.label)}
                      onchange={(v) => (newTo = v)}
                    />
                    <button type="submit" class="primary">{t('relate')}</button>
                    <button type="button" class="link" onclick={() => (relating = false)}
                      >{t('cancel')}</button
                    >
                  </form>
                {:else}
                  <button type="button" class="link" onclick={() => (relating = true)}
                    >{t('addRelation')}</button
                  >
                {/if}
              {/if}
            </section>
          {/if}

          <section>
            <h4 class="subhead"><span>{t('tags')}<InfoTip markdown={t('tagsHelp')} /></span></h4>
            <TagInput
              label={t('tags')}
              value={character.tags}
              choices={tagChoices}
              placeholder={t('tagsPlaceholder')}
              removeLabel={t('removeTag')}
              {disabled}
              onchange={setTags}
            />
          </section>
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: 14px;
    container-type: inline-size;
    color: var(--text);
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
    align-items: center;
  }

  .face {
    flex: none;
    padding: 0;
    background: none;
    border: none;
    font-size: 22px;
    border-radius: 50%;
    cursor: pointer;
  }

  .who {
    display: flex;
    flex: 1 1 220px;
    flex-direction: column;
    min-width: 0;
  }

  .subtitle {
    padding: 0 7px;
    font-size: 13px;
    color: var(--text-muted);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .name.page {
    font-size: 30px;
  }

  /* Narrow: the buttons on a line of their own under the name. */
  @container (max-width: 560px) {
    .actions {
      flex-basis: 100%;
    }

    .name.page {
      font-size: 24px;
    }
  }

  .name {
    width: 100%;
    min-width: 0;
    padding: 2px 6px;
    font-family: Georgia, serif;
    font-size: 26px;
    color: var(--text);
    background: none;
    border: 1px solid transparent;
    border-radius: 4px;
  }

  .name:hover:not(:disabled),
  .name:focus-visible {
    border-color: var(--panel-border);
  }

  .face-menu {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    padding: 12px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 8px;
  }

  .layout,
  .glance,
  .sheet,
  .rest,
  .side {
    display: flex;
    flex-direction: column;
    gap: 18px;
    min-width: 0;
  }

  .glance {
    gap: 16px;
  }

  /* Wide: at a glance in a column at the left, the sheet beside it. */
  @container (min-width: 760px) {
    .layout {
      display: grid;
      grid-template-columns: minmax(220px, 280px) minmax(0, 1fr);
      gap: 36px;
      align-items: start;
    }
  }

  /* Items beside relations and tags when there's room for both. */
  @container (min-width: 1100px) {
    .rest {
      display: grid;
      grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
      gap: 32px;
      align-items: start;
    }
  }

  .picture {
    display: flex;
    justify-content: center;
  }

  .subhead {
    justify-content: space-between;
    margin: 0 0 4px;
    color: var(--text-muted);
  }

  .subhead .figure {
    font-size: 15px;
    color: var(--text);
    text-transform: none;
    letter-spacing: 0;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  .reads {
    display: flex;
    gap: 6px;
    align-items: center;
    justify-content: flex-end;
    min-width: 0;
  }

  .at-glance .reads {
    justify-content: stretch;
  }

  /* A bar at a glance: its figure is said above it, big; the bar thicker, without it. */
  .at-glance :global(.gauge:not(.drawn) .count) {
    display: none;
  }

  .at-glance :global(.gauge:not(.drawn)) {
    height: 14px;
  }

  .at-glance.main .subhead .figure {
    font-size: 22px;
    font-weight: 600;
  }

  .at-glance .reads > :global(:first-child) {
    flex: 1;
    min-width: 0;
  }

  /* A value: its name at the left, what it is at the right. */
  .row {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    min-height: 32px;
    padding: 2px 0;
    border-bottom: 1px solid color-mix(in srgb, var(--panel-border) 60%, transparent);
  }

  .row .label {
    min-width: 0;
    font-size: 13px;
    color: var(--text);
  }

  .row.stacked {
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    padding: 6px 0;
  }

  .row.stacked .reads > :global(:first-child) {
    flex: 1;
  }

  /* Made of others: read, not changed, so quieter. */
  .row.made :global(.read) {
    font-size: 15px;
    color: var(--text-muted);
  }

  .row :global(.read) {
    font-size: 17px;
    font-weight: 600;
  }

  /* The groups flow in as many columns as fit, a group never split. */
  .groups {
    column-width: 220px;
    column-gap: 32px;
  }

  .group {
    margin-bottom: 18px;
    break-inside: avoid;
  }

  .unfold {
    font-size: 12px;
    font-weight: normal;
    text-transform: none;
    letter-spacing: 0;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .chip {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    padding: 3px 4px 3px 10px;
    font-size: 13px;
    color: var(--text);
    background: color-mix(in srgb, var(--accent) 18%, var(--bg));
    border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
    border-radius: 999px;
  }

  /* Holds by itself: dashed, and no ✕. */
  .chip.auto {
    padding-right: 10px;
    background: none;
    border-style: dashed;
  }

  .chip .left {
    color: var(--text-muted);
  }

  .x {
    padding: 0 5px;
    color: var(--text-muted);
    background: none;
    border: none;
    cursor: pointer;
  }

  .x:hover {
    color: var(--text);
  }

  .link {
    align-self: flex-start;
    font-size: 13px;
  }

  .add-condition {
    position: relative;
    margin-top: 6px;
  }

  .finder {
    position: absolute;
    z-index: 5;
    top: 100%;
    left: 0;
    width: min(300px, 90cqw);
    margin-top: 4px;
    padding: 8px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 8px;
    box-shadow: 0 10px 28px rgb(0 0 0 / 0.45);
  }

  .finder input {
    width: 100%;
  }

  .finder ul {
    max-height: 260px;
    margin: 6px 0 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }

  .finder li button {
    width: 100%;
    padding: 6px 8px;
    color: var(--text);
    text-align: left;
    background: none;
    border: none;
    border-radius: 5px;
    cursor: pointer;
  }

  .finder li button:hover,
  .finder li button:focus-visible {
    background: var(--panel-border);
    outline: none;
  }

  .finder .hint {
    padding: 6px 8px;
  }

  .written {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .written-name {
    font-size: 12px;
    color: var(--text-muted);
  }

  .prose {
    padding: 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--text);
    text-align: left;
    white-space: pre-wrap;
    background: none;
    border: none;
    cursor: text;
  }

  .field textarea {
    width: 100%;
    font: inherit;
    color: var(--text);
    resize: vertical;
  }

  .relation .to {
    color: var(--text);
    font-weight: 600;
  }

  .relate {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin-top: 6px;
  }

  .relate :global(input) {
    flex: 1;
    min-width: 8em;
  }
</style>
