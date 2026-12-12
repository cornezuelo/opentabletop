<script lang="ts">
  import type { Compiled } from '@open-tabletop/oracle-engine'
  import { InfoTip, SuggestInput, TagInput } from '@open-tabletop/ui-kit'
  import { contextSuggestions } from '@open-tabletop/session'
  import type { Translate } from '../i18n'
  import type { OracleUi } from '../ui'
  import { definitionForm } from './doc.svelte'
  import DeckEditor from './DeckEditor.svelte'
  import EntriesEditor from './EntriesEditor.svelte'
  import GeneratorEditor from './GeneratorEditor.svelte'
  import OracleEditor from './OracleEditor.svelte'
  import RollModesEditor from './RollModesEditor.svelte'
  import TextField from './TextField.svelte'

  /** Form editor of any definition: common texts and language, then its kind's form. */
  let { def, root, ui }: { def: Compiled; root: string; ui: OracleUi } = $props()

  // svelte-ignore state_referenced_locally
  const doc = definitionForm(ui, () => ({ def, root }))
  const t: Translate = (key, params) => doc.ui.t(key, params)
  const dice = $derived(def.kind === 'table' || def.kind === 'oracle')

  /** `against:`: how the roll is compared, and with what (`{ lte: '{{…}}' }`). */
  const AGAINST_OPS = ['lte', 'lt', 'gte', 'gt'] as const
  type AgainstOp = (typeof AGAINST_OPS)[number]
  const against = $derived.by(() => {
    const raw = doc.raw.against as Record<string, unknown> | undefined
    const op = AGAINST_OPS.find((o) => raw?.[o] !== undefined)
    return { op, value: op ? String(raw![op]) : '' }
  })
  function setAgainst(op: AgainstOp | '', value: string) {
    if (!op) return doc.edit(['against'], undefined)
    const n = Number(value)
    doc.edit(['against'], { [op]: value.trim() !== '' && Number.isFinite(n) ? n : value.trim() })
  }
  /** `choose:`: the player chooses an entry (`true`, or who and by what score). */
  const choose = $derived.by(() => {
    const raw = doc.raw.choose as unknown
    if (raw === undefined || raw === false) return undefined
    const o = (typeof raw === 'object' && raw ? raw : {}) as Record<string, unknown>
    return { by: String(o.by ?? ''), score: String(o.score ?? '') }
  })
  function setChoose(next: { by: string; score: string } | undefined) {
    if (!next) return doc.edit(['choose'], undefined)
    const by = next.by.trim()
    const score = next.score.trim()
    doc.edit(['choose'], by || score ? { ...(by && { by }), ...(score && { score }) } : true)
  }
  /** What the number can read: `{{…}}` of what tables see. */
  const valueHints = $derived(contextSuggestions(doc.ui.library.registry))

  /** Tags other definitions already have, to suggest. */
  const knownTags = $derived([
    ...new Set([...doc.ui.library.registry.definitions.values()].flatMap((d) => d.tags)),
  ])
</script>

