<script lang="ts">
  import {
    advancePaid,
    advanceSheet,
    advancesReady,
    characterFacts,
    creationSteps,
    type CharacterState,
    type Sheet,
  } from '@open-tabletop/character-engine'
  import {
    advanceChoices,
    advanceMember,
    partyOf,
    suggestText,
    type TravelSystem,
  } from '@open-tabletop/session'
  import type { OracleEngine } from '@open-tabletop/oracle-engine'
  import { InfoTip } from '@open-tabletop/ui-kit'
  import CharacterWizard from './CharacterWizard.svelte'
  import WizardDialog from './WizardDialog.svelte'
  import { translator } from './i18n'
  import { sheetText } from './texts'
  import type { Made } from './wizard'

  /**
   * The ways a character may get better now (its sheet's `advances` that are ready: a level, a
   * rank), each a button that takes it through its steps, the ones a new character has, over
   * the page (one without steps is just taken). Nothing is shown while none is ready. The host
   * keeps the character it becomes (`onadvance`), told which advance it was.
   */
  let {
    system,
    sheet,
    character,
    locale,
    oracle,
    onadvance,
  }: {
    system: TravelSystem
    sheet: { id: string; def: Sheet }
    character: CharacterState
    locale: string
    /** The Oracle with the system's packs, for the steps that are tables. */
    oracle?: OracleEngine
    onadvance: (next: CharacterState, name: string) => void
  } = $props()

  const t = $derived(translator(() => locale))
  const ready = $derived(advancesReady(sheet.def, character))
  const nameOf = (id: string) => sheetText(sheet.def.advances?.[id]?.name, locale) ?? id
  const aboutOf = (id: string) => sheetText(sheet.def.advances?.[id]?.description, locale)

  /** The one being taken, and the character as it was when it began (a trip may go on under it). */
  let taking = $state<string | undefined>()
  const as = $derived(
    taking === undefined
      ? undefined
      : advanceSheet(
          sheet.def,
          taking,
          advancePaid(sheet.def, character, taking, partyOf(system).items),
        ),
  )
  const stepsOf = (of: Sheet) =>
    creationSteps(of).filter((s) => s.kind !== 'name' && s.kind !== 'rolls')

  const becomes = (id: string, made: Made) =>
    advanceMember(system, sheet, $state.snapshot(character) as CharacterState, id, {
      ...made,
      oracle,
      locale,
    })

  /** Through its steps; one with none to ask this character is just taken. */
  function take(id: string) {
    const blank: Made = { name: '', chosen: {}, seed: Math.random().toString(36).slice(2) }
    const asks = becomes(id, blank).steps.some(
      (s) => s.open && s.step.kind !== 'name' && s.step.kind !== 'rolls',
    )
    if (asks) taking = id
    else finish(id, blank)
  }

  function finish(id: string, made: Made) {
    taking = undefined
    onadvance(becomes(id, made).character, nameOf(id))
  }
</script>

{#if ready.length}
  <div class="advances">
    {#each ready as id (id)}
      <span class="one">
        <button type="button" class="take" onclick={() => take(id)}>↑ {nameOf(id)}</button>
        {#if aboutOf(id)}<InfoTip markdown={aboutOf(id)!} />{/if}
      </span>
    {/each}
  </div>
{/if}

{#if taking !== undefined && as}
  {@const id = taking}
  {@const title = t('advances.title', { name: character.name ?? character.id, what: nameOf(id) })}
  <WizardDialog {title} oncancel={() => (taking = undefined)}>
    <CharacterWizard
      {title}
      sheet={as}
      steps={stepsOf(as)}
      choices={advanceChoices(system, sheet.def, id)}
      catalogues={system.items ?? []}
      {locale}
      create={nameOf(id)}
      whole={false}
      initial={{ name: character.name ?? character.id }}
      oncancel={() => (taking = undefined)}
      preview={(made) => becomes(id, made)}
      suggest={oracle &&
        ((ref, self) =>
          suggestText({
            oracle,
            sheet: sheet.id,
            ref,
            ...(self && { self: characterFacts(self, sheet.def) }),
            locale,
          }))}
      oncreate={(made) => finish(id, made)}
    />
  </WizardDialog>
{/if}

<style>
  .advances {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 8px 0;
  }

  .one {
    display: inline-flex;
    gap: 4px;
    align-items: center;
  }

  .take {
    padding: 6px 12px;
    border: 1px solid var(--accent);
    border-radius: 8px;
    background: none;
    color: var(--accent);
    font-weight: 600;
    cursor: pointer;
  }

  .take:hover {
    background: var(--panel);
  }
</style>
