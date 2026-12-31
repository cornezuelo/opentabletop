<script lang="ts">
  import { CardHead } from '@open-tabletop/pack-ui'
  import { freeId } from '@open-tabletop/pack-ui/yaml'
  import { RESERVED_SCENES, type TravelSystem } from '@open-tabletop/session'
  import { confirmAction, InfoTip, showToast, tooltip } from '@open-tabletop/ui-kit'
  import { SvelteSet } from 'svelte/reactivity'
  import { getLocale, t } from '../../lib/i18n'
  import type { SystemDoc } from '../../lib/systemDoc.svelte'
  import EncounterForm from './EncounterForm.svelte'

  /**
   * The kinds of scene a system declares besides its fight (`scenes:` in `kind: system`: a
   * chase, a contest, a scene challenge), as folded cards: each its id and name, and how it
   * goes, the fight's own form (EncounterForm) without a standoff.
   */
  let {
    system,
    doc,
    disabled,
    actionName,
    rolls,
  }: {
    system: TravelSystem
    doc: SystemDoc
    disabled: boolean
    actionName: (id: string) => string
    rolls: readonly string[]
  } = $props()

  type Raw = Record<string, unknown>
  const scenes = $derived<Raw>(
    typeof doc.system?.scenes === 'object' && doc.system.scenes !== null
      ? (doc.system.scenes as Raw)
      : {},
  )
  const ids = $derived(Object.keys(scenes))
  const unfolded = new SvelteSet<string>()
  const sceneOf = (id: string) => (scenes[id] ?? {}) as Raw
  const label = (id: string) =>
    doc.text('system', sceneOf(id).name, ['scenes', id, 'name']) || id.replaceAll('-', ' ')

  /** One line of what it is: by turns or not, and how many actions it has. */
  function summary(id: string): string {
    const s = sceneOf(id)
    const by = (s.order as Raw | undefined)?.by
    const n = Array.isArray(s.actions) ? s.actions.length : 0
    return t('scenes.summary', {
      order: t(
        by === 'none'
          ? 'encounter.byNone'
          : by === 'participant'
            ? 'encounter.byParticipant'
            : 'encounter.bySide',
      ),
      n,
    })
  }

  function add() {
    const id = freeId('scene', ids)
    doc.edit('system', ['scenes', id], { order: { by: 'side' }, actions: [] })
    unfolded.add(id)
  }

  async function remove(id: string) {
    if (!(await confirmAction(t('forms.confirmRemove', { name: label(id) })))) return
    if (ids.length === 1) doc.edit('system', ['scenes'], undefined)
    else doc.edit('system', ['scenes', id], undefined)
  }

  function rename(id: string, next: string) {
    const to = next.trim()
    if (!to || to === id) return
    if (ids.includes(to)) return showToast(t('forms.idExists', { id: to }), 'error')
    if (RESERVED_SCENES.has(to)) return showToast(t('scenes.reserved', { id: to }), 'error')
    doc.rename('system', ['scenes'], id, to)
    if (unfolded.delete(id)) unfolded.add(to)
  }
  /** A scene's rules, as the fight's form edits them: all but its name and description. */
  function rulesOf(scene: Raw) {
    const rules = { ...scene }
    delete rules.name
    delete rules.description
    return rules
  }
</script>

<section>
  <h3>{t('scenes.title')}<InfoTip markdown={t('scenes.help')} /></h3>
  {#each ids as id (id)}
    {@const open = unfolded.has(id)}
    {@const s = sceneOf(id)}
    <div class="scene">
      <CardHead
        locale={getLocale()}
        title={label(id)}
        {id}
        said={open ? undefined : summary(id)}
        {open}
        ontoggle={() => (open ? unfolded.delete(id) : unfolded.add(id))}
        {disabled}
      >
        {#if !disabled}
          <button
            class="icon"
            aria-label={t('forms.remove')}
            use:tooltip={t('forms.remove')}
            onclick={() => remove(id)}>×</button
          >
        {/if}
      </CardHead>
      {#if open}
        <div class="field-grid">
          <label>
            <span>{t('forms.id')}<InfoTip markdown={t('scenes.idHelp')} /></span>
            <input
              type="text"
              value={id}
              {disabled}
              onchange={(e) => rename(id, e.currentTarget.value)}
            />
          </label>
          <label>
            <span>{t('scenes.name')}<InfoTip markdown={t('scenes.nameHelp')} /></span>
            <input
              type="text"
              value={doc.text('system', s.name, ['scenes', id, 'name'])}
              placeholder={doc.translating ? doc.baseText(s.name) : id}
              {disabled}
              onchange={(e) =>
                doc.setText(
                  'system',
                  ['scenes', id, 'name'],
                  s.name,
                  ['scenes', id, 'name'],
                  e.currentTarget.value,
                )}
            />
          </label>
        </div>
        <EncounterForm
          {system}
          value={rulesOf(s)}
          {disabled}
          embedded
          {actionName}
          {rolls}
          onchange={(rules) =>
            doc.edit('system', ['scenes', id], {
              ...(s.name !== undefined && { name: s.name }),
              ...(s.description !== undefined && { description: s.description }),
              ...rules,
            })}
        />
      {/if}
    </div>
  {:else}
    <p class="hint">{t('scenes.none')}</p>
  {/each}
  {#if !disabled}
    <button class="button add" onclick={add}>{t('scenes.add')}</button>
  {/if}
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .scene {
    display: flex;
    flex-direction: column;
    gap: 10px;
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 8px 10px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12px;
    color: var(--text-muted);
  }
  .add {
    align-self: flex-start;
  }
</style>
