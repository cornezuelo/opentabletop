<script lang="ts">
  import type { Campaign } from '@open-tabletop/campaign'
  import { placeUrl, roster } from '@open-tabletop/character-ui'
  import { campaignPlace, putInCampaign, travels, type TravelSystem } from '@open-tabletop/session'
  import type { CampaignPlace } from '@open-tabletop/travel-ui'
  import WhereChoice from './WhereChoice.svelte'
  import { t } from '../lib/i18n'
  import { bringPlayers, freeCharacters, playUrl, type Where } from '../lib/start'

  /**
   * What a campaign with no trip going on lacks to be played (characters, when its system has
   * a sheet for them; somewhere to play), each with how to have it, and **Play**.
   */
  let {
    campaign,
    system,
    places,
    cast,
  }: { campaign: Campaign; system: TravelSystem; places: CampaignPlace[]; cast: number } = $props()

  const place = $derived(
    places.find((p) => p.app === 'map') ?? places.find((p) => p.app !== 'scene'),
  )
  const needsCast = $derived(!!system.sheet && !cast)
  const free = $derived(freeCharacters(system))
  let name = $state('')
  let where = $state<Where>()
  const url = $derived(place ? placeUrl(place) : where ? playUrl(campaign.id, where) : undefined)

  function make() {
    bringPlayers(system, campaign, [{ name: name.trim() || t('start.unnamedPlayer', { n: 1 }) }])
    name = ''
  }
  function bring(id: string) {
    roster.set(
      putInCampaign(
        roster.roster,
        id,
        campaignPlace(campaign.id, campaign.name),
        new Date().toISOString(),
      ),
    )
  }
</script>

{#if travels(system)}
  <section class="ready">
    <h3>{t(needsCast || !place ? 'ready.missing' : 'ready.ready')}</h3>
    {#if system.sheet}
      <div class="line" class:done={!needsCast}>
        <span class="mark">{needsCast ? '' : '✓'}</span>
        <span class="what">{t(needsCast ? 'ready.noCast' : 'ready.cast', { count: cast })}</span>
        {#if needsCast}
          <input
            type="text"
            aria-label={t('new.name')}
            placeholder={t('start.unnamedPlayer', { n: 1 })}
            bind:value={name}
          />
          <button class="button" onclick={make}>{t('ready.make')}</button>
          {#if free.length}
            <select
              aria-label={t('start.fromRosterChoose')}
              value=""
              onchange={(e) => e.currentTarget.value && bring(e.currentTarget.value)}
            >
              <option value="">{t('start.fromRosterChoose')}</option>
              {#each free as e (e.character.id)}
                <option value={e.character.id}>{e.character.name || e.character.id}</option>
              {/each}
            </select>
          {/if}
        {/if}
      </div>
    {/if}
    <div class="line" class:done={!!place}>
      <span class="mark">{place ? '✓' : ''}</span>
      <span class="what"
        >{place
          ? t(place.app === 'map' ? 'ready.map' : 'ready.trip', {
              name:
                place.name || t(place.app === 'map' ? 'places.untitledMap' : 'places.untitledTrip'),
            })
          : t('ready.noPlace')}</span
      >
    </div>
    {#if !place}<WhereChoice {system} bind:where />{/if}
    {#if url}
      <p>
        <a class="button play" href={url}>{t('start.play')}</a>
        {#if needsCast}<span class="hint">{t('start.nobody')}</span>{/if}
      </p>
    {/if}
  </section>
{/if}

<style>
  .ready {
    display: flex;
    grid-column: 1 / -1;
    flex-direction: column;
    gap: 10px;
    padding: 12px 14px;
    background: var(--panel);
    border: 1px solid var(--accent);
    border-radius: 8px;
  }

  h3,
  p {
    margin: 0;
  }

  p,
  .line {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 10px;
    align-items: center;
  }

  .mark {
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    font-size: 12px;
    border: 1.5px solid var(--warning);
    border-radius: 50%;
  }

  .done {
    color: var(--text-muted);
  }

  .done .mark {
    color: var(--good);
    border-color: var(--good);
  }

  .what {
    flex: 0 1 auto;
  }

  .play {
    font-weight: 600;
    color: var(--bg);
    background: var(--accent);
  }
</style>
