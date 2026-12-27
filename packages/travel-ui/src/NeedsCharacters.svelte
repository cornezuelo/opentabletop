<script lang="ts">
  import { roster } from '@open-tabletop/character-ui'
  import { fightsNeedCharacters, hasCast, partyOf, type TravelSystem } from '@open-tabletop/session'
  import { appUrl } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'

  /**
   * Said before a trip starts, when its system's fights need characters and it would start
   * with none: none brought already (`bringing`: a map's last party goes on to its next
   * trip) and none in its campaign to take along. With a button to make one.
   */
  let {
    system,
    campaign,
    bringing = 0,
    locale,
  }: { system: TravelSystem; campaign?: string; bringing?: number; locale: string } = $props()

  const t = translator(() => locale)
  const missing = $derived(
    fightsNeedCharacters(system) &&
      !bringing &&
      !(campaign && hasCast(roster.roster, campaign, partyOf(system))),
  )
</script>

{#if missing}
  <div class="needs">
    <p class="hint">{t('fight.needs')}</p>
    <a class="button" href={`${appUrl('characters')}#/new`}>{t('fight.make')}</a>
  </div>
{/if}

<style>
  .needs {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
    align-items: center;
  }

  .hint {
    flex: 1 1 200px;
    margin: 0;
  }
</style>
