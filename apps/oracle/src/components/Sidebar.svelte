<script lang="ts">
  import { fullText, SideCount, SideTag } from '@open-tabletop/ui-kit'
  import { getLocale, t } from '../lib/i18n'
  import { OlderPacks } from '@open-tabletop/pack-ui'
  import { displayName, KIND_ORDER } from '../lib/names'
  import { go, nav } from '../lib/nav.svelte'
  import { workspace } from '../lib/packs/workspace.svelte'
  import { manifestOf } from '@open-tabletop/pack-ui'
  import { KindBadge } from '@open-tabletop/pack-ui'
  import { definitionFilter, DefinitionFilters, favorites } from '@open-tabletop/oracle-ui'
  import { oracleUi, playedSystem } from '../lib/oracle.svelte'
  import { travelSystems } from '@open-tabletop/session'
  import { isHidden } from '../lib/hiddenPacks.svelte'

  let query = $state('')
  /** A phone: focusing would open its keyboard over the page. */
  const screenNarrow = () => matchMedia('(max-width: 700px)').matches
  /** Packs folded or unfolded by hand; the rest as their place says (below). */
  let folded = $state<Record<string, boolean>>({})

  const groups = $derived.by(() => {
    const q = query.trim().toLowerCase()
    return workspace.packs.map((pack) => {
      const manifest = manifestOf(pack)
      const all = manifest.id ? workspace.engine.list({ pack: manifest.id }) : []
      const defs = all
        .filter((def) => definitionFilter.passes(def))
        .map((def) => ({ def, name: displayName(def) }))
        .filter(
          ({ def, name }) =>
            !q ||
            name.toLowerCase().includes(q) ||
            def.localId.includes(q) ||
            def.tags.some((tag) => tag.toLowerCase().includes(q)),
        )
        .sort(
          (a, b) =>
            KIND_ORDER.indexOf(a.def.kind) - KIND_ORDER.indexOf(b.def.kind) ||
            a.name.localeCompare(b.name),
        )
      const errors = workspace.diagnostics(pack.root).filter((d) => d.severity === 'error').length
      return { pack, manifest, all, defs, errors }
    })
  })
  /**
   * The packs of the system being played (docs/ui-review.md §5.2), its own first: listed
   * first and unfolded; Core next; the rest after them, folded.
   */
  const played = $derived.by(() => {
    const id = playedSystem()
    const system = id
      ? travelSystems(workspace.registry).systems.find((s) => s.id === id)
      : undefined
    return system ? [system.pack, ...system.packs].filter((p): p is string => !!p) : []
  })
  const placeOf = (id: string | undefined) => {
    const at = id ? played.indexOf(id) : -1
    return at >= 0 ? at : id === 'core' ? played.length : played.length + 1
  }
  /**
   * The tree: packs hidden in Preferences out (not out of the favorites), and packs with
   * nothing to roll (pictures, rules alone) unless they have problems; in the order above.
   */
  const shownGroups = $derived(
    groups
      .filter((g) => !isHidden(g.manifest.id) && (g.all.length > 0 || g.errors > 0))
      .map((g, i) => ({ ...g, place: placeOf(g.manifest.id), i }))
      .sort((a, b) => a.place - b.place || a.i - b.i),
  )
  /** Packs with nothing to roll, said once at the foot. */
  const left = $derived(groups.some((g) => !isHidden(g.manifest.id) && !g.all.length && !g.errors))
  const isFolded = (root: string, place: number) =>
    folded[root] ?? place > (played.length ? played.length - 1 : played.length)

  /** What the filter's chips offer: the definitions of the packs shown, before filtering. */
  const everything = $derived(shownGroups.flatMap((g) => g.all))

  /** Favorites pinned on top (filtered by the search too). */
  const pinned = $derived(
    groups
      .flatMap((g) => g.defs)
      .filter(({ def }) => favorites.has(def.id))
      .sort((a, b) => a.name.localeCompare(b.name)),
  )

  const selectedDef = $derived(nav.view.name === 'def' ? nav.view.id : undefined)
  const selectedPack = $derived(nav.view.name === 'pack' ? nav.view.root : undefined)
</script>

