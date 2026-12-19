<script lang="ts">
  import { InfoTip, showToast, tooltip } from '@open-tabletop/ui-kit'
  import { ConditionEditor, PairEditor } from '@open-tabletop/pack-ui'
  import { contextSuggestions, setSuggestions } from '@open-tabletop/session'
  import { moveKey, renameKey, setIn } from '@open-tabletop/pack-ui/yaml'
  import type { OracleUiKey, Translate } from '../i18n'
  import { slugify } from '@open-tabletop/pack-ui'
  import { nextId, type DefinitionForm } from './doc.svelte'
  import RollModesEditor from './RollModesEditor.svelte'
  import TextField from './TextField.svelte'

  /**
   * A generator: named fields (each from a table, a generator, a deck, dice or a fixed value)
   * put together by a template that writes {{field}} where each value goes.
   */
  let { doc }: { doc: DefinitionForm } = $props()
  const t: Translate = (key, params) => doc.ui.t(key, params)
  const getLocale = () => doc.ui.locale()

  const SOURCES = ['table', 'generator', 'deck', 'roll', 'value'] as const
  type Source = (typeof SOURCES)[number]
  type RawField = Partial<Record<Source, unknown>> & {
    when?: unknown
    unless?: unknown
    context?: unknown
    each?: unknown
    as?: unknown
    shuffle?: boolean
    at?: unknown
    across?: boolean
    modeWhen?: unknown
    modeUnless?: unknown
    label?: unknown
    by?: unknown
    preset?: unknown
  }
  /** What a field may have besides its source: its conditions, what it passes on, its roll's modes. */
  const EXTRAS = [
    'when',
    'unless',
    'context',
    'each',
    'modeWhen',
    'modeUnless',
    'by',
    'preset',
  ] as const
  /** Sources whose value is a reference, suggested as it's typed. */
  const LISTED = ['table', 'generator', 'deck'] as const

  const conditionHints = $derived(contextSuggestions(doc.ui.library.registry))
  const setHints = $derived(setSuggestions(doc.ui.library.registry))
  /** Fields showing their conditions and context. */
  let open = $state<Record<string, boolean>>({})
  const hasExtras = (f: RawField) => EXTRAS.some((key) => f[key] !== undefined)

  const id = $derived(doc.def.localId)
  const fields = $derived(Object.entries((doc.raw.fields as Record<string, RawField>) ?? {}))
  const sourceOf = (f: RawField): Source => SOURCES.find((s) => f[s] !== undefined) ?? 'value'

  function rename(name: string, next: string) {
    const to = slugify(next).replaceAll('-', '_')
    if (!to || to === name) return
    if (fields.some(([n]) => n === to))
      return showToast(t('edit.fieldExists', { field: to }), 'error')
    doc.save(renameKey(doc.content, id, ['fields'], name, to))
  }

  const targetsOf = (source: Source) =>
    doc.targets.filter((x) => (source === 'deck' ? x.deck : x.kind === source))

  /** Switching the source keeps the text typed so far when it still makes sense. */
  function setSource(name: string, field: RawField, source: Source) {
    const current = field[sourceOf(field)]
    const text = typeof current === 'string' ? current : ''
    const value =
      source === 'roll'
        ? '1d6'
        : source === 'value'
          ? (current ?? 0)
          : targetsOf(source).some((x) => x.ref === text)
            ? text
            : (targetsOf(source)[0]?.ref ?? text) || name
    let out = doc.content
    for (const s of SOURCES) out = setIn(out, id, ['fields', name, s], undefined)
    for (const k of [
      'shuffle',
      'modeWhen',
      'modeUnless',
      'label',
      'by',
      'preset',
      ...(LISTED.some((s) => s === source) ? [] : ['each', 'as']),
    ])
      out = setIn(out, id, ['fields', name, k], undefined)
    doc.save(setIn(out, id, ['fields', name, source], value))
  }

  /** Numbers stay numbers for fixed values; an empty box keeps the previous value. */
  function setValue(name: string, source: Source, raw: string) {
    if (!raw.trim()) return
    const n = Number(raw)
    doc.edit(['fields', name, source], source === 'value' && Number.isFinite(n) ? n : raw.trim())
  }

  function add() {
    const name = nextId(
      fields.map(([n]) => n),
      'field',
    )
    doc.edit(['fields', name], { roll: '1d6' })
  }

  /** Appends {{name}} to the template (or its translation). */
  function insert(name: string) {
    const key = ['template']
    const current = doc.translating ? doc.overlayText(key) : String(doc.raw.template ?? '')
    const text = `${current}${current && !current.endsWith(' ') ? ' ' : ''}{{${name}}}`
    if (doc.translating) doc.translate(key, text)
    else doc.edit(key, text)
  }
