<script lang="ts">
  import type { SessionState, TravelSystem } from '@open-tabletop/session'
  import type { TripAction } from '@open-tabletop/session'
  import { NightShade } from '@open-tabletop/ui-kit'
  import type { Snippet } from 'svelte'
  import { lightNow } from './light'
  import { momentHost, momentSlot } from './momentSlot.svelte'
  import TripStatus from './TripStatus.svelte'

  /**
   * Where a trip without a map is seen while it's played, as Map's map in Play is: the strip
   * with the day's bar on top, the view the host draws (Travel's way, a scene's place) in the
   * middle, darker as the light falls, and the trip's moment card at its foot (`momentSlot`):
   * what's told, an important moment, a roll or question waiting, the step's end.
   */
  let {
    system,
    session,
    startDay,
    locale,
    hexLabel,
    destinationHint,
    arrivedHint,
    scene = false,
    terrainName,
    terrainColor,
    nameOf,
    onstep,
    children,
  }: {
    system: TravelSystem
    /** The trip as it's shown (told a place at a time: `pacing.view`). */
    session: SessionState
    startDay: number
    locale: string
    hexLabel?: (hex: string) => string
    destinationHint?: string
    arrivedHint?: string
    /** A scene: a trip standing at one place (no march, way on or destination). */
    scene?: boolean
    terrainName?: (id: string) => string
    terrainColor?: (id: string) => string | undefined
    nameOf?: (id: string) => string
    /** Goes on from a pause, from the strip (when the card isn't there to). */
    onstep?: (action: TripAction) => void
    /** The view: what stands where a map would. */
    children: Snippet
  } = $props()
</script>

<div class="play-view">
  <NightShade light={lightNow(system, session)} />
  <div class="strip">
    <TripStatus
      strip
      {system}
      {session}
      {startDay}
      {locale}
      {hexLabel}
      {destinationHint}
      {arrivedHint}
      {scene}
      latest={!momentSlot.used}
      {onstep}
      {terrainName}
      {terrainColor}
      {nameOf}
    />
  </div>
  <div class="ground">{@render children()}</div>
  <div class="moment-slot" use:momentHost></div>
</div>

<style>
  /* The view's parts in a column, the strip and the card lit over the night that falls on it. */
  .play-view {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-height: 380px;
    padding: 10px 16px 16px;
    overflow: hidden;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 10px;
  }

  .strip,
  .moment-slot {
    position: relative;
    z-index: 1;
    display: flex;
    justify-content: center;
  }

  .ground {
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
  }

  .moment-slot:empty {
    display: none;
  }
</style>
