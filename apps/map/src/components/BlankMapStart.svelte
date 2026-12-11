<script lang="ts">
  import { t } from '../lib/i18n/index.svelte'
  import { emptyMap, prepareMap } from '../lib/io/actions.svelte'
  import { startMapsOf } from '../lib/io/examples'
  import { blankMap, startOnBlankMap } from '../lib/play/play'
  import { mapSystem } from '../lib/play/systems'
  import { editor } from '../lib/store/editor.svelte'

  /**
   * Over a map that has nothing yet, in Play: one discovered by playing says what it is, and
   * how to start; an empty one of a system played on a map of its own, how to have that.
   */
  const blank = $derived.by(() => {
    void editor.revision
    return editor.mode === 'play' && blankMap()
  })
  const discovered = $derived(blank && !!editor.play?.discover?.on)
  /** The map left as it is, by its id. */
  let left = $state('')
  const prepared = $derived.by(() => {
    void editor.revision
    void editor.setup
    if (!blank || discovered || left === editor.map.meta.id || !emptyMap()) return []
    return startMapsOf(mapSystem())
  })
</script>

{#if discovered}
  <div class="start">
    <h3>{t('play.blankTitle')}</h3>
    <p class="hint">{t('play.blankHelp')}</p>
    <button class="button primary" onclick={startOnBlankMap}>{t('play.blankStart')}</button>
  </div>
{:else if prepared.length}
  <div class="start">
    <h3>{t('newMap.ownTitle')}</h3>
    <p class="hint">{t('newMap.ownHelp')}</p>
    {#each prepared as map, i (map.path)}
      <button class="button" class:primary={!i} onclick={() => prepareMap(map)}
        >{t('newMap.prepareAs', { map: map.name })}</button
      >
    {/each}
    <button class="button" onclick={() => (left = editor.map.meta.id)}
      >{t('newMap.leaveBlank')}</button
    >
  </div>
{/if}

<style>
  .start {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    max-width: 360px;
    padding: 20px 24px;
    text-align: center;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 8px;
  }
</style>
