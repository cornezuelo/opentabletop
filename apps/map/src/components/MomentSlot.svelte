<script lang="ts">
  import { momentHost } from '@open-tabletop/travel-ui'

  /**
   * The foot of the map in Play, kept for the trip's moment card (travel-ui's `momentSlot`):
   * what's told, the important moment, a roll or question waiting, the step's end, where the
   * eye is while the party moves.
   */
</script>

<div class="moment-slot" use:momentHost></div>

<style>
  .moment-slot {
    position: absolute;
    right: calc(28px + var(--map-covered, 0px));
    bottom: 20px;
    left: 28px;
    z-index: 2;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }
</style>
