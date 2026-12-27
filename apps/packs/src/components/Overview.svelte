<script lang="ts">
  import { manifestOf } from '@open-tabletop/pack-ui'
  import type { TravelSystem } from '@open-tabletop/session'
  import { appUrl, confirmAction, InfoTip, Select, showToast, grow } from '@open-tabletop/ui-kit'
  import { getLocale, t } from '../lib/i18n'
  import { go, type Tab } from '../lib/nav.svelte'
  import {
    createPart,
    declareSystem,
    dependencies,
    partChoices,
    partName,
    systemRoot,
    type PartKind,
  } from '../lib/newSystem'
  import { mapPath, readMap, systemMaps } from '../lib/maps'
  import { library } from '../lib/packs.svelte'
  import { mapStyles, styleName } from '@open-tabletop/map'
  import { exportSystem, systemZipPacks } from '../lib/transfer'
  import { ROLLABLE, type SystemDoc } from '../lib/systemDoc.svelte'
  import FindName from './uses/FindName.svelte'
  import EncounterForm from './parts/EncounterForm.svelte'
  import ScenesForm from './parts/ScenesForm.svelte'

  /**
   * A system at a glance, and its own definition (`kind: system`) as a form: its name and
   * description, the parts it uses (travel rules, bindings, calendar, weather models), how its fights go in
   * turns and
   * the packs it brings. An older pack's implicit system can be declared from here.
   */
  let { system, doc }: { system: TravelSystem; doc: SystemDoc | null } = $props()

  type Raw = Record<string, unknown>
  const data = $derived<Raw | undefined>(doc?.system)
  const disabled = $derived(!doc?.editable)
  const root = $derived(systemRoot(system))
  const editableRoot = $derived(!!root && library.isEditable(root))
  const packName = (id: string) => {
    const pack = library.pack(library.rootOf(id) ?? '')
    return (pack && manifestOf(pack).name) || id
  }
  /** How many things a pack brings that can be rolled (tables, oracles, generators, decks). */
  const rollables = (pack: string) =>
    [...library.registry.definitions.values()].filter(
      (d) => d.pack === pack && (ROLLABLE as readonly string[]).includes(d.kind),
    ).length

  const deps = $derived(dependencies(system))
  const brought = $derived(Array.isArray(data?.packs) ? (data.packs as string[]) : [])

  /** The parts shown as selects, each with the key it's written under and its tab. */
  const PARTS = [
    { key: 'travel', kind: 'travel-rules', tab: 'rules' },
    { key: 'bindings', kind: 'bindings', tab: 'checks' },
    { key: 'calendar', kind: 'calendar', tab: 'calendar' },
    { key: 'sheet', kind: 'sheet', tab: 'sheet' },
    { key: 'partySheet', kind: 'sheet', tab: 'sheet' },
    { key: 'mapSheet', kind: 'sheet', tab: 'sheet' },
    { key: 'placeSheet', kind: 'sheet', tab: 'sheet' },
    { key: 'factions', kind: 'factions', tab: 'factions' },
    { key: 'clocks', kind: 'clocks', tab: 'clocks' },
    { key: 'world', kind: 'world', tab: 'world' },
  ] as const satisfies readonly { key: string; kind: PartKind; tab: Tab }[]

  /** The parts it may list several of, written under their own kind. */
  const LISTS = ['weather', 'land', 'items', 'bestiary', 'places', 'pieces'] as const
  const noneOf = {
    weather: 'overview.noWeather',
    land: 'overview.noLand',
    items: 'overview.noItems',
    bestiary: 'overview.noBestiary',
    places: 'overview.noPlaces',
    pieces: 'overview.noPieces',
  } as const
  const listOf = (key: (typeof LISTS)[number]) =>
    Array.isArray(data?.[key]) ? (data[key] as string[]) : []

  /** The map styles of the loaded packs, by `pack/id`. */
  const styles = $derived(mapStyles(library.registry).styles)
  /** Its lists of maps: the ones it's played on (new maps start from them), and its examples. */
  type MapList = 'startMaps' | 'maps'
  const listed = (key: MapList) => (Array.isArray(data?.[key]) ? (data[key] as string[]) : [])
  const mapTexts = {
    startMaps: {
      title: 'overview.startMaps',
      help: 'overview.startMapsHelp',
      none: 'overview.noStartMaps',
    },
    maps: { title: 'overview.maps', help: 'overview.mapsHelp', none: 'overview.noMaps' },
  } as const
  /** Opens the map in Map: an example as its Maps → Example maps would, or a new map from it. */
  const mapLink = (key: MapList, path: string) =>
    `${appUrl('map')}#/${key === 'maps' ? 'example' : 'start'}/${encodeURIComponent(system.pack ?? '')}/${path
      .split('/')
      .map(encodeURIComponent)
      .join('/')}`
  const pickers = $state<Partial<Record<MapList, HTMLInputElement>>>({})

  /** A map file saved from Map becomes a file of the pack, listed in `maps:` or `startMaps:`. */
  async function addMap(key: MapList, file: File) {
    if (!root || !doc) return
    const json = await file.text()
    const read = readMap(json)
    if ('error' in read) {
      showToast(t(`overview.mapError.${read.error as 'notJson'}`), 'error', 8000)
      return
    }
    const path = mapPath(file.name, (p) => library.readFile(root, p) !== undefined)
    library.batch(() => {
      library.writeFile(root, path, json)
      doc.edit('system', [key], [...listed(key), path])
    })
  }

  async function removeMap(key: MapList, path: string, name: string) {
    if (!root || !doc || !(await confirmAction(t('overview.confirmRemoveMap', { name })))) return
    const next = listed(key).filter((p) => p !== path)
    const kept = listed(key === 'maps' ? 'startMaps' : 'maps').includes(path)
    library.batch(() => {
      doc.edit('system', [key], next.length ? next : undefined)
      if (!kept && library.readFile(root, path) !== undefined) library.deleteFile(root, path)
    })
  }

  /** What its .zip would hold. */
  const zipped = $derived(system.pack ? systemZipPacks(system) : [])

  /** A part as the selects list it: its name and its id, or its id alone. */
  /** A part by its name, its id quiet beside it (docs/ui-review.md §9.4). */
  const choiceOf = (kind: PartKind, id: string) => {
    const name = partName(system, kind, id)
    return name ? { value: id, label: name, detail: id } : { value: id, label: id }
  }

  function setText(key: 'name' | 'description', text: string) {
    doc?.setText('system', [key], data?.[key], [key], text)
  }

  function toggle(key: (typeof LISTS)[number] | 'packs', list: string[], id: string, on: boolean) {
    const next = on ? [...list, id] : list.filter((x) => x !== id)
    doc?.edit('system', [key], next.length ? next : undefined)
  }
