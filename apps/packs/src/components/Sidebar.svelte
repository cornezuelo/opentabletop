<script lang="ts">
  import {
    SideCount,
    SideFold,
    SideItem,
    SideList,
    SideTag,
    Sidebar,
    Tabs,
  } from '@open-tabletop/ui-kit'
  import { manifestOf, OlderPacks } from '@open-tabletop/pack-ui'
  import { systemName } from '@open-tabletop/session'
  import { getLocale, t } from '../lib/i18n'
  import { kindName } from '../lib/kindNames'
  import { go, nav, showSide, side, type SideView, type View } from '../lib/nav.svelte'
  import { library, oracleUi, systems } from '../lib/packs.svelte'
  import { staleCopies } from '../lib/transfer'
  import { findInTree, packTree } from '../lib/tree'

  let query = $state('')
  const searching = $derived(!!query.trim())
  /** Folded and unfolded by hand; what's selected unfolds by itself. */
  let open = $state<Record<string, boolean>>({})

  const selected = $derived(nav.view.name === 'system' ? nav.view.id : undefined)
  const rootOfView = $derived(
    nav.view.name === 'pack' || nav.view.name === 'file' || nav.view.name === 'def'
      ? nav.view.root
      : nav.view.name === 'style'
        ? library.rootOf(nav.view.ref.split('/')[0])
        : undefined,
  )

  function origin(root: string | undefined) {
    const pack = library.pack(root ?? '')
    if (!pack) return null
    return pack.overrides ? 'edited' : pack.origin === 'user' ? 'user' : 'bundled'
  }

  /** Yours (made or edited here) first, then the bundled ones, each under one heading. */
  type Group = 'yours' | 'bundled'
  const groupOf = (root: string | undefined): Group =>
    origin(root) === 'bundled' ? 'bundled' : 'yours'
  const GROUPS: Group[] = ['yours', 'bundled']

  const errors = (root: string | undefined) =>
    root ? library.diagnostics(root).filter((d) => d.severity === 'error').length : 0

  const shownSystems = $derived(
    systems.list.filter((s) =>
      systemName(s, getLocale()).toLowerCase().includes(query.trim().toLowerCase()),
    ),
  )

  const branches = $derived(
    library.packs
      .map((pack) => {
        const whole = packTree(library, pack.root, {
          locale: getLocale(),
          systems: systems.list,
          displayName: oracleUi.displayName,
        })
        const name = manifestOf(pack).name ?? pack.root
        const inName = name.toLowerCase().includes(query.trim().toLowerCase())
        return { pack, name, tree: inName ? whole : findInTree(whole, query), inName }
      })
      .filter((b) => !searching || b.inName || b.tree.groups.length)
      .sort((a, b) => a.name.localeCompare(b.name)),
  )

  /** Whether a view is the one showing. */
  function showing(view: View): boolean {
    const now = nav.view
    if (now.name !== view.name) return false
    if (now.name === 'file' && view.name === 'file')
      return now.root === view.root && now.path === view.path
    if (now.name === 'style' && view.name === 'style') return now.ref === view.ref
    if (now.name === 'def' && view.name === 'def')
      return now.root === view.root && now.kind === view.kind && now.id === view.id
    return false
  }
  const isOpen = (key: string, holdsShown: boolean) => searching || (open[key] ?? holdsShown)
</script>

<Sidebar>
  <Tabs
    locale={getLocale()}
    tabs={[
      { id: 'systems' as SideView, label: t('nav.systems') },
      { id: 'packs' as SideView, label: t('library.packsTab') },
    ]}
    value={side.view}
    label={t('library.sideLabel')}
    prefix="side"
    onchange={showSide}
  />
  <input type="search" placeholder={t('library.search')} bind:value={query} />
  <div id="side-panel" class="lists" role="tabpanel" aria-labelledby="side-tab-{side.view}">
    {#if side.view === 'systems'}
      {#each GROUPS as group (group)}
        {@const list = shownSystems.filter((s) => groupOf(library.rootOf(s.id)) === group)}
        {#if list.length}
          <p class="overline">{t(`origin.${group}Group`)}</p>
          <SideList>
            {#each list as s (s.id)}
              {@const root = library.rootOf(s.id)}
              {@const o = origin(root)}
              {@const count = errors(root)}
              <SideItem
                name={systemName(s, getLocale())}
                detail={[
                  o === 'edited' && t('origin.edited'),
                  library.pack(root ?? '')?.personal && t('origin.personal'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                selected={selected === s.id}
                onclick={() => go({ name: 'system', id: s.id, tab: 'overview' })}
              >
                {#if library.bundledChanges(root ?? '').length}
                  <SideTag kind="updated" tip={t('edit.updatedTip')}>{t('origin.updated')}</SideTag>
                {:else if staleCopies(s).length}
                  <SideTag kind="updated" tip={t('edit.staleTip')}>{t('origin.updated')}</SideTag>
                {/if}
                {#if count}<SideCount {count} tip={t('nav.problems', { count })} />{/if}
              </SideItem>
            {/each}
          </SideList>
        {/if}
      {/each}
    {:else}
      {#each GROUPS as group (group)}
        {@const list = branches.filter((b) => groupOf(b.pack.root) === group)}
        {#if list.length}
          <p class="overline">{t(`origin.${group}Group`)}</p>
          <SideList>
            {#each list as { pack, name, tree } (pack.root)}
              {@const count = errors(pack.root)}
              {@const o = origin(pack.root)}
              <SideFold
                {name}
                open={isOpen(pack.root, rootOfView === pack.root)}
                selected={nav.view.name === 'pack' && nav.view.root === pack.root && !nav.view.at}
                onclick={() => go({ name: 'pack', root: pack.root })}
                ontoggle={() => (open[pack.root] = !isOpen(pack.root, rootOfView === pack.root))}
              >
                {#snippet tags()}
                  {#if o === 'edited'}<SideTag>{t('origin.edited')}</SideTag>{/if}
                  {#if count}<SideCount {count} tip={t('nav.problems', { count })} />{/if}
                {/snippet}
                {#each tree.systems as s (s.id)}
                  <SideItem
                    name={`⚙ ${systemName(s, getLocale())}`}
                    onclick={() => {
                      showSide('systems')
                      go({ name: 'system', id: s.id, tab: 'overview' })
                    }}
                  />
                {/each}
                {#each tree.groups as g (g.kind)}
                  {@const key = `${pack.root}|${g.kind}`}
                  {@const holds = g.items.some((i) => showing(i.view))}
                  <SideFold
                    name={`${kindName(g.kind)} (${g.items.length})`}
                    open={isOpen(key, holds)}
                    onclick={g.items.length === 1 ? () => go(g.items[0].view) : undefined}
                    ontoggle={() => (open[key] = !isOpen(key, holds))}
                  >
                    {#each g.items as item (item.key)}
                      <SideItem
                        name={item.name}
                        selected={showing(item.view)}
                        onclick={() => go(item.view)}
                      />
                    {/each}
                  </SideFold>
                {/each}
                {#if tree.images}
                  <SideItem
                    name={`${t('library.images')} (${tree.images})`}
                    selected={nav.view.name === 'pack' &&
                      nav.view.root === pack.root &&
                      !!nav.view.at}
                    onclick={() => go({ name: 'pack', root: pack.root, at: 'images' })}
                  />
                {/if}
              </SideFold>
            {/each}
          </SideList>
        {/if}
      {/each}
    {/if}
    <OlderPacks {library} locale={getLocale()} />
  </div>
</Sidebar>

<style>
  .lists {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .overline {
    margin: 4px 0 -6px;
  }
</style>
