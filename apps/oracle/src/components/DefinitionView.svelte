<script lang="ts">
  import { getLocale, t } from '../lib/i18n'
  import { displayDescription, displayName } from '../lib/names'
  import { appUrl, InfoTip, Markdown, newSceneUrl } from '@open-tabletop/ui-kit'
  import { presentBrought } from '@open-tabletop/session'
  import { campaignChoice } from '../lib/oracle.svelte'
  import { go } from '../lib/nav.svelte'
  import { favorites, RollPanel } from '@open-tabletop/oracle-ui'
  import { oracleUi } from '../lib/oracle.svelte'
  import { workspace } from '../lib/packs/workspace.svelte'
  import { KindBadge } from '@open-tabletop/pack-ui'
  import { RolledBy } from '@open-tabletop/oracle-ui'
  import { ReadOnlyNotice } from '@open-tabletop/pack-ui'
  import { DefinitionEditor } from '@open-tabletop/oracle-ui'
  import { tooltip, showToast, confirmAction, Select } from '@open-tabletop/ui-kit'
  import { copyDefinition, deleteDefinition } from '@open-tabletop/pack-ui'
  import { manifestOf } from '@open-tabletop/pack-ui'

  let { id, tab }: { id: string; tab: 'roll' | 'edit' } = $props()

  const def = $derived(workspace.registry.definitions.get(id))
  const root = $derived(def ? def.file.split('/')[0] : '')
  const file = $derived(def ? def.file.slice(root.length + 1) : '')
  const editable = $derived(workspace.isEditable(root))
  /** User packs a copy can go to (besides this one). */
  const targets = $derived(workspace.packs.filter((p) => p.origin === 'user' && p.root !== root))
  /**
   * Its description split (docs/ui-review.md §5.2): what it's for (the first paragraph), on
   * top for whoever rolls; the rest (what it shows a pack maker) folded under How it works.
   */
  const about = $derived.by(() => {
    const text = (def && displayDescription(def)) ?? ''
    const at = text.search(/\n\s*\n/)
    return at < 0
      ? { lead: text, rest: '' }
      : { lead: text.slice(0, at).trim(), rest: text.slice(at).trim() }
  })

  function copyTo(target: string) {
    if (!def || !target) return
    const copied = copyDefinition(workspace, def, target)
    if (!copied) return
    showToast(t('defActions.copied', { id: copied }))
    go({ name: 'def', id: copied, tab: 'edit' })
  }

  async function remove() {
    if (
      !def ||
      !(await confirmAction(oracleUi.t('edit.confirmDelete', { name: displayName(def) })))
    )
      return
    deleteDefinition(workspace, def)
    go({ name: 'pack', root })
  }
</script>

