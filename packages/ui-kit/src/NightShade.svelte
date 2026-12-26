<script lang="ts">
  /**
   * A view (a map, a way) drawn darker as the light falls: a layer over it, letting the
   * pointer through, as dark as `light` says (1 daylight: nothing; 0 pitch dark: the darkest,
   * still readable). Its parent must be positioned; what's drawn over the view after it (a
   * strip, cards) stays lit.
   */
  let { light = 1 }: { light?: number } = $props()

  /** The darkest it gets, at no light at all: the map still shows under it. */
  const DARKEST = 0.75
  const darkness = $derived((1 - Math.min(1, Math.max(0, light))) * DARKEST)
</script>

<div class="night-shade" aria-hidden="true" style:opacity={darkness}></div>

<style>
  .night-shade {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: var(--night);
    mix-blend-mode: multiply;
    transition: opacity 1.2s ease;
  }

  @media (prefers-reduced-motion: reduce) {
    .night-shade {
      transition: none;
    }
  }
</style>
