<script lang="ts">
  import { InfoTip, tooltip } from '@open-tabletop/ui-kit'
  import { contextSuggestions, effectSuggestions, setSuggestions } from '@open-tabletop/session'
  import { ConditionEditor, PairEditor } from '@open-tabletop/pack-ui'
  import { insertIn, moveIn, removeIn, setIn } from '@open-tabletop/pack-ui/yaml'
  import type { Translate } from '../i18n'
  import { getAt, nextId, type DefinitionForm, type Path } from './doc.svelte'
  import RefPicker from './RefPicker.svelte'

  interface RawEntry {
    id?: string
    range?: string | number
    weight?: number
    result?: string
    table?: string
    generator?: string
    when?: unknown
    unless?: unknown
    set?: unknown
    once?: boolean
    pause?: boolean
    notable?: boolean
    effects?: unknown
    maxOccurrences?: number
    again?: number | { times: number; repeats?: boolean }
  }

  /** How many more times a row rolls its own list (`again:`), and whether rows may repeat. */
  const againTimes = (e: RawEntry) => (typeof e.again === 'object' ? e.again.times : e.again)
  const againRepeats = (e: RawEntry) => typeof e.again === 'object' && e.again.repeats === true
  const writeAgain = (times: number | undefined, repeats: boolean) =>
    times === undefined ? undefined : repeats ? { times, repeats: true } : times

  /**
   * A list of entries (a table's, or one oracle variant's). With dice they have ranges;
   * without, weights. `rollPath` is where "Number 1–N" writes the matching dice.
   */
  let { doc, path, rollPath }: { doc: DefinitionForm; path: Path; rollPath: Path } = $props()
  const t: Translate = (key, params) => doc.ui.t(key, params)
  const getLocale = () => doc.ui.locale()

  const id = $derived(doc.def.localId)
  const entries = $derived((getAt(doc.raw, path) as RawEntry[] | undefined) ?? [])
  const roll = $derived(getAt(doc.raw, rollPath) ?? doc.raw.roll)
  const hasRoll = $derived(typeof roll === 'string' && roll.trim() !== '')
  const missingIds = $derived(entries.some((e) => !e.id))

  /** Columns sized to what they hold (in characters); the text column takes the rest. */
  const fit = (values: unknown[], min: number, max: number) =>
    `${Math.min(max, Math.max(min, ...values.map((v) => String(v ?? '').length))) + 3}ch`
  const widths = $derived.by(() => {
    const refs = entries.map((e) => e.table ?? e.generator)
    return {
      id: fit(
        entries.map((e) => e.id),
        3,
        20,
      ),
      num: fit(
        entries.map((e) => (hasRoll ? e.range : e.weight)),
        2,
        8,
      ),
      then: refs.some(Boolean) ? `calc(100px + ${fit(refs, 6, 26)})` : '110px',
    }
  })

  const edit = (i: number, key: string, value: unknown) => doc.edit([...path, i, key], value)
  const asRange = (v: string) => (/^\s*-?\d+\s*$/.test(v) ? Number(v) : v.trim())

  function setTarget(i: number, kind: 'table' | 'generator' | '', target: string) {
    let text = setIn(doc.content, id, [...path, i, 'table'], undefined)
    text = setIn(text, id, [...path, i, 'generator'], undefined)
    if (kind && target) text = setIn(text, id, [...path, i, kind], target)
    doc.save(text)
  }

  function add(at = entries.length) {
    // New entries get an id when the others have them, so they can be translated.
    const ids = entries.some((e) => e.id) ? { id: nextId(entries.map((e) => e.id)) } : {}
    const next = hasRoll
      ? { ...ids, range: entries.length + 1, result: '' }
      : { ...ids, result: '' }
    doc.save(insertIn(doc.content, id, path, at, next))
  }

  function duplicate(i: number) {
    const copy: RawEntry = { ...entries[i] }
    if (copy.id) copy.id = nextId(entries.map((e) => e.id))
    doc.save(insertIn(doc.content, id, path, i + 1, copy))
  }

  function renumber() {
    let text = doc.content
    entries.forEach((e, i) => {
      text = setIn(text, id, [...path, i, 'range'], i + 1)
      if (e.weight !== undefined) text = setIn(text, id, [...path, i, 'weight'], undefined)
    })
    doc.save(setIn(text, id, rollPath, `1d${entries.length}`))
  }

  function assignIds() {
    const used: (string | undefined)[] = entries.map((e) => e.id)
    let text = doc.content
    entries.forEach((e, i) => {
      if (e.id) return
      const next = nextId(used)
      used.push(next)
      text = setIn(text, id, [...path, i, 'id'], next)
    })
    doc.save(text)
  }

  const advanced = (e: RawEntry) =>
    e.when !== undefined ||
    e.unless !== undefined ||
    e.set !== undefined ||
    e.effects !== undefined ||
    e.once ||
    e.pause ||
    e.notable !== undefined ||
    e.maxOccurrences !== undefined ||
    e.again !== undefined

  /** What conditions can read and entries can set, from every loaded pack. */
  const conditionHints = $derived(contextSuggestions(doc.ui.library.registry))
  const setHints = $derived(setSuggestions(doc.ui.library.registry))
  const effectHints = $derived(effectSuggestions(doc.ui.library.registry))

  /** Rows showing their conditions, values and limits. */
  let open = $state<Record<number, boolean>>({})