</script>

<div class="generator">
  <label class="field">
    <span>{t('edit.template')}<InfoTip text={t('edit.templateHelp')} /></span>
    <TextField {doc} path={['template']} multiline />
  </label>
  {#if fields.length}
    <div class="chips">
      {#each fields as [name] (name)}
        <button use:tooltip={t('edit.insertField')} onclick={() => insert(name)}
          >{`{{${name}}}`}</button
        >
      {/each}
    </div>
  {/if}

  <h3 class="section-title">{t('edit.fields')}<InfoTip text={t('edit.fieldsHelp')} /></h3>
  <table>
    <thead>
      <tr>
        <th>{t('edit.fieldName')}</th>
        <th>{t('edit.fieldSource')}</th>
        <th class="wide">{t('edit.fieldValue')}</th>
        <th></th>
      </tr>
    </thead>
    <tbody>
      {#each fields as [name, field], i (name)}
        {@const source = sourceOf(field)}
        <tr>
          <td class="name">
            <input
              type="text"
              value={name}
              disabled={doc.translating}
              onchange={(e) => rename(name, e.currentTarget.value)}
            />
          </td>
          <td class="source">
            <select
              value={source}
              disabled={doc.translating}
              onchange={(e) => setSource(name, field, e.currentTarget.value as Source)}
            >
              {#each SOURCES as s (s)}
                <option value={s}>{t(`edit.sources.${s}` as OracleUiKey)}</option>
              {/each}
            </select>
          </td>
          <td>
            {#if doc.translating && source === 'value' && typeof field.value === 'string'}
              <!-- A fixed text is translated in the overlay's `fields`. -->
              <TextField {doc} path={['fields', name, 'value']} overlay={['fields', name]} />
            {:else}
              <input
                type="text"
                list={LISTED.some((s) => s === source) ? `gen-${source}` : undefined}
                value={String(field[source] ?? '')}
                disabled={doc.translating}
                onchange={(e) => setValue(name, source, e.currentTarget.value)}
              />
            {/if}
            {#if source === 'roll'}
              <!-- What this roll is for, shown as it's asked and beside its dice. -->
              <label class="labelled">
                <span>{t('edit.fieldLabel')}<InfoTip text={t('edit.fieldLabelHelp')} /></span>
                {#if doc.translating}
                  <TextField {doc} path={['fields', name, 'label']} overlay={['labels', name]} />
                {:else}
                  <input
                    type="text"
                    value={String(field.label ?? '')}
                    onchange={(e) =>
                      doc.edit(
                        ['fields', name, 'label'],
                        e.currentTarget.value.trim() || undefined,
                      )}
                  />
                {/if}
              </label>
            {/if}
            {#if source === 'deck'}
              <label class="shuffle">
                <input
                  type="checkbox"
                  checked={field.shuffle === true}
                  disabled={doc.translating}
                  onchange={(e) =>
                    doc.edit(['fields', name, 'shuffle'], e.currentTarget.checked || undefined)}
                />
                <span>{t('edit.fieldShuffle')}<InfoTip text={t('edit.fieldShuffleHelp')} /></span>
              </label>
              <!-- Where its card lies in a spread: a column and a row, and across the one there. -->
              <span class="lies">
                <span>{t('edit.fieldAt')}<InfoTip text={t('edit.fieldAtHelp')} /></span>
                {#each [0, 1] as axis (axis)}
                  <input
                    type="number"
                    min="0"
                    step="1"
                    aria-label={t(axis ? 'edit.fieldAtRow' : 'edit.fieldAtColumn')}
                    placeholder={t(axis ? 'edit.fieldAtRow' : 'edit.fieldAtColumn')}
                    value={(field.at as number[] | undefined)?.[axis] ?? ''}
                    disabled={doc.translating}
                    onchange={(e) => {
                      const at = [...((field.at as number[] | undefined) ?? [0, 0])]
                      if (e.currentTarget.value === '')
                        return doc.edit(['fields', name, 'at'], undefined)
                      at[axis] = Math.max(0, Math.round(Number(e.currentTarget.value)))
                      doc.edit(['fields', name, 'at'], at)
                    }}
                  />
                {/each}
                <label>
                  <input
                    type="checkbox"
                    checked={field.across === true}
                    disabled={doc.translating}
                    onchange={(e) =>
                      doc.edit(['fields', name, 'across'], e.currentTarget.checked || undefined)}
                  />
                  {t('edit.fieldAcross')}<InfoTip text={t('edit.fieldAcrossHelp')} />
                </label>
              </span>
            {/if}
            {#if !doc.translating}
              <button class="more" onclick={() => (open[name] = !(open[name] ?? hasExtras(field)))}
                >{(open[name] ?? hasExtras(field)) ? '▾' : '▸'} {t('edit.fieldMore')}</button
              >
            {/if}
            {#if (open[name] ?? hasExtras(field)) && !doc.translating}
              <div class="extras field-grid">
                {#each ['when', 'unless'] as const as key (key)}
                  <div class="extra">
                    <span>{t(`edit.${key}`)}<InfoTip text={t('edit.fieldWhenHelp')} /></span>
                    <ConditionEditor
                      value={field[key]}
                      suggestions={conditionHints}
                      locale={getLocale()}
                      label={t(`edit.${key}`)}
                      onchange={(c) => doc.edit(['fields', name, key], c)}
                    />
                  </div>
                {/each}
                {#if source === 'roll'}
                  <div class="extra wide">
                    <span>{t('edit.fieldModes')}<InfoTip text={t('edit.fieldModesHelp')} /></span>
                    <RollModesEditor {doc} path={['fields', name]} raw={field} />
                  </div>
                  <label class="extra">
                    <span>{t('edit.fieldBy')}<InfoTip text={t('edit.fieldByHelp')} /></span>
                    <input
                      type="text"
                      list="gen-by"
                      value={String(field.by ?? '')}
                      onchange={(e) =>
                        doc.edit(['fields', name, 'by'], e.currentTarget.value.trim() || undefined)}
                    />
                  </label>
                  <label class="extra">
                    <span>{t('edit.fieldPreset')}<InfoTip text={t('edit.fieldPresetHelp')} /></span>
                    <input
                      type="text"
                      list="gen-preset"
                      value={String(field.preset ?? '')}
                      onchange={(e) =>
                        doc.edit(
                          ['fields', name, 'preset'],
                          e.currentTarget.value.trim() || undefined,
                        )}
                    />
                  </label>
                {/if}
                {#if LISTED.some((s) => s === source)}
                  <label class="extra">
                    <span>{t('edit.fieldEach')}<InfoTip text={t('edit.fieldEachHelp')} /></span>
                    <input
                      type="text"
                      list="gen-each"
                      value={String(field.each ?? '')}
                      onchange={(e) => {
                        const each = e.currentTarget.value.trim() || undefined
                        doc.edit(['fields', name, 'each'], each)
                        if (!each) doc.edit(['fields', name, 'as'], undefined)
                      }}
                    />
                  </label>
                  {#if field.each !== undefined}
                    <label class="extra">
                      <span>{t('edit.fieldAs')}<InfoTip text={t('edit.fieldAsHelp')} /></span>
                      <input
                        type="text"
                        placeholder="each"
                        value={String(field.as ?? '')}
                        onchange={(e) =>
                          doc.edit(
                            ['fields', name, 'as'],
                            e.currentTarget.value.trim() || undefined,
                          )}
                      />
                    </label>
                  {/if}
                {/if}
                <div class="extra wide">
                  <span>{t('edit.fieldContext')}<InfoTip text={t('edit.fieldContextHelp')} /></span>
                  <PairEditor
                    value={field.context}
                    keys={Object.keys(setHints)}
                    values={setHints}
                    keyLabel={t('edit.contextKey')}
                    locale={getLocale()}
                    label={t('edit.fieldContext')}
                    onchange={(map) => doc.edit(['fields', name, 'context'], map)}
                  />
                </div>
              </div>
            {/if}
          </td>
          <td class="row-actions">
            <div>
              <button
                class="icon"
                aria-label={t('edit.moveUp')}
                use:tooltip={t('edit.moveUp')}
                disabled={i === 0 || doc.translating}
                onclick={() => doc.save(moveKey(doc.content, id, ['fields'], name, i - 1))}
                >↑</button
              >
              <button
                class="icon"
                aria-label={t('edit.moveDown')}
                use:tooltip={t('edit.moveDown')}
                disabled={i === fields.length - 1 || doc.translating}
                onclick={() => doc.save(moveKey(doc.content, id, ['fields'], name, i + 1))}
                >↓</button
              >
              <button
                class="icon"
                aria-label={t('edit.remove')}
                use:tooltip={t('edit.remove')}
                disabled={fields.length <= 1 || doc.translating}
                onclick={() => doc.edit(['fields', name], undefined)}>×</button
              >
            </div>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
  {#each LISTED as kind (kind)}
    <datalist id="gen-{kind}">
      {#each targetsOf(kind) as x (x.ref)}<option value={x.ref}></option>{/each}
    </datalist>
  {/each}
  <datalist id="gen-preset">
    {#each ['params.die', ...fields
        .filter(([, f]) => sourceOf(f) === 'value')
        .map(([n]) => n)] as x (x)}
      <option value={`{{${x}}}`}></option>
    {/each}
  </datalist>
  <datalist id="gen-by">
    {#each ['acting.id', ...fields
        .filter(([, f]) => sourceOf(f) === 'value')
        .map(([n]) => n)] as x (x)}
      <option value={`{{${x}}}`}></option>
    {/each}
  </datalist>
  <datalist id="gen-each">
    {#each ['party.fighters.ids', 'present.fighters.ids', 'present.ids', 'party.allies.ids'] as x (x)}
      <option value={`{{${x}}}`}></option>
    {/each}
  </datalist>
  {#if !doc.translating}
    <div class="add-row"><button onclick={add}>{t('edit.addField')}</button></div>
  {/if}
</div>

<style>
  .generator {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .chips button {
    padding: 2px 8px;
    font-family: ui-monospace, monospace;
    font-size: 12px;
    color: var(--accent);
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 10px;
    cursor: pointer;
  }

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
  }

  td {
    padding: 3px 4px;
    vertical-align: top;
  }

  td input,
  td select {
    width: 100%;
  }

  .name {
    width: 140px;
  }

  .source {
    width: 130px;
  }

  .wide {
    width: 60%;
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

  .row-actions .icon:disabled {
    opacity: 0.3;
    cursor: default;
  }

  small {
    display: block;
    color: var(--danger-text);
  }

  .shuffle {
    display: flex;
    gap: 4px;
    align-items: center;
    margin-top: 2px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .shuffle input {
    width: auto;
  }

  .more {
    margin-top: 2px;
    padding: 0;
    font-size: 12px;
    color: var(--text-muted);
    background: none;
    border: none;
    cursor: pointer;
  }

  .extras {
    margin-top: 4px;
  }

  .extras .wide {
    grid-column: 1 / -1;
  }

  .extras .extra {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .labelled {
    display: flex;
    gap: 6px;
    align-items: center;
    margin-top: 2px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .labelled input {
    flex: 1;
  }

  .lies {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin-left: 8px;
    font-size: 12px;
    color: var(--text-muted);
  }

  .lies input[type='number'] {
    width: 64px;
  }
</style>