{#if def}
  <article class="definition">
    <header>
      <div class="title">
        <h1 class="page-title">{displayName(def)}</h1>
        <button
          class="star"
          class:on={favorites.has(def.id)}
          aria-pressed={favorites.has(def.id)}
          aria-label={t('nav.favorite')}
          use:tooltip={t('nav.favorite')}
          onclick={() => favorites.toggle(def.id)}>{favorites.has(def.id) ? '★' : '☆'}</button
        >
        <KindBadge kind={def.kind} locale={getLocale()} />
      </div>
      {#if about.lead}
        <div class="lead"><Markdown text={about.lead} /></div>
      {/if}
    </header>

    {#if tab === 'roll'}
      <RollPanel ui={oracleUi} {def} foldEntries>
        {#snippet actions(item)}
          <!-- A result that brings people (an encounter): a scene with them, in the campaign. -->
          {@const present = presentBrought(
            item.resolution.value.effects as Record<string, unknown> | undefined,
          )}
          {#if Object.keys(present).length}
            <span class="scene">
              {#if campaignChoice.id}
                <a href={newSceneUrl(campaignChoice.id, present)}>{t('scene.open')}</a><InfoTip
                  markdown={t('scene.help')}
                />
              {:else}
                <span class="muted">{t('scene.noCampaign')}</span><InfoTip
                  markdown={t('scene.help')}
                />
              {/if}
            </span>
          {/if}
        {/snippet}
      </RollPanel>

      <div class="folds">
        <details class="fold">
          <summary
            ><span class="fold-name">{t('defView.made')}</span><span class="hint"
              >{t('defView.madeHint')}</span
            ></summary
          >
          <div class="made">
            {#if about.rest}<div class="rest"><Markdown text={about.rest} /></div>{/if}
            <p class="meta">
              <code>{def.id}</code>
              <a href={`${appUrl('packs')}#/file/${encodeURIComponent(root)}/${file}`}>{file}</a>
            </p>
            <RolledBy {def} ui={oracleUi} />
            <div class="actions">
              <button class="button" onclick={() => go({ name: 'def', id, tab: 'edit' })}
                >{t('defView.edit')}</button
              >
              {#if editable}
                <button
                  class="button"
                  use:tooltip={t('defActions.duplicateHelp')}
                  onclick={() => copyTo(root)}>{t('defActions.duplicate')}</button
                >
              {/if}
              {#if targets.length}
                <Select
                  label={t('defActions.copyTo')}
                  value=""
                  placeholder={t('defActions.copyTo')}
                  options={targets.map((p) => ({
                    value: p.root,
                    label: manifestOf(p).name ?? p.root,
                  }))}
                  onchange={copyTo}
                />
              {/if}
              {#if editable}
                <button class="button danger" onclick={remove}
                  >{oracleUi.t('edit.deleteDefinition')}</button
                >
              {/if}
            </div>
          </div>
        </details>
      </div>
    {:else}
      <div class="edit-head">
        <button class="link" onclick={() => go({ name: 'def', id, tab: 'roll' })}
          >{t('defView.back')}</button
        >
      </div>
      {#if !editable}
        <ReadOnlyNotice
          library={workspace}
          locale={getLocale()}
          {root}
          onmade={(made) => go({ name: 'pack', root: made })}
        />
      {:else}
        {#key def.id}<DefinitionEditor {def} {root} ui={oracleUi} />{/key}
      {/if}
    {/if}
  </article>
{:else}
  <p class="help">{id}?</p>
{/if}

<style>
  .scene {
    font-size: 13px;
  }

  .scene a {
    color: var(--accent);
  }

  .scene .muted {
    color: var(--text-muted);
  }

  /* The page scrolls as a whole: the roll is never squeezed into a box of its own. */
  .definition {
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-width: 980px;
    padding-bottom: 32px;
  }

  .title {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .lead {
    margin-top: 6px;
    font-size: 15px;
    color: var(--text-muted);
  }

  .lead :global(p) {
    margin: 0;
  }

  .star {
    padding: 0 4px;
    font-size: 20px;
    color: var(--text-muted);
    background: none;
    border: none;
    cursor: pointer;
  }

  .star.on,
  .star:hover {
    color: var(--accent);
  }

  /* Right under the roll's own fold (The table), as one list of folds. */
  .folds {
    display: flex;
    flex-direction: column;
    margin-top: -16px;
    border-top: 1px solid var(--panel-border);
  }

  .fold {
    border-bottom: 1px solid var(--panel-border);
  }

  .fold > summary {
    display: flex;
    gap: 12px;
    align-items: baseline;
    padding: 10px 0;
    cursor: pointer;
  }

  .fold-name {
    font-size: 14px;
    color: var(--text);
  }

  .fold[open] > summary {
    padding-bottom: 6px;
  }

  .fold > :global(:not(summary)) {
    margin-bottom: 14px;
  }

  .made {
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 13px;
    color: var(--text-muted);
  }

  .rest :global(p:first-child) {
    margin-top: 0;
  }

  .meta {
    display: flex;
    gap: 12px;
    margin: 0;
    font-size: 12px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .help {
    color: var(--text-muted);
  }
</style>
