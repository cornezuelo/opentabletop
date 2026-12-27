<script lang="ts">
  import { HelpPanel } from '@open-tabletop/manual-ui'
  import { AppShell, Dialogs, Toasts, Welcome } from '@open-tabletop/ui-kit'
  import CharacterView from './components/CharacterView.svelte'
  import BestiaryView from './components/BestiaryView.svelte'
  import NewCharacter from './components/NewCharacter.svelte'
  import Sidebar from './components/Sidebar.svelte'
  import { getLocale, locales, setLocale, t } from './lib/i18n'
  import { go, nav } from './lib/nav.svelte'
</script>

<AppShell
  app="characters"
  name={t('app.title')}
  locale={getLocale()}
  {locales}
  onlocale={(locale) => setLocale(locale as 'en' | 'es')}
  onhome={() => go({ name: 'welcome' })}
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
  {#snippet help()}<HelpPanel app="characters" locale={getLocale()} />{/snippet}
  {#if nav.view.name === 'character'}
    {#key nav.view.id}<CharacterView id={nav.view.id} />{/key}
  {:else if nav.view.name === 'bestiary'}
    {#key `${nav.view.bestiary}:${nav.view.template}`}
      <BestiaryView bestiary={nav.view.bestiary} template={nav.view.template} />
    {/key}
  {:else if nav.view.name === 'new'}
    {#key nav.opened}
      <NewCharacter draft={nav.view.draft} />
    {/key}
  {:else}
    <Welcome title={t('welcome.title')} tagline={t('app.tagline')} body={t('welcome.body')}>
      <button class="button primary" onclick={() => go({ name: 'new' })}
        >{t('nav.newCharacter')}</button
      >
    </Welcome>
  {/if}
</AppShell>

<Toasts />
<Dialogs />
