<script lang="ts">
  import { travels } from '@open-tabletop/session'
  import { lightNow, pacing } from '@open-tabletop/travel-ui'
  import { NightShade } from '@open-tabletop/ui-kit'
  import { sessionOf } from '../lib/play/play'
  import { activeSystem } from '../lib/play/systems'
  import { editor } from '../lib/store/editor.svelte'

  /**
   * In Play, the map darkens as the light falls where the trip stands (its system's calendar,
   * each part of the day's `light`), at the time told (a march told a place at a time).
   */
  const play = $derived(editor.play)
  const system = $derived(activeSystem())
  const session = $derived.by(() => {
    const s = play ? sessionOf(play) : null
    return s && pacing.view(s)
  })
  const playing = $derived(
    editor.mode === 'play' && play?.mode === 'rules' && !!session && travels(system),
  )
</script>

<!-- Kept while playing, so dusk falls and dawn breaks gradually. -->
{#if playing && session}<NightShade light={lightNow(system, session)} />{/if}
