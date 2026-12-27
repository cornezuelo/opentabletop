<script lang="ts" module>
  /** The keys that roll the open table again (or draw), while `hotkeys` is on. */
  export const ROLL_KEYS = ['Space', 'Enter']
</script>

<script lang="ts">
  import type { Compiled, CompiledEntry, EntryList } from '@open-tabletop/oracle-engine'
  import type { Snippet } from 'svelte'
  import type { HistoryItem } from './roller.svelte'
  import { splitRolls, type Resolution } from '@open-tabletop/oracle-engine'
  import { drawnCards } from './drawnCards'
  import {
    CardTable,
    DiceThrow,
    InfoTip,
    isTyping,
    Select,
    StyledText,
    tooltip,
  } from '@open-tabletop/ui-kit'
  import type { OracleUi } from './ui'
  import { resolvePath } from '@open-tabletop/variables'
  import { contextVariables, mergeContext, parseContext, valueAt } from './variables'
  import { ruledOut } from './ruledOut'
  import { entryOdds, rollOdds } from './odds'
  import ResultCard from './ResultCard.svelte'

  let {
    ui,
    def,
    context = {},
    hotkeys = true,
    foldEntries = false,
    actions,
  }: {
    ui: OracleUi
    def: Compiled
    /** Values the host app already knows (terrain, season…); typed values override them. */
    context?: Record<string, unknown>
    /** Space/Enter rolls again (off when the host uses those keys). */
    hotkeys?: boolean
    /**
     * Its rows folded under **The table** (a page for rolling it: what a roll can give is
     * there when wanted, docs/ui-review.md §5.2); otherwise shown under the roll.
     */
    foldEntries?: boolean
    /** Host buttons under the result (e.g. Map's "Add as a POI"). */
    actions?: Snippet<[HistoryItem]>
  } = $props()
  const { t, roller } = $derived(ui)

  const variables = $derived(contextVariables(ui.library.registry, def.id))
  const inputs = $derived(def.kind === 'oracle' ? Object.entries(def.inputs) : [])
  $effect.pre(() => {
    if (!roller.contexts[def.id]) roller.contexts[def.id] = {}
  })
  const values = $derived(roller.contexts[def.id] ?? {})
  const shown = $derived(roller.shown[def.id])

  /** Entries to preview: the table's, or the chosen oracle variant's. */
  const list = $derived.by((): EntryList | undefined => {
    if (def.kind === 'table') return def
    if (def.kind === 'oracle') {
      const [input, spec] = inputs[0] ?? []
      const option = (input && values[input]) || spec?.default || spec?.options[0]
      return option ? def.variants[option] : undefined
    }
    return undefined
  })

  const deck = $derived.by(() => {
    if (def.kind !== 'deck') return undefined
    const total = def.cards.reduce((n, c) => n + c.count, 0)
    return { total, left: roller.state.decks[def.id]?.draw.length ?? total }
  })

  /** The ways of rolling it offers by hand (its system's roll modes), with their names. */
  const modes = $derived(
    def.kind === 'table' || def.kind === 'oracle'
      ? def.modes.flatMap((id) => {
          const mode = ui.library.registry.rollModes.get(id)
          if (!mode) return []
          // The pack's description, or what it does in plain words.
          const keep = t(`roll.keep.${mode.keep}`)
          const rule = mode.extra
            ? t('roll.modeRuleExtra', { dice: mode.extra, keep })
            : t('roll.modeRule', { times: mode.repeat ?? 1, keep })
          return [{ id, name: ui.modeName(mode), help: ui.modeDescription(mode) ?? rule }]
        })
      : [],
  )
  const modeHelp = $derived(
    [t('roll.modeHelp'), ...modes.map((m) => `• **${m.name}**: ${m.help}`)].join('\n'),
  )

  /**
   * The dice a result was asked to roll, with dice of the engine's: its own (a table's 1d6),
   * or, when it rolled none, the first table it led to with some. What a row rolled inside it
   * (its 1d3 of harm) isn't thrown: its card shows it after, said so. With them, what that
   * roll was rolled against (`against:`), for the table to say it.
   */
  const thrownOf = (r: Resolution): Pick<Resolution, 'rolls' | 'against'> => {
    const asked = splitRolls(r).asked.filter((roll) => roll.terms.length > 0)
    if (asked.length) return { rolls: asked, against: r.against }
    for (const child of r.children) {
      const found = thrownOf(child)
      if (found.rolls.length) return found
    }
    return { rolls: [] }
  }

  /**
   * The result being played on the table (docs/dice.md, docs/cards.md): its dice thrown, or
   * its cards dealt, in the page; what it says shows once they stop. The Oracle never waits for
   * the hand: **Roll** is the throw (**Who rolls the dice** is for trips and scenes).
   */
  const throwing = $derived(
    roller.throwing !== undefined && shown?.id === roller.throwing ? shown : undefined,
  )

  /** The dice stopped, or the cards are all up: the result shows. */
  function settle() {
    roller.thrown = roller.throwing
    roller.throwing = undefined
  }

  /**
   * The cards a result drew, to deal on the card table (docs/cards.md): the card drawn, or the
   * cards a generator dealt (a hand, a spread), each with its text and its place.
   */
  const cardsOf = (r: Resolution) =>
    r.kind === 'deck'
      ? [{ face: r.face ?? {}, caption: r.text }]
      : drawnCards(r).map((c) => ({ face: c.face, caption: c.text, place: c.place }))
  /** The decks a definition draws from: itself, or a generator's deck fields. */
  const decksOf = (d: Compiled): string[] =>
    d.kind === 'deck'
      ? [d.id]
      : d.kind === 'generator'
        ? d.fields.flatMap((f) =>
            f.kind === 'deck' && f.ref && !f.ref.dynamic ? [f.ref.target] : [],
          )
        : []
  /** The table's two ways: cards for what draws from decks, dice for what rolls them. */
  let diceTable = $state<DiceThrow>()
  let cardTable = $state<CardTable>()
  const cardsTable = $derived(decksOf(def).length > 0)
  /** It rolls dice: a list's own dice, or the last result threw some. */
  const diceRolls = $derived(
    !!list?.roll || (!!shown && thrownOf(shown.resolution).rolls.length > 0),
  )
  /** The back of the deck it draws from, when the deck gives one. */
  const backOf = $derived.by(() => {
    const deck = ui.library.registry.definitions.get(decksOf(def)[0] ?? '')
    return deck?.kind === 'deck' ? deck.back : undefined
  })

  /** Whether the last draw gathered and shuffled its deck first (seen on the table). */
  let shuffledFirst = $state(false)
  /** A shuffle by hand's number, for the table to gather its cards. */
  let shuffles = $state(0)

  /** Before a draw: whether a deck of it will be gathered, and the face on its pile. */
  function beforeDraw(): boolean {
    const generator = def.kind === 'generator'
    return decksOf(def).some((id) => {
      const piles = roller.state.decks[id]
      const field = generator && def.fields.find((f) => f.kind === 'deck' && f.shuffle)
      // A deck that ran out is gathered by the draw; a spread that shuffles first gathers it too.
      return !!piles && (piles.draw.length === 0 || (!!field && piles.discard.length > 0))
    })
  }

  function shuffleDeck() {
    const out = roller.state.decks[def.id]?.discard.length
    roller.shuffle(def.id)
    // Seen when cards were out: they go back onto the deck and it's riffled.
    if (out) shuffles++
  }

  /**
   * What a roll reads that nobody gave (a die's size from a trip's value, with no trip): it
   * can't be rolled without it, so it's asked for instead of failing.
   */
  const missing = $derived(
    variables.filter(
      (v) =>
        v.needed && resolvePath(mergeContext(context, parseContext(values)), v.name) === undefined,
    ),
  )

  function roll() {
    if (missing.length) return
    shuffledFirst = beforeDraw()
    roller.run(
      def.id,
      mergeContext(context, parseContext(values)),
      def.kind === 'deck' ? 'draw' : 'resolve',
      modes.some((m) => m.id === roller.mode) ? roller.mode : undefined,
    )
    const made = roller.shown[def.id]
    // Played on the table when it has cards or dice: shown once they stop.
    roller.throwing =
      made && (cardsOf(made.resolution).length || thrownOf(made.resolution).rolls.length)
        ? made.id
        : undefined
  }

  /** A host value as a placeholder ("forest", "road, ford"). */
  function known(name: string): string {
    const v = valueAt(context, name)
    if (v === undefined || v === null) return ''
    return Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v)
  }

  function onkeydown(e: KeyboardEvent) {
    if (!hotkeys) return
    // A focused button or field keeps its own Space and Enter.
    if (isTyping(e) || (e.target as HTMLElement).closest?.('button, input, select')) return
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      // While the table plays a roll, the key ends it at once; the next one rolls again.
      if (throwing && (diceTable?.rolling() || cardTable?.busy())) {
        diceTable?.skip()
        cardTable?.skip()
        return
      }
      roll()
    }
  }

  // An entry of a list rolled against a number may take any total (no range): nothing to say.
  const range = (e: CompiledEntry, l: EntryList) =>
    !l.roll
      ? t('roll.weight', { weight: e.weight })
      : !Number.isFinite(e.min) || !Number.isFinite(e.max)
        ? ''
        : e.min === e.max
          ? String(e.min)
          : `${e.min}–${e.max}`

  const condition = (when: unknown) =>
    Object.entries(when as Record<string, unknown>)
      .map(([k, v]) => `${k} ${typeof v === 'object' ? JSON.stringify(v) : `= ${String(v)}`}`)
      .join(', ')

  const chosen = $derived(throwing ? undefined : shown?.resolution.entry)

  /**
   * The rows that can't come up here (their conditions don't hold with what the host knows),
   * folded under the rest; the one that came up always stays in sight.
   */
  const out = $derived.by(() => {
    if (!list) return new Set<string>()
    const set = ruledOut(list.entries, mergeContext(context, parseContext(values)))
    if (chosen) set.delete(chosen)
    return set
  })

  /**
   * The odds of each entry with the context typed and the mode chosen (rolled many times by
   * the engine), and of each total of the dice; only while shown.
   */
  let showOdds = $state(false)
  const usedMode = $derived(modes.some((m) => m.id === roller.mode) ? roller.mode : undefined)
  const odds = $derived.by(() => {
    if (!showOdds || !list) return undefined
    const ctx = mergeContext(context, parseContext(values))
    try {
      return entryOdds(ui.library.registry, def.id, ctx, usedMode)
    } catch {
      return undefined
    }
  })
  const totals = $derived.by(() => {
    if (!showOdds || !list?.roll) return undefined
    const mode = usedMode ? ui.library.registry.rollModes.get(usedMode) : undefined
    const dist = rollOdds(
      list.roll,
      mergeContext(context, parseContext(values)),
      mode && { repeat: mode.repeat, extra: mode.extra, keep: mode.keep },
    )
    if (!dist) return undefined
    const top = Math.max(...dist.values())
    return [...dist].map(([total, p]) => ({ total, p, height: p / top }))
  })
  const percent = (p: number) => (p === 0 ? '0%' : p < 0.005 ? '<1%' : `${Math.round(p * 100)}%`)

  /** A value's tooltip: what it is (if anyone says) and how tables write it. */
  function valueTip(name: string): string {
    const code = '`{{' + name + '}}`'
    const description = ui.valueInfo(name).description
    return description ? `${description}\n\n${code}` : code
  }
