<script lang="ts">
  import { HelpPanel } from '@open-tabletop/manual-ui'
  import { AppShell, Dialogs, playing, Spinner, Toasts } from '@open-tabletop/ui-kit'
  import CampaignView from './components/CampaignView.svelte'
  import NewCampaign from './components/NewCampaign.svelte'
  import Sidebar from './components/Sidebar.svelte'
  import { getLocale, locales, setLocale, t } from './lib/i18n'
  import { go, nav } from './lib/nav.svelte'
  import { campaigns, open, scenes } from './lib/campaign.svelte'
  import { systems } from './lib/packs.svelte'
  import { sceneSystem, translator } from '@open-tabletop/travel-ui'

  // Opened without a campaign (the site's root, Home): the one being played, else the
  // newest; with none yet, making one is all it offers.
  $effect(() => {
    if (nav.view.name !== 'welcome' || !campaigns.loaded) return
    const current = playing.id
    const to = campaigns.list.find((c) => c.id === current) ?? campaigns.list[0]
    if (to) go({ name: 'campaign', id: to.id, tab: 'overview' }, true)
  })
  // A new scene asked for (the Oracle's Open a scene): made once, with who the result brought.
  let making = ''
  $effect(() => {
    const view = nav.view
    if (view.name !== 'newScene' || making === location.hash) return
    making = location.hash
    void (async () => {
      await open.open(view.campaign)
      const campaign = open.campaign
      if (!campaign) return go({ name: 'welcome' }, true)
      const n = scenes.tripsIn(campaign.id).length + 1
      const name = translator(getLocale)('scenes.unnamed', { n })
      await scenes.createScene(sceneSystem(campaign, systems.list), campaign.id, name, view.present)
      go({ name: 'campaign', id: campaign.id, tab: 'scenes', scene: scenes.saved.id }, true)
    })()
  })
  // A scene asked for wherever it is (a roster character's link): its campaign's Scenes.
  $effect(() => {
    if (nav.view.name !== 'scene') return
    const id = nav.view.id
    const scene = scenes.trips.find((s) => s.id === id)
    go(
      scene
        ? { name: 'campaign', id: scene.campaign, tab: 'scenes', scene: id }
        : { name: 'welcome' },
      true,
    )
  })
</script>

<AppShell
  app="campaign"
  name={t('app.title')}
  locale={getLocale()}
  {locales}
  onlocale={(locale) => setLocale(locale as 'en' | 'es')}
  onhome={() => go({ name: 'welcome' })}
  held={nav.view.name === 'campaign' ? nav.view.id : undefined}
  onswitch={(id) => go({ name: 'campaign', id, tab: 'overview' })}
  texts={{
    help: t('nav.help'),
    showSidebar: t('nav.showSidebar'),
    hideSidebar: t('nav.hideSidebar'),
    showHelp: t('nav.showHelp'),
    hideHelp: t('nav.hideHelp'),
  }}
  panes={{ list: t('nav.paneList'), view: t('nav.paneView') }}
>
  {#snippet sidebar()}<Sidebar />{/snippet}
  {#snippet help()}<HelpPanel app="campaign" locale={getLocale()} />{/snippet}
  {#if nav.view.name === 'campaign'}
    <CampaignView
      id={nav.view.id}
      tab={nav.view.tab}
      faction={nav.view.faction}
      scene={nav.view.scene}
      world={nav.view.world}
    />
  {:else if nav.view.name === 'new'}
    <NewCampaign />
  {:else if campaigns.loaded && !campaigns.list.length}
    <NewCampaign first />
  {:else if !campaigns.loaded}
    <Spinner label={t('nav.loading')} shown />
  {/if}
</AppShell>

<Toasts />
<Dialogs />
