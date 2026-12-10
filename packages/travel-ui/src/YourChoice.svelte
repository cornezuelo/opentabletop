<script lang="ts">
  import type { WantedChoice } from '@open-tabletop/oracle-engine'
  import { InfoTip, MoreMenu, StyledText } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'

  /**
   * A choice that waits for the player in the middle of a roll (a table chosen, `choose:`:
   * _How do you react?_ as a foe attacks): what came up so far (_Ghoul: A claw_), the
   * question and whose it is, and one button for each choice, its number beside it (the
   * table's `score`, worked out now). Behind **⋯**, **Choose for me** (the computer's: the
   * best number) and **Always choose for me** (the preference, for every choice after it).
   */
  let {
    choice,
    what,
    who = '',
    said = '',
    staged = false,
    locale,
    onchoose,
    oncomputer,
  }: {
    choice: WantedChoice
    /** The question: the table's name (_How do you react?_). */
    what: string
    /** Who chooses (one of the party), '' for the party. */
    who?: string
    /** What came up so far: whose turn it is and the row being played (_Ghoul: A claw_). */
    said?: string
    /** On a fight's stage: large, no frame of its own. */
    staged?: boolean
    locale: string
    /** A choice made, by its key (**Choose for me**: the computer's, `choice.best`). */
    onchoose: (key: string) => void
    /** The computer chooses this one and every one after it. */
    oncomputer?: () => void
  } = $props()

  const t = translator(() => locale)
</script>

<div class="your-choice" class:staged>
  {#if said}<p class="said">{said}</p>{/if}
  <div class="head">
    <p class="what">
      {who ? t('yourChoice.who', { who, what }) : what}<InfoTip markdown={t('yourChoice.help')} />
    </p>
    <MoreMenu label={t('yourChoice.more')}>
      <button type="button" role="menuitem" onclick={() => onchoose(choice.best)}
        >{t('yourChoice.forMe')}</button
      >
      {#if oncomputer}
        <button type="button" role="menuitem" onclick={oncomputer}
          >{t('yourChoice.computer')}</button
        >
      {/if}
    </MoreMenu>
  </div>
  <ul class="options">
    {#each choice.options as option (option.key)}
      <li>
        <button
          type="button"
          class:best={option.key === choice.best}
          onclick={() => onchoose(option.key)}
        >
          <span class="text"><StyledText text={option.text ?? option.key} /></span>
          {#if option.score !== undefined}<span class="score">{option.score}</span>{/if}
        </button>
      </li>
    {/each}
  </ul>
</div>

<style>
  .your-choice {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border: 2px solid var(--accent);
    border-radius: 8px;
  }

  .said {
    margin: 0;
    font-size: 13px;
    font-style: italic;
    color: var(--text-muted);
  }

  .head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }

  .what {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
  }

  /* One button a choice: what it does, and its number at the end, aligned. */
  .options {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .options button {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    padding: 6px 10px;
    font-size: 13px;
    text-align: left;
    color: var(--text);
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  .options button:hover {
    border-color: var(--accent);
  }

  .score {
    min-width: 2.5em;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  /* The computer's choice (the best number): its number in the accent. */
  .options button.best .score {
    color: var(--accent);
  }

  .staged {
    padding: 0;
    border: none;
  }

  .staged .what {
    font-size: 16px;
  }
</style>
