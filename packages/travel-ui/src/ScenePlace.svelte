<script lang="ts">
  import { presentHere, type SessionState, type TravelSystem } from '@open-tabletop/session'
  import { translator } from './i18n'
  import { memberLabel } from './members'
  import { byTemplate, templateChoices, templateName } from './present'
  import { paletteColor, terrainName } from './terrains'
  import type { WayHex } from './way'

  /**
   * A scene's place where a map would be: its terrain's colour, its name, terrain and tags,
   * and who is there (the party's members, then those present, a template's copies counted).
   */
  let {
    place,
    name,
    session,
    system,
    locale,
  }: {
    /** The one place the scene stands at. */
    place: WayHex | undefined
    /** The scene's name. */
    name: string
    session: SessionState
    system: TravelSystem
    locale: string
  } = $props()

  const t = translator(() => locale)
  const members = $derived(session.members ?? [])
  const choices = $derived(templateChoices(system, locale))
  const groups = $derived(byTemplate(presentHere(session)))
  /** A group of those present: one by its name, several by their template's and a count. */
  const groupLabel = (group: ReturnType<typeof byTemplate>[number]) =>
    group.copies.length === 1
      ? memberLabel(group.copies[0]!.character)
      : `${templateName(choices, group.template)} ×${group.copies.length}`
</script>

<div class="scene-place">
  <span
    class="tile"
    style:--terrain={(place && paletteColor(place.terrain)) ?? 'var(--panel-border)'}
    aria-hidden="true"
  ></span>
  <h3>{name}</h3>
  {#if place}
    <p class="hint">
      {[terrainName(t, place.terrain, { system, locale }), ...place.tags].join(' · ')}
    </p>
  {/if}
  {#if members.length || groups.length}
    <ul aria-label={t('scenes.there')}>
      {#each members as member (member.id)}<li class="member">{memberLabel(member)}</li>{/each}
      {#each groups as group (group.template)}<li>{groupLabel(group)}</li>{/each}
    </ul>
  {/if}
</div>

<style>
  .scene-place {
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: center;
    text-align: center;
  }

  .tile {
    width: 72px;
    height: 72px;
    background: var(--terrain);
    border: 2px solid var(--accent);
    border-radius: 16px;
  }

  h3,
  .hint {
    margin: 0;
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: center;
    padding: 0;
    margin: 6px 0 0;
    list-style: none;
  }

  li {
    padding: 4px 12px;
    font-size: 13px;
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 999px;
  }

  li.member {
    border-color: var(--accent);
  }
</style>
