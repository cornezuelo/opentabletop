<script lang="ts">
  import { untrack } from 'svelte'
  import {
    AppBrand,
    appUrl,
    AppSwitcher,
    CampaignChip,
    contextHelp,
    Dialogs,
    FoldTab,
    Markdown,
    MoreMenu,
    PaneTabs,
    Panes,
    screen,
    PreferencesButton,
    readLastSystem,
    ShortcutsButton,
    UNDO_KEYS,
    rememberSystem,
    Toasts,
    tooltip,
  } from '@open-tabletop/ui-kit'
  import OraclePreferences from './components/OraclePreferences.svelte'
  import CampaignChoice from './components/CampaignChoice.svelte'
  import DefinitionView from './components/DefinitionView.svelte'
  import { History, ROLL_KEYS } from '@open-tabletop/oracle-ui'
  import { HelpPanel } from '@open-tabletop/manual-ui'
  import { NewDefinitionDialog, UndoButtons } from '@open-tabletop/pack-ui'
  import { KIND_ORDER } from './lib/names'
  import type { Compiled } from '@open-tabletop/oracle-engine'
  import PackView from './components/PackView.svelte'
  import Sidebar from './components/Sidebar.svelte'
  import { getLocale, locales, setLocale, t } from './lib/i18n'
  import { go, nav } from './lib/nav.svelte'
  import { oracleUi } from './lib/oracle.svelte'
  import { workspace } from './lib/packs/workspace.svelte'
  import { manifestOf } from '@open-tabletop/pack-ui'
  import { isHidden } from './lib/hiddenPacks.svelte'
  import { systemOfPack, travelSystems } from '@open-tabletop/session'

  // The system last chosen here, in Travel or in Packs: opened without a view, the Oracle
  // starts on its pack; a pack with a system chosen here becomes the last system.
  const systems = $derived(travelSystems(workspace.registry).systems)
  const lastPack = location.hash ? undefined : systems.find((s) => s.id === readLastSystem())?.pack
  const lastRoot = lastPack && !isHidden(lastPack) ? workspace.rootOf(lastPack) : undefined
  if (lastRoot) go({ name: 'pack', root: lastRoot }, true)
  $effect(() => {
    const view = nav.view
    const folder = view.name === 'pack' ? workspace.pack(view.root) : undefined
    const pack = view.name === 'def' ? view.id.split('/')[0] : folder && manifestOf(folder).id
    const system = pack ? untrack(() => systemOfPack(systems, pack, readLastSystem())) : undefined
    if (system) rememberSystem(system.id)
  })

  const count = $derived(workspace.registry.definitions.size)

  /** A table, oracle, generator or deck being made (**New ▾**), in the pack open if it's yours. */
  let making = $state<Compiled['kind'] | null>(null)
  const openRoot = $derived.by(() => {
    const view = nav.view
    const root =
      view.name === 'pack'
        ? view.root
        : view.name === 'def'
          ? workspace.rootOf(view.id.split('/')[0])
          : undefined
    return root && workspace.isEditable(root) ? root : undefined
  })

  /** Which side panels are open: a per-viewer preference, kept in this browser. */
  const LAYOUT = 'opentabletop.oracle.layout'
  function readLayout(): { sidebar: boolean; history: boolean } {
    try {
      const raw = JSON.parse(localStorage.getItem(LAYOUT) ?? '{}')
      return { sidebar: raw.sidebar !== false, history: raw.history !== false }
    } catch {
      return { sidebar: true, history: true }
    }
  }
  let layout = $state(readLayout())
  /** The right column shows the manual instead of the history. */
  let help = $state(false)
  /**
   * A phone shows one pane at a time (docs/mobile.md): the list, what's open, or the history;
   * whatever is opened shows itself. A tablet shows the list beside it, the history or the
   * help over them as a drawer (`drawer`), closed until asked for.
   */
  const pane = new Panes<'list' | 'view' | 'history'>('list', 'view')
  let drawer = $state(false)
  const right = $derived(
    screen.phone
      ? pane.current === 'history' || help
      : screen.tablet
        ? drawer || help
        : layout.history,
  )
  // A dotted label clicked: the help column opens on its explanation.
  $effect(() => {
    if (!contextHelp.asked) return
    untrack(() => {
      help = true
      if (!layout.history && !screen.phone && !screen.tablet) toggle('history')
    })
  })
  $effect(() => {
    contextHelp.shown = help && layout.history
  })
  function toggle(panel: 'sidebar' | 'history') {
    layout[panel] = !layout[panel]
    try {
      localStorage.setItem(LAYOUT, JSON.stringify(layout))
    } catch {
      // Not remembered; it still applies now.
    }
  }
</script>

