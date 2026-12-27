<script lang="ts">
  import { travels } from '@open-tabletop/session'
  import { momentSlot, pacing, TripStatus } from '@open-tabletop/travel-ui'
  import { getLocale, t } from '../lib/i18n/index.svelte'
  import { placeLabel } from '../lib/io/submaps'
  import { showToast } from '@open-tabletop/ui-kit'
  import {
    destinationHelp,
    playPanelShown,
    sessionOf,
    showWaitingInPanel,
    step,
  } from '../lib/play/play'
  import { oracleUi } from '../lib/play/oracle'
  import { worldFactsNow } from '../lib/play/world.svelte'
  import { terrainColor, terrainLabel } from '../lib/terrainName'
  import { activeSystem } from '../lib/play/systems'
  import { editor } from '../lib/store/editor.svelte'
  import { view } from '../lib/store/view'
  import { parseKey } from '@open-tabletop/hex'
  import { partyToken } from '@open-tabletop/map'

  /**
   * Over the map, in Play: where the trip stands and its day; what happened last and what waits
   * too while the Play panel's moment card isn't there (the panel closed).
   */
  const play = $derived(editor.play)
  /** A march told a place at a time is shown as it's told (travel-ui's `pacing`). */
  const toldSession = (s: ReturnType<typeof sessionOf>) => s && pacing.view(s)
  const session = $derived(play ? toldSession(sessionOf(play)) : null)
  const system = $derived(activeSystem())
  const coord = (key: string) => {
    void editor.grid
    return placeLabel(key)
  }

  /** Where the party stands, in the middle of the view (the strip's place, clicked). */
  function showParty() {
    const hex = partyToken(editor.map)?.hex
    if (hex) view.centerOn(parseKey(hex))
  }

  /** What the trip waits for now (a check, a step's pause): one toast when it starts, out of the panel's sight. */
  const waitingFor = $derived(
    session?.travel.pendingChecks[0]?.id ??
      (session?.travel.waiting ? `held:${session.travel.waiting.time}` : ''),
  )
  /**
   * The strip covers the map's top: fitting the map leaves room for it, and a map shown
   * whole is fitted again as the strip appears (a trip starting), so its first cells aren't
   * under it; a map zoomed into stays as it is.
   */
  function covering(strip: HTMLElement) {
    const measure = () => (view.topInset = strip.offsetTop + strip.offsetHeight + 4)
    measure()
    view.uncover()
    const observer = new ResizeObserver(measure)
    observer.observe(strip)
    return () => {
      observer.disconnect()
      view.topInset = 0
    }
  }

  let toldOf = ''
  $effect(() => {
    if (waitingFor && waitingFor !== toldOf && !playPanelShown())
      showToast(t('play.paused'), 'info', 8000)
    toldOf = waitingFor
  })
</script>

{#if editor.mode === 'play' && play?.mode === 'rules' && play.rules && session && travels(system)}
  <div class="strip" {@attach covering}>
    <TripStatus
      strip
      {system}
      {session}
      startDay={play.rules.startDay}
      locale={getLocale()}
      hexLabel={coord}
      arrivedHint={destinationHelp(true)}
      latest={!momentSlot.used}
      onstep={step}
      onshow={showWaitingInPanel}
      onplace={showParty}
      terrainName={terrainLabel}
      {terrainColor}
      nameOf={oracleUi.nameOf}
      facts={worldFactsNow()}
    />
  </div>
{/if}

<style>
  .strip {
    position: absolute;
    top: 8px;
    right: calc(28px + var(--map-covered, 0px));
    left: 28px;
    z-index: 2;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }

  .strip > :global(*) {
    pointer-events: auto;
  }
</style>
