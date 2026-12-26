<script lang="ts">
  import type { SessionState, TravelSystem } from '@open-tabletop/session'
  import { translator } from './i18n'
  import { connectionName, paletteColor, terrainName } from './terrains'
  import { wayCells, type WayHex } from './way'

  /**
   * A trip without a map drawn where a map would be: its cells in a row, each in its terrain's
   * colour with its tags, the roads and rivers between them, the way walked lit, the route
   * still ahead dashed, and the party's token where it stands (as told, a place at a time).
   * The row follows the token when it's wider than the room.
   */
  let {
    way,
    session,
    system,
    locale,
    terrainColor = paletteColor,
  }: {
    way: readonly WayHex[]
    /** The trip as it's shown (told a place at a time: `pacing.view`). */
    session: SessionState
    system: TravelSystem
    locale: string
    /** A terrain's colour; absent: Map's palettes', else the panel's border. */
    terrainColor?: (terrain: string) => string | undefined
  } = $props()

  const t = translator(() => locale)
  const drawn = $derived(wayCells(way, session.travel))
  const here = $derived(Number(session.travel.location))

  let row = $state<HTMLElement>()
  // The token kept in sight: the row scrolled so the party's cell is in the middle.
  $effect(() => {
    const cell = row?.querySelector<HTMLElement>(`[data-cell="${here}"]`)
    if (!row || !cell) return
    const left = cell.offsetLeft + cell.offsetWidth / 2 - row.clientWidth / 2
    row.scrollTo({ left: Math.max(0, left), behavior: 'smooth' })
  })

  /** How the leg after a cell is drawn: walked, the party on it, ahead on the route, or not. */
  const legOf = (i: number) => {
    const next = drawn.cells[i + 1]
    if (!next) return undefined
    if (drawn.towards === i + 1 && i === here) return 'going'
    if (next.state === 'passed' || next.state === 'here') return 'walked'
    if (next.state === 'ahead') return 'ahead'
    return 'off'
  }
</script>

<div
  class="way-line"
  bind:this={row}
  role="img"
  aria-label={t('play.wayLine', { n: here + 1, count: way.length })}
>
  <ol>
    {#each drawn.cells as cell (cell.i)}
      {@const leg = legOf(cell.i)}
      <li class={cell.state} data-cell={cell.i}>
        {#if leg}
          <span class="leg {leg}" aria-hidden="true"></span>
          {#if cell.connections.length}
            <span class="kinds"
              >{cell.connections
                .map((k) => connectionName(t, k, { system, locale }))
                .join(' · ')}</span
            >
          {/if}
        {/if}
        <span
          class="tile"
          style:--terrain={terrainColor(cell.terrain) ?? 'var(--panel-border)'}
          aria-hidden="true"
        >
          {#if cell.state === 'here'}
            <svg class="token" viewBox="0 0 24 24"
              ><circle cx="12" cy="12" r="9" /><path d="M8 16l4-9 4 9" /></svg
            >
          {/if}
        </span>
        <span class="n">{t('play.hex', { n: cell.i + 1 })}</span>
        <span class="terrain">{terrainName(t, cell.terrain, { system, locale })}</span>
        {#if cell.tags.length}<span class="tags">{cell.tags.join(', ')}</span>{/if}
      </li>
    {/each}
  </ol>
</div>

<style>
  .way-line {
    overflow-x: auto;
    scrollbar-width: thin;
  }

  ol {
    display: flex;
    min-width: 100%;
    padding: 8px 0 4px;
    margin: 0;
    list-style: none;
  }

  li {
    position: relative;
    display: flex;
    flex: 1 0 104px;
    flex-direction: column;
    gap: 4px;
    align-items: center;
    text-align: center;
  }

  /* The leg to the next cell, from this tile's centre to the next one's: dashed ahead. */
  .leg {
    --ahead: color-mix(in srgb, var(--accent) 55%, var(--panel-border));
    --dashes: repeating-linear-gradient(90deg, var(--dash) 0 8px, transparent 8px 14px);
    --dash: var(--panel-border);

    position: absolute;
    top: 27px;
    left: 50%;
    width: 100%;
    height: 3px;
    background: var(--dashes);
  }

  .leg.walked {
    background: var(--accent);
  }

  .leg.ahead {
    --dash: var(--ahead);
  }

  /* On its way to the next cell: half walked, the rest ahead. */
  .leg.going {
    --dash: var(--ahead);

    background: linear-gradient(90deg, var(--accent) 50%, transparent 50%), var(--dashes);
  }

  .kinds {
    position: absolute;
    top: 8px;
    left: 100%;
    font-size: 11px;
    color: var(--text-muted);
    white-space: nowrap;
    transform: translateX(-50%);
  }

  .tile {
    position: relative;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    background: var(--terrain);
    border: 2px solid transparent;
    border-radius: 14px;
  }

  .passed .tile {
    opacity: 0.6;
  }

  .off .tile {
    opacity: 0.8;
  }

  .here .tile {
    border-color: var(--accent);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 25%, transparent);
  }

  .token {
    width: 30px;
    height: 30px;
    fill: var(--bg);
    stroke: var(--accent);
    stroke-width: 2;
  }

  .n {
    font-size: 11px;
    color: var(--text-muted);
  }

  .terrain {
    font-size: 13px;
    font-weight: 600;
  }

  .here .terrain {
    color: var(--accent);
  }

  .tags {
    max-width: 96px;
    font-size: 11px;
    color: var(--accent);
  }
</style>