<nav class="sidebar">
  <!-- Opened on nothing, the search is ready to type in (docs/ui-review.md §5.2). -->
  <input
    type="search"
    placeholder={t('nav.search')}
    bind:value={query}
    {@attach (input) => {
      if (nav.view.name === 'welcome' && !screenNarrow()) input.focus()
    }}
  />
  <DefinitionFilters ui={oracleUi} defs={everything} />
  <div class="tree">
    {#if pinned.length}
      <div class="pack">
        <div class="pack-row">
          <span class="pack-name static" use:fullText>★ {t('nav.favorites')}</span>
        </div>
        <ul>
          {#each pinned as { def, name } (def.id)}
            <li>
              <button
                class:selected={selectedDef === def.id}
                onclick={() => go({ name: 'def', id: def.id, tab: 'roll' })}
              >
                <KindBadge kind={def.kind} locale={getLocale()} />
                <span class="name" use:fullText>{name}</span>
              </button>
            </li>
          {/each}
        </ul>
      </div>
    {/if}
    {#each shownGroups as { pack, manifest, defs, errors, place } (pack.root)}
      {@const shut = isFolded(pack.root, place) && !query && !definitionFilter.count}
      {#if (!query && !definitionFilter.count) || defs.length}
        <div class="pack">
          <div class="pack-row" class:selected={selectedPack === pack.root}>
            <button
              class="caret"
              aria-label={manifest.name ?? pack.root}
              aria-expanded={!shut}
              onclick={() => (folded[pack.root] = !isFolded(pack.root, place))}
              >{shut ? '▸' : '▾'}</button
            >
            <button
              class="pack-name"
              use:fullText
              onclick={() => go({ name: 'pack', root: pack.root })}
            >
              {manifest.name ?? pack.root}
            </button>
            {#if pack.personal}
              <SideTag kind="personal" tip={t('originTips.personal')}
                >{t('origin.personal')}</SideTag
              >
            {/if}
            {#if pack.overrides}
              <SideTag tip={t('originTips.edited')}>{t('origin.edited')}</SideTag>
              {#if workspace.bundledChanges(pack.root).length}
                <SideTag kind="updated" tip={t('originTips.updated')}>{t('origin.updated')}</SideTag
                >
              {/if}
            {/if}
            {#if place < played.length && place === 0}
              <SideTag tip={t('nav.playedHelp')}>{t('nav.played')}</SideTag>
            {/if}
            {#if errors}
              <span class="push"
                ><SideCount count={errors} tip={t('nav.problems', { count: errors })} /></span
              >
            {/if}
          </div>
          {#if !shut}
            <ul>
              {#each defs as { def, name } (def.id)}
                <li>
                  <button
                    class:selected={selectedDef === def.id}
                    onclick={() => go({ name: 'def', id: def.id, tab: 'roll' })}
                  >
                    <KindBadge kind={def.kind} locale={getLocale()} />
                    <span class="name" use:fullText>{name}</span>
                  </button>
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      {/if}
    {/each}
    {#if (query || definitionFilter.count) && shownGroups.every((g) => !g.defs.length)}
      <p class="help">{t('nav.noResults')}</p>
    {/if}
    {#if left && !query && !definitionFilter.count}
      <p class="help left">{t('nav.nothingToRoll')}</p>
    {/if}
    <OlderPacks library={workspace} locale={getLocale()} />
  </div>
</nav>

<style>
  .sidebar {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    padding: 10px;
    background: var(--panel);
    border-right: 1px solid var(--panel-border);
  }

  .tree {
    flex: 1;
    padding-right: var(--scroll-room);
    overflow: auto;
    scrollbar-gutter: stable;
  }

  .pack {
    margin-bottom: 8px;
  }

  .pack-row {
    display: flex;
    gap: 4px;
    align-items: center;
    padding: 2px 0;
    border-radius: 4px;
  }

  .pack-row.selected {
    background: color-mix(in srgb, var(--accent) 12%, transparent);
  }

  .caret {
    width: 18px;
    padding: 0;
    color: var(--text-muted);
    background: none;
    border: none;
    cursor: pointer;
  }

  .pack-name.static {
    cursor: default;
  }

  .pack-name {
    overflow: hidden;
    padding: 0;
    font-weight: 600;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    background: none;
    border: none;
    cursor: pointer;
  }

  .push {
    display: flex;
    margin-left: auto;
  }

  ul {
    margin: 2px 0 0;
    padding: 0 0 0 14px;
    list-style: none;
  }

  li button {
    display: flex;
    gap: 6px;
    align-items: center;
    width: 100%;
    padding: 3px 6px;
    text-align: left;
    background: none;
    border: none;
    border-radius: 4px;
    cursor: pointer;
  }

  li button:hover {
    background: rgb(255 255 255 / 0.04);
  }

  li button.selected {
    background: color-mix(in srgb, var(--accent) 18%, transparent);
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .help {
    color: var(--text-muted);
  }

  .left {
    margin: 10px 4px 0;
    font-size: 12px;
  }
</style>
