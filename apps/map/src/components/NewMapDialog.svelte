<script lang="ts">
  import { MAP_TEMPLATES, type MapStart, type MapTemplate } from '@open-tabletop/map'
  import { formatCoord, parseKey } from '@open-tabletop/hex'
  import { InfoTip } from '@open-tabletop/ui-kit'
  import { untrack } from 'svelte'
  import { getLocale, t } from '../lib/i18n/index.svelte'
  import { exampleSystemName, startMaps } from '../lib/io/examples'
  import { newMapDialog, type NewMapAsked } from '../lib/io/newMapDialog.svelte'
  import { mapSystemId } from '../lib/play/systems'
  import { editor } from '../lib/store/editor.svelte'

  /**
   * One way of starting a map, whatever it's for: its cells and scale, and a template to
   * start from, which fills them in and stays changeable. A sub-map is made here too.
   */
  let { asked }: { asked: NewMapAsked } = $props()

  /** What a template fills in. */
  const CELLS: Record<MapTemplate, NonNullable<MapStart['cells']>> = {
    blank: 'hex',
    dungeon: 'square',
    town: 'square',
  }
  /** A site's cell (a dungeon's, a town's, any map of squares): 3 m. */
  const SITE_KM = '0.003'

  // A sub-map is a site at first: what New sub-map always made.
  const first: MapTemplate = asked.subMap ? 'dungeon' : 'blank'
  let name = $state(asked.name ?? '')
  let template = $state<MapTemplate>(first)
  /**
   * The maps the systems are played on (docs: `startMaps`), and the one chosen, by place in
   * the list. Under the open map, only those of its own campaign's system.
   */
  const prepared = untrack(() =>
    startMaps().filter((m) => !asked.subMap || m.system.id === mapSystemId()),
  )
  let chosen = $state(-1)
  const from = $derived(prepared[chosen])
  let cells = $state(CELLS[first])
  let km = $state(first !== 'blank' ? SITE_KM : '')
  let under = $state(!!asked.subMap || (!!asked.under && !!asked.place))
  /** A map of another system's isn't put under this one: they'd share a campaign. */
  const mayHang = $derived(!from || from.system.id === mapSystemId())
  let dialog: HTMLDialogElement

  const cell = $derived(
    asked.place
      ? formatCoord(parseKey(asked.place), editor.grid.coordFormat, editor.grid)
      : undefined,
  )

  $effect(() => {
    dialog.showModal()
  })

  function choose(value: string) {
    chosen = value.startsWith('map:') ? Number(value.slice(4)) : -1
    if (chosen >= 0) return
    const next = value as MapTemplate
    template = next
    cells = CELLS[next]
    km = next !== 'blank' || cells === 'square' ? SITE_KM : ''
  }

  function create() {
    const cellKm = Number(km)
    newMapDialog.answer({
      name: name.trim(),
      start: { template, cells, ...(km.trim() && cellKm > 0 && { cellKm }) },
      ...(from && { from }),
      ...(under && mayHang && asked.place && { under: asked.place }),
    })
  }
</script>

<dialog class="modal" bind:this={dialog} onclose={() => newMapDialog.answer(null)}>
  <form
    onsubmit={(e) => {
      e.preventDefault()
      create()
    }}
  >
    <h2>{asked.subMap ? t('newMap.subMapTitle') : t('newMap.title')}</h2>
    <label class="field">
      <span>{t('newMap.name')}</span>
      <!-- svelte-ignore a11y_autofocus -->
      <input type="text" autofocus bind:value={name} placeholder={from?.name} />
    </label>
    <label class="field">
      <span>{t('newMap.template')}<InfoTip markdown={t('newMap.templateHelp')} /></span>
      <select
        value={from ? `map:${chosen}` : template}
        onchange={(e) => choose(e.currentTarget.value)}
      >
        {#each MAP_TEMPLATES as id (id)}
          <option value={id}>{t(`newMap.templates.${id}`)}</option>
        {/each}
        {#if prepared.length}
          <optgroup label={t('newMap.prepared')}>
            {#each prepared as map, i (`${map.pack}/${map.path}`)}
              <option value={`map:${i}`}>{map.name} · {exampleSystemName(map, getLocale())}</option>
            {/each}
          </optgroup>
        {/if}
      </select>
    </label>
    {#if !from}<div class="row">
        <label class="field">
          <span>{t('map.cells')}<InfoTip text={t('map.cellsHelp')} /></span>
          <select bind:value={cells}>
            <option value="hex">{t('map.cellsHex')}</option>
            <option value="square">{t('map.cellsSquare')}</option>
          </select>
        </label>
        <label class="field">
          <span>{t('map.cellKm')}<InfoTip text={t('map.cellKmHelp')} /></span>
          <input type="text" inputmode="decimal" bind:value={km} />
        </label>
      </div>{/if}
    {#if !asked.subMap && mayHang}
      {#if cell}
        <label class="check">
          <input type="checkbox" bind:checked={under} />
          {t('newMap.under', { cell })}<InfoTip text={t('submap.help')} />
        </label>
      {:else}
        <p class="hint">{t('newMap.underHint')}</p>
      {/if}
    {/if}
    <div class="actions">
      <button type="button" class="button" onclick={() => dialog.close()}
        >{t('newMap.cancel')}</button
      >
      <button type="submit" class="button primary">{t('newMap.make')}</button>
    </div>
  </form>
</dialog>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: min(440px, 90vw);
  }

  .row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    align-items: end;
  }

  .check {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .actions {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
  }
</style>
