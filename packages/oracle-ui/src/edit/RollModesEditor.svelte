<script lang="ts">
  import { writeRef } from '@open-tabletop/oracle-engine'
  import { ConditionEditor } from '@open-tabletop/pack-ui'
  import { contextSuggestions } from '@open-tabletop/session'
  import { Select, tooltip } from '@open-tabletop/ui-kit'
  import type { DefinitionForm } from './doc.svelte'
  import { modeOf } from './modeRefs'

  /**
   * The roll modes a roll can use (its pack's and its dependencies'), each offered by hand
   * (`modes`, with `offer`) and/or applied by itself on a condition (`modeWhen` /
   * `modeUnless`): a table's or an oracle's whole roll (`path` []), or a generator's rolled
   * field alone (`path` ['fields', name], never offered by hand). Only those it uses are
   * listed, each with what it has (docs/ui-review.md §9): **+ Roll mode** adds another, and
   * a mode's conditions show once written or asked for.
   */
  let {
    doc,
    path = [],
    raw,
    offer = false,
  }: {
    doc: DefinitionForm
    path?: string[]
    /** What holds the modes: the definition's YAML, or the field's. */
    raw: Record<string, unknown>
    offer?: boolean
  } = $props()
  const t = (
    key:
      | 'edit.modeWhen'
      | 'edit.modeUnless'
      | 'edit.noModes'
      | 'edit.addMode'
      | 'edit.offered'
      | 'edit.removeMode'
      | 'edit.addModeWhen'
      | 'edit.addModeUnless'
      | 'edit.unusedModes',
  ) => doc.ui.t(key)
  const pack = $derived(doc.def.pack)

  const available = $derived.by(() => {
    const deps = doc.ui.library.registry.packs.get(pack)?.dependencies ?? []
    return [...doc.ui.library.registry.rollModes.values()]
      .filter((m) => m.pack === pack || deps.includes(m.pack))
      .map((m) => ({
        mode: m,
        ref: writeRef('roll-modes', m.localId, m.pack === pack ? undefined : m.pack),
      }))
  })
  const refsOf = (value: unknown) => (Array.isArray(value) ? value.map(String) : [])
  const whenOf = (value: unknown) =>
    (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  /** Whether a ref written in this pack names a mode: its own, or a dependency's. */
  const resolves = (ref: string, id: string) => modeOf(doc.ui.library.registry, pack, ref) === id
  const offered = (id: string) => refsOf(raw.modes).some((r) => resolves(r, id))
  type ModeKey = 'modeWhen' | 'modeUnless'
  const conditionFor = (key: ModeKey, id: string) =>
    Object.entries(whenOf(raw[key])).find(([r]) => resolves(r, id))?.[1]

  function setOffered(id: string, ref: string, on: boolean) {
    const rest = refsOf(raw.modes).filter((r) => !resolves(r, id))
    const modes = on ? [...rest, ref] : rest
    doc.edit([...path, 'modes'], modes.length ? modes : undefined)
    if (raw.advantage !== undefined) doc.edit([...path, 'advantage'], undefined)
  }

  /** Modes added here not yet written (a field's, until its condition is). */
  let added = $state<string[]>([])
  /** Conditions asked for (`<mode>:<key>`), shown empty until written. */
  let asked = $state<Record<string, boolean>>({})
  const has = (key: ModeKey, id: string) =>
    conditionFor(key, id) !== undefined || !!asked[`${id}:${key}`]
  const used = $derived(
    available.filter(
      ({ mode }) =>
        offered(mode.id) ||
        conditionFor('modeWhen', mode.id) !== undefined ||
        conditionFor('modeUnless', mode.id) !== undefined ||
        added.includes(mode.id),
    ),
  )
  const unused = $derived(available.filter((each) => !used.includes(each)))

  function add(id: string) {
    const each = available.find((a) => a.mode.id === id)
    if (!each) return
    added = [...added, id]
    if (offer) setOffered(id, each.ref, true)
    else asked = { ...asked, [`${id}:modeWhen`]: true }
  }

  function remove(id: string, ref: string) {
    if (offered(id)) setOffered(id, ref, false)
    for (const key of ['modeWhen', 'modeUnless'] as const)
      if (conditionFor(key, id) !== undefined) setCondition(key, id, ref, undefined)
    added = added.filter((a) => a !== id)
    asked = Object.fromEntries(Object.entries(asked).filter(([k]) => !k.startsWith(`${id}:`)))
  }

  /** What a mode's condition can read. */
  const conditionHints = $derived(contextSuggestions(doc.ui.library.registry, {}, { roller: true }))
  /** A mode's condition, built as rows; none removes it. */
  function setCondition(key: ModeKey, id: string, ref: string, value: unknown) {
    const rest = Object.fromEntries(
      Object.entries(whenOf(raw[key])).filter(([r]) => !resolves(r, id)),
    )
    const next = value === undefined ? rest : { ...rest, [ref]: value }
    doc.edit([...path, key], Object.keys(next).length ? next : undefined)
  }
</script>

{#if !available.length}
  <p class="help">{t('edit.noModes')}</p>
{/if}
{#if used.length}
  <ul class="modes">
    {#each used as { mode, ref } (mode.id)}
      <li>
        <div class="head">
          <span class="name">{doc.ui.modeName(mode)}</span>
          {#if offer}
            <label class="check">
              <input
                type="checkbox"
                checked={offered(mode.id)}
                disabled={doc.translating}
                onchange={(e) => setOffered(mode.id, ref, e.currentTarget.checked)}
              />
              {t('edit.offered')}
            </label>
          {/if}
          {#each ['modeWhen', 'modeUnless'] as const as key (key)}
            {#if !has(key, mode.id) && !doc.translating}
              <button
                type="button"
                class="link"
                onclick={() => (asked = { ...asked, [`${mode.id}:${key}`]: true })}
                >{t(key === 'modeWhen' ? 'edit.addModeWhen' : 'edit.addModeUnless')}</button
              >
            {/if}
          {/each}
          {#if !doc.translating}
            <button
              type="button"
              class="link remove"
              aria-label={t('edit.removeMode')}
              use:tooltip={t('edit.removeMode')}
              onclick={() => remove(mode.id, ref)}>✕</button
            >
          {/if}
        </div>
        {#each ['modeWhen', 'modeUnless'] as const as key (key)}
          {#if has(key, mode.id)}
            <div class="when">
              <span>{t(`edit.${key}`)}</span>
              <ConditionEditor
                value={conditionFor(key, mode.id)}
                suggestions={conditionHints}
                locale={doc.ui.locale()}
                disabled={doc.translating}
                label={t(`edit.${key}`)}
                onchange={(c) => setCondition(key, mode.id, ref, c)}
              />
            </div>
          {/if}
        {/each}
      </li>
    {/each}
  </ul>
{/if}
{#if unused.length && !doc.translating}
  <div class="add">
    <Select
      label={t('edit.addMode')}
      value=""
      placeholder={t('edit.addMode')}
      options={unused.map(({ mode }) => ({ value: mode.id, label: doc.ui.modeName(mode) }))}
      onchange={add}
    />
    {#if !used.length}<span class="help">{t('edit.unusedModes')}</span>{/if}
  </div>
{/if}

<style>
  /* Each mode it uses on its own lines: its name, offered by hand, what can be added; then
     the conditions it has. */
  .modes {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 10px;
    border: 1px solid var(--panel-border);
    border-radius: 4px;
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    align-items: center;
  }

  .name {
    font-weight: 600;
    color: var(--text);
  }

  .check {
    display: flex;
    gap: 6px;
    align-items: center;
    color: var(--text-muted);
  }

  .remove {
    margin-left: auto;
  }

  .add {
    display: flex;
    gap: 10px;
    align-items: center;
    margin-top: 8px;
  }

  .help {
    margin: 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  .when {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    font-size: 12px;
    color: var(--text-muted);
  }
</style>