</script>

{#if doc.translating && missingIds}
  <div class="warn">
    {t('edit.needsIds')}
    <button class="link" onclick={assignIds}>{t('edit.assignIds')}</button>
  </div>
{/if}

<table style:--id-w={widths.id} style:--num-w={widths.num} style:--then-w={widths.then}>
  <thead>
    <tr>
      <th>{t('edit.id')}<InfoTip text={t('edit.idHelp')} /></th>
      {#if hasRoll}
        <th>{t('edit.range')}<InfoTip text={t('edit.rangeHelp')} /></th>
      {:else}
        <th>{t('edit.weight')}<InfoTip text={t('edit.weightHelp')} /></th>
      {/if}
      <th class="wide">{t('edit.result')}<InfoTip text={t('edit.resultHelp')} /></th>
      <th>{t('edit.then')}<InfoTip text={t('edit.thenHelp')} /></th>
      <th></th>
    </tr>
  </thead>
  <tbody>
    {#each entries as entry, i (i)}
      <tr>
        <td class="id">
          <input
            type="text"
            value={entry.id ?? ''}
            disabled={doc.translating}
            onchange={(e) => edit(i, 'id', e.currentTarget.value.trim())}
          />
        </td>
        <td class="num">
          {#if hasRoll}
            <input
              type="text"
              value={entry.range ?? ''}
              disabled={doc.translating}
              onchange={(e) => edit(i, 'range', asRange(e.currentTarget.value))}
            />
          {:else}
            <input
              type="number"
              min="0"
              step="any"
              value={entry.weight ?? ''}
              placeholder="1"
              disabled={doc.translating}
              onchange={(e) =>
                edit(
                  i,
                  'weight',
                  e.currentTarget.value ? Number(e.currentTarget.value) : undefined,
                )}
            />
          {/if}
        </td>
        <td>
          {#if doc.translating}
            <input
              type="text"
              disabled={!entry.id}
              placeholder={entry.result ?? ''}
              value={entry.id ? doc.overlayText(['entries', entry.id]) : ''}
              onchange={(e) => doc.translate(['entries', entry.id!], e.currentTarget.value)}
            />
          {:else}
            <input
              type="text"
              value={entry.result ?? ''}
              onchange={(e) => edit(i, 'result', e.currentTarget.value)}
            />
          {/if}
          {#if advanced(entry) && !open[i]}
            <small>{t('edit.advanced')}</small>
          {/if}
        </td>
        <td class="then">
          <RefPicker
            {doc}
            table={entry.table}
            generator={entry.generator}
            disabled={doc.translating}
            onchange={(kind, target) => setTarget(i, kind, target)}
          />
        </td>
        <td class="row-actions">
          <div>
            <button
              class="icon"
              class:on={open[i]}
              aria-label={t('edit.more')}
              aria-expanded={!!open[i]}
              use:tooltip={t('edit.more')}
              disabled={doc.translating}
              onclick={() => (open = { ...open, [i]: !open[i] })}>⋯</button
            >
            <button
              class="icon"
              aria-label={t('edit.moveUp')}
              use:tooltip={t('edit.moveUp')}
              disabled={i === 0 || doc.translating}
              onclick={() => doc.save(moveIn(doc.content, id, path, i, i - 1))}>↑</button
            >
            <button
              class="icon"
              aria-label={t('edit.moveDown')}
              use:tooltip={t('edit.moveDown')}
              disabled={i === entries.length - 1 || doc.translating}
              onclick={() => doc.save(moveIn(doc.content, id, path, i, i + 1))}>↓</button
            >
            <button
              class="icon"
              aria-label={t('edit.duplicateRow')}
              use:tooltip={t('edit.duplicateRow')}
              disabled={doc.translating}
              onclick={() => duplicate(i)}>⧉</button
            >
            <button
              class="icon"
              aria-label={t('edit.remove')}
              use:tooltip={t('edit.remove')}
              disabled={entries.length <= 1 || doc.translating}
              onclick={() => doc.save(removeIn(doc.content, id, path, i))}>×</button
            >
          </div>
        </td>
      </tr>
      {#if open[i] && !doc.translating}
        <tr class="more">
          <td colspan="5">
            <div class="more-grid field-grid">
              <div class="field">
                <span>{t('edit.when')}<InfoTip text={t('edit.whenHelp')} /></span>
                <ConditionEditor
                  value={entry.when}
                  suggestions={conditionHints}
                  locale={getLocale()}
                  label={t('edit.when')}
                  onchange={(c) => edit(i, 'when', c)}
                />
              </div>
              <div class="field">
                <span>{t('edit.unless')}<InfoTip text={t('edit.whenHelp')} /></span>
                <ConditionEditor
                  value={entry.unless}
                  suggestions={conditionHints}
                  locale={getLocale()}
                  label={t('edit.unless')}
                  onchange={(c) => edit(i, 'unless', c)}
                />
              </div>
              <div class="field">
                <span>{t('edit.set')}<InfoTip text={t('edit.setHelp')} /></span>
                <PairEditor
                  value={entry.set}
                  keys={Object.keys(setHints)}
                  values={setHints}
                  keyLabel={t('edit.setKey')}
                  locale={getLocale()}
                  label={t('edit.set')}
                  onchange={(map) => edit(i, 'set', map)}
                />
              </div>
              <div class="field">
                <span>{t('edit.effects')}<InfoTip text={t('edit.effectsHelp')} /></span>
                <PairEditor
                  value={entry.effects}
                  keys={Object.keys(effectHints)}
                  values={effectHints}
                  keyLabel={t('edit.effectsKey')}
                  locale={getLocale()}
                  label={t('edit.effects')}
                  onchange={(map) => edit(i, 'effects', map)}
                />
              </div>
              <label class="inline">
                <input
                  type="checkbox"
                  checked={entry.once === true}
                  onchange={(e) => {
                    const on = e.currentTarget.checked
                    let text = setIn(doc.content, id, [...path, i, 'once'], on || undefined)
                    if (on) text = setIn(text, id, [...path, i, 'maxOccurrences'], undefined)
                    doc.save(text)
                  }}
                />
                {t('edit.once')}<InfoTip text={t('edit.onceHelp')} />
              </label>
              <label class="inline">
                <input
                  type="checkbox"
                  checked={entry.pause === true}
                  onchange={(e) => edit(i, 'pause', e.currentTarget.checked || undefined)}
                />
                {t('edit.pause')}<InfoTip text={t('edit.pauseHelp')} />
              </label>
              <label class="inline">
                {t('edit.notable')}<InfoTip text={t('edit.notableHelp')} />
                <select
                  value={entry.notable === undefined ? '' : String(entry.notable)}
                  onchange={(e) =>
                    edit(
                      i,
                      'notable',
                      e.currentTarget.value === '' ? undefined : e.currentTarget.value === 'true',
                    )}
                >
                  <option value="">{t('edit.notableKind')}</option>
                  <option value="true">{t('edit.notableYes')}</option>
                  <option value="false">{t('edit.notableNo')}</option>
                </select>
              </label>
              <label class="inline">
                {t('edit.maxOccurrences')}<InfoTip text={t('edit.maxOccurrencesHelp')} />
                <input
                  class="max"
                  type="number"
                  min="1"
                  step="1"
                  value={entry.maxOccurrences ?? ''}
                  disabled={entry.once === true}
                  onchange={(e) => {
                    const n = Math.floor(Number(e.currentTarget.value))
                    edit(i, 'maxOccurrences', n >= 1 ? n : undefined)
                  }}
                />
              </label>
              <label class="inline">
                {t('edit.again')}<InfoTip text={t('edit.againHelp')} />
                <input
                  class="max"
                  type="number"
                  min="1"
                  step="1"
                  value={againTimes(entry) ?? ''}
                  disabled={!!(entry.table || entry.generator)}
                  onchange={(e) => {
                    const n = Math.floor(Number(e.currentTarget.value))
                    edit(i, 'again', writeAgain(n >= 1 ? n : undefined, againRepeats(entry)))
                  }}
                />
              </label>
              <label class="inline">
                <input
                  type="checkbox"
                  checked={againRepeats(entry)}
                  disabled={againTimes(entry) === undefined}
                  onchange={(e) =>
                    edit(i, 'again', writeAgain(againTimes(entry), e.currentTarget.checked))}
                />
                {t('edit.againRepeats')}<InfoTip text={t('edit.againRepeatsHelp')} />
              </label>
            </div>
          </td>
        </tr>
      {/if}
    {/each}
  </tbody>
</table>

{#if !doc.translating}
  <div class="bottom">
    <button onclick={() => add()}>{t('edit.addEntry')}</button>
    <button use:tooltip={t('edit.renumberHelp')} onclick={renumber}
      >{t('edit.renumber', { count: entries.length })}</button
    >
  </div>
{/if}

<style>
  table {
    width: 100%;
    border-collapse: collapse;
  }

  th {
    padding: 4px;
    font-size: 12px;
    font-weight: normal;
    color: var(--text-muted);
    text-align: left;
    white-space: nowrap;
  }

  td {
    padding: 3px 4px;
    vertical-align: top;
  }

  td input {
    width: 100%;
  }

  .wide {
    width: 100%;
  }

  .id {
    width: var(--id-w);
    min-width: var(--id-w);
  }

  .num {
    width: var(--num-w);
    min-width: var(--num-w);
  }

  .then {
    width: var(--then-w);
    min-width: var(--then-w);
  }

  .row-actions {
    width: 1%;
  }

  .row-actions div {
    display: flex;
    gap: 2px;
  }

  .row-actions .icon {
    width: 24px;
    height: 28px;
  }

  .row-actions .icon.on {
    color: var(--accent);
  }

  tr.more td {
    padding: 2px 4px 10px;
  }

  /* Two columns, as Packs' cards: Only if · Unless, Sets · Changes, then the limits. */
  .more-grid {
    padding: 8px;
    background: rgb(255 255 255 / 0.03);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
  }

  .more-grid .field {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  .more-grid label {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .more-grid label.inline {
    flex-direction: row;
    gap: 6px;
    align-items: center;
  }

  .more-grid input[type='checkbox'] {
    width: auto;
  }

  .more-grid .max {
    width: 70px;
  }

  .row-actions .icon:disabled {
    opacity: 0.3;
    cursor: default;
  }

  small {
    font-size: 11px;
    color: var(--warning-text);
  }

  .warn {
    font-size: 13px;
    color: var(--warning-text);
  }

  .bottom {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .bottom button {
    padding: 6px 12px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }
</style>
