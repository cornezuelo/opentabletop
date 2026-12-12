<script lang="ts">
  import { ConditionEditor } from '@open-tabletop/pack-ui'
  import { InfoTip, SuggestInput } from '@open-tabletop/ui-kit'
  import { getLocale, t } from '../../lib/i18n'
  import { momentsList, reactionIn, writeMoments } from '../../lib/systemDoc.svelte'

  /**
   * The moment written as a condition among an action's `on:` or a check's `at:`: it comes
   * once as its condition turns true. Its condition as rows, and whether it's checked for
   * each member (`for: party.members`). On a trip, it may come instead each time a value is
   * lost or gained (`lost:` / `gained:`), its condition then only while it holds. Changes write
   * the whole `on:` / `at:`, keeping its named moments.
   */
  let {
    value,
    hints,
    disabled = false,
    each = true,
    help,
    onchange,
  }: {
    /** The `on:` / `at:` as written. */
    value: unknown
    hints: Record<string, readonly string[]>
    disabled?: boolean
    /** Whether it may be checked for each member (`for: party.members`): a trip's, not the world's. */
    each?: boolean
    /** Its explanation, when it isn't a trip's. */
    help?: string
    onchange: (moments: ReturnType<typeof writeMoments>) => void
  } = $props()

  const reaction = $derived(reactionIn(value))
  const write = (next: Record<string, unknown> | undefined) =>
    onchange(writeMoments(momentsList(value), next ?? null))

  /** Without when, unless, lost nor gained, it's no moment at all. */
  const moment = (r: Record<string, unknown>) =>
    ['when', 'unless', 'lost', 'gained'].some((k) => r[k] !== undefined) ? r : undefined

  function setWhen(when: unknown) {
    const rest = { ...reaction }
    delete rest.when
    if (when !== undefined) rest.when = when
    write(moment(rest))
  }

  /** Whether it comes as a value is lost or gained, and which value. */
  const change = $derived(
    reaction?.lost !== undefined ? 'lost' : reaction?.gained !== undefined ? 'gained' : '',
  )
  const watched = $derived(String(reaction?.lost ?? reaction?.gained ?? ''))
  /** The values a system declares, by their full names, among what conditions read. */
  const values = $derived(Object.keys(hints).filter((k) => /\.values\.[^.]+$/.test(k)))

  function setChange(how: string, value: string) {
    const rest = { ...reaction }
    delete rest.lost
    delete rest.gained
    if (how) rest[how] = value.trim() || (values[0] ?? 'acting.values.health')
    write(moment(rest))
  }
  function setEach(each: boolean) {
    if (!reaction) return
    const rest = { ...reaction }
    if (each) rest.for = 'party.members'
    else delete rest.for
    write(rest)
  }
</script>

<div class="reaction">
  {#if each}
    <span class="label">{t('reaction.change')}<InfoTip text={t('reaction.changeHelp')} /></span>
    <div class="change">
      <select
        value={change}
        {disabled}
        aria-label={t('reaction.change')}
        onchange={(e) => setChange(e.currentTarget.value, watched)}
      >
        <option value="">{t('reaction.changeNone')}</option>
        <option value="lost">{t('reaction.lost')}</option>
        <option value="gained">{t('reaction.gained')}</option>
      </select>
      {#if change}
        <SuggestInput
          value={watched}
          list={values}
          {disabled}
          label={t('reaction.change')}
          placeholder="acting.values.health"
          onchange={(v) => setChange(change, v)}
        />
      {/if}
    </div>
  {/if}
  <span class="label"
    >{change ? t('reaction.whileChange') : t('reaction.when')}<InfoTip
      text={help ?? t('reaction.whenHelp')}
    /></span
  >
  <ConditionEditor
    value={reaction?.when}
    suggestions={hints}
    locale={getLocale()}
    {disabled}
    label={t('reaction.when')}
    onchange={setWhen}
  />
  {#if reaction && each}
    <label class="each">
      <input
        type="checkbox"
        checked={reaction.for === 'party.members'}
        {disabled}
        onchange={(e) => setEach(e.currentTarget.checked)}
      />
      <span>{t('reaction.each')}<InfoTip text={t('reaction.eachHelp')} /></span>
    </label>
  {/if}
</div>

<style>
  .reaction {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .label {
    font-size: 12px;
    color: var(--text-muted);
  }

  .change {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .each {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
  }
</style>