</script>

<div class="overview">
  {#if !data}
    <div class="notice">
      <span>{t('overview.implicit')}</span>
      {#if editableRoot}
        <button onclick={() => declareSystem(system)}>{t('overview.declare')}</button>
      {/if}
    </div>
  {:else if doc}
    <section class="texts">
      <label>
        <span>{t('overview.name')}<InfoTip text={t('overview.nameHelp')} /></span>
        <input
          type="text"
          value={doc.text('system', data.name, ['name'])}
          placeholder={doc.translating ? doc.baseText(data.name) : packName(system.pack ?? '')}
          {disabled}
          onchange={(e) => setText('name', e.currentTarget.value)}
        />
      </label>
      <label>
        <span>{t('overview.description')}<InfoTip text={t('overview.descriptionHelp')} /></span>
        <textarea
          {@attach grow(doc.text('system', data.description, ['description']))}
          rows="5"
          value={doc.text('system', data.description, ['description'])}
          placeholder={doc.translating ? doc.baseText(data.description) : ''}
          {disabled}
          onchange={(e) => setText('description', e.currentTarget.value)}></textarea>
      </label>
    </section>

    <section>
      <h3>{t('overview.parts')}<InfoTip text={t('overview.partsHelp')} /></h3>
      <div class="parts">
        {#each PARTS as part (part.key)}
          {@const choices = partChoices(system, part.kind)}
          {@const value = typeof data[part.key] === 'string' ? (data[part.key] as string) : ''}
          <div class="part">
            <span>{t(`overview.${part.key}`)}<InfoTip text={t(`overview.${part.key}Help`)} /></span>
            <div class="row">
              <Select
                wide
                label={t(`overview.${part.key}`)}
                {value}
                {disabled}
                options={[
                  { value: '', label: t(`overview.no.${part.key}`) },
                  ...choices.map((id) => choiceOf(part.kind, id)),
                  ...(value && !choices.includes(value) ? [{ value, label: value }] : []),
                ]}
                onchange={(v) => doc.edit('system', [part.key], v || undefined)}
              />
              {#if value}
                <button
                  class="plain"
                  onclick={() => go({ name: 'system', id: system.id, tab: part.tab })}
                  >{t('overview.open')}</button
                >
              {:else if !value && !disabled && (part.kind === 'travel-rules' || part.kind === 'bindings')}
                <button
                  class="plain"
                  onclick={() => createPart(system, part.kind as 'travel-rules' | 'bindings')}
                  >{t('overview.create')}</button
                >
              {/if}
            </div>
          </div>
        {/each}
      </div>
    </section>

    <section>
      <h3>{t('overview.style')}<InfoTip text={t('overview.styleHelp')} /></h3>
      <div class="parts">
        <Select
          value={String(data.style ?? '')}
          {disabled}
          label={t('overview.style')}
          options={[
            { value: '', label: t('overview.noStyle') },
            ...styles.map((each) => ({
              value: each.ref,
              label: styleName(each, getLocale()),
              detail: each.ref,
            })),
          ]}
          onchange={(v) => doc.edit('system', ['style'], v || undefined)}
        />
      </div>
    </section>

    <EncounterForm
      {system}
      value={data.encounter}
      {disabled}
      actionName={(id) => {
        const action = ((doc.rules.actions ?? {}) as Raw)[id] as Raw | undefined
        return doc.text('travel-rules', action?.name, ['actions', id, 'name']) || ''
      }}
      rolls={doc.targets.map((target) => target.ref)}
      onchange={(encounter) => doc.edit('system', ['encounter'], encounter)}
    />

    <ScenesForm
      {system}
      {doc}
      {disabled}
      actionName={(id) => {
        const action = ((doc.rules.actions ?? {}) as Raw)[id] as Raw | undefined
        return doc.text('travel-rules', action?.name, ['actions', id, 'name']) || ''
      }}
      rolls={doc.targets.map((target) => target.ref)}
    />

    {#each LISTS as key (key)}
      {@const list = listOf(key)}
      <section>
        <h3>{t(`overview.${key}`)}<InfoTip text={t(`overview.${key}Help`)} /></h3>
        {#each partChoices(system, key) as id (id)}
          <label class="check">
            <input
              type="checkbox"
              checked={list.includes(id)}
              {disabled}
              onchange={(e) => toggle(key, list, id, e.currentTarget.checked)}
            />
            {#if partName(system, key, id)}{partName(system, key, id)}{/if}
            <code>{id}</code>
          </label>
        {:else}
          <p class="help">{t(noneOf[key])}</p>
        {/each}
      </section>
    {/each}

    <section>
      <h3>{t('overview.packs')}<InfoTip text={t('overview.packsHelp')} /></h3>
      <label class="check">
        <input type="checkbox" checked disabled />
        {packName(system.pack ?? '')}
        <span class="muted">{t('overview.ownPack', { count: rollables(system.pack ?? '') })}</span>
      </label>
      {#each deps as id (id)}
        <label class="check">
          <input
            type="checkbox"
            checked={brought.includes(id)}
            {disabled}
            onchange={(e) => toggle('packs', brought, id, e.currentTarget.checked)}
          />
          {packName(id)}
          <span class="muted">{t('overview.rollables', { count: rollables(id) })}</span>
        </label>
      {:else}
        <p class="help">{t('overview.noDependencies')}</p>
      {/each}
    </section>

    {#each ['startMaps', 'maps'] as const as key (key)}
      <section>
        <h3>{t(mapTexts[key].title)}<InfoTip text={t(mapTexts[key].help)} /></h3>
        {#each systemMaps(system, listed(key)) as map (map.path)}
          <div class="map">
            <span class="map-name">
              {#if map.name}{map.name}{:else}<span class="error"
                  >{t(`overview.mapError.${map.error as 'missing'}`)}</span
                >{/if}
              <code>{map.path}</code>
            </span>
            {#if map.name}
              <a class="plain" href={mapLink(key, map.path)}>{t('overview.openInMap')}</a>
            {/if}
            {#if !disabled}
              <button class="plain" onclick={() => removeMap(key, map.path, map.name ?? map.path)}
                >{t('forms.remove')}</button
              >
            {/if}
          </div>
        {:else}
          <p class="help">{t(mapTexts[key].none)}</p>
        {/each}
        {#if !disabled}
          <div>
            <button class="plain" onclick={() => pickers[key]?.click()}
              >{t('overview.addMap')}</button
            >
            <input
              bind:this={pickers[key]}
              type="file"
              accept=".json,application/json"
              hidden
              onchange={(e) => {
                const file = e.currentTarget.files?.[0]
                e.currentTarget.value = ''
                if (file) addMap(key, file)
              }}
            />
          </div>
        {/if}
      </section>
    {/each}
  {/if}
  <FindName {system} />
  {#if zipped.length}
    <section>
      <h3>{t('overview.export')}<InfoTip text={t('overview.exportHelp')} /></h3>
      <p class="help">
        {t('overview.exportIncludes', {
          packs: zipped.map((p) => manifestOf(p).name ?? p.root).join(', '),
        })}
      </p>
      {#if zipped.some((p) => p.personal)}
        <p class="help personal">{t('overview.exportPersonal')}</p>
      {/if}
      <div>
        <button class="plain" onclick={() => exportSystem(system)}
          >{t('overview.exportButton')}</button
        >
      </div>
    </section>
  {/if}
</div>

<style>
  .overview {
    display: flex;
    flex-direction: column;
    gap: 22px;
    max-width: 760px;
    padding-bottom: 24px;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  label,
  .part {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12px;
    color: var(--text-muted);
  }

  label.check {
    flex-direction: row;
    gap: 8px;
    align-items: center;
    font-size: 13px;
    color: var(--text);
  }

  .parts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 14px;
  }

  .row {
    display: flex;
    gap: 6px;
  }

  .row :global(.select) {
    flex: 1;
    min-width: 0;
  }

  textarea {
    resize: vertical;
  }

  .muted {
    font-size: 12px;
    color: var(--text-muted);
  }

  .notice {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    padding: 8px 10px;
    font-size: 13px;
    color: var(--text-muted);
    border: 1px dashed var(--panel-border);
    border-radius: 6px;
  }

  .notice button {
    flex: none;
    padding: 5px 10px;
    color: var(--bg);
    background: var(--accent);
    border: none;
    border-radius: 4px;
    cursor: pointer;
  }

  button.plain {
    padding: 4px 10px;
    font-size: 12px;
    color: var(--text);
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 4px;
    cursor: pointer;
  }

  .map {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 13px;
  }

  .map-name {
    display: flex;
    flex: 1;
    gap: 8px;
    align-items: baseline;
    min-width: 0;
  }

  .map-name code {
    overflow: hidden;
    font-size: 11px;
    color: var(--text-muted);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  a.plain {
    padding: 4px 10px;
    font-size: 12px;
    color: var(--text);
    text-decoration: none;
    border: 1px solid var(--panel-border);
    border-radius: 4px;
  }

  .error {
    color: var(--danger);
  }

  .help {
    margin: 0;
    color: var(--text-muted);
  }

  .help.personal {
    color: var(--warning-text);
  }
</style>