</script>

<svelte:window {onkeydown} />

<div class="roll">
  {#if inputs.length || variables.length}
    <fieldset>
      <legend>{t('roll.context')}<InfoTip text={t('roll.contextHelp')} /></legend>
      {#each inputs as [input, spec] (input)}
        <label class="field">
          <span>{ui.inputLabel(def, input)}</span>
          <Select
            label={ui.inputLabel(def, input)}
            value={String(values[input] || spec.default || spec.options[0])}
            options={spec.options.map((option) => ({
              value: option,
              label: ui.optionLabel(def, input, option),
            }))}
            onchange={(v) => (values[input] = v)}
          />
        </label>
      {/each}
      {#each variables as variable (variable.name)}
        {@const info = ui.valueInfo(variable.name)}
        <label class="field" class:missing={missing.includes(variable)}>
          <span>{info.name ?? variable.name}<InfoTip markdown={valueTip(variable.name)} /></span>
          <input
            type="text"
            list={variable.suggestions.length ? `vars-${variable.name}` : undefined}
            placeholder={known(variable.name) || (variable.needed ? t('roll.needed') : '')}
            bind:value={values[variable.name]}
          />
          {#if variable.suggestions.length}
            <datalist id="vars-{variable.name}">
              {#each variable.suggestions as s (s)}<option value={s}></option>{/each}
            </datalist>
          {/if}
        </label>
      {/each}
    </fieldset>
  {/if}

  <div class="actions">
    <button
      class="primary"
      use:tooltip={hotkeys
        ? { text: deck ? t('roll.draw') : t('roll.roll'), keys: ROLL_KEYS }
        : undefined}
      disabled={missing.length > 0}
      onclick={roll}>{deck ? t('roll.draw') : t('roll.roll')}</button
    >
    {#if missing.length}
      <span class="missing-line"
        >{t('roll.missing', {
          names: missing.map((v) => ui.valueInfo(v.name).name ?? v.name).join(', '),
        })}</span
      >
    {/if}
    {#if deck}
      <button onclick={shuffleDeck}>{t('roll.shuffle')}</button>
    {:else if modes.length}
      <label class="inline">
        <span>{t('roll.mode')}<InfoTip text={modeHelp} /></span>
        <Select
          label={t('roll.mode')}
          value={roller.mode}
          options={[
            { value: '', label: t('roll.normal') },
            ...modes.map((m) => ({ value: m.id, label: m.name })),
          ]}
          onchange={(v) => (roller.mode = v)}
        />
      </label>
    {/if}
    {#if hotkeys}<span class="hint">{t('roll.keyHint')}</span>{/if}
  </div>

  <!-- The table, in the page: the dice or the cards lie on it until the next roll. -->
  <!-- Each definition its own table: another deck (or table) never deals onto this one's. -->
  {#key def.id}
    {#if cardsTable}
      <CardTable
        bind:this={cardTable}
        cards={shown ? cardsOf(shown.resolution) : []}
        spread={def.kind === 'generator'}
        round={throwing?.id}
        shuffled={shuffledFirst}
        shuffleRound={shuffles || undefined}
        left={deck?.left}
        back={backOf}
        locale={ui.locale()}
        onagain={roll}
        onuse={settle}
      />
    {:else if diceRolls}
      {@const thrown = shown ? thrownOf(shown.resolution) : { rolls: [] }}
      <DiceThrow
        bind:this={diceTable}
        rolls={thrown.rolls}
        against={thrown.against}
        round={throwing?.id}
        locale={ui.locale()}
        onagain={roll}
        onuse={settle}
      />
    {/if}
  {/key}
  {#if shown && shown.id !== throwing?.id}
    {#key shown.id}
      <div class="card">
        <ResultCard {ui} resolution={shown.resolution} onTable />
      </div>
      {#if actions}<div class="actions">{@render actions(shown)}</div>{/if}
    {/key}
  {/if}

  {#if list && foldEntries}
    <details class="table-fold">
      <summary
        ><span class="fold-name">{t('roll.table')}</span><span class="fold-hint"
          >{t('roll.rows', { n: list.entries.length })}{#if list.roll}&nbsp;· {list.roll}{/if}</span
        ></summary
      >
      {@render entries(list, true)}
    </details>
  {:else if list}
    {@render entries(list)}
  {/if}
</div>

{#snippet entries(list: EntryList, folded = false)}
  <div class="entries-head">
    <!-- Folded under The table, its summary already says what and how it's rolled. -->
    {#if !folded}
      <h3>
        {t('roll.entries')}{#if list.roll}<span class="muted">&nbsp;· {list.roll}</span>{/if}
      </h3>
    {/if}
    <label class="inline odds-toggle">
      <input type="checkbox" bind:checked={showOdds} />
      <span>{t('roll.odds')}<InfoTip text={t('roll.oddsHelp')} /></span>
    </label>
  </div>
  {#if totals}
    <div class="totals" aria-label={t('roll.totals')}>
      {#each totals as bar (bar.total)}
        <div class="bar">
          <span class="fill" style:height="{Math.max(2, bar.height * 40)}px"></span>
          <small>{bar.total}</small>
          <small class="p">{percent(bar.p)}</small>
        </div>
      {/each}
    </div>
  {/if}
  <table>
    <tbody>
      {#each list.entries.filter((e) => !out.has(e.key)) as entry (entry.key)}
        {@render row(entry)}
      {/each}
      {#if odds && odds.nothing > 0}
        <tr>
          <td class="range">—</td>
          <td class="odds">{percent(odds.nothing)}</td>
          <td class="muted">{t('roll.oddsNothing')}</td>
        </tr>
      {/if}
    </tbody>
  </table>
  {#if out.size}
    <details class="out">
      <summary
        >{t('roll.ruledOut', { n: out.size })}<InfoTip text={t('roll.ruledOutHelp')} /></summary
      >
      <table>
        <tbody>
          {#each list.entries.filter((e) => out.has(e.key)) as entry (entry.key)}
            {@render row(entry)}
          {/each}
        </tbody>
      </table>
    </details>
  {/if}
{/snippet}

{#snippet row(entry: CompiledEntry)}
  <tr class:chosen={chosen === entry.key}>
    <td class="range">{range(entry, list!)}</td>
    {#if odds}<td class="odds">{percent(odds.entries.get(entry.key) ?? 0)}</td>{/if}
    <td>
      <StyledText text={ui.entryText(def, entry) ?? ''} />
      {#if entry.ref}
        <span class="muted">
          {t('roll.then', {
            target: entry.ref.dynamic ? entry.ref.target : ui.nameOf(entry.ref.target),
          })}</span
        >
      {/if}
      {#if entry.when}
        <span class="cond">{t('roll.conditional', { condition: condition(entry.when) })}</span>
      {/if}
    </td>
  </tr>
{/snippet}

<style>
  .out summary {
    font-size: 13px;
    color: var(--muted);
    cursor: pointer;
  }

  .out table {
    margin-top: 6px;
    opacity: 0.75;
  }

  .roll {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: 0;
    padding: 8px 10px 10px;
    border: 1px solid var(--panel-border);
    border-radius: 6px;
  }

  legend {
    padding: 0 4px;
    color: var(--text-muted);
  }

  fieldset .field {
    flex: 1 1 120px;
    max-width: 180px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .actions button {
    padding: 7px 14px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    cursor: pointer;
  }

  .actions button.primary {
    min-width: 110px;
    font-weight: 600;
    color: var(--bg);
    background: var(--accent);
    border-color: var(--accent);
  }

  /* Waiting for a value it needs: plainly not pressable. */
  .actions button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .inline {
    display: flex;
    align-items: center;
  }

  /* A value the roll needs and nobody gave: its field and what the button waits for. */
  .field.missing input {
    border-color: var(--warning);
  }

  .missing-line {
    font-size: 13px;
    color: var(--warning-text);
  }

  .hint {
    margin-left: auto;
    font-size: 11px;
    color: var(--text-muted);
  }

  /* A finger: no keys to tell of. */
  @media (pointer: coarse) {
    .hint {
      display: none;
    }
  }

  /* A phone (docs/mobile.md): the button that rolls stays at the bottom of the screen, where
     the thumb is, however far the table and its entries go; the page scrolls under it. */
  @media (max-width: 700px) {
    .roll > .actions:first-of-type {
      position: sticky;
      bottom: 0;
      z-index: 5;
      order: 99;
      margin: 0 -12px;
      padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
      background: color-mix(in srgb, var(--bg) 94%, transparent);
      border-top: 1px solid var(--panel-border);
    }

    .roll > .actions:first-of-type button.primary {
      flex: 1;
      min-height: 48px;
      font-size: 17px;
    }

    fieldset .field {
      max-width: none;
    }
  }

  .card {
    padding: 14px 16px;
    background: var(--panel);
    border: 1px solid var(--panel-border);
    border-left: 3px solid var(--accent);
    border-radius: 6px;
    animation: appear 0.18s ease-out;
  }

  @keyframes appear {
    from {
      opacity: 0;
      transform: translateY(-3px);
    }
  }

  h3 {
    margin: 4px 0 0;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }

  td {
    padding: 4px 6px;
    vertical-align: top;
    border-bottom: 1px solid var(--panel-border);
  }

  td.odds {
    width: 1%;
    color: var(--accent);
    text-align: right;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  /* What a roll can give, folded under the roll on a page for rolling it. */
  .table-fold {
    border-top: 1px solid var(--panel-border);
  }

  .table-fold > summary {
    display: flex;
    gap: 12px;
    align-items: baseline;
    padding: 10px 0;
    cursor: pointer;
  }

  .table-fold[open] {
    padding-bottom: 12px;
  }

  .fold-name {
    font-size: 14px;
  }

  .fold-hint {
    font-size: 12px;
    color: var(--text-muted);
  }

  .entries-head {
    display: flex;
    gap: 10px;
    align-items: baseline;
    justify-content: space-between;
  }

  .table-fold .entries-head {
    justify-content: flex-end;
  }

  .odds-toggle {
    gap: 4px;
    font-size: 12px;
  }

  .totals {
    display: flex;
    gap: 2px;
    align-items: flex-end;
    overflow-x: auto;
    padding-bottom: 2px;
  }

  .bar {
    display: flex;
    flex: 1 0 22px;
    flex-direction: column;
    align-items: center;
    font-size: 10px;
    color: var(--text-muted);
  }

  .bar .fill {
    width: 70%;
    background: var(--accent);
    border-radius: 2px 2px 0 0;
    opacity: 0.7;
  }

  .bar .p {
    font-size: 10px;
  }

  td.range {
    width: 1%;
    color: var(--text-muted);
    white-space: nowrap;
  }

  tr.chosen td {
    background: color-mix(in srgb, var(--accent) 16%, transparent);
  }

  .muted,
  .cond {
    color: var(--text-muted);
  }

  .cond {
    display: block;
    font-size: 11px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
</style>
