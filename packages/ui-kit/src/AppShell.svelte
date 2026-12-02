<script lang="ts">
  import type { Snippet } from 'svelte'
  import AppBrand from './AppBrand.svelte'
  import AppSwitcher from './AppSwitcher.svelte'
  import CampaignChip from './CampaignChip.svelte'
  import type { AppId } from './apps'
  import { contextHelp } from './contextHelp.svelte'
  import FoldTab from './FoldTab.svelte'
  import PaneTabs from './PaneTabs.svelte'
  import { Panes, screen } from './screen.svelte'
  import PreferencesButton from './PreferencesButton.svelte'
  import ShortcutsButton from './ShortcutsButton.svelte'
  import type { ShortcutGroup } from './shortcuts'
  import { tooltip } from './tooltip'

  /**
   * The frame of an app with a list on the left: a top bar (brand, app switcher, the campaign
   * being played, language, help), the list (foldable, remembered in this browser), the main view and the help column.
   * On a phone (docs/mobile.md), one pane at a time, the list or the view, chosen in tabs at the
   * bottom (`panes` names them), the view shown as something is opened; the help slides up as a
   * sheet over it, as it does on a tablet.
   */
  let {
    app,
    name,
    locale,
    locales,
    onlocale,
    onhome,
    held,
    onswitch,
    texts,
    panes: paneNames,
    shortcuts = [],
    sidebar,
    bar,
    help,
    children,
  }: {
    app: AppId
    /** The app's title in the brand. */
    name: string
    locale: string
    locales: Record<string, string>
    onlocale: (locale: string) => void
    /** The brand clicked. */
    onhome: () => void
    /** The campaign of what's open (a trip, a campaign): the bar's **Playing** follows it. */
    held?: string
    /** Another campaign chosen in **Playing ▾**: the app takes you to it (see `CampaignChip`). */
    onswitch?: (campaign: string) => void
    texts: {
      help: string
      showSidebar: string
      hideSidebar: string
      showHelp: string
      hideHelp: string
    }
    /** The names of the list and the view in a phone's tabs (_Sistemas_, _Viaje_). */
    panes?: { list: string; view: string }
    /** The app's own keyboard shortcuts, in its **?** (those every app shares come after). */
    shortcuts?: ShortcutGroup[]
    /** The left list (a `Sidebar`). */
    sidebar: Snippet
    /** Extra buttons in the top bar, before the language. */
    bar?: Snippet
    /** The help column's content (the app's manual panel). */
    help: Snippet
    children: Snippet
  } = $props()

  let helpOpen = $state(false)
  const pane = new Panes<'list' | 'view'>('list', 'view')
  const PANES = {
    en: { list: 'List', view: 'View', close: 'Close' },
    es: { list: 'Lista', view: 'Vista', close: 'Cerrar' },
  }
  const words = $derived(PANES[locale as keyof typeof PANES] ?? PANES.en)
  /** Whether the list is shown: a per-viewer preference, kept in this browser. */
  const LAYOUT = $derived(`opentabletop.${app}.layout`)
  function readSidebar(key: string): boolean {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '{}').sidebar !== false
    } catch {
      return true
    }
  }
  // svelte-ignore state_referenced_locally
  let showSidebar = $state(readSidebar(`opentabletop.${app}.layout`))
  function toggleSidebar() {
    showSidebar = !showSidebar
    try {
      localStorage.setItem(LAYOUT, JSON.stringify({ sidebar: showSidebar }))
    } catch {
      // Not remembered; it still applies now.
    }
  }
  // A dotted label clicked: the help column opens on its explanation.
  $effect(() => {
    if (contextHelp.asked) helpOpen = true
  })
  $effect(() => {
    contextHelp.shown = helpOpen
  })
</script>

<div
  class="app"
  class:help={helpOpen}
  class:no-sidebar={!showSidebar}
  class:pane-list={pane.current === 'list'}
  class:pane-view={pane.current === 'view'}
>
  <header class="bar">
    <AppBrand {app} {name} onclick={onhome} />
    <AppSwitcher current={app} {locale} />
    <CampaignChip {locale} {held} {onswitch} />
    <div class="spacer"></div>
    {@render bar?.()}
    {#if !screen.touch}<ShortcutsButton {locale} groups={shortcuts} />{/if}
    <PreferencesButton {locale} {locales} {onlocale} />
    <button
      class="help-toggle"
      class:active={helpOpen}
      aria-pressed={helpOpen}
      aria-label={texts.help}
      use:tooltip={texts.help}
      onclick={() => (helpOpen = !helpOpen)}>?</button
    >
  </header>

  {#if showSidebar || screen.phone}{@render sidebar()}{/if}

  <div class="center">
    <FoldTab
      side="left"
      open={showSidebar}
      show={texts.showSidebar}
      hide={texts.hideSidebar}
      ontoggle={toggleSidebar}
    />
    <main>{@render children()}</main>
    <FoldTab
      side="right"
      open={helpOpen}
      show={texts.showHelp}
      hide={texts.hideHelp}
      ontoggle={() => (helpOpen = !helpOpen)}
    />
  </div>

  {#if helpOpen}
    <aside class="help-column">
      <button class="sheet-close" aria-label={words.close} onclick={() => (helpOpen = false)}
        >✕</button
      >
      {@render help()}
    </aside>
  {/if}

  <PaneTabs
    tabs={[
      { id: 'list', label: paneNames?.list ?? words.list },
      { id: 'view', label: paneNames?.view ?? words.view },
    ]}
    current={pane.current}
    onchoose={(id) => (pane.current = id as 'list' | 'view')}
  />
</div>

<style>
  .app {
    display: grid;
    grid-template-columns: 260px minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    height: 100vh;
  }

  .app.help {
    grid-template-columns: 260px minmax(0, 1fr) 320px;
  }

  /* A folded list gives its room to the main view. */
  .app.no-sidebar {
    grid-template-columns: minmax(0, 1fr);
  }

  .app.no-sidebar.help {
    grid-template-columns: minmax(0, 1fr) 320px;
  }

  .center {
    position: relative;
    display: flex;
    min-width: 0;
    min-height: 0;
  }

  .center > main {
    flex: 1;
    min-width: 0;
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

  main {
    min-height: 0;
    padding: 18px calc(24px + var(--scroll-room)) 18px 24px;
    overflow: auto;
    scrollbar-gutter: stable;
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

  .sheet-close {
    display: none;
  }

  /* A tablet: the list beside the view; the help slides up over them, as a sheet. */
  @media (max-width: 1000px) {
    .app.help {
      grid-template-columns: 220px minmax(0, 1fr);
    }

    .app.no-sidebar.help {
      grid-template-columns: minmax(0, 1fr);
    }

    .center > :global(.fold.right) {
      display: none;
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

  /* A phone: one pane at a time, the list or the view, chosen in the tabs below. */
  @media (max-width: 700px) {
    .app,
    .app.help,
    .app.no-sidebar,
    .app.no-sidebar.help {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr) auto;
      height: 100dvh;
    }

    .app.pane-view > :global(.sidebar),
    .app.pane-list > .center {
      display: none;
    }

    .app > :global(.sidebar) {
      min-height: 0;
      border-right: none;
    }

    .center > :global(.fold) {
      display: none;
    }

    .bar {
      gap: 4px;
      padding: 6px 8px;
    }

    main {
      padding: 14px 14px 24px;
    }
  }
</style>
