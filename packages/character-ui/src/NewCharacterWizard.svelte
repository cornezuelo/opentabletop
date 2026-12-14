<script lang="ts">
  import type { Snippet } from 'svelte'
  import { newParty, partyOf, startChoices, type TravelSystem } from '@open-tabletop/session'
  import type { CharacterState, MadeStep } from '@open-tabletop/character-engine'
  import type { OracleEngine } from '@open-tabletop/oracle-engine'
  import CharacterWizard from './CharacterWizard.svelte'
  import { makeMemberMade } from './make'
  import type { Made, WizardState } from './wizard'

  /**
   * A new character of a system made step by step: `CharacterWizard` with the system's sheet,
   * its choices among its catalogues and the character as it would be made beside the steps
   * (with `party`, a party of its party sheet: its name alone). The same wherever a character is
   * made (Characters, a trip, a token, a new campaign); the host makes it with what's decided
   * (`oncreate`, as `makeMember` does) and may keep where it stands (`onstate`) to take it up
   * again (`initial`). With `oracle`, the sheet's `tables` are rolled as it's made.
   */
  let {
    system,
    party = false,
    title,
    create,
    locale,
    oracle,
    start,
    more,
    initial,
    onstate,
    oncancel,
    oncreate,
  }: {
    system: TravelSystem
    /** A party of the system's party sheet, its members chosen afterwards. */
    party?: boolean
    title: string
    /** The button that makes it. */
    create: string
    locale: string
    /** The Oracle with the system's packs, to roll the sheet's `tables` (absent: none is). */
    oracle?: OracleEngine
    /** What the host asks with the name (its system, the campaign it goes into…). */
    start?: Snippet
    /** What the host offers under **Roll the rest** and **Create now**. */
    more?: Snippet
    initial?: Partial<WizardState>
    onstate?: (state: WizardState) => void
    /** Offers **Cancel**. */
    oncancel?: () => void
    oncreate: (made: Made) => void
  } = $props()

  const asParty = $derived(party && !!system.partySheet)
  const sheet = $derived(asParty ? system.partySheet : system.sheet)
  const choices = $derived(!asParty ? startChoices(system) : [])

  function preview(made: Made): { character: CharacterState; steps?: MadeStep[] } | undefined {
    if (asParty) return { character: newParty(partyOf(system), { id: 'preview', name: made.name }) }
    return makeMemberMade(
      system,
      { id: 'preview', name: made.name, ...(made.values && { values: made.values }) },
      made.chosen,
      made.seed,
      oracle && { oracle, locale, ...(made.seeds && { seeds: made.seeds }) },
    )
  }
</script>

{#if sheet}
  <CharacterWizard
    {title}
    sheet={sheet.def}
    steps={asParty ? [{ kind: 'name' }] : undefined}
    {choices}
    catalogues={system.items ?? []}
    {locale}
    {create}
    {start}
    {more}
    {initial}
    {onstate}
    {oncancel}
    {preview}
    {oncreate}
  />
{/if}
