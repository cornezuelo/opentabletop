<script lang="ts">
  import { seasonsFor, systemName, type Season, type TravelSystem } from '@open-tabletop/session'
  import { InfoTip, Select, tooltip } from '@open-tabletop/ui-kit'
  import { idText, translator } from './i18n'

  /** Choose the travel system and starting season, and start a new trip, on one line. */
  let {
    systems,
    system,
    locale,
    season = $bindable('spring'),
    onrestart,
    startNote,
    systemNote,
    primary = false,
    startLabel,
  }: {
    systems: TravelSystem[]
    /** Id of the current system. */
    system: string
    locale: string
    season?: Season
    onrestart: (system: string, season: Season) => void
    /** When the host decides when trips start (no season to choose): said in the help. */
    startNote?: string
    /**
     * Where the host chooses the system, shown instead of a choice (Map: the
     * map's): said in the help.
     */
    systemNote?: string
    /** No trip yet: **New trip** is the thing to do, and looks it. */
    primary?: boolean
    /** The button's words where it starts the first trip (_Start a trip_); absent: **New trip**. */
    startLabel?: string
  } = $props()

  const t = translator(() => locale)
  const current = $derived(systems.find((s) => s.id === system))
  /** The seasons of the system's calendar (spring… by default). */
  const seasons = $derived(current ? seasonsFor(current) : [])
  // A season the system's calendar doesn't have becomes its first one.
  $effect(() => {
    if (seasons.length && !seasons.includes(season)) season = seasons[0]
  })
  /** What the system is and what its trips roll; where it's chosen and when trips start. */
  const help = $derived(
    [
      systemNote,
      !current?.rules.checks?.length
        ? t('noChecks')
        : Object.keys(current.bindings?.on ?? {}).length
          ? t('withTables')
          : t('noBindings'),
      startNote,
    ]
      .filter(Boolean)
      .join('\n\n'),
  )
</script>

<!-- One line: the system (chosen here, or the host's), the season, New trip; what they
     mean in the system's help. -->
<div class="setup">
  <span class="lead">{t('system')}<InfoTip markdown={help} /></span>
  {#if systemNote}
    <strong class="name">{current ? systemName(current, locale) : system}</strong>
  {:else}
    <Select
      label={t('system')}
      value={system}
      options={systems.map((s) => ({ value: s.id, label: systemName(s, locale) }))}
      onchange={(id) => onrestart(id, season)}
    />
  {/if}
  {#if !startNote}
    <Select
      label={t('startSeason')}
      value={season}
      options={seasons.map((s) => ({ value: s, label: idText(t, `seasons.${s}`, s) }))}
      onchange={(s) => (season = s)}
    />
  {/if}
  <button class:primary use:tooltip={t('tips.newTrip')} onclick={() => onrestart(system, season)}
    >{startLabel ?? t('newTrip')}</button
  >
</div>

<style>
  .setup {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    font-size: 12px;
  }

  .lead {
    color: var(--text-muted);
  }

  .name {
    font-weight: 600;
  }

  button {
    margin-left: auto;
    padding: 5px 8px;
    font-size: 12px;
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  button.primary {
    font-weight: 600;
    color: var(--bg);
    background: var(--accent);
    border-color: var(--accent);
  }
</style>
