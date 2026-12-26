<script lang="ts">
  import type { SessionState } from '@open-tabletop/session'
  import { tooltip } from '@open-tabletop/ui-kit'
  import BeatView from './BeatView.svelte'
  import { beatsSeen } from './beatsSeen.svelte'
  import { translator } from './i18n'
  import type { JournalContext } from './journal'
  import { stepEndOf } from './stepEnd'

  /**
   * The end of the last step, summed up (`stepEndOf`): what it was, its story, everything it
   * changed and, folded, why; until it's put away or the next step is taken. What can be done
   * next is the panel's buttons; when the one that stands out can't be pressed, why (`stuck`).
   */
  let {
    session,
    context,
    locale,
    stuck = '',
  }: {
    session: SessionState
    context: JournalContext
    locale: string
    /** Why the panel's main button can't be pressed now, in words, with its name. */
    stuck?: string
  } = $props()

  const t = translator(() => locale)
  const told = $derived.by(() => {
    const end = stepEndOf(session, context)
    return end && !beatsSeen.isEndSeen(session, end.first) ? end : undefined
  })
</script>

{#if told}
  <section class="step-end" aria-label={t('stepEnd.label')} role="status">
    <p class="overline">{t('stepEnd.label')}</p>
    <BeatView {told} {locale} big />
    <div class="buttons">
      <span class="hint" class:stuck>{stuck || t('stepEnd.next')}</span>
      <button
        class="close"
        aria-label={t('beats.putAway')}
        use:tooltip={t('beats.putAway')}
        onclick={() => beatsSeen.putEndAway(session, told.first)}>×</button
      >
    </div>
  </section>
{/if}

<style>
  .step-end {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .overline {
    margin: 0;
    color: var(--accent);
  }

  /* What stops the main button, said where the eye is. */
  .hint.stuck {
    color: var(--warning-text);
  }

  .buttons {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: flex-end;
  }

  .hint {
    font-size: 12px;
    color: var(--text-muted);
  }

  .close {
    padding: 0 8px;
    font-size: 16px;
    color: var(--text-muted);
    background: none;
    border: none;
    cursor: pointer;
  }

  .close:hover {
    color: var(--accent);
  }
</style>
