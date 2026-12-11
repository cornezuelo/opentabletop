<script lang="ts">
  import { roster } from '@open-tabletop/character-ui'
  import { fightsNeedCharacters, hasCast, partyOf, type TravelSystem } from '@open-tabletop/session'
  import { appUrl } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'

  /**
   * Said before a trip starts, when its system's fights need characters and its campaign has
   * none to take along: with a link to make one.
   */
  let { system, campaign, locale }: { system: TravelSystem; campaign?: string; locale: string } =
    $props()

  const t = translator(() => locale)
  const missing = $derived(
    fightsNeedCharacters(system) &&
      !(campaign && hasCast(roster.roster, campaign, partyOf(system))),
  )
</script>

{#if missing}
  <p class="hint">
    {t('fight.needs')}
    <a href={`${appUrl('characters')}#/new`}>{t('fight.make')}</a>
  </p>
{/if}

<style>
  .hint {
    margin: 0;
  }
</style>
