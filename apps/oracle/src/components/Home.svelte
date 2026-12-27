<script lang="ts">
  import type { Compiled } from '@open-tabletop/oracle-engine'
  import { KindBadge, manifestOf } from '@open-tabletop/pack-ui'
  import { favorites } from '@open-tabletop/oracle-ui'
  import { travelSystems } from '@open-tabletop/session'
  import { Markdown, StyledText } from '@open-tabletop/ui-kit'
  import { getLocale, t } from '../lib/i18n'
  import { displayName, KIND_ORDER } from '../lib/names'
  import { go } from '../lib/nav.svelte'
  import { oracleUi, playedSystem } from '../lib/oracle.svelte'
  import { workspace } from '../lib/packs/workspace.svelte'

  /**
   * The Oracle opened on nothing (docs/ui-review.md §5.2): something to roll at once. Your
   * favourites, what you rolled last, and the packs of the system being played, each with a
   * few of what it holds.
   */
  const defs = $derived(workspace.registry.definitions)
  const byName = (a: Compiled, b: Compiled) =>
    KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
    displayName(a).localeCompare(displayName(b))

  const pinned = $derived(
    [...defs.values()].filter((d) => favorites.has(d.id)).sort((a, b) => byName(a, b)),
  )

  /** The last few rolled, each once, newest first, with what came out. */
  const recent = $derived.by(() => {
    const seen: string[] = []
    const out: { def: Compiled; text?: string }[] = []
    for (const item of oracleUi.roller.history) {
      const def = defs.get(item.source)
      if (!def || seen.includes(def.id)) continue
      seen.push(def.id)
      out.push({ def, text: item.resolution.text })
      if (out.length === 5) break
    }
    return out
  })

  /** The packs of the system being played: their name, how many, and the first few. */
  const SHOWN = 6
  const packs = $derived.by(() => {
    const id = playedSystem()
    const system = id
      ? travelSystems(workspace.registry).systems.find((s) => s.id === id)
      : undefined
    const ids = system ? [system.pack, ...system.packs] : ['core']
    return [...new Set(ids)].flatMap((packId) => {
      const folder = packId ? workspace.pack(workspace.rootOf(packId) ?? '') : undefined
      if (!packId || !folder) return []
      const all = workspace.engine.list({ pack: packId }).sort((a, b) => byName(a, b))
      if (!all.length) return []
      return [{ root: folder.root, name: manifestOf(folder).name ?? packId, all }]
    })
  })
</script>

<div class="home">
  <h1>{t('welcome.title')}</h1>
  <p class="tagline">{t('app.tagline')}</p>

  {#if pinned.length}
    <section>
      <h2 class="overline">★ {t('nav.favorites')}</h2>
      <ul class="chips">
        {#each pinned as def (def.id)}
          <li>
            <button class="chip" onclick={() => go({ name: 'def', id: def.id, tab: 'roll' })}
              ><KindBadge kind={def.kind} locale={getLocale()} />{displayName(def)}</button
            >
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if recent.length}
    <section>
      <h2 class="overline">{t('welcome.recent')}</h2>
      <ul class="recent">
        {#each recent as { def, text } (def.id)}
          <li>
            <button onclick={() => go({ name: 'def', id: def.id, tab: 'roll' })}
              ><KindBadge kind={def.kind} locale={getLocale()} /><span class="name"
                >{displayName(def)}</span
              >{#if text}<span class="said"><StyledText {text} /></span>{/if}</button
            >
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if packs.length}
    <section>
      <h2 class="overline">{t('welcome.played')}</h2>
      <div class="cards">
        {#each packs as pack (pack.root)}
          <article class="card">
            <h3>
              <button class="link" onclick={() => go({ name: 'pack', root: pack.root })}
                >{pack.name}</button
              >
            </h3>
            <ul>
              {#each pack.all.slice(0, SHOWN) as def (def.id)}
                <li>
                  <button onclick={() => go({ name: 'def', id: def.id, tab: 'roll' })}
                    ><KindBadge kind={def.kind} locale={getLocale()} />{displayName(def)}</button
                  >
                </li>
              {/each}
            </ul>
            {#if pack.all.length > SHOWN}
              <button class="link more" onclick={() => go({ name: 'pack', root: pack.root })}
                >{t('welcome.all', { n: pack.all.length })}</button
              >
            {/if}
          </article>
        {/each}
      </div>
    </section>
  {/if}

  <div class="hint"><Markdown text={t('welcome.body')} /></div>
</div>

<style>
  .home {
    display: flex;
    flex-direction: column;
    gap: 22px;
    max-width: 980px;
  }

  h1 {
    margin: 0;
    font-family: Georgia, serif;
    font-weight: normal;
  }

  .tagline {
    margin: -18px 0 0;
    color: var(--accent);
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .chip,
  .recent button,
  .card li button {
    display: flex;
    gap: 8px;
    align-items: center;
    font: inherit;
    color: var(--text);
    text-align: left;
    background: none;
    border: 0;
    cursor: pointer;
  }

  .chip {
    padding: 5px 12px;
    border: 1px solid var(--panel-border);
    border-radius: 999px;
  }

  .chip:hover,
  .recent button:hover,
  .card li button:hover {
    color: var(--accent);
  }

  .recent button {
    width: 100%;
    padding: 6px 0;
    border-bottom: 1px solid var(--panel-border);
  }

  .recent .name {
    flex: none;
  }

  .said {
    overflow: hidden;
    font-size: 13px;
    color: var(--text-muted);
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 12px;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px 14px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 8px;
  }

  .card h3 {
    margin: 0 0 4px;
  }

  .card li button {
    padding: 3px 0;
    font-size: 14px;
  }

  .more {
    align-self: flex-start;
    font-size: 13px;
  }
</style>
