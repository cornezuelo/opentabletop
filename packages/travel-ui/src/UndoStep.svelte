<script lang="ts">
  import { isTyping, tooltip, UNDO_KEYS } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'

  /**
   * **Undo step**: the trip's last step taken back (the host keeps the steps). With `keys`,
   * Ctrl+Z does it too; a host with an undo of its own (Map, Packs) leaves them out.
   */
  let {
    locale,
    can,
    keys = false,
    onundo,
  }: { locale: string; can: boolean; keys?: boolean; onundo: () => void } = $props()

  const t = translator(() => locale)

  function onkeydown(e: KeyboardEvent) {
    if (!keys || !can || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || isTyping(e)) return
    if (e.key.toLowerCase() !== 'z') return
    onundo()
    e.preventDefault()
  }
</script>

<svelte:window {onkeydown} />

<button
  class="undo"
  use:tooltip={{ text: t('undoStep.tip'), keys: UNDO_KEYS.undo }}
  disabled={!can}
  onclick={onundo}>↶ {t('undoStep.label')}</button
>

<style>
  .undo {
    padding: 5px 8px;
    font-size: 12px;
    color: var(--text-muted);
    white-space: nowrap;
    cursor: pointer;
    background: none;
    border: 1px solid transparent;
    border-radius: 6px;
  }

  .undo:hover:not(:disabled) {
    color: var(--text);
    border-color: var(--panel-border);
  }

  .undo:disabled {
    cursor: default;
    opacity: 0.4;
  }
</style>