<div
  class="app"
  class:no-sidebar={!layout.sidebar}
  class:no-history={!right}
  class:help-sheet={help}
  class:pane-list={pane.current === 'list'}
  class:pane-view={pane.current === 'view'}
  class:pane-history={pane.current === 'history'}
>
  <header class="bar">
    <AppBrand app="oracle" name={t('app.title')} onclick={() => go({ name: 'welcome' })} />
    <AppSwitcher current="oracle" locale={getLocale()} />
    <CampaignChip locale={getLocale()} />
    <div class="spacer"></div>
    <UndoButtons library={workspace} undoLabel={t('nav.undo')} redoLabel={t('nav.redo')} />
    <MoreMenu label={t('nav.newHelp')}>
      {#snippet button()}{t('nav.new')} ▾{/snippet}
      {#each KIND_ORDER as kind (kind)}
        <button onclick={() => (making = kind)}>{t(`kinds.${kind}`)}</button>
      {/each}
    </MoreMenu>
    <a class="button wide-only" href={appUrl('packs')}>{t('nav.openPacks')}</a>
    {#if !screen.touch}<ShortcutsButton
        locale={getLocale()}
        groups={[
          {
            title: t('shortcuts.rolling'),
            shortcuts: [{ keys: ROLL_KEYS, does: t('shortcuts.rollAgain') }],
          },
          {
            title: t('shortcuts.packs'),
            shortcuts: [
              { keys: UNDO_KEYS.undo, does: t('nav.undo') },
              { keys: UNDO_KEYS.redo, does: t('nav.redo') },
            ],
          },
        ]}
      />{/if}
    <PreferencesButton
      locale={getLocale()}
      {locales}
      onlocale={(locale) => setLocale(locale as 'en' | 'es')}
      title={t('app.title')}
    >
      <OraclePreferences />
    </PreferencesButton>
    <button
      class="help-toggle"
      class:active={help}
      aria-pressed={help}
      aria-label={t('nav.help')}
      use:tooltip={t('nav.help')}
      onclick={() => {
        help = !help
        if (help && !layout.history && !screen.phone && !screen.tablet) toggle('history')
      }}>?</button
    >
  </header>

  <Sidebar />

  <div class="center">
    <FoldTab
      side="left"
      open={layout.sidebar}
      show={t('nav.showSidebar')}
      hide={t('nav.hideSidebar')}
      ontoggle={() => toggle('sidebar')}
    />
    <main>
      {#if nav.view.name === 'def'}
        <DefinitionView id={nav.view.id} tab={nav.view.tab} />
      {:else if nav.view.name === 'pack'}
        <PackView root={nav.view.root} />
      {:else}
        <div class="welcome">
          <h1>{t('welcome.title')}</h1>
          <p class="tagline">{t('app.tagline')}</p>
          <Markdown text={t('welcome.body')} />
          <p class="muted">
            {t('welcome.packs', { packs: workspace.packs.length, definitions: count })}
          </p>
        </div>
      {/if}
    </main>
    <FoldTab
      side="right"
      open={right}
      show={t(help ? 'nav.showHelp' : 'nav.showHistory')}
      hide={t(help ? 'nav.hideHelp' : 'nav.hideHistory')}
      ontoggle={() => {
        if (screen.tablet) {
          if (help) help = false
          else drawer = !drawer
        } else toggle('history')
      }}
    />
  </div>

  {#if help}
    <aside class="help-column">
      <button class="sheet-close" aria-label={t('nav.closeHelp')} onclick={() => (help = false)}
        >✕</button
      >
      <HelpPanel app="oracle" locale={getLocale()} />
    </aside>
  {:else}
    <History ui={oracleUi} onopen={(item) => go({ name: 'def', id: item.source, tab: 'roll' })}>
      {#snippet top()}<CampaignChoice />{/snippet}
    </History>
  {/if}

  <PaneTabs
    tabs={[
      { id: 'list', label: t('nav.paneList') },
      { id: 'view', label: t('nav.paneView') },
      { id: 'history', label: t('nav.paneHistory'), badge: oracleUi.roller.history.length },
    ]}
    current={pane.current}
    onchoose={(id) => (pane.current = id as 'list' | 'view' | 'history')}
  />
</div>

{#if making}
  <NewDefinitionDialog
    library={workspace}
    locale={getLocale()}
    kinds={KIND_ORDER}
    kind={making}
    parts={false}
    root={openRoot}
    onclose={() => (making = null)}
    onpart={() => {}}
    ondefinition={(id) => go({ name: 'def', id, tab: 'edit' })}
  />
{/if}

<Toasts />
<Dialogs />

<style>
  .app {
    --sidebar: 280px;
    --history: 280px;

    display: grid;
    grid-template-columns: var(--sidebar) minmax(0, 1fr) var(--history);
    grid-template-rows: auto minmax(0, 1fr);
    height: 100vh;
  }

  .bar {
    display: flex;
    grid-column: 1 / -1;
    gap: 8px;
    align-items: center;
    padding: 8px 12px;
    background: var(--panel);
    border-bottom: 1px solid var(--panel-border);
  }

  .spacer {
    flex: 1;
  }

  main {
    min-height: 0;
    padding: 18px calc(24px + var(--scroll-room)) 18px 24px;
    overflow: auto;
    scrollbar-gutter: stable;
  }

  .welcome {
    max-width: 640px;
    line-height: 1.6;
  }

  .welcome h1 {
    margin: 0;
    font-family: Georgia, serif;
    font-size: 32px;
    font-weight: normal;
  }

  .tagline {
    margin-top: 0;
    color: var(--accent);
  }

  .muted {
    color: var(--text-muted);
  }

  /* Fixed columns, so a folded (hidden) panel doesn't shift the others. */
  .app > :global(.sidebar) {
    grid-column: 1;
  }

  .center {
    position: relative;
    display: flex;
    grid-column: 2;
    min-width: 0;
    min-height: 0;
  }

  .center > main {
    flex: 1;
    min-width: 0;
  }

  .app > :global(.history),
  .help-column {
    grid-column: 3;
  }

  .help-column {
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 10px calc(10px + var(--scroll-room)) 10px 10px;
    overflow: auto;
    scrollbar-gutter: stable;
    background: var(--panel);
    border-left: 1px solid var(--panel-border);
  }

  .app.no-history > .help-column {
    display: none;
  }

  .help-toggle {
    width: 32px;
    height: 32px;
    padding: 0;
    font-weight: 600;
    color: var(--text-muted);
    background: none;
    border: 1px solid transparent;
    border-radius: 6px;
    cursor: pointer;
  }

  .help-toggle:hover,
  .help-toggle.active {
    color: var(--accent);
    border-color: var(--panel-border);
  }

  /* Folded side panels give their room to the main view. */
  .app.no-sidebar {
    --sidebar: 0px;
  }

  .app.no-sidebar > :global(.sidebar) {
    display: none;
  }

  .app.no-history {
    --history: 0px;
  }

  .app.no-history > :global(.history) {
    display: none;
  }

  @media (max-width: 1100px) {
    .app {
      --sidebar: 240px;
    }
  }

  .sheet-close {
    display: none;
  }

  /* A tablet: the list beside what's open; the history slides in from the right over them, the
     help up from the bottom, each closed until asked for. */
  @media (max-width: 1000px) {
    .app,
    .app.no-history {
      --history: 0px;
    }

    .app > :global(.history) {
      position: fixed;
      top: 52px;
      right: 0;
      bottom: 0;
      z-index: 30;
      width: min(340px, 88vw);
      box-shadow: -10px 0 30px rgb(0 0 0 / 0.45);
    }

    .help-column {
      position: fixed;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 40;
      max-height: 72vh;
      padding-top: 36px;
      border-top: 1px solid var(--panel-border);
      border-left: none;
      border-radius: 12px 12px 0 0;
      box-shadow: 0 -10px 30px rgb(0 0 0 / 0.45);
    }

    .app.help-sheet > .help-column {
      display: flex;
    }

    .sheet-close {
      position: absolute;
      top: 6px;
      right: 10px;
      display: block;
      width: 36px;
      height: 32px;
      font-size: 16px;
      color: var(--text-muted);
      background: none;
      border: none;
      cursor: pointer;
    }
  }

  /* A phone: one pane at a time, the list, what's open or the history, chosen in the tabs
     below; the bar in one row. */
  @media (max-width: 700px) {
    .app {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr) auto;
      height: 100dvh;
    }

    .bar {
      gap: 4px;
      padding: 6px 8px;
    }

    .bar > .wide-only {
      display: none;
    }

    .app > :global(.sidebar),
    .center,
    .app > :global(.history) {
      grid-row: 2;
      grid-column: 1;
      min-height: 0;
    }

    .app > :global(.sidebar),
    .app.no-sidebar.pane-list > :global(.sidebar) {
      display: flex;
      border-right: none;
    }

    .app > :global(.history) {
      position: static;
      display: flex;
      width: auto;
      border-left: none;
      box-shadow: none;
    }

    .app:not(.pane-list) > :global(.sidebar),
    .app:not(.pane-view) > .center,
    .app:not(.pane-history) > :global(.history) {
      display: none;
    }

    main {
      padding: 12px 12px 24px;
    }

    .center > :global(.fold) {
      display: none;
    }
  }
</style>