<div class="editor">
  <div class="top">
    <label class="field grow">
      <span>{t('edit.name')}</span>
      <TextField {doc} path={['name']} />
    </label>
    {#if dice}
      <label class="field dice">
        <span>{t('edit.roll')}<InfoTip text={t('edit.rollHelp')} /></span>
        <input
          type="text"
          value={doc.raw.roll ?? ''}
          disabled={doc.translating}
          onchange={(e) => doc.edit(['roll'], e.currentTarget.value.trim())}
        />
      </label>
    {/if}
    <label class="field lang">
      <span>{t('edit.language')}<InfoTip text={t('edit.translationHelp')} /></span>
      <select bind:value={doc.language}>
        <option value="">{t('edit.baseLanguage', { locale: doc.baseLocale })}</option>
        {#each doc.locales as l (l)}
          <option value={l}>{l}</option>
        {/each}
      </select>
    </label>
  </div>
  <label class="field">
    <span>{t('edit.description')}</span>
    <TextField {doc} path={['description']} multiline />
  </label>
  <div class="field">
    <span>{t('edit.tags')}<InfoTip text={t('edit.tagsHelp')} /></span>
    <TagInput
      value={Array.isArray(doc.raw.tags) ? doc.raw.tags.map(String) : []}
      choices={knownTags}
      disabled={doc.translating}
      label={t('edit.tags')}
      removeLabel={t('edit.removeTag')}
      onchange={(tags) => doc.edit(['tags'], tags.length ? tags : undefined)}
    />
  </div>
  {#if dice}
    <div class="field against">
      <span>{t('edit.against')}<InfoTip markdown={t('edit.againstHelp')} /></span>
      <div class="against-row">
        <select
          value={against.op ?? ''}
          disabled={doc.translating}
          aria-label={t('edit.against')}
          onchange={(e) =>
            setAgainst(e.currentTarget.value as AgainstOp | '', against.value || '0')}
        >
          <option value="">{t('edit.againstOps.none')}</option>
          {#each AGAINST_OPS as op (op)}
            <option value={op}>{t(`edit.againstOps.${op}`)}</option>
          {/each}
        </select>
        {#if against.op}
          <SuggestInput
            value={against.value}
            suggestions={valueHints}
            disabled={doc.translating}
            label={t('edit.againstValue')}
            placeholder={'{{acting.values.stealth}}'}
            onchange={(text) => setAgainst(against.op!, text)}
          />
        {/if}
      </div>
    </div>
    {#if def.kind === 'table' && !choose}
      <div class="field against">
        <span>{t('edit.tableBy')}<InfoTip markdown={t('edit.tableByHelp')} /></span>
        <SuggestInput
          value={String(doc.raw.by ?? '')}
          suggestions={valueHints}
          disabled={doc.translating}
          label={t('edit.tableBy')}
          placeholder={'{{who}}'}
          onchange={(by) => doc.edit(['by'], by.trim() || undefined)}
        />
      </div>
    {/if}
    {#if def.kind === 'table'}
      <div class="field against">
        <label class="check">
          <input
            type="checkbox"
            checked={!!choose}
            disabled={doc.translating}
            onchange={(e) => setChoose(e.currentTarget.checked ? { by: '', score: '' } : undefined)}
          />
          {t('edit.choose')}<InfoTip markdown={t('edit.chooseHelp')} />
        </label>
        {#if choose}
          <div class="against-row">
            <SuggestInput
              value={choose.by}
              suggestions={valueHints}
              disabled={doc.translating}
              label={t('edit.chooseBy')}
              placeholder={'{{encounter.target}}'}
              onchange={(by) => setChoose({ ...choose, by })}
            />
            <input
              type="text"
              value={choose.score}
              disabled={doc.translating}
              aria-label={t('edit.chooseScore')}
              placeholder={t('edit.chooseScore')}
              onchange={(e) => setChoose({ ...choose, score: e.currentTarget.value })}
            />
          </div>
        {/if}
      </div>
    {/if}
    <div class="options">
      <label class="check">
        <input
          type="checkbox"
          checked={doc.raw.clamp !== false}
          disabled={doc.translating}
          onchange={(e) => doc.edit(['clamp'], e.currentTarget.checked ? undefined : false)}
        />
        {t('edit.clamp')}<InfoTip text={t('edit.clampHelp')} />
      </label>
      <label class="check">
        {t('edit.onExhausted')}<InfoTip text={t('edit.onExhaustedHelp')} />
        <select
          value={doc.raw.onExhausted ?? 'reroll'}
          disabled={doc.translating}
          onchange={(e) =>
            doc.edit(
              ['onExhausted'],
              e.currentTarget.value === 'reroll' ? undefined : e.currentTarget.value,
            )}
        >
          {#each ['reroll', 'next', 'none'] as const as policy (policy)}
            <option value={policy}>{t(`edit.exhausted.${policy}`)}</option>
          {/each}
        </select>
      </label>
    </div>
    <div class="field">
      <span>{t('edit.modes')}<InfoTip text={t('edit.modesHelp')} /></span>
      <RollModesEditor {doc} raw={doc.raw} offer />
    </div>
  {/if}

  {#if def.kind === 'table'}
    <EntriesEditor {doc} path={['entries']} rollPath={['roll']} />
  {:else if def.kind === 'oracle'}
    <OracleEditor {doc} />
  {:else if def.kind === 'generator'}
    <GeneratorEditor {doc} />
  {:else}
    <DeckEditor {doc} />
  {/if}
</div>

<style>
  .editor {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .top {
    display: flex;
    gap: 10px;
  }

  .against-row {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .against-row :global(.suggest) {
    flex: 1;
  }

  .options {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
  }

  .check {
    display: flex;
    gap: 6px;
    align-items: center;
    color: var(--text-muted);
  }

  .grow {
    flex: 1;
  }

  .dice {
    width: 160px;
  }

  .lang {
    width: 140px;
  }

  .editor :global(.section-title) {
    display: flex;
    gap: 8px;
    align-items: baseline;
    margin: 8px 0 0;
    font-size: 13px;
    color: var(--accent);
  }

  .editor :global(.add-row) {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .editor :global(.add-row button),
  .editor :global(button.plain) {
    padding: 6px 12px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  .editor :global(.note) {
    font-size: 11px;
    color: var(--warning-text);
  }
</style>
