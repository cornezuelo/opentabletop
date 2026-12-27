<script lang="ts">
  import {
    meetDraft,
    partyOf,
    rosterCreatures,
    systemSheets,
    takeFromRoster,
    type RosterPlace,
    type SessionState,
    type TravelSystem,
  } from '@open-tabletop/session'
  import type { CharacterState } from '@open-tabletop/character-engine'
  import { OracleError, type OracleEngine } from '@open-tabletop/oracle-engine'
  import { CharacterCard, roster } from '@open-tabletop/character-ui'
  import { confirmAction, InfoTip, Select, Markdown, Tabs, tooltip } from '@open-tabletop/ui-kit'
  import { translator } from './i18n'
  import { templateChoices } from './present'

  /**
   * Someone the player brings here (whom a fight is against, as a step asks it, or one who
   * joins): **New**, made from one of the bestiary's templates (what it is) and changed before
   * it comes (its name, rolled on its template's `names` with 🎲, its picture, its values, its
   * gear, what its sheet has it write); or **Known**, a character of the roster made for this
   * system (a recurring foe), taken from where it plays after asking. Either is given to
   * `onmeet`, which brings it (session's `met`).
   */
  let {
    system,
    session,
    locale,
    oracle,
    place,
    question = '',
    onmeet,
    onclose,
  }: {
    system: TravelSystem
    session: SessionState
    locale: string
    /** Rolls a template's names (absent: no 🎲). */
    oracle?: OracleEngine
    /** The trip as a place of the roster (absent: no **Known**). */
    place?: RosterPlace
    /** What the step asks (_Against whom?_); empty, the dialog's own title. */
    question?: string
    onmeet: (character: CharacterState) => void
    onclose: () => void
  } = $props()

  const t = translator(() => locale)
  let dialog: HTMLDialogElement
  $effect(() => {
    dialog.showModal()
  })

  const choices = $derived(templateChoices(system, locale))
  const sheets = $derived(systemSheets(system))
  const known = $derived(place ? rosterCreatures(system, roster.roster, place) : [])
  let tab = $state<'new' | 'known'>('new')
  // svelte-ignore state_referenced_locally
  let template = $state(choices[0]?.id ?? '')
  /** Rolled again for each 🎲, so a name rolled again comes out anew. */
  let rolls = $state(0)
  const rules = $derived({
    ...partyOf(system, locale),
    ...(oracle && {
      nameFrom: (ref: string, context: Record<string, unknown>) => {
        try {
          return oracle.resolve(ref, context, undefined, { locale }).resolution.text
        } catch (error) {
          if (error instanceof OracleError) return undefined
          throw error
        }
      },
    }),
  })
  /** Whether its template has names to roll. */
  const named = $derived.by(() => {
    const found = rules.bestiary?.(template)
    return !!oracle && !!found && !!rules.templateNames?.(found.bestiary, template)
  })
  /** Someone of the template chosen, made afresh, changed here before it comes. */
  let draft = $derived<CharacterState | undefined>(
    template
      ? meetDraft(
          session,
          rules,
          template,
          `${session.travel.seed ?? ''}|meet|${session.nextEntry}|${template}`,
        )
      : undefined,
  )
  const what = $derived(choices.find((c) => c.id === template))

  function rollName() {
    const found = rules.bestiary?.(template)
    const names = found && rules.templateNames?.(found.bestiary, template)
    const name = names && rules.nameFrom?.(names, { roll: ++rolls })
    if (draft && name) draft = { ...draft, name }
  }

  function bring() {
    if (!draft) return
    const character = $state.snapshot(draft) as CharacterState
    dialog.close()
    onmeet(character)
  }

  async function bringKnown(id: string) {
    if (!place) return
    const entry = known.find((e) => e.character.id === id)
    if (!entry) return
    const name = entry.character.name || entry.character.id
    if (
      entry.playing &&
      !(await confirmAction(t('members.takeConfirm', { name, place: entry.playing.name })))
    )
      return
    const taken = takeFromRoster(roster.roster, id, place, new Date().toISOString())
    if (!taken) return
    roster.set(taken.roster)
    dialog.close()
    onmeet(taken.character)
  }
</script>

<dialog class="modal" bind:this={dialog} {onclose}>
  <form
    method="dialog"
    onsubmit={(e) => {
      e.preventDefault()
      bring()
    }}
  >
    <h2>{question || t('meet.title')}<InfoTip markdown={t('meet.help')} /></h2>
    {#if known.length}
      <Tabs
        {locale}
        tabs={[
          { id: 'new', label: t('meet.new') },
          { id: 'known', label: t('meet.known') },
        ]}
        value={tab}
        label={t('meet.title')}
        prefix="meet"
        onchange={(id) => (tab = id)}
      />
    {/if}
    <div class="panel" id="meet-panel" aria-labelledby="meet-tab-{tab}">
      {#if tab === 'new'}
        <div class="what">
          <div class="field">
            <span>{t('meet.what')}<InfoTip markdown={t('meet.whatHelp')} /></span>
            <Select
              label={t('meet.what')}
              value={template}
              options={choices.map((c) => ({ value: c.id, label: c.name }))}
              onchange={(v) => (template = v)}
            />
          </div>
          {#if named}
            <button
              type="button"
              class="dice"
              aria-label={t('meet.rollName')}
              use:tooltip={t('meet.rollName')}
              onclick={rollName}>🎲</button
            >
          {/if}
        </div>
        {#if what?.description}<div class="hint"><Markdown text={what.description} /></div>{/if}
        {#if draft && sheets[draft.sheet]}
          <div class="card">
            <CharacterCard
              sheet={sheets[draft.sheet]!}
              character={draft}
              catalogues={system.items}
              {locale}
              onchange={(next) => (draft = next)}
            />
          </div>
        {/if}
      {:else}
        <p class="hint">{t('meet.knownHelp')}</p>
        <ul class="known">
          {#each known as e (e.character.id)}
            <li>
              <button type="button" onclick={() => void bringKnown(e.character.id)}>
                <strong>{e.character.name || e.character.id}</strong>
                {#if e.playing}<span class="hint">{e.playing.name}</span>{/if}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
    <div class="dialog-buttons">
      <button type="button" onclick={() => dialog.close()}>{t('meet.cancel')}</button>
      {#if tab === 'new'}
        <button type="submit" class="primary" disabled={!draft}>{t('meet.bring')}</button>
      {/if}
    </div>
  </form>
</dialog>

<style>
  dialog {
    width: min(620px, 100%);
    max-height: 90vh;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  h2 {
    margin: 0;
  }

  .what {
    display: flex;
    gap: 8px;
    align-items: flex-end;
  }

  .what .field {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
  }

  .dice {
    padding: 4px 10px;
    font-size: 16px;
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  .card {
    max-height: 55vh;
    overflow-y: auto;
  }

  .known {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .known button {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    padding: 6px 10px;
    text-align: left;
    color: var(--text);
    background: var(--bg);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  .known button:hover {
    border-color: var(--accent);
  }
</style>
