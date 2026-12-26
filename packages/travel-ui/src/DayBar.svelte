<script lang="ts">
  import type { JournalEntry } from '@open-tabletop/session'
  import { formatClock, type Calendar, type GameTime } from '@open-tabletop/time'
  import { tooltip } from '@open-tabletop/ui-kit'
  import { dayBarOf } from './dayBar'
  import { translator } from './i18n'

  /**
   * The trip's day as a bar: today and tomorrow (from last evening), light and dark as the calendar's parts of the
   * day say, a stretch for each place the trip was in (coloured as its terrain is drawn, when
   * the host says how), and a mark where the time is now.
   */
  let {
    calendar,
    journal,
    now,
    startDay,
    locale,
    hexLabel = (hex) => hex,
    terrainColor,
  }: {
    calendar: Calendar
    journal: readonly JournalEntry[]
    now: GameTime
    /** Calendar day the trip started (day 1). */
    startDay: number
    locale: string
    hexLabel?: (hex: string) => string
    /** A terrain's colour on the map (Map's palette); absent: stretches in the accent. */
    terrainColor?: (terrain: string) => string | undefined
  } = $props()

  const t = translator(() => locale)
  const bar = $derived(dayBarOf(calendar, journal, now))
  const clockAt = (time: GameTime) => formatClock(calendar.describe(time))
  const timeAt = (at: number) => bar.start + at * bar.length
  const tripDay = (day: number) => day - startDay + 1

  /** The light along the bar as a gradient from night to daylight; plain when not said. */
  const sky = $derived(
    bar.light.length
      ? `linear-gradient(90deg, ${bar.light
          .map(
            (s) =>
              `color-mix(in srgb, var(--daylight) ${Math.round(s.light * 100)}%, var(--night-sky)) ${(s.at * 100).toFixed(2)}%`,
          )
          .join(', ')})`
      : 'var(--panel-border)',
  )
</script>

<div
  class="day-bar"
  role="img"
  aria-label={t('dayBar.label', {
    day: tripDay(calendar.describe(now).day),
    clock: clockAt(now),
  })}
>
  <div class="track" style:background={sky}></div>
  <div class="stretches">
    {#each bar.stretches as s, i (i)}
      <span
        class="stretch"
        style:left={`${s.from * 100}%`}
        style:width={`${(s.to - s.from) * 100}%`}
        style:background={(s.terrain && terrainColor?.(s.terrain)) || 'var(--accent)'}
        use:tooltip={t('dayBar.stretch', {
          place: hexLabel(s.place),
          from: clockAt(timeAt(s.from)),
          to: clockAt(timeAt(s.to)),
        })}
      ></span>
    {/each}
  </div>
  <div class="now" style:left={`${bar.now * 100}%`}><span>{clockAt(now)}</span></div>
  <div class="ticks" aria-hidden="true">
    {#each bar.days as d (d.day)}
      <span class="day" style:left={`${d.at * 100}%`}
        >{t('dayBar.day', { day: tripDay(d.day) })}</span
      >
    {/each}
    <!-- Not at the very start, where a label would be cut by the edge; with little room, only
         midday's (the others are minor). -->
    {#each bar.hours.filter((h) => h.at > 0) as h (h.at)}
      <span class:minor={h.minuteOfDay !== 12 * 60} style:left={`${h.at * 100}%`}
        >{formatClock({ hour: Math.floor(h.minuteOfDay / 60), minute: h.minuteOfDay % 60 })}</span
      >
    {/each}
  </div>
</div>

<style>
  .day-bar {
    position: relative;
    container-type: inline-size;
    flex: none;
    width: 100%;
    min-width: 260px;
    height: 36px;
  }

  .track,
  .stretches {
    position: absolute;
    top: 12px;
    right: 0;
    left: 0;
    height: 9px;
    border-radius: 5px;
  }

  .track {
    opacity: 0.85;
  }

  .stretches {
    overflow: hidden;
  }

  .stretch {
    position: absolute;
    top: 0;
    height: 100%;
    border-right: 2px solid var(--panel);
    transition: width 0.6s ease;
  }

  .now {
    position: absolute;
    top: 9px;
    width: 2px;
    height: 16px;
    background: var(--accent);
    transition: left 0.6s ease;
  }

  .now span {
    position: absolute;
    top: -10px;
    left: 50%;
    font-size: 11px;
    font-weight: 700;
    line-height: 1;
    color: var(--accent);
    white-space: nowrap;
    transform: translateX(-50%);
  }

  .ticks {
    position: absolute;
    top: 23px;
    right: 0;
    left: 0;
    font-size: 10.5px;
    color: var(--text-muted);
  }

  .ticks span {
    position: absolute;
    transform: translateX(-50%);
  }

  .ticks span.day {
    font-weight: 700;
    color: var(--text);
    transform: none;
  }

  /* A narrow bar (a phone) keeps the days and midday: every six hours would run together. */
  @container (max-width: 480px) {
    .ticks span.minor {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .stretch,
    .now {
      transition: none;
    }
  }
</style>
